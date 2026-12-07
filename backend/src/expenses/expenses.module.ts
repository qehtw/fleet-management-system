import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { Expense, ExpenseSchema } from './expense.schema';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
import { MaintenanceCompletedExpenseListener } from './listeners/maintenance-completed.listener';

@Module({
  imports: [MongooseModule.forFeature([{ name: Expense.name, schema: ExpenseSchema }]), VehiclesModule],
  controllers: [ExpensesController],
  providers: [ExpensesService, MaintenanceCompletedExpenseListener],
  exports: [ExpensesService, MongooseModule],
})
export class ExpensesModule {}
