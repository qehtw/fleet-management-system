import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsMongoId, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { MaintenanceKind, MaintenanceStatus } from '../maintenance-record.schema';

export class CreateMaintenanceDto {
  @ApiProperty() @IsMongoId()
  vehicle: string;

  @ApiPropertyOptional({ enum: MaintenanceKind }) @IsOptional() @IsEnum(MaintenanceKind)
  kind?: MaintenanceKind;

  @ApiProperty({ example: 'ТО-2: заміна оливи та фільтрів' }) @IsString()
  title: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  description?: string;

  @ApiProperty() @Type(() => Date) @IsDate()
  scheduledDate: Date;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  cost?: number;

  @ApiPropertyOptional() @IsOptional() @IsString()
  serviceProvider?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  notes?: string;
}

export class UpdateMaintenanceDto extends PartialType(OmitType(CreateMaintenanceDto, ['vehicle'] as const)) {}

export class CompleteMaintenanceDto {
  @ApiProperty({ description: 'Фактична вартість робіт, грн' })
  @Type(() => Number) @IsNumber() @Min(0)
  cost: number;

  @ApiPropertyOptional({ description: 'Пробіг на момент ТО; за замовчуванням — поточний пробіг авто' })
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  mileageAtService?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  completedAt?: Date;

  @ApiPropertyOptional({ description: 'Для техогляду: до якої дати дійсний новий техогляд' })
  @IsOptional() @Type(() => Date) @IsDate()
  inspectionValidUntil?: Date;

  @ApiPropertyOptional() @IsOptional() @IsString()
  serviceProvider?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  notes?: string;
}

export class MaintenanceQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  vehicle?: string;

  @ApiPropertyOptional({ enum: MaintenanceStatus }) @IsOptional() @IsEnum(MaintenanceStatus)
  status?: MaintenanceStatus;

  @ApiPropertyOptional({ enum: MaintenanceKind }) @IsOptional() @IsEnum(MaintenanceKind)
  kind?: MaintenanceKind;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  from?: Date;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  to?: Date;
}
