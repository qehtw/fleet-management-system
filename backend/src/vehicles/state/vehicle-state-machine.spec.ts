import { InvalidStateTransitionError } from '../../common/errors/domain.error';
import { VehicleStatus } from '../vehicle.enums';
import { VehicleStateMachine } from './vehicle-state-machine';

describe('VehicleStateMachine', () => {
  it('allows the full trip cycle from available', () => {
    const sm = new VehicleStateMachine(VehicleStatus.Available);
    expect(sm.canAcceptTrip()).toBe(true);
    sm.startTrip();
    expect(sm.status).toBe(VehicleStatus.InUse);
    expect(sm.canAcceptTrip()).toBe(false);
    sm.finishTrip();
    expect(sm.status).toBe(VehicleStatus.Available);
  });

  it('forbids maintenance while the vehicle is on a trip', () => {
    const sm = new VehicleStateMachine(VehicleStatus.InUse);
    expect(() => sm.startMaintenance()).toThrow(InvalidStateTransitionError);
    expect(sm.status).toBe(VehicleStatus.InUse);
  });

  it('forbids starting a trip from maintenance or decommissioned', () => {
    expect(() => new VehicleStateMachine(VehicleStatus.Maintenance).startTrip()).toThrow(InvalidStateTransitionError);
    expect(() => new VehicleStateMachine(VehicleStatus.Decommissioned).startTrip()).toThrow(InvalidStateTransitionError);
  });

  it('can decommission from maintenance and recommission back to available', () => {
    const sm = new VehicleStateMachine(VehicleStatus.Maintenance);
    sm.decommission();
    expect(sm.status).toBe(VehicleStatus.Decommissioned);
    sm.recommission();
    expect(sm.status).toBe(VehicleStatus.Available);
  });

  it('resolves transitionTo(available) through the action of the current state', () => {
    expect(new VehicleStateMachine(VehicleStatus.InUse).transitionTo(VehicleStatus.Available).status).toBe(
      VehicleStatus.Available,
    );
    expect(new VehicleStateMachine(VehicleStatus.Maintenance).transitionTo(VehicleStatus.Available).status).toBe(
      VehicleStatus.Available,
    );
    expect(() => new VehicleStateMachine(VehicleStatus.Available).transitionTo(VehicleStatus.Available)).toThrow(
      InvalidStateTransitionError,
    );
  });

  it('exposes allowed transitions for each state', () => {
    expect(new VehicleStateMachine(VehicleStatus.Available).allowedTransitions()).toEqual([
      VehicleStatus.InUse,
      VehicleStatus.Maintenance,
      VehicleStatus.Decommissioned,
    ]);
    expect(new VehicleStateMachine(VehicleStatus.InUse).allowedTransitions()).toEqual([VehicleStatus.Available]);
  });
});
