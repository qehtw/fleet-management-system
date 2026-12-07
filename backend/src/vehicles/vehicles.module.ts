import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { VehicleFactory } from './factory/vehicle.factory';
import { Vehicle, VehicleSchema } from './vehicle.schema';
import { VehiclesController } from './vehicles.controller';
import { VehiclesService } from './vehicles.service';

@Module({
  imports: [MongooseModule.forFeature([{ name: Vehicle.name, schema: VehicleSchema }])],
  controllers: [VehiclesController],
  providers: [VehiclesService, VehicleFactory],
  exports: [VehiclesService, VehicleFactory, MongooseModule],
})
export class VehiclesModule {}
