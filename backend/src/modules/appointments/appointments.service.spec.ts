import { LeaveStatus } from '../leave-requests/schemas/leave-request.schema';
import { AppointmentStatus, AppointmentType } from './schemas/appointment.schema';
import { Types } from 'mongoose';
import { AccountStatus, UserRole } from '../users/schemas/user.schema';
import { AppointmentsService } from './appointments.service';

function query<T>(value: T) {
  return { exec: jest.fn().mockResolvedValue(value) };
}

function setup() {
  const appointments = { findOne: jest.fn(), findById: jest.fn() };
  const medical = jest.fn();
  const grooming = jest.fn();
  const schedules = { findOne: jest.fn() };
  const leave = { findOne: jest.fn() };
  const pets = { findById: jest.fn() };
  const users = { findOne: jest.fn(), find: jest.fn() };
  const services = { find: jest.fn() };
  const notify = jest.fn();
  const audit = { createLog: jest.fn() };
  const dependencies = [
    appointments,
    medical,
    grooming,
    schedules,
    leave,
    pets,
    users,
    services,
    notify,
    {},
    {},
    audit,
    {},
  ] as unknown as ConstructorParameters<typeof AppointmentsService>;
  const service = new AppointmentsService(...dependencies);
  return {
    service,
    appointments,
    medical,
    grooming,
    schedules,
    leave,
    pets,
    users,
    services,
    notify,
    audit,
  };
}

describe('AppointmentsService lookup', () => {
  it.each([UserRole.DOCTOR, UserRole.STAFF])('lists only active %s accounts', async role => {
    const { service, users } = setup();
    const people = [{ _id: new Types.ObjectId(), fullName: 'An' }];
    const select = jest.fn().mockReturnValue(query(people));
    users.find.mockReturnValue({ select });
    const result =
      role === UserRole.DOCTOR
        ? await service.listActiveDoctors()
        : await service.listActiveStaff();
    expect(users.find).toHaveBeenCalledWith({ role, status: AccountStatus.ACTIVE });
    expect(select).toHaveBeenCalledWith('_id fullName email phone department');
    expect(result).toEqual(people);
  });
});

function booking() {
  const mocks = setup();
  const pet = {
    _id: new Types.ObjectId(),
    ownerId: new Types.ObjectId(),
    species: 'DOG',
    weightKg: 10,
    weightHistory: [],
    save: jest.fn(),
  };
  const doctor = { _id: new Types.ObjectId() };
  const appointment = {
    _id: new Types.ObjectId(),
    qrCode: 'APT-001',
    ownerId: pet.ownerId,
    petId: pet._id,
    appointmentType: AppointmentType.MEDICAL,
    status: AppointmentStatus.SCHEDULED,
    save: jest.fn(),
  };
  mocks.appointments.findById.mockReturnValue(query(appointment));
  mocks.appointments.findOne.mockReturnValue(query(null));
  mocks.pets.findById.mockReturnValue(query(pet));
  mocks.users.findOne.mockReturnValue(query(doctor));
  mocks.medical.mockReturnValue(appointment);
  mocks.leave.findOne.mockReturnValue(query(null));
  const shift = { dayOfWeek: 1, startTime: '08:00', endTime: '12:00', isLeaveDay: false };
  mocks.schedules.findOne.mockReturnValue(query({ weeklyHours: [shift] }));
  const request = {
    petId: pet._id.toString(),
    doctorId: doctor._id.toString(),
    scheduledDate: '2030-01-07',
    scheduledTime: '09:00',
    symptoms: 'Cough',
  };
  const book = (scheduledTime = request.scheduledTime) =>
    mocks.service.createMedical({ ...request, scheduledTime }, {}, 'request-1');
  return { ...mocks, pet, doctor, appointment, request, shift, book };
}

describe('Appointment identifiers', () => {
  it('looks up a short QR code without attempting an ObjectId conversion', async () => {
    const { service, appointments, appointment } = booking();
    appointments.findOne.mockReturnValue(query(appointment));
    await expect(service.findByIdentifier(appointment.qrCode)).resolves.toBe(appointment);
    expect(appointments.findOne).toHaveBeenCalledWith({ qrCode: appointment.qrCode });
  });
  it('also considers QR codes that look like an ObjectId', async () => {
    const { service, appointments, appointment } = booking();
    const id = appointment._id.toString();
    await service.findByIdentifier(id);
    expect(appointments.findOne).toHaveBeenCalledWith({
      $or: [{ _id: appointment._id }, { qrCode: id }],
    });
  });
});

