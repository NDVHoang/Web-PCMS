import mongoose from 'mongoose';
import * as bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';
import { fakerVI as faker } from '@faker-js/faker';

import { UserRole, AccountStatus, UserSchema } from './modules/users/schemas/user.schema';
import { PetSpecies, PetGender, PetStatus, PetSchema, AllergySeverity } from './modules/pets/schemas/pet.schema';
import { MedicationSchema } from './modules/medications/schemas/medication.schema';
import { InventoryBatchSchema } from './modules/inventory/schemas/inventory-batch.schema';
import { MedicalRecordStatus, MedicalRecordSchema, LabOrderPriority } from './modules/medical-records/schemas/medical-record.schema';
import { PrescriptionStatus, CDSSStatus, PrescriptionSchema } from './modules/prescriptions/schemas/prescription.schema';
import { EmployeeScheduleSchema } from './modules/appointments/schemas/employee-schedule.schema';
import { LeaveRequestSchema, LeaveStatus } from './modules/leave-requests/schemas/leave-request.schema';
import { AppointmentSchema, AppointmentType, AppointmentStatus } from './modules/appointments/schemas/appointment.schema';
import { MedicalAppointmentSchema } from './modules/appointments/schemas/medical-appointment.schema';
import { GroomingAppointmentSchema } from './modules/appointments/schemas/grooming-appointment.schema';
import { GroomingServiceSchema } from './modules/grooming/schemas/grooming-service.schema';
import { RoomSchema, RoomType, RoomStatus } from './modules/boarding/schemas/room.schema';
import { BoardingBookingSchema, BookingStatus } from './modules/boarding/schemas/boarding-booking.schema';
import { DailyCareRecordSchema, DietStatus, ActivityLevel } from './modules/boarding/schemas/daily-care-record.schema';
import { LabServiceSchema } from './modules/lab-services/schemas/lab-service.schema';
import { PaymentSchema, PaymentMethod, PaymentStatus, PaymentServiceType, PaymentReferenceType } from './modules/payments/schemas/payment.schema';

dotenv.config();
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pcms?retryWrites=true';

