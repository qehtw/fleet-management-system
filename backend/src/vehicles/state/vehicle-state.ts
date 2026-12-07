import { InvalidStateTransitionError } from '../../common/errors/domain.error';
import { VehicleStatus } from '../vehicle.enums';

/**
 * GoF: State — абстрактний стан автомобіля.
 * Кожна дія (почати поїздку, відправити на ТО, списати …) за замовчуванням
 * заборонена; конкретні стани дозволяють лише ті переходи, які мають сенс
 * для них, і повертають новий стан.
 */
export abstract class VehicleState {
  abstract readonly status: VehicleStatus;
  abstract readonly label: string;
  protected abstract readonly transitions: readonly VehicleStatus[];

  allowedTransitions(): VehicleStatus[] {
    return [...this.transitions];
  }

  canTransitionTo(target: VehicleStatus): boolean {
    return this.transitions.includes(target);
  }

  /** Чи можна призначати авто на нову поїздку. */
  canAcceptTrip(): boolean {
    return false;
  }

  startTrip(): VehicleState {
    return this.deny('розпочати поїздку');
  }

  finishTrip(): VehicleState {
    return this.deny('завершити поїздку');
  }

  startMaintenance(): VehicleState {
    return this.deny('відправити на ТО');
  }

  finishMaintenance(): VehicleState {
    return this.deny('завершити ТО');
  }

  decommission(): VehicleState {
    return this.deny('списати');
  }

  recommission(): VehicleState {
    return this.deny('повернути в експлуатацію');
  }

  protected deny(action: string): never {
    throw new InvalidStateTransitionError(`Неможливо ${action}: автомобіль у стані «${this.label}»`);
  }
}

export class AvailableState extends VehicleState {
  readonly status = VehicleStatus.Available;
  readonly label = 'Доступний';
  protected readonly transitions = [VehicleStatus.InUse, VehicleStatus.Maintenance, VehicleStatus.Decommissioned];

  canAcceptTrip(): boolean {
    return true;
  }

  startTrip(): VehicleState {
    return new InUseState();
  }

  startMaintenance(): VehicleState {
    return new MaintenanceState();
  }

  decommission(): VehicleState {
    return new DecommissionedState();
  }
}

export class InUseState extends VehicleState {
  readonly status = VehicleStatus.InUse;
  readonly label = 'У рейсі';
  protected readonly transitions = [VehicleStatus.Available];

  finishTrip(): VehicleState {
    return new AvailableState();
  }
}

export class MaintenanceState extends VehicleState {
  readonly status = VehicleStatus.Maintenance;
  readonly label = 'На обслуговуванні';
  protected readonly transitions = [VehicleStatus.Available, VehicleStatus.Decommissioned];

  finishMaintenance(): VehicleState {
    return new AvailableState();
  }

  decommission(): VehicleState {
    return new DecommissionedState();
  }
}

export class DecommissionedState extends VehicleState {
  readonly status = VehicleStatus.Decommissioned;
  readonly label = 'Списаний';
  protected readonly transitions = [VehicleStatus.Available];

  recommission(): VehicleState {
    return new AvailableState();
  }
}

export function stateFor(status: VehicleStatus): VehicleState {
  switch (status) {
    case VehicleStatus.Available:
      return new AvailableState();
    case VehicleStatus.InUse:
      return new InUseState();
    case VehicleStatus.Maintenance:
      return new MaintenanceState();
    case VehicleStatus.Decommissioned:
      return new DecommissionedState();
    default:
      throw new InvalidStateTransitionError(`Невідомий стан автомобіля: ${status}`);
  }
}
