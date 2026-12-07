import { ReportQuery } from '../builder/report-query';
import { ReportChart, ReportColumn, ReportResult, ReportRow, ReportSummaryItem } from './report-result';

/**
 * GoF: Template Method — базовий клас звіту.
 * generate() задає незмінний алгоритм: зібрати дані → обчислити рядки →
 * сформувати результат. Підкласи реалізують кроки collect/compute і
 * за потреби перевизначають «гачки» summarize/charts.
 */
export abstract class FleetReport<TData, TRow extends ReportRow = ReportRow> {
  abstract readonly key: string;
  abstract readonly title: string;
  abstract readonly description: string;

  /** Шаблонний метод — не перевизначається підкласами. */
  async generate(query: ReportQuery): Promise<ReportResult> {
    const data = await this.collect(query);
    const rows = this.compute(data, query);
    return this.format(rows, query, data);
  }

  /** Крок 1: вибірка сирих даних з БД. */
  protected abstract collect(query: ReportQuery): Promise<TData>;

  /** Крок 2: агрегація даних у рядки звіту. */
  protected abstract compute(data: TData, query: ReportQuery): TRow[];

  /** Опис колонок таблиці. */
  protected abstract columns(): ReportColumn[];

  /** Гачок: підсумкові показники (за замовчуванням — немає). */
  protected summarize(_rows: TRow[], _query: ReportQuery, _data: TData): ReportSummaryItem[] {
    return [];
  }

  /** Гачок: дані для графіків (за замовчуванням — немає). */
  protected charts(_rows: TRow[], _query: ReportQuery, _data: TData): ReportChart[] {
    return [];
  }

  /** Крок 3: формування єдиного результату. */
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
