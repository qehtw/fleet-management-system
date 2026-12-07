import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { Role } from '../common/roles.enum';
import {
  CompleteMaintenanceDto,
  CreateMaintenanceDto,
  MaintenanceQueryDto,
  UpdateMaintenanceDto,
} from './dto/maintenance.dto';
import { MaintenanceService } from './maintenance.service';

@ApiTags('maintenance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.Admin, Role.Manager)
@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Get()
  findAll(@Query() query: MaintenanceQueryDto) {
    return this.maintenance.findAll(query);
  }

  /** Прогноз наступного ТО для кожного авто за його політикою (Strategy). */
  @Get('forecast')
  forecast() {
    return this.maintenance.forecast();
  }

  @Get('policies')
  policies() {
    return this.maintenance.policyTypes();
  }

  @Post('plan/:vehicleId')
  plan(@Param('vehicleId', ParseObjectIdPipe) vehicleId: string) {
    return this.maintenance.planFromForecast(vehicleId);
  }

  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.maintenance.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateMaintenanceDto) {
    return this.maintenance.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateMaintenanceDto) {
    return this.maintenance.update(id, dto);
  }

  @Post(':id/start')
  start(@Param('id', ParseObjectIdPipe) id: string) {
    return this.maintenance.start(id);
  }

  @Post(':id/complete')
  complete(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: CompleteMaintenanceDto) {
    return this.maintenance.complete(id, dto);
  }

  @Post(':id/cancel')
  cancel(@Param('id', ParseObjectIdPipe) id: string) {
    return this.maintenance.cancel(id);
  }
}
