import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Room, RoomDocument, RoomStatus } from './schemas/room.schema';
import { PetSpecies } from '../pets/schemas/pet.schema';

@Injectable()
export class RoomsService {
  constructor(@InjectModel(Room.name) private readonly roomModel: Model<RoomDocument>) {}

  async updateRoomStatus(id: string, status: RoomStatus) {
    const room = await this.roomModel.findById(id).exec();
    if (!room) {
      throw new NotFoundException('Không tìm thấy phòng yêu cầu');
    }
    room.status = status;
    await room.save();
    return room;
  }

  async findAvailableRooms(checkIn: string, checkOut: string, petType: PetSpecies) {
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    const now = new Date();

    if (checkInDate >= checkOutDate) {
      throw new BadRequestException(
        'Ngày nhận phòng (checkIn) phải trước ngày trả phòng (checkOut)',
      );
    }

    // Find rooms that are booked (CONFIRMED or CHECKED_IN) during this timeframe
    const BoardingBookingModel = this.roomModel.db.model('BoardingBooking');
    const overlappingBookings = await BoardingBookingModel.find({
      status: { $in: ['CONFIRMED', 'CHECKED_IN'] },
      checkIn: { $lt: checkOutDate },
      checkOut: { $gt: checkInDate },
    }).select('roomId').exec();

    const bookedRoomIds = overlappingBookings.map(b => b.roomId);

    // Find rooms that match petType, do NOT have overlapping bookings, and do NOT have overlapping active locks
    const availableRooms = await this.roomModel
      .find({
        _id: { $nin: bookedRoomIds },
        isActive: true,
        petType: { $in: [petType] },
        activeLocks: {
          $not: {
            $elemMatch: {
              checkIn: { $lt: checkOutDate },
              checkOut: { $gt: checkInDate },
              expireAt: { $gt: now },
            },
          },
        },
      })
      .exec();

    return availableRooms;
  }

  async getVisualMap() {
    // We need to access BoardingBooking. Let's use mongoose populate if possible,
    // or just return all rooms and let the controller handle it,
    // but better to inject BoardingBookingModel if possible.
    // Wait, RoomsService doesn't have BoardingBookingModel injected.
    // We can inject it, or just use mongoose connection to get it.
    const BoardingBookingModel = this.roomModel.db.model('BoardingBooking');
    const rooms = await this.roomModel
      .find({ isActive: true })
      .sort({ roomNumber: 1 })
      .lean()
      .exec();

    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    const visualRooms = await Promise.all(
      rooms.map(async room => {
        let visualStatus = room.status;
        let petName, ownerName, petSpecies, bookingId, checkOut;

        if (room.status === RoomStatus.OCCUPIED) {
          const booking = (await BoardingBookingModel.findOne({
            roomId: room._id,
            status: 'CHECKED_IN',
          })
            .lean()
            .exec()) as any;

          if (booking) {
            const PetModel = this.roomModel.db.model('Pet');
            const UserModel = this.roomModel.db.model('User');
            const pet = (await PetModel.findById(booking.petId).lean().exec()) as any;
            const owner = (await UserModel.findById(booking.ownerId).lean().exec()) as any;

            petName = pet?.name;
            petSpecies = pet?.species;
            ownerName = owner?.fullName;
            bookingId = booking._id;
            checkOut = booking.checkOut;
          }
        } else if (room.status === RoomStatus.RESERVED) {
          const booking = (await BoardingBookingModel.findOne({
            roomId: room._id,
            status: 'CONFIRMED',
          })
            .sort({ checkIn: 1 })
            .lean()
            .exec()) as any;

          if (booking) {
            const PetModel = this.roomModel.db.model('Pet');
            const UserModel = this.roomModel.db.model('User');
            const pet = (await PetModel.findById(booking.petId).lean().exec()) as any;
            const owner = (await UserModel.findById(booking.ownerId).lean().exec()) as any;

            petName = pet?.name;
            petSpecies = pet?.species;
            ownerName = owner?.fullName;
            bookingId = booking._id;
            checkOut = booking.checkOut;
          }
        } else if (room.status === RoomStatus.AVAILABLE) {
          // Check if there's a confirmed booking arriving today
          const booking = (await BoardingBookingModel.findOne({
            roomId: room._id,
            status: 'CONFIRMED',
            checkIn: { $lte: endOfToday, $gte: startOfToday },
          })
            .lean()
            .exec()) as any;

          if (booking) {
            const PetModel = this.roomModel.db.model('Pet');
            const UserModel = this.roomModel.db.model('User');
            const pet = (await PetModel.findById(booking.petId).lean().exec()) as any;
            const owner = (await UserModel.findById(booking.ownerId).lean().exec()) as any;

            visualStatus = 'RESERVED' as any;
            petName = pet?.name;
            petSpecies = pet?.species;
            ownerName = owner?.fullName;
            bookingId = booking._id;
            checkOut = booking.checkOut;
          }
        }

        return {
          id: room._id,
          roomNumber: room.roomNumber,
          type: room.type,
          pricePerNight: room.pricePerNight,
          status: visualStatus,
          allowedPetTypes: room.petType || [],
          petName,
          ownerName,
          petSpecies,
          bookingId,
          checkOut,
        };
      }),
    );

    return visualRooms;
  }
}
