import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { InvalidStateTransitionError } from '../common/errors/domain.error';
import { ChangeStatusDto, CreateVehicleDto, UpdateVehicleDto, VehicleQueryDto } from './dto/vehicle.dto';
import { VehicleFactory } from './factory/vehicle.factory';
import { VehicleStateMachine } from './state/vehicle-state-machine';
import { VehicleStatus } from './vehicle.enums';
import { Vehicle, VehicleDocument } from './vehicle.schema';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectModel(Vehicle.name) private readonly vehicleModel: Model<VehicleDocument>,
    private readonly factory: VehicleFactory,
  ) {}

  findAll(query: VehicleQueryDto = {}) {
    const filter: FilterQuery<VehicleDocument> = {};
    if (query.type) filter.type = query.type;
    if (query.status) filter.status = query.status;
    if (query.search) {
      const rx = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ brand: rx }, { model: rx }, { plateNumber: rx }, { vin: rx }];
    }
    return this.vehicleModel.find(filter).sort({ brand: 1, model: 1 }).lean();
  }

  async findOne(id: string): Promise<VehicleDocument> {
    const vehicle = await this.vehicleModel.findById(id);
    if (!vehicle) throw new NotFoundException('Автомобіль не знайдено');
    return vehicle;
  }

  async details(id: string) {
    const vehicle = await this.findOne(id);
    const sm = new VehicleStateMachine(vehicle.status);
    return { ...vehicle.toObject(), statusLabel: sm.label, allowedTransitions: sm.allowedTransitions() };
  }

  async countByStatus(): Promise<Record<VehicleStatus, number> & { total: number }> {
    const rows = await this.vehicleModel.aggregate<{ _id: VehicleStatus; n: number }>([
      { $group: { _id: '$status', n: { $sum: 1 } } },
    ]);
    const result = Object.fromEntries(Object.values(VehicleStatus).map((s) => [s, 0])) as Record<VehicleStatus, number>;
    for (const r of rows) result[r._id] = r.n;
    return { ...result, total: rows.reduce((sum, r) => sum + r.n, 0) };
  }

  /** Авто, у яких страховка або техогляд спливає до вказаної дати. */
  findWithExpiringDocuments(until: Date) {
    return this.vehicleModel
      .find({
        status: { $ne: VehicleStatus.Decommissioned },
        $or: [{ insuranceExpiry: { $lte: until } }, { inspectionExpiry: { $lte: until } }],
      })
      .lean();
  }

  profiles() {
    return this.factory.profiles();
  }

  async create(dto: CreateVehicleDto) {
    const { type, ...input } = dto;
    await this.ensureUnique(input.vin, input.plateNumber);
    return this.vehicleModel.create(this.factory.create(type, input));
  }

  async update(id: string, dto: UpdateVehicleDto) {
    if (dto.vin || dto.plateNumber) await this.ensureUnique(dto.vin, dto.plateNumber, id);
    const vehicle = await this.vehicleModel.findByIdAndUpdate(id, dto, { new: true, runValidators: true });
    if (!vehicle) throw new NotFoundException('Автомобіль не знайдено');
    return vehicle;
  }

  async remove(id: string) {
    const vehicle = await this.findOne(id);
    if (vehicle.status === VehicleStatus.InUse) {
      throw new ConflictException('Неможливо видалити автомобіль, що перебуває в рейсі');
    }
    await vehicle.deleteOne();
    return { deleted: true };
  }

  /** Ручна зміна статусу диспетчером (ТО, списання, повернення в експлуатацію). */
  async changeStatus(id: string, dto: ChangeStatusDto) {
    const vehicle = await this.findOne(id);
    if (dto.status === VehicleStatus.InUse || vehicle.status === VehicleStatus.InUse) {
      throw new InvalidStateTransitionError('Статус «У рейсі» керується поїздками: почніть або завершіть поїздку');
    }
    return this.transition(id, (sm) => sm.transitionTo(dto.status));
  }

  startTrip(id: string) {
    return this.transition(id, (sm) => sm.startTrip());
  }

  finishTrip(id: string, mileage: number) {
    return this.transition(id, (sm) => sm.finishTrip(), { mileage });
  }

  startMaintenance(id: string) {
    return this.transition(id, (sm) => sm.startMaintenance());
  }

  /**
   * Повертає авто з обслуговування. Якщо передано serviceDate (планове ТО),
   * з цієї дати й пробігу відраховується наступний інтервал ТО.
   */
  finishMaintenance(id: string, mileage: number, serviceDate?: Date) {
    const extra: Partial<Vehicle> = { mileage };
    if (serviceDate) Object.assign(extra, { lastMaintenanceDate: serviceDate, lastMaintenanceMileage: mileage });
    return this.transition(id, (sm) => sm.finishMaintenance(), extra);
  }

  /** Фіксує факт проведеного ТО без зміни статусу (якщо авто не ставили в стан «на ТО»). */
  async recordMaintenance(id: string, date: Date, mileage: number) {
    const vehicle = await this.findOne(id);
    vehicle.lastMaintenanceDate = date;
    vehicle.lastMaintenanceMileage = mileage;
    vehicle.mileage = Math.max(vehicle.mileage, mileage);
    return vehicle.save();
  }

  /**
   * Застосовує дію машини станів і атомарно зберігає новий статус.
   * Умова { status: попередній } захищає від гонок, коли два запити
   * одночасно змінюють стан того самого авто.
   */
  private async transition(
    id: string,
    action: (sm: VehicleStateMachine) => VehicleStateMachine,
    extra: Partial<Vehicle> = {},
  ) {
    const vehicle = await this.findOne(id);
    const sm = action(new VehicleStateMachine(vehicle.status));
    const updated = await this.vehicleModel.findOneAndUpdate(
      { _id: id, status: vehicle.status },
      { ...extra, status: sm.status },
      { new: true },
    );
    if (!updated) throw new InvalidStateTransitionError('Стан автомобіля змінився, повторіть дію');
    return updated;
  }

  private async ensureUnique(vin?: string, plateNumber?: string, exceptId?: string) {
    const or: FilterQuery<VehicleDocument>[] = [];
    if (vin) or.push({ vin: vin.toUpperCase() });
    if (plateNumber) or.push({ plateNumber: plateNumber.toUpperCase() });
    if (!or.length) return;
    const filter: FilterQuery<VehicleDocument> = { $or: or };
    if (exceptId) filter._id = { $ne: exceptId };
    if (await this.vehicleModel.exists(filter)) {
      throw new ConflictException('Автомобіль з таким VIN або держномером уже існує');
    }
  }
}
