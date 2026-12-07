import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { CreateDriverDto, DriverQueryDto, UpdateDriverDto } from './dto/driver.dto';
import { Driver, DriverDocument } from './driver.schema';

@Injectable()
export class DriversService {
  constructor(@InjectModel(Driver.name) private readonly driverModel: Model<DriverDocument>) {}

  findAll(query: DriverQueryDto = {}) {
    const filter: FilterQuery<DriverDocument> = {};
    if (query.status) filter.status = query.status;
    if (query.search) {
      const rx = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ fullName: rx }, { phone: rx }, { licenseNumber: rx }];
    }
    return this.driverModel.find(filter).sort({ fullName: 1 }).lean();
  }

  async findOne(id: string): Promise<DriverDocument> {
    const driver = await this.driverModel.findById(id);
    if (!driver) throw new NotFoundException('Водія не знайдено');
    return driver;
  }

  async create(dto: CreateDriverDto) {
    await this.ensureUniqueLicense(dto.licenseNumber);
    return this.driverModel.create(dto);
  }

  async update(id: string, dto: UpdateDriverDto) {
    if (dto.licenseNumber) await this.ensureUniqueLicense(dto.licenseNumber, id);
    const driver = await this.driverModel.findByIdAndUpdate(id, dto, { new: true, runValidators: true });
    if (!driver) throw new NotFoundException('Водія не знайдено');
    return driver;
  }

  async remove(id: string) {
    const res = await this.driverModel.findByIdAndDelete(id);
    if (!res) throw new NotFoundException('Водія не знайдено');
    return { deleted: true };
  }

  private async ensureUniqueLicense(licenseNumber: string, exceptId?: string) {
    const filter: FilterQuery<DriverDocument> = { licenseNumber: licenseNumber.toUpperCase() };
    if (exceptId) filter._id = { $ne: exceptId };
    if (await this.driverModel.exists(filter)) {
      throw new ConflictException('Водій з таким номером посвідчення вже існує');
    }
  }
}
