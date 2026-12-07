import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { Role } from '../common/roles.enum';
import { CheckAssignmentDto, CompleteTripDto, CreateTripDto, TripQueryDto } from './dto/trip.dto';
import { TripsService } from './trips.service';

@ApiTags('trips')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.Admin, Role.Manager)
@Controller('trips')
export class TripsController {
  constructor(private readonly trips: TripsService) {}

  /** Водій бачить лише власні поїздки. */
  @Roles(Role.Admin, Role.Manager, Role.Driver)
  @Get()
  findAll(@Query() query: TripQueryDto, @CurrentUser() user: AuthUser) {
    return this.trips.findAll(query, user);
  }

  @Roles(Role.Admin, Role.Manager, Role.Driver)
  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.trips.findOne(id, user);
  }

  /** Попередньо перевіряє, чи можна призначити поїздку (Chain of Responsibility). */
  @Post('check')
  check(@Body() dto: CheckAssignmentDto) {
    return this.trips.checkAssignment(dto);
  }

  @Post()
  create(@Body() dto: CreateTripDto, @CurrentUser() user: AuthUser) {
    return this.trips.create(dto, user);
  }

  @Roles(Role.Admin, Role.Manager, Role.Driver)
  @Post(':id/start')
  start(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.trips.start(id, user);
  }

  @Roles(Role.Admin, Role.Manager, Role.Driver)
  @Post(':id/complete')
  complete(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: CompleteTripDto, @CurrentUser() user: AuthUser) {
    return this.trips.complete(id, dto, user);
  }

  @Post(':id/cancel')
  cancel(@Param('id', ParseObjectIdPipe) id: string) {
    return this.trips.cancel(id);
  }
}
