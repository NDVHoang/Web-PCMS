"use client";

import { useEffect, useState } from "react";
import { format, isBefore, startOfDay } from "date-fns";
import { toast } from "sonner";
import { FaDoorOpen } from "react-icons/fa";
import Link from "next/link";
import { boardingService } from "@/services/boarding.service";
import BoardingTabs, { BoardingTabType } from "./components/BoardingTabs";
import RoomVisualMap from "./components/RoomVisualMap";
import { useQueryClient } from "@tanstack/react-query";
import BoardingLiveMonitor from "@/components/boarding/BoardingLiveMonitor";

export default function StaffBoardingPage() {
  const queryClient = useQueryClient();
  const [boardings, setBoardings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<BoardingTabType>('VISUAL_MAP');

  const handleCheckIn = (room: any) => {
    // Moved to BoardingLiveMonitor
  };

  const handleCheckOut = (room: any) => {
    // Moved to BoardingLiveMonitor
  };

  const handleClean = async (room: any) => {
    if (confirm(`Hoàn tất dọn dẹp và sẵn sàng đón khách cho phòng ${room.roomNumber}?`)) {
      try {
        await boardingService.updateRoomStatus(room.id, 'AVAILABLE');
        toast.success(`Đã cập nhật trạng thái phòng ${room.roomNumber} thành AVAILABLE`);
        queryClient.invalidateQueries({ queryKey: ['boarding-rooms'] });
      } catch (err) {
        toast.error('Lỗi khi cập nhật trạng thái phòng');
      }
    }
  };

  const handleOpenLog = (roomOrBooking: any) => {
    // Only used for visual map if needed. Otherwise visual map could also use the monitor.
    // For now, let's keep it simple and just show a message.
    toast.info("Vui lòng chuyển sang tab Danh sách để ghi nhật ký");
  };

  return (
    <div className="bg-[#0b171c] min-h-screen text-gray-200">
      <div className="p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500 w-full max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-display font-bold text-white">
          Quản lý Lưu chuồng
        </h1>
      </div>

      <BoardingTabs activeTab={activeTab} setActiveTab={setActiveTab} />

      {activeTab === 'VISUAL_MAP' ? (
        <RoomVisualMap 
          onCheckIn={handleCheckIn}
          onCheckOut={handleCheckOut}
          onClean={handleClean}
          onLog={handleOpenLog}
        />
      ) : (
        <BoardingLiveMonitor viewMode="STAFF" />
      )}
      </div>
    </div>
  );
}
