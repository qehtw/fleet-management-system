import { FormEvent, useEffect, useState } from 'react';
import { api } from '../../api/client';
import { AssignmentCheck, Driver, Vehicle } from '../../api/types';
import { Icon } from '../../components/Icon';
import { ErrorBox, Field, Modal } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useSubmit } from '../../hooks/useSubmit';
import { fmtKm, toInputDateTime } from '../../utils/format';
import { VEHICLE_STATUS } from '../../utils/labels';

function defaultTimes() {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(8, 0, 0, 0);
  const end = new Date(start);
  end.setHours(18);
  return { departureAt: toInputDateTime(start), plannedReturnAt: toInputDateTime(end) };
}

export function TripForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { data: vehicles } = useApi<Vehicle[]>('/vehicles');
  const { data: drivers } = useApi<Driver[]>('/drivers', { status: 'active' });
  const [form, setForm] = useState({ vehicle: '', driver: '', ...defaultTimes(), routeFrom: '', routeTo: '', purpose: '', notes: '' });
  const [check, setCheck] = useState<AssignmentCheck | null>(null);
  const { busy, error, run } = useSubmit();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  useEffect(() => {
    setCheck(null);
    if (!form.vehicle || !form.driver || !form.departureAt || !form.plannedReturnAt) return;
    const timer = setTimeout(() => {
      api<AssignmentCheck>('/trips/check', {
        method: 'POST',
        body: {
          vehicle: form.vehicle,
          driver: form.driver,
          departureAt: new Date(form.departureAt).toISOString(),
          plannedReturnAt: new Date(form.plannedReturnAt).toISOString(),
        },
      })
        .then(setCheck)
        .catch((e) => setCheck({ ok: false, message: (e as Error).message, rules: [] }));
    }, 250);
    return () => clearTimeout(timer);
  }, [form.vehicle, form.driver, form.departureAt, form.plannedReturnAt]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: Record<string, string> = {
      ...form,
      departureAt: new Date(form.departureAt).toISOString(),
      plannedReturnAt: new Date(form.plannedReturnAt).toISOString(),
    };
    if (!body.notes) delete body.notes;
    const ok = await run(() => api('/trips', { method: 'POST', body }));
    if (ok) onSaved();
  };

  const failedIndex = check?.rule ? check.rules.findIndex((r) => r.rule === check.rule) : -1;

  return (
    <Modal
      wide
      title="Нова поїздка"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Скасувати
          </button>
          <button className="btn btn-primary" form="trip-form" disabled={busy || !check?.ok}>
            {busy ? 'Збереження…' : 'Запланувати'}
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <form id="trip-form" className="form-grid" onSubmit={submit}>
        <Field label="Автомобіль">
          <select value={form.vehicle} onChange={set('vehicle')} required>
            <option value="">Оберіть авто…</option>
            {vehicles
              ?.filter((v) => v.status !== 'decommissioned')
              .map((v) => (
                <option key={v._id} value={v._id}>
                  {v.plateNumber} — {v.brand} {v.model} (кат. {v.requiredLicenseCategory}, {VEHICLE_STATUS[v.status][0].toLowerCase()})
                </option>
              ))}
          </select>
        </Field>
        <Field label="Водій">
          <select value={form.driver} onChange={set('driver')} required>
            <option value="">Оберіть водія…</option>
            {drivers?.map((d) => (
              <option key={d._id} value={d._id}>
                {d.fullName} ({d.licenseCategories.join(', ')})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Виїзд">
          <input type="datetime-local" value={form.departureAt} onChange={set('departureAt')} required />
        </Field>
        <Field label="Плановане повернення">
          <input type="datetime-local" value={form.plannedReturnAt} onChange={set('plannedReturnAt')} required />
        </Field>
        <Field label="Звідки">
          <input value={form.routeFrom} onChange={set('routeFrom')} placeholder="Львів, офіс" required />
        </Field>
        <Field label="Куди">
          <input value={form.routeTo} onChange={set('routeTo')} placeholder="Тернопіль, клієнт" required />
        </Field>
        <Field label="Мета поїздки" span={2}>
          <input value={form.purpose} onChange={set('purpose')} placeholder="Доставка товару, відрядження…" required />
        </Field>
        <Field label="Примітки" span={2}>
          <textarea value={form.notes} onChange={set('notes')} />
        </Field>
      </form>
      <div className="card" style={{ marginTop: 16, background: 'var(--surface-2)', boxShadow: 'none' }}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <strong>Перевірка допуску до рейсу</strong>
          {check && (check.ok ? <span className="badge badge-green">Можна призначити</span> : <span className="badge badge-red">Відмова</span>)}
        </div>
        {!check ? (
          <p className="muted">Оберіть авто, водія і час — система перевірить доступність, посвідчення, медогляд, страховку й техогляд.</p>
        ) : (
          <>
            {check.message && !check.ok && <ErrorBox message={check.message} />}
            <ul className="rules">
              {check.rules.map((r, i) => {
                const state = check.ok || i < failedIndex ? 'ok' : i === failedIndex ? 'fail' : 'skip';
                return (
                  <li key={r.rule} className={state}>
                    <Icon name={state === 'ok' ? 'check' : state === 'fail' ? 'x' : 'calendar'} size={15} />
                    {r.description}
                    {state === 'skip' && <span className="muted"> — не перевірялось</span>}
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {vehicles && form.vehicle && (
          <p className="muted" style={{ marginTop: 8 }}>
            Поточний пробіг авто: {fmtKm(vehicles.find((v) => v._id === form.vehicle)?.mileage)}
          </p>
        )}
      </div>
    </Modal>
  );
}
