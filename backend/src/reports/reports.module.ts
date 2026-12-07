import { Module } from '@nestjs/common';
import { ExpensesModule } from '../expenses/expenses.module';
import { TripsModule } from '../trips/trips.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { FleetCostReport } from './impl/fleet-cost.report';
import { UsageAnalyticsReport } from './impl/usage-analytics.report';
import { VehicleUtilizationReport } from './impl/vehicle-utilization.report';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [VehiclesModule, TripsModule, ExpensesModule],
  controllers: [ReportsController],
  providers: [ReportsService, VehicleUtilizationReport, FleetCostReport, UsageAnalyticsReport],
  exports: [ReportsService],
})
export class ReportsModule {}
