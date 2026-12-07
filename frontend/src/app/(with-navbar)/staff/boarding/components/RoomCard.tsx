import React from 'react';
import { FaPlus, FaBookMedical, FaSignOutAlt, FaBroom, FaCat, FaDog, FaCheck } from 'react-icons/fa';

export type RoomStatus = 'AVAILABLE' | 'RESERVED' | 'OCCUPIED' | 'DIRTY';

export interface RoomData {
  id: string;
  roomNumber: string;
  type: string;
  pricePerNight: number;
  status: RoomStatus;
  allowedPetTypes?: string[];
  petName?: string;
  ownerName?: string;
  petSpecies?: string;
  bookingId?: string;
  checkOut?: string;
}

interface RoomCardProps {
  room: RoomData;
  onCheckIn: (room: RoomData) => void;
  onLog: (room: RoomData) => void;
  onCheckOut: (room: RoomData) => void;
  onClean: (room: RoomData) => void;
  onNewBooking?: (room: RoomData) => void;
}

export default function RoomCard({ room, onCheckIn, onLog, onCheckOut, onClean, onNewBooking }: RoomCardProps) {
  
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);
  };

  const isCat = room.petSpecies === 'CAT';

  if (room.status === 'AVAILABLE') {
    return (
      <div className="bg-[#112328] border-2 border-gray-600/50 rounded-3xl p-5 flex flex-col justify-between h-full hover:border-gray-500 transition-colors shadow-lg">
        <div>
          <div className="flex justify-between items-start mb-2">
            <h3 className="text-2xl font-bold text-white">P.{room.roomNumber}</h3>
            <span className="bg-gray-800 text-gray-300 text-xs font-bold px-2 py-1 rounded-full border border-gray-600">Phòng trống</span>
          </div>
          <div className="text-sm text-gray-400 font-medium mb-1">{room.type}</div>
          <div className="text-sm text-teal-500 font-bold mb-4">{formatPrice(room.pricePerNight)} / đêm</div>
        </div>
        <button
          onClick={() => onNewBooking && onNewBooking(room)}
          className="w-full bg-transparent hover:bg-gray-800 text-gray-300 border border-gray-600 font-medium py-2 rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          <FaPlus /> Tạo Booking mới
        </button>
      </div>
    );
  }

  if (room.status === 'RESERVED') {
    return (
      <div className="bg-[#112328] border-2 border-teal-500 rounded-3xl p-5 flex flex-col justify-between h-full hover:border-teal-400 transition-colors shadow-lg">
        <div>
          <div className="flex justify-between items-start mb-2">
            <div>
              <h3 className="text-2xl font-bold text-white">P.{room.roomNumber}</h3>
              {room.bookingId && <div className="text-xs text-teal-500 font-mono mt-1">#BRD-{room.bookingId.slice(-4).toUpperCase()}</div>}
            </div>
            <span className="bg-teal-900/50 text-teal-400 text-xs font-bold px-2 py-1 rounded-full border border-teal-800">Chờ Check-in</span>
          </div>
          <div className="text-sm text-gray-400 font-medium mb-1">{room.type}</div>
          <div className="text-sm text-gray-400 font-medium mb-4">
            Sắp đến: <strong className="text-teal-400">{room.petName || "Khách"}</strong>
            {room.ownerName && <span className="text-gray-500 ml-1">- {room.ownerName}</span>}
          </div>
        </div>
        <button
          onClick={() => onCheckIn(room)}
          className="w-full bg-teal-600 hover:bg-teal-500 text-white font-medium py-2 rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          <FaCheck /> Xác nhận Check-in
        </button>
      </div>
    );
  }

  if (room.status === 'OCCUPIED') {
    return (
      <div className="bg-[#112328] border-2 border-primary-dark rounded-3xl p-5 flex flex-col justify-between h-full shadow-lg relative overflow-hidden">
        <div className="absolute -right-4 -top-4 opacity-5 text-primary-light">
          {isCat ? <FaCat size={80} /> : <FaDog size={80} />}
        </div>
        
        <div className="relative z-10">
          <div className="flex justify-between items-start mb-2">
            <div>
              <h3 className="text-2xl font-bold text-white drop-shadow-md">P.{room.roomNumber}</h3>
              {room.bookingId && <div className="text-xs text-primary-light font-mono mt-1">#BRD-{room.bookingId.slice(-4).toUpperCase()}</div>}
            </div>
            <span className="bg-primary-dark text-white text-xs font-bold px-2 py-1 rounded-full shadow-sm">ĐANG Ở</span>
          </div>
          <div className="text-sm text-gray-300 font-medium mb-4">{room.type}</div>
          
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center text-primary-light border border-primary-dark/30">
              {isCat ? <FaCat size={24} /> : <FaDog size={24} />}
            </div>
            <div>
              <div className="font-bold text-lg text-white">{room.petName || "Thú cưng"}</div>
              <div className="text-xs text-gray-300">{room.ownerName || "Khách hàng"}</div>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2 relative z-10">
          <button
            onClick={() => onLog(room)}
            className="flex-1 bg-white/10 hover:bg-white/20 text-white border border-primary-dark/50 font-medium py-2 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm backdrop-blur-sm"
          >
            <FaBookMedical /> Nhật ký
          </button>
          <button
            onClick={() => onCheckOut(room)}
            className="flex-1 bg-primary-dark hover:bg-primary-dark/80 text-white font-medium py-2 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm shadow-md border border-primary-dark"
          >
            <FaSignOutAlt /> Check-out
          </button>
        </div>
      </div>
    );
  }

  // DIRTY
  return (
    <div className="bg-[#112328] border-2 border-amber-500 rounded-3xl p-5 flex flex-col justify-between h-full hover:border-amber-400 transition-colors shadow-lg">
      <div>
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-2xl font-bold text-white">P.{room.roomNumber}</h3>
          <span className="bg-amber-900/50 text-amber-500 text-xs font-bold px-2 py-1 rounded-full border border-amber-800">CẦN DỌN DẸP</span>
        </div>
        <div className="text-sm text-gray-400 font-medium mb-1">{room.type}</div>
        <div className="text-sm text-amber-500/70 mb-4 italic">Phòng chưa sẵn sàng đón khách.</div>
      </div>
      <button
        onClick={() => onClean(room)}
        className="w-full bg-amber-600 hover:bg-amber-500 text-white font-medium py-2 rounded-xl transition-colors flex items-center justify-center gap-2"
      >
        <FaBroom /> Hoàn tất Dọn dẹp
      </button>
    </div>
  );
}
