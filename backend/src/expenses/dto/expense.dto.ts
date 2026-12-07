import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsArray, IsDate, IsEnum, IsMongoId, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ExpenseCategory } from '../expense.schema';

export class CreateExpenseDto {
  @ApiProperty() @IsMongoId()
  vehicle: string;

  @ApiProperty({ enum: ExpenseCategory }) @IsEnum(ExpenseCategory)
  category: ExpenseCategory;

  @ApiProperty({ example: 2450.5 }) @Type(() => Number) @IsNumber() @Min(0)
  amount: number;

  @ApiProperty() @Type(() => Date) @IsDate()
  date: Date;

  @ApiPropertyOptional() @IsOptional() @IsString()
  description?: string;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  liters?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  odometer?: number;

  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  driver?: string;

  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  trip?: string;
}

export class UpdateExpenseDto extends PartialType(CreateExpenseDto) {}

export class ExpenseQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  vehicle?: string;

  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  driver?: string;

  @ApiPropertyOptional({ enum: ExpenseCategory, isArray: true, description: 'Одна або кілька категорій через кому' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value))
  @IsArray() @IsEnum(ExpenseCategory, { each: true })
  category?: ExpenseCategory[];

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  from?: Date;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  to?: Date;
}
