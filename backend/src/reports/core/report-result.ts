export type ValueType = 'text' | 'number' | 'money' | 'percent';

export interface ReportColumn {
  key: string;
  label: string;
  type: ValueType;
}

export interface ReportSummaryItem {
  label: string;
  value: number | string;
  type: ValueType;
}

export interface ReportChart {
  title: string;
  kind: 'bar' | 'line' | 'pie';
  labels: string[];
  series: { name: string; data: number[] }[];
}

export type ReportRow = Record<string, string | number>;

/** Єдиний формат результату звіту — фронтенд рендерить будь-який звіт однаково. */
export interface ReportResult {
  key: string;
  title: string;
  description: string;
  period: { from: Date; to: Date; groupBy: string };
  generatedAt: Date;
  columns: ReportColumn[];
  rows: ReportRow[];
  summary: ReportSummaryItem[];
  charts: ReportChart[];
}
