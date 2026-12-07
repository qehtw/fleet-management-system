export type Role = 'admin' | 'manager' | 'driver';
export type VehicleType = 'car' | 'van' | 'truck' | 'bus';
export type VehicleStatus = 'available' | 'in_use' | 'maintenance' | 'decommissioned';
export type FuelType = 'petrol' | 'diesel' | 'lpg' | 'electric' | 'hybrid';
export type MaintenancePolicyType = 'mileage' | 'time' | 'combined';
export type DriverStatus = 'active' | 'on_leave' | 'dismissed';
export type TripStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type MaintenanceKind = 'service' | 'repair' | 'inspection';
export type MaintenanceStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type ExpenseCategory = 'fuel' | 'repair' | 'insurance' | 'maintenance' | 'other';
export type Urgency = 'ok' | 'soon' | 'overdue';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  driverId?: string;
}

export interface User {
  _id: string;
  email: string;
  fullName: string;
  role: Role;
  active: boolean;
  driver?: { _id: string; fullName: string } | null;
  createdAt: string;
}

export interface Vehicle {
  _id: string;
  brand: string;
  model: string;
  year: number;
  vin: string;
  plateNumber: string;
  type: VehicleType;
  status: VehicleStatus;
  mileage: number;
  fuelType: FuelType;
  fuelConsumption: number;
  requiredLicenseCategory: string;
  maintenancePolicy: MaintenancePolicyType;
  maintenanceIntervalKm: number;
  maintenanceIntervalDays: number;
  lastMaintenanceDate?: string;
  lastMaintenanceMileage: number;
  insuranceExpiry?: string;
  inspectionExpiry?: string;
  color?: string;
  notes?: string;
  statusLabel?: string;
  allowedTransitions?: VehicleStatus[];
}

export interface VehicleTypeProfile {
  type: VehicleType;
  label: string;
  requiredLicenseCategory: string;
  fuelConsumption: number;
  defaultFuelType: FuelType;
  maintenanceIntervalKm: number;
  maintenanceIntervalDays: number;
  maintenancePolicy: MaintenancePolicyType;
}

export interface Driver {
  _id: string;
  fullName: string;
  phone: string;
  email?: string;
  birthDate?: string;
  licenseNumber: string;
  licenseCategories: string[];
  licenseIssuedAt?: string;
  licenseExpiry: string;
  experienceYears: number;
  medicalCheckDate?: string;
  medicalCheckExpiry: string;
  status: DriverStatus;
  notes?: string;
}

export interface Ref {
  _id: string;
  brand?: string;
  model?: string;
  plateNumber?: string;
  type?: VehicleType;
  fullName?: string;
  phone?: string;
}

export interface Trip {
  _id: string;
  vehicle: Ref;
  driver: Ref;
  departureAt: string;
  plannedReturnAt: string;
  returnedAt?: string;
  routeFrom: string;
  routeTo: string;
  purpose: string;
  status: TripStatus;
  startMileage?: number;
  endMileage?: number;
  distance: number;
  notes?: string;
}

export interface AssignmentCheck {
  ok: boolean;
  rule?: string;
  message?: string;
  rules: { rule: string; description: string }[];
}

export interface MaintenanceRecord {
  _id: string;
  vehicle: Ref;
  kind: MaintenanceKind;
  title: string;
  description?: string;
  scheduledDate: string;
  status: MaintenanceStatus;
  startedAt?: string;
  completedAt?: string;
  mileageAtService?: number;
  cost: number;
  serviceProvider?: string;
  notes?: string;
}

export interface MaintenanceForecast {
  vehicleId: string;
  vehicleLabel: string;
  plateNumber: string;
  mileage: number;
  policy: MaintenancePolicyType;
  policyLabel: string;
  urgency: Urgency;
  nextDate?: string;
  nextMileage?: number;
  daysLeft?: number;
  kmLeft?: number;
  reason: string;
  plannedRecordId?: string;
}

export interface Expense {
  _id: string;
  vehicle: Ref;
  category: ExpenseCategory;
  amount: number;
  date: string;
  description?: string;
  liters?: number;
  odometer?: number;
  driver?: Ref | null;
  maintenanceRecord?: string;
}

export interface ExpenseSummary {
  total: number;
  byCategory: { category: ExpenseCategory; label: string; total: number; count: number }[];
}

export interface Notification {
  _id: string;
  type: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export type ValueType = 'text' | 'number' | 'money' | 'percent';

export interface ReportChart {
  title: string;
  kind: 'bar' | 'line' | 'pie';
  labels: string[];
  series: { name: string; data: number[] }[];
}

export interface ReportResult {
  key: string;
  title: string;
  description: string;
  period: { from: string; to: string; groupBy: string };
  generatedAt: string;
  columns: { key: string; label: string; type: ValueType }[];
  rows: Record<string, string | number>[];
  summary: { label: string; value: string | number; type: ValueType }[];
  charts: ReportChart[];
}

export interface Settings {
  companyName: string;
  expiryWarningDays: number;
  maintenanceSoonKm: number;
  maintenanceSoonDays: number;
  system: { notificationScanMinutes: number; jwtExpiresIn: string };
}
