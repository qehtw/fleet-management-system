import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SettingsDocument = HydratedDocument<Settings>;

/** Єдиний документ із налаштуваннями, що змінюються з адмін-панелі. */
@Schema({ timestamps: true, collection: 'settings' })
export class Settings {
  @Prop({ required: true, unique: true, default: 'global' })
  key: string;

  @Prop()
  companyName?: string;

  @Prop({ min: 1, max: 365 })
  expiryWarningDays?: number;

  @Prop({ min: 0 })
  maintenanceSoonKm?: number;

  @Prop({ min: 0 })
  maintenanceSoonDays?: number;
}

export const SettingsSchema = SchemaFactory.createForClass(Settings);
