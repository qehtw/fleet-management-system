import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppConfig } from '../config/app-config';
import { UpdateSettingsDto } from './settings.dto';
import { Settings, SettingsDocument } from './settings.schema';

const KEY = 'global';

@Injectable()
export class SettingsService implements OnModuleInit {
  constructor(@InjectModel(Settings.name) private readonly model: Model<SettingsDocument>) {}

  /** При старті накладаємо збережені налаштування на значення з .env. */
  async onModuleInit() {
    const saved = await this.model.findOne({ key: KEY }).lean();
    if (saved) AppConfig.getInstance().applyRuntimeSettings(this.pick(saved));
  }

  get() {
    const cfg = AppConfig.getInstance();
    return {
      ...cfg.runtimeSettings(),
      system: { notificationScanMinutes: cfg.notificationScanMinutes, jwtExpiresIn: cfg.jwtExpiresIn },
    };
  }

  async update(dto: UpdateSettingsDto) {
    await this.model.updateOne({ key: KEY }, { $set: dto }, { upsert: true, runValidators: true });
    AppConfig.getInstance().applyRuntimeSettings(dto);
    return this.get();
  }

  private pick(s: Partial<Settings>): UpdateSettingsDto {
    const { companyName, expiryWarningDays, maintenanceSoonKm, maintenanceSoonDays } = s;
    return { companyName, expiryWarningDays, maintenanceSoonKm, maintenanceSoonDays };
  }
}
