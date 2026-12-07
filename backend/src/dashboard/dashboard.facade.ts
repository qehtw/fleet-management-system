import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/roles.enum';
import { addDays, daysBetween } from '../common/utils/date.util';
import { AppConfig } from '../config/app-config';
import { DriversService } from '../drivers/drivers.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ReportQueryBuilder } from '../reports/builder/report-query.builder';
import { ReportsService } from '../reports/reports.service';
import { TripStatus } from '../trips/trip.schema';
import { TripsService } from '../trips/trips.service';
import { VehiclesService } from '../vehicles/vehicles.service';

export interface ExpiringDocument {
  kind: 'insurance' | 'inspection' | 'license' | 'medical';
  label: string;
  owner: string;
  ownerType: 'vehicle' | 'driver';
  ownerId: string;
  expiresAt: Date;
  daysLeft: number;
}

const DOC_LABELS: Record<ExpiringDocument['kind'], string> = {
  insurance: 'Страховка',
  inspection: 'Техогляд',
  license: 'Посвідчення водія',
  medical: 'Медогляд',
};

/**
 * GoF: Facade.
 * Головна сторінка потребує даних із п'яти підсистем (авто, водії, поїздки,
 * ТО, звіти/витрати, сповіщення). Фасад приховує цю складність за одним
 * методом overview(), тож контролер і фронтенд залежать лише від нього.
 */
@Injectable()
export class DashboardFacade {
  constructor(
    private readonly vehicles: VehiclesService,
    private readonly drivers: DriversService,
    private readonly trips: TripsService,
    private readonly maintenance: MaintenanceService,
    private readonly reports: ReportsService,
    private readonly notifications: NotificationsService,
  ) {}

  overview(user: AuthUser) {
    return user.role === Role.Driver ? this.driverOverview(user) : this.fleetOverview(user);
  }

  private async fleetOverview(user: AuthUser) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const cfg = AppConfig.getInstance();

    const [vehicles, drivers, trips, forecast, monthCosts, trend, unread, expiring, recentTrips, upcomingTrips] =
      await Promise.all([
        this.vehicles.countByStatus(),
        this.drivers.countByStatus(),
        this.trips.stats(monthStart),
        this.maintenance.forecast(),
        this.reports.generate('costs', ReportQueryBuilder.create().currentMonth(now).build()),
        this.reports.generate(
          'costs',
          ReportQueryBuilder.create()
            .period(new Date(now.getFullYear(), now.getMonth() - 5, 1), now)
            .groupBy('month')
            .build(),
        ),
        this.notifications.unreadCount(user),
        this.expiringDocuments(addDays(now, cfg.expiryWarningDays), now),
        this.trips.recent(6, undefined, [TripStatus.Completed, TripStatus.InProgress]),
        this.trips.recent(5, undefined, [TripStatus.Planned]),
      ]);

    const totalCost = Number(monthCosts.summary.find((s) => s.label === 'Загальні витрати')?.value ?? 0);
    const costTrend = trend.charts.find((c) => c.kind === 'line');
    const costStructure = monthCosts.charts.find((c) => c.kind === 'pie');
    const maintenanceAlerts = forecast.filter((f) => f.urgency !== 'ok');

    return {
      role: user.role,
      companyName: cfg.companyName,
      vehicles,
      drivers,
      trips,
      costs: {
        month: totalCost,
        perKm: trips.distance ? Math.round((totalCost / trips.distance) * 100) / 100 : 0,
        trend: costTrend ? { labels: costTrend.labels, data: costTrend.series[0].data } : null,
        structure: costStructure ? { labels: costStructure.labels, data: costStructure.series[0].data } : null,
      },
      maintenance: {
        overdue: maintenanceAlerts.filter((f) => f.urgency === 'overdue').length,
        soon: maintenanceAlerts.filter((f) => f.urgency === 'soon').length,
        alerts: maintenanceAlerts.slice(0, 6),
      },
      expiringDocuments: expiring.slice(0, 8),
      recentTrips,
      upcomingTrips,
      unreadNotifications: unread.count,
    };
  }

  private async driverOverview(user: AuthUser) {
    if (!user.driverId) throw new ForbiddenException('Обліковий запис не прив’язаний до водія');
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const [driver, stats, upcoming, recent, unread] = await Promise.all([
      this.drivers.findOne(user.driverId),
      this.trips.stats(monthStart, user.driverId),
      this.trips.recent(5, user.driverId, [TripStatus.Planned, TripStatus.InProgress]),
      this.trips.recent(5, user.driverId, [TripStatus.Completed]),
      this.notifications.unreadCount(user),
    ]);
    return {
      role: user.role,
      companyName: AppConfig.getInstance().companyName,
      driver: {
        id: driver.id,
        fullName: driver.fullName,
        licenseCategories: driver.licenseCategories,
        licenseExpiry: driver.licenseExpiry,
        licenseDaysLeft: daysBetween(now, driver.licenseExpiry),
        medicalCheckExpiry: driver.medicalCheckExpiry,
        medicalDaysLeft: daysBetween(now, driver.medicalCheckExpiry),
      },
      trips: stats,
      upcomingTrips: upcoming,
      recentTrips: recent,
      unreadNotifications: unread.count,
    };
  }

  private async expiringDocuments(until: Date, now: Date): Promise<ExpiringDocument[]> {
    const [vehicles, drivers] = await Promise.all([
      this.vehicles.findWithExpiringDocuments(until),
      this.drivers.findWithExpiringDocuments(until),
    ]);
    const docs: ExpiringDocument[] = [];
    const push = (
      kind: ExpiringDocument['kind'],
      ownerType: ExpiringDocument['ownerType'],
      ownerId: string,
      owner: string,
      date?: Date | null,
    ) => {
      if (!date || date > until) return;
      docs.push({ kind, label: DOC_LABELS[kind], owner, ownerType, ownerId, expiresAt: date, daysLeft: daysBetween(now, date) });
    };
    for (const v of vehicles) {
      const name = `${v.brand} ${v.model} (${v.plateNumber})`;
      push('insurance', 'vehicle', String(v._id), name, v.insuranceExpiry);
      push('inspection', 'vehicle', String(v._id), name, v.inspectionExpiry);
    }
    for (const d of drivers) {
      push('license', 'driver', String(d._id), d.fullName, d.licenseExpiry);
      push('medical', 'driver', String(d._id), d.fullName, d.medicalCheckExpiry);
    }
    return docs.sort((a, b) => a.daysLeft - b.daysLeft);
  }
}
