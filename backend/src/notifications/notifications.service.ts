import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/roles.enum';
import { Notification, NotificationDocument, NotificationSeverity, NotificationType } from './notification.schema';

export interface NotifyInput {
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  link?: string;
  entityType?: string;
  entityId?: string;
  roles?: Role[];
  users?: string[];
  dedupeKey?: string;
}

@Injectable()
export class NotificationsService {
  constructor(@InjectModel(Notification.name) private readonly model: Model<NotificationDocument>) {}

  /**
   * Створює сповіщення. Якщо задано dedupeKey і таке сповіщення вже є,
   * нове не створюється (повторне сканування не засмічує стрічку).
   */
  async notify(input: NotifyInput) {
    const doc = { ...input, users: (input.users ?? []).map((id) => new Types.ObjectId(id)) };
    if (!input.dedupeKey) return this.model.create(doc);
    await this.model.updateOne({ dedupeKey: input.dedupeKey }, { $setOnInsert: doc }, { upsert: true });
    return this.model.findOne({ dedupeKey: input.dedupeKey });
  }

  private audience(user: AuthUser): FilterQuery<NotificationDocument> {
    return { $or: [{ roles: user.role }, { users: new Types.ObjectId(user.userId) }] };
  }

  async findForUser(user: AuthUser, unreadOnly = false, limit = 100) {
    const me = new Types.ObjectId(user.userId);
    const filter: FilterQuery<NotificationDocument> = this.audience(user);
    if (unreadOnly) filter.readBy = { $ne: me };
    const items = await this.model.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    return items.map(({ readBy, users, roles, dedupeKey, ...n }) => ({
      ...n,
      read: readBy.some((id) => id.equals(me)),
    }));
  }

  async unreadCount(user: AuthUser) {
    const count = await this.model.countDocuments({
      ...this.audience(user),
      readBy: { $ne: new Types.ObjectId(user.userId) },
    });
    return { count };
  }

  async markRead(id: string, user: AuthUser) {
    const res = await this.model.updateOne(
      { _id: id, ...this.audience(user) },
      { $addToSet: { readBy: new Types.ObjectId(user.userId) } },
    );
    if (!res.matchedCount) throw new NotFoundException('Сповіщення не знайдено');
    return { read: true };
  }

  async markAllRead(user: AuthUser) {
    const res = await this.model.updateMany(this.audience(user), {
      $addToSet: { readBy: new Types.ObjectId(user.userId) },
    });
    return { updated: res.modifiedCount };
  }
}