const MOCK_DICT = {
  petNames: ['Mochi', 'Kiki', 'Milu', 'Bơ', 'Mực', 'Bông', 'Cacao', 'Sữa', 'Lu', 'Đen', 'Mướp', 'Vàng', 'Rex', 'Milo'],
  dogBreeds: ['Poodle', 'Corgi', 'Pug', 'Phốc sóc', 'Golden Retriever', 'Husky', 'Chó cỏ Việt Nam', 'Alaska'],
  catBreeds: ['Anh lông ngắn (ALN)', 'Anh lông dài (ALD)', 'Mèo mướp', 'Mèo Ba Tư', 'Scottish Fold'],
  symptoms: ['Nôn mửa nhiều lần sau khi ăn', 'Bỏ ăn 2 ngày nay, lừ đừ', 'Sốt cao 39.5 độ', 'Tiêu chảy phân lỏng có máu', 'Ngứa, gãi rụng lông mảng lớn', 'Chảy nước mắt, hắt hơi liên tục', 'Tới kỳ tiêm phòng định kỳ', 'Đi tập tễnh chân sau'],
  diagnoses: ['Viêm dạ dày ruột cấp tính', 'Nhiễm virus Parvo', 'Giảm bạch cầu (Care)', 'Viêm da cơ địa do nấm rận', 'Sức khỏe bình thường, đủ điều kiện tiêm', 'Viêm đường hô hấp trên do thời tiết'],
  clinicalNotes: ['Bé rất nhát, cần rọ mõm khi thao tác', 'Chủ nuôi yêu cầu bác sĩ thao tác nhẹ nhàng', 'Có tiền sử sốc phản vệ', 'Đã tẩy giun tháng trước', 'Hẹn tái khám sau 3 ngày', 'Cần gọi điện cho chủ trước khi check-out'],
  labOrders: ['Siêu âm ổ bụng tổng quát', 'Chụp X-Quang ngực thẳng nghiêng', 'Xét nghiệm máu CBC (Sinh hóa máu)', 'Test nhanh Parvo/Care', 'Soi da tìm nấm/ký sinh trùng'],
  allergies: ['Amoxicillin', 'Ibuprofen', 'Hải sản', 'Thịt bò', 'Lông cừu'],
  medications: [
    { name: 'Amoxicillin Vet 250mg', sku: 'MED-AMOX-250', category: 'Kháng sinh', unit: 'Viên', price: 5000, reorderLevel: 50 },
    { name: 'NexGard Spectra', sku: 'MED-NEX-001', category: 'Trị ký sinh trùng', unit: 'Viên', price: 150000, reorderLevel: 20 },
    { name: 'Bravecto 112.5mg', sku: 'MED-BRA-112', category: 'Trị ve rận', unit: 'Viên', price: 350000, reorderLevel: 15 },
    { name: 'NutriPlus Gel 120g', sku: 'MED-NUT-120', category: 'Thực phẩm bổ sung', unit: 'Tuýp', price: 120000, reorderLevel: 10 },
    { name: 'Ketoconazole 2%', sku: 'MED-KETO-02', category: 'Da liễu', unit: 'Tuýp', price: 450000, reorderLevel: 30 },
  ],
  services: [
    { name: 'Khám tổng quát', category: 'MEDICAL', price: 150000, duration: 30 },
    { name: 'Tiêm phòng Vaccine 7 bệnh', category: 'MEDICAL', price: 250000, duration: 15 },
    { name: 'Tiêm phòng Dại', category: 'MEDICAL', price: 100000, duration: 15 },
    { name: 'Khám chuyên khoa da liễu', category: 'MEDICAL', price: 200000, duration: 45 },
    { name: 'Tẩy giun sán', category: 'MEDICAL', price: 50000, duration: 10 },
    { name: 'Triệt sản thú cưng (Dưới 10kg)', category: 'MEDICAL', price: 800000, duration: 120 },
    { name: 'Tắm sấy cơ bản (Dưới 5kg)', category: 'GROOMING', price: 150000, duration: 60 },
    { name: 'Tắm sấy cao cấp (Trên 5kg)', category: 'GROOMING', price: 250000, duration: 90 },
    { name: 'Cắt tỉa lông tạo kiểu', category: 'GROOMING', price: 350000, duration: 120 },
    { name: 'Vệ sinh tai và cắt móng', category: 'GROOMING', price: 50000, duration: 20 },
    { name: 'Gói Spa thảo mộc', category: 'GROOMING', price: 450000, duration: 150 },
    { name: 'Spa bùn khoáng phục hồi lông', category: 'GROOMING', price: 450000, duration: 90 },
    { name: 'Lưu trú Chuồng STANDARD', category: 'BOARDING', price: 150000, duration: 1440 },
    { name: 'Lưu trú Phòng VIP', category: 'BOARDING', price: 300000, duration: 1440 },
  ],
};

let UserModel: any;
let PetModel: any;
let MedicationModel: any;
let InventoryBatchModel: any;
let MedicalRecordModel: any;
let PrescriptionModel: any;
let EmployeeScheduleModel: any;
let LeaveRequestModel: any;
let AppointmentModel: any;
let MedicalAppointmentModel: any;
let GroomingAppointmentModel: any;
let RoomModel: any;
let BoardingBookingModel: any;
let DailyCareRecordModel: any;
let GroomingServiceModel: any;
let LabServiceModel: any;
let PaymentModel: any;

const state: {
  admin: any;
  doctor: any;
  staff: any;
  owner: any;
  owners: any[];
  pets: any[];
  medications: any[];
  groomingServices: any[];
  labServices: any[];
  appointments: any[];
  completedMedicalAppts: any[];
  completedBoardingBookings: any[];
} = {
  admin: null, doctor: null, staff: null, owner: null,
  owners: [], pets: [], medications: [], groomingServices: [],
  labServices: [], appointments: [], completedMedicalAppts: [],
  completedBoardingBookings: [],
};

async function initModels() {
  await mongoose.connect(MONGODB_URI);
  UserModel = mongoose.model('User', UserSchema);
  PetModel = mongoose.model('Pet', PetSchema);
  MedicationModel = mongoose.model('Medication', MedicationSchema);
  InventoryBatchModel = mongoose.model('InventoryBatch', InventoryBatchSchema);
  MedicalRecordModel = mongoose.model('MedicalRecord', MedicalRecordSchema);
  PrescriptionModel = mongoose.model('Prescription', PrescriptionSchema);
  EmployeeScheduleModel = mongoose.model('EmployeeSchedule', EmployeeScheduleSchema);
  LeaveRequestModel = mongoose.model('LeaveRequest', LeaveRequestSchema);
  AppointmentModel = mongoose.model('Appointment', AppointmentSchema);
  MedicalAppointmentModel = AppointmentModel.discriminator('MEDICAL', MedicalAppointmentSchema);
  GroomingAppointmentModel = AppointmentModel.discriminator('GROOMING', GroomingAppointmentSchema);
  RoomModel = mongoose.model('Room', RoomSchema);
  BoardingBookingModel = mongoose.model('BoardingBooking', BoardingBookingSchema);
  DailyCareRecordModel = mongoose.model('DailyCareRecord', DailyCareRecordSchema);
  GroomingServiceModel = mongoose.model('GroomingService', GroomingServiceSchema);
  LabServiceModel = mongoose.model('LabService', LabServiceSchema);
  PaymentModel = mongoose.model('Payment', PaymentSchema);
}

