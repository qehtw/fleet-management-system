import { Injectable } from '@nestjs/common';
import { MaintenancePolicyType } from '../../vehicles/vehicle.enums';
import { MaintenancePolicy } from './maintenance-policy';
import { CombinedPolicy, MileageBasedPolicy, TimeBasedPolicy } from './policies';

@Injectable()
export class MaintenancePolicyResolver {
  private readonly policies = new Map<MaintenancePolicyType, MaintenancePolicy>([
    [MaintenancePolicyType.Mileage, new MileageBasedPolicy()],
    [MaintenancePolicyType.Time, new TimeBasedPolicy()],
    [MaintenancePolicyType.Combined, new CombinedPolicy()],
  ]);

  resolve(type?: MaintenancePolicyType): MaintenancePolicy {
    return this.policies.get(type ?? MaintenancePolicyType.Combined) ?? this.policies.get(MaintenancePolicyType.Combined)!;
  }

  list() {
    return [...this.policies.values()].map((p) => ({ type: p.type, label: p.label }));
  }
}
