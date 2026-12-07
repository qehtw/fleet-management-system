import { Controller, Get, Header, Param, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Role } from '../common/roles.enum';
import { ReportQueryBuilder } from './builder/report-query.builder';
import { ReportsService } from './reports.service';

interface ReportParams {
  from?: string;
  to?: string;
  vehicles?: string;
  driver?: string;
  categories?: string;
  groupBy?: string;
}


@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.Admin, Role.Manager)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  list() {
    return this.reports.list();
  }

  @ApiQuery({ name: 'from', required: false }) @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'vehicles', required: false, description: 'id через кому' })
  @ApiQuery({ name: 'driver', required: false })
  @ApiQuery({ name: 'categories', required: false, description: 'fuel,repair,…' })
  @ApiQuery({ name: 'groupBy', required: false, enum: ['day', 'week', 'month'] })
  @Get(':key')
  generate(@Param('key') key: string, @Query() params: ReportParams) {
    return this.reports.generate(key, this.toQuery(params));
  }

  @Get(':key/csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async csv(@Param('key') key: string, @Query() params: ReportParams, @Res() res: Response) {
    const result = await this.reports.generate(key, this.toQuery(params));
    res.setHeader('Content-Disposition', `attachment; filename="report-${key}.csv"`);
    res.send(this.reports.toCsv(result));
  }

  /** Builder: query-параметри запиту → незмінний ReportQuery. */
  private toQuery(p: ReportParams) {
    return ReportQueryBuilder.create()
      .period(p.from, p.to)
      .vehicles(p.vehicles)
      .driver(p.driver)
      .withCategories(p.categories)
      .groupBy(p.groupBy)
      .build();
  }
}

