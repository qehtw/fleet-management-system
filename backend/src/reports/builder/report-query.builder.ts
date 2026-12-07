import { BadRequestException } from '@nestjs/common';
import { isValidObjectId } from 'mongoose';
import { addDays, DAY_MS } from '../../common/utils/date.util';
import { ExpenseCategory } from '../../expenses/expense.schema';
import { Granularity, ReportQuery } from './report-query';

/**
 * GoF: Builder — покрокове складання параметрів звіту.
 * Контролер наповнює builder із query-параметрів, DashboardFacade — з коду
 * (напр. «поточний місяць»), а метод build() один раз перевіряє
 * узгодженість і підставляє значення за замовчуванням.
 */
export class ReportQueryBuilder {
  private from?: Date;
  private to?: Date;
  private vehicleIds: string[] = [];
  private driverId?: string;
  private categories: ExpenseCategory[] = [];
  private granularity?: Granularity;

  static create(): ReportQueryBuilder {
    return new ReportQueryBuilder();
  }

  period(from?: Date | string, to?: Date | string): this {
    if (from) this.from = new Date(from);
    if (to) this.to = new Date(to);
    return this;
  }

  lastDays(days: number, now = new Date()): this {
    this.to = now;
    this.from = addDays(now, -days);
    return this;
  }

  currentMonth(now = new Date()): this {
    this.from = new Date(now.getFullYear(), now.getMonth(), 1);
    this.to = now;
    return this;
  }

  vehicles(ids?: string | string[]): this {
    const list = typeof ids === 'string' ? ids.split(',') : ids ?? [];
    this.vehicleIds.push(...list.map((s) => s.trim()).filter(Boolean));
    return this;
  }

  driver(id?: string): this {
    if (id) this.driverId = id;
    return this;
  }

  withCategories(categories?: string | string[]): this {
    const list = typeof categories === 'string' ? categories.split(',') : categories ?? [];
    for (const c of list.map((s) => s.trim()).filter(Boolean)) {
      if (!Object.values(ExpenseCategory).includes(c as ExpenseCategory)) {
        throw new BadRequestException(`Невідома категорія витрат: ${c}`);
      }
      this.categories.push(c as ExpenseCategory);
    }
    return this;
  }

  groupBy(granularity?: string): this {
    if (!granularity) return this;
    if (!['day', 'week', 'month'].includes(granularity)) {
      throw new BadRequestException('groupBy має бути day, week або month');
    }
    this.granularity = granularity as Granularity;
    return this;
  }

  build(): ReportQuery {
    const to = this.to ?? new Date();
    const from = this.from ?? addDays(to, -30);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) throw new BadRequestException('Некоректна дата');
    if (from > to) throw new BadRequestException('Початок періоду пізніше за кінець');
    const invalid = [...this.vehicleIds, ...(this.driverId ? [this.driverId] : [])].find((id) => !isValidObjectId(id));
    if (invalid) throw new BadRequestException(`Некоректний ідентифікатор: ${invalid}`);

    const spanDays = (to.getTime() - from.getTime()) / DAY_MS;
    const groupBy = this.granularity ?? (spanDays <= 45 ? 'day' : spanDays <= 180 ? 'week' : 'month');
    return Object.freeze({
      from,
      to,
      vehicleIds: Object.freeze([...new Set(this.vehicleIds)]),
      driverId: this.driverId,
      categories: Object.freeze([...new Set(this.categories)]),
      groupBy,
    });
  }
}
