"use client";

import { FaCalendarCheck, FaClock, FaArrowRight, FaWalking, FaSuitcase } from "react-icons/fa";
import Link from "next/link";
import { appointmentService } from "@/services/appointment.service";
import { boardingService } from "@/services/boarding.service";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

export default function StaffDashboardPage() {
  const [filterMode, setFilterMode] = useState<"today" | "tomorrow" | "all">("today");

  const { data: stats, isLoading: statsLoading, isError: statsError } = useQuery({
    queryKey: ["staff", "dashboard", "stats", filterMode],
    queryFn: async () => {
      return appointmentService.getTodayStats(filterMode);
    },
    refetchInterval: 60000, // Refresh every minute
  });

  const { data: queue, isLoading: queueLoading, isError: queueError } = useQuery({
    queryKey: ["staff", "dashboard", "queue", filterMode],
    queryFn: async () => {
      return appointmentService.getQueue(filterMode);
    },
    refetchInterval: 30000,
  });

  const { data: expiringBoardings, isLoading: boardingLoading, isError: boardingError } = useQuery({
    queryKey: ["staff", "dashboard", "expiring-boardings", filterMode],
    queryFn: async () => {
      return boardingService.getExpiringToday(filterMode);
    },
    refetchInterval: 300000, // Refresh every 5 mins
  });

  const isLoading = statsLoading || queueLoading || boardingLoading;

  if (isLoading) {
    return (
      <div className="bg-[#0b171c] min-h-screen">
        <div className="p-8 space-y-6 w-full max-w-7xl mx-auto">
        <h1 className="text-3xl font-display font-bold text-gray-200">Dashboard Tổng quan</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-32 bg-[#112328] border border-teal-800 rounded-3xl animate-pulse"></div>
          <div className="h-32 bg-[#112328] border border-teal-800 rounded-3xl animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
          <div className="h-64 bg-[#112328] border border-teal-800 rounded-3xl animate-pulse"></div>
          <div className="h-64 bg-[#112328] border border-teal-800 rounded-3xl animate-pulse"></div>
        </div>
        </div>
      </div>
    );
  }

  if (statsError || queueError || boardingError) {
    toast.error("Lỗi khi tải dữ liệu Dashboard.");
  }

  return (
    <div className="bg-[#0b171c] min-h-screen text-gray-200">
      <div className="p-4 md:p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 w-full max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-3xl font-display font-bold text-white">
          Dashboard Tổng quan
        </h1>
        {/* Lọc ngày */}
        <div className="flex bg-[#112328] rounded-xl p-1 border border-teal-900/40 shadow-sm w-fit">
          <button
            onClick={() => setFilterMode("today")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              filterMode === "today"
                ? "bg-teal-500 text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Hôm nay
          </button>
          <button
            onClick={() => setFilterMode("tomorrow")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              filterMode === "tomorrow"
                ? "bg-teal-500 text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Ngày mai
          </button>
          <button
            onClick={() => setFilterMode("all")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              filterMode === "all"
                ? "bg-teal-500 text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Tất cả
          </button>
        </div>
      </div>

      {/* Thẻ Thống kê */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#112328] border border-teal-800 rounded-3xl p-6 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-teal-400 font-medium mb-1 flex items-center gap-2"><FaClock /> Số ca chờ duyệt</p>
            <h2 className="text-4xl font-bold font-display text-white">{stats?.pendingApprovals || 0}</h2>
          </div>
          <div className="p-4 bg-teal-900/50 text-teal-400 rounded-full">
            <FaCalendarCheck className="w-8 h-8" />
          </div>
        </div>

        <div className="bg-[#112328] border border-teal-800 rounded-3xl p-6 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-teal-400 font-medium mb-1 flex items-center gap-2"><FaWalking /> Số ca khám {filterMode === 'today' ? 'hôm nay' : filterMode === 'tomorrow' ? 'ngày mai' : 'tất cả'}</p>
            <h2 className="text-4xl font-bold font-display text-white">{stats?.todayAppointments || 0}</h2>
          </div>
          <div className="p-4 bg-teal-900/50 text-teal-400 rounded-full">
            <FaCalendarCheck className="w-8 h-8" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Khách đang chờ khám */}
        <div className="bg-[#112328] p-6 rounded-3xl shadow-lg border border-teal-800 flex flex-col">
          <div className="flex justify-between items-center mb-6 border-b border-gray-800 pb-4">
            <h3 className="text-xl font-bold font-display text-white flex items-center gap-2">
              <FaClock className="text-teal-500" /> Khách đang chờ khám
            </h3>
            <Link
              href="/staff/appointments"
              className="text-sm font-medium text-teal-500 hover:text-teal-400 transition-colors flex items-center gap-1"
            >
              Quản lý Lịch hẹn <FaArrowRight />
            </Link>
          </div>
          {!queue || queue.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-gray-500 italic py-8">
              Hiện không có khách nào đang chờ trong hàng đợi.
            </div>
          ) : (
            <div className="space-y-4">
              {queue.map((apt: any, idx: number) => (
                <div
                  key={apt.id || apt._id}
                  className="flex justify-between items-center p-4 bg-[#0b171c] border border-gray-800 rounded-2xl"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 flex items-center justify-center bg-teal-900/50 text-teal-400 font-bold rounded-xl">
                      #{idx + 1}
                    </div>
                    <div>
                      <p className="font-medium text-lg text-white">
                        {apt.petId?.name || "Bé Pet"} <span className="text-sm font-normal text-gray-400">({apt.appointmentType === "MEDICAL" ? "Khám bệnh" : "Làm đẹp"})</span>
                      </p>
                      <p className="text-sm text-gray-400">
                        Chủ nuôi: {apt.ownerId?.fullName || "Ẩn danh"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500">Giờ hẹn</p>
                    <p className="font-bold text-teal-400">{apt.scheduledTime}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lưu trú sắp Check-out hôm nay */}
        <div className="bg-[#112328] p-6 rounded-3xl shadow-lg border border-amber-900/50 flex flex-col">
          <div className="flex justify-between items-center mb-6 border-b border-gray-800 pb-4">
            <h3 className="text-xl font-bold font-display text-white flex items-center gap-2">
              <FaSuitcase className="text-amber-500" /> Trả chuồng {filterMode === 'today' ? 'hôm nay' : filterMode === 'tomorrow' ? 'ngày mai' : 'tất cả'}
            </h3>
            <Link
              href="/staff/boarding"
              className="text-sm font-medium text-amber-500 hover:text-amber-400 transition-colors flex items-center gap-1"
            >
              Sơ đồ Phòng <FaArrowRight />
            </Link>
          </div>
          
          {/* Thông báo nhắc nhở Lễ tân */}
          <div className="bg-amber-900/20 border border-amber-800/50 p-4 rounded-xl mb-4 text-sm text-amber-200">
            <strong>Nhắc nhở:</strong> Lễ tân vui lòng chuẩn bị đồ đạc cá nhân của Pet và xuất hóa đơn trước khi khách đến đón.
          </div>

          {!expiringBoardings || expiringBoardings.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-gray-500 italic py-4">
              Không có bé nào có lịch check-out hôm nay.
            </div>
          ) : (
            <div className="space-y-4 overflow-y-auto max-h-[400px] pr-2">
              {expiringBoardings.map((booking: any) => (
                <div
                  key={booking.id || booking._id}
                  className="flex justify-between items-center p-4 bg-[#0b171c] border border-gray-800 rounded-2xl"
                >
                  <div>
                    <p className="font-medium text-lg text-white">
                      Phòng {booking.roomId?.roomNumber || "N/A"} <span className="text-sm font-normal text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full ml-2">Sắp trả phòng</span>
                    </p>
                    <p className="text-sm text-gray-400 mt-1">
                      Bé: <strong className="text-gray-200">{booking.petId?.name || "Không rõ"}</strong> • Chủ: <strong className="text-gray-200">{booking.ownerId?.fullName || "Ẩn danh"}</strong>
                    </p>
                  </div>
                  <button className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg text-sm transition-colors font-medium border border-gray-700">
                    Xem chi tiết
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
