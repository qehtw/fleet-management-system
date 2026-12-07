import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DriversModule } from '../drivers/drivers.module';
import { MaintenanceModule } from '../maintenance/maintenance.module';
import { UsersModule } from '../users/users.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { ExpiryScannerService } from './expiry-scanner.service';
import { NotificationListeners } from './listeners/notification.listeners';
import { Notification, NotificationSchema } from './notification.schema';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Notification.name, schema: NotificationSchema }]),
    UsersModule,
    VehiclesModule,
    DriversModule,
    MaintenanceModule,
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationListeners, ExpiryScannerService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