async function dropAll() {
  console.log('--- Đang xóa toàn bộ dữ liệu cũ ---');
  await Promise.all([
    UserModel.deleteMany({}), PetModel.deleteMany({}), MedicationModel.deleteMany({}),
    InventoryBatchModel.deleteMany({}), MedicalRecordModel.deleteMany({}), PrescriptionModel.deleteMany({}),
    EmployeeScheduleModel.deleteMany({}), LeaveRequestModel.deleteMany({}), AppointmentModel.deleteMany({}),
    GroomingServiceModel.deleteMany({}), RoomModel.deleteMany({}), BoardingBookingModel.deleteMany({}),
    DailyCareRecordModel.deleteMany({}), LabServiceModel.deleteMany({}), PaymentModel.deleteMany({}),
  ]);
  
  try {
    if (mongoose.connection.db) {
      await mongoose.connection.db.collection('auditlogs').deleteMany({});
    }
  } catch (err) {
    // Ignore if collection doesn't exist
  }
}

async function seedUsersAndPets() {
  console.log('--- 1. Seeding Users & Pets ---');
  const hashCost = 10;
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error('Set SEED_PASSWORD before seeding');
  const defaultPasswordHash = await bcrypt.hash(password, hashCost);
  const testPasswordHash = defaultPasswordHash;

  const fixedUsers = [
    { email: 'admin@example.invalid', passwordHash: defaultPasswordHash, fullName: 'Quản trị viên', phone: '0900000000', role: UserRole.ADMIN, status: AccountStatus.ACTIVE, permissions: ['*'], mustChangePassword: false, failedAttempts: 0 },
    { email: 'doctor@example.invalid', passwordHash: defaultPasswordHash, fullName: 'Bác sĩ Chính', phone: '0900000001', role: UserRole.DOCTOR, status: AccountStatus.ACTIVE, permissions: ['pet:read', 'medical:read', 'medical:write', 'prescription:write'], mustChangePassword: false, failedAttempts: 0 },
    { email: 'staff@example.invalid', passwordHash: defaultPasswordHash, fullName: 'Nhân viên Chính', phone: '0900000002', role: UserRole.STAFF, status: AccountStatus.ACTIVE, permissions: ['pet:read', 'inventory:read'], mustChangePassword: false, failedAttempts: 0 },
    { email: 'owner@example.invalid', passwordHash: defaultPasswordHash, fullName: 'Khách hàng Chính', phone: '0900000003', role: UserRole.OWNER, status: AccountStatus.ACTIVE, permissions: ['pet:read'], mustChangePassword: false, failedAttempts: 0 },
    { email: 'staff.binh@example.invalid', passwordHash: testPasswordHash, fullName: 'Staff Bính', phone: '0900000004', role: UserRole.STAFF, status: AccountStatus.ACTIVE, permissions: ['pet:read', 'inventory:read'], mustChangePassword: false, failedAttempts: 0 },
    { email: 'owner.cuong@example.invalid', passwordHash: testPasswordHash, fullName: 'Owner Cường', phone: '0900000005', role: UserRole.OWNER, status: AccountStatus.ACTIVE, permissions: ['pet:read'], mustChangePassword: false, failedAttempts: 0 },
  ];
  const insertedFixed = await UserModel.insertMany(fixedUsers);
  state.admin = insertedFixed[0]; state.doctor = insertedFixed[1]; state.staff = insertedFixed[2]; state.owner = insertedFixed[3];
  state.owners.push(state.owner);

  const randomOwners = [];
  for (let i = 0; i < 50; i++) {
    randomOwners.push({
      email: `owner-${i}@example.invalid`, passwordHash: defaultPasswordHash,
      fullName: faker.person.fullName(), phone: '09' + faker.string.numeric(8),
      role: UserRole.OWNER, status: AccountStatus.ACTIVE, permissions: [], mustChangePassword: false, failedAttempts: 0,
      createdAt: faker.date.recent({ days: 90 })
    });
  }
  const insertedOwners = await UserModel.insertMany(randomOwners);
  state.owners.push(...insertedOwners);

  const petsToInsert = [];
  for (let i = 0; i < 200; i++) {
    const owner = i < 3 ? state.owner : faker.helpers.arrayElement(state.owners);
    const species = faker.helpers.arrayElement([PetSpecies.DOG, PetSpecies.CAT]);
    const breedList = species === PetSpecies.DOG ? MOCK_DICT.dogBreeds : MOCK_DICT.catBreeds;

    petsToInsert.push({
      ownerId: owner._id,
      name: faker.helpers.arrayElement(MOCK_DICT.petNames),
      species: species,
      breed: faker.helpers.arrayElement(breedList),
      birthDate: faker.date.past({ years: 5 }),
      gender: faker.helpers.arrayElement([PetGender.MALE, PetGender.FEMALE]),
      weightKg: faker.number.float({ min: 2, max: 20, fractionDigits: 1 }),
      weightHistory: [],
      photoUrl: faker.image.url(),
      dietNotes: faker.helpers.arrayElement(MOCK_DICT.clinicalNotes),
      chronicDiseases: [],
      allergyRecords: [] as any[],
      vacRecords: [],
      status: PetStatus.ACTIVE,
      createdAt: faker.date.recent({ days: 90 })
    });
  }

  const cdssTargets = faker.helpers.arrayElements(petsToInsert, 5);
  for (const p of cdssTargets) {
    p.allergyRecords.push({
      substance: faker.helpers.arrayElement(MOCK_DICT.allergies),
      severity: AllergySeverity.CRITICAL,
      reaction: 'Phản ứng mạnh',
      confirmedDate: faker.date.recent({ days: 30 }),
    });
  }

  state.pets = await PetModel.insertMany(petsToInsert);
  console.log(`✅ Seeded ${insertedFixed.length + insertedOwners.length} Users and ${state.pets.length} Pets`);
}

