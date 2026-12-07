import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type MaintenanceRecordDocument = HydratedDocument<MaintenanceRecord>;

export enum MaintenanceKind {
  /** Планове технічне обслуговування — скидає лічильник інтервалу ТО. */
  Service = 'service',
  Repair = 'repair',
  Inspection = 'inspection',
}

export enum MaintenanceStatus {
  Planned = 'planned',
  InProgress = 'in_progress',
  Completed = 'completed',
  Cancelled = 'cancelled',
}

@Schema({ timestamps: true, collection: 'maintenance' })
export class MaintenanceRecord {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Vehicle', required: true, index: true })
  vehicle: Types.ObjectId;

  @Prop({ type: String, enum: Object.values(MaintenanceKind), default: MaintenanceKind.Service })
  kind: MaintenanceKind;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({ required: true })
  scheduledDate: Date;

  @Prop({ type: String, enum: Object.values(MaintenanceStatus), default: MaintenanceStatus.Planned, index: true })
  status: MaintenanceStatus;

  @Prop()
  startedAt?: Date;

  @Prop()
  completedAt?: Date;

  @Prop({ min: 0 })
  mileageAtService?: number;

  @Prop({ default: 0, min: 0 })
  cost: number;

  @Prop({ trim: true })
  serviceProvider?: string;

  @Prop({ trim: true })
  notes?: string;
}

export const MaintenanceRecordSchema = SchemaFactory.createForClass(MaintenanceRecord);
MaintenanceRecordSchema.index({ scheduledDate: 1 });
