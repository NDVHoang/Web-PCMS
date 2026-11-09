import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Review, ReviewStatus, ReviewReferenceType } from './schemas/review.schema';
import { CreateReviewDto, UpdateReviewStatusDto } from './dto/review.dto';

@Injectable()
export class ReviewsService {
  constructor(@InjectModel(Review.name) private readonly reviewModel: Model<Review>) {}

  async findAll(query: { status?: string; ownerId?: string }) {
    const filter: any = {};
    if (query.status) {
      filter.status = query.status;
    }
    if (query.ownerId) {
      filter.ownerId = new Types.ObjectId(query.ownerId);
    }
    return this.reviewModel.find(filter).sort({ createdAt: -1 }).exec();
  }

  async findPublicReviews() {
    return this.reviewModel
      .find({ status: ReviewStatus.APPROVED })
      .sort({ rating: -1, createdAt: -1 })
      .limit(3)
      .populate('ownerId', 'fullName photoUrl')
      .exec();
  }

  async create(userId: string, dto: CreateReviewDto) {
    const existing = await this.reviewModel.findOne({
      referenceId: new Types.ObjectId(dto.appointmentId),
      referenceType: ReviewReferenceType.APPOINTMENT,
    });

    if (existing) {
      existing.rating = dto.rating;
      existing.comment = dto.comment;
      existing.status = ReviewStatus.PENDING_MODERATION;
      return existing.save();
    }

    const review = new this.reviewModel({
      ownerId: new Types.ObjectId(userId),
      referenceId: new Types.ObjectId(dto.appointmentId),
      referenceType: 'APPOINTMENT',
      targetId: new Types.ObjectId(dto.appointmentId), // Mock target to appointment
      targetType: 'CENTER',
      rating: dto.rating,
      comment: dto.comment,
      status: ReviewStatus.PENDING_MODERATION,
    });
    return review.save();
  }

  async updateStatus(id: string, adminId: string, dto: UpdateReviewStatusDto) {
    const review = await this.reviewModel.findById(id).exec();
    if (!review) {
      throw new NotFoundException('Không tìm thấy đánh giá');
    }

    review.status = dto.status;
    review.moderatedBy = new Types.ObjectId(adminId);
    review.moderatedAt = new Date();

    if (dto.rejectionReason) {
      review.rejectionReason = dto.rejectionReason;
    }

    await review.save();

    if (dto.status === ReviewStatus.APPROVED) {
      // TODO: Cập nhật điểm số trung bình của bác sĩ hoặc dịch vụ
    }

    return review;
  }
}
