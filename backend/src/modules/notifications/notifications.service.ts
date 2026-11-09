import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Notification, NotificationStatus } from './schemas/notification.schema';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private readonly notificationModel: Model<Notification>,
  ) {}

  async createNotification(data: any): Promise<Notification> {
    const newNotif = new this.notificationModel(data);
    return newNotif.save();
  }

  async findAllForUser(userId: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;
    const notifications = await this.notificationModel
      .find({ recipientId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .exec();

    const total = await this.notificationModel.countDocuments({
      recipientId: new Types.ObjectId(userId),
    });

    return {
      items: notifications,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async markAsRead(notificationId: string, userId: string) {
    const notification = await this.notificationModel
      .findOne({
        _id: new Types.ObjectId(notificationId),
        recipientId: new Types.ObjectId(userId),
      })
      .exec();

    if (!notification) {
      throw new NotFoundException('Thông báo không tồn tại hoặc không thuộc quyền truy cập');
    }

    notification.isRead = true;
    if (
      notification.status === NotificationStatus.PENDING ||
      notification.status === NotificationStatus.SENT
    ) {
      notification.status = NotificationStatus.READ;
    }
    await notification.save();

    return notification;
  }
}
