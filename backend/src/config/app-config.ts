/**
 * GoF: Singleton.
 * Єдиний об'єкт конфігурації застосунку. Значення зчитуються з process.env
 * один раз, далі всі модулі отримують той самий екземпляр через getInstance().
 */
export class AppConfig {
  private static instance: AppConfig | null = null;

  readonly port: number;
  readonly mongoUri: string;
  readonly jwtSecret: string;
  readonly jwtExpiresIn: string;
  readonly expiryWarningDays: number;
  readonly notificationScanMinutes: number;
  readonly maintenanceSoonKm: number;
  readonly maintenanceSoonDays: number;

  private constructor(env: NodeJS.ProcessEnv) {
    this.port = Number(env.PORT ?? 3000);
    this.mongoUri = env.MONGO_URI ?? 'mongodb://localhost:27017/fleet';
    this.jwtSecret = env.JWT_SECRET ?? 'dev-secret';
    this.jwtExpiresIn = env.JWT_EXPIRES_IN ?? '8h';
    this.expiryWarningDays = Number(env.EXPIRY_WARNING_DAYS ?? 30);
    this.notificationScanMinutes = Number(env.NOTIFICATION_SCAN_MINUTES ?? 60);
    this.maintenanceSoonKm = Number(env.MAINTENANCE_SOON_KM ?? 1000);
    this.maintenanceSoonDays = Number(env.MAINTENANCE_SOON_DAYS ?? 14);
  }

  static getInstance(): AppConfig {
    if (!AppConfig.instance) {
      AppConfig.instance = new AppConfig(process.env);
    }
    return AppConfig.instance;
  }
}
