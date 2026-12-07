import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type TripDocument = HydratedDocument<Trip>;

export enum TripStatus {
  Planned = 'planned',
  InProgress = 'in_progress',
  Completed = 'completed',
  Cancelled = 'cancelled',
}

@Schema({ timestamps: true })
export class Trip {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Vehicle', required: true, index: true })
  vehicle: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Driver', required: true, index: true })
  driver: Types.ObjectId;

  /** Запланований, а після старту — фактичний час виїзду. */
  @Prop({ required: true })
  departureAt: Date;

  @Prop({ required: true })
  plannedReturnAt: Date;

  /** Фактичний час повернення. */
  @Prop()
  returnedAt?: Date;

  @Prop({ required: true, trim: true })
  routeFrom: string;

  @Prop({ required: true, trim: true })
  routeTo: string;

  @Prop({ required: true, trim: true })
  purpose: string;

  @Prop({ type: String, enum: Object.values(TripStatus), default: TripStatus.Planned, index: true })
  status: TripStatus;

  @Prop({ min: 0 })
  startMileage?: number;

  @Prop({ min: 0 })
  endMileage?: number;

  /** Пройдена відстань, км (endMileage − startMileage). */
  @Prop({ default: 0, min: 0 })
  distance: number;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;

  @Prop({ trim: true })
  notes?: string;
}

export const TripSchema = SchemaFactory.createForClass(Trip);
TripSchema.index({ departureAt: -1 });
