import { useState } from 'react';
import { api } from '../../api/client';
import { Vehicle, VehicleStatus, VehicleType } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { ExpiryBadge } from '../../components/ExpiryBadge';
import { Icon } from '../../components/Icon';
import { Badge, Card, Empty, ErrorBox, Loader, PageHeader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { fmtKm } from '../../utils/format';
import { VEHICLE_STATUS, VEHICLE_TYPE_LABELS } from '../../utils/labels';
import { VehicleDetails } from './VehicleDetails';
import { VehicleForm } from './VehicleForm';

export function VehiclesPage() {
  const { hasRole } = useAuth();
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useApi<Vehicle[]>('/vehicles', { search, type, status });
  const [editing, setEditing] = useState<Vehicle | null | undefined>(undefined);
  const [details, setDetails] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const remove = async (v: Vehicle) => {
    if (!confirm(`Видалити ${v.brand} ${v.model} (${v.plateNumber})?`)) return;
    try {
      await api(`/vehicles/${v._id}`, { method: 'DELETE' });
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  return (
    <>
      <PageHeader
        title="Автомобілі"
        subtitle="Реєстр транспортних засобів підприємства"
        actions={
          <button className="btn btn-primary" onClick={() => setEditing(null)}>
            <Icon name="plus" /> Додати автомобіль
          </button>
        }
      />
      <Card className="flush">
        <div className="toolbar" style={{ padding: '16px 20px 0' }}>
          <div className="search">
            <Icon name="search" size={16} />
            <input placeholder="Марка, модель, номер або VIN" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Усі типи</option>
            {(Object.keys(VEHICLE_TYPE_LABELS) as VehicleType[]).map((t) => (
              <option key={t} value={t}>
                {VEHICLE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Усі статуси</option>
            {(Object.keys(VEHICLE_STATUS) as VehicleStatus[]).map((s) => (
              <option key={s} value={s}>
                {VEHICLE_STATUS[s][0]}
              </option>
            ))}
          </select>
        </div>
        <div style={{ padding: '0 20px' }}>
          <ErrorBox message={error ?? actionError} />
        </div>
        {loading && !data ? (
          <Loader />
        ) : !data?.length ? (
          <Empty text="Автомобілів не знайдено" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Автомобіль</th>
                  <th>Держномер</th>
                  <th>Тип</th>
                  <th className="num">Пробіг</th>
                  <th>Статус</th>
                  <th>Страховка</th>
                  <th>Техогляд</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.map((v) => (
                  <tr key={v._id}>
                    <td>
                      <a href="#" onClick={(e) => (e.preventDefault(), setDetails(v._id))} className="cell-main">
                        {v.brand} {v.model}
                      </a>
                      <div className="cell-sub">
                        {v.year}
                        {v.color ? ` · ${v.color}` : ''}
                      </div>
                    </td>
                    <td>
                      <code>{v.plateNumber}</code>
                    </td>
                    <td>{VEHICLE_TYPE_LABELS[v.type]}</td>
                    <td className="num">{fmtKm(v.mileage)}</td>
                    <td>
                      <Badge tone={VEHICLE_STATUS[v.status][1]}>{VEHICLE_STATUS[v.status][0]}</Badge>
                    </td>
                    <td>
                      <ExpiryBadge date={v.insuranceExpiry} />
                    </td>
                    <td>
                      <ExpiryBadge date={v.inspectionExpiry} />
                    </td>
                    <td className="actions">
                      <button className="icon-btn" title="Редагувати" onClick={() => setEditing(v)}>
                        <Icon name="edit" />
                      </button>
                      {hasRole('admin') && (
                        <button className="icon-btn" title="Видалити" onClick={() => remove(v)}>
                          <Icon name="trash" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing !== undefined && (
        <VehicleForm
          vehicle={editing ?? undefined}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            reload();
          }}
        />
      )}
      {details && <VehicleDetails id={details} onClose={() => setDetails(null)} onChanged={reload} />}
    </>
  );
}
