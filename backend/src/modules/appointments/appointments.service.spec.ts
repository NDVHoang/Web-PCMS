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
