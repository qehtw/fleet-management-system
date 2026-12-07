import { Link } from 'react-router-dom';
import { MaintenanceForecast, Trip, VehicleStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { DonutChart, LineChart } from '../components/Charts';
import { ExpiryBadge } from '../components/ExpiryBadge';
import { Icon } from '../components/Icon';
import { Badge, Card, Empty, ErrorBox, Loader, PageHeader, StatCard } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { fmtDate, fmtDateTime, fmtKm, fmtMoney } from '../utils/format';
import { TRIP_STATUS, URGENCY, VEHICLE_STATUS } from '../utils/labels';

interface FleetOverview {
  role: 'admin' | 'manager';
  companyName: string;
  vehicles: Record<VehicleStatus, number> & { total: number };
  drivers: { active: number; on_leave: number; dismissed: number };
  trips: { active: number; upcoming: number; completed: number; distance: number };
  costs: {
    month: number;
    perKm: number;
    trend: { labels: string[]; data: number[] } | null;
    structure: { labels: string[]; data: number[] } | null;
  };
  maintenance: { overdue: number; soon: number; alerts: MaintenanceForecast[] };
  expiringDocuments: { kind: string; label: string; owner: string; ownerType: string; expiresAt: string; daysLeft: number }[];
  recentTrips: Trip[];
  upcomingTrips: Trip[];
  unreadNotifications: number;
}

interface DriverOverview {
  role: 'driver';
  companyName: string;
  driver: {
    fullName: string;
    licenseCategories: string[];
    licenseExpiry: string;
    licenseDaysLeft: number;
    medicalCheckExpiry: string;
    medicalDaysLeft: number;
  };
  trips: { active: number; upcoming: number; completed: number; distance: number };
  upcomingTrips: Trip[];
  recentTrips: Trip[];
  unreadNotifications: number;
}

const MONTH = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric' }).format(new Date());

function TripList({ trips, showDriver = true }: { trips: Trip[]; showDriver?: boolean }) {
  if (!trips.length) return <Empty text="Поїздок немає" />;
  return (
    <div className="list">
      {trips.map((t) => (
        <div className="list-item" key={t._id}>
          <div className={`stat-icon tone-${TRIP_STATUS[t.status][1]}`} style={{ width: 34, height: 34, borderRadius: 10 }}>
            <Icon name="route" size={16} />
          </div>
          <div className="grow">
            <div className="cell-main">
              {t.routeFrom} → {t.routeTo}
            </div>
            <div className="cell-sub">
              {fmtDateTime(t.departureAt)} · {t.vehicle?.plateNumber}
              {showDriver && t.driver?.fullName ? ` · ${t.driver.fullName}` : ''}
            </div>
          </div>
          {t.status === 'completed' ? <b>{fmtKm(t.distance)}</b> : <Badge tone={TRIP_STATUS[t.status][1]}>{TRIP_STATUS[t.status][0]}</Badge>}
        </div>
      ))}
    </div>
  );
}

function FleetDashboard({ d }: { d: FleetOverview }) {
  const statuses = Object.keys(VEHICLE_STATUS) as VehicleStatus[];
  const toneColor: Record<string, string> = { green: '#16a34a', blue: '#2563eb', amber: '#d97706', gray: '#94a3b8' };
  return (
    <div className="stack">
      <div className="grid grid-4">
        <StatCard icon="car" label="Автомобілів у парку" value={d.vehicles.total} hint={`доступно ${d.vehicles.available}, на ТО ${d.vehicles.maintenance}`} />
        <StatCard icon="route" tone="violet" label="У рейсі зараз" value={d.trips.active} hint={`заплановано на тиждень: ${d.trips.upcoming}`} />
        <StatCard icon="chart" tone="green" label="Пробіг за місяць" value={fmtKm(d.trips.distance)} hint={`завершено поїздок: ${d.trips.completed}`} />
        <StatCard icon="wallet" tone="amber" label="Витрати за місяць" value={fmtMoney(d.costs.month)} hint={d.costs.perKm ? `${fmtMoney(d.costs.perKm)} на 1 км` : MONTH} />
      </div>
      <div className="grid grid-2-1">
        <Card title="Витрати на утримання за 6 місяців" actions={<Link to="/reports">Звіти →</Link>}>
          {d.costs.trend ? <LineChart labels={d.costs.trend.labels} series={[{ name: 'Витрати', data: d.costs.trend.data }]} format={fmtMoney} /> : <Empty />}
        </Card>
        <Card title="Стан автопарку">
          <div className="stack" style={{ gap: 12 }}>
            {statuses.map((s) => (
              <div key={s}>
                <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>{VEHICLE_STATUS[s][0]}</span>
                  <b>{d.vehicles[s]}</b>
                </div>
                <div className="progress">
                  <span style={{ width: `${d.vehicles.total ? (d.vehicles[s] / d.vehicles.total) * 100 : 0}%`, background: toneColor[VEHICLE_STATUS[s][1]] }} />
                </div>
              </div>
            ))}
            <div className="muted" style={{ marginTop: 4 }}>
              Водіїв на роботі: <b>{d.drivers.active}</b>, у відпустці: <b>{d.drivers.on_leave}</b>
            </div>
          </div>
        </Card>
      </div>
      <div className="grid grid-2">
        <Card
          title="Технічне обслуговування"
          actions={
            <div className="row">
              {d.maintenance.overdue > 0 && <Badge tone="red">прострочено: {d.maintenance.overdue}</Badge>}
              {d.maintenance.soon > 0 && <Badge tone="amber">скоро: {d.maintenance.soon}</Badge>}
            </div>
          }
        >
          {!d.maintenance.alerts.length ? (
            <Empty text="Усі авто обслуговані вчасно" />
          ) : (
            <div className="list">
              {d.maintenance.alerts.map((a) => (
                <div className="list-item" key={a.vehicleId}>
                  <span className="dot" style={{ background: a.urgency === 'overdue' ? '#dc2626' : '#d97706' }} />
                  <div className="grow">
                    <div className="cell-main">
                      {a.plateNumber} · {a.vehicleLabel}
                    </div>
                    <div className="cell-sub">
                      {a.reason} · {a.policyLabel.toLowerCase()}
                    </div>
                  </div>
                  <Badge tone={URGENCY[a.urgency][1]}>{URGENCY[a.urgency][0]}</Badge>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 10 }}>
            <Link to="/maintenance">Перейти до планування ТО →</Link>
          </div>
        </Card>
        <Card title="Строки документів">
          {!d.expiringDocuments.length ? (
            <Empty text="Найближчим часом нічого не спливає" />
          ) : (
            <div className="list">
              {d.expiringDocuments.map((doc) => (
                <div className="list-item" key={`${doc.kind}-${doc.owner}`}>
                  <div className={`stat-icon tone-${doc.daysLeft < 0 ? 'red' : 'amber'}`} style={{ width: 34, height: 34, borderRadius: 10 }}>
                    <Icon name={doc.ownerType === 'driver' ? 'driver' : 'shield'} size={16} />
                  </div>
                  <div className="grow">
                    <div className="cell-main">{doc.label}</div>
                    <div className="cell-sub">{doc.owner}</div>
                  </div>
                  <ExpiryBadge date={doc.expiresAt} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
      <div className="grid grid-3">
        <Card title={`Структура витрат · ${MONTH}`}>
          {d.costs.structure ? <DonutChart labels={d.costs.structure.labels} data={d.costs.structure.data} format={fmtMoney} size={170} /> : <Empty />}
        </Card>
        <Card title="Найближчі поїздки" actions={<Link to="/trips">Усі →</Link>}>
          <TripList trips={d.upcomingTrips} />
        </Card>
        <Card title="Останні поїздки">
          <TripList trips={d.recentTrips} />
        </Card>
      </div>
    </div>
  );
}

function DriverDashboard({ d }: { d: DriverOverview }) {
  const next = d.upcomingTrips.find((t) => t.status === 'planned');
  return (
    <div className="stack">
      <div className="grid grid-4">
        <StatCard icon="route" label="Поїздок цього місяця" value={d.trips.completed} />
        <StatCard icon="chart" tone="green" label="Пробіг цього місяця" value={fmtKm(d.trips.distance)} />
        <StatCard icon="calendar" tone="violet" label="Наступна поїздка" value={next ? fmtDate(next.departureAt) : '—'} hint={next ? `${next.routeTo}` : 'не заплановано'} />
        <StatCard icon="bell" tone="amber" label="Нові сповіщення" value={d.unreadNotifications} />
      </div>
      <div className="grid grid-2-1">
        <Card title="Мої поїздки" actions={<Link to="/trips">Усі мої поїздки →</Link>}>
          <h3 style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 4px' }}>Заплановані та поточні</h3>
          <TripList trips={d.upcomingTrips} showDriver={false} />
          <h3 style={{ fontSize: 13, color: 'var(--muted)', margin: '16px 0 4px' }}>Нещодавні</h3>
          <TripList trips={d.recentTrips} showDriver={false} />
        </Card>
        <Card title="Мої документи">
          <dl className="kv">
            <dt>Категорії</dt>
            <dd>{d.driver.licenseCategories.join(', ')}</dd>
            <dt>Посвідчення до</dt>
            <dd>
              <ExpiryBadge date={d.driver.licenseExpiry} />
            </dd>
            <dt>Медогляд до</dt>
            <dd>
              <ExpiryBadge date={d.driver.medicalCheckExpiry} />
            </dd>
          </dl>
          {(d.driver.medicalDaysLeft < 0 || d.driver.licenseDaysLeft < 0) && (
            <div className="alert alert-error" style={{ marginTop: 14 }}>
              <Icon name="alert" />
              <span>Документ прострочено — вас не буде допущено до рейсу.</span>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, loading, error } = useApi<FleetOverview | DriverOverview>('/dashboard');
  const firstName = user?.fullName.split(' ')[1] ?? user?.fullName;
  return (
    <>
      <PageHeader title={`Вітаємо, ${firstName}`} subtitle={data ? `${data.companyName} · огляд на ${fmtDate(new Date())}` : 'Огляд автопарку'} />
      <ErrorBox message={error} />
      {loading && !data ? <Loader /> : data?.role === 'driver' ? <DriverDashboard d={data} /> : data ? <FleetDashboard d={data as FleetOverview} /> : null}
    </>
  );
}
