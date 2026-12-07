import { addDays } from '../../common/utils/date.util';
import { DriverStatus } from '../../drivers/driver.schema';
import { VehicleStatus } from '../../vehicles/vehicle.enums';
import { TripAssignmentContext, TripAssignmentError } from './assignment-handler';
import { LicenseCategoryHandler } from './assignment-handlers';
import { TripAssignmentValidator } from './trip-assignment.validator';

describe('TripAssignmentValidator', () => {
  const now = new Date('2026-12-07T08:00:00Z');
  const validator = new TripAssignmentValidator();

  const context = (overrides: {
    vehicle?: Partial<TripAssignmentContext['vehicle']>;
    driver?: Partial<TripAssignmentContext['driver']>;
    vehicleBooked?: boolean;
    driverBusy?: boolean;
  } = {}): TripAssignmentContext => ({
    vehicle: {
      plateNumber: 'BC1234AA',
      status: VehicleStatus.Available,
      requiredLicenseCategory: 'C',
      insuranceExpiry: addDays(now, 100),
      inspectionExpiry: addDays(now, 100),
      ...overrides.vehicle,
    },
    driver: {
      fullName: 'Test Driver',
      status: DriverStatus.Active,
      licenseCategories: ['B', 'C'],
      licenseExpiry: addDays(now, 365),
      medicalCheckExpiry: addDays(now, 180),
      ...overrides.driver,
    },
    from: now,
    to: addDays(now, 1),
    vehicleBooked: overrides.vehicleBooked ?? false,
    driverBusy: overrides.driverBusy ?? false,
  });

  const failedRule = (ctx: TripAssignmentContext) => validator.check(ctx).rule;

  it('passes when every rule is satisfied', () => {
    expect(() => validator.validate(context())).not.toThrow();
    expect(validator.check(context()).ok).toBe(true);
  });

  it.each([
    ['VEHICLE_AVAILABLE', context({ vehicle: { status: VehicleStatus.Maintenance } })],
    ['VEHICLE_AVAILABLE', context({ vehicleBooked: true })],
    ['DRIVER_ACTIVE', context({ driver: { status: DriverStatus.OnLeave } })],
    ['DRIVER_ACTIVE', context({ driverBusy: true })],
    ['LICENSE_VALID', context({ driver: { licenseExpiry: addDays(now, -1) } })],
    ['LICENSE_CATEGORY', context({ driver: { licenseCategories: ['B'] } })],
    ['MEDICAL_CHECK', context({ driver: { medicalCheckExpiry: addDays(now, -3) } })],
    ['INSURANCE_VALID', context({ vehicle: { insuranceExpiry: addDays(now, -10) } })],
    ['INSURANCE_VALID', context({ vehicle: { insuranceExpiry: null } })],
    ['INSPECTION_VALID', context({ vehicle: { inspectionExpiry: addDays(now, -10) } })],
  ])('stops at %s', (rule, ctx) => {
    expect(failedRule(ctx)).toBe(rule);
    expect(() => validator.validate(ctx)).toThrow(TripAssignmentError);
  });

  it('reports the first broken rule in chain order', () => {
    const ctx = context({
      vehicle: { status: VehicleStatus.InUse, insuranceExpiry: addDays(now, -1) },
      driver: { medicalCheckExpiry: addDays(now, -1) },
    });
    expect(failedRule(ctx)).toBe('VEHICLE_AVAILABLE');
  });

  it('requires documents to stay valid until the planned return', () => {
    const ctx = context({ driver: { medicalCheckExpiry: new Date(now.getTime() + 3_600_000) } });
    expect(failedRule(ctx)).toBe('MEDICAL_CHECK');
  });

  it('accepts a full category for its subcategory', () => {
    expect(LicenseCategoryHandler.satisfies(['B', 'C'], 'C1')).toBe(true);
    expect(LicenseCategoryHandler.satisfies(['B', 'C1'], 'C')).toBe(false);
    expect(LicenseCategoryHandler.satisfies(['d'], 'D')).toBe(true);
  });
});
