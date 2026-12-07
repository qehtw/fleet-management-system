import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { Notification } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { Card, Empty, ErrorBox, Loader, PageHeader, Tabs } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { fmtDateTime } from '../utils/format';

const SEVERITY: Record<Notification['severity'], { tone: string; icon: string; label: string }> = {
  info: { tone: 'blue', icon: 'bell', label: 'Інформація' },
  warning: { tone: 'amber', icon: 'calendar', label: 'Попередження' },
  critical: { tone: 'red', icon: 'alert', label: 'Терміново' },
};

type Filter = 'all' | 'unread';

export function NotificationsPage() {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const { data, loading, error, reload } = useApi<Notification[]>('/notifications', { unread: filter === 'unread' ? true : undefined });
  const [info, setInfo] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const changed = () => {
    reload();
    window.dispatchEvent(new Event('fms:notifications-changed'));
  };

  const run = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
      changed();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  const open = async (n: Notification) => {
    if (!n.read) await api(`/notifications/${n._id}/read`, { method: 'PATCH' }).catch(() => undefined);
    window.dispatchEvent(new Event('fms:notifications-changed'));
    if (n.link) navigate(n.link);
  };

  const scan = () =>
    run(async () => {
      const r = await api<{ documents: number; maintenance: number }>('/notifications/scan', { method: 'POST' });
      setInfo(`Перевірку виконано: документів, що спливають, — ${r.documents}, авто, яким потрібне ТО, — ${r.maintenance}`);
    });

  return (
    <>
      <PageHeader
        title="Сповіщення"
        subtitle="ТО, страховки, техогляди, посвідчення, медогляди та події поїздок"
        actions={
          <>
            {hasRole('admin', 'manager') && (
              <button className="btn" onClick={scan}>
                <Icon name="search" /> Перевірити строки зараз
              </button>
            )}
            <button className="btn" onClick={() => run(() => api('/notifications/read-all', { method: 'POST' }))}>
              <Icon name="check" /> Прочитати всі
            </button>
          </>
        }
      />
      <Tabs<Filter> value={filter} onChange={setFilter} items={[['all', 'Усі'], ['unread', 'Непрочитані']]} />
      {info && <div className="alert alert-success">{info}</div>}
      <ErrorBox message={error ?? actionError} />
      <Card className="flush">
        {loading && !data ? (
          <Loader />
        ) : !data?.length ? (
          <Empty text={filter === 'unread' ? 'Непрочитаних сповіщень немає' : 'Сповіщень поки немає'} />
        ) : (
          data.map((n) => {
            const s = SEVERITY[n.severity];
            return (
              <div key={n._id} className={`notif ${n.read ? '' : 'unread'}`}>
                <div className={`stat-icon tone-${s.tone}`} style={{ width: 36, height: 36, borderRadius: 10 }} title={s.label}>
                  <Icon name={s.icon} size={17} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="notif-title">
                      {!n.read && <span className="dot" style={{ background: 'var(--primary)', display: 'inline-block', marginRight: 8 }} />}
                      {n.title}
                    </span>
                    <span className="notif-time">{fmtDateTime(n.createdAt)}</span>
                  </div>
                  <div className="muted">{n.message}</div>
                  <div className="row" style={{ marginTop: 6 }}>
                    {n.link && (
                      <button className="btn btn-sm" onClick={() => open(n)}>
                        Відкрити
                      </button>
                    )}
                    {!n.read && (
                      <button className="btn btn-sm" onClick={() => run(() => api(`/notifications/${n._id}/read`, { method: 'PATCH' }))}>
                        Позначити прочитаним
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </Card>
    </>
  );
}
