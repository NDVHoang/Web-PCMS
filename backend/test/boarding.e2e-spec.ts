import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { UserRole } from '../src/modules/users/schemas/user.schema';
import { Room, RoomStatus, RoomType } from '../src/modules/boarding/schemas/room.schema';
import { Pet, PetSpecies, PetGender, PetStatus } from '../src/modules/pets/schemas/pet.schema';
import { BoardingCronService } from '../src/modules/boarding/boarding-cron.service';

describe('Boarding M5 (e2e) - ITSS Workflows', () => {
  let app: INestApplication<App>;
  let roomModel: Model<Room>;
  let petModel: Model<Pet>;
  let userModel: Model<any>;
  let bookingModel: Model<any>;
  let notificationModel: Model<any>;

  let staffToken: string;
  let testPetId: string;
  let testRoomId: string;
  let bookingId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    roomModel = moduleFixture.get<Model<Room>>(getModelToken('Room'));
    petModel = moduleFixture.get<Model<Pet>>(getModelToken('Pet'));
    userModel = moduleFixture.get<Model<any>>(getModelToken('User'));
    bookingModel = moduleFixture.get<Model<any>>(getModelToken('BoardingBooking'));
    notificationModel = moduleFixture.get<Model<any>>(getModelToken('Notification'));

    // Đảm bảo có user staff
    await userModel.deleteMany({ email: 'staff.boarding@pcms.com' });
    const passwordHash = await bcrypt.hash('Password@123', 10);
    await userModel.create({
      email: 'staff.boarding@pcms.com',
      passwordHash,
      fullName: 'Staff Boarding',
      role: UserRole.STAFF,
      isActive: true,
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'staff.boarding@pcms.com', password: 'Password@123' });

    staffToken = loginRes.body.data?.tokens?.accessToken;

    // Đảm bảo có pet
    const owner = await userModel.findOne({ email: 'staff.boarding@pcms.com' }).exec();
    await petModel.deleteMany({ name: 'TestDogBoarding' });
    const newPet = await petModel.create({
      name: 'TestDogBoarding',
      ownerId: owner._id,
      species: PetSpecies.DOG,
      gender: PetGender.MALE,
      status: PetStatus.ACTIVE,
    });
    testPetId = newPet._id.toString();

    // Reset lại trạng thái phòng
    await roomModel.deleteMany({ roomNumber: 'RoomTest123' });
    const testRoom = await roomModel.create({
      roomNumber: 'RoomTest123',
      type: RoomType.STANDARD,
      petType: [PetSpecies.DOG],
      status: RoomStatus.AVAILABLE,
      pricePerNight: 200000,
      description: 'Phòng test',
      capacity: 1,
    });
    testRoomId = testRoom._id.toString();

    // Reset lại trạng thái phòng để không bị ảnh hưởng bởi dữ liệu seed rác
    await roomModel.updateMany({}, { $set: { status: RoomStatus.AVAILABLE, activeLocks: [] } });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Luồng 1: Quy trình Đặt phòng trực tuyến và Giữ chỗ (UC006)', () => {
    it('Bước 1: Nên tìm kiếm được phòng trống (GET /api/v1/rooms/available)', async () => {
      const checkIn = new Date();
      checkIn.setDate(checkIn.getDate() + 1); // Ngày mai
      const checkOut = new Date();
      checkOut.setDate(checkOut.getDate() + 3);

      const res = await request(app.getHttpServer())
        .get('/api/v1/rooms/available')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          checkIn: checkIn.toISOString(),
          checkOut: checkOut.toISOString(),
          petType: PetSpecies.DOG,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      testRoomId = res.body.data[0]._id.toString();
    });

    it('Bước 2 & 3: Khóa phòng (Pessimistic Lock) và tạo Draft Booking (POST /api/v1/boarding-bookings)', async () => {
      const checkIn = new Date();
      checkIn.setDate(checkIn.getDate() + 1);
      const checkOut = new Date();
      checkOut.setDate(checkOut.getDate() + 3);

      // Simulate 3 concurrent users trying to book the exact same room
      const requests = [1, 2, 3].map(i => {
        return request(app.getHttpServer())
          .post('/api/v1/boarding-bookings')
          .set('Authorization', `Bearer ${staffToken}`)
          .set('x-idempotency-key', `e2e-book-room-${Date.now()}-${i}`)
          .send({
            petId: testPetId,
            roomId: testRoomId,
            checkIn: checkIn.toISOString(),
            checkOut: checkOut.toISOString(),
            specialRequests: `Yêu cầu từ request ${i}`,
          });
      });

      const responses = await Promise.all(requests);

      const created = responses.filter(r => r.status === 201);
      const conflicts = responses.filter(r => r.status === 409);

      // Debug if it fails
      if (created.length !== 1) {
        console.error('Expected 1 created, got:', created.length);
        console.error('Expected 2 conflicts, got:', conflicts.length);
      }

      // Assert exactly 1 request returns 201 Created, 2 requests return 409 Conflict
      expect(created.length).toBe(1);
      expect(conflicts.length).toBe(2);

      expect(created[0].body.success).toBe(true);
      expect(created[0].body.data.bookingId).toBeDefined();
      expect(created[0].body.data.lockId).toBeDefined();

      bookingId = created[0].body.data.bookingId;
    });

    it('Xác minh: Booking ở trạng thái DRAFT sau khi giữ phòng (GET /api/v1/boarding-bookings/:id)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/boarding-bookings/${bookingId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(res.body.data.status).toBe('DRAFT');
    });

    it('Bước 4: Thanh toán cọc thành công và phòng chuyển sang RESERVED (POST /api/v1/boarding-bookings/:id/pay-deposit)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/boarding-bookings/${bookingId}/pay-deposit`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('CONFIRMED');
    });

    it('Bước 5: Cronjob dọn dẹp khóa phòng quá hạn (Pessimistic Locks)', async () => {
      const checkIn = new Date();
      checkIn.setDate(checkIn.getDate() + 5);
      const checkOut = new Date();
      checkOut.setDate(checkOut.getDate() + 7);

      const staleIdempotencyKey = `e2e-stale-lock-${Date.now()}`;

      const holdRes = await request(app.getHttpServer())
        .post('/api/v1/boarding-bookings')
        .set('Authorization', `Bearer ${staffToken}`)
        .set('x-idempotency-key', staleIdempotencyKey)
        .send({
          petId: testPetId,
          roomId: testRoomId,
          checkIn: checkIn.toISOString(),
          checkOut: checkOut.toISOString(),
        })
        .expect(201);

      const staleBookingId = holdRes.body.data.bookingId;

      // Hết hạn khóa (lockExpireAt < now)
      await bookingModel.updateOne(
        { _id: staleBookingId },
        { $set: { lockExpireAt: new Date(Date.now() - 1000) } },
      );

      // Gọi Cron service xử lý dọn dẹp
      const cronService = app.get<BoardingCronService>(BoardingCronService);
      await cronService.handleStaleLocks();

      // Kiểm tra xem đơn đặt đã bị hủy và isLocked đã chuyển về false chưa
      const checkRes = await request(app.getHttpServer())
        .get(`/api/v1/boarding-bookings/${staleBookingId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(checkRes.body.data.status).toBe('CANCELLED');
      expect(checkRes.body.data.isLocked).toBe(false);
    });
  });

  describe('Luồng 2: Quy trình Chăm sóc Hàng ngày và Cảnh báo (UC013)', () => {
    it('Bước 1: Check-in, chuyển trạng thái Booking -> CHECKED_IN, Room -> OCCUPIED (PATCH /api/v1/boarding-bookings/:id/status)', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/boarding-bookings/${bookingId}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          status: 'OCCUPIED',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('CHECKED_IN');
    });

    it('Bước 2 & 3: Tạo Daily Log và Cảnh báo Sức khỏe tự động qua Engine (POST /api/v1/boarding-bookings/:id/daily-logs)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/boarding-bookings/${bookingId}/daily-logs`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          temperatureCelsius: 40.0,
          dietStatus: 'HALF',
          activityLevel: 'LETHARGIC',
          photos: ['https://example.com/photo1.jpg', 'https://example.com/photo2.jpg'],
          behavior: 'Lười vận động',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.log.isFeverDetected).toBe(true); // Middleware pre-save / service logic
      expect(res.body.data.log.alertSent).toBe(true); // Alert Engine trigger
      expect(res.body.data.log.alertType).toBe('FEVER');

      // Xác thực Notification hệ thống đã được lưu trữ trong Database
      const dbNotifications = await notificationModel
        .find({
          referenceId: new Types.ObjectId(bookingId),
          type: 'SYSTEM_ALERT',
        })
        .exec();
      expect(dbNotifications.length).toBeGreaterThan(0);

      // Có ít nhất 1 thông báo cho chủ nuôi gửi đẩy (PUSH)
      const hasOwnerNotification = dbNotifications.some(
        n => n.body.includes('Thú cưng của bạn') && n.channel === 'PUSH',
      );
      expect(hasOwnerNotification).toBe(true);
    });

    it('Bước 4: Check-out, trả phòng về trạng thái DIRTY (PATCH /api/v1/boarding-bookings/:id/status)', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/boarding-bookings/${bookingId}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          status: 'COMPLETED',
          earlyCheckOutReason: 'Khách muốn đón sớm',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('CHECKED_OUT');
    });

    it('Bước 5: Dọn dẹp phòng, cập nhật trạng thái phòng bẩn DIRTY về AVAILABLE (PATCH /api/v1/rooms/:id/status)', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/rooms/${testRoomId}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          status: 'AVAILABLE',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('AVAILABLE');
    });
  });
});
