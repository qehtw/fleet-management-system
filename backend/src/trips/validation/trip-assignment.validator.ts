import { Injectable } from '@nestjs/common';
import { AssignmentHandler, TripAssignmentContext, TripAssignmentError } from './assignment-handler';
import {
  DriverActiveHandler,
  InspectionValidHandler,
  InsuranceValidHandler,
  LicenseCategoryHandler,
  LicenseValidHandler,
  MedicalCheckHandler,
  VehicleAvailableHandler,
} from './assignment-handlers';

export interface AssignmentCheckResult {
  ok: boolean;
  rule?: string;
  message?: string;
  rules: { rule: string; description: string }[];
}

/** Збирає ланцюжок перевірок у потрібному порядку та запускає його. */
@Injectable()
export class TripAssignmentValidator {
  private readonly handlers: AssignmentHandler[] = [
    new VehicleAvailableHandler(),
    new DriverActiveHandler(),
    new LicenseValidHandler(),
    new LicenseCategoryHandler(),
    new MedicalCheckHandler(),
    new InsuranceValidHandler(),
    new InspectionValidHandler(),
  ];
  private readonly chain: AssignmentHandler;

  constructor() {
    this.handlers.reduce((prev, next) => prev.setNext(next));
    this.chain = this.handlers[0];
  }

  /** Кидає TripAssignmentError на першому порушеному правилі. */
  validate(ctx: TripAssignmentContext): void {
    this.chain.handle(ctx);
  }

  /** Те саме, але повертає результат замість винятку (для попередньої перевірки в UI). */
  check(ctx: TripAssignmentContext): AssignmentCheckResult {
    const rules = this.handlers.map((h) => ({ rule: h.rule, description: h.description }));
    try {
      this.validate(ctx);
      return { ok: true, rules };
    } catch (e) {
      if (e instanceof TripAssignmentError) return { ok: false, rule: e.rule, message: e.message, rules };
      throw e;
    }
  }
}
