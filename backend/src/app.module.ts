import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from './auth/auth.module';
import { DriversModule } from './drivers/drivers.module';
import { AppConfig } from './config/app-config';
import { UsersModule } from './users/users.module';
import { VehiclesModule } from './vehicles/vehicles.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      useFactory: () => ({ uri: AppConfig.getInstance().mongoUri }),
    }),
    UsersModule,
    AuthModule,
    VehiclesModule,
    DriversModule,
  ],
})
export class AppModule {}
