import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsMongoId, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { TripStatus } from '../trip.schema';

export class CreateTripDto {
  @ApiProperty() @IsMongoId()
  vehicle: string;

  @ApiProperty() @IsMongoId()
  driver: string;

  @ApiProperty() @Type(() => Date) @IsDate()
  departureAt: Date;

  @ApiProperty() @Type(() => Date) @IsDate()
  plannedReturnAt: Date;

  @ApiProperty({ example: 'Львів, вул. Промислова 5' }) @IsString()
  routeFrom: string;

  @ApiProperty({ example: 'Київ, склад №2' }) @IsString()
  routeTo: string;

  @ApiProperty({ example: 'Доставка товару' }) @IsString()
  purpose: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  notes?: string;
}

export class CheckAssignmentDto {
  @ApiProperty() @IsMongoId()
  vehicle: string;

  @ApiProperty() @IsMongoId()
  driver: string;

  @ApiProperty() @Type(() => Date) @IsDate()
  departureAt: Date;

  @ApiProperty() @Type(() => Date) @IsDate()
  plannedReturnAt: Date;
}

export class CompleteTripDto {
  @ApiProperty({ description: 'Показник одометра після повернення' })
  @Type(() => Number) @IsNumber() @Min(0)
  endMileage: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  returnedAt?: Date;

  @ApiPropertyOptional() @IsOptional() @IsString()
  notes?: string;
}

export class TripQueryDto {
  @ApiPropertyOptional({ enum: TripStatus }) @IsOptional() @IsEnum(TripStatus)
  status?: TripStatus;

  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  vehicle?: string;

  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  driver?: string;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  from?: Date;

  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate()
  to?: Date;
}
