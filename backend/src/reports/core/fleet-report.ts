import { ReportQuery } from '../builder/report-query';
import { ReportChart, ReportColumn, ReportResult, ReportRow, ReportSummaryItem } from './report-result';

export abstract class FleetReport<TData, TRow extends ReportRow = ReportRow> {
  abstract readonly key: string;
  abstract readonly title: string;
  abstract readonly description: string;

  async generate(query: ReportQuery): Promise<ReportResult> {
    const data = await this.collect(query);
    const rows = this.compute(data, query);
    return this.format(rows, query, data);
  }

  protected abstract collect(query: ReportQuery): Promise<TData>;

  protected abstract compute(data: TData, query: ReportQuery): TRow[];

  protected abstract columns(): ReportColumn[];

  protected summarize(_rows: TRow[], _query: ReportQuery, _data: TData): ReportSummaryItem[] {
    return [];
  }

  protected charts(_rows: TRow[], _query: ReportQuery, _data: TData): ReportChart[] {
    return [];
  }

  protected format(rows: TRow[], query: ReportQuery, data: TData): ReportResult {
    return {
      key: this.key,
      title: this.title,
      description: this.description,
      period: { from: query.from, to: query.to, groupBy: query.groupBy },
      generatedAt: new Date(),
      columns: this.columns(),
      rows,
      summary: this.summarize(rows, query, data),
      charts: this.charts(rows, query, data),
    };
  }
}

export const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;
