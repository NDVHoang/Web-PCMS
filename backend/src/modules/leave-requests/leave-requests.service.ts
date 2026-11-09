import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { LeaveRequest, LeaveStatus } from './schemas/leave-request.schema';
import { CreateLeaveRequestDto, UpdateLeaveRequestStatusDto } from './dto/leave-request.dto';
import { LeaveRequestListQueryDto } from './dto/leave-request-list-query.dto';
import {
  Appointment,
  AppointmentStatus,
} from '../appointments/schemas/appointment.schema';
import { User } from '../users/schemas/user.schema';
import {
  Notification,
  NotificationType,
  NotificationChannel,
  NotificationStatus,
} from '../notifications/schemas/notification.schema';

@Injectable()
export class LeaveRequestsService {
  private readonly logger = new Logger('LeaveRequestsService');

  constructor(
    @InjectModel(LeaveRequest.name) private readonly leaveRequestModel: Model<LeaveRequest>,
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Notification.name) private readonly notificationModel: Model<Notification>,
  ) {}

  async create(userId: string, dto: CreateLeaveRequestDto) {
    const dateFrom = new Date(dto.dateFrom);
    dateFrom.setHours(0, 0, 0, 0);
    const dateTo = new Date(dto.dateTo);
    dateTo.setHours(23, 59, 59, 999);

    // Find affected appointments
    const affectedApts = await this.appointmentModel
      .find({
        $or: [{ doctorId: new Types.ObjectId(userId) }, { staffId: new Types.ObjectId(userId) }],
        scheduledDate: { $gte: dateFrom, $lte: dateTo },
        status: { $in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CHECKED_IN] },
      })
      .exec();

    const leaveRequest = new this.leaveRequestModel({
      employeeId: new Types.ObjectId(userId),
      dateFrom,
      dateTo,
      reason: dto.reason,
      status: LeaveStatus.PENDING,
      affectedAppointments: affectedApts.map(a => a._id),
      affectedCount: affectedApts.length,
    });
    return leaveRequest.save();
  }

  async updateStatus(id: string, adminId: string, dto: UpdateLeaveRequestStatusDto) {
    const leaveRequest = await this.leaveRequestModel.findById(id).exec();
    if (!leaveRequest) {
      throw new NotFoundException('Không tìm thấy đơn xin nghỉ phép');
    }

    leaveRequest.status = dto.status;
    leaveRequest.reviewedBy = new Types.ObjectId(adminId);
    leaveRequest.reviewedAt = new Date();

    const savedLeaveRequest = await leaveRequest.save();

    // Send in-app and push notifications to the employee
    const statusText = dto.status === LeaveStatus.APPROVED ? 'đã được duyệt' : 'bị từ chối';
    const bodyText = dto.status === LeaveStatus.APPROVED 
      ? `Đơn xin nghỉ phép của bạn từ ngày ${savedLeaveRequest.dateFrom.toISOString().split('T')[0]} đến ${savedLeaveRequest.dateTo.toISOString().split('T')[0]} đã được duyệt.`
      : `Đơn xin nghỉ phép của bạn từ ngày ${savedLeaveRequest.dateFrom.toISOString().split('T')[0]} đến ${savedLeaveRequest.dateTo.toISOString().split('T')[0]} đã bị từ chối. Vui lòng tự xử lý các lịch hẹn bị trùng (nếu có).`;
      
    const notification = new this.notificationModel({
      recipientId: leaveRequest.employeeId,
      type: NotificationType.SYSTEM_ALERT,
      channel: NotificationChannel.PUSH,
      title: `Đơn xin nghỉ phép ${statusText}`,
      body: bodyText,
      status: NotificationStatus.SENT,
      referenceId: leaveRequest._id,
      referenceType: 'LeaveRequest',
      sentAt: new Date(),
    });
    await notification.save();
    
    this.logger.log(
      `[PUSH NOTIFICATION SENT] App notification sent to employee ${leaveRequest.employeeId} about leave request ${dto.status}`,
    );

    return savedLeaveRequest;
  }

  async findAll(query: LeaveRequestListQueryDto) {
    const { role, status } = query;
    const filter: any = {};

    if (role) {
      const usersWithRole = await this.userModel
        .find({ role: role.toUpperCase() as any })
        .select('_id')
        .exec();
      const userIds = usersWithRole.map(u => u._id);
      filter.employeeId = { $in: userIds };
    }

    if (status) {
      const statusList = status.split(',').map(s => s.trim().toUpperCase());
      filter.status = { $in: statusList };
    }

    return this.leaveRequestModel
      .find(filter)
      .populate({
        path: 'employeeId',
        select: 'fullName email role phone',
      })
      .populate({
        path: 'reviewedBy',
        select: 'fullName email role',
      })
      .sort({ createdAt: -1 })
      .exec();
  }

  async findByEmployee(employeeId: string) {
    return this.leaveRequestModel
      .find({ employeeId: new Types.ObjectId(employeeId) })
      .sort({ createdAt: -1 })
      .exec();
  }
}