describe('Medical bookings', () => {
  it('reserves a 30 minute slot for the pet owner and returns the saved QR code', async () => {
    const { book, appointment, medical, users, pet, doctor, request } = booking();
    await expect(book()).resolves.toEqual({
      appointmentId: appointment._id,
      qrCode: appointment.qrCode,
    });
    expect(users.findOne).toHaveBeenCalledWith({
      _id: doctor._id,
      role: UserRole.DOCTOR,
      status: AccountStatus.ACTIVE,
    });
    expect(medical).toHaveBeenCalledWith(
      expect.objectContaining({
        petId: pet._id,
        ownerId: pet.ownerId,
        doctorId: doctor._id,
        appointmentType: AppointmentType.MEDICAL,
        status: AppointmentStatus.SCHEDULED,
        scheduledDate: new Date(request.scheduledDate),
        scheduledTime: '09:00',
        estimatedDuration: 30,
        symptoms: request.symptoms,
        idempotencyKey: 'request-1',
        slotKey: request.doctorId + ':2030-01-07:09:00',
      }),
    );
    expect(appointment.save).toHaveBeenCalledTimes(1);
  });
  it('stops before doctor lookup for a missing pet', async () => {
    const { book, pets, users } = booking();
    pets.findById.mockReturnValue(query(null));
    await expect(book()).rejects.toMatchObject({ status: 404, message: 'Không tìm thấy thú cưng' });
    expect(users.findOne).not.toHaveBeenCalled();
  });
  it('requires an active doctor', async () => {
    const { book, users, medical } = booking();
    users.findOne.mockReturnValue(query(null));
    await expect(book()).rejects.toMatchObject({ status: 404, message: 'Không tìm thấy bác sĩ' });
    expect(medical).not.toHaveBeenCalled();
  });
});

describe('Doctor availability on Monday, 7 January 2030', () => {
  it('checks approved leave including both endpoints before checking shifts', async () => {
    const { book, leave, doctor, schedules, request } = booking();
    leave.findOne.mockReturnValue(query({ employeeId: doctor._id }));
    await expect(book()).rejects.toThrow('nghỉ phép');
    const date = new Date(request.scheduledDate);
    expect(leave.findOne).toHaveBeenCalledWith({
      employeeId: doctor._id,
      status: LeaveStatus.APPROVED,
      dateFrom: { $lte: date },
      dateTo: { $gte: date },
    });
    expect(schedules.findOne).not.toHaveBeenCalled();
  });
  it('requires an active schedule', async () => {
    const { book, schedules, doctor } = booking();
    schedules.findOne.mockReturnValue(query(null));
    await expect(book()).rejects.toThrow('không có lịch trực');
    expect(schedules.findOne).toHaveBeenCalledWith({ employeeId: doctor._id, isActive: true });
  });
  it.each([{ isLeaveDay: true }, { dayOfWeek: 2 }])(
    'excludes unavailable hours %j',
    async change => {
      const { book, shift, medical } = booking();
      Object.assign(shift, change);
      await expect(book()).rejects.toThrow('không nằm trong lịch trực');
      expect(medical).not.toHaveBeenCalled();
    },
  );
  it.each(['07:59', '11:31', '12:00'])('rejects %s when the visit does not fit', async time => {
    const { book, medical } = booking();
    await expect(book(time)).rejects.toThrow('không nằm trong lịch trực');
    expect(medical).not.toHaveBeenCalled();
  });
  it.each(['08:00', '11:30'])('accepts a full half hour at the shift boundary %s', async time => {
    const { book, appointment } = booking();
    await expect(book(time)).resolves.toMatchObject({ appointmentId: appointment._id });
  });
});

