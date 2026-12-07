import { FormEvent, useState } from 'react';
import { api } from '../../api/client';
import { MaintenanceKind, MaintenanceRecord, Vehicle } from '../../api/types';
import { ErrorBox, Field, Modal } from '../../components/ui';
import { useSubmit } from '../../hooks/useSubmit';
import { fmtKm, toInputDate, vehicleName } from '../../utils/format';
import { MAINTENANCE_KIND } from '../../utils/labels';

export function MaintenanceForm({ vehicles, onClose, onSaved }: { vehicles: Vehicle[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    vehicle: '',
    kind: 'service' as MaintenanceKind,
    title: '',
    scheduledDate: toInputDate(new Date(Date.now() + 86_400_000)),
    serviceProvider: '',
    description: '',
  });
  const { busy, error, run } = useSubmit();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''));
    const ok = await run(() => api('/maintenance', { method: 'POST', body }));
    if (ok) onSaved();
  };

  return (
    <Modal
      title="Запланувати обслуговування"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Скасувати
          </button>
          <button className="btn btn-primary" form="mnt-form" disabled={busy}>
            Зберегти
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <form id="mnt-form" className="form-grid" onSubmit={submit}>
        <Field label="Автомобіль" span={2}>
          <select value={form.vehicle} onChange={set('vehicle')} required>
            <option value="">Оберіть авто…</option>
            {vehicles
              .filter((v) => v.status !== 'decommissioned')
              .map((v) => (
                <option key={v._id} value={v._id}>
                  {v.plateNumber} — {v.brand} {v.model}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Вид робіт">
          <select value={form.kind} onChange={set('kind')}>
            {(Object.keys(MAINTENANCE_KIND) as MaintenanceKind[]).map((k) => (
              <option key={k} value={k}>
                {MAINTENANCE_KIND[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Дата">
          <input type="date" value={form.scheduledDate} onChange={set('scheduledDate')} required />
        </Field>
        <Field label="Назва робіт" span={2}>
          <input value={form.title} onChange={set('title')} placeholder="ТО-1: заміна оливи та фільтрів" required />
        </Field>
        <Field label="Виконавець (СТО)" span={2}>
          <input value={form.serviceProvider} onChange={set('serviceProvider')} />
        </Field>
        <Field label="Опис" span={2}>
          <textarea value={form.description} onChange={set('description')} />
        </Field>
      </form>
    </Modal>
  );
}

export function CompleteMaintenanceModal({ record, mileage, onClose, onSaved }: { record: MaintenanceRecord; mileage?: number; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    cost: '',
    mileageAtService: mileage !== undefined ? String(mileage) : '',
    serviceProvider: record.serviceProvider ?? '',
    inspectionValidUntil: '',
    notes: '',
  });
  const { busy, error, run } = useSubmit();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = { cost: Number(form.cost) };
    if (form.mileageAtService) body.mileageAtService = Number(form.mileageAtService);
    if (form.serviceProvider) body.serviceProvider = form.serviceProvider;
    if (form.inspectionValidUntil) body.inspectionValidUntil = form.inspectionValidUntil;
    if (form.notes) body.notes = form.notes;
    const ok = await run(() => api(`/maintenance/${record._id}/complete`, { method: 'POST', body }));
    if (ok) onSaved();
  };

  return (
    <Modal
      title="Завершення робіт"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Скасувати
          </button>
          <button className="btn btn-success" form="mnt-complete" disabled={busy}>
            Завершити
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <p className="muted" style={{ marginBottom: 12 }}>
        {vehicleName(record.vehicle)} · {record.title}
      </p>
      <form id="mnt-complete" className="form-grid" onSubmit={submit}>
        <Field label="Вартість, грн" hint="Автоматично потрапить у витрати">
          <input type="number" min={0} step="0.01" value={form.cost} onChange={set('cost')} required autoFocus />
        </Field>
        <Field label="Пробіг на момент робіт" hint={mileage !== undefined ? `поточний: ${fmtKm(mileage)}` : undefined}>
          <input type="number" min={0} value={form.mileageAtService} onChange={set('mileageAtService')} />
        </Field>
        <Field label="Виконавець" span={2}>
          <input value={form.serviceProvider} onChange={set('serviceProvider')} />
        </Field>
        {record.kind === 'inspection' && (
          <Field label="Новий техогляд дійсний до" span={2}>
            <input type="date" value={form.inspectionValidUntil} onChange={set('inspectionValidUntil')} />
          </Field>
        )}
        <Field label="Примітки" span={2}>
          <textarea value={form.notes} onChange={set('notes')} />
        </Field>
      </form>
    </Modal>
  );
}
