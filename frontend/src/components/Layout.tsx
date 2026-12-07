import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { Role } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ROLE_LABELS } from '../utils/labels';
import { Icon } from './Icon';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  roles: Role[];
}

const ALL: Role[] = ['admin', 'manager', 'driver'];
const STAFF: Role[] = ['admin', 'manager'];

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: 'Автопарк',
    items: [
      { to: '/', label: 'Головна', icon: 'dashboard', roles: ALL },
      { to: '/vehicles', label: 'Автомобілі', icon: 'car', roles: STAFF },
      { to: '/drivers', label: 'Водії', icon: 'driver', roles: STAFF },
      { to: '/trips', label: 'Поїздки', icon: 'route', roles: ALL },
      { to: '/maintenance', label: 'Обслуговування', icon: 'wrench', roles: STAFF },
      { to: '/expenses', label: 'Витрати', icon: 'wallet', roles: ALL },
      { to: '/reports', label: 'Звіти', icon: 'chart', roles: STAFF },
      { to: '/notifications', label: 'Сповіщення', icon: 'bell', roles: ALL },
    ],
  },
  {
    section: 'Адміністрування',
    items: [
      { to: '/admin/users', label: 'Користувачі', icon: 'users', roles: ['admin'] },
      { to: '/admin/settings', label: 'Налаштування', icon: 'settings', roles: ['admin'] },
    ],
  },
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api<{ count: number }>('/notifications/unread-count')
        .then((r) => alive && setUnread(r.count))
        .catch(() => undefined);
    load();
    const timer = setInterval(load, 60_000);
    window.addEventListener('fms:notifications-changed', load);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('fms:notifications-changed', load);
    };
  }, []);

  useEffect(() => setOpen(false), [location.pathname]);

  if (!user) return null;
  const initials = user.fullName
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('');

  return (
    <div className={`shell ${open ? 'nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <Icon name="car" size={20} />
          </div>
          <div>
            <div className="brand-name">FleetControl</div>
            <div className="brand-sub">управління автопарком</div>
          </div>
        </div>
        <nav>
          {NAV.map(({ section, items }) => {
            const visible = items.filter((i) => i.roles.includes(user.role));
            if (!visible.length) return null;
            return (
              <div key={section} className="nav-section">
                <div className="nav-title">{section}</div>
                {visible.map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.to === '/'} className="nav-link">
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                    {item.to === '/notifications' && unread > 0 && <span className="nav-count">{unread}</span>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="avatar">{initials}</div>
          <div className="user-meta">
            <div className="user-name">{user.fullName}</div>
            <div className="user-role">{ROLE_LABELS[user.role]}</div>
          </div>
          <button
            className="icon-btn light"
            title="Вийти"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <Icon name="logout" />
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen((v) => !v)} aria-label="Меню">
            <Icon name="menu" />
          </button>
          <div className="topbar-spacer" />
          <button className="bell" onClick={() => navigate('/notifications')} aria-label="Сповіщення">
            <Icon name="bell" size={20} />
            {unread > 0 && <span className="bell-dot">{unread > 99 ? '99+' : unread}</span>}
          </button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      <div className="nav-overlay" onClick={() => setOpen(false)} />
    </div>
  );
}
