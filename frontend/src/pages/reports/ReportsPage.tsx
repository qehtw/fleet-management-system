import { useState } from 'react';
import { download } from '../../api/client';
import { Driver, ExpenseCategory, ReportResult, ValueType, Vehicle } from '../../api/types';
import { ChartView } from '../../components/Charts';
import { Icon } from '../../components/Icon';
import { Card, Empty, ErrorBox, Loader, PageHeader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { fmtDate, fmtMoney, fmtNumber, toInputDate } from '../../utils/format';
import { EXPENSE_CATEGORY } from '../../utils/labels';

const VEHICLE_TYPE_KEYS: Record<string, string> = { car: 'Легкові', van: 'Фургони', truck: 'Вантажівки', bus: 'Автобуси' };

const shortLabel = (l: string) => {
  if (VEHICLE_TYPE_KEYS[l]) return VEHICLE_TYPE_KEYS[l];
  const parts = l.split(' ');
  return parts.length === 3 && /^[А-ЯІЇЄҐ]/.test(l) ? `${parts[0]} ${parts[1][0]}. ${parts[2][0]}.` : l;
};

const PRESETS: [string, () => [Date, Date]][] = [
  ['30 днів', () => [new Date(Date.now() - 30 * 86_400_000), new Date()]],
  ['Цей місяць', () => [new Date(new Date().getFullYear(), new Date().getMonth(), 1), new Date()]],
  ['Минулий місяць', () => [new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1), new Date(new Date().getFullYear(), new Date().getMonth(), 0)]],
  ['3 місяці', () => [new Date(new Date().getFullYear(), new Date().getMonth() - 2, 1), new Date()]],
  ['Рік', () => [new Date(new Date().getFullYear(), 0, 1), new Date()]],
];

function formatValue(v: string | number, type: ValueType) {
  if (typeof v !== 'number') return v;
  if (type === 'money') return fmtMoney(v);
  if (type === 'percent') return `${fmtNumber(v)}%`;
  return fmtNumber(v);
}

function chartType(r: ReportResult, title: string): ValueType | 'km' {
  if (title.includes('грн') || r.key === 'costs') return 'money';
  if (title.includes('%')) return 'percent';
  if (title.includes('км') || title.includes('Пробіг')) return 'km';
  return 'number';
}

export function ReportsPage() {
  const { data: reports } = useApi<{ key: string; title: string; description: string }[]>('/reports');
  const { data: vehicles } = useApi<Vehicle[]>('/vehicles');
  const { data: drivers } = useApi<Driver[]>('/drivers');
  const [key, setKey] = useState('utilization');
  const [from, setFrom] = useState(toInputDate(new Date(new Date().getFullYear(), new Date().getMonth() - 2, 1)));
  const [to, setTo] = useState(toInputDate(new Date()));
  const [groupBy, setGroupBy] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [driver, setDriver] = useState('');
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const query = {
    from,
    to: `${to}T23:59:59`,
    groupBy,
    vehicles: vehicle,
    driver: key === 'costs' ? '' : driver,
    categories: key === 'costs' ? categories : [],
  };
  const { data: report, loading, error } = useApi<ReportResult>(`/reports/${key}`, query);
  const [dlError, setDlError] = useState<string | null>(null);

  const toggle = (c: ExpenseCategory) => setCategories((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]));

  return (
    <>
      <PageHeader
        title="Звіти"
        subtitle="Завантаженість, витрати та аналітика використання транспорту"
        actions={
          <button
            className="btn"
            disabled={!report}
            onClick={() => download(`/reports/${key}/csv`, query, `${key}-${from}-${to}.csv`).catch((e) => setDlError((e as Error).message))}
          >
            <Icon name="download" /> Експорт CSV
          </button>
        }
      />
      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        {reports?.map((r) => (
          <button key={r.key} className={`report-pick ${key === r.key ? 'active' : ''}`} onClick={() => setKey(r.key)}>
            <div className="cell-main">{r.title}</div>
            <div className="cell-sub">{r.description}</div>
          </button>
        ))}
      </div>
      <Card>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="row">
            {PRESETS.map(([label, range]) => (
              <button
                key={label}
                className="btn btn-sm"
                onClick={() => {
                  const [a, b] = range();
                  setFrom(toInputDate(a));
                  setTo(toInputDate(b));
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span className="muted">—</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
            <option value="">Групування: автоматично</option>
            <option value="day">По днях</option>
            <option value="week">По тижнях</option>
            <option value="month">По місяцях</option>
          </select>
          <select value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
            <option value="">Усі авто</option>
            {vehicles?.map((v) => (
              <option key={v._id} value={v._id}>
                {v.plateNumber} — {v.brand} {v.model}
              </option>
            ))}
          </select>
          {key !== 'costs' && (
            <select value={driver} onChange={(e) => setDriver(e.target.value)}>
              <option value="">Усі водії</option>
              {drivers?.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.fullName}
                </option>
              ))}
            </select>
          )}
        </div>
        {key === 'costs' && (
          <div className="row" style={{ marginTop: 12 }}>
            <span className="muted">Категорії:</span>
            {(Object.keys(EXPENSE_CATEGORY) as ExpenseCategory[]).map((c) => (
              <button key={c} className={`btn btn-sm ${categories.includes(c) ? 'btn-primary' : ''}`} onClick={() => toggle(c)}>
                {EXPENSE_CATEGORY[c][0]}
              </button>
            ))}
          </div>
        )}
      </Card>
      <div style={{ marginTop: 16 }}>
        <ErrorBox message={error ?? dlError} />
        {loading && !report ? (
          <Loader />
        ) : report ? (
          <div className="stack" style={{ opacity: loading ? 0.6 : 1 }}>
            <div className="muted">
              {report.title}: {fmtDate(report.period.from)} — {fmtDate(report.period.to)}
            </div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
              {report.summary.map((s) => (
                <div className="stat" key={s.label}>
                  <div>
                    <div className="stat-label">{s.label}</div>
                    <div className="stat-value" style={{ fontSize: s.type === 'text' ? 16 : 22 }}>
                      {formatValue(s.value, s.type)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-2">
              {report.charts.map((c) => (
                <Card key={c.title} title={c.title}>
                  <ChartView
                    chart={{ ...c, labels: c.labels.map(shortLabel) }}
                    type={chartType(report, c.title)}
                  />
                </Card>
              ))}
            </div>
            <Card title="Таблиця" className="flush">
              {!report.rows.length ? (
                <Empty />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {report.columns.map((c) => (
                          <th key={c.key} className={c.type === 'text' ? '' : 'num'}>
                            {c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows.map((r, i) => (
                        <tr key={i}>
                          {report.columns.map((c, ci) => (
                            <td key={c.key} className={c.type !== 'text' ? 'num' : ci === 0 ? 'cell-main' : ''}>
                              {formatValue(r[c.key] ?? '', c.type)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        ) : null}
      </div>
    </>
  );
}

