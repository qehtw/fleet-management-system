import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { InvalidStateTransitionError } from '../common/errors/domain.error';
import { DomainEvents, MaintenanceCompletedEvent } from '../common/events/domain-events';
import { addDays } from '../common/utils/date.util';
import { AppConfig } from '../config/app-config';
import { VehicleStatus } from '../vehicles/vehicle.enums';
import { Vehicle, VehicleDocument } from '../vehicles/vehicle.schema';
import { VehiclesService } from '../vehicles/vehicles.service';
import {
  CompleteMaintenanceDto,
  CreateMaintenanceDto,
  MaintenanceQueryDto,
  UpdateMaintenanceDto,
} from './dto/maintenance.dto';
import {
  MaintenanceKind,
  MaintenanceRecord,
  MaintenanceRecordDocument,
  MaintenanceStatus,
} from './maintenance-record.schema';
import { MaintenanceForecast, URGENCY_RANK } from './policies/maintenance-policy';
import { MaintenancePolicyResolver } from './policies/maintenance-policy.resolver';

export interface VehicleForecast extends MaintenanceForecast {
  vehicleId: string;
  vehicleLabel: string;
  plateNumber: string;
  mileage: number;
  policyLabel: string;
  plannedRecordId?: string;
}

@Injectable()
export class MaintenanceService {
  constructor(
    @InjectModel(MaintenanceRecord.name) private readonly recordModel: Model<MaintenanceRecordDocument>,
    @InjectModel(Vehicle.name) private readonly vehicleModel: Model<VehicleDocument>,
    private readonly vehicles: VehiclesService,
    private readonly policies: MaintenancePolicyResolver,
    private readonly events: EventEmitter2,
  ) {}

  findAll(query: MaintenanceQueryDto = {}) {
    const filter: FilterQuery<MaintenanceRecordDocument> = {};
    if (query.vehicle) filter.vehicle = query.vehicle;
    if (query.status) filter.status = query.status;
    if (query.kind) filter.kind = query.kind;
    if (query.from || query.to) {
      filter.scheduledDate = {};
      if (query.from) filter.scheduledDate.$gte = query.from;
      if (query.to) filter.scheduledDate.$lte = query.to;
    }
    return this.recordModel
      .find(filter)
      .populate('vehicle', 'brand model plateNumber type')
      .sort({ scheduledDate: -1 })
      .lean();
  }

  async findOne(id: string) {
    const record = await this.recordModel.findById(id);
    if (!record) throw new NotFoundException('Запис ТО не знайдено');
    return record;
  }

  async create(dto: CreateMaintenanceDto) {
    await this.vehicles.findOne(dto.vehicle);
    return this.recordModel.create({ ...dto, status: MaintenanceStatus.Planned });
  }

  async update(id: string, dto: UpdateMaintenanceDto) {
    const record = await this.findOne(id);
    if (record.status === MaintenanceStatus.Completed || record.status === MaintenanceStatus.Cancelled) {
      throw new InvalidStateTransitionError('Завершений або скасований запис ТО не редагується');
    }
    record.set(dto);
    return record.save();
  }

  /** Початок робіт: авто переходить у стан «На обслуговуванні» (State). */
  async start(id: string) {
    const record = await this.findOne(id);
    if (record.status !== MaintenanceStatus.Planned) {
      throw new InvalidStateTransitionError('Розпочати можна лише заплановане ТО');
    }
    await this.vehicles.startMaintenance(record.vehicle.toString());
    record.status = MaintenanceStatus.InProgress;
    record.startedAt = new Date();
    return record.save();
  }