describe('Duplicate medical bookings', () => {
  it('returns the previous receipt for a retried request without looking up the pet', async () => {
    const { book, appointments, appointment, pets } = booking();
    appointments.findOne.mockReturnValueOnce(query(appointment));
    await expect(book()).resolves.toEqual({
      appointmentId: appointment._id,
      qrCode: appointment.qrCode,
      isDuplicate: true,
    });
    expect(appointments.findOne).toHaveBeenCalledWith({ idempotencyKey: 'request-1' });
    expect(pets.findById).not.toHaveBeenCalled();
  });
  it('rejects an occupied slot before saving', async () => {
    const { book, appointments, appointment, request, medical } = booking();
    appointments.findOne.mockReturnValueOnce(query(null)).mockReturnValueOnce(query(appointment));
    await expect(book()).rejects.toMatchObject({
      status: 409,
      response: { code: 'SLOT_CONFLICT' },
    });
    expect(appointments.findOne).toHaveBeenLastCalledWith({
      slotKey: request.doctorId + ':2030-01-07:09:00',
    });
    expect(medical).not.toHaveBeenCalled();
  });
  it('translates a duplicate index error at save time into a slot conflict', async () => {
    const { book, appointment } = booking();
    appointment.save.mockRejectedValue({ code: 11000 });
    await expect(book()).rejects.toMatchObject({
      status: 409,
      response: { code: 'SLOT_CONFLICT' },
    });
  });
  it('preserves other persistence errors', async () => {
    const { book, appointment } = booking();
    const failure = new Error('connection lost');
    appointment.save.mockRejectedValue(failure);
    await expect(book()).rejects.toBe(failure);
  });
});

describe('Owner cancellation', () => {
  it('records the owner, cancellation reason and status change in the audit log', async () => {
    const { service, appointment, audit } = booking();
    const { ownerId, _id } = appointment;
    await expect(
      service.cancelByOwner(_id.toString(), ownerId.toString(), 'Reschedule'),
    ).resolves.toEqual({ appointmentId: _id, status: AppointmentStatus.CANCELLED });
    expect(appointment).toMatchObject({
      status: AppointmentStatus.CANCELLED,
      cancelReason: 'Reschedule',
      cancelledBy: ownerId,
    });
    expect(appointment.save).toHaveBeenCalledTimes(1);
    expect(audit.createLog).toHaveBeenCalledWith(
      expect.objectContaining({
        performedBy: ownerId,
        targetUserId: ownerId,
        oldValue: { status: AppointmentStatus.SCHEDULED },
        newValue: { status: AppointmentStatus.CANCELLED, cancelReason: 'Reschedule' },
      }),
    );
  });
  it('denies a different owner without writes', async () => {
    const { service, appointment, audit } = booking();
    await expect(
      service.cancelByOwner(
        appointment._id.toString(),
        new Types.ObjectId().toString(),
        'Changed plans',
      ),
    ).rejects.toThrow('Không có quyền');
    expect(appointment.save).not.toHaveBeenCalled();
    expect(audit.createLog).not.toHaveBeenCalled();
  });
  it.each([
    AppointmentStatus.IN_PROGRESS,
    AppointmentStatus.COMPLETED,
    AppointmentStatus.CANCELLED,
  ])('protects %s appointments', async status => {
    const { service, appointment, audit } = booking();
    appointment.status = status;
    await expect(
      service.cancelByOwner(
        appointment._id.toString(),
        appointment.ownerId.toString(),
        'Reschedule',
      ),
    ).rejects.toThrow('SCHEDULED');
    expect(appointment.save).not.toHaveBeenCalled();
    expect(audit.createLog).not.toHaveBeenCalled();
  });
});