async function seedCatalogAndInventory() {
  console.log('--- 2. Seeding Catalog & Inventory ---');
  const groomingDb = [];
  const medicalDb = [];
  for (const svc of MOCK_DICT.services) {
    if (svc.category === 'GROOMING') {
      groomingDb.push({
        name: svc.name, petType: 'DOG', category: 'FULL_PACKAGE',
        sizeTiers: [{ size: 'SMALL', price: svc.price, extraMinutes: 0 }],
        duration: svc.duration, price: svc.price, description: 'Mock', isActive: true,
      });
    } else if (svc.category === 'MEDICAL') {
      medicalDb.push({
        testCode: 'LAB-' + faker.string.alphanumeric(4).toUpperCase(),
        testName: svc.name, price: svc.price, description: 'Mock',
      });
    }
  }
  state.groomingServices = await GroomingServiceModel.insertMany(groomingDb);
  state.labServices = await LabServiceModel.insertMany(medicalDb);

  const medsDb = MOCK_DICT.medications.map(m => ({
    code: m.sku, name: m.name, genericName: m.name, dosageForm: m.unit, strength: '100mg',
    baseUnit: m.unit, manufacturer: 'Mock Cty', category: m.category, sellingPrice: m.price,
    speciesApproved: [PetSpecies.DOG, PetSpecies.CAT], activeComponents: [m.name], excipients: [],
    contraindications: [], requiresPrescription: true, dosageGuidelines: {}, minQuantity: m.reorderLevel,
  }));
  state.medications = await MedicationModel.insertMany(medsDb);

  const now = new Date();
  const normalDate = new Date(); normalDate.setFullYear(now.getFullYear() + 2);
  const expiringDate = new Date(); expiringDate.setDate(now.getDate() + 15);

  const batches = [];
  batches.push({ medicationId: state.medications[0]._id, medicationName: state.medications[0].name, batchNo: 'B-NORMAL', quantity: 1000, minQuantity: state.medications[0].minQuantity, receivedDate: faker.date.recent({ days: 60 }), expireDate: normalDate, supplier: 'Cty Dược', unitCost: 1000 });
  batches.push({ medicationId: state.medications[1]._id, medicationName: state.medications[1].name, batchNo: 'B-EXPIRING', quantity: 1000, minQuantity: state.medications[1].minQuantity, receivedDate: faker.date.recent({ days: 60 }), expireDate: expiringDate, supplier: 'Cty Dược', unitCost: 1000 });
  batches.push({ medicationId: state.medications[2]._id, medicationName: state.medications[2].name, batchNo: 'B-LOW-STOCK', quantity: 5, minQuantity: state.medications[2].minQuantity, receivedDate: faker.date.recent({ days: 60 }), expireDate: normalDate, supplier: 'Cty Dược', unitCost: 1000 });

  for (let i = 3; i < 20; i++) {
    const med = faker.helpers.arrayElement(state.medications);
    batches.push({ medicationId: med._id, medicationName: med.name, batchNo: `B-RND-${i}`, quantity: faker.number.int({ min: 50, max: 500 }), minQuantity: med.minQuantity, receivedDate: faker.date.recent({ days: 60 }), expireDate: normalDate, supplier: 'Cty Dược', unitCost: 1000 });
  }
  await InventoryBatchModel.insertMany(batches);
  console.log(`✅ Seeded Services, ${state.medications.length} Medications, ${batches.length} Batches`);
}

