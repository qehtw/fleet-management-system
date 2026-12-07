import { DomainError } from '../../common/errors/domain.error';
import { VehicleStatus } from '../../vehicles/vehicle.enums';
import { DriverStatus } from '../../drivers/driver.schema';

export interface AssignmentVehicle {
  plateNumber: string;
  status: VehicleStatus;
  requiredLicenseCategory: string;
  insuranceExpiry?: Date | null;
  inspectionExpiry?: Date | null;
}

export interface AssignmentDriver {
  fullName: string;
  status: DriverStatus;
  licenseCategories: string[];
  licenseExpiry: Date;
  medicalCheckExpiry: Date;
}

export interface TripAssignmentContext {
  vehicle: AssignmentVehicle;
  driver: AssignmentDriver;
  from: Date;
  to: Date;
  vehicleBooked: boolean;
  driverBusy: boolean;
}

export class TripAssignmentError extends DomainError {
  constructor(
    readonly rule: string,
    message: string,
  ) {
    super(message, `TRIP_RULE_${rule}`, 422);
  }
}

export abstract class AssignmentHandler {
  private next: AssignmentHandler | null = null;

  abstract readonly rule: string;
  abstract readonly description: string;

  setNext(handler: AssignmentHandler): AssignmentHandler {
    this.next = handler;
    return handler;
  }

  handle(ctx: TripAssignmentContext): void {
    const violation = this.check(ctx);
    if (violation) throw new TripAssignmentError(this.rule, violation);
    this.next?.handle(ctx);
  }

  protected abstract check(ctx: TripAssignmentContext): string | null;
}
