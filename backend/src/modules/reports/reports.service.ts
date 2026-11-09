import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { RedisService } from '../redis/redis.service';
import { Pet, PetDocument } from '../pets/schemas/pet.schema';
import { Payment, PaymentDocument, PaymentStatus } from '../payments/schemas/payment.schema';
import { Appointment, AppointmentDocument, AppointmentStatus } from '../appointments/schemas/appointment.schema';
import { MedicalRecord, MedicalRecordDocument } from '../medical-records/schemas/medical-record.schema';
import { Room, RoomDocument, RoomStatus } from '../boarding/schemas/room.schema';
import {
  PetRegistrationReportDto,
  RevenueReportDto,
  ServiceUsageReportDto,
  HealthTrendsReportDto,
  GroupByTime,
  KpiSummaryReportDto,
} from './dto/report.dto';

@Injectable()
export class ReportsService {
  private readonly TTL = 300; // 5 phút (300 giây)

  constructor(
    @InjectModel(Pet.name) private readonly petModel: Model<PetDocument>,
    @InjectModel(Payment.name) private readonly paymentModel: Model<PaymentDocument>,
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<AppointmentDocument>,
    @InjectModel(MedicalRecord.name) private readonly medicalRecordModel: Model<MedicalRecordDocument>,
    @InjectModel(Room.name) private readonly roomModel: Model<RoomDocument>,
    private readonly redisService: RedisService,
  ) {}

  private async getCache<T>(key: string): Promise<T | null> {
    const data = await this.redisService.get(key);
    return data ? JSON.parse(data) : null;
  }

  private async setCache(key: string, data: any): Promise<void> {
    await this.redisService.setWithExpiry(key, JSON.stringify(data), this.TTL);
  }

  // Parse start of day if time is missing
  private parseStartDate(dateStr: string): Date {
    const d = new Date(dateStr);
    if (!dateStr.includes('T')) {
      d.setUTCHours(0, 0, 0, 0);
    }
    return d;
  }

  // Parse end of day if time is missing
  private parseEndDate(dateStr: string): Date {
    const d = new Date(dateStr);
    if (!dateStr.includes('T')) {
      d.setUTCHours(23, 59, 59, 999);
    }
    return d;
  }