async function seedEmployeeSchedules() {
  console.log('--- 3. Seeding Schedules & Leaves ---');
  const schedules = [
    { employeeId: state.doctor._id, isActive: true, weeklyHours: [0, 1, 2, 3, 4, 5, 6].map(d => ({ dayOfWeek: d, startTime: '08:00', endTime: '17:00', isLeaveDay: false })), availableSlots: ['08:00', '09:00', '10:00', '14:00', '15:00'] },
    { employeeId: state.staff._id, isActive: true, weeklyHours: [0, 1, 2, 3, 4, 5, 6].map(d => ({ dayOfWeek: d, startTime: '08:00', endTime: '17:00', isLeaveDay: false })), availableSlots: ['08:00', '09:00', '10:00', '14:00', '15:00'] },
  ];
  await EmployeeScheduleModel.insertMany(schedules);

  const future1 = new Date(); future1.setDate(future1.getDate() + 7);
  const future2 = new Date(); future2.setDate(future2.getDate() + 8);
  await LeaveRequestModel.insertMany([
    { employeeId: state.doctor._id, dateFrom: future1, dateTo: future2, reason: 'Đi du lịch', status: LeaveStatus.APPROVED },
    { employeeId: state.staff._id, dateFrom: future1, dateTo: future2, reason: 'Việc gia đình', status: LeaveStatus.PENDING },
  ]);
  console.log(`✅ Seeded Employee Schedules & Leaves`);
}

async function seedAppointments() {
  console.log('--- 4. Seeding Appointments ---');
  const appts = [];

  for (let i = 0; i < 500; i++) {
    const pet = faker.helpers.arrayElement(state.pets as any[]);
    const pastDate = faker.date.recent({ days: 90 });
    const time = faker.helpers.arrayElement(['08:00', '09:00', '10:00', '14:00', '15:00']);
    const arrivalTime = new Date(pastDate);
    arrivalTime.setHours(8); 
    const checkedOutTime = new Date(arrivalTime.getTime() + 30 * 60000);

    appts.push(new MedicalAppointmentModel({
      petId: pet._id, ownerId: pet.ownerId, doctorId: state.doctor._id,
      appointmentType: AppointmentType.MEDICAL, scheduledDate: pastDate, scheduledTime: time,
      slotKey: `DOC_${i}_${pastDate.getTime()}`, estimatedDuration: 30, status: AppointmentStatus.COMPLETED,
      symptoms: faker.helpers.arrayElement(MOCK_DICT.symptoms), weightKg: pet.weightKg,
      arrivalTime, checkedOutAt: checkedOutTime, 
      createdAt: pastDate, updatedAt: pastDate,
      notes: faker.helpers.arrayElement(MOCK_DICT.clinicalNotes)
    }));
  }

  for (let i = 0; i < 500; i++) {
    const pet = faker.helpers.arrayElement(state.pets as any[]);
    const pastDate = faker.date.recent({ days: 90 });
    const time = faker.helpers.arrayElement(['08:00', '09:00', '10:00', '14:00', '15:00']);
    const svc = faker.helpers.arrayElement(state.groomingServices as any[]);
    const arrivalTime = new Date(pastDate);
    arrivalTime.setHours(8);

    appts.push(new GroomingAppointmentModel({
      petId: pet._id, ownerId: pet.ownerId, staffId: state.staff._id,
      appointmentType: AppointmentType.GROOMING, scheduledDate: pastDate, scheduledTime: time,
      slotKey: `STAFF_${i}_${pastDate.getTime()}`, estimatedDuration: svc.duration, status: AppointmentStatus.COMPLETED,
      selectedServices: [{ serviceId: svc._id, serviceName: svc.name, priceSnapshot: svc.price, durationMinutes: svc.duration || 60, category: svc.category || 'FULL_PACKAGE' }],
      arrivalTime, checkedOutAt: new Date(arrivalTime.getTime() + (svc.duration || 60) * 60000),
      createdAt: pastDate, updatedAt: pastDate,
      notes: faker.helpers.arrayElement(MOCK_DICT.clinicalNotes)
    }));
  }

  // Optimize batch save using insertMany
  await AppointmentModel.insertMany(appts);
  state.appointments = await AppointmentModel.find();
  state.completedMedicalAppts = state.appointments.filter((a: any) => a.appointmentType === AppointmentType.MEDICAL && a.status === AppointmentStatus.COMPLETED);
  console.log(`✅ Seeded 1000 Historical Appointments`);
}

