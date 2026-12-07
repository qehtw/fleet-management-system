import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsEnum, IsMongoId, IsOptional, IsString, MinLength } from 'class-validator';
import { Role } from '../../common/roles.enum';

export class CreateUserDto {
  @ApiProperty() @IsEmail()
  email: string;

  @ApiProperty() @IsString() @MinLength(6)
  password: string;

  @ApiProperty() @IsString()
  fullName: string;

  @ApiProperty({ enum: Role }) @IsEnum(Role)
  role: Role;

  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  driver?: string;
}

export class UpdateUserDto {
  @ApiPropertyOptional() @IsOptional() @IsString()
  fullName?: string;

  @ApiPropertyOptional({ enum: Role }) @IsOptional() @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(6)
  password?: string;

  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  driver?: string;
}
