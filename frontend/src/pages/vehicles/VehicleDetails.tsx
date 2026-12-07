import { useState } from 'react';
import { api } from '../../api/client';
import { ExpenseSummary, Trip, Vehicle, VehicleStatus } from '../../api/types';
import { ExpiryBadge } from '../../components/ExpiryBadge';
import { Badge, Empty, ErrorBox, Loader, Modal } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useSubmit } from '../../hooks/useSubmit';
import { fmtDate, fmtDateTime, fmtKm, fmtMoney, fmtNumber } from '../../utils/format';
import { FUEL_LABELS, POLICY_LABELS, TRIP_STATUS, VEHICLE_STATUS, VEHICLE_TYPE_LABELS } from '../../utils/labels';

const MANUAL: VehicleStatus[] = ['available', 'maintenance', 'decommissioned'];

export function VehicleDetails({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { data: v, reload, loading } = useApi<Vehicle>(`/vehicles/${id}`);
  const { data: trips } = useApi<Trip[]>('/trips', { vehicle: id });
  const { data: costs } = useApi<ExpenseSummary>('/expenses/summary', { vehicle: id });
  const { busy, error, run } = useSubmit();
  const [target, setTarget] = useState<VehicleStatus | ''>('');

  const changeStatus = async () => {
    if (!target) return;
    const ok = await run(() => api(`/vehicles/${id}/status`, { method: 'PATCH', body: { status: target } }));
    if (ok) {
      setTarget('');
      reload();
      onChanged();
    }
  };

  const transitions = (v?.allowedTransitions ?? []).filter((s) => MANUAL.includes(s) && v?.status !== 'in_use');

  return (
    <Modal wide title={v ? `${v.brand} ${v.model} · ${v.plateNumber}` : 'Автомобіль'} onClose={onClose}>
      {loading && !v ? (
        <Loader />
      ) : v ? (
        <div className="stack">
          <ErrorBox message={error} />
          <div className="grid grid-2">
            <dl className="kv">
              <dt>Статус</dt>
              <dd>
                <Badge tone={VEHICLE_STATUS[v.status][1]}>{VEHICLE_STATUS[v.status][0]}</Badge>
              </dd>
              <dt>Тип</dt>
              <dd>{VEHICLE_TYPE_LABELS[v.type]} (кат. {v.requiredLicenseCategory})</dd>
              <dt>Рік / колір</dt>
              <dd>
                {v.year}
                {v.color ? ` · ${v.color}` : ''}
              </dd>
              <dt>VIN</dt>
              <dd>
                <code>{v.vin}</code>
              </dd>
              <dt>Пробіг</dt>
              <dd>{fmtKm(v.mileage)}</dd>
              <dt>Пальне</dt>
              <dd>
                {FUEL_LABELS[v.fuelType]}, {v.fuelConsumption} л/100 км
              </dd>
            </dl>
            <dl className="kv">
              <dt>Політика ТО</dt>
              <dd>{POLICY_LABELS[v.maintenancePolicy]}</dd>
              <dt>Інтервал</dt>
              <dd>
                {fmtNumber(v.maintenanceIntervalKm)} км / {v.maintenanceIntervalDays} дн.
              </dd>
              <dt>Останнє ТО</dt>
              <dd>
                {fmtDate(v.lastMaintenanceDate)} · {fmtKm(v.lastMaintenanceMileage)}
              </dd>
              <dt>Страховка</dt>
              <dd>
                <ExpiryBadge date={v.insuranceExpiry} />
              </dd>
              <dt>Техогляд</dt>
              <dd>
                <ExpiryBadge date={v.inspectionExpiry} />
              </dd>
              <dt>Витрати (усього)</dt>
              <dd>{fmtMoney(costs?.total ?? 0)}</dd>
            </dl>
          </div>
          {transitions.length > 0 && (
            <div className="row">
              <select value={target} onChange={(e) => setTarget(e.target.value as VehicleStatus)} style={{ width: 'auto' }}>
                <option value="">Змінити статус…</option>
                {transitions.map((s) => (
                  <option key={s} value={s}>
                    {VEHICLE_STATUS[s][0]}
                  </option>
                ))}
              </select>
              <button className="btn" disabled={!target || busy} onClick={changeStatus}>
                Застосувати
              </button>
              <span className="muted">Дозволені переходи визначає поточний стан авто</span>
            </div>
          )}
          {v.status === 'in_use' && <div className="alert alert-info">Авто в рейсі — статус зміниться після завершення поїздки.</div>}
          <div>
            <h3 style={{ fontSize: 14, marginBottom: 8 }}>Останні поїздки</h3>
            {!trips?.length ? (
              <Empty text="Поїздок ще не було" />
            ) : (
              <div className="table-wrap">
                <table>
                  <tbody>
                    {trips.slice(0, 6).map((t) => (
                      <tr key={t._id}>
                        <td>{fmtDateTime(t.departureAt)}</td>
                        <td>
                          {t.routeFrom} → {t.routeTo}
                        </td>
                        <td>{t.driver?.fullName}</td>
                        <td className="num">{t.distance ? fmtKm(t.distance) : '—'}</td>
                        <td>
                          <Badge tone={TRIP_STATUS[t.status][1]}>{TRIP_STATUS[t.status][0]}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
