import { createHmac } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';

import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

describe('M6 - Support, Finance & System Utilities (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let ownerToken: string;
  let testMedicationId: string;
  let testBatchId: string;
  let reviewId: string;
  let notificationId: string;

  let testAppointmentId: string;
  let testBoardingBookingId: string;
  let testMedicalAppointmentId: string;
  let groomingInvoiceId: string;
  let groomingTxId: string;
  let groomingAmount: number;
  let boardingPaymentId: string;
  let userModel: Model<any>;

  const ipnToken = 'fixture-ipn-token';
  const signingKey = 'fixture-only-signing-key';
  const terminalCode = 'FIXTURE';

  beforeAll(async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env, VNP_TMNCODE: terminalCode, VNP_HASHSECRET: signingKey, VNP_IPN_TOKEN: ipnToken,
    });
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    userModel = moduleFixture.get<Model<any>>(getModelToken('User'));
    await userModel.updateOne({ email: 'staff.binh@example.invalid' }, { $set: { role: 'ADMIN' } });

    // Clean up reviews, notifications, payments, bookings, appointments, medications, records, prescriptions
    const reviewModel = moduleFixture.get<Model<any>>(getModelToken('Review'));
    await reviewModel.deleteMany({});

    const notificationModel = moduleFixture.get<Model<any>>(getModelToken('Notification'));
    await notificationModel.deleteMany({});

    const paymentModel = moduleFixture.get<Model<any>>(getModelToken('Payment'));
    await paymentModel.deleteMany({});

    const appointmentModel = moduleFixture.get<Model<any>>(getModelToken('Appointment'));
    await appointmentModel.deleteMany({});

    const boardingBookingModel = moduleFixture.get<Model<any>>(getModelToken('BoardingBooking'));
    await boardingBookingModel.deleteMany({});

    const medicationModel = moduleFixture.get<Model<any>>(getModelToken('Medication'));
    await medicationModel.deleteMany({});

    const inventoryBatchModel = moduleFixture.get<Model<any>>(getModelToken('InventoryBatch'));
    await inventoryBatchModel.deleteMany({});

    const medicalRecordModel = moduleFixture.get<Model<any>>(getModelToken('MedicalRecord'));
    await medicalRecordModel.deleteMany({});

    const prescriptionModel = moduleFixture.get<Model<any>>(getModelToken('Prescription'));
    await prescriptionModel.deleteMany({});

    // Login as Admin (Using staff since staff has permissions for inventory)
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'staff.binh@example.invalid', password: process.env.SEED_PASSWORD });
    adminToken = adminLogin.body.data.tokens.accessToken;

    // Login as Owner
    const ownerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'owner.cuong@example.invalid', password: process.env.SEED_PASSWORD });

    ownerToken = ownerLogin.body.data.tokens.accessToken;

    // Seed Owner user ID
    const ownerUser = await userModel.findOne({ email: 'owner.cuong@example.invalid' }).exec();
    const ownerId = ownerUser?._id;

    // Seed test Medication & Inventory Batch for Medical Prescription calculations
    const testMed = await medicationModel.create({
      name: 'Amoxicillin Test E2E',
      requiresPrescription: true,
    });
    testMedicationId = testMed._id.toString();

    await inventoryBatchModel.create({
      medicationId: testMed._id,
      medicationName: 'Amoxicillin Test E2E',
      batchNo: 'BATCH-MED-TEST-1',
      quantity: 100,
      minQuantity: 10,
      expireDate: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      unitCost: 10000,
      status: 'IN_STOCK',
    });

    const staffId = new Types.ObjectId();
    const testApt = await appointmentModel.create({
      petId: new Types.ObjectId(),
      ownerId: ownerId || new Types.ObjectId(),
      staffId,
      appointmentType: 'GROOMING',
      scheduledDate: new Date(),
      scheduledTime: '10:00',
      estimatedDuration: 60,
      status: 'IN_PROGRESS',
      slotKey: `${staffId.toString()}:${new Date().toISOString().split('T')[0]}:10:00`,
      selectedServices: [
        {
          serviceId: new Types.ObjectId(),
          serviceName: 'Tắm sấy',
          category: 'GROOMING',
          durationMinutes: 60,
          priceSnapshot: 150000,
        },
      ],
    });
    testAppointmentId = testApt._id.toString();

    // Seed test Boarding Booking in CHECKED_IN status (start date is 2 days in the future for refund check)
    const testBooking = await boardingBookingModel.create({
      petId: new Types.ObjectId(),
      ownerId: ownerId || new Types.ObjectId(),
      roomId: new Types.ObjectId(),
      roomNumber: '101',
      roomTier: 'STANDARD',
      checkIn: new Date(Date.now() + 2 * 24 * 3600 * 1000), // 48h in future (100% refund)
      checkOut: new Date(Date.now() + 4 * 24 * 3600 * 1000),
      depositAmount: 50000,
      status: 'CHECKED_IN',
      priceBreakdown: {
        baseAmount: 300000,
        taxAmount: 30000,
        discountAmount: 0,
        totalAmount: 330000,
      },
    });
    testBoardingBookingId = testBooking._id.toString();

    // Seed test Medical Appointment in IN_PROGRESS status
    const testMedApt = await appointmentModel.create({
      petId: new Types.ObjectId(),
      ownerId: ownerId || new Types.ObjectId(),
      doctorId: new Types.ObjectId(),
      appointmentType: 'MEDICAL',
      scheduledDate: new Date(),
      scheduledTime: '11:00',
      estimatedDuration: 30,
      status: 'IN_PROGRESS',
      slotKey: `doc-${Date.now()}:${new Date().toISOString().split('T')[0]}:11:00`,
    });
    testMedicalAppointmentId = testMedApt._id.toString();

    // Seed test Medical Record linked to testMedicalAppointmentId
    const testMedRecord = await medicalRecordModel.create({
      petId: new Types.ObjectId().toString(),
      petName: 'Rex',
      doctorId: new Types.ObjectId().toString(),
      doctorName: 'Bác sĩ A',
      visitDate: new Date(),
      weightKg: 5,
      temperatureCelsius: 38.5,
      status: 'DRAFT',
      appointmentId: testMedicalAppointmentId,
      labOrders: [
        {
          testCode: 'BLOOD-01',
          testName: 'Xét nghiệm công thức máu',
          urgency: 'ROUTINE',
          unitPrice: 150000,
          totalPrice: 150000,
        },
      ],
    });

    // Seed test Prescription linked to testMedicalAppointmentId
    await prescriptionModel.create({
      petId: new Types.ObjectId().toString(),
      petName: 'Rex',
      doctorId: new Types.ObjectId().toString(),
      doctorName: 'Bác sĩ A',
      medicalRecordId: testMedRecord._id.toString(),
      appointmentId: testMedicalAppointmentId,
      status: 'DRAFT',
      medications: [
        {
          medicationId: testMed._id,
          medicationName: 'Amoxicillin Test E2E',
          dosageAmount: 2,
          dosageUnit: 'viên',
          frequency: 'BID', // 2 times/day
          durationDays: 5, // 2 * 2 * 5 = 20 units
          cdssStatus: 'SAFE',
          quantity: 20,
          unitPrice: 15000,
          totalPrice: 300000,
        },
      ],
    });
  });

  describe('UC014: Payment & Invoicing', () => {
    it('should create an invoice for grooming appointment', async () => {
      const payload = {
        referenceId: testAppointmentId,
        serviceType: 'GROOMING',
      };

      const res = await request(app.getHttpServer())
        .post('/api/v1/payments/invoices')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.amount).toBe(165000); // 150000 + 10% VAT
      expect(res.body.data.status).toBe('PENDING');
      groomingInvoiceId = res.body.data.invoiceId;
    });

    it('should reject invoice creation if serviceType is MEDICAL but referenceId is a GROOMING appointment', async () => {
      const payload = {
        referenceId: testAppointmentId,
        serviceType: 'MEDICAL',
      };

      const res = await request(app.getHttpServer())
        .post('/api/v1/payments/invoices')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(400);

      expect(res.body.message).toContain('Lịch hẹn này không phải là lịch hẹn khám bệnh');
    });

    it('should reject invoice creation if serviceType is GROOMING but referenceId is a MEDICAL appointment', async () => {
      const payload = {
        referenceId: testMedicalAppointmentId,
        serviceType: 'GROOMING',
      };

      const res = await request(app.getHttpServer())
        .post('/api/v1/payments/invoices')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(400);

      expect(res.body.message).toContain('Lịch hẹn này không phải là lịch hẹn làm đẹp');
    });

    it('should create a checkout session (Idempotent)', async () => {
      const idempotencyKey = `idemp-key-${Date.now()}`;
      const payload = {
        invoiceId: groomingInvoiceId,
        paymentMethod: 'VNPAY',
      };

      // Call 1
      const res1 = await request(app.getHttpServer())
        .post('/api/v1/payments/checkout-sessions')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-idempotency-key', idempotencyKey)
        .send(payload)
        .expect(201);

      expect(res1.body.success).toBe(true);
      expect(res1.body.data.checkoutUrl).toBeDefined();
      groomingAmount = Number(new URL(res1.body.data.checkoutUrl).searchParams.get('vnp_Amount')) / 100;
      groomingTxId = new URL(res1.body.data.checkoutUrl).searchParams.get('vnp_TxnRef')!;

      // Call 2 with same idempotency key
      const res2 = await request(app.getHttpServer())
        .post('/api/v1/payments/checkout-sessions')
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-idempotency-key', idempotencyKey)
        .send(payload)
        .expect(201);

      expect(res2.body.data.checkoutUrl).toEqual(res1.body.data.checkoutUrl);
    });

    it('settles a signed IPN exactly once when simultaneous callbacks arrive', async () => {
      const fields: Record<string, string> = {
        vnp_TmnCode: terminalCode, vnp_TxnRef: groomingTxId, vnp_Amount: String(groomingAmount * 100),
        vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_TransactionNo: '12345678',
      };
      const canonical = new URLSearchParams(Object.entries(fields).sort()).toString();
      fields.vnp_SecureHash = createHmac('sha512', signingKey).update(canonical).digest('hex');
      const send = () => request(app.getHttpServer())
        .get('/api/v1/payments/vnpay/ipn/' + ipnToken).query(fields).expect(200);
      const results = await Promise.all([send(), send()]);
      expect(results.map((result) => result.body.RspCode).sort()).toEqual(['00', '02']);

      // Verify appointment status updated to COMPLETED
      const appointmentModel = app.get(getModelToken('Appointment'));
      const updatedApt = await appointmentModel.findById(testAppointmentId).exec();
      expect(updatedApt.status).toBe('COMPLETED');
    });

    it('should handle refund for boarding booking with 100% refund percentage', async () => {
      // 1. Create invoice for boarding
      const invoiceRes = await request(app.getHttpServer())
        .post('/api/v1/payments/invoices')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          referenceId: testBoardingBookingId,
          serviceType: 'BOARDING',
        })
        .expect(201);

      boardingPaymentId = invoiceRes.body.data._id;

      await request(app.getHttpServer())
        .patch('/api/v1/payments/' + boardingPaymentId + '/pay')
        .set('Authorization', 'Bearer ' + adminToken)
        .send({ paymentMethod: 'CASH' })
        .expect(200);

      // 3. Request refund
      const refundRes = await request(app.getHttpServer())
        .post('/api/v1/payments/refund')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          paymentId: boardingPaymentId,
          refundReason: 'Khách hàng thay đổi lịch trình',
        })
        .expect(201);

      expect(refundRes.body.success).toBe(true);
      expect(refundRes.body.data.refundPercentage).toBe(100);
      expect(refundRes.body.data.refundAmount).toBe(280000); // 300000 (base) + 30000 (tax) - 50000 (deposit) = 280000

      // 4. Verify booking cancelled
      const boardingBookingModel = app.get(getModelToken('BoardingBooking'));
      const updatedBooking = await boardingBookingModel.findById(testBoardingBookingId).exec();
      expect(updatedBooking.status).toBe('CANCELLED');
    });

    it('should create an invoice for medical appointment and complete it', async () => {
      // 1. Create invoice for medical
      const invoiceRes = await request(app.getHttpServer())
        .post('/api/v1/payments/invoices')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          referenceId: testMedicalAppointmentId,
          serviceType: 'MEDICAL',
          examinationFee: 100000,
        })
        .expect(201);

      expect(invoiceRes.body.success).toBe(true);
      // Expected amount = (100k exam + 150k lab + 300k med) * 1.1 = 605,000
      expect(invoiceRes.body.data.amount).toBe(605000);
      await request(app.getHttpServer())
        .patch('/api/v1/payments/' + invoiceRes.body.data._id + '/pay')
        .set('Authorization', 'Bearer ' + adminToken)
        .send({ paymentMethod: 'CASH' })
        .expect(200);

      // 3. Verify appointment status updated to COMPLETED
      const appointmentModel = app.get(getModelToken('Appointment'));
      const updatedApt = await appointmentModel.findById(testMedicalAppointmentId).exec();
      expect(updatedApt.status).toBe('COMPLETED');
    });
  });

  describe('UC015: Inventory Management', () => {
    it('should prepare a medication for receiving inventory', async () => {
      const uniqueName = `Test Medication ${Date.now()}`;
      const res = await request(app.getHttpServer())
        .post('/api/v1/medications')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: uniqueName,
          requiresPrescription: false,
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      testMedicationId = res.body.data._id;
    });

    it('should receive inventory batch successfully', async () => {
      const expireDate = new Date();
      expireDate.setFullYear(expireDate.getFullYear() + 1); // 1 year in the future

      const payload = {
        medicationId: testMedicationId,
        batchNo: `BATCH-${Date.now()}`,
        quantity: 100,
        minQuantity: 10,
        expireDate: expireDate.toISOString().split('T')[0], // YYYY-MM-DD
        unitCost: 5000,
      };

      const res = await request(app.getHttpServer())
        .post('/api/v1/inventory/receive')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.quantity).toBe(100);
      testBatchId = res.body.data._id;
    });

    it('should retrieve inventory list', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/inventory')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);

      const foundBatch = res.body.data.find((b: any) => b._id === testBatchId);
      expect(foundBatch).toBeDefined();
    });

    it('should adjust inventory manually', async () => {
      const payload = {
        batchId: testBatchId,
        newQuantity: 95,
      };

      const res = await request(app.getHttpServer())
        .patch('/api/v1/inventory/adjust')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.quantity).toBe(95);
    });
  });

  describe('UC018: Review & Feedback', () => {
    it('should submit a review and set status to PENDING_MODERATION', async () => {
      const payload = {
        appointmentId: '64a8000000000000000000aa',
        rating: 5,
        comment: 'Dịch vụ tuyệt vời!',
      };

      const res = await request(app.getHttpServer())
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(payload)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PENDING_MODERATION');
    });

    it('should allow admin to list pending reviews and extract reviewId', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/reviews?status=PENDING_MODERATION')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);

      // Find the review we just submitted
      const foundReview = res.body.data.find(
        (r: any) => r.referenceId === '64a8000000000000000000aa',
      );
      expect(foundReview).toBeDefined();
      reviewId = foundReview._id;
    });

    it('should allow admin to approve a review', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/reviews/${reviewId}/status`)
        .set('Authorization', `Bearer ${adminToken}`) // using staffToken which has ADMIN role
        .send({ status: 'APPROVED' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');
    });
  });

  describe('UC008: Reports & Analytics', () => {
    it('should retrieve KPI dashboard summary', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/reports/kpi-summary?month=6&year=2026')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
    });

    it('should retrieve pet registration stats', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/reports/pet-registrations?dateFrom=2026-01-01&dateTo=2026-12-31')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('should retrieve revenue report', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/reports/revenue?dateFrom=2026-01-01&dateTo=2026-12-31')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('should retrieve service usage stats', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/reports/service-usage?dateFrom=2026-01-01&dateTo=2026-12-31')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('should retrieve health trends', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/reports/health-trends?dateFrom=2026-01-01&dateTo=2026-12-31&species=Dog')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
    });
  });

  describe('UC007: Notifications & Reminders', () => {
    it('should inject a test notification', async () => {
      const notificationModel = app.get(getModelToken('Notification'));

      const ownerUserRes = await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${ownerToken}`);
      const ownerId = ownerUserRes.body?.data?.id || '64a8000000000000000000bb';

      await notificationModel.create({
        recipientId: new Types.ObjectId(ownerId),
        type: 'SYSTEM_ALERT',
        channel: 'IN_APP',
        title: 'Test Notification',
        body: 'This is a test notification',
        status: 'PENDING',
      });
    });

    it('should retrieve notifications for user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
      notificationId = res.body.data.items[0]._id;
    });

    it('should mark notification as read', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/notifications/${notificationId}/read`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.isRead).toBe(true);
    });
  });

  describe('UC017: Global Search', () => {
    it('should perform global search and return grouped results', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/search?q=test')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.users).toBeDefined();
      expect(res.body.data.pets).toBeDefined();
      expect(res.body.data.appointments).toBeDefined();
    });
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    if (userModel) {
      await userModel.updateOne({ email: 'staff.binh@example.invalid' }, { $set: { role: 'STAFF' } });
    }
    await app.close();
  });
});
