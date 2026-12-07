import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { Trip, TripDocument, TripStatus } from '../../trips/trip.schema';
import { ReportQuery } from '../builder/report-query';
import { FleetReport, round } from '../core/fleet-report';
import { bucketLabel, bucketLabels } from '../core/period.util';
import { ReportChart, ReportColumn, ReportSummaryItem } from '../core/report-result';

interface PopulatedTrip extends Omit<Trip, 'vehicle' | 'driver'> {
  _id: Types.ObjectId;
  vehicle: { _id: Types.ObjectId; plateNumber: string; type: string } | null;
  driver: { _id: Types.ObjectId; fullName: string } | null;
}

interface UsageRow {
  [key: string]: string | number;
  period: string;
  trips: number;
  distance: number;
  avgDistance: number;
  hours: number;
  vehicles: number;
  drivers: number;
}

/** Звіт «Аналітика використання транспорту за період» з групуванням за днями/тижнями/місяцями. */
@Injectable()
export class UsageAnalyticsReport extends FleetReport<PopulatedTrip[], UsageRow> {
  readonly key = 'usage';
  readonly title = 'Аналітика використання транспорту';
  readonly description = 'Динаміка поїздок і пробігу за період, найактивніші водії та типи транспорту';

  constructor(@InjectModel(Trip.name) private readonly tripModel: Model<TripDocument>) {
    super();
  }

  protected async collect(q: ReportQuery): Promise<PopulatedTrip[]> {
    const f: FilterQuery<TripDocument> = {
      status: TripStatus.Completed,
      departureAt: { $gte: q.from, $lte: q.to },
    };
    if (q.vehicleIds.length) f.vehicle = { $in: q.vehicleIds };
    if (q.driverId) f.driver = q.driverId;
    return this.tripModel
      .find(f)
      .populate('vehicle', 'plateNumber type')
      .populate('driver', 'fullName')
      .lean<PopulatedTrip[]>();
  }

  protected compute(trips: PopulatedTrip[], q: ReportQuery): UsageRow[] {
    const labels = bucketLabels(q.from, q.to, q.groupBy);
    const groups = new Map<string, PopulatedTrip[]>(labels.map((l) => [l, []]));
    for (const t of trips) groups.get(bucketLabel(t.departureAt, q.groupBy))?.push(t);

    return labels.map((period) => {
      const g = groups.get(period) ?? [];
      const distance = g.reduce((s, t) => s + t.distance, 0);
      const hours = g.reduce(
        (s, t) => s + ((t.returnedAt ?? t.plannedReturnAt).getTime() - t.departureAt.getTime()) / 3_600_000,
        0,
      );
      return {
        period,
        trips: g.length,
        distance,
        avgDistance: g.length ? round(distance / g.length, 1) : 0,
        hours: round(hours, 1),
        vehicles: new Set(g.map((t) => String(t.vehicle?._id))).size,
        drivers: new Set(g.map((t) => String(t.driver?._id))).size,
      };
    });
  }

  /** Розподіл пробігу за водіями й типами авто та найчастіша мета поїздок. */
  private breakdown(trips: PopulatedTrip[]) {
    const sum = (map: Map<string, number>, key: string, v: number) => map.set(key, (map.get(key) ?? 0) + v);
    const byDriver = new Map<string, number>();
    const byType = new Map<string, number>();
    const purposes = new Map<string, number>();
    for (const t of trips) {
      sum(byDriver, t.driver?.fullName ?? '—', t.distance);
      sum(byType, t.vehicle?.type ?? '—', t.distance);
      sum(purposes, t.purpose, 1);
    }
    const desc = (a: [string, number], b: [string, number]) => b[1] - a[1];
    return {
      byDriver: [...byDriver].sort(desc).slice(0, 8),
      byType: [...byType].sort(desc),
      topPurpose: [...purposes].sort(desc)[0]?.[0],
    };
  }

  protected columns(): ReportColumn[] {
    return [
      { key: 'period', label: 'Період', type: 'text' },
      { key: 'trips', label: 'Поїздок', type: 'number' },
      { key: 'distance', label: 'Пробіг, км', type: 'number' },
      { key: 'avgDistance', label: 'Сер. поїздка, км', type: 'number' },
      { key: 'hours', label: 'Годин у рейсах', type: 'number' },
      { key: 'vehicles', label: 'Задіяно авто', type: 'number' },
      { key: 'drivers', label: 'Задіяно водіїв', type: 'number' },
    ];
  }

  protected summarize(rows: UsageRow[], _q: ReportQuery, data: PopulatedTrip[]): ReportSummaryItem[] {
    const extra = this.breakdown(data);
    const trips = rows.reduce((s, r) => s + r.trips, 0);
    const distance = rows.reduce((s, r) => s + r.distance, 0);
    return [
      { label: 'Усього поїздок', value: trips, type: 'number' },
      { label: 'Загальний пробіг, км', value: distance, type: 'number' },
      { label: 'Середня поїздка, км', value: trips ? round(distance / trips, 1) : 0, type: 'number' },
      { label: 'Найактивніший водій', value: extra.byDriver[0]?.[0] ?? '—', type: 'text' },
      { label: 'Найчастіша мета', value: extra.topPurpose ?? '—', type: 'text' },
    ];
  }

  protected charts(rows: UsageRow[], _q: ReportQuery, data: PopulatedTrip[]): ReportChart[] {
    const extra = this.breakdown(data);
    return [
      {
        title: 'Кількість поїздок',
        kind: 'line',
        labels: rows.map((r) => r.period),
        series: [{ name: 'Поїздки', data: rows.map((r) => r.trips) }],
      },
      {
        title: 'Пробіг, км',
        kind: 'bar',
        labels: rows.map((r) => r.period),
        series: [{ name: 'Пробіг', data: rows.map((r) => r.distance) }],
      },
      {
        title: 'Пробіг за водіями, км',
        kind: 'bar',
        labels: extra.byDriver.map(([n]) => n),
        series: [{ name: 'Пробіг', data: extra.byDriver.map(([, v]) => v) }],
      },
      {
        title: 'Пробіг за типами транспорту',
        kind: 'pie',
        labels: extra.byType.map(([n]) => n),
        series: [{ name: 'Пробіг', data: extra.byType.map(([, v]) => v) }],
      },
    ];
  }
}
