import { addDays, daysBetween } from '../../common/utils/date.util';
import { MaintenancePolicyType } from '../../vehicles/vehicle.enums';
import {
  MaintenanceForecast,
  MaintenancePolicy,
  MaintenanceSubject,
  MaintenanceThresholds,
  MaintenanceUrgency,
  URGENCY_RANK,
} from './maintenance-policy';

/** ТО за пробігом: кожні N км від останнього обслуговування. */
export class MileageBasedPolicy implements MaintenancePolicy {
  readonly type = MaintenancePolicyType.Mileage;
  readonly label = 'За пробігом';

  evaluate(v: MaintenanceSubject, _now: Date, t: MaintenanceThresholds): MaintenanceForecast {
    const nextMileage = (v.lastMaintenanceMileage ?? 0) + v.maintenanceIntervalKm;
    const kmLeft = nextMileage - v.mileage;
    const urgency: MaintenanceUrgency = kmLeft <= 0 ? 'overdue' : kmLeft <= t.soonKm ? 'soon' : 'ok';
    const reason =
      kmLeft <= 0 ? `ТО прострочено на ${Math.abs(kmLeft)} км` : `До ТО залишилось ${kmLeft} км (на ${nextMileage} км)`;
    return { policy: this.type, urgency, nextMileage, kmLeft, reason };
  }
}

/** ТО за часом: кожні N днів від останнього обслуговування. */
export class TimeBasedPolicy implements MaintenancePolicy {
  readonly type = MaintenancePolicyType.Time;
  readonly label = 'За часом';

  evaluate(v: MaintenanceSubject, now: Date, t: MaintenanceThresholds): MaintenanceForecast {
    if (!v.lastMaintenanceDate) {
      return { policy: this.type, urgency: 'overdue', nextDate: now, daysLeft: 0, reason: 'Немає даних про останнє ТО' };
    }
    const nextDate = addDays(new Date(v.lastMaintenanceDate), v.maintenanceIntervalDays);
    const daysLeft = daysBetween(now, nextDate);
    const urgency: MaintenanceUrgency = daysLeft <= 0 ? 'overdue' : daysLeft <= t.soonDays ? 'soon' : 'ok';
    const reason = daysLeft <= 0 ? `ТО прострочено на ${Math.abs(daysLeft)} дн.` : `До ТО залишилось ${daysLeft} дн.`;
    return { policy: this.type, urgency, nextDate, daysLeft, reason };
  }
}

/** Комбінована: ТО потрібне за тим критерієм, що настає раніше (пробіг або час). */
export class CombinedPolicy implements MaintenancePolicy {
  readonly type = MaintenancePolicyType.Combined;
  readonly label = 'Комбінована';

  constructor(
    private readonly byMileage: MaintenancePolicy = new MileageBasedPolicy(),
    private readonly byTime: MaintenancePolicy = new TimeBasedPolicy(),
  ) {}

  evaluate(v: MaintenanceSubject, now: Date, t: MaintenanceThresholds): MaintenanceForecast {
    const m = this.byMileage.evaluate(v, now, t);
    const d = this.byTime.evaluate(v, now, t);
    const worst = URGENCY_RANK[m.urgency] >= URGENCY_RANK[d.urgency] ? m : d;
    return {
      policy: this.type,
      urgency: worst.urgency,
      nextDate: d.nextDate,
      nextMileage: m.nextMileage,
      daysLeft: d.daysLeft,
      kmLeft: m.kmLeft,
      reason: worst.reason,
    };
  }
}
