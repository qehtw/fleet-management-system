import { InvalidStateTransitionError } from '../../common/errors/domain.error';
import { VehicleStatus } from '../vehicle.enums';
import { stateFor, VehicleState } from './vehicle-state';

/**
 * GoF: State — контекст. Зберігає поточний стан і делегує йому всі дії,
 * тож правила переходів живуть у класах станів, а не в if/switch сервісу.
 */
export class VehicleStateMachine {
  private state: VehicleState;

  constructor(status: VehicleStatus) {
    this.state = stateFor(status);
  }

  get status(): VehicleStatus {
    return this.state.status;
  }

  get label(): string {
    return this.state.label;
  }

  canAcceptTrip(): boolean {
    return this.state.canAcceptTrip();
  }

  allowedTransitions(): VehicleStatus[] {
    return this.state.allowedTransitions();
  }

  startTrip(): this {
    this.state = this.state.startTrip();
    return this;
  }

  finishTrip(): this {
    this.state = this.state.finishTrip();
    return this;
  }

  startMaintenance(): this {
    this.state = this.state.startMaintenance();
    return this;
  }

  finishMaintenance(): this {
    this.state = this.state.finishMaintenance();
    return this;
  }

  decommission(): this {
    this.state = this.state.decommission();
    return this;
  }

  recommission(): this {
    this.state = this.state.recommission();
    return this;
  }

  /** Перехід до цільового стану через відповідну дію поточного стану. */
  transitionTo(target: VehicleStatus): this {
    switch (target) {
      case VehicleStatus.InUse:
        return this.startTrip();
      case VehicleStatus.Maintenance:
        return this.startMaintenance();
      case VehicleStatus.Decommissioned:
        return this.decommission();
      case VehicleStatus.Available:
        if (this.status === VehicleStatus.InUse) return this.finishTrip();
        if (this.status === VehicleStatus.Maintenance) return this.finishMaintenance();
        if (this.status === VehicleStatus.Decommissioned) return this.recommission();
        throw new InvalidStateTransitionError('Автомобіль уже доступний');
      default:
        throw new InvalidStateTransitionError(`Невідомий стан: ${target}`);
    }
  }
}
