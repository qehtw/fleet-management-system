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

/**
 * Точка доступу до конкретних творців (Factory Method).
 * Сервіс автомобілів не знає про конкретні класи CarCreator/TruckCreator —
 * він лише просить фабрику створити авто потрібного типу (принцип OCP:
 * новий тип транспорту = новий творець без змін у VehiclesService).
 */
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

  /** Довідник типів транспорту з параметрами за замовчуванням. */
  profiles(): VehicleTypeProfile[] {
    return [...this.creators.values()].map((c) => c.profile);
  }
}