describe.each([AppointmentType.MEDICAL, AppointmentType.GROOMING])('%s check-in', type => {
  function reception() {
    const ctx = booking();
    const staffId = new Types.ObjectId();
    const notificationSave = jest.fn();
    ctx.notify.mockReturnValue({ save: notificationSave });
    ctx.appointment.appointmentType = type;
    ctx.appointments.findOne.mockReturnValue(query(ctx.appointment));
    const checkIn = (actualWeightKg?: number) =>
      ctx.service.checkIn(
        ctx.appointment.qrCode,
        { actualWeightKg, arrivalNotes: 'On time' },
        staffId.toString(),
      );
    return { ...ctx, staffId, notificationSave, checkIn };
  }
  it('records arrival, updates weight and notifies the owner', async () => {
    const { checkIn, staffId, appointment, pet, audit, notify, notificationSave } = reception();
    await expect(checkIn(12)).resolves.toMatchObject({
      appointmentId: appointment._id,
      status: AppointmentStatus.IN_PROGRESS,
      arrivalTime: expect.any(Date),
    });
    expect(appointment).toMatchObject({
      checkedInBy: staffId,
      arrivalNotes: 'On time',
      weightKg: 12,
      status: AppointmentStatus.IN_PROGRESS,
    });
    expect(appointment.save).toHaveBeenCalledTimes(1);
    expect(pet.weightKg).toBe(12);
    expect(pet.weightHistory).toEqual([{ weight: 12, recordedAt: expect.any(Date) }]);
    expect(pet.save).toHaveBeenCalledTimes(1);
    expect(audit.createLog).toHaveBeenCalledWith(
      expect.objectContaining({
        performedBy: staffId,
        action: 'APPOINTMENT_CHECK_IN',
        newValue: AppointmentStatus.IN_PROGRESS,
      }),
    );
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: pet.ownerId, referenceId: appointment._id }),
    );
    expect(notificationSave).toHaveBeenCalledTimes(1);
  });
  it('leaves weight history intact when no weight was entered', async () => {
    const { checkIn, pet } = reception();
    await checkIn();
    expect(pet.weightHistory).toEqual([]);
    expect(pet.save).not.toHaveBeenCalled();
  });
  it('rejects a second check-in without repeating side effects', async () => {
    const { appointment, checkIn, notify, audit } = reception();
    await checkIn();
    await expect(checkIn()).rejects.toThrow('SCHEDULED');
    expect(appointment.save).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(audit.createLog).toHaveBeenCalledTimes(1);
  });
});

describe('Grooming service compatibility', () => {
  function spa() {
    const ctx = booking();
    const wash = {
      _id: new Types.ObjectId(),
      name: 'Wash',
      petType: 'DOG',
      duration: 30,
      sizeTiers: [
        { size: 'SMALL', price: 90000, extraMinutes: 5 },
        { size: 'MEDIUM', price: 120000, extraMinutes: 10 },
      ],
    };
    ctx.services.find.mockReturnValue(query([wash]));
    ctx.grooming.mockReturnValue(ctx.appointment);
    const bookSpa = () =>
      ctx.service.createGrooming(
        {
          petId: ctx.request.petId,
          staffId: ctx.doctor._id.toString(),
          scheduledDate: ctx.request.scheduledDate,
          scheduledTime: ctx.request.scheduledTime,
          serviceIds: [wash._id.toString()],
        },
        {},
        'spa-1',
      );
    return { ...ctx, wash, bookSpa };
  }
  it.each([
    ['DOG', 10, 90000, 5],
    ['DOG', 10.1, 120000, 10],
    ['CAT', 4, 90000, 5],
    ['CAT', 4.1, 120000, 10],
  ] as const)(
    'snapshots the correct price and time for a %s weighing %d kg',
    async (species, weight, price, extra) => {
      const { pet, wash, bookSpa, grooming, appointment } = spa();
      pet.species = wash.petType = species;
      pet.weightKg = weight;
      await bookSpa();
      expect(grooming).toHaveBeenCalledWith(
        expect.objectContaining({
          appointmentType: AppointmentType.GROOMING,
          estimatedDuration: wash.duration + extra,
          selectedServices: [
            expect.objectContaining({
              serviceId: wash._id,
              priceSnapshot: price,
              extraMinutes: extra,
            }),
          ],
        }),
      );
      expect(appointment.save).toHaveBeenCalledTimes(1);
    },
  );
  it('rejects a service for another species', async () => {
    const { pet, bookSpa, grooming } = spa();
    pet.species = 'CAT';
    await expect(bookSpa()).rejects.toThrow('chỉ dành cho loài DOG');
    expect(grooming).not.toHaveBeenCalled();
  });
  it('rejects an unsupported size', async () => {
    const { pet, bookSpa, grooming } = spa();
    pet.weightKg = 46;
    await expect(bookSpa()).rejects.toThrow('XLARGE');
    expect(grooming).not.toHaveBeenCalled();
  });
  it('requires all selected services to be active', async () => {
    const { services, bookSpa, wash, grooming } = spa();
    services.find.mockReturnValue(query([]));
    await expect(bookSpa()).rejects.toThrow('dịch vụ làm đẹp không hợp lệ');
    expect(services.find).toHaveBeenCalledWith({ _id: { $in: [wash._id] }, isActive: true });
    expect(grooming).not.toHaveBeenCalled();
  });
});
