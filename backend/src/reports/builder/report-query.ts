import { ExpenseCategory } from '../../expenses/expense.schema';

export type Granularity = 'day' | 'week' | 'month';

/** Незмінні параметри побудови звіту (продукт ReportQueryBuilder). */
export interface ReportQuery {
  readonly from: Date;
  readonly to: Date;
  readonly vehicleIds: readonly string[];
  readonly driverId?: string;
  readonly categories: readonly ExpenseCategory[];
  readonly groupBy: Granularity;
}
