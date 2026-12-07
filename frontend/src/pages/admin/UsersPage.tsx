import { FormEvent, useState } from 'react';
import { api } from '../../api/client';
import { Driver, Role, User } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { Icon } from '../../components/Icon';
import { Badge, Card, Empty, ErrorBox, Field, Loader, Modal, PageHeader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useSubmit } from '../../hooks/useSubmit';
import { fmtDate } from '../../utils/format';
import { ROLE_LABELS, Tone } from '../../utils/labels';

const ROLE_TONE: Record<Role, Tone> = { admin: 'red', manager: 'blue', driver: 'green' };

function UserForm({ user, drivers, onClose, onSaved }: { user?: User; drivers: Driver[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    email: user?.email ?? '',
    fullName: user?.fullName ?? '',
    role: (user?.role ?? 'manager') as Role,
    password: '',
    driver: user?.driver?._id ?? '',
    active: user?.active ?? true,
  });
  const { busy, error, run } = useSubmit();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = { fullName: form.fullName, role: form.role };
    if (form.role === 'driver' && form.driver) body.driver = form.driver;
    if (form.password) body.password = form.password;
    if (user) body.active = form.active;
    else body.email = form.email;
    const ok = await run(() => (user ? api(`/users/${user._id}`, { method: 'PATCH', body }) : api('/users', { method: 'POST', body })));
    if (ok) onSaved();
  };

  return (
    <Modal
      title={user ? `Редагування: ${user.fullName}` : 'Новий користувач'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Скасувати
          </button>
          <button className="btn btn-primary" form="user-form" disabled={busy}>
            Зберегти
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <form id="user-form" className="form-grid" onSubmit={submit}>
        <Field label="ПІБ" span={2}>
          <input value={form.fullName} onChange={set('fullName')} required />
        </Field>
        <Field label="Email">
          <input type="email" value={form.email} onChange={set('email')} disabled={!!user} required />
        </Field>
        <Field label="Роль">
          <select value={form.role} onChange={set('role')}>
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </Field>
        {form.role === 'driver' && (
          <Field label="Картка водія" span={2} hint="Водій бачитиме лише власні поїздки й документи">
            <select value={form.driver} onChange={set('driver')} required>
              <option value="">Оберіть водія…</option>
              {drivers.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.fullName}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label={user ? 'Новий пароль' : 'Пароль'} hint={user ? 'Залиште порожнім, щоб не змінювати' : 'Щонайменше 6 символів'}>
          <input type="password" value={form.password} onChange={set('password')} minLength={6} required={!user} />
        </Field>
        {user && (
          <Field label="Доступ">
            <select value={form.active ? '1' : '0'} onChange={(e) => setForm((f) => ({ ...f, active: e.target.value === '1' }))}>
              <option value="1">Активний</option>
              <option value="0">Заблокований</option>
            </select>
          </Field>
        )}
      </form>
    </Modal>
  );
}

export function UsersPage() {
  const { user: me } = useAuth();
  const { data, loading, error, reload } = useApi<User[]>('/users');
  const { data: drivers } = useApi<Driver[]>('/drivers');
  const [editing, setEditing] = useState<User | null | undefined>(undefined);
  const [actionError, setActionError] = useState<string | null>(null);

  const remove = async (u: User) => {
    if (!confirm(`Видалити обліковий запис ${u.email}?`)) return;
    try {
      await api(`/users/${u._id}`, { method: 'DELETE' });
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  return (
    <>
      <PageHeader
        title="Користувачі"
        subtitle="Облікові записи та ролі доступу"
        actions={
          <button className="btn btn-primary" onClick={() => setEditing(null)}>
            <Icon name="plus" /> Додати користувача
          </button>
        }
      />
      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
          <div className="stat" key={r}>
            <div>
              <div className="stat-label">{ROLE_LABELS[r]}</div>
              <div className="stat-value">{data?.filter((u) => u.role === r).length ?? '—'}</div>
              <div className="stat-hint">
                {r === 'admin' ? 'користувачі, довідники, налаштування' : r === 'manager' ? 'автопарк, поїздки, ТО, витрати, звіти' : 'власні поїздки та чеки за пальне'}
              </div>
            </div>
          </div>
        ))}
      </div>
      <ErrorBox message={error ?? actionError} />
      <Card className="flush">
        {loading && !data ? (
          <Loader />
        ) : !data?.length ? (
          <Empty />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Користувач</th>
                  <th>Роль</th>
                  <th>Картка водія</th>
                  <th>Статус</th>
                  <th>Створено</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <div className="cell-main">{u.fullName}</div>
                      <div className="cell-sub">{u.email}</div>
                    </td>
                    <td>
                      <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABELS[u.role]}</Badge>
                    </td>
                    <td>{u.driver?.fullName ?? '—'}</td>
                    <td>{u.active ? <Badge tone="green">Активний</Badge> : <Badge tone="gray">Заблокований</Badge>}</td>
                    <td>{fmtDate(u.createdAt)}</td>
                    <td className="actions">
                      <button className="icon-btn" title="Редагувати" onClick={() => setEditing(u)}>
                        <Icon name="edit" />
                      </button>
                      {u._id !== me?.id && (
                        <button className="icon-btn" title="Видалити" onClick={() => remove(u)}>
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
        <UserForm
          user={editing ?? undefined}
          drivers={drivers ?? []}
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
