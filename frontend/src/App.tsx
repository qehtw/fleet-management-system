import { Navigate, Route, Routes } from 'react-router-dom';
import { Role } from './api/types';
import { SettingsPage } from './pages/admin/SettingsPage';
import { UsersPage } from './pages/admin/UsersPage';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardPage } from './pages/DashboardPage';
import { DriversPage } from './pages/drivers/DriversPage';
import { ExpensesPage } from './pages/expenses/ExpensesPage';
import { MaintenancePage } from './pages/maintenance/MaintenancePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { TripsPage } from './pages/trips/TripsPage';
import { LoginPage } from './pages/LoginPage';
import { VehiclesPage } from './pages/vehicles/VehiclesPage';

const STAFF: Role[] = ['admin', 'manager'];

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="vehicles" element={<ProtectedRoute roles={STAFF}><VehiclesPage /></ProtectedRoute>} />
        <Route path="drivers" element={<ProtectedRoute roles={STAFF}><DriversPage /></ProtectedRoute>} />
        <Route path="trips" element={<TripsPage />} />
        <Route path="maintenance" element={<ProtectedRoute roles={STAFF}><MaintenancePage /></ProtectedRoute>} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="reports" element={<ProtectedRoute roles={STAFF}><ReportsPage /></ProtectedRoute>} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="admin/users" element={<ProtectedRoute roles={['admin']}><UsersPage /></ProtectedRoute>} />
        <Route path="admin/settings" element={<ProtectedRoute roles={['admin']}><SettingsPage /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
