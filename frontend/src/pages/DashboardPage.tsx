import { useAuth } from '../auth/AuthContext';
import { PageHeader } from '../components/ui';

export function DashboardPage() {
  const { user } = useAuth();
  return <PageHeader title={`Вітаємо, ${user?.fullName ?? ''}`} subtitle="Огляд автопарку" />;
}