async function seedMedicalRecords() {
  console.log('--- 5. Seeding Medical Records & Prescriptions ---');
  
  const recordsToInsert = [];
  const prescriptionsToInsert = [];

  for (const appt of state.completedMedicalAppts) {
    const pet = state.pets.find((p: any) => p._id.toString() === appt.petId.toString());
    const mrId = new mongoose.Types.ObjectId();

    const labs = [];
    const labCount = faker.number.int({ min: 1, max: 2 });
    for (let i = 0; i < labCount; i++) {
      labs.push({
        testName: faker.helpers.arrayElement(MOCK_DICT.labOrders),
        testCode: 'LAB-' + faker.string.alphanumeric(4).toUpperCase(),
        urgency: LabOrderPriority.ROUTINE,
        status: 'COMPLETED',
        orderedAt: appt.scheduledDate,
        completedAt: appt.scheduledDate,
        unitPrice: 200000,
        totalPrice: 200000,
      });
    }

    recordsToInsert.push({
      _id: mrId,
      petId: pet._id, petName: pet.name, appointmentId: appt._id,
      doctorId: appt.doctorId, doctorName: state.doctor.fullName, 
      visitDate: appt.scheduledDate,
      weightKg: pet.weightKg, temperatureCelsius: faker.number.float({ min: 38.0, max: 40.0, fractionDigits: 1 }),
      bodyConditionScore: 5, symptoms: [appt.symptoms],
      physicalExamNotes: faker.helpers.arrayElement(MOCK_DICT.clinicalNotes),
      primaryDiagnosis: [faker.helpers.arrayElement(MOCK_DICT.diagnoses)],
      labOrders: labs, status: MedicalRecordStatus.FINALIZED,
      doctorSignatureHash: 'hash', 
      finalizedAt: appt.scheduledDate,
      createdAt: appt.scheduledDate, updatedAt: appt.scheduledDate
    });

    const med = faker.helpers.arrayElement(state.medications as any[]);
    prescriptionsToInsert.push({
      petId: pet._id, petName: pet.name, doctorId: appt.doctorId, doctorName: state.doctor.fullName,
      medicalRecordId: mrId, appointmentId: appt._id,
      medications: [{ medicationId: med._id, medicationName: med.name, dosageAmount: 1, dosageUnit: med.dosageForm, frequency: 'Ngày 2 lần, 1 viên', durationDays: 5, quantity: 10, instructions: 'Uống sau ăn', cdssStatus: CDSSStatus.SAFE, cdssConflictPairs: [], unitPrice: med.sellingPrice, totalPrice: med.sellingPrice * 10 }],
      status: PrescriptionStatus.SIGNED_READ_ONLY, doctorSignatureHash: 'hash', 
      signedAt: appt.scheduledDate,
      createdAt: appt.scheduledDate, updatedAt: appt.scheduledDate
    });
  }

  await MedicalRecordModel.insertMany(recordsToInsert);
  await PrescriptionModel.insertMany(prescriptionsToInsert);

  console.log(`✅ Seeded ${state.completedMedicalAppts.length} Historical Medical Records & Prescriptions`);
}