  // 1. [GET] /api/v1/reports/kpi-summary
  async getKpiSummary(query?: KpiSummaryReportDto) {
    // Nếu không có query, mặc định lấy tháng này
    let startDate: Date;
    let endDate: Date;

    if (query?.startDate && query?.endDate) {
      startDate = this.parseStartDate(query.startDate);
      endDate = this.parseEndDate(query.endDate);
    } else {
      const now = new Date();
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    }

    const cacheKey = `reports:v2:kpi-summary:${startDate.toISOString()}:${endDate.toISOString()}`;
    const cached = await this.getCache<any>(cacheKey);
    if (cached) return cached;

    // 1. totalRevenue: Tổng doanh thu (Payment SUCCESS/COMPLETED) theo khoảng thời gian
    const revenueAgg = await this.paymentModel.aggregate([
      {
        $match: {
          status: PaymentStatus.SUCCESS,
          createdAt: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);
    const totalRevenue = revenueAgg.length > 0 ? revenueAgg[0].total : 0;

    // 2. todayVisits: Appointment COMPLETED hôm nay
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    
    const todayVisits = await this.appointmentModel.countDocuments({
      status: AppointmentStatus.COMPLETED,
      scheduledDate: { $gte: startOfDay, $lte: endOfDay },
    });

    // 3. boardingOccupancy: Rooms OCCUPIED (luôn dùng hiện tại)
    const boardingOccupancy = await this.roomModel.countDocuments({
      status: RoomStatus.OCCUPIED,
    });

    const data = { totalRevenue, todayVisits, boardingOccupancy };
    
    // Lưu vào Redis cache (ngắn hơn vì dữ liệu lịch sử)
    await this.setCache(cacheKey, data);
    return data;
  }

  // 2. [GET] /api/v1/reports/pet-registrations
  async getPetRegistrations(query: PetRegistrationReportDto) {
    const { startDate, endDate, groupBy } = query;
    const cacheKey = `reports:v2:pet-registrations:${startDate}:${endDate}:${groupBy}`;
    const cached = await this.getCache<any>(cacheKey);
    if (cached) return cached;

    let format = '%Y-%m-%d';
    if (groupBy === GroupByTime.MONTH) format = '%Y-%m';
    else if (groupBy === GroupByTime.WEEK) format = '%Y-%U';

    const data = await this.petModel.aggregate([
      {
        $match: {
          createdAt: { $gte: this.parseStartDate(startDate), $lte: this.parseEndDate(endDate) },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format, date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          date: '$_id',
          count: 1,
        },
      },
      {
        $sort: { date: 1 },
      },
    ]);

    await this.setCache(cacheKey, data);
    return data;
  }

  // 3. [GET] /api/v1/reports/revenue
  async getRevenue(query: RevenueReportDto) {
    const { startDate, endDate, groupBy } = query;
    const cacheKey = `reports:v2:revenue:${startDate}:${endDate}:${groupBy}`;
    const cached = await this.getCache<any>(cacheKey);
    if (cached) return cached;

    const format = groupBy === 'month' ? '%Y-%m' : '%Y-%m-%d';

    const breakdown = await this.paymentModel.aggregate([
      {
        $match: {
          status: PaymentStatus.SUCCESS,
          createdAt: { $gte: this.parseStartDate(startDate), $lte: this.parseEndDate(endDate) },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format, date: '$createdAt' } },
          amount: { $sum: '$amount' },
        },
      },
      {
        $project: {
          _id: 0,
          date: '$_id',
          amount: 1,
        },
      },
      {
        $sort: { date: 1 },
      },
    ]);

    const totalRevenue = breakdown.reduce((sum, item) => sum + item.amount, 0);

    const data = { totalRevenue, breakdown };
    await this.setCache(cacheKey, data);
    return data;
  }

  // 4. [GET] /api/v1/reports/service-usage
  async getServiceUsage(query: ServiceUsageReportDto) {
    const { startDate, endDate, limit } = query;
    const limitNum = Number(limit) || 5;
    const cacheKey = `reports:v2:service-usage:${startDate}:${endDate}:${limitNum}`;
    const cached = await this.getCache<any>(cacheKey);
    if (cached) return cached;

    const startDateParsed = this.parseStartDate(startDate);
    const endDateParsed = this.parseEndDate(endDate);

    console.log('📊 Service Usage Debug:', { startDate, endDate, startDateParsed, endDateParsed });

    // Query từ Payment collection thay vì Appointment
    // Lọc theo khoảng thời gian, status SUCCESS, group by serviceType
    const data = await this.paymentModel.aggregate([
      {
        $match: {
          status: PaymentStatus.SUCCESS,
          createdAt: { $gte: startDateParsed, $lte: endDateParsed },
        },
      },
      {
        $group: {
          _id: '$serviceType', // Group by serviceType (MEDICAL, GROOMING, BOARDING)
          count: { $sum: 1 }, // Số lượng giao dịch
          revenue: { $sum: '$amount' }, // Tổng doanh thu
        },
      },
      {
        $project: {
          _id: 0,
          serviceName: '$_id',
          count: 1,
          revenue: 1,
        },
      },
      {
        $sort: { revenue: -1 }, // Sắp xếp theo doanh thu giảm dần
      },
      {
        $limit: limitNum,
      },
    ]);

    console.log('📊 Service Usage Results:', data);

    await this.setCache(cacheKey, data);
    return data;
  }

  // 5. [GET] /api/v1/reports/health-trends
  async getHealthTrends(query: HealthTrendsReportDto) {
    const { startDate, endDate, species } = query;
    const cacheKey = `reports:v2:health-trends:${startDate}:${endDate}:${species || 'ALL'}`;
    const cached = await this.getCache<any>(cacheKey);
    if (cached) return cached;

    const matchStage: any = {
      createdAt: { $gte: this.parseStartDate(startDate), $lte: this.parseEndDate(endDate) },
    };

    const pipeline: any[] = [
      { $match: matchStage },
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

    pipeline.push(
      { $unwind: '$primaryDiagnosis' },
      {
        $group: {
          _id: '$primaryDiagnosis',
          caseCount: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          disease: '$_id',
          caseCount: 1,
        },
      },
      { $sort: { caseCount: -1 } },
      { $limit: 5 }
    );

    const data = await this.medicalRecordModel.aggregate(pipeline);

    await this.setCache(cacheKey, data);
    return data;
  }
}
