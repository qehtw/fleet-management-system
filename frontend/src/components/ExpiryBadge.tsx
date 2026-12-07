import { daysLeft, fmtDate } from '../utils/format';
import { expiryTone } from '../utils/labels';
import { Badge } from './ui';

export function ExpiryBadge({ date, warnDays = 30 }: { date?: string | null; warnDays?: number }) {
  if (!date) return <span className="muted">не вказано</span>;
  const days = daysLeft(date);
  const tone = expiryTone(days, warnDays);
  if (tone === 'green') return <span>{fmtDate(date)}</span>;
  const hint = days !== null && days < 0 ? `прострочено ${-days} дн.` : `${days} дн.`;
  return (
    <span title={hint}>
      <Badge tone={tone}>
        {fmtDate(date)} · {hint}
      </Badge>
    </span>
  );
}
