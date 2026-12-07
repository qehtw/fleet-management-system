import { useMemo, useState } from 'react';
import { api } from '../../api/client';
import { Expense, ExpenseCategory, ExpenseSummary, Ref, Trip, Vehicle } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { Icon } from '../../components/Icon';
import { Pagination, usePaged } from '../../components/Pagination';
import { Badge, Card, Empty, ErrorBox, Loader, PageHeader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { fmtDate, fmtMoney, fmtNumber } from '../../utils/format';
import { EXPENSE_CATEGORY } from '../../utils/labels';
import { ExpenseForm } from './ExpenseForm';

const CATEGORIES = Object.keys(EXPENSE_CATEGORY) as ExpenseCategory[];

export function ExpensesPage() {
  const { hasRole } = useAuth();
  const staff = hasRole('admin', 'manager');
  const [vehicle, setVehicle] = useState('');
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const query = { vehicle, category: categories, from, to: to ? `${to}T23:59:59` : '' };
  const { data, loading, error, reload } = useApi<Expense[]>('/expenses', query);
  const summary = useApi<ExpenseSummary>(staff ? '/expenses/summary' : null, query);
  const { data: vehicles } = useApi<Vehicle[]>(staff ? '/vehicles' : null);
  const { data: myTrips } = useApi<Trip[]>(staff ? null : '/trips');
  const paged = usePaged(data, 25);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const vehicleOptions: Ref[] = useMemo(() => {
    if (staff) return (vehicles ?? []).filter((v) => v.status !== 'decommissioned');
    const map = new Map<string, Ref>();
    myTrips?.forEach((t) => t.vehicle && map.set(t.vehicle._id, t.vehicle));
    return [...map.values()];
  }, [staff, vehicles, myTrips]);

  const toggle = (c: ExpenseCategory) => setCategories((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));

  const remove = async (e: Expense) => {
    if (!confirm('Видалити витрату?')) return;
    try {
      await api(`/expenses/${e._id}`, { method: 'DELETE' });
      reload();
      summary.reload();
    } catch (err) {
      setActionError((err as Error).message);
    }
  };

  const total = data?.reduce((s, e) => s + e.amount, 0) ?? 0;

  return (
    <>
      <PageHeader
        title={staff ? 'Витрати' : 'Мої витрати на пальне'}
        subtitle={data ? `${data.length} записів на суму ${fmtMoney(total)}` : 'Пальне, ремонт, страхування, ТО та інше'}
        actions={
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Icon name="plus" /> {staff ? 'Додати витрату' : 'Додати чек'}
          </button>
        }
      />
      {staff && summary.data && (
        <div className="grid grid-4" style={{ marginBottom: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
          <div className="stat">
            <div>
              <div className="stat-label">Разом</div>
              <div className="stat-value">{fmtMoney(summary.data.total)}</div>
            </div>
          </div>
          {summary.data.byCategory.map((c) => (
            <div className="stat" key={c.category}>
              <div>
                <div className="stat-label">
                  <Badge tone={EXPENSE_CATEGORY[c.category][1]}>{c.label}</Badge>
                </div>
                <div className="stat-value" style={{ fontSize: 18, marginTop: 4 }}>
                  {fmtMoney(c.total)}
                </div>
                <div className="stat-hint">{c.count} записів</div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Card className="flush">
        <div className="toolbar" style={{ padding: '16px 20px 0' }}>
          {staff && (
            <select value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
              <option value="">Усі авто</option>
              {vehicles?.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.plateNumber} — {v.brand} {v.model}
                </option>
              ))}
            </select>
          )}
          {staff &&
            CATEGORIES.map((c) => (
              <button key={c} className={`btn btn-sm ${categories.includes(c) ? 'btn-primary' : ''}`} onClick={() => toggle(c)}>
                {EXPENSE_CATEGORY[c][0]}
              </button>
            ))}
          <span className="muted">Період:</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div style={{ padding: '0 20px' }}>
          <ErrorBox message={error ?? actionError} />
        </div>
        {loading && !data ? (
          <Loader />
        ) : !data?.length ? (
          <Empty text="Витрат не знайдено" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Автомобіль</th>
                  <th>Категорія</th>
                  <th>Опис</th>
                  {staff && <th>Водій</th>}
                  <th className="num">Літрів</th>
                  <th className="num">Сума</th>
                  {staff && <th />}
                </tr>
              </thead>
              <tbody>
                {paged.slice.map((e) => (
                  <tr key={e._id}>
                    <td>{fmtDate(e.date)}</td>
                    <td>
                      <div className="cell-main">{e.vehicle?.plateNumber}</div>
                      <div className="cell-sub">
                        {e.vehicle?.brand} {e.vehicle?.model}
                      </div>
                    </td>
                    <td>
                      <Badge tone={EXPENSE_CATEGORY[e.category][1]}>{EXPENSE_CATEGORY[e.category][0]}</Badge>
                    </td>
                    <td className="cell-sub">
                      {e.description ?? '—'}
                      {e.maintenanceRecord && ' · створено із запису ТО'}
                    </td>
                    {staff && <td className="cell-sub">{e.driver?.fullName ?? '—'}</td>}
                    <td className="num">{e.liters ? fmtNumber(e.liters) : '—'}</td>
                    <td className="num cell-main">{fmtMoney(e.amount)}</td>
                    {staff && (
                      <td className="actions">
                        {!e.maintenanceRecord && (
                          <button className="icon-btn" title="Видалити" onClick={() => remove(e)}>
                            <Icon name="trash" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination {...paged} />
          </div>
        )}
      </Card>
      {creating && (
        <ExpenseForm
          vehicles={vehicleOptions}
          driverMode={!staff}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            reload();
            summary.reload();
          }}
        />
      )}
    </>
  );
}
