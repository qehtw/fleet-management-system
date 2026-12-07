import { DriverStatus } from '../../drivers/driver.schema';
import { VehicleStateMachine } from '../../vehicles/state/vehicle-state-machine';
import { formatDate } from '../../common/utils/date.util';
import { AssignmentHandler, TripAssignmentContext } from './assignment-handler';

export class VehicleAvailableHandler extends AssignmentHandler {
  readonly rule = 'VEHICLE_AVAILABLE';
  readonly description = 'Автомобіль доступний';

  protected check({ vehicle, vehicleBooked }: TripAssignmentContext): string | null {
    const state = new VehicleStateMachine(vehicle.status);
    if (!state.canAcceptTrip()) return `Автомобіль ${vehicle.plateNumber} недоступний (стан «${state.label}»)`;
    if (vehicleBooked) return `Автомобіль ${vehicle.plateNumber} уже призначено на іншу поїздку в цей час`;
    return null;
  }
}

export class DriverActiveHandler extends AssignmentHandler {
  readonly rule = 'DRIVER_ACTIVE';
  readonly description = 'Водій на роботі й вільний';

  protected check({ driver, driverBusy }: TripAssignmentContext): string | null {
    if (driver.status !== DriverStatus.Active) return `Водій ${driver.fullName} зараз не працює`;
    if (driverBusy) return `Водій ${driver.fullName} уже має поїздку в цей час`;
    return null;
  }
}

export class LicenseValidHandler extends AssignmentHandler {
  readonly rule = 'LICENSE_VALID';
  readonly description = 'Посвідчення водія чинне';

  protected check({ driver, to }: TripAssignmentContext): string | null {
    return new Date(driver.licenseExpiry) < to
      ? `Посвідчення водія ${driver.fullName} дійсне лише до ${formatDate(driver.licenseExpiry)}`
      : null;
  }
}

export class LicenseCategoryHandler extends AssignmentHandler {
  readonly rule = 'LICENSE_CATEGORY';
  readonly description = 'Категорія посвідчення відповідає типу авто';

  private static readonly covers: Record<string, string[]> = {
    B1: ['B1', 'B'],
    C1: ['C1', 'C'],
    D1: ['D1', 'D'],
  };

  static satisfies(categories: string[], required: string): boolean {
    const accepted = LicenseCategoryHandler.covers[required] ?? [required];
    return categories.some((c) => accepted.includes(c.toUpperCase()));
  }

  protected check({ driver, vehicle }: TripAssignmentContext): string | null {
    return LicenseCategoryHandler.satisfies(driver.licenseCategories, vehicle.requiredLicenseCategory)
      ? null
      : `Для ${vehicle.plateNumber} потрібна категорія ${vehicle.requiredLicenseCategory}, у водія: ${driver.licenseCategories.join(', ')}`;
  }
}

export class MedicalCheckHandler extends AssignmentHandler {
  readonly rule = 'MEDICAL_CHECK';
  readonly description = 'Медогляд водія чинний';

  protected check({ driver, to }: TripAssignmentContext): string | null {
    return new Date(driver.medicalCheckExpiry) < to
      ? `Медогляд водія ${driver.fullName} дійсний лише до ${formatDate(driver.medicalCheckExpiry)}`
      : null;
  }
}

export class InsuranceValidHandler extends AssignmentHandler {
  readonly rule = 'INSURANCE_VALID';
  readonly description = 'Страховка автомобіля чинна';

  protected check({ vehicle, to }: TripAssignmentContext): string | null {
    if (!vehicle.insuranceExpiry) return `Для ${vehicle.plateNumber} не вказано страховий поліс`;
    return new Date(vehicle.insuranceExpiry) < to
      ? `Страховка ${vehicle.plateNumber} дійсна лише до ${formatDate(vehicle.insuranceExpiry)}`
      : null;
  }
}

export class InspectionValidHandler extends AssignmentHandler {
  readonly rule = 'INSPECTION_VALID';
  readonly description = 'Техогляд автомобіля чинний';

  protected check({ vehicle, to }: TripAssignmentContext): string | null {
    if (!vehicle.inspectionExpiry) return null;
    return new Date(vehicle.inspectionExpiry) < to
      ? `Техогляд ${vehicle.plateNumber} дійсний лише до ${formatDate(vehicle.inspectionExpiry)}`
      : null;
  }
}
