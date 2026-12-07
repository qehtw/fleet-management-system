import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { FuelType, MaintenancePolicyType, VehicleStatus, VehicleType } from './vehicle.enums';

export type VehicleDocument = HydratedDocument<Vehicle>;

@Schema({ timestamps: true })
export class Vehicle {
  @Prop({ required: true, trim: true })
  brand: string;

  @Prop({ required: true, trim: true })
  model: string;

  @Prop({ required: true, min: 1950 })
  year: number;

  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  vin: string;

  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  plateNumber: string;

  @Prop({ type: String, enum: Object.values(VehicleType), required: true })
  type: VehicleType;

  @Prop({ type: String, enum: Object.values(VehicleStatus), default: VehicleStatus.Available })
  status: VehicleStatus;

  /** Поточний пробіг, км. */
  @Prop({ default: 0, min: 0 })
  mileage: number;

  @Prop({ type: String, enum: Object.values(FuelType), required: true })
  fuelType: FuelType;

  /** Нормативна витрата пального, л (кВт·год) / 100 км. */
  @Prop({ required: true, min: 0 })
  fuelConsumption: number;

  /** Мінімальна категорія посвідчення водія для керування. */
  @Prop({ required: true })
  requiredLicenseCategory: string;

  @Prop({ type: String, enum: Object.values(MaintenancePolicyType), default: MaintenancePolicyType.Combined })
  maintenancePolicy: MaintenancePolicyType;

  @Prop({ required: true, min: 1 })
  maintenanceIntervalKm: number;

  @Prop({ required: true, min: 1 })
  maintenanceIntervalDays: number;

  @Prop()
  lastMaintenanceDate?: Date;

  @Prop({ default: 0 })
  lastMaintenanceMileage: number;

  @Prop()
  insuranceExpiry?: Date;

  @Prop()
  inspectionExpiry?: Date;

  @Prop({ trim: true })
  color?: string;

  @Prop({ trim: true })
  notes?: string;
}

export const VehicleSchema = SchemaFactory.createForClass(Vehicle);
VehicleSchema.index({ status: 1, type: 1 });
