import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { FuelType, MaintenancePolicyType, VehicleStatus, VehicleType } from '../vehicle.enums';

export class CreateVehicleDto {
  @ApiProperty({ enum: VehicleType }) @IsEnum(VehicleType)
  type: VehicleType;

  @ApiProperty({ example: 'Toyota' }) @IsString()
  brand: string;

  @ApiProperty({ example: 'Corolla' }) @IsString()
  model: string;

  @ApiProperty({ example: 2021 }) @Type(() => Number) @IsInt() @Min(1950) @Max(2100)
  year: number;

  @ApiProperty({ example: 'JTDBR32E720123456' }) @IsString() @Length(17, 17)
  vin: string;

  @ApiProperty({ example: 'BC1234AA' }) @IsString() @Length(4, 12)
  plateNumber: string;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  mileage?: number;

  @ApiPropertyOptional({ enum: FuelType }) @IsOptional() @IsEnum(FuelType)
  fuelType?: FuelType;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  fuelConsumption?: number;

  @ApiPropertyOptional({ enum: MaintenancePolicyType }) @IsOptional() @IsEnum(MaintenancePolicyType)
  maintenancePolicy?: MaintenancePolicyType;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  maintenanceIntervalKm?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  maintenanceIntervalDays?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  lastMaintenanceDate?: Date;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  lastMaintenanceMileage?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  insuranceExpiry?: Date;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  inspectionExpiry?: Date;

  @ApiPropertyOptional() @IsOptional() @IsString()
  color?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  notes?: string;
}

/** Тип і статус змінюються окремо: тип — незмінний, статус — через машину станів. */
export class UpdateVehicleDto extends PartialType(OmitType(CreateVehicleDto, ['type'] as const)) {}

export class ChangeStatusDto {
  @ApiProperty({ enum: VehicleStatus }) @IsEnum(VehicleStatus)
  status: VehicleStatus;
}

export class VehicleQueryDto {
  @ApiPropertyOptional({ enum: VehicleType }) @IsOptional() @IsEnum(VehicleType)
  type?: VehicleType;

  @ApiPropertyOptional({ enum: VehicleStatus }) @IsOptional() @IsEnum(VehicleStatus)
  status?: VehicleStatus;

  @ApiPropertyOptional({ description: 'Пошук за маркою, моделлю, номером або VIN' })
  @IsOptional() @IsString()
  search?: string;
}
