import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type DriverDocument = HydratedDocument<Driver>;

export enum DriverStatus {
  Active = 'active',
  OnLeave = 'on_leave',
  Dismissed = 'dismissed',
}

/** Категорії посвідчення водія (Україна). */
export const LICENSE_CATEGORIES = ['A1', 'A', 'B1', 'B', 'C1', 'C', 'D1', 'D', 'BE', 'C1E', 'CE', 'D1E', 'DE', 'T'] as const;

@Schema({ timestamps: true })
export class Driver {
  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ trim: true, lowercase: true })
  email?: string;

  @Prop()
  birthDate?: Date;

  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  licenseNumber: string;

  @Prop({ type: [String], required: true })
  licenseCategories: string[];

  @Prop()
  licenseIssuedAt?: Date;

  @Prop({ required: true })
  licenseExpiry: Date;

  /** Водійський стаж, повних років. */
  @Prop({ default: 0, min: 0 })
  experienceYears: number;

  @Prop()
  medicalCheckDate?: Date;

  @Prop({ required: true })
  medicalCheckExpiry: Date;

  @Prop({ type: String, enum: Object.values(DriverStatus), default: DriverStatus.Active })
  status: DriverStatus;

  @Prop({ trim: true })
  notes?: string;
}

export const DriverSchema = SchemaFactory.createForClass(Driver);
