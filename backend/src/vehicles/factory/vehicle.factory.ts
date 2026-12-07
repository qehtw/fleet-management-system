import { BadRequestException, Injectable } from '@nestjs/common';
import { VehicleType } from '../vehicle.enums';
import {
  BusCreator,
  CarCreator,
  TruckCreator,
  VanCreator,
  VehicleBlueprint,
  VehicleCreator,
  VehicleInput,
  VehicleTypeProfile,
} from './vehicle-creator';

@Injectable()
export class VehicleFactory {
  private readonly creators = new Map<VehicleType, VehicleCreator>([
    [VehicleType.Car, new CarCreator()],
    [VehicleType.Van, new VanCreator()],
    [VehicleType.Truck, new TruckCreator()],
    [VehicleType.Bus, new BusCreator()],
  ]);

  creatorFor(type: VehicleType): VehicleCreator {
    const creator = this.creators.get(type);
    if (!creator) throw new BadRequestException(`Невідомий тип транспорту: ${type}`);
    return creator;
  }

  create(type: VehicleType, input: VehicleInput): VehicleBlueprint {
    return this.creatorFor(type).create(input);
  }

  profiles(): VehicleTypeProfile[] {
    return [...this.creators.values()].map((c) => c.profile);
  }
}
