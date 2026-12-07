import { FuelType, MaintenancePolicyType, VehicleStatus, VehicleType } from '../vehicle.enums';

/** Характеристики типу транспорту, що використовуються як значення за замовчуванням. */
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

/** Вхідні дані, з яких фабрика створює опис нового автомобіля. */
export interface VehicleInput {
  brand: string;
  model: string;
  year: number;
  vin: string;
  plateNumber: string;
  mileage?: number;
  fuelType?: FuelType;
  fuelConsumption?: number;
  maintenancePolicy?: MaintenancePolicyType;
  maintenanceIntervalKm?: number;
  maintenanceIntervalDays?: number;
  lastMaintenanceDate?: Date;
  lastMaintenanceMileage?: number;
  insuranceExpiry?: Date;
  inspectionExpiry?: Date;
  color?: string;
  notes?: string;
}

/** Готовий до збереження опис автомобіля (продукт фабрики). */
export interface VehicleBlueprint extends Required<Pick<VehicleInput, 'brand' | 'model' | 'year' | 'vin' | 'plateNumber'>> {
  type: VehicleType;
  status: VehicleStatus;
  mileage: number;
  fuelType: FuelType;
  fuelConsumption: number;
  requiredLicenseCategory: string;
  maintenancePolicy: MaintenancePolicyType;
  maintenanceIntervalKm: number;
  maintenanceIntervalDays: number;
  lastMaintenanceDate: Date;
  lastMaintenanceMileage: number;
  insuranceExpiry?: Date;
  inspectionExpiry?: Date;
  color?: string;
  notes?: string;
}

/**
 * GoF: Factory Method — абстрактний творець.
 * Алгоритм створення (create) спільний для всіх типів, а конкретні підкласи
 * перевизначають фабричний метод createProfile(), що визначає параметри типу
 * (категорію посвідчення, норму витрати пального, інтервали ТО).
 */
export abstract class VehicleCreator {
  protected abstract createProfile(): VehicleTypeProfile;

  get profile(): VehicleTypeProfile {
    return this.createProfile();
  }

  create(input: VehicleInput): VehicleBlueprint {
    const p = this.createProfile();
    const mileage = input.mileage ?? 0;
    return {
      brand: input.brand,
      model: input.model,
      year: input.year,
      vin: input.vin,
      plateNumber: input.plateNumber,
      type: p.type,
      status: VehicleStatus.Available,
      mileage,
      fuelType: input.fuelType ?? p.defaultFuelType,
      fuelConsumption: input.fuelConsumption ?? p.fuelConsumption,
      requiredLicenseCategory: p.requiredLicenseCategory,
      maintenancePolicy: input.maintenancePolicy ?? p.maintenancePolicy,
      maintenanceIntervalKm: input.maintenanceIntervalKm ?? p.maintenanceIntervalKm,
      maintenanceIntervalDays: input.maintenanceIntervalDays ?? p.maintenanceIntervalDays,
      lastMaintenanceDate: input.lastMaintenanceDate ?? new Date(),
      lastMaintenanceMileage: input.lastMaintenanceMileage ?? mileage,
      insuranceExpiry: input.insuranceExpiry,
      inspectionExpiry: input.inspectionExpiry,
      color: input.color,
      notes: input.notes,
    };
  }
}

export class CarCreator extends VehicleCreator {
  protected createProfile(): VehicleTypeProfile {
    return {
      type: VehicleType.Car,
      label: 'Легковий автомобіль',
      requiredLicenseCategory: 'B',
      fuelConsumption: 8,
      defaultFuelType: FuelType.Petrol,
      maintenanceIntervalKm: 15000,
      maintenanceIntervalDays: 365,
      maintenancePolicy: MaintenancePolicyType.Combined,
    };
  }
}

export class VanCreator extends VehicleCreator {
  protected createProfile(): VehicleTypeProfile {
    return {
      type: VehicleType.Van,
      label: 'Фургон',
      requiredLicenseCategory: 'B',
      fuelConsumption: 11,
      defaultFuelType: FuelType.Diesel,
      maintenanceIntervalKm: 20000,
      maintenanceIntervalDays: 365,
      maintenancePolicy: MaintenancePolicyType.Combined,
    };
  }
}

export class TruckCreator extends VehicleCreator {
  protected createProfile(): VehicleTypeProfile {
    return {
      type: VehicleType.Truck,
      label: 'Вантажівка',
      requiredLicenseCategory: 'C',
      fuelConsumption: 28,
      defaultFuelType: FuelType.Diesel,
      maintenanceIntervalKm: 30000,
      maintenanceIntervalDays: 180,
      maintenancePolicy: MaintenancePolicyType.Mileage,
    };
  }
}

export class BusCreator extends VehicleCreator {
  protected createProfile(): VehicleTypeProfile {
    return {
      type: VehicleType.Bus,
      label: 'Автобус',
      requiredLicenseCategory: 'D',
      fuelConsumption: 25,
      defaultFuelType: FuelType.Diesel,
      maintenanceIntervalKm: 25000,
      maintenanceIntervalDays: 180,
      maintenancePolicy: MaintenancePolicyType.Combined,
    };
  }
}