  /**
   * Завершення робіт. Для планового ТО оновлює дату/пробіг останнього
   * обслуговування (з цього рахується наступне), повертає авто в «Доступний»
   * і публікує maintenance.completed (на неї підписаний облік витрат).
   */
  async complete(id: string, dto: CompleteMaintenanceDto) {
    const record = await this.findOne(id);
    if (record.status !== MaintenanceStatus.Planned && record.status !== MaintenanceStatus.InProgress) {
      throw new InvalidStateTransitionError('Запис ТО вже завершено або скасовано');
    }
    const vehicleId = record.vehicle.toString();
    let vehicle = await this.vehicles.findOne(vehicleId);
    const completedAt = dto.completedAt ?? new Date();
    const mileage = Math.max(dto.mileageAtService ?? vehicle.mileage, vehicle.mileage);

    const isService = record.kind === MaintenanceKind.Service;
    if (vehicle.status === VehicleStatus.Maintenance) {
      // Ремонт і техогляд не скидають інтервал планового ТО.
      vehicle = await this.vehicles.finishMaintenance(vehicleId, mileage, isService ? completedAt : undefined);
    } else if (isService) {
      vehicle = await this.vehicles.recordMaintenance(vehicleId, completedAt, mileage);
    }
    if (record.kind === MaintenanceKind.Inspection && dto.inspectionValidUntil) {
      await this.vehicleModel.updateOne({ _id: vehicleId }, { inspectionExpiry: dto.inspectionValidUntil });
    }

    record.status = MaintenanceStatus.Completed;
    record.completedAt = completedAt;
    record.mileageAtService = mileage;
    record.cost = dto.cost;
    if (dto.serviceProvider) record.serviceProvider = dto.serviceProvider;
    if (dto.notes) record.notes = dto.notes;
    await record.save();

    this.events.emit(
      DomainEvents.MaintenanceCompleted,
      new MaintenanceCompletedEvent(
        record.id,
        vehicleId,
        `${vehicle.brand} ${vehicle.model} (${vehicle.plateNumber})`,
        dto.cost,
        record.kind,
        record.title,
        completedAt,
      ),
    );
    return record;
  }

  async cancel(id: string) {
    const record = await this.findOne(id);
    if (record.status !== MaintenanceStatus.Planned) {
      throw new InvalidStateTransitionError('Скасувати можна лише заплановане ТО');
    }
    record.status = MaintenanceStatus.Cancelled;
    return record.save();
  }

  policyTypes() {
    return this.policies.list();
  }

  /** Прогноз ТО для одного авто за його політикою (Strategy). */
  forecastFor(vehicle: Vehicle & { _id: unknown }, now = new Date()): VehicleForecast {
    const cfg = AppConfig.getInstance();
    const policy = this.policies.resolve(vehicle.maintenancePolicy);
    const forecast = policy.evaluate(vehicle, now, { soonKm: cfg.maintenanceSoonKm, soonDays: cfg.maintenanceSoonDays });
    return {
      ...forecast,
      vehicleId: String(vehicle._id),
      vehicleLabel: `${vehicle.brand} ${vehicle.model}`,
      plateNumber: vehicle.plateNumber,
      mileage: vehicle.mileage,
      policyLabel: policy.label,
    };
  }

  /** Прогноз ТО для всього автопарку, від найтерміновіших. */
  async forecast(): Promise<VehicleForecast[]> {
    const [vehicles, planned] = await Promise.all([
      this.vehicleModel.find({ status: { $ne: VehicleStatus.Decommissioned } }).lean(),
      this.recordModel
        .find({ status: { $in: [MaintenanceStatus.Planned, MaintenanceStatus.InProgress] }, kind: MaintenanceKind.Service })
        .lean(),
    ]);
    const plannedByVehicle = new Map(planned.map((r) => [r.vehicle.toString(), r._id.toString()]));
    return vehicles
      .map((v) => ({ ...this.forecastFor(v), plannedRecordId: plannedByVehicle.get(v._id.toString()) }))
      .sort(
        (a, b) =>
          URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency] ||
          (a.daysLeft ?? a.kmLeft ?? Infinity) - (b.daysLeft ?? b.kmLeft ?? Infinity),
      );
  }

  /** Автоматично планує ТО за прогнозом політики (не дублює вже заплановане). */
  async planFromForecast(vehicleId: string) {
    const existing = await this.recordModel.findOne({
      vehicle: vehicleId,
      kind: MaintenanceKind.Service,
      status: { $in: [MaintenanceStatus.Planned, MaintenanceStatus.InProgress] },
    });
    if (existing) return existing;
    const vehicle = await this.vehicles.findOne(vehicleId);
    const f = this.forecastFor(vehicle.toObject());
    const tomorrow = addDays(new Date(), 1);
    const scheduledDate = f.nextDate && f.nextDate > tomorrow ? f.nextDate : tomorrow;
    return this.recordModel.create({
      vehicle: vehicleId,
      kind: MaintenanceKind.Service,
      title: `Планове ТО (${f.policyLabel.toLowerCase()})`,
      description: f.reason,
      scheduledDate,
      status: MaintenanceStatus.Planned,
    });
  }
}
