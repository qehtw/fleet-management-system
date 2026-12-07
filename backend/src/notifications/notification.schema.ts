import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { Role } from '../common/roles.enum';

export type NotificationDocument = HydratedDocument<Notification>;

export enum NotificationType {
  MaintenanceDue = 'maintenance_due',
  MaintenanceCompleted = 'maintenance_completed',
  InsuranceExpiring = 'insurance_expiring',
  InspectionExpiring = 'inspection_expiring',
  LicenseExpiring = 'license_expiring',
  MedicalExpiring = 'medical_expiring',
  TripStarted = 'trip_started',
  TripCompleted = 'trip_completed',
}

export enum NotificationSeverity {
  Info = 'info',
  Warning = 'warning',
  Critical = 'critical',
}

@Schema({ timestamps: true })
export class Notification {
  @Prop({ type: String, enum: Object.values(NotificationType), required: true })
  type: NotificationType;

  @Prop({ type: String, enum: Object.values(NotificationSeverity), default: NotificationSeverity.Info })
  severity: NotificationSeverity;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  message: string;

  /** Маршрут у веб-інтерфейсі, куди веде сповіщення. */
  @Prop()
  link?: string;

  @Prop()
  entityType?: string;

  @Prop()
  entityId?: string;

  /** Ролі, яким адресовано сповіщення. */
  @Prop({ type: [String], enum: Object.values(Role), default: [] })
  roles: Role[];

  /** Персональні адресати (напр., водій, у якого спливає посвідчення). */
  @Prop({ type: [MongooseSchema.Types.ObjectId], ref: 'User', default: [] })
  users: Types.ObjectId[];

  @Prop({ type: [MongooseSchema.Types.ObjectId], default: [] })
  readBy: Types.ObjectId[];

  /** Ключ для захисту від дублікатів при повторних перевірках. */
  @Prop()
  dedupeKey?: string;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ dedupeKey: 1 }, { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } });
NotificationSchema.index({ createdAt: -1 });
