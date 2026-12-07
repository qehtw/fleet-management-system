import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { TripCompletedMaintenanceListener } from './listeners/trip-completed.listener';
import { MaintenanceController } from './maintenance.controller';
import { MaintenanceRecord, MaintenanceRecordSchema } from './maintenance-record.schema';
import { MaintenanceService } from './maintenance.service';
import { MaintenancePolicyResolver } from './policies/maintenance-policy.resolver';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: MaintenanceRecord.name, schema: MaintenanceRecordSchema }]),
    VehiclesModule,
  ],
  controllers: [MaintenanceController],
  providers: [MaintenanceService, MaintenancePolicyResolver, TripCompletedMaintenanceListener],
  exports: [MaintenanceService, MongooseModule],
})
export class MaintenanceModule {}
