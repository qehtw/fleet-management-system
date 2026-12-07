import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { Role } from '../common/roles.enum';
import { CreateExpenseDto, ExpenseQueryDto, UpdateExpenseDto } from './dto/expense.dto';
import { ExpensesService } from './expenses.service';

@ApiTags('expenses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.Admin, Role.Manager)
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Roles(Role.Admin, Role.Manager, Role.Driver)
  @Get()
  findAll(@Query() query: ExpenseQueryDto, @CurrentUser() user: AuthUser) {
    return this.expenses.findAll(query, user);
  }

  @Get('summary')
  summary(@Query() query: ExpenseQueryDto) {
    return this.expenses.summary(query);
  }

  @Roles(Role.Admin, Role.Manager, Role.Driver)
  @Get('categories')
  categories() {
    return this.expenses.categories();
  }

  /** Водій може внести чек за пальне; диспетчер — будь-яку витрату. */
  @Roles(Role.Admin, Role.Manager, Role.Driver)
  @Post()
  create(@Body() dto: CreateExpenseDto, @CurrentUser() user: AuthUser) {
    return this.expenses.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateExpenseDto) {
    return this.expenses.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.expenses.remove(id);
  }
}
