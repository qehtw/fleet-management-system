import { useState } from 'react';
import { api } from '../../api/client';
import { MaintenanceForecast, MaintenanceKind, MaintenanceRecord, MaintenanceStatus, Vehicle } from '../../api/types';
import { Icon } from '../../components/Icon';
import { Badge, Card, Empty, ErrorBox, Loader, PageHeader, StatCard, Tabs } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { fmtDate, fmtKm, fmtMoney } from '../../utils/format';
import { MAINTENANCE_KIND, MAINTENANCE_STATUS, URGENCY } from '../../utils/labels';
import { CompleteMaintenanceModal, MaintenanceForm } from './MaintenanceForms';

type View = 'forecast' | 'records';

export function MaintenancePage() {
  const [view, setView] = useState<View>('forecast');
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const forecast = useApi<MaintenanceForecast[]>('/maintenance/forecast');
  const records = useApi<MaintenanceRecord[]>('/maintenance', { status, kind });
  const { data: vehicles } = useApi<Vehicle[]>('/vehicles');
  const [creating, setCreating] = useState(false);
  const [completing, setCompleting] = useState<MaintenanceRecord | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const reloadAll = () => {
    forecast.reload();
    records.reload();
  };

  const act = async (path: string, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    setActionError(null);
    try {
      await api(path, { method: 'POST' });
      reloadAll();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  const f = forecast.data ?? [];
  const overdue = f.filter((x) => x.urgency === 'overdue').length;
  const soon = f.filter((x) => x.urgency === 'soon').length;
  const planned = records.data?.filter((r) => r.status === 'planned' || r.status === 'in_progress').length ?? 0;
  const mileageOf = (id?: string) => vehicles?.find((v) => v._id === id)?.mileage;

  return (
    <>
      <PageHeader
        title="Технічне обслуговування"
        subtitle="Прогноз за політикою кожного авто, планування та облік робіт"
        actions={
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Icon name="plus" /> Запланувати роботи
          </button>
        }
      />
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard icon="alert" tone="red" label="ТО прострочено" value={overdue} />
        <StatCard icon="calendar" tone="amber" label="ТО найближчим часом" value={soon} />
        <StatCard icon="wrench" tone="violet" label="Заплановано / в роботі" value={planned} />
        <StatCard icon="car" tone="green" label="У нормі" value={f.length - overdue - soon} />
      </div>
      <Tabs<View> value={view} onChange={setView} items={[['forecast', 'Прогноз ТО'], ['records', 'Журнал робіт']]} />
      <ErrorBox message={actionError} />
      {view === 'forecast' ? (
        <Card className="flush">
          {forecast.loading && !forecast.data ? (
            <Loader />
          ) : !f.length ? (
            <Empty />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Автомобіль</th>
                    <th>Політика</th>
                    <th className="num">Пробіг</th>
                    <th>Наступне ТО</th>
                    <th>Стан</th>
                    <th>Пояснення</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {f.map((x) => (
                    <tr key={x.vehicleId}>
                      <td>
                        <div className="cell-main">{x.plateNumber}</div>
                        <div className="cell-sub">{x.vehicleLabel}</div>
                      </td>
                      <td>{x.policyLabel}</td>
                      <td className="num">{fmtKm(x.mileage)}</td>
                      <td>
                        {x.nextMileage !== undefined && <div>{fmtKm(x.nextMileage)}</div>}
                        {x.nextDate && <div className="cell-sub">{fmtDate(x.nextDate)}</div>}
                      </td>
                      <td>
                        <Badge tone={URGENCY[x.urgency][1]}>{URGENCY[x.urgency][0]}</Badge>
                      </td>
                      <td className="cell-sub">{x.reason}</td>
                      <td className="actions">
                        {x.plannedRecordId ? (
                          <span className="badge badge-violet">Заплановано</span>
                        ) : (
                          <button className="btn btn-sm" onClick={() => act(`/maintenance/plan/${x.vehicleId}`)}>
                            <Icon name="calendar" size={14} /> Запланувати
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
      ) : (
        <Card className="flush">
          <div className="toolbar" style={{ padding: '16px 20px 0' }}>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Усі статуси</option>
              {(Object.keys(MAINTENANCE_STATUS) as MaintenanceStatus[]).map((s) => (
                <option key={s} value={s}>
                  {MAINTENANCE_STATUS[s][0]}
                </option>
              ))}
            </select>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Усі види робіт</option>
              {(Object.keys(MAINTENANCE_KIND) as MaintenanceKind[]).map((k) => (
                <option key={k} value={k}>
                  {MAINTENANCE_KIND[k]}
                </option>
              ))}
            </select>
          </div>
          {records.loading && !records.data ? (
            <Loader />
          ) : !records.data?.length ? (
            <Empty text="Записів немає" />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Автомобіль</th>
                    <th>Роботи</th>
                    <th>Виконавець</th>
                    <th className="num">Пробіг</th>
                    <th className="num">Вартість</th>
                    <th>Статус</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {records.data.map((r) => (
                    <tr key={r._id}>
                      <td>{fmtDate(r.completedAt ?? r.scheduledDate)}</td>
                      <td>
                        <div className="cell-main">{r.vehicle?.plateNumber}</div>
                        <div className="cell-sub">
                          {r.vehicle?.brand} {r.vehicle?.model}
                        </div>
                      </td>
                      <td>
                        <div>{r.title}</div>
                        <div className="cell-sub">{MAINTENANCE_KIND[r.kind]}</div>
                      </td>
                      <td className="cell-sub">{r.serviceProvider ?? '—'}</td>
                      <td className="num">{r.mileageAtService ? fmtKm(r.mileageAtService) : '—'}</td>
                      <td className="num">{r.cost ? fmtMoney(r.cost) : '—'}</td>
                      <td>
                        <Badge tone={MAINTENANCE_STATUS[r.status][1]}>{MAINTENANCE_STATUS[r.status][0]}</Badge>
                      </td>
                      <td className="actions">
                        {r.status === 'planned' && (
                          <button className="btn btn-sm" onClick={() => act(`/maintenance/${r._id}/start`)}>
                            <Icon name="play" size={14} /> Почати
                          </button>
                        )}
                        {(r.status === 'planned' || r.status === 'in_progress') && (
                          <button className="btn btn-sm btn-success" onClick={() => setCompleting(r)}>
                            <Icon name="check" size={14} /> Завершити
                          </button>
                        )}
                        {r.status === 'planned' && (
                          <button className="icon-btn" title="Скасувати" onClick={() => act(`/maintenance/${r._id}/cancel`, 'Скасувати роботи?')}>
                            <Icon name="x" />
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
      )}
      {creating && vehicles && (
        <MaintenanceForm
          vehicles={vehicles}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            setView('records');
            reloadAll();
          }}
        />
      )}
      {completing && (
        <CompleteMaintenanceModal
          record={completing}
          mileage={mileageOf(completing.vehicle?._id)}
          onClose={() => setCompleting(null)}
          onSaved={() => {
            setCompleting(null);
            reloadAll();
          }}
        />
      )}
    </>
  );
}
