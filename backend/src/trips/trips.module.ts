import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DriversModule } from '../drivers/drivers.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { Trip, TripSchema } from './trip.schema';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';
import { TripAssignmentValidator } from './validation/trip-assignment.validator';

@Module({
  imports: [MongooseModule.forFeature([{ name: Trip.name, schema: TripSchema }]), VehiclesModule, DriversModule],
  controllers: [TripsController],
  providers: [TripsService, TripAssignmentValidator],
  exports: [TripsService, MongooseModule],
})
export class TripsModule {}
