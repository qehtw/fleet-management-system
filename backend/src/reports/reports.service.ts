import { Injectable, NotFoundException } from '@nestjs/common';
import { ReportQuery } from './builder/report-query';
import { FleetReport } from './core/fleet-report';
import { ReportResult } from './core/report-result';
import { FleetCostReport } from './impl/fleet-cost.report';
import { UsageAnalyticsReport } from './impl/usage-analytics.report';
import { VehicleUtilizationReport } from './impl/vehicle-utilization.report';

/** Реєстр звітів: контролер звертається до будь-якого звіту через спільний інтерфейс FleetReport. */
@Injectable()
export class ReportsService {
  private readonly reports: Map<string, FleetReport<unknown>>;

  constructor(utilization: VehicleUtilizationReport, costs: FleetCostReport, usage: UsageAnalyticsReport) {
    this.reports = new Map<string, FleetReport<unknown>>(
      [utilization, costs, usage].map((r) => [r.key, r as FleetReport<unknown>]),
    );
  }

  list() {
    return [...this.reports.values()].map((r) => ({ key: r.key, title: r.title, description: r.description }));
  }

  generate(key: string, query: ReportQuery): Promise<ReportResult> {
    const report = this.reports.get(key);
    if (!report) throw new NotFoundException(`Звіт «${key}» не існує`);
    return report.generate(query);
  }

  /** Експорт результату у CSV (роздільник «;», BOM — щоб Excel коректно показав кирилицю). */
  toCsv(result: ReportResult): string {
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      result.columns.map((c) => esc(c.label)).join(';'),
      ...result.rows.map((r) => result.columns.map((c) => esc(r[c.key])).join(';')),
    ];
    return '﻿' + lines.join('\r\n');
  }
}
