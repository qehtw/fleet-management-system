import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DomainEvents, MaintenanceCompletedEvent } from '../../common/events/domain-events';
import { ExpenseCategory } from '../expense.schema';
import { ExpensesService } from '../expenses.service';

/**
 * GoF: Observer — підписник на maintenance.completed.
 * Модуль ТО не залежить від обліку витрат: він лише повідомляє про подію,
 * а цей слухач сам заносить вартість робіт у витрати.
 */
@Injectable()
export class MaintenanceCompletedExpenseListener {
  private readonly logger = new Logger(MaintenanceCompletedExpenseListener.name);

  constructor(private readonly expenses: ExpensesService) {}

  @OnEvent(DomainEvents.MaintenanceCompleted, { async: true })
  async handle(event: MaintenanceCompletedEvent) {
    if (event.cost <= 0) return;
    await this.expenses.recordMaintenanceCost({
      recordId: event.recordId,
      vehicleId: event.vehicleId,
      category: event.kind === 'repair' ? ExpenseCategory.Repair : ExpenseCategory.Maintenance,
      amount: event.cost,
      date: event.completedAt,
      description: event.title,
    });
    this.logger.log(`Витрату ${event.cost} грн за «${event.title}» додано для ${event.vehicleLabel}`);
  }
}
