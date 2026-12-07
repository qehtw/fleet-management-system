import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import { hashPassword } from './password.util';
import { User, UserDocument } from './user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly userModel: Model<UserDocument>) {}

  findAll() {
    return this.userModel.find().select('-passwordHash').populate('driver', 'fullName').sort({ createdAt: -1 });
  }

  /** Облікові записи, прив'язані до картки водія (для персональних сповіщень). */
  findByDriver(driverId: string) {
    return this.userModel.find({ driver: driverId, active: true }).select('_id').lean();
  }

  findByEmail(email: string) {
    return this.userModel.findOne({ email: email.toLowerCase() });
  }

  async create(dto: CreateUserDto) {
    if (await this.findByEmail(dto.email)) {
      throw new ConflictException('Користувач з таким email уже існує');
    }
    const user = await this.userModel.create({
      email: dto.email,
      fullName: dto.fullName,
      role: dto.role,
      driver: dto.driver,
      passwordHash: hashPassword(dto.password),
    });
    return this.strip(user);
  }

  async update(id: string, dto: UpdateUserDto) {
    const { password, ...rest } = dto;
    const patch: Record<string, unknown> = { ...rest };
    if (password) patch.passwordHash = hashPassword(password);
    const user = await this.userModel.findByIdAndUpdate(id, patch, { new: true });
    if (!user) throw new NotFoundException('Користувача не знайдено');
    return this.strip(user);
  }

  async remove(id: string) {
    const res = await this.userModel.findByIdAndDelete(id);
    if (!res) throw new NotFoundException('Користувача не знайдено');
    return { deleted: true };
  }

  private strip(user: UserDocument) {
    const { passwordHash, ...safe } = user.toObject();
    return safe;
  }
}
