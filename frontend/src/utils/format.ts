const dateFmt = new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('uk-UA', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const numberFmt = new Intl.NumberFormat('uk-UA');
const moneyFmt = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const fmtDate = (v?: string | Date | null) => (v ? dateFmt.format(new Date(v)) : '—');
export const fmtDateTime = (v?: string | Date | null) => (v ? dateTimeFmt.format(new Date(v)) : '—');
export const fmtNumber = (v?: number | null) => (v === undefined || v === null ? '—' : numberFmt.format(v));
export const fmtMoney = (v?: number | null) => (v === undefined || v === null ? '—' : `${moneyFmt.format(v)} ₴`);
export const fmtKm = (v?: number | null) => (v === undefined || v === null ? '—' : `${numberFmt.format(v)} км`);

export function daysLeft(v?: string | null): number | null {
  if (!v) return null;
  return Math.ceil((new Date(v).getTime() - Date.now()) / 86_400_000);
}

export const toInputDate = (v?: string | Date | null) => (v ? new Date(v).toISOString().slice(0, 10) : '');

export function toInputDateTime(v?: string | Date | null) {
  if (!v) return '';
  const d = new Date(v);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export const vehicleName = (v?: { brand?: string; model?: string; plateNumber?: string } | null) =>
  v ? `${v.brand ?? ''} ${v.model ?? ''}`.trim() + (v.plateNumber ? ` · ${v.plateNumber}` : '') : '—';
