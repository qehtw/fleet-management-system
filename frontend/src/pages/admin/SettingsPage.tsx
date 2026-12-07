import { FormEvent, useEffect, useState } from 'react';
import { api } from '../../api/client';
import { Settings, VehicleTypeProfile } from '../../api/types';
import { Card, ErrorBox, Field, Loader, PageHeader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useSubmit } from '../../hooks/useSubmit';
import { fmtNumber } from '../../utils/format';
import { FUEL_LABELS, POLICY_LABELS } from '../../utils/labels';

export function SettingsPage() {
  const { data, loading, error, setData } = useApi<Settings>('/settings');
  const { data: types } = useApi<VehicleTypeProfile[]>('/vehicles/types');
  const [form, setForm] = useState({ companyName: '', expiryWarningDays: '', maintenanceSoonKm: '', maintenanceSoonDays: '' });
  const [saved, setSaved] = useState(false);
  const submitState = useSubmit();

  useEffect(() => {
    if (data)
      setForm({
        companyName: data.companyName,
        expiryWarningDays: String(data.expiryWarningDays),
        maintenanceSoonKm: String(data.maintenanceSoonKm),
        maintenanceSoonDays: String(data.maintenanceSoonDays),
      });
  }, [data]);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await submitState.run(() =>
      api<Settings>('/settings', {
        method: 'PATCH',
        body: {
          companyName: form.companyName,
          expiryWarningDays: Number(form.expiryWarningDays),
          maintenanceSoonKm: Number(form.maintenanceSoonKm),
          maintenanceSoonDays: Number(form.maintenanceSoonDays),
        },
      }),
    );
    if (res) {
      setData(res);
      setSaved(true);
    }
  };

  if (loading && !data) return <Loader />;

  return (
    <>
      <PageHeader title="Налаштування" subtitle="Параметри системи та довідник типів транспорту" />
      <ErrorBox message={error ?? submitState.error} />
      <div className="grid grid-2-1">
        <Card title="Параметри системи">
          {saved && <div className="alert alert-success">Налаштування збережено й застосовано без перезапуску</div>}
          <form className="form-grid" onSubmit={submit}>
            <Field label="Назва підприємства" span={2}>
              <input value={form.companyName} onChange={set('companyName')} required />
            </Field>
            <Field label="Попереджати про документи за, днів" hint="Страховка, техогляд, посвідчення, медогляд">
              <input type="number" min={1} max={365} value={form.expiryWarningDays} onChange={set('expiryWarningDays')} required />
            </Field>
            <Field label="«Скоро ТО» за пробігом, км">
              <input type="number" min={0} value={form.maintenanceSoonKm} onChange={set('maintenanceSoonKm')} required />
            </Field>
            <Field label="«Скоро ТО» за часом, днів">
              <input type="number" min={0} max={365} value={form.maintenanceSoonDays} onChange={set('maintenanceSoonDays')} required />
            </Field>
            <div className="span-2 row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" disabled={submitState.busy}>
                Зберегти
              </button>
            </div>
          </form>
        </Card>
        <Card title="Системні параметри">
          <dl className="kv">
            <dt>Перевірка строків</dt>
            <dd>кожні {data?.system.notificationScanMinutes} хв</dd>
            <dt>Тривалість сесії</dt>
            <dd>{data?.system.jwtExpiresIn}</dd>
          </dl>
          <p className="muted" style={{ marginTop: 12 }}>
            Змінюються у файлі .env сервера (NOTIFICATION_SCAN_MINUTES, JWT_EXPIRES_IN).
          </p>
        </Card>
      </div>
      <div style={{ height: 16 }} />
      <Card title="Довідник типів транспорту" className="flush">
        <p className="muted" style={{ padding: '0 20px 12px' }}>
          Значення за замовчуванням, які підставляються під час реєстрації нового автомобіля відповідного типу.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Тип</th>
                <th>Категорія посвідчення</th>
                <th>Пальне</th>
                <th className="num">Норма, л/100 км</th>
                <th>Політика ТО</th>
                <th className="num">Інтервал, км</th>
                <th className="num">Інтервал, днів</th>
              </tr>
            </thead>
            <tbody>
              {types?.map((t) => (
                <tr key={t.type}>
                  <td className="cell-main">{t.label}</td>
                  <td>{t.requiredLicenseCategory}</td>
                  <td>{FUEL_LABELS[t.defaultFuelType]}</td>
                  <td className="num">{t.fuelConsumption}</td>
                  <td>{POLICY_LABELS[t.maintenancePolicy]}</td>
                  <td className="num">{fmtNumber(t.maintenanceIntervalKm)}</td>
                  <td className="num">{t.maintenanceIntervalDays}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
