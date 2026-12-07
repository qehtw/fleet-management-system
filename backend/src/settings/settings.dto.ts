import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class UpdateSettingsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2)
  companyName?: string;

  @ApiPropertyOptional({ description: 'За скільки днів попереджати про закінчення документів' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(365)
  expiryWarningDays?: number;

  @ApiPropertyOptional({ description: 'Поріг «скоро ТО» за пробігом, км' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100000)
  maintenanceSoonKm?: number;

  @ApiPropertyOptional({ description: 'Поріг «скоро ТО» за часом, днів' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(365)
  maintenanceSoonDays?: number;
}
