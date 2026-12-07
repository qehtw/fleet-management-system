import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  DocumentExpiringEvent,
  DomainEvents,
  MaintenanceCompletedEvent,
  MaintenanceDueEvent,
  TripCompletedEvent,
  TripStartedEvent,
} from '../../common/events/domain-events';
import { formatDate } from '../../common/utils/date.util';
import { Role } from '../../common/roles.enum';
import { UsersService } from '../../users/users.service';
import { NotificationSeverity, NotificationType } from '../notification.schema';
import { NotificationsService } from '../notifications.service';

const STAFF = [Role.Admin, Role.Manager];

const DOCUMENTS: Record<DocumentExpiringEvent['documentType'], { type: NotificationType; name: string }> = {
  insurance: { type: NotificationType.InsuranceExpiring, name: 'Страховий поліс' },
  inspection: { type: NotificationType.InspectionExpiring, name: 'Техогляд' },
  license: { type: NotificationType.LicenseExpiring, name: 'Посвідчення водія' },
  medical: { type: NotificationType.MedicalExpiring, name: 'Медогляд' },
};

/**
 * GoF: Observer — конкретні спостерігачі, що перетворюють доменні події
 * на сповіщення користувачам. Видавці подій (trips, maintenance, сканер)
 * про цей клас нічого не знають; новий канал (e-mail, Telegram) можна
 * додати ще одним слухачем без змін у бізнес-логіці.
 */
@Injectable()
export class NotificationListeners {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly users: UsersService,
  ) {}

  @OnEvent(DomainEvents.TripStarted, { async: true })
  async onTripStarted(e: TripStartedEvent) {
    await this.notifications.notify({
      type: NotificationType.TripStarted,
      severity: NotificationSeverity.Info,
      title: 'Поїздку розпочато',
      message: `${e.vehicleLabel}, водій: ${e.driverName}`,
      link: '/trips',
      entityType: 'trip',
      entityId: e.tripId,
      roles: [Role.Manager],
    });
  }

  @OnEvent(DomainEvents.TripCompleted, { async: true })
  async onTripCompleted(e: TripCompletedEvent) {
    await this.notifications.notify({
      type: NotificationType.TripCompleted,
      severity: NotificationSeverity.Info,
      title: 'Поїздку завершено',
      message: `${e.vehicleLabel}, водій: ${e.driverName}; пройдено ${e.distance} км, пробіг ${e.endMileage} км`,
      link: '/trips',
      entityType: 'trip',
      entityId: e.tripId,
      roles: [Role.Manager],
    });
  }

  @OnEvent(DomainEvents.MaintenanceDue, { async: true })
  async onMaintenanceDue(e: MaintenanceDueEvent) {
    const mark = e.dueMileage ?? (e.dueDate ? formatDate(e.dueDate) : '');
    await this.notifications.notify({
      type: NotificationType.MaintenanceDue,
      severity: e.overdue ? NotificationSeverity.Critical : NotificationSeverity.Warning,
      title: e.overdue ? 'ТО прострочено' : 'Наближається ТО',
      message: `${e.vehicleLabel}: ${e.reason}`,
      link: '/maintenance',
      entityType: 'vehicle',
      entityId: e.vehicleId,
      roles: STAFF,
      dedupeKey: `maintenance:${e.vehicleId}:${mark}:${e.overdue ? 'overdue' : 'soon'}`,
    });
  }

  @OnEvent(DomainEvents.MaintenanceCompleted, { async: true })
  async onMaintenanceCompleted(e: MaintenanceCompletedEvent) {
    await this.notifications.notify({
      type: NotificationType.MaintenanceCompleted,
      severity: NotificationSeverity.Info,
      title: 'Обслуговування завершено',
      message: `${e.vehicleLabel}: ${e.title}${e.cost ? `, вартість ${e.cost} грн` : ''}`,
      link: '/maintenance',
      entityType: 'maintenance',
      entityId: e.recordId,
      roles: [Role.Manager],
    });
  }

  @OnEvent(DomainEvents.DocumentExpiring, { async: true })
  async onDocumentExpiring(e: DocumentExpiringEvent) {
    const doc = DOCUMENTS[e.documentType];
    const expired = e.daysLeft < 0;
    const isDriverDoc = e.entityType === 'driver';
    const personal = isDriverDoc ? (await this.users.findByDriver(e.entityId)).map((u) => String(u._id)) : [];
    await this.notifications.notify({
      type: doc.type,
      severity: expired || e.daysLeft <= 7 ? NotificationSeverity.Critical : NotificationSeverity.Warning,
      title: expired ? `${doc.name}: термін минув` : `${doc.name}: спливає термін`,
      message: expired
        ? `${e.entityName}: ${doc.name.toLowerCase()} недійсний з ${formatDate(e.expiresAt)}`
        : `${e.entityName}: ${doc.name.toLowerCase()} дійсний до ${formatDate(e.expiresAt)} (залишилось ${e.daysLeft} дн.)`,
      link: isDriverDoc ? '/drivers' : '/vehicles',
      entityType: e.entityType,
      entityId: e.entityId,
      roles: STAFF,
      users: personal,
      dedupeKey: `${e.documentType}:${e.entityId}:${new Date(e.expiresAt).toISOString().slice(0, 10)}:${expired ? 'expired' : 'soon'}`,
    });
  }
}
