import { DomainError } from '../../common/errors/domain.error';
import { VehicleStatus } from '../../vehicles/vehicle.enums';
import { DriverStatus } from '../../drivers/driver.schema';

/** Мінімальні дані про авто й водія, потрібні для перевірок (без залежності від Mongoose). */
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
  /** Початок і кінець поїздки: документи мають бути чинні на весь період. */
  from: Date;
  to: Date;
  /** Чи має авто / водій інші поїздки, що перетинаються в часі. */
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

/**
 * GoF: Chain of Responsibility — базовий обробник.
 * Кожна ланка перевіряє одне правило; якщо воно порушене, ланцюжок
 * зупиняється з поясненням, інакше запит передається наступній ланці.
 */
export abstract class AssignmentHandler {
  private next: AssignmentHandler | null = null;

  /** Ідентифікатор правила (для коду помилки та UI). */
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

  /** Повертає текст порушення або null, якщо правило виконане. */
  protected abstract check(ctx: TripAssignmentContext): string | null;
}
