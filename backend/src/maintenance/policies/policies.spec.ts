import { addDays } from '../../common/utils/date.util';
import { MaintenancePolicyType } from '../../vehicles/vehicle.enums';
import { MaintenanceSubject } from './maintenance-policy';
import { MaintenancePolicyResolver } from './maintenance-policy.resolver';
import { CombinedPolicy, MileageBasedPolicy, TimeBasedPolicy } from './policies';

describe('Maintenance policies', () => {
  const now = new Date('2026-12-07T00:00:00Z');
  const thresholds = { soonKm: 1000, soonDays: 14 };
  const subject = (overrides: Partial<MaintenanceSubject> = {}): MaintenanceSubject => ({
    mileage: 50000,
    maintenanceIntervalKm: 15000,
    maintenanceIntervalDays: 365,
    lastMaintenanceMileage: 45000,
    lastMaintenanceDate: addDays(now, -100),
    ...overrides,
  });

  describe('MileageBasedPolicy', () => {
    const policy = new MileageBasedPolicy();

    it('computes the next service mileage', () => {
      const f = policy.evaluate(subject(), now, thresholds);
      expect(f).toMatchObject({ urgency: 'ok', nextMileage: 60000, kmLeft: 10000 });
    });

    it('marks service as soon and overdue', () => {
      expect(policy.evaluate(subject({ mileage: 59500 }), now, thresholds).urgency).toBe('soon');
      expect(policy.evaluate(subject({ mileage: 61000 }), now, thresholds)).toMatchObject({
        urgency: 'overdue',
        kmLeft: -1000,
      });
    });
  });

  describe('TimeBasedPolicy', () => {
    const policy = new TimeBasedPolicy();

    it('computes the next service date', () => {
      const f = policy.evaluate(subject(), now, thresholds);
      expect(f.urgency).toBe('ok');
      expect(f.daysLeft).toBe(265);
      expect(f.nextDate).toEqual(addDays(now, 265));
    });

    it('marks service as soon, overdue or overdue without history', () => {
      expect(policy.evaluate(subject({ lastMaintenanceDate: addDays(now, -360) }), now, thresholds).urgency).toBe('soon');
      expect(policy.evaluate(subject({ lastMaintenanceDate: addDays(now, -400) }), now, thresholds).urgency).toBe('overdue');
      expect(policy.evaluate(subject({ lastMaintenanceDate: null }), now, thresholds).urgency).toBe('overdue');
    });
  });

  describe('CombinedPolicy', () => {
    const policy = new CombinedPolicy();

    it('takes the most urgent criterion', () => {
      const byTime = policy.evaluate(subject({ lastMaintenanceDate: addDays(now, -370) }), now, thresholds);
      expect(byTime.urgency).toBe('overdue');
      expect(byTime.reason).toContain('дн.');

      const byMileage = policy.evaluate(subject({ mileage: 59800 }), now, thresholds);
      expect(byMileage.urgency).toBe('soon');
      expect(byMileage.reason).toContain('км');
    });

    it('returns both the next date and the next mileage', () => {
      const f = policy.evaluate(subject(), now, thresholds);
      expect(f.nextMileage).toBe(60000);
      expect(f.nextDate).toEqual(addDays(now, 265));
      expect(f.policy).toBe(MaintenancePolicyType.Combined);
    });
  });

  it('resolver picks the strategy by vehicle policy type', () => {
    const resolver = new MaintenancePolicyResolver();
    expect(resolver.resolve(MaintenancePolicyType.Mileage)).toBeInstanceOf(MileageBasedPolicy);
    expect(resolver.resolve(MaintenancePolicyType.Time)).toBeInstanceOf(TimeBasedPolicy);
    expect(resolver.resolve(undefined)).toBeInstanceOf(CombinedPolicy);
  });
});