async function seedBoardingAndRooms() {
  console.log('--- 6. Seeding Boarding, Rooms & Daily Care Records ---');
  const rooms: any[] = [];
  for (let i = 0; i < 4; i++) rooms.push({ roomNumber: `S10${1 + i}`, type: RoomType.STANDARD, capacity: 2, status: RoomStatus.AVAILABLE, pricePerNight: 150000, isActive: true, petType: [PetSpecies.DOG, PetSpecies.CAT] });
  for (let i = 0; i < 3; i++) rooms.push({ roomNumber: `D20${1 + i}`, type: RoomType.DELUXE, capacity: 3, status: RoomStatus.AVAILABLE, pricePerNight: 300000, isActive: true, petType: [PetSpecies.DOG, PetSpecies.CAT] });
  for (let i = 0; i < 3; i++) rooms.push({ roomNumber: `R30${1 + i}`, type: RoomType.ROYAL, capacity: 4, status: RoomStatus.AVAILABLE, pricePerNight: 500000, isActive: true, petType: [PetSpecies.DOG, PetSpecies.CAT] });

  const insertedRooms = await RoomModel.insertMany(rooms);
  
  const boardingBookingsToInsert = [];

  for (let i = 0; i < 300; i++) {
    const room = faker.helpers.arrayElement(insertedRooms as any[]);
    const pet = faker.helpers.arrayElement(state.pets as any[]);
    const checkIn = faker.date.recent({ days: 90 });
    const duration = faker.number.int({ min: 1, max: 7 }); 
    const checkOut = new Date(checkIn);
    checkOut.setDate(checkOut.getDate() + duration);

    boardingBookingsToInsert.push({
      _id: new mongoose.Types.ObjectId(),
      petId: pet._id, ownerId: pet.ownerId, roomId: room._id, roomNumber: room.roomNumber, roomTier: room.type,
      checkIn: checkIn, checkOut: checkOut, status: BookingStatus.CHECKED_OUT,
      priceBreakdown: { baseAmount: room.pricePerNight * duration, taxAmount: 0, discountAmount: 0, totalAmount: room.pricePerNight * duration },
      depositAmount: 100000,
      createdAt: checkIn, updatedAt: checkOut
    });
  }

  await BoardingBookingModel.insertMany(boardingBookingsToInsert);
  state.completedBoardingBookings = await BoardingBookingModel.find();

  const dailyCareRecords = [];
  for (const booking of state.completedBoardingBookings) {
    const checkIn = new Date(booking.checkIn);
    const checkOut = new Date(booking.checkOut);
    const duration = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 3600 * 24));
    
    for (let d = 0; d < duration; d++) {
        const careDate = new Date(checkIn);
        careDate.setDate(careDate.getDate() + d);
        dailyCareRecords.push({
            bookingId: booking._id,
            petId: booking.petId,
            staffId: state.staff._id,
            date: careDate,
            temperatureCelsius: faker.number.float({ min: 38.0, max: 39.5, fractionDigits: 1 }),
            dietStatus: faker.helpers.arrayElement([DietStatus.FULL, DietStatus.HALF, DietStatus.POOR, DietStatus.REFUSED]),
            activityLevel: faker.helpers.arrayElement([ActivityLevel.ACTIVE, ActivityLevel.NORMAL, ActivityLevel.LETHARGIC]),
            photos: ['https://picsum.photos/200', 'https://picsum.photos/200'],
            behavior: 'Ngoan, thân thiện',
            internalNotes: 'Không có dấu hiệu bất thường',
            isFeverDetected: false,
            createdAt: careDate, updatedAt: careDate
        });
    }
  }

  await DailyCareRecordModel.insertMany(dailyCareRecords);

  console.log(`✅ Seeded 300 Historical Boarding Bookings & ${dailyCareRecords.length} Daily Care Records`);
}

