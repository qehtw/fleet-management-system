import { Granularity } from '../builder/report-query';

const pad = (n: number) => String(n).padStart(2, '0');

/** Початок інтервалу (день / тиждень з понеділка / місяць), до якого належить дата. */
function bucketStart(date: Date, g: Granularity): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (g === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (g === 'month') d.setDate(1);
  return d;
}

export function bucketLabel(date: Date, g: Granularity): string {
  const d = bucketStart(date, g);
  if (g === 'month') return `${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
  if (g === 'week') return `тиж. ${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
}

/** Усі мітки інтервалів у періоді — щоб на графіку були і «порожні» дні/тижні. */
export function bucketLabels(from: Date, to: Date, g: Granularity): string[] {
  const labels: string[] = [];
  const cur = bucketStart(from, g);
  while (cur <= to) {
    labels.push(bucketLabel(cur, g));
    if (g === 'day') cur.setDate(cur.getDate() + 1);
    else if (g === 'week') cur.setDate(cur.getDate() + 7);
    else cur.setMonth(cur.getMonth() + 1);
  }
  return labels;
}

/** Тривалість перетину інтервалу [start, end] з періодом [from, to], у годинах. */
export function overlapHours(start: Date, end: Date, from: Date, to: Date): number {
  const s = Math.max(start.getTime(), from.getTime());
  const e = Math.min(end.getTime(), to.getTime());
  return e > s ? (e - s) / 3_600_000 : 0;
}
