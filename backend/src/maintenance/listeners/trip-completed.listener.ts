import { Injectable } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { DomainEvents, MaintenanceDueEvent, TripCompletedEvent } from '../../common/events/domain-events';
import { VehiclesService } from '../../vehicles/vehicles.service';
import { MaintenanceService } from '../maintenance.service';

/**
 * GoF: Observer — підписник на trip.completed.
 * Після кожної поїздки пробіг зростає, тож перевіряємо політику ТО
 * і, якщо обслуговування скоро або прострочене, публікуємо maintenance.due.
 */
@Injectable()
export class TripCompletedMaintenanceListener {
  constructor(
    private readonly vehicles: VehiclesService,
    private readonly maintenance: MaintenanceService,
    private readonly events: EventEmitter2,
  ) {}

  @OnEvent(DomainEvents.TripCompleted, { async: true })
  async handle(event: TripCompletedEvent) {
    const vehicle = await this.vehicles.findOne(event.vehicleId);
    const f = this.maintenance.forecastFor(vehicle.toObject());
    if (f.urgency === 'ok') return;
    this.events.emit(
      DomainEvents.MaintenanceDue,
      new MaintenanceDueEvent(
        event.vehicleId,
        event.vehicleLabel,
        f.reason,
        f.urgency === 'overdue',
        f.nextDate,
        f.nextMileage,
      ),
    );
  }
}
