"use client";

import React, { useState } from 'react';
import RoomCard, { RoomData } from './RoomCard';
import { useQuery } from '@tanstack/react-query';
import { boardingService } from '@/services/boarding.service';
import BoardingFilterBar, { FilterState } from './BoardingFilterBar';

interface RoomVisualMapProps {
  onCheckIn: (room: RoomData) => void;
  onLog: (room: RoomData) => void;
  onCheckOut: (room: RoomData) => void;
  onClean: (room: RoomData) => void;
  onNewBooking?: (room: RoomData) => void;
}

export default function RoomVisualMap({ onCheckIn, onLog, onCheckOut, onClean, onNewBooking }: RoomVisualMapProps) {
  const [filters, setFilters] = useState<FilterState>({
    searchQuery: "",
    roomTier: "ALL",
    status: "ALL",
    petType: "ALL"
  });

  const { data: rooms, isLoading, isError } = useQuery({
    queryKey: ['rooms', 'visual-map'],
    queryFn: async () => {
      return boardingService.getVisualMap();
    },
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="bg-[#112328] border-2 border-teal-900/30 rounded-2xl h-20 animate-pulse"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <div key={i} className="bg-[#112328] border-2 border-teal-900/30 rounded-3xl p-5 h-48 animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-center py-8 text-red-500 bg-[#112328] rounded-3xl border border-red-900">
        Đã có lỗi xảy ra khi tải sơ đồ phòng. Vui lòng thử lại sau.
      </div>
    );
  }

  const safeRooms = rooms || [];

  const filteredRooms = safeRooms.filter((room: RoomData) => {
    // 1. Search Query Logic (Global Search)
    if (filters.searchQuery) {
      const q = filters.searchQuery.toLowerCase();
      const matchRoom = room.roomNumber.toLowerCase().includes(q);
      const matchPet = room.petName?.toLowerCase().includes(q);
      const matchOwner = room.ownerName?.toLowerCase().includes(q);
      const matchBookingId = room.bookingId?.toLowerCase().includes(q);
      if (!matchRoom && !matchPet && !matchOwner && !matchBookingId) {
        return false;
      }
    }

    // 2. Room Tier Logic
    if (filters.roomTier !== "ALL" && room.type !== filters.roomTier) {
      return false;
    }

    // 3. Status Logic
    if (filters.status !== "ALL" && room.status !== filters.status) {
      return false;
    }

    // 4. Pet Type Logic (Filter by what the room is allowed to host)
    if (filters.petType !== "ALL") {
      if (!room.allowedPetTypes?.includes(filters.petType)) {
        return false;
      }
    }

    // Mọi tiêu chí đều thỏa mãn (AND logic)
    return true;
  });

  return (
    <div className="space-y-6">
      
      {/* Thay thế Toolbar cũ bằng Component Mới */}
      <BoardingFilterBar filters={filters} onFilterChange={setFilters} />

      {filteredRooms.length === 0 ? (
        <div className="text-center py-12 text-gray-500 bg-[#112328] rounded-3xl border border-gray-800">
          Không tìm thấy phòng nào phù hợp với bộ lọc.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in zoom-in-95 duration-300">
          {filteredRooms.map((room: RoomData) => (
            <RoomCard 
              key={room.id} 
              room={room} 
              onCheckIn={onCheckIn}
              onCheckOut={onCheckOut}
              onLog={onLog}
              onClean={onClean}
              onNewBooking={onNewBooking}
            />
          ))}
        </div>
      )}
    </div>
  );
}
