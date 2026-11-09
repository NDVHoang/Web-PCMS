import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Pet, PetDocument } from '../pets/schemas/pet.schema';
import { Payment, PaymentDocument } from '../payments/schemas/payment.schema';
import {
  Appointment,
  AppointmentDocument,
  AppointmentStatus,
} from '../appointments/schemas/appointment.schema';
import {
  MedicalRecord,
  MedicalRecordDocument,
} from '../medical-records/schemas/medical-record.schema';

@Injectable()
export class ReportsRepository {
  constructor(
    @InjectModel(Pet.name) private readonly petModel: Model<PetDocument>,
    @InjectModel(Payment.name) private readonly paymentModel: Model<PaymentDocument>,
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<AppointmentDocument>,
    @InjectModel(MedicalRecord.name)
    private readonly medicalRecordModel: Model<MedicalRecordDocument>,
  ) {}

  /**
   * Thống kê số lượng thú cưng đăng ký theo thời gian
   */
  async getPetRegistrationStats(dateFrom: Date, dateTo: Date, groupInterval: 'day' | 'month') {
    const format = groupInterval === 'month' ? '%Y-%m' : '%Y-%m-%d';

    return this.petModel.aggregate([
      {
        $match: {
          createdAt: { $gte: dateFrom, $lte: dateTo },
        },
      },
      {
        $project: {
          date: { $dateToString: { format, date: '$createdAt' } },
        },
      },
      {
        $group: {
          _id: '$date',
          count: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);
  }

  /**
   * Báo cáo doanh thu từ các dịch vụ
   */
  async getRevenueReportByService(dateFrom: Date, dateTo: Date) {
    return this.paymentModel.aggregate([
      {
        $match: {
          status: 'SUCCESS',
          createdAt: { $gte: dateFrom, $lte: dateTo },
        },
      },
      {
        $group: {
          _id: '$serviceType',
          totalRevenue: { $sum: '$amount' },
          transactionCount: { $sum: 1 },
        },
      },
      {
        $sort: { totalRevenue: -1 },
      },
    ]);
  }

  /**
   * Thống kê tần suất dịch vụ sử dụng
   */
  async getServiceUsageStats(dateFrom: Date, dateTo: Date) {
    const totalAppointments = await this.appointmentModel.countDocuments({
      status: AppointmentStatus.COMPLETED,
      createdAt: { $gte: dateFrom, $lte: dateTo },
    });

    if (totalAppointments === 0) {
      return [];
    }

    const stats = await this.appointmentModel.aggregate([
      {
        $match: {
          status: AppointmentStatus.COMPLETED,
          createdAt: { $gte: dateFrom, $lte: dateTo },
        },
      },
      {
        $group: {
          _id: '$appointmentType',
          count: { $sum: 1 },
        },
      },
    ]);

    // Map to add percentage
    return stats.map(stat => ({
      serviceType: stat._id,
      count: stat.count,
      percentage: Number(((stat.count / totalAppointments) * 100).toFixed(2)),
    }));
  }

  /**
   * Phân tích xu hướng sức khỏe thú cưng (Bệnh phổ biến & Tình trạng dinh dưỡng)
   */
  async getHealthAndNutritionTrends(species: string, dateFrom: Date, dateTo: Date) {
    const pipeline: any[] = [
      {
        $match: {
          createdAt: { $gte: dateFrom, $lte: dateTo },
        },
      },
      {
        $lookup: {
          from: 'pets',
          localField: 'petId',
          foreignField: '_id',
          as: 'pet',
        },
      },
      { $unwind: '$pet' },
    ];

    if (species) {
      pipeline.push({
        $match: { 'pet.species': species },
      });
    }

    pipeline.push({
      $facet: {
        DiseasesTrend: [
          { $unwind: '$primaryDiagnosis' },
          {
            $group: {
              _id: '$primaryDiagnosis',
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 10 },
        ],
        NutritionTrend: [
          {
            $match: {
              bodyConditionScore: { $ne: null },
            },
          },
          {
            $project: {
              weightKg: 1,
              nutritionStatus: {
                $cond: {
                  if: { $lte: ['$bodyConditionScore', 3] },
                  then: 'UNDERWEIGHT',
                  else: {
                    $cond: {
                      if: { $lte: ['$bodyConditionScore', 5] },
                      then: 'IDEAL',
                      else: 'OVERWEIGHT',
                    },
                  },
                },
              },
            },
          },
          {
            $group: {
              _id: '$nutritionStatus',
              count: { $sum: 1 },
              avgWeight: { $avg: '$weightKg' },
            },
          },
        ],
      },
    });

    const result = await this.medicalRecordModel.aggregate(pipeline);
    return result[0];
  }
}
