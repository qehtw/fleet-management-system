export const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function daysBetween(from: Date, to: Date): number {
  return Math.ceil((to.getTime() - from.getTime()) / DAY_MS);
}

/** Повертає межі періоду [from, to]; за замовчуванням — останні 30 днів. */
export function resolvePeriod(from?: string, to?: string): { from: Date; to: Date } {
  const end = to ? new Date(to) : new Date();
  const start = from ? new Date(from) : addDays(end, -30);
  return { from: start, to: end };
}

/** Дата у форматі ДД.ММ.РРРР. */
export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
