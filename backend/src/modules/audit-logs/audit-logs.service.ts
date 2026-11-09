import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog, AuditLogDocument } from '../users/schemas/audit-log.schema';

@Injectable()
export class AuditLogsService {
  constructor(
    @InjectModel(AuditLog.name) private readonly auditLogModel: Model<AuditLogDocument>,
  ) {}

  async createLog(logData: any): Promise<void> {
    try {
      const normalizedData = { ...logData };
      if (logData.performedBy) {
        if (typeof logData.performedBy === 'object') {
          normalizedData.performedBy = logData.performedBy.id || logData.performedBy._id;
        } else {
          normalizedData.performedBy = logData.performedBy;
        }
      }
      if (logData.targetUser) {
        if (typeof logData.targetUser === 'object') {
          normalizedData.targetUserId = logData.targetUser.id || logData.targetUser._id;
        } else {
          normalizedData.targetUserId = logData.targetUser;
        }
        delete normalizedData.targetUser;
      } else if (logData.targetUserId) {
        normalizedData.targetUserId = logData.targetUserId;
      }

      const newLog = new this.auditLogModel(normalizedData);
      await newLog.save();
    } catch (error) {
      console.error('Lỗi khi ghi Audit Log:', error);
    }
  }

  async findAll(query: {
    page?: number;
    limit?: number;
    performedBy?: string;
    targetUserId?: string;
    action?: string;
    result?: 'SUCCESS' | 'FAILED';
    from?: string;
    to?: string;
  }) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const filter: any = {};

    if (query.performedBy) {
      filter.performedBy = new Types.ObjectId(query.performedBy);
    }
    if (query.targetUserId) {
      filter.targetUserId = new Types.ObjectId(query.targetUserId);
    }
    if (query.action) {
      if (query.action === 'LOGIN') {
        filter.action = { $regex: /^LOGIN/ };
      } else {
        filter.action = query.action;
      }
    }
    if (query.result) {
      filter.result = query.result;
    }

    if (query.from || query.to) {
      filter.timestamp = {};
      if (query.from) {
        filter.timestamp.$gte = new Date(query.from);
      }
      if (query.to) {
        filter.timestamp.$lte = new Date(query.to);
      }
    }

    const [items, total] = await Promise.all([
      this.auditLogModel
        .find(filter)
        .populate('performedBy')
        .populate('targetUserId')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.auditLogModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    const formattedItems = items.map(item => ({
      id: item._id,
      performedBy:
        item.performedBy && typeof item.performedBy === 'object' && 'email' in item.performedBy
          ? {
              id: (item.performedBy as any)._id,
              email: (item.performedBy as any).email,
              fullName: (item.performedBy as any).fullName,
            }
          : {
              id: item.performedBy,
              email: '',
              fullName: 'Unknown',
            },
      action: item.action,
      targetUser:
        item.targetUserId && typeof item.targetUserId === 'object' && 'email' in item.targetUserId
          ? {
              id: (item.targetUserId as any)._id,
              email: (item.targetUserId as any).email,
              fullName: (item.targetUserId as any).fullName,
            }
          : null,
      oldValue: item.oldValue,
      newValue: item.newValue,
      reason: item.reason,
      result: item.result,
      ipAddress: item.ipAddress,
      userAgent: item.userAgent,
      timestamp: item.timestamp ? new Date(item.timestamp).toISOString() : new Date().toISOString(),
    }));

    return {
      items: formattedItems,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findMyLogs(
    userId: string,
    query: {
      page?: number;
      limit?: number;
      action?: string;
      from?: string;
      to?: string;
    },
  ) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const userObjectId = new Types.ObjectId(userId);
    const filter: any = {
      $or: [{ performedBy: userObjectId }, { targetUserId: userObjectId }],
    };

    if (query.action) {
      if (query.action === 'LOGIN') {
        filter.action = { $regex: /^LOGIN/ };
      } else {
        filter.action = query.action;
      }
    }

    if (query.from || query.to) {
      filter.timestamp = {};
      if (query.from) {
        filter.timestamp.$gte = new Date(query.from);
      }
      if (query.to) {
        filter.timestamp.$lte = new Date(query.to);
      }
    }

    const [items, total] = await Promise.all([
      this.auditLogModel
        .find(filter)
        .populate('performedBy')
        .populate('targetUserId')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.auditLogModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    const formattedItems = items.map(item => ({
      id: item._id,
      performedBy:
        item.performedBy && typeof item.performedBy === 'object' && 'email' in item.performedBy
          ? {
              id: (item.performedBy as any)._id,
              email: (item.performedBy as any).email,
              fullName: (item.performedBy as any).fullName,
            }
          : {
              id: item.performedBy,
              email: '',
              fullName: 'Unknown',
            },
      action: item.action,
      targetUser:
        item.targetUserId && typeof item.targetUserId === 'object' && 'email' in item.targetUserId
          ? {
              id: (item.targetUserId as any)._id,
              email: (item.targetUserId as any).email,
              fullName: (item.targetUserId as any).fullName,
            }
          : null,
      oldValue: item.oldValue,
      newValue: item.newValue,
      reason: item.reason,
      result: item.result,
      ipAddress: item.ipAddress,
      userAgent: item.userAgent,
      timestamp: item.timestamp ? new Date(item.timestamp).toISOString() : new Date().toISOString(),
    }));

    return {
      items: formattedItems,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }
}
