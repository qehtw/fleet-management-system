import { FormEvent, useState } from 'react';
import { api } from '../../api/client';
import { Driver, DriverStatus } from '../../api/types';
import { ErrorBox, Field, Modal } from '../../components/ui';
import { useSubmit } from '../../hooks/useSubmit';
import { toInputDate } from '../../utils/format';
import { DRIVER_STATUS, LICENSE_CATEGORIES } from '../../utils/labels';

export function DriverForm({ driver, onClose, onSaved }: { driver?: Driver; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    fullName: driver?.fullName ?? '',
    phone: driver?.phone ?? '',
    email: driver?.email ?? '',
    birthDate: toInputDate(driver?.birthDate),
    licenseNumber: driver?.licenseNumber ?? '',
    licenseIssuedAt: toInputDate(driver?.licenseIssuedAt),
    licenseExpiry: toInputDate(driver?.licenseExpiry),
    experienceYears: driver ? String(driver.experienceYears) : '',
    medicalCheckDate: toInputDate(driver?.medicalCheckDate),
    medicalCheckExpiry: toInputDate(driver?.medicalCheckExpiry),
    status: driver?.status ?? 'active',
    notes: driver?.notes ?? '',
  });
  const [categories, setCategories] = useState<string[]>(driver?.licenseCategories ?? ['B']);
  const { busy, error, setError, run } = useSubmit();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const toggle = (c: string) => setCategories((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!categories.length) return setError('Оберіть хоча б одну категорію посвідчення');
    const body: Record<string, unknown> = { licenseCategories: categories };
    for (const [key, value] of Object.entries(form)) {
      if (value !== '') body[key] = key === 'experienceYears' ? Number(value) : value;
    }
    const ok = await run(() =>
      driver ? api(`/drivers/${driver._id}`, { method: 'PATCH', body }) : api('/drivers', { method: 'POST', body }),
    );
    if (ok) onSaved();
  };

  return (
    <Modal
      wide
      title={driver ? `Редагування: ${driver.fullName}` : 'Новий водій'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Скасувати
          </button>
          <button className="btn btn-primary" form="driver-form" disabled={busy}>
            {busy ? 'Збереження…' : 'Зберегти'}
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <form id="driver-form" className="form-grid" onSubmit={submit}>
        <Field label="ПІБ" span={2}>
          <input value={form.fullName} onChange={set('fullName')} required />
        </Field>
        <Field label="Телефон">
          <input value={form.phone} onChange={set('phone')} placeholder="+380…" required />
        </Field>
        <Field label="Email">
          <input type="email" value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Дата народження">
          <input type="date" value={form.birthDate} onChange={set('birthDate')} />
        </Field>
        <Field label="Статус">
          <select value={form.status} onChange={set('status')}>
            {(Object.keys(DRIVER_STATUS) as DriverStatus[]).map((s) => (
              <option key={s} value={s}>
                {DRIVER_STATUS[s][0]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Номер посвідчення">
          <input value={form.licenseNumber} onChange={set('licenseNumber')} required />
        </Field>
        <Field label="Водійський стаж, років">
          <input type="number" min={0} max={70} value={form.experienceYears} onChange={set('experienceYears')} />
        </Field>
        <Field label="Категорії посвідчення" span={2}>
          <div className="row">
            {LICENSE_CATEGORIES.map((c) => (
              <button
                type="button"
                key={c}
                className={`btn btn-sm ${categories.includes(c) ? 'btn-primary' : ''}`}
                onClick={() => toggle(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Посвідчення видано">
          <input type="date" value={form.licenseIssuedAt} onChange={set('licenseIssuedAt')} />
        </Field>
        <Field label="Посвідчення дійсне до">
          <input type="date" value={form.licenseExpiry} onChange={set('licenseExpiry')} required />
        </Field>
        <Field label="Дата медогляду">
          <input type="date" value={form.medicalCheckDate} onChange={set('medicalCheckDate')} />
        </Field>
        <Field label="Медогляд дійсний до">
          <input type="date" value={form.medicalCheckExpiry} onChange={set('medicalCheckExpiry')} required />
        </Field>
        <Field label="Примітки" span={2}>
          <textarea value={form.notes} onChange={set('notes')} />
        </Field>
      </form>
    </Modal>
  );
}
