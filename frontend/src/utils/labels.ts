import {
  DriverStatus,
  ExpenseCategory,
  FuelType,
  MaintenanceKind,
  MaintenancePolicyType,
  MaintenanceStatus,
  Role,
  TripStatus,
  Urgency,
  VehicleStatus,
  VehicleType,
} from '../api/types';

export type Tone = 'green' | 'blue' | 'amber' | 'red' | 'gray' | 'violet';

export const ROLE_LABELS: Record<Role, string> = { admin: 'Адміністратор', manager: 'Диспетчер', driver: 'Водій' };

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  car: 'Легковий',
  van: 'Фургон',
  truck: 'Вантажівка',
  bus: 'Автобус',
};

export const VEHICLE_STATUS: Record<VehicleStatus, [string, Tone]> = {
  available: ['Доступний', 'green'],
  in_use: ['У рейсі', 'blue'],
  maintenance: ['На обслуговуванні', 'amber'],
  decommissioned: ['Списаний', 'gray'],
};

export const FUEL_LABELS: Record<FuelType, string> = {
  petrol: 'Бензин',
  diesel: 'Дизель',
  lpg: 'Газ',
  electric: 'Електро',
  hybrid: 'Гібрид',
};

export const POLICY_LABELS: Record<MaintenancePolicyType, string> = {
  mileage: 'За пробігом',
  time: 'За часом',
  combined: 'Комбінована',
};

export const DRIVER_STATUS: Record<DriverStatus, [string, Tone]> = {
  active: ['Працює', 'green'],
  on_leave: ['У відпустці', 'amber'],
  dismissed: ['Звільнений', 'gray'],
};

export const TRIP_STATUS: Record<TripStatus, [string, Tone]> = {
  planned: ['Заплановано', 'violet'],
  in_progress: ['Триває', 'blue'],
  completed: ['Завершено', 'green'],
  cancelled: ['Скасовано', 'gray'],
};

export const MAINTENANCE_KIND: Record<MaintenanceKind, string> = {
  service: 'Планове ТО',
  repair: 'Ремонт',
  inspection: 'Техогляд',
};

export const MAINTENANCE_STATUS: Record<MaintenanceStatus, [string, Tone]> = {
  planned: ['Заплановано', 'violet'],
  in_progress: ['Виконується', 'amber'],
  completed: ['Виконано', 'green'],
  cancelled: ['Скасовано', 'gray'],
};

export const URGENCY: Record<Urgency, [string, Tone]> = {
  ok: ['У нормі', 'green'],
  soon: ['Скоро', 'amber'],
  overdue: ['Прострочено', 'red'],
};

export const EXPENSE_CATEGORY: Record<ExpenseCategory, [string, Tone]> = {
  fuel: ['Пальне', 'blue'],
  repair: ['Ремонт', 'red'],
  insurance: ['Страхування', 'violet'],
  maintenance: ['ТО', 'amber'],
  other: ['Інше', 'gray'],
};

export const LICENSE_CATEGORIES = ['A1', 'A', 'B1', 'B', 'C1', 'C', 'D1', 'D', 'BE', 'C1E', 'CE', 'D1E', 'DE', 'T'];

export function expiryTone(days: number | null, warn = 30): Tone {
  if (days === null) return 'gray';
  if (days < 0) return 'red';
  if (days <= warn) return 'amber';
  return 'green';
}
