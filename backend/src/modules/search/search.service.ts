import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserRole } from '../users/schemas/user.schema';
import { Pet } from '../pets/schemas/pet.schema';
import { Appointment } from '../appointments/schemas/appointment.schema';

@Injectable()
export class SearchService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Pet.name) private readonly petModel: Model<Pet>,
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
  ) {}

  async globalSearch(query: string, userReq: any) {
    if (!query || query.trim() === '') {
      return { users: [], pets: [], appointments: [] };
    }

    const keyword = query.trim();
    const regex = new RegExp(keyword, 'i');

    const userRole = userReq.role;
    const userId = new Types.ObjectId(userReq.userId);

    const usersQuery: any = { $or: [{ fullName: regex }, { email: regex }, { phone: regex }] };
    const petsQuery: any = {
      $or: [{ name: regex }, { breed: regex }, { 'microchip.code': regex }],
    };
    const appointmentsQuery: any = { status: { $ne: 'CANCELLED' } };

    if (userRole === UserRole.OWNER) {
      usersQuery._id = userId;
      petsQuery.ownerId = userId;
      appointmentsQuery.customerId = userId;
    }

    const [users, pets, appointments] = await Promise.all([
      userRole !== UserRole.OWNER
        ? this.userModel.find(usersQuery).limit(10).select('-passwordHash').exec()
        : Promise.resolve([]),
      this.petModel.find(petsQuery).limit(10).exec(),
      this.appointmentModel.find(appointmentsQuery).limit(10).exec(),
    ]);

    return {
      users,
      pets,
      appointments,
    };
  }
}
