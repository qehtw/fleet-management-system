import { FuelType, MaintenancePolicyType, VehicleStatus, VehicleType } from '../vehicle.enums';
import { VehicleFactory } from './vehicle.factory';

describe('VehicleFactory', () => {
  const factory = new VehicleFactory();
  const input = { brand: 'MAN', model: 'TGS', year: 2019, vin: 'WMA06XZZ1KM123456', plateNumber: 'BC5555AE' };

  it('applies type defaults', () => {
    const truck = factory.create(VehicleType.Truck, input);
    expect(truck).toMatchObject({
      type: VehicleType.Truck,
      status: VehicleStatus.Available,
      requiredLicenseCategory: 'C',
      fuelType: FuelType.Diesel,
      maintenanceIntervalKm: 30000,
      maintenancePolicy: MaintenancePolicyType.Mileage,
    });
    expect(factory.create(VehicleType.Bus, input).requiredLicenseCategory).toBe('D');
  });

  it('keeps explicit values over defaults', () => {
    const car = factory.create(VehicleType.Car, { ...input, fuelConsumption: 6.5, mileage: 1000 });
    expect(car.fuelConsumption).toBe(6.5);
    expect(car.lastMaintenanceMileage).toBe(1000);
  });

  it('lists a profile for every vehicle type', () => {
    expect(factory.profiles().map((p) => p.type).sort()).toEqual(Object.values(VehicleType).sort());
  });
});
