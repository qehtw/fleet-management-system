import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/roles.enum';
import { VehiclesService } from '../vehicles/vehicles.service';
import { CreateExpenseDto, ExpenseQueryDto, UpdateExpenseDto } from './dto/expense.dto';
import { EXPENSE_CATEGORY_LABELS, Expense, ExpenseCategory, ExpenseDocument } from './expense.schema';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectModel(Expense.name) private readonly expenseModel: Model<ExpenseDocument>,
    private readonly vehicles: VehiclesService,
  ) {}

  buildFilter(query: ExpenseQueryDto, user?: AuthUser): FilterQuery<ExpenseDocument> {
    const filter: FilterQuery<ExpenseDocument> = {};
    if (query.vehicle) filter.vehicle = new Types.ObjectId(query.vehicle);
    if (query.driver) filter.driver = new Types.ObjectId(query.driver);
    if (user?.role === Role.Driver) filter.driver = new Types.ObjectId(user.driverId ?? undefined);
    if (query.category?.length) filter.category = { $in: query.category };
    if (query.from || query.to) {
      filter.date = {};
      if (query.from) filter.date.$gte = query.from;
      if (query.to) filter.date.$lte = query.to;
    }
    return filter;
  }

  findAll(query: ExpenseQueryDto, user?: AuthUser) {
    return this.expenseModel
      .find(this.buildFilter(query, user))
      .populate('vehicle', 'brand model plateNumber')
      .populate('driver', 'fullName')
      .sort({ date: -1 })
      .lean();
  }

  /** Підсумки за категоріями для тих самих фільтрів. */
  async summary(query: ExpenseQueryDto, user?: AuthUser) {
    const rows = await this.expenseModel.aggregate<{ _id: ExpenseCategory; total: number; count: number }>([
      { $match: this.buildFilter(query, user) },
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]);
    const byCategory = rows.map((r) => ({
      category: r._id,
      label: EXPENSE_CATEGORY_LABELS[r._id],
      total: Math.round(r.total * 100) / 100,
      count: r.count,
    }));
    return { total: byCategory.reduce((s, r) => s + r.total, 0), byCategory };
  }

  categories() {
    return Object.entries(EXPENSE_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));
  }

  async create(dto: CreateExpenseDto, user: AuthUser) {
    await this.vehicles.findOne(dto.vehicle);
    if (user.role === Role.Driver) {
      if (dto.category !== ExpenseCategory.Fuel) throw new ForbiddenException('Водій може вносити лише витрати на пальне');
      dto.driver = user.driverId;
    }
    return this.expenseModel.create({ ...dto, createdBy: user.userId });
  }

  async update(id: string, dto: UpdateExpenseDto) {
    const expense = await this.expenseModel.findByIdAndUpdate(id, dto, { new: true, runValidators: true });
    if (!expense) throw new NotFoundException('Витрату не знайдено');
    return expense;
  }

  async remove(id: string) {
    const res = await this.expenseModel.findByIdAndDelete(id);
    if (!res) throw new NotFoundException('Витрату не знайдено');
    return { deleted: true };
  }

  /** Ідемпотентно створює витрату для завершеного запису ТО. */
  recordMaintenanceCost(params: {
    recordId: string;
    vehicleId: string;
    category: ExpenseCategory;
    amount: number;
    date: Date;
    description: string;
  }) {
    return this.expenseModel.updateOne(
      { maintenanceRecord: params.recordId },
      {
        $set: {
          vehicle: params.vehicleId,
          category: params.category,
          amount: params.amount,
          date: params.date,
          description: params.description,
        },
      },
      { upsert: true },
    );
  }
}
