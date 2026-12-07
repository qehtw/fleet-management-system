import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  DocumentExpiringEvent,
  DomainEvents,
  ExpiringDocumentType,
  MaintenanceDueEvent,
} from '../common/events/domain-events';
import { addDays, daysBetween } from '../common/utils/date.util';
import { AppConfig } from '../config/app-config';
import { Driver, DriverDocument, DriverStatus } from '../drivers/driver.schema';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { VehicleStatus } from '../vehicles/vehicle.enums';
import { Vehicle, VehicleDocument } from '../vehicles/vehicle.schema';

export interface ScanResult {
  scannedAt: Date;
  documents: number;
  maintenance: number;
}

/**
 * Періодично перевіряє строки дії документів і потребу в ТО.
 * Сам сповіщень не створює — лише публікує доменні події
 * (document.expiring, maintenance.due), на які підписані слухачі.
 */
@Injectable()
export class ExpiryScannerService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ExpiryScannerService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectModel(Vehicle.name) private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Driver.name) private readonly driverModel: Model<DriverDocument>,
    private readonly maintenance: MaintenanceService,
    private readonly events: EventEmitter2,
  ) {}

  onApplicationBootstrap() {
    const minutes = AppConfig.getInstance().notificationScanMinutes;
    if (minutes <= 0) return;
    setTimeout(() => this.safeScan(), 3000);
    this.timer = setInterval(() => this.safeScan(), minutes * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async safeScan() {
    try {
      const r = await this.scan();
      this.logger.log(`Перевірку строків завершено: документів ${r.documents}, ТО ${r.maintenance}`);
    } catch (e) {
      this.logger.error('Помилка перевірки строків', e as Error);
    }
  }

  async scan(now = new Date()): Promise<ScanResult> {
    const horizon = addDays(now, AppConfig.getInstance().expiryWarningDays);
    let documents = 0;

    const vehicles = await this.vehicleModel.find({ status: { $ne: VehicleStatus.Decommissioned } }).lean();
    for (const v of vehicles) {
      const name = `${v.brand} ${v.model} (${v.plateNumber})`;
      documents += this.check('insurance', 'vehicle', String(v._id), name, v.insuranceExpiry, now, horizon);
      documents += this.check('inspection', 'vehicle', String(v._id), name, v.inspectionExpiry, now, horizon);
    }

    const drivers = await this.driverModel.find({ status: { $ne: DriverStatus.Dismissed } }).lean();
    for (const d of drivers) {
      documents += this.check('license', 'driver', String(d._id), d.fullName, d.licenseExpiry, now, horizon);
      documents += this.check('medical', 'driver', String(d._id), d.fullName, d.medicalCheckExpiry, now, horizon);
    }

    let maintenance = 0;
    for (const v of vehicles) {
      const f = this.maintenance.forecastFor(v, now);
      if (f.urgency === 'ok') continue;
      maintenance++;
      this.events.emit(
        DomainEvents.MaintenanceDue,
        new MaintenanceDueEvent(
          String(v._id),
          `${v.brand} ${v.model} (${v.plateNumber})`,
          f.reason,
          f.urgency === 'overdue',
          f.nextDate,
          f.nextMileage,
        ),
      );
    }
    return { scannedAt: now, documents, maintenance };
  }

  private check(
    type: ExpiringDocumentType,
    entityType: 'vehicle' | 'driver',
    id: string,
    name: string,
    expiresAt: Date | undefined | null,
    now: Date,
    horizon: Date,
  ): number {
    if (!expiresAt || new Date(expiresAt) > horizon) return 0;
    this.events.emit(
      DomainEvents.DocumentExpiring,
      new DocumentExpiringEvent(type, entityType, id, name, new Date(expiresAt), daysBetween(now, new Date(expiresAt))),
    );
    return 1;
  }
}
