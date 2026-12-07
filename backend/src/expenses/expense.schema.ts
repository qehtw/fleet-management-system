import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type ExpenseDocument = HydratedDocument<Expense>;

export enum ExpenseCategory {
  Fuel = 'fuel',
  Repair = 'repair',
  Insurance = 'insurance',
  Maintenance = 'maintenance',
  Other = 'other',
}

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  [ExpenseCategory.Fuel]: 'Пальне',
  [ExpenseCategory.Repair]: 'Ремонт',
  [ExpenseCategory.Insurance]: 'Страхування',
  [ExpenseCategory.Maintenance]: 'Технічне обслуговування',
  [ExpenseCategory.Other]: 'Інше',
};

@Schema({ timestamps: true })
export class Expense {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Vehicle', required: true, index: true })
  vehicle: Types.ObjectId;

  @Prop({ type: String, enum: Object.values(ExpenseCategory), required: true, index: true })
  category: ExpenseCategory;

  /** Сума, грн. */
  @Prop({ required: true, min: 0 })
  amount: number;

  @Prop({ required: true, index: true })
  date: Date;

  @Prop({ trim: true })
  description?: string;

  /** Для пального: кількість літрів (кВт·год). */
  @Prop({ min: 0 })
  liters?: number;

  @Prop({ min: 0 })
  odometer?: number;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Driver' })
  driver?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Trip' })
  trip?: Types.ObjectId;

  /** Якщо витрату створено автоматично після завершення ТО. */
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'MaintenanceRecord' })
  maintenanceRecord?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}

export const ExpenseSchema = SchemaFactory.createForClass(Expense);
ExpenseSchema.index(
  { maintenanceRecord: 1 },
  { unique: true, partialFilterExpression: { maintenanceRecord: { $exists: true } } },
);
