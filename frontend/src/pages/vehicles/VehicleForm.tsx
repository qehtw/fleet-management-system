import { FormEvent, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { FuelType, MaintenancePolicyType, Vehicle, VehicleType, VehicleTypeProfile } from '../../api/types';
import { ErrorBox, Field, Modal } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useSubmit } from '../../hooks/useSubmit';
import { toInputDate } from '../../utils/format';
import { FUEL_LABELS, POLICY_LABELS, VEHICLE_TYPE_LABELS } from '../../utils/labels';

type FormState = Record<string, string>;

const fromVehicle = (v?: Vehicle): FormState => ({
  type: v?.type ?? 'car',
  brand: v?.brand ?? '',
  model: v?.model ?? '',
  year: v ? String(v.year) : String(new Date().getFullYear()),
  vin: v?.vin ?? '',
  plateNumber: v?.plateNumber ?? '',
  color: v?.color ?? '',
  mileage: v ? String(v.mileage) : '',
  fuelType: v?.fuelType ?? '',
  fuelConsumption: v ? String(v.fuelConsumption) : '',
  maintenancePolicy: v?.maintenancePolicy ?? '',
  maintenanceIntervalKm: v ? String(v.maintenanceIntervalKm) : '',
  maintenanceIntervalDays: v ? String(v.maintenanceIntervalDays) : '',
  lastMaintenanceDate: toInputDate(v?.lastMaintenanceDate),
  lastMaintenanceMileage: v ? String(v.lastMaintenanceMileage) : '',
  insuranceExpiry: toInputDate(v?.insuranceExpiry),
  inspectionExpiry: toInputDate(v?.inspectionExpiry),
  notes: v?.notes ?? '',
});

const NUMBER_FIELDS = [
  'year',
  'mileage',
  'fuelConsumption',
  'maintenanceIntervalKm',
  'maintenanceIntervalDays',
  'lastMaintenanceMileage',
];

export function VehicleForm({ vehicle, onClose, onSaved }: { vehicle?: Vehicle; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<FormState>(() => fromVehicle(vehicle));
  const { data: profiles } = useApi<VehicleTypeProfile[]>('/vehicles/types');
  const { busy, error, run } = useSubmit();
  const profile = useMemo(() => profiles?.find((p) => p.type === form.type), [profiles, form.type]);
  const set = (key: string) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(form)) {
      if (value === '') continue;
      body[key] = NUMBER_FIELDS.includes(key) ? Number(value) : value;
    }
    if (vehicle) delete body.type;
    const ok = await run(() =>
      vehicle ? api(`/vehicles/${vehicle._id}`, { method: 'PATCH', body }) : api('/vehicles', { method: 'POST', body }),
    );
    if (ok) onSaved();
  };

  const ph = (value?: string | number) => (value !== undefined ? `за замовчуванням: ${value}` : '');

  return (
    <Modal
      wide
      title={vehicle ? `Редагування: ${vehicle.brand} ${vehicle.model}` : 'Новий автомобіль'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Скасувати
          </button>
          <button className="btn btn-primary" form="vehicle-form" disabled={busy}>
            {busy ? 'Збереження…' : 'Зберегти'}
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <form id="vehicle-form" className="form-grid" onSubmit={submit}>
        <Field label="Тип транспорту" hint={profile ? `Потрібна категорія посвідчення: ${profile.requiredLicenseCategory}` : undefined}>
          <select value={form.type} onChange={set('type')} disabled={!!vehicle}>
            {(Object.keys(VEHICLE_TYPE_LABELS) as VehicleType[]).map((t) => (
              <option key={t} value={t}>
                {VEHICLE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Державний номер">
          <input value={form.plateNumber} onChange={set('plateNumber')} placeholder="BC1234AA" required />
        </Field>
        <Field label="Марка">
          <input value={form.brand} onChange={set('brand')} required />
        </Field>
        <Field label="Модель">
          <input value={form.model} onChange={set('model')} required />
        </Field>
        <Field label="Рік випуску">
          <input type="number" min={1950} max={2100} value={form.year} onChange={set('year')} required />
        </Field>
        <Field label="VIN-код" hint="17 символів">
          <input value={form.vin} onChange={set('vin')} minLength={17} maxLength={17} required />
        </Field>
        <Field label="Пробіг, км">
          <input type="number" min={0} value={form.mileage} onChange={set('mileage')} />
        </Field>
        <Field label="Колір">
          <input value={form.color} onChange={set('color')} />
        </Field>
        <Field label="Тип пального">
          <select value={form.fuelType} onChange={set('fuelType')}>
            <option value="">{profile ? `За замовчуванням (${FUEL_LABELS[profile.defaultFuelType]})` : '—'}</option>
            {(Object.keys(FUEL_LABELS) as FuelType[]).map((f) => (
              <option key={f} value={f}>
                {FUEL_LABELS[f]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Норма витрати, л/100 км">
          <input type="number" step="0.1" min={0} value={form.fuelConsumption} onChange={set('fuelConsumption')} placeholder={ph(profile?.fuelConsumption)} />
        </Field>
        <Field label="Політика ТО">
          <select value={form.maintenancePolicy} onChange={set('maintenancePolicy')}>
            <option value="">{profile ? `За замовчуванням (${POLICY_LABELS[profile.maintenancePolicy]})` : '—'}</option>
            {(Object.keys(POLICY_LABELS) as MaintenancePolicyType[]).map((p) => (
              <option key={p} value={p}>
                {POLICY_LABELS[p]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Інтервал ТО, км">
          <input type="number" min={1} value={form.maintenanceIntervalKm} onChange={set('maintenanceIntervalKm')} placeholder={ph(profile?.maintenanceIntervalKm)} />
        </Field>
        <Field label="Інтервал ТО, днів">
          <input type="number" min={1} value={form.maintenanceIntervalDays} onChange={set('maintenanceIntervalDays')} placeholder={ph(profile?.maintenanceIntervalDays)} />
        </Field>
        <Field label="Дата останнього ТО">
          <input type="date" value={form.lastMaintenanceDate} onChange={set('lastMaintenanceDate')} />
        </Field>
        <Field label="Пробіг на останньому ТО, км">
          <input type="number" min={0} value={form.lastMaintenanceMileage} onChange={set('lastMaintenanceMileage')} />
        </Field>
        <Field label="Страховка дійсна до">
          <input type="date" value={form.insuranceExpiry} onChange={set('insuranceExpiry')} />
        </Field>
        <Field label="Техогляд дійсний до">
          <input type="date" value={form.inspectionExpiry} onChange={set('inspectionExpiry')} />
        </Field>
        <Field label="Примітки" span={2}>
          <textarea value={form.notes} onChange={set('notes')} />
        </Field>
      </form>
    </Modal>
  );
}
