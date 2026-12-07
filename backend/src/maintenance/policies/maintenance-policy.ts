import { MaintenancePolicyType } from '../../vehicles/vehicle.enums';

/** Дані авто, потрібні політиці ТО. */
export interface MaintenanceSubject {
  mileage: number;
  maintenanceIntervalKm: number;
  maintenanceIntervalDays: number;
  lastMaintenanceDate?: Date | null;
  lastMaintenanceMileage?: number | null;
}

export interface MaintenanceThresholds {
  /** За скільки км до планового ТО вважати його «скоро». */
  soonKm: number;
  /** За скільки днів до планового ТО вважати його «скоро». */
  soonDays: number;
}

export type MaintenanceUrgency = 'ok' | 'soon' | 'overdue';

export interface MaintenanceForecast {
  policy: MaintenancePolicyType;
  urgency: MaintenanceUrgency;
  nextDate?: Date;
  nextMileage?: number;
  daysLeft?: number;
  kmLeft?: number;
  reason: string;
}

/**
 * GoF: Strategy — інтерфейс політики планування ТО.
 * Сервіс ТО працює з будь-якою політикою однаково; конкретна стратегія
 * обирається за полем maintenancePolicy автомобіля.
 */
export interface MaintenancePolicy {
  readonly type: MaintenancePolicyType;
  readonly label: string;
  evaluate(subject: MaintenanceSubject, now: Date, thresholds: MaintenanceThresholds): MaintenanceForecast;
}

export const URGENCY_RANK: Record<MaintenanceUrgency, number> = { ok: 0, soon: 1, overdue: 2 };
