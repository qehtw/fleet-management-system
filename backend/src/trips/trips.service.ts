import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/roles.enum';
import { DriversService } from '../drivers/drivers.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { CheckAssignmentDto, CreateTripDto, TripQueryDto } from './dto/trip.dto';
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
