/**
 * Доменні події системи (GoF: Observer).
 * Модулі-видавці (trips, maintenance, сканер строків) лише публікують події
 * через EventEmitter2 і нічого не знають про підписників (сповіщення тощо).
 */
export const DomainEvents = {
  TripStarted: 'trip.started',
  TripCompleted: 'trip.completed',
  MaintenanceDue: 'maintenance.due',
  MaintenanceCompleted: 'maintenance.completed',
  DocumentExpiring: 'document.expiring',
} as const;

export class TripStartedEvent {
  constructor(
    readonly tripId: string,
    readonly vehicleId: string,
    readonly driverId: string,
    readonly vehicleLabel: string,
    readonly driverName: string,
  ) {}
}

export class TripCompletedEvent {
  constructor(
    readonly tripId: string,
    readonly vehicleId: string,
    readonly driverId: string,
    readonly vehicleLabel: string,
    readonly driverName: string,
    readonly distance: number,
    readonly endMileage: number,
  ) {}
}

export class MaintenanceDueEvent {
  constructor(
    readonly vehicleId: string,
    readonly vehicleLabel: string,
    /** Пояснення від політики ТО, напр. «залишилось 800 км». */
    readonly reason: string,
    readonly overdue: boolean,
    readonly dueDate?: Date,
    readonly dueMileage?: number,
  ) {}
}

export class MaintenanceCompletedEvent {
  constructor(
    readonly recordId: string,
    readonly vehicleId: string,
    readonly vehicleLabel: string,
    readonly cost: number,
    /** service | repair | inspection */
    readonly kind: string,
    readonly title: string,
    readonly completedAt: Date,
  ) {}
}

export type ExpiringDocumentType = 'insurance' | 'inspection' | 'license' | 'medical';

export class DocumentExpiringEvent {
  constructor(
    readonly documentType: ExpiringDocumentType,
    readonly entityType: 'vehicle' | 'driver',
    readonly entityId: string,
    readonly entityName: string,
    readonly expiresAt: Date,
    /** Від'ємне значення — документ уже прострочено. */
    readonly daysLeft: number,
  ) {}
}
