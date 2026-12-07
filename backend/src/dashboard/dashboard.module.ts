import { Module } from '@nestjs/common';
import { DriversModule } from '../drivers/drivers.module';
import { MaintenanceModule } from '../maintenance/maintenance.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ReportsModule } from '../reports/reports.module';
import { TripsModule } from '../trips/trips.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { DashboardController } from './dashboard.controller';
import { DashboardFacade } from './dashboard.facade';

@Module({
  imports: [VehiclesModule, DriversModule, TripsModule, MaintenanceModule, ReportsModule, NotificationsModule],
  controllers: [DashboardController],
  providers: [DashboardFacade],
})
export class DashboardModule {}
