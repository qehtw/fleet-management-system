import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { InvalidStateTransitionError } from '../common/errors/domain.error';
import { DomainEvents, TripCompletedEvent, TripStartedEvent } from '../common/events/domain-events';
import { Role } from '../common/roles.enum';
import { DriversService } from '../drivers/drivers.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { CheckAssignmentDto, CompleteTripDto, CreateTripDto, TripQueryDto } from './dto/trip.dto';
import { Trip, TripDocument, TripStatus } from './trip.schema';
import { TripAssignmentContext } from './validation/assignment-handler';
import { TripAssignmentValidator } from './validation/trip-assignment.validator';

const ACTIVE_STATUSES = [TripStatus.Planned, TripStatus.InProgress];

@Injectable()
export class TripsService {
  constructor(
    @InjectModel(Trip.name) private readonly tripModel: Model<TripDocument>,
    private readonly vehicles: VehiclesService,
    private readonly drivers: DriversService,
    private readonly validator: TripAssignmentValidator,
    private readonly events: EventEmitter2,
  ) {}

  findAll(query: TripQueryDto, user: AuthUser) {
    const filter: FilterQuery<TripDocument> = {};
    if (query.status) filter.status = query.status;
    if (query.vehicle) filter.vehicle = query.vehicle;
    if (query.driver) filter.driver = query.driver;
    if (user.role === Role.Driver) filter.driver = user.driverId ?? new Types.ObjectId();
    if (query.from || query.to) {
      filter.departureAt = {};
      if (query.from) filter.departureAt.$gte = query.from;
      if (query.to) filter.departureAt.$lte = query.to;
    }
    return this.tripModel
      .find(filter)
      .populate('vehicle', 'brand model plateNumber type')
      .populate('driver', 'fullName phone')
      .sort({ departureAt: -1 })
      .lean();
  }

  /** Статистика поїздок: активні, заплановані на найближчі дні, завершені з дати since. */
  async stats(since: Date, driverId?: string) {
    const base: FilterQuery<TripDocument> = driverId ? { driver: new Types.ObjectId(driverId) } : {};
    const weekAhead = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const [active, upcoming, completed] = await Promise.all([
      this.tripModel.countDocuments({ ...base, status: TripStatus.InProgress }),
      this.tripModel.countDocuments({ ...base, status: TripStatus.Planned, departureAt: { $lte: weekAhead } }),
      this.tripModel.aggregate<{ n: number; km: number }>([
        { $match: { ...base, status: TripStatus.Completed, returnedAt: { $gte: since } } },
        { $group: { _id: null, n: { $sum: 1 }, km: { $sum: '$distance' } } },
      ]),
    ]);
    return { active, upcoming, completed: completed[0]?.n ?? 0, distance: completed[0]?.km ?? 0 };
  }

  /** Останні поїздки (для водія — лише власні). */
  recent(limit: number, driverId?: string, statuses?: TripStatus[]) {
    const filter: FilterQuery<TripDocument> = {};
    if (driverId) filter.driver = driverId;
    if (statuses) filter.status = { $in: statuses };
    return this.tripModel
      .find(filter)
      .populate('vehicle', 'brand model plateNumber')
      .populate('driver', 'fullName')
      .sort({ departureAt: statuses?.includes(TripStatus.Planned) ? 1 : -1 })
      .limit(limit)
      .lean();
  }

  async findOne(id: string, user?: AuthUser): Promise<TripDocument> {
    const trip = await this.tripModel.findById(id);
    if (!trip) throw new NotFoundException('Поїздку не знайдено');
    if (user?.role === Role.Driver && trip.driver.toString() !== user.driverId) {
      throw new NotFoundException('Поїздку не знайдено');
    }
    return trip;
  }

  /** Попередня перевірка призначення без створення поїздки. */
  async checkAssignment(dto: CheckAssignmentDto) {
    const ctx = await this.buildContext(dto.vehicle, dto.driver, dto.departureAt, dto.plannedReturnAt);
    return this.validator.check(ctx);
  }

  async create(dto: CreateTripDto, user: AuthUser) {
    const ctx = await this.buildContext(dto.vehicle, dto.driver, dto.departureAt, dto.plannedReturnAt);
    this.validator.validate(ctx);
    const vehicle = await this.vehicles.findOne(dto.vehicle);
    return this.tripModel.create({
      ...dto,
      status: TripStatus.Planned,
      startMileage: vehicle.mileage,
      createdBy: user.userId,
    });
  }

