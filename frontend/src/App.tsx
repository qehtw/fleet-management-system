import { Navigate, Route, Routes } from 'react-router-dom';
import { Role } from './api/types';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardPage } from './pages/DashboardPage';
import { DriversPage } from './pages/drivers/DriversPage';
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
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
