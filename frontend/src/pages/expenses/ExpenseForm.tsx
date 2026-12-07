import { FormEvent, useState } from 'react';
import { api } from '../../api/client';
import { ExpenseCategory, Ref } from '../../api/types';
import { ErrorBox, Field, Modal } from '../../components/ui';
import { useSubmit } from '../../hooks/useSubmit';
import { toInputDate } from '../../utils/format';
import { EXPENSE_CATEGORY } from '../../utils/labels';

export function ExpenseForm({ vehicles, driverMode, onClose, onSaved }: { vehicles: Ref[]; driverMode: boolean; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    vehicle: '',
    category: 'fuel' as ExpenseCategory,
    amount: '',
    date: toInputDate(new Date()),
    liters: '',
    odometer: '',
    description: '',
  });
  const { busy, error, run } = useSubmit();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = { vehicle: form.vehicle, category: form.category, amount: Number(form.amount), date: form.date };
    if (form.liters) body.liters = Number(form.liters);
    if (form.odometer) body.odometer = Number(form.odometer);
    if (form.description) body.description = form.description;
    const ok = await run(() => api('/expenses', { method: 'POST', body }));
    if (ok) onSaved();
  };

  return (
    <Modal
      title={driverMode ? 'Чек за пальне' : 'Нова витрата'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Скасувати
          </button>
          <button className="btn btn-primary" form="expense-form" disabled={busy}>
            Зберегти
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <form id="expense-form" className="form-grid" onSubmit={submit}>
        <Field label="Автомобіль" span={2}>
          <select value={form.vehicle} onChange={set('vehicle')} required>
            <option value="">Оберіть авто…</option>
            {vehicles.map((v) => (
              <option key={v._id} value={v._id}>
                {v.plateNumber} — {v.brand} {v.model}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Категорія">
          <select value={form.category} onChange={set('category')} disabled={driverMode}>
            {(Object.keys(EXPENSE_CATEGORY) as ExpenseCategory[]).map((c) => (
              <option key={c} value={c}>
                {EXPENSE_CATEGORY[c][0]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Дата">
          <input type="date" value={form.date} onChange={set('date')} required />
        </Field>
        <Field label="Сума, грн">
          <input type="number" min={0} step="0.01" value={form.amount} onChange={set('amount')} required />
        </Field>
        {form.category === 'fuel' ? (
          <Field label="Літрів">
            <input type="number" min={0} step="0.1" value={form.liters} onChange={set('liters')} />
          </Field>
        ) : (
          <div />
        )}
        <Field label="Показник одометра, км">
          <input type="number" min={0} value={form.odometer} onChange={set('odometer')} />
        </Field>
        <Field label="Опис" span={2}>
          <input value={form.description} onChange={set('description')} placeholder="АЗС, СТО, номер полісу…" />
        </Field>
      </form>
    </Modal>
  );
}
