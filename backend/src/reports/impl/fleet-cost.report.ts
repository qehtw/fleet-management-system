import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { EXPENSE_CATEGORY_LABELS, Expense, ExpenseCategory, ExpenseDocument } from '../../expenses/expense.schema';
import { Trip, TripDocument, TripStatus } from '../../trips/trip.schema';
import { Vehicle, VehicleDocument } from '../../vehicles/vehicle.schema';
import { ReportQuery } from '../builder/report-query';
import { FleetReport, round } from '../core/fleet-report';
import { bucketLabel, bucketLabels } from '../core/period.util';
import { ReportChart, ReportColumn, ReportSummaryItem } from '../core/report-result';

interface CostData {
  vehicles: (Vehicle & { _id: Types.ObjectId })[];
  expenses: (Expense & { _id: Types.ObjectId })[];
  distanceByVehicle: Map<string, number>;
}

type CostRow = Record<string, string | number> & { plateNumber: string; total: number };

const CATEGORIES = Object.values(ExpenseCategory);

/** Звіт «Витрати на утримання автопарку»: витрати за категоріями по кожному авто. */
@Injectable()
export class FleetCostReport extends FleetReport<CostData, CostRow> {
  readonly key = 'costs';
  readonly title = 'Витрати на утримання автопарку';
  readonly description = 'Витрати на пальне, ремонт, страхування, ТО та інше по кожному авто, вартість 1 км пробігу';

  constructor(
    @InjectModel(Vehicle.name) private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Expense.name) private readonly expenseModel: Model<ExpenseDocument>,
    @InjectModel(Trip.name) private readonly tripModel: Model<TripDocument>,
  ) {
    super();
  }

  protected async collect(q: ReportQuery): Promise<CostData> {
    const ef: FilterQuery<ExpenseDocument> = { date: { $gte: q.from, $lte: q.to } };
    if (q.vehicleIds.length) ef.vehicle = { $in: q.vehicleIds };
    if (q.driverId) ef.driver = q.driverId;
    if (q.categories.length) ef.category = { $in: q.categories };
    const vf: FilterQuery<VehicleDocument> = {};
    if (q.vehicleIds.length) vf._id = { $in: q.vehicleIds };
    const tripMatch: FilterQuery<TripDocument> = {
      status: TripStatus.Completed,
      returnedAt: { $gte: q.from, $lte: q.to },
    };
    if (q.vehicleIds.length) tripMatch.vehicle = { $in: q.vehicleIds.map((id) => new Types.ObjectId(id)) };

    const [vehicles, expenses, distances] = await Promise.all([
      this.vehicleModel.find(vf).lean(),
      this.expenseModel.find(ef).lean(),
      this.tripModel.aggregate<{ _id: Types.ObjectId; km: number }>([
        { $match: tripMatch },
        { $group: { _id: '$vehicle', km: { $sum: '$distance' } } },
      ]),
    ]);
    return { vehicles, expenses, distanceByVehicle: new Map(distances.map((d) => [String(d._id), d.km])) };
  }

  protected compute({ vehicles, expenses, distanceByVehicle }: CostData, q: ReportQuery): CostRow[] {
    return vehicles
      .map((v) => {
        const own = expenses.filter((e) => e.vehicle.equals(v._id));
        const row: CostRow = { plateNumber: v.plateNumber, vehicle: `${v.brand} ${v.model}`, total: 0 };
        for (const c of CATEGORIES) row[c] = round(own.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0));
        row.total = round(own.reduce((s, e) => s + e.amount, 0));
        const km = distanceByVehicle.get(String(v._id)) ?? 0;
        row.distance = km;
        row.costPerKm = km > 0 ? round(row.total / km) : 0;
        return row;
      })
      .filter((r) => r.total > 0 || !q.categories.length)
      .sort((a, b) => b.total - a.total);
  }

  protected columns(): ReportColumn[] {
    return [
      { key: 'plateNumber', label: 'Держномер', type: 'text' },
      { key: 'vehicle', label: 'Автомобіль', type: 'text' },
      ...CATEGORIES.map((c) => ({ key: c, label: EXPENSE_CATEGORY_LABELS[c], type: 'money' as const })),
      { key: 'total', label: 'Разом', type: 'money' },
      { key: 'distance', label: 'Пробіг, км', type: 'number' },
      { key: 'costPerKm', label: 'Грн / км', type: 'money' },
    ];
  }

  protected summarize(rows: CostRow[]): ReportSummaryItem[] {
    const total = rows.reduce((s, r) => s + r.total, 0);
    const km = rows.reduce((s, r) => s + Number(r.distance), 0);
    return [
      { label: 'Загальні витрати', value: round(total), type: 'money' },
      ...CATEGORIES.map((c) => ({
        label: EXPENSE_CATEGORY_LABELS[c],
        value: round(rows.reduce((s, r) => s + Number(r[c] ?? 0), 0)),
        type: 'money' as const,
      })).filter((s) => s.value > 0),
      { label: 'Середня вартість 1 км', value: km ? round(total / km) : 0, type: 'money' },
    ];
  }

  protected charts(rows: CostRow[], q: ReportQuery, { expenses }: CostData): ReportChart[] {
    const labels = bucketLabels(q.from, q.to, q.groupBy);
    const totals = new Map(labels.map((l) => [l, 0]));
    for (const e of expenses) {
      const l = bucketLabel(e.date, q.groupBy);
      totals.set(l, (totals.get(l) ?? 0) + e.amount);
    }
    return [
      {
        title: 'Структура витрат',
        kind: 'pie',
        labels: CATEGORIES.map((c) => EXPENSE_CATEGORY_LABELS[c]),
        series: [{ name: 'Сума', data: CATEGORIES.map((c) => round(rows.reduce((s, r) => s + Number(r[c] ?? 0), 0))) }],
      },
      {
        title: 'Динаміка витрат, грн',
        kind: 'line',
        labels,
        series: [{ name: 'Витрати', data: labels.map((l) => round(totals.get(l) ?? 0)) }],
      },
      {
        title: 'Витрати по авто, грн',
        kind: 'bar',
        labels: rows.map((r) => r.plateNumber),
        series: [{ name: 'Разом', data: rows.map((r) => r.total) }],
      },
    ];
  }
}
