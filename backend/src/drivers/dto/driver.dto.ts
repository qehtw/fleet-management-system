import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsDate,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { DriverStatus, LICENSE_CATEGORIES } from '../driver.schema';

export class CreateDriverDto {
  @ApiProperty({ example: 'Петренко Іван Олегович' }) @IsString()
  fullName: string;

  @ApiProperty({ example: '+380671234567' }) @IsString()
  phone: string;

  @ApiPropertyOptional() @IsOptional() @IsEmail()
  email?: string;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  birthDate?: Date;

  @ApiProperty({ example: 'BXI123456' }) @IsString()
  licenseNumber: string;

  @ApiProperty({ example: ['B', 'C'], enum: LICENSE_CATEGORIES, isArray: true })
  @IsArray() @ArrayNotEmpty()
  @Transform(({ value }) => (Array.isArray(value) ? value.map((c: string) => String(c).toUpperCase()) : value))
  @IsIn(LICENSE_CATEGORIES as unknown as string[], { each: true })
  licenseCategories: string[];

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  licenseIssuedAt?: Date;

  @ApiProperty() @Type(() => Date) @IsDate()
  licenseExpiry: Date;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(70)
  experienceYears?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  medicalCheckDate?: Date;

  @ApiProperty() @Type(() => Date) @IsDate()
  medicalCheckExpiry: Date;

  @ApiPropertyOptional({ enum: DriverStatus }) @IsOptional() @IsEnum(DriverStatus)
  status?: DriverStatus;

  @ApiPropertyOptional() @IsOptional() @IsString()
  notes?: string;
}

export class UpdateDriverDto extends PartialType(CreateDriverDto) {}

export class DriverQueryDto {
  @ApiPropertyOptional({ enum: DriverStatus }) @IsOptional() @IsEnum(DriverStatus)
  status?: DriverStatus;

  @ApiPropertyOptional({ description: 'Пошук за ПІБ, телефоном або номером посвідчення' })
  @IsOptional() @IsString()
  search?: string;
}
