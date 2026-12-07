import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { DAY_MS } from '../../common/utils/date.util';
import { Trip, TripDocument, TripStatus } from '../../trips/trip.schema';
import { Vehicle, VehicleDocument } from '../../vehicles/vehicle.schema';
import { ReportQuery } from '../builder/report-query';
import { FleetReport, round } from '../core/fleet-report';
import { overlapHours } from '../core/period.util';
import { ReportChart, ReportColumn, ReportSummaryItem } from '../core/report-result';

interface UtilizationData {
  vehicles: (Vehicle & { _id: Types.ObjectId })[];
  trips: (Trip & { _id: Types.ObjectId })[];
}

interface UtilizationRow {
  [key: string]: string | number;
  plateNumber: string;
  vehicle: string;
  type: string;
  trips: number;
  distance: number;
  hours: number;
  daysUsed: number;
  utilization: number;
}

/** Звіт «Завантаженість автомобілів»: частка днів періоду, коли авто було в рейсі. */
@Injectable()
export class VehicleUtilizationReport extends FleetReport<UtilizationData, UtilizationRow> {
  readonly key = 'utilization';
  readonly title = 'Завантаженість автомобілів';
  readonly description = 'Кількість поїздок, пробіг, години в рейсі та частка днів використання кожного авто за період';

  constructor(
    @InjectModel(Vehicle.name) private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Trip.name) private readonly tripModel: Model<TripDocument>,
  ) {
    super();
  }

  protected async collect(q: ReportQuery): Promise<UtilizationData> {
    const vf: FilterQuery<VehicleDocument> = {};
    if (q.vehicleIds.length) vf._id = { $in: q.vehicleIds };
    const tf: FilterQuery<TripDocument> = {
      status: { $in: [TripStatus.Completed, TripStatus.InProgress] },
      departureAt: { $lte: q.to },
      $or: [{ returnedAt: { $gte: q.from } }, { status: TripStatus.InProgress }],
    };
    if (q.vehicleIds.length) tf.vehicle = { $in: q.vehicleIds };
    if (q.driverId) tf.driver = q.driverId;
    const [vehicles, trips] = await Promise.all([this.vehicleModel.find(vf).lean(), this.tripModel.find(tf).lean()]);
    return { vehicles, trips };
  }

  protected compute({ vehicles, trips }: UtilizationData, q: ReportQuery): UtilizationRow[] {
    const periodDays = Math.max(1, Math.ceil((q.to.getTime() - q.from.getTime()) / DAY_MS));
    const now = new Date();
    return vehicles
      .map((v) => {
        const own = trips.filter((t) => t.vehicle.equals(v._id));
        const days = new Set<string>();
        let hours = 0;
        for (const t of own) {
          const end = t.returnedAt ?? now;
          hours += overlapHours(t.departureAt, end, q.from, q.to);
          const s = new Date(Math.max(t.departureAt.getTime(), q.from.getTime()));
          const e = new Date(Math.min(end.getTime(), q.to.getTime()));
          for (let d = new Date(s.getFullYear(), s.getMonth(), s.getDate()); d <= e; d.setDate(d.getDate() + 1)) {
            days.add(d.toDateString());
          }
        }
        return {
          plateNumber: v.plateNumber,
          vehicle: `${v.brand} ${v.model}`,
          type: v.type,
          trips: own.length,
          distance: own.reduce((s, t) => s + (t.distance ?? 0), 0),
          hours: round(hours, 1),
          daysUsed: days.size,
          utilization: round((days.size / periodDays) * 100, 1),
        };
      })
      .sort((a, b) => b.utilization - a.utilization || b.distance - a.distance);
  }

  protected columns(): ReportColumn[] {
    return [
      { key: 'plateNumber', label: 'Держномер', type: 'text' },
      { key: 'vehicle', label: 'Автомобіль', type: 'text' },
      { key: 'trips', label: 'Поїздок', type: 'number' },
      { key: 'distance', label: 'Пробіг, км', type: 'number' },
      { key: 'hours', label: 'Годин у рейсі', type: 'number' },
      { key: 'daysUsed', label: 'Днів використання', type: 'number' },
      { key: 'utilization', label: 'Завантаженість', type: 'percent' },
    ];
  }

  protected summarize(rows: UtilizationRow[]): ReportSummaryItem[] {
    const avg = rows.length ? rows.reduce((s, r) => s + r.utilization, 0) / rows.length : 0;
    return [
      { label: 'Середня завантаженість', value: round(avg, 1), type: 'percent' },
      { label: 'Усього поїздок', value: rows.reduce((s, r) => s + r.trips, 0), type: 'number' },
      { label: 'Загальний пробіг, км', value: rows.reduce((s, r) => s + r.distance, 0), type: 'number' },
      { label: 'Авто без жодної поїздки', value: rows.filter((r) => r.trips === 0).length, type: 'number' },
    ];
  }

  protected charts(rows: UtilizationRow[]): ReportChart[] {
    return [
      {
        title: 'Завантаженість, %',
        kind: 'bar',
        labels: rows.map((r) => r.plateNumber),
        series: [{ name: 'Завантаженість', data: rows.map((r) => r.utilization) }],
      },
      {
        title: 'Пробіг за період, км',
        kind: 'bar',
        labels: rows.map((r) => r.plateNumber),
        series: [{ name: 'Пробіг', data: rows.map((r) => r.distance) }],
      },
    ];
  }
}
