import { useState } from 'react';
import { api } from '../../api/client';
import { Driver, DriverStatus } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { ExpiryBadge } from '../../components/ExpiryBadge';
import { Icon } from '../../components/Icon';
import { Badge, Card, Empty, ErrorBox, Loader, PageHeader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { DRIVER_STATUS } from '../../utils/labels';
import { DriverForm } from './DriverForm';

export function DriversPage() {
  const { hasRole } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useApi<Driver[]>('/drivers', { search, status });
  const [editing, setEditing] = useState<Driver | null | undefined>(undefined);
  const [actionError, setActionError] = useState<string | null>(null);

  const remove = async (d: Driver) => {
    if (!confirm(`Видалити водія ${d.fullName}?`)) return;
    try {
      await api(`/drivers/${d._id}`, { method: 'DELETE' });
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  return (
    <>
      <PageHeader
        title="Водії"
        subtitle="Посвідчення, стаж і медогляди"
        actions={
          <button className="btn btn-primary" onClick={() => setEditing(null)}>
            <Icon name="plus" /> Додати водія
          </button>
        }
      />
      <Card className="flush">
        <div className="toolbar" style={{ padding: '16px 20px 0' }}>
          <div className="search">
            <Icon name="search" size={16} />
            <input placeholder="ПІБ, телефон або номер посвідчення" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Усі статуси</option>
            {(Object.keys(DRIVER_STATUS) as DriverStatus[]).map((s) => (
              <option key={s} value={s}>
                {DRIVER_STATUS[s][0]}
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
          <Empty text="Водіїв не знайдено" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Водій</th>
                  <th>Посвідчення</th>
                  <th>Категорії</th>
                  <th>Дійсне до</th>
                  <th className="num">Стаж</th>
                  <th>Медогляд до</th>
                  <th>Статус</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d._id}>
                    <td>
                      <div className="cell-main">{d.fullName}</div>
                      <div className="cell-sub">{d.phone}</div>
                    </td>
                    <td>
                      <code>{d.licenseNumber}</code>
                    </td>
                    <td>
                      <div className="row">
                        {d.licenseCategories.map((c) => (
                          <span key={c} className="badge badge-gray">
                            {c}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <ExpiryBadge date={d.licenseExpiry} />
                    </td>
                    <td className="num">{d.experienceYears} р.</td>
                    <td>
                      <ExpiryBadge date={d.medicalCheckExpiry} />
                    </td>
                    <td>
                      <Badge tone={DRIVER_STATUS[d.status][1]}>{DRIVER_STATUS[d.status][0]}</Badge>
                    </td>
                    <td className="actions">
                      <button className="icon-btn" title="Редагувати" onClick={() => setEditing(d)}>
                        <Icon name="edit" />
                      </button>
                      {hasRole('admin') && (
                        <button className="icon-btn" title="Видалити" onClick={() => remove(d)}>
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
        <DriverForm
          driver={editing ?? undefined}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            reload();
          }}
        />
      )}
    </>
  );
}
