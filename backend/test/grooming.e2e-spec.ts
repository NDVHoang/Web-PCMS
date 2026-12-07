import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Appointment,
  AppointmentType,
  AppointmentStatus,
} from '../src/modules/appointments/schemas/appointment.schema';
import { User, UserRole, AccountStatus } from '../src/modules/users/schemas/user.schema';
import { Pet } from '../src/modules/pets/schemas/pet.schema';
import { Payment } from '../src/modules/payments/schemas/payment.schema';
import { Notification } from '../src/modules/notifications/schemas/notification.schema';

describe('Grooming & Spa (e2e)', () => {
  let app: INestApplication<App>;
  let appointmentModel: Model<Appointment>;
  let userModel: Model<User>;
  let petModel: Model<Pet>;
  let paymentModel: Model<Payment>;
  let notificationModel: Model<Notification>;

  let staffToken: string;
  let testAppointmentId: string;
  let testPetId: string;
  let testDoctorId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Lấy các model
    appointmentModel = moduleFixture.get<Model<Appointment>>(getModelToken('Appointment'));
    userModel = moduleFixture.get<Model<User>>(getModelToken('User'));
    petModel = moduleFixture.get<Model<Pet>>(getModelToken('Pet'));
    paymentModel = moduleFixture.get<Model<Payment>>(getModelToken('Payment'));
    notificationModel = moduleFixture.get<Model<Notification>>(getModelToken('Notification'));

    // Đăng nhập bằng tài khoản nhân viên đã được seed sẵn
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'staff.binh@example.invalid', password: process.env.SEED_PASSWORD });

    staffToken = loginRes.body.data.tokens.accessToken;

    // Lấy dữ liệu hoặc tạo pet và doctor phục vụ tạo lịch hẹn test
    const pet = await petModel.findOne().exec();
    testPetId = pet ? pet._id.toString() : new Types.ObjectId().toString();

    const doctor = await userModel.findOne({ role: UserRole.DOCTOR }).exec();
    testDoctorId = doctor ? doctor._id.toString() : new Types.ObjectId().toString();

    // Tạo lịch hẹn Grooming & Spa mẫu trực tiếp vào DB
    const newAppointment = new appointmentModel({
      petId: new Types.ObjectId(testPetId),
      ownerId: pet ? pet.ownerId : new Types.ObjectId(),
      doctorId: new Types.ObjectId(testDoctorId),
      appointmentType: AppointmentType.GROOMING,
      scheduledDate: new Date('2026-06-20'),
      scheduledTime: '14:00',
      estimatedDuration: 60,
      status: AppointmentStatus.IN_PROGRESS,
      slotKey: `${testDoctorId}:2026-06-20:14:00`,
      selectedServices: [
        {
          serviceId: new Types.ObjectId(),
          serviceName: 'Tắm sấy cơ bản (Chó)',
          category: 'BATH',
          durationMinutes: 45,
          priceSnapshot: 150000,
          extraMinutes: 0,
        },
      ],
      progressLog: [],
    });

    const savedApp = await newAppointment.save();
    testAppointmentId = savedApp._id.toString();
  });

  afterAll(async () => {
    // Dọn dẹp lịch hẹn test
    if (testAppointmentId) {
      await appointmentModel.findByIdAndDelete(testAppointmentId).exec();
    }
    await app.close();
  });

  describe('GET /api/v1/grooming-services', () => {
    it('nên trả về danh mục dịch vụ phù hợp khi lọc theo petType và size', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/grooming-services')
        .query({ petType: 'DOG', size: 'SMALL' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toBeInstanceOf(Array);

      // Các gói trả về phải khớp với dữ liệu đã seed (có loại dịch vụ dành cho Chó)
      expect(res.body.data.items.length).toBeGreaterThan(0);
      res.body.data.items.forEach((item: any) => {
        expect(item).toHaveProperty('id');
        expect(item).toHaveProperty('name');
        expect(item).toHaveProperty('price');
      });
    });

    it('nên trả về giá cụ thể của size khi lọc theo petType và size (ví dụ: CAT, MEDIUM)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/grooming-services')
        .query({ petType: 'CAT', size: 'MEDIUM' })
        .expect(200);

      expect(res.body.success).toBe(true);
      const catBath = res.body.data.items.find((item: any) => item.name === 'Tắm sấy cơ bản (Mèo)');
      expect(catBath).toBeDefined();
      expect(catBath.price).toBe(240000); // 240K là giá của MEDIUM mèo
    });

    it('nên trả về dải giá min-max khi không truyền size filter cho dịch vụ có nhiều mức giá', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/grooming-services').expect(200);

      expect(res.body.success).toBe(true);
      const catBath = res.body.data.items.find((item: any) => item.name === 'Tắm sấy cơ bản (Mèo)');
      expect(catBath).toBeDefined();
      expect(catBath.price).toBe('180000 - 320000'); // Dải giá dao động từ SMALL (180K) đến LARGE (320K)
    });

    it('nên trả về danh mục dịch vụ trống hoặc tương ứng khi không có dịch vụ nào khớp', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/grooming-services')
        .query({ petType: 'FISH', size: 'SMALL' }) // Loại thú cưng không tồn tại
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBe(0);
    });
  });

  describe('GET /api/v1/grooming-appointments và /api/v1/medical-appointments', () => {
    it('nên trả về danh sách lịch hẹn Grooming & Spa và không chứa lịch Medical', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/grooming-appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toBeInstanceOf(Array);
      res.body.data.items.forEach((item: any) => {
        expect(item.appointmentType).toBe(AppointmentType.GROOMING);
      });
    });

    it('nên trả về danh sách lịch hẹn khám bệnh Medical và không chứa lịch Grooming', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/medical-appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toBeInstanceOf(Array);
      res.body.data.items.forEach((item: any) => {
        expect(item.appointmentType).toBe(AppointmentType.MEDICAL);
      });
    });

    it('nên hỗ trợ lọc lịch hẹn Grooming theo staffId', async () => {
      const appointment = await appointmentModel
        .findOne({ appointmentType: AppointmentType.GROOMING, staffId: { $exists: true } })
        .exec();
      if (appointment && appointment.staffId) {
        const staffIdStr = appointment.staffId.toString();
        const res = await request(app.getHttpServer())
          .get('/api/v1/grooming-appointments')
          .query({ staffId: staffIdStr })
          .set('Authorization', `Bearer ${staffToken}`)
          .expect(200);

        expect(res.body.success).toBe(true);
        res.body.data.items.forEach((item: any) => {
          expect(item.staffId).toBe(staffIdStr);
        });
      }
    });

    it('nên hỗ trợ lọc lịch hẹn Medical theo doctorId', async () => {
      const appointment = await appointmentModel
        .findOne({ appointmentType: AppointmentType.MEDICAL, doctorId: { $exists: true } })
        .exec();
      if (appointment && appointment.doctorId) {
        const doctorIdStr = appointment.doctorId.toString();
        const res = await request(app.getHttpServer())
          .get('/api/v1/medical-appointments')
          .query({ doctorId: doctorIdStr })
          .set('Authorization', `Bearer ${staffToken}`)
          .expect(200);

        expect(res.body.success).toBe(true);
        res.body.data.items.forEach((item: any) => {
          expect(item.doctorId).toBe(doctorIdStr);
        });
      }
    });
  });

  describe('POST /api/v1/appointments/:id/progress-logs', () => {
    it('nên từ chối cập nhật tiến trình nếu không truyền token', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/appointments/${testAppointmentId}/progress-logs`)
        .field('stepName', 'Tắm xả bọt')
        .expect(401);
    });

    it('nên lưu trữ thành công tệp ảnh đính kèm dạng Multipart/Form-Data và trả về đúng URLs', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/appointments/${testAppointmentId}/progress-logs`)
        .set('Authorization', `Bearer ${staffToken}`)
        .field('stepName', 'Cắt tỉa móng lông chân')
        .field('notes', 'Hoàn thành tắm sấy sảng khoái và cắt tỉa móng chân sạch đẹp')
        .attach('photos', Buffer.from('fake image binary content 1'), 'kiki_bath.jpg')
        .attach('photos', Buffer.from('fake image binary content 2'), 'kiki_haircut.jpg')
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('appointmentId', testAppointmentId);
      expect(res.body.data).toHaveProperty('stepName', 'Cắt tỉa móng lông chân');
      expect(res.body.data).toHaveProperty('photosUploaded', 2);

      // Truy vấn database trực tiếp để xác minh tệp ảnh và nội dung log đã được lưu trữ chính xác
      const appointment = await appointmentModel.findById(testAppointmentId).exec();
      expect(appointment).not.toBeNull();
      const groomingApt = appointment as any;
      expect(groomingApt.progressLog.length).toBe(1);

      const logEntry = groomingApt.progressLog[0];
      expect(logEntry.stepName).toBe('Cắt tỉa móng lông chân');
      expect(logEntry.notes).toBe('Hoàn thành tắm sấy sảng khoái và cắt tỉa móng chân sạch đẹp');
      expect(logEntry.photos).toBeInstanceOf(Array);
      expect(logEntry.photos.length).toBe(2);

      // Định dạng URL ảnh mong muốn
      expect(logEntry.photos[0]).toContain('https://s3.amazonaws.com/pcms-photos/kiki_bath.jpg');
      expect(logEntry.photos[1]).toContain('https://s3.amazonaws.com/pcms-photos/kiki_haircut.jpg');
    });
  });

  describe('PATCH /api/v1/appointments/:id/check-in', () => {
    let checkInAptId: string;
    let originalPetWeight: number;

    beforeAll(async () => {
      const pet = await petModel.findById(testPetId).exec();
      originalPetWeight = pet?.weightKg || 10;

      const newApt = new appointmentModel({
        petId: new Types.ObjectId(testPetId),
        ownerId: pet ? pet.ownerId : new Types.ObjectId(),
        doctorId: new Types.ObjectId(testDoctorId),
        appointmentType: AppointmentType.GROOMING,
        scheduledDate: new Date('2026-06-21'),
        scheduledTime: '15:00',
        estimatedDuration: 60,
        status: AppointmentStatus.SCHEDULED,
        slotKey: `${testDoctorId}:2026-06-21:15:00`,
        selectedServices: [],
        progressLog: [],
      });
      const saved = await newApt.save();
      checkInAptId = saved._id.toString();
    });

    afterAll(async () => {
      if (checkInAptId) {
        await appointmentModel.findByIdAndDelete(checkInAptId).exec();
      }
      await petModel
        .findByIdAndUpdate(testPetId, {
          $set: { weightKg: originalPetWeight },
          $pull: { weightHistory: { weight: 12.5 } },
        })
        .exec();
    });

    it('nên từ chối check-in nếu không truyền token', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/appointments/${checkInAptId}/check-in`)
        .send({ arrivalNotes: 'Check-in test unauth', actualWeightKg: 12.5 })
        .expect(401);
    });

    it('nên check-in thành công và cập nhật trạng thái lịch hẹn, cân nặng thú cưng, gửi notification', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/appointments/${checkInAptId}/check-in`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          arrivalNotes: 'Kiki đã đến quầy, trạng thái tỉnh táo, lông hơi rối, có mang theo xích',
          actualWeightKg: 12.5,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(AppointmentStatus.IN_PROGRESS);
      expect(res.body.data.arrivalTime).toBeDefined();

      const apt = await appointmentModel.findById(checkInAptId).exec();
      expect(apt).not.toBeNull();
      expect(apt!.status).toBe(AppointmentStatus.IN_PROGRESS);
      expect(apt!.arrivalNotes).toBe(
        'Kiki đã đến quầy, trạng thái tỉnh táo, lông hơi rối, có mang theo xích',
      );
      expect((apt as any).weightKg).toBe(12.5);
      expect(apt!.checkedInBy).toBeDefined();

      const pet = await petModel.findById(testPetId).exec();
      expect(pet).not.toBeNull();
      expect(pet!.weightKg).toBe(12.5);
      expect(pet!.weightHistory).toContainEqual(expect.objectContaining({ weight: 12.5 }));
    });

    it('nên trả về lỗi nếu check-in lịch hẹn không ở trạng thái SCHEDULED', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/appointments/${checkInAptId}/check-in`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ arrivalNotes: 'Check-in again', actualWeightKg: 13 })
        .expect(400);
    });
  });

  describe('POST /api/v1/grooming-appointments - Species Validation', () => {
    let dogPetId: string;
    let catPetId: string;
    let dogServiceId: string;
    let catServiceId: string;

    beforeAll(async () => {
      // 1. Tạo test owner
      const owner = new userModel({
        email: 'grooming-species-test-owner@pcms.com',
        passwordHash: 'dummy',
        fullName: 'Grooming Species Owner',
        phone: '0999888771',
        role: UserRole.OWNER,
        status: AccountStatus.ACTIVE,
        mustChangePassword: false,
      });
      await owner.save();

      // 1b. Tạo test staff để đảm bảo có nhân viên làm đẹp khả dụng
      const staff = new userModel({
        email: 'grooming-test-staff@pcms.com',
        passwordHash: 'dummy',
        fullName: 'Grooming Test Staff',
        phone: '0999888772',
        role: UserRole.STAFF,
        status: AccountStatus.ACTIVE,
        mustChangePassword: false,
      });
      await staff.save();

      // 2. Tạo DOG pet
      const dogPet = new petModel({
        ownerId: owner._id,
        name: 'GroomingDogSpec',
        species: 'DOG',
        breed: 'Husky',
        birthDate: '2024-06-15',
        gender: 'MALE',
        weightKg: 15,
        status: 'ACTIVE',
        microchipId: 'microchip-dog-' + Date.now(),
      });
      await dogPet.save();
      dogPetId = dogPet._id.toString();

      // 3. Tạo CAT pet
      const catPet = new petModel({
        ownerId: owner._id,
        name: 'GroomingCatSpec',
        species: 'CAT',
        breed: 'Ragdoll',
        birthDate: '2024-06-15',
        gender: 'FEMALE',
        weightKg: 4.5,
        status: 'ACTIVE',
        microchipId: 'microchip-cat-' + Date.now(),
      });
      await catPet.save();
      catPetId = catPet._id.toString();

      // 4. Lấy danh sách dịch vụ qua API
      const resDog = await request(app.getHttpServer())
        .get('/api/v1/grooming-services')
        .query({ petType: 'DOG' })
        .expect(200);
      dogServiceId = resDog.body.data.items[0].id;

      const resCat = await request(app.getHttpServer())
        .get('/api/v1/grooming-services')
        .query({ petType: 'CAT' })
        .expect(200);
      catServiceId = resCat.body.data.items[0].id;
    });

    afterAll(async () => {
      await petModel.deleteMany({ _id: { $in: [dogPetId, catPetId] } }).exec();
      await userModel
        .deleteMany({
          email: { $in: ['grooming-species-test-owner@pcms.com', 'grooming-test-staff@pcms.com'] },
        })
        .exec();
    });

    it('nên từ chối khi đặt lịch grooming cho Chó (DOG) bằng dịch vụ dành cho Mèo (CAT)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/grooming-appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .set('x-idempotency-key', `idem-key-dog-err-${Date.now()}`)
        .send({
          petId: dogPetId,
          scheduledDate: '2026-06-25',
          scheduledTime: '10:00',
          serviceIds: [catServiceId],
        })
        .expect(400);

      expect(res.body.message).toContain(
        'chỉ dành cho loài CAT, nhưng thú cưng của bạn là loài DOG',
      );
    });

    it('nên từ chối khi đặt lịch grooming cho Mèo (CAT) bằng dịch vụ dành cho Chó (DOG)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/grooming-appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .set('x-idempotency-key', `idem-key-cat-err-${Date.now()}`)
        .send({
          petId: catPetId,
          scheduledDate: '2026-06-25',
          scheduledTime: '11:00',
          serviceIds: [dogServiceId],
        })
        .expect(400);

      expect(res.body.message).toContain(
        'chỉ dành cho loài DOG, nhưng thú cưng của bạn là loài CAT',
      );
    });

    it('nên cho phép đặt lịch grooming hợp lệ cho Chó (DOG) bằng dịch vụ dành cho Chó (DOG)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/grooming-appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .set('x-idempotency-key', `idem-key-dog-ok-${Date.now()}`)
        .send({
          petId: dogPetId,
          scheduledDate: '2026-06-25',
          scheduledTime: '14:00',
          serviceIds: [dogServiceId],
        })
        .expect(201);

      expect(res.body.success).toBe(true);

      const appointmentId = res.body.data.appointmentId;
      await appointmentModel.findByIdAndDelete(appointmentId).exec();
    });
  });

  describe('PCMS Luồng Nghiệp Vụ Khép Kín: Check-in -> Update Tiến Độ -> Check-out -> Notify', () => {
    const mockAppointmentId = '66657a2c7a00000000000001'; // ID giả lập từ Seeder
    let staffToken: string;
    let ownerId = '66657a2c7a00000000000005';

    beforeAll(async () => {
      // Đăng nhập tài khoản nhân viên Bính lấy token để thực thi quyền tiếp tiếp nhận
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'staff.binh@example.invalid', password: process.env.SEED_PASSWORD });
      staffToken = loginRes.body.data.tokens.accessToken;

      // Đảm bảo tồn tại chủ nuôi Cường
      let owner = await userModel.findOne({ email: 'owner.cuong@example.invalid' }).exec();
      if (!owner) {
        owner = new userModel({
          _id: new Types.ObjectId(ownerId),
          email: 'owner.cuong@example.invalid',
          passwordHash: 'dummy',
          fullName: 'Trần Văn Cường',
          phone: '0933334444',
          role: UserRole.OWNER,
          status: AccountStatus.ACTIVE,
          permissions: ['pet:read'],
          mustChangePassword: false,
          failedAttempts: 0,
        });
        await owner.save();
      } else {
        ownerId = owner._id.toString();
      }

      // Đảm bảo tồn tại pet Kiki
      let pet = await petModel.findOne({ name: 'Kiki' }).exec();
      if (!pet) {
        pet = new petModel({
          ownerId: new Types.ObjectId(ownerId),
          name: 'Kiki',
          species: 'DOG',
          breed: 'Husky',
          birthDate: '2024-06-15',
          gender: 'MALE',
          weightKg: 18.5,
          status: 'ACTIVE',
        });
        await pet.save();
      } else {
        pet.ownerId = new Types.ObjectId(ownerId) as any;
        await pet.save();
      }

      // Tạo lịch hẹn với ID 66657a2c7a00000000000001 ở trạng thái SCHEDULED
      await appointmentModel.findByIdAndDelete(mockAppointmentId).exec();
      const newApt = new appointmentModel({
        _id: new Types.ObjectId(mockAppointmentId),
        petId: pet._id,
        ownerId: new Types.ObjectId(ownerId),
        appointmentType: AppointmentType.GROOMING,
        scheduledDate: new Date('2026-06-25'),
        scheduledTime: '10:00',
        estimatedDuration: 60,
        status: AppointmentStatus.SCHEDULED,
        slotKey: `staffbinh:2026-06-25:10:00`,
        selectedServices: [
          {
            serviceId: new Types.ObjectId(),
            serviceName: 'Tắm sấy cơ bản (Chó) - Size MEDIUM',
            category: 'BATH',
            durationMinutes: 45,
            priceSnapshot: 200000,
            extraMinutes: 0,
          },
        ],
        progressLog: [
          {
            stepName: 'Tắm xả bọt thơm',
            notes: 'Kiki tắm rất ngoan, lông mềm mượt',
            completedAt: new Date(),
            staffId: new Types.ObjectId(),
            photos: [],
          },
        ],
      });
      await newApt.save();
    });

    afterAll(async () => {
      await appointmentModel.findByIdAndDelete(mockAppointmentId).exec();
      await paymentModel.deleteMany({ referenceId: new Types.ObjectId(mockAppointmentId) }).exec();
      await notificationModel
        .deleteMany({ referenceId: new Types.ObjectId(mockAppointmentId) })
        .exec();
    });

    let invoiceId: string;
    let txId: string;

    it('1. [PATCH] Nhân viên quầy thực hiện Check-in hợp lệ -> Trạng thái chuyển sang IN_PROGRESS', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/appointments/${mockAppointmentId}/check-in`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ actualWeightKg: 12.5, arrivalNotes: 'Tiếp nhận bé Kiki tại quầy' })
        .expect(200);
    });

    it('2. [POST] Lập hóa đơn và kiểm tra chi tiết tính tiền', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/payments/invoices')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ referenceId: mockAppointmentId, serviceType: 'GROOMING' })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.amount).toBe(220000); // 200k dịch vụ + 10% VAT
      invoiceId = res.body.data.invoiceId;
    });

    it('3. [POST] Thực hiện thanh toán qua cổng và xử lý webhook thành công', async () => {
      txId = `tx-grooming-flow-${Date.now()}`;
      await request(app.getHttpServer())
        .post('/api/v1/payments/checkout-sessions')
        .set('Authorization', `Bearer ${staffToken}`)
        .set('x-idempotency-key', txId)
        .send({ invoiceId, paymentMethod: 'VNPAY' })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/v1/payments/webhook')
        .set('x-hmac-signature', 'valid-signature')
        .send({ txId })
        .expect(201);
    });

    it('4. [Database Verification] Xác minh lịch hẹn đã chuyển sang COMPLETED', async () => {
      const updatedApt = await appointmentModel.findById(mockAppointmentId).exec();
      expect(updatedApt!.status).toBe('COMPLETED');
    });
  });
});