  /**
   * Старт поїздки: повторна перевірка правил на момент виїзду,
   * переведення авто в стан «У рейсі» (State) і фіксація пробігу на початку.
   */
  async start(id: string, user: AuthUser) {
    const trip = await this.findOne(id, user);
    if (trip.status !== TripStatus.Planned) {
      throw new InvalidStateTransitionError('Розпочати можна лише заплановану поїздку');
    }
    const now = new Date();
    const until = trip.plannedReturnAt > now ? trip.plannedReturnAt : new Date(now.getTime() + 60 * 60 * 1000);
    const ctx = await this.buildContext(trip.vehicle.toString(), trip.driver.toString(), now, until, id);
    this.validator.validate(ctx);

    const vehicle = await this.vehicles.startTrip(trip.vehicle.toString());
    trip.status = TripStatus.InProgress;
    trip.departureAt = now;
    trip.plannedReturnAt = until;
    trip.startMileage = vehicle.mileage;
    await trip.save();

    this.events.emit(
      DomainEvents.TripStarted,
      new TripStartedEvent(id, vehicle.id, trip.driver.toString(), this.vehicleLabel(vehicle), ctx.driver.fullName),
    );
    return trip;
  }

  /** Завершення поїздки: оновлення пробігу авто, повернення в «Доступний», подія trip.completed. */
  async complete(id: string, dto: CompleteTripDto, user: AuthUser) {
    const trip = await this.findOne(id, user);
    if (trip.status !== TripStatus.InProgress) {
      throw new InvalidStateTransitionError('Завершити можна лише поїздку, що триває');
    }
    const startMileage = trip.startMileage ?? 0;
    if (dto.endMileage < startMileage) {
      throw new BadRequestException(`Кінцевий пробіг не може бути меншим за початковий (${startMileage} км)`);
    }
    const vehicle = await this.vehicles.finishTrip(trip.vehicle.toString(), dto.endMileage);
    const driver = await this.drivers.findOne(trip.driver.toString());

    trip.status = TripStatus.Completed;
    trip.endMileage = dto.endMileage;
    trip.distance = dto.endMileage - startMileage;
    trip.returnedAt = dto.returnedAt ?? new Date();
    if (dto.notes) trip.notes = dto.notes;
    await trip.save();

    this.events.emit(
      DomainEvents.TripCompleted,
      new TripCompletedEvent(
        id,
        vehicle.id,
        driver.id,
        this.vehicleLabel(vehicle),
        driver.fullName,
        trip.distance,
        dto.endMileage,
      ),
    );
    return trip;
  }

  async cancel(id: string) {
    const trip = await this.findOne(id);
    if (trip.status !== TripStatus.Planned) {
      throw new InvalidStateTransitionError('Скасувати можна лише заплановану поїздку');
    }
    trip.status = TripStatus.Cancelled;
    return trip.save();
  }

  private vehicleLabel(v: { brand: string; model: string; plateNumber: string }) {
    return `${v.brand} ${v.model} (${v.plateNumber})`;
  }

  /** Формує контекст для ланцюжка перевірок. */
  protected async buildContext(
    vehicleId: string,
    driverId: string,
    from: Date,
    to: Date,
    excludeTripId?: string,
  ): Promise<TripAssignmentContext> {
    if (to <= from) throw new BadRequestException('Час повернення має бути пізніше за час виїзду');
    const [vehicle, driver] = await Promise.all([this.vehicles.findOne(vehicleId), this.drivers.findOne(driverId)]);
    const overlap: FilterQuery<TripDocument> = {
      status: { $in: ACTIVE_STATUSES },
      departureAt: { $lt: to },
      plannedReturnAt: { $gt: from },
    };
    if (excludeTripId) overlap._id = { $ne: excludeTripId };
    const [vehicleBooked, driverBusy] = await Promise.all([
      this.tripModel.exists({ ...overlap, vehicle: vehicleId }),
      this.tripModel.exists({ ...overlap, driver: driverId }),
    ]);
    return { vehicle, driver, from, to, vehicleBooked: !!vehicleBooked, driverBusy: !!driverBusy };
  }
}
