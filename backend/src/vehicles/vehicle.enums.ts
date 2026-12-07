export enum VehicleType {
  Car = 'car',
  Van = 'van',
  Truck = 'truck',
  Bus = 'bus',
}

export enum VehicleStatus {
  Available = 'available',
  InUse = 'in_use',
  Maintenance = 'maintenance',
  Decommissioned = 'decommissioned',
}

export enum FuelType {
  Petrol = 'petrol',
  Diesel = 'diesel',
  Lpg = 'lpg',
  Electric = 'electric',
  Hybrid = 'hybrid',
}

/** Політика планування ТО (див. maintenance/policies — Strategy). */
export enum MaintenancePolicyType {
  Mileage = 'mileage',
  Time = 'time',
  Combined = 'combined',
}