async function seedInvoices() {
  console.log('--- 7. Seeding Historical Invoices (Revenue) ---');
  const invoices = [];
  const completedAppts = state.appointments.filter((a: any) => a.status === AppointmentStatus.COMPLETED);

  const medicalRecords = await MedicalRecordModel.find();
  const prescriptions = await PrescriptionModel.find();

  for (const appt of completedAppts) {
    let total = 0;
    const items = [];
    
    if (appt.appointmentType === AppointmentType.MEDICAL) {
      total = 150000;
      items.push({
        description: 'Khám tổng quát',
        quantity: 1,
        unitPrice: 150000,
        totalPrice: 150000,
        serviceCode: 'MED-001'
      });
      
      const mr = medicalRecords.find((m: any) => m.appointmentId.toString() === appt._id.toString());
      if (mr) {
        mr.labOrders.forEach((l: any) => {
          total += l.totalPrice;
          items.push({
            description: l.testName || 'Xét nghiệm',
            quantity: 1,
            unitPrice: l.totalPrice,
            totalPrice: l.totalPrice,
            serviceCode: 'LAB-001'
          });
        });
        
        const pr = prescriptions.find((p: any) => p.medicalRecordId.toString() === mr._id.toString());
        if (pr) {
          pr.medications.forEach((m: any) => {
            total += m.totalPrice;
            items.push({
              description: m.medicationName || 'Thuốc',
              quantity: m.quantity || 1,
              unitPrice: m.unitPrice || m.totalPrice,
              totalPrice: m.totalPrice,
              serviceCode: 'MED-MED-001'
            });
          });
        }
      }
    } else {
      // GROOMING
      appt.selectedServices.forEach((s: any, idx: number) => {
        total += s.priceSnapshot;
        items.push({
          description: s.serviceName || 'Dịch vụ làm đẹp',
          quantity: 1,
          unitPrice: s.priceSnapshot,
          totalPrice: s.priceSnapshot,
          serviceCode: `GROOM-${idx}`
        });
      });
    }

    invoices.push({
      invoiceId: 'INV-' + faker.string.alphanumeric(6).toUpperCase(),
      ownerId: appt.ownerId,
      amount: total,
      subtotal: total,
      vatAmount: 0,
      method: faker.helpers.arrayElement([PaymentMethod.CASH, PaymentMethod.TRANSFER]),
      status: PaymentStatus.SUCCESS,
      serviceType: appt.appointmentType === AppointmentType.MEDICAL ? PaymentServiceType.MEDICAL : PaymentServiceType.GROOMING,
      referenceId: appt._id,
      referenceType: PaymentReferenceType.APPOINTMENT,
      items,
      paidAt: appt.scheduledDate,
      createdAt: appt.scheduledDate,
      updatedAt: appt.scheduledDate
    });
  }

  // BOARDING invoices
  for (const b of state.completedBoardingBookings) {
    const items = [];
    const bookingPrice = b.priceBreakdown.totalAmount;
    
    items.push({
      description: 'Lưu trú thú cưng',
      quantity: 1,
      unitPrice: bookingPrice,
      totalPrice: bookingPrice,
      serviceCode: 'BOARD-001'
    });

    invoices.push({
      invoiceId: 'INV-' + faker.string.alphanumeric(6).toUpperCase(),
      ownerId: b.ownerId,
      amount: bookingPrice,
      subtotal: bookingPrice,
      vatAmount: 0,
      method: faker.helpers.arrayElement([PaymentMethod.CASH, PaymentMethod.TRANSFER]),
      status: PaymentStatus.SUCCESS,
      serviceType: PaymentServiceType.BOARDING,
      referenceId: b._id,
      referenceType: PaymentReferenceType.BOARDING,
      items,
      paidAt: b.checkOut,
      createdAt: b.checkOut,
      updatedAt: b.checkOut
    });
  }

  await PaymentModel.insertMany(invoices);
  console.log(`✅ Seeded ${invoices.length} Historical Invoices`);
}

async function runSeeder() {
  try {
    console.log('=== KHỞI CHẠY HỆ THỐNG SEED DỮ LIỆU SẠCH (HISTORICAL) ===');
    const target = new URL(MONGODB_URI);
    if (
      process.env.ALLOW_DESTRUCTIVE_SEED !== 'true' ||
      target.protocol !== 'mongodb:' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
      target.pathname !== '/pcms_demo_reset'
    ) {
      throw new Error('Destructive seed requires ALLOW_DESTRUCTIVE_SEED=true and the local pcms_demo_reset database');
    }
    if (!process.env.SEED_PASSWORD) throw new Error('Set SEED_PASSWORD before seeding');
    await initModels();
    await dropAll();

    await seedUsersAndPets();
    await seedCatalogAndInventory();
    await seedEmployeeSchedules();
    await seedAppointments();
    await seedMedicalRecords();
    await seedBoardingAndRooms();
    await seedInvoices();

    console.log('=== HOÀN TẤT SEED DỮ LIỆU SẠCH ===');
    process.exit(0);
  } catch (err) {
    console.error('❌ Lỗi Seed:', err);
    process.exit(1);
  }
}

runSeeder();
