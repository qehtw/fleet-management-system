import { MaintenancePolicyType } from '../../vehicles/vehicle.enums';

export interface MaintenanceSubject {
  mileage: number;
  maintenanceIntervalKm: number;
  maintenanceIntervalDays: number;
  lastMaintenanceDate?: Date | null;
  lastMaintenanceMileage?: number | null;
}

export interface MaintenanceThresholds {
  soonKm: number;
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

export interface MaintenancePolicy {
  readonly type: MaintenancePolicyType;
  readonly label: string;
  evaluate(subject: MaintenanceSubject, now: Date, thresholds: MaintenanceThresholds): MaintenanceForecast;
}

export const URGENCY_RANK: Record<MaintenanceUrgency, number> = { ok: 0, soon: 1, overdue: 2 };
