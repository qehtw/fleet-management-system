import { useState } from 'react';
import { api } from '../../api/client';
import { Driver, Trip, TripStatus, Vehicle } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { Icon } from '../../components/Icon';
import { Pagination, usePaged } from '../../components/Pagination';
import { Badge, Card, Empty, ErrorBox, Loader, PageHeader, Tabs } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { fmtDateTime, fmtKm } from '../../utils/format';
import { TRIP_STATUS } from '../../utils/labels';
import { CompleteTripModal } from './CompleteTripModal';
import { TripForm } from './TripForm';

type Filter = 'all' | TripStatus;

export function TripsPage() {
  const { hasRole } = useAuth();
  const staff = hasRole('admin', 'manager');
  const [status, setStatus] = useState<Filter>('all');
  const [vehicle, setVehicle] = useState('');
  const [driver, setDriver] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data, loading, error, reload } = useApi<Trip[]>('/trips', {
    status: status === 'all' ? '' : status,
    vehicle,
    driver,
    from,
    to: to ? `${to}T23:59:59` : '',
  });
  const { data: vehicles } = useApi<Vehicle[]>(staff ? '/vehicles' : null);
  const { data: drivers } = useApi<Driver[]>(staff ? '/drivers' : null);
  const paged = usePaged(data, 25);
  const [creating, setCreating] = useState(false);
  const [completing, setCompleting] = useState<Trip | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const act = async (trip: Trip, action: 'start' | 'cancel') => {
    if (action === 'cancel' && !confirm('Скасувати поїздку?')) return;
    setActionError(null);
    try {
      await api(`/trips/${trip._id}/${action}`, { method: 'POST' });
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  const totalKm = data?.reduce((s, t) => s + (t.distance ?? 0), 0) ?? 0;

  return (
    <>
      <PageHeader
        title={staff ? 'Поїздки' : 'Мої поїздки'}
        subtitle={data ? `${data.length} записів · ${fmtKm(totalKm)}` : 'Облік використання транспорту'}
        actions={
          staff && (
            <button className="btn btn-primary" onClick={() => setCreating(true)}>
              <Icon name="plus" /> Нова поїздка
            </button>
          )
        }
      />
      <Tabs<Filter>
        value={status}
        onChange={setStatus}
        items={[['all', 'Усі'], ...(Object.keys(TRIP_STATUS) as TripStatus[]).map((s) => [s, TRIP_STATUS[s][0]] as [Filter, string])]}
      />
      <Card className="flush">
        <div className="toolbar" style={{ padding: '16px 20px 0' }}>
          {staff && (
            <>
              <select value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
                <option value="">Усі авто</option>
                {vehicles?.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.plateNumber} — {v.brand} {v.model}
                  </option>
                ))}
              </select>
              <select value={driver} onChange={(e) => setDriver(e.target.value)}>
                <option value="">Усі водії</option>
                {drivers?.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.fullName}
                  </option>
                ))}
              </select>
            </>
          )}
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
          <Empty text="Поїздок не знайдено" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Виїзд / повернення</th>
                  <th>Маршрут і мета</th>
                  <th>Автомобіль</th>
                  {staff && <th>Водій</th>}
                  <th className="num">Пробіг</th>
                  <th>Статус</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {paged.slice.map((t) => (
                  <tr key={t._id}>
                    <td>
                      <div className="cell-main">{fmtDateTime(t.departureAt)}</div>
                      <div className="cell-sub">
                        {t.returnedAt ? `повернення ${fmtDateTime(t.returnedAt)}` : `план: ${fmtDateTime(t.plannedReturnAt)}`}
                      </div>
                    </td>
                    <td>
                      <div>
                        {t.routeFrom} → {t.routeTo}
                      </div>
                      <div className="cell-sub">{t.purpose}</div>
                    </td>
                    <td>
                      <div className="cell-main">{t.vehicle?.plateNumber}</div>
                      <div className="cell-sub">
                        {t.vehicle?.brand} {t.vehicle?.model}
                      </div>
                    </td>
                    {staff && <td>{t.driver?.fullName}</td>}
                    <td className="num">
                      {t.status === 'completed' ? (
                        <>
                          <div className="cell-main">{fmtKm(t.distance)}</div>
                          <div className="cell-sub">
                            {t.startMileage} → {t.endMileage}
                          </div>
                        </>
                      ) : (
                        <span className="cell-sub">{t.startMileage !== undefined ? `старт ${fmtKm(t.startMileage)}` : '—'}</span>
                      )}
                    </td>
                    <td>
                      <Badge tone={TRIP_STATUS[t.status][1]}>{TRIP_STATUS[t.status][0]}</Badge>
                    </td>
                    <td className="actions">
                      {t.status === 'planned' && (
                        <button className="btn btn-sm" onClick={() => act(t, 'start')}>
                          <Icon name="play" size={14} /> Розпочати
                        </button>
                      )}
                      {t.status === 'in_progress' && (
                        <button className="btn btn-sm btn-success" onClick={() => setCompleting(t)}>
                          <Icon name="check" size={14} /> Завершити
                        </button>
                      )}
                      {t.status === 'planned' && staff && (
                        <button className="icon-btn" title="Скасувати" onClick={() => act(t, 'cancel')}>
                          <Icon name="x" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination {...paged} />
          </div>
        )}
      </Card>
      {creating && (
        <TripForm
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            reload();
          }}
        />
      )}
      {completing && (
        <CompleteTripModal
          trip={completing}
          onClose={() => setCompleting(null)}
          onSaved={() => {
            setCompleting(null);
            reload();
            window.dispatchEvent(new Event('fms:notifications-changed'));
          }}
        />
      )}
    </>
  );
}
