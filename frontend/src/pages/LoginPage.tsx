import { FormEvent, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { ErrorBox } from '../components/ui';

const DEMO = [
  ['admin@fleet.ua', 'admin123', 'Адміністратор'],
  ['manager@fleet.ua', 'manager123', 'Диспетчер'],
  ['driver@fleet.ua', 'driver123', 'Водій'],
];

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-hero">
        <div className="brand">
          <div className="brand-logo">
            <Icon name="car" size={22} />
          </div>
          <div>
            <div className="brand-name">FleetControl</div>
            <div className="brand-sub">управління автопарком</div>
          </div>
        </div>
        <h1>Весь автопарк підприємства в одному місці</h1>
        <ul>
          <li><Icon name="route" /> Облік поїздок і пробігу з перевіркою документів</li>
          <li><Icon name="wrench" /> Планування ТО за пробігом і часом</li>
          <li><Icon name="wallet" /> Витрати на пальне, ремонт і страхування</li>
          <li><Icon name="bell" /> Нагадування про страховки, техогляди, медогляди</li>
        </ul>
      </div>
      <div className="login-panel">
        <form className="login-form" onSubmit={submit}>
          <h2>Вхід у систему</h2>
          <p className="muted">Використайте обліковий запис, наданий адміністратором</p>
          <ErrorBox message={error} />
          <label className="field">
            <span className="field-label">Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </label>
          <label className="field">
            <span className="field-label">Пароль</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Вхід…' : 'Увійти'}
          </button>
          <div className="demo">
            <div className="demo-title">Демо-доступ</div>
            {DEMO.map(([e, p, label]) => (
              <button
                type="button"
                key={e}
                className="demo-item"
                onClick={() => {
                  setEmail(e);
                  setPassword(p);
                }}
              >
                <span>{label}</span>
                <code>{e}</code>
              </button>
            ))}
          </div>
        </form>
      </div>
    </div>
  );
}
