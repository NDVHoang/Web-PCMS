"use client";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchTodayAppointments, updateAppointmentStatus, cancelAppointmentByDoctor } from "@/services/doctorApi";
import { useAuthStore } from "@/stores/authStore";
import StatCard from "@/components/features/doctor/StatCard";
import {
  FaCheckCircle,
  FaUserMd,
  FaClock,
  FaCalendarAlt,
  FaListOl,
  FaPrint,
} from "react-icons/fa";
import { MdOutlineDashboardCustomize } from "react-icons/md";
import { serviceMapper, statusMapper } from "@/components/features/doctor/DashboardHelpers";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import MedicalRecordDetailModal from "@/components/features/doctor/MedicalRecordDetailModal";
import PaginationControl from "@/components/common/PaginationControl";

export default function DoctorDashboardPage() {
  const { user } = useAuthStore();
  const [filterMode, setFilterMode] = useState<"today" | "tomorrow" | "all">("today");
  const [selectedCompletedAppointmentId, setSelectedCompletedAppointmentId] = useState<string | null>(null);
  
  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  // Modal State
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [selectedAppointmentForCancel, setSelectedAppointmentForCancel] = useState<any>(null);

  const queryClient = useQueryClient();
  const router = useRouter();

  const doctorId = user?.id || (user as any)?._id || "";
  const tzOffset = new Date().getTimezoneOffset() * 60000;
  
  const queryDate = React.useMemo(() => {
    if (filterMode === "today") {
      return new Date(Date.now() - tzOffset).toISOString().split("T")[0];
    } else if (filterMode === "tomorrow") {
      return new Date(Date.now() - tzOffset + 86400000).toISOString().split("T")[0];
    }
    return "";
  }, [filterMode, tzOffset]);

  const { data: timeline, isLoading: timelineLoading } = useQuery({
    queryKey: ["doctorTimeline", doctorId, queryDate],
    queryFn: () => fetchTodayAppointments(doctorId, queryDate),
    enabled: !!doctorId,
    refetchInterval: 60000,
  });

  const checkInMutation = useMutation({
    mutationFn: (id: string) => updateAppointmentStatus(id, "CHECKED_IN"),
    onSuccess: () => {
      toast.success("Đã Check-in thành công.");
      queryClient.invalidateQueries({ queryKey: ["doctorTimeline", doctorId, queryDate] });
    },
    onError: () => toast.error("Có lỗi xảy ra khi Check-in."),
  });

  const startExamMutation = useMutation({
    mutationFn: (id: string) => updateAppointmentStatus(id, "IN_PROGRESS"),
    onSuccess: (_, id) => {
      toast.success("Đã bắt đầu khám.");
      router.push(`/doctor/medical-record/${id}`);
    },
    onError: () => toast.error("Có lỗi xảy ra khi bắt đầu khám."),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelAppointmentByDoctor(id, reason),
    onSuccess: () => {
      toast.success("Đã hủy lịch khám.");
      setIsCancelModalOpen(false);
      setCancelReason("");
      setSelectedAppointmentForCancel(null);
      queryClient.invalidateQueries({ queryKey: ["doctorTimeline", doctorId, queryDate] });
    },
    onError: () => toast.error("Có lỗi xảy ra khi hủy lịch."),
  });

  const handleCancelClick = (appt: any) => {
    setSelectedAppointmentForCancel(appt);
    setIsCancelModalOpen(true);
  };

  const stats = React.useMemo(() => {
    let pending = 0, waiting = 0, inProgress = 0, completed = 0;
    if (timeline) {
      timeline.forEach(a => {
        if (["PENDING", "CONFIRMED", "SCHEDULED"].includes(a.status)) pending++;
        else if (a.status === "CHECKED_IN") waiting++;
        else if (a.status === "IN_PROGRESS") inProgress++;
        else if (a.status === "COMPLETED") completed++;
      });
    }
    return { pending, waiting, inProgress, completed, total: pending + waiting + inProgress + completed };
  }, [timeline]);

  const sortedTimeline = timeline
    ? [...timeline].sort((a, b) => {
        const timeA = new Date(a.scheduledAt).getTime();
        const timeB = new Date(b.scheduledAt).getTime();
        if (timeA !== timeB) return timeB - timeA; // Thời gian giảm dần trước

        // Rồi mới đến các trạng thái
        const statusPriority: Record<string, number> = {
          "SCHEDULED": 1,
          "CONFIRMED": 1,
          "PENDING": 1,
          "CHECKED_IN": 2,
          "IN_PROGRESS": 3,
          "COMPLETED": 4,
          "CANCELLED": 5,
          "NO_SHOW": 6,
        };
        const pA = statusPriority[a.status] || 99;
        const pB = statusPriority[b.status] || 99;
        return pA - pB;
      })
    : [];

  // Reset page when filter changes
  useEffect(() => {
    setPage(1);
  }, [filterMode]);

  const totalRecords = sortedTimeline.length;
  const totalPages = Math.ceil(totalRecords / limit) || 1;
  const startIndex = (page - 1) * limit;
  const endIndex = Math.min(startIndex + limit, totalRecords);
  const paginatedTimeline = sortedTimeline.slice(startIndex, endIndex);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Chào buổi sáng";
    if (hour < 18) return "Chào buổi chiều";
    return "Chào buổi tối";
  };

  const todayStr = `Hôm nay, ngày ${String(new Date().getDate()).padStart(2, '0')} tháng ${String(new Date().getMonth() + 1).padStart(2, '0')} năm ${new Date().getFullYear()}`;

  return (
    <div className="min-h-screen bg-[#0b171c] text-gray-100">
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MdOutlineDashboardCustomize className="text-3xl text-[#0d9488]" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
              {user ? (
                `${getGreeting()}, ${user.fullName || "Bác sĩ"}`
              ) : (
                <div className="h-8 w-64 bg-[#112328] animate-pulse rounded-md border border-teal-900/50 blur-[1px]"></div>
              )}
            </h1>
            <div className="text-sm text-gray-400 mt-1">
              {user ? todayStr : <div className="h-4 w-48 bg-[#112328] animate-pulse rounded-md border border-teal-900/50 mt-1 blur-[1px]"></div>}
            </div>
          </div>
        </div>

        {/* Lọc ngày */}
        <div className="flex bg-[#112328] rounded-xl p-1 border border-teal-900/40 shadow-sm">
          <button
            onClick={() => setFilterMode("today")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              filterMode === "today"
                ? "bg-[#0d9488] text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Hôm nay
          </button>
          <button
            onClick={() => setFilterMode("tomorrow")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              filterMode === "tomorrow"
                ? "bg-[#0d9488] text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Ngày mai
          </button>
          <button
            onClick={() => setFilterMode("all")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              filterMode === "all"
                ? "bg-[#0d9488] text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Tất cả
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-8">
        {/* Top Row - KPI Cards (4 cols) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {timelineLoading ? (
            Array(4).fill(0).map((_, i) => (
              <div key={i} className="h-28 rounded-2xl bg-[#112328] border border-teal-900/40 animate-pulse opacity-70 blur-[1px]"></div>
            ))
          ) : (
            <>
              <StatCard
                label="Tổng số ca"
                value={stats?.total ?? 0}
                icon={<FaListOl className="text-[#0d9488]" />}
                colorClass="bg-[#112328] text-gray-100 border border-teal-900/40 shadow-md"
                subLabel="tất cả lịch khám"
              />
              <StatCard
                label="Đang chờ khám"
                value={stats?.waiting ?? 0}
                icon={<FaClock className="text-orange-500" />}
                colorClass="bg-[#112328] text-gray-100 border border-teal-900/40 shadow-md"
                subLabel="đã check-in"
              />
              <StatCard
                label="Đang thực hiện"
                value={stats?.inProgress ?? 0}
                icon={<FaUserMd className="text-[#0d9488]" />}
                colorClass="bg-[#112328] text-gray-100 border border-teal-900/40 shadow-md"
                subLabel="đang tiến hành"
              />
              <StatCard
                label="Hoàn thành"
                value={stats?.completed ?? 0}
                icon={<FaCheckCircle className="text-green-500" />}
                colorClass="bg-[#112328] text-gray-100 border border-teal-900/40 shadow-md"
                subLabel="hoàn tất trong ngày"
              />
            </>
          )}
        </div>

        {/* Khách đang chờ khám Data Grid */}
        <div className="rounded-2xl bg-[#112328] border border-teal-900/40 shadow-lg flex flex-col p-6 overflow-hidden">
          <div className="flex items-center gap-2 mb-6">
            <FaCalendarAlt className="text-[#0d9488] text-xl" />
            <h2 className="text-xl font-bold text-gray-100">
              Khách đang chờ khám {filterMode === "today" ? "hôm nay" : filterMode === "tomorrow" ? "ngày mai" : ""}
            </h2>
          </div>

          {timelineLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-4 animate-pulse">
                  <div className="flex-1 h-16 bg-[#0b171c] border border-teal-900/30 rounded-xl" />
                </div>
              ))}
            </div>
          ) : sortedTimeline.length === 0 ? (
            <div className="text-center py-10 text-gray-400 border border-dashed border-teal-900/30 rounded-xl bg-[#0b171c]/30">
              Không có khách hàng nào đang chờ.
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-[#0b171c]/50 text-gray-400 border-b border-teal-900/30">
                  <tr>
                    <th className="py-4 px-4 font-semibold rounded-tl-xl">Thời gian</th>
                    <th className="py-4 px-4 font-semibold">Thú cưng</th>
                    <th className="py-4 px-4 font-semibold">Dịch vụ</th>
                    <th className="py-4 px-4 font-semibold">Trạng thái</th>
                    <th className="py-4 px-4 font-semibold text-center rounded-tr-xl">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-teal-900/20">
                  {paginatedTimeline.map((appt) => {
                    const timeStr = new Date(appt.scheduledAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
                    return (
                      <tr key={appt._id} className="hover:bg-[#0b171c]/40 transition-colors">
                        <td className="py-4 px-4">
                          <div className="font-bold text-[#0d9488]">{timeStr}</div>
                          {filterMode === "all" && (
                            <div className="text-[10px] text-gray-500 mt-1">
                              {new Date(appt.scheduledAt).toLocaleDateString("vi-VN")}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <div className="font-semibold text-gray-100">{appt.pet?.name || "N/A"}</div>
                          <div className="text-xs text-gray-500 mt-0.5">Chủ nuôi: {appt.owner?.fullName || "Khách"}</div>
                        </td>
                        <td className="py-4 px-4">{serviceMapper(appt.appointmentType || "MEDICAL")}</td>
                        <td className="py-4 px-4">{statusMapper(appt.status)}</td>
                        <td className="py-4 px-4 text-center align-middle">
                          <div className="flex justify-center items-center h-full">
                            {appt.status === "CONFIRMED" ? (
                              <button
                                onClick={() => checkInMutation.mutate(appt._id)}
                                disabled={checkInMutation.isPending}
                                className="px-4 py-2 bg-[#0d9488]/20 hover:bg-[#0d9488]/40 text-[#0d9488] border border-[#0d9488] rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 min-w-[120px] justify-center"
                              >
                                {checkInMutation.isPending && checkInMutation.variables === appt._id ? (
                                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-[#0d9488] border-t-transparent" />
                                ) : (
                                  "✓ Check-in"
                                )}
                              </button>
                            ) : appt.status === "CHECKED_IN" ? (
                              <button
                                onClick={() => startExamMutation.mutate(appt._id)}
                                disabled={startExamMutation.isPending}
                                className="px-4 py-2 bg-[#0d9488] hover:bg-teal-500 text-white rounded-lg text-xs font-bold transition-all shadow-md min-w-[120px] justify-center flex items-center gap-1"
                              >
                                {startExamMutation.isPending && startExamMutation.variables === appt._id ? (
                                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                ) : (
                                  "Bắt đầu Khám"
                                )}
                              </button>
                            ) : appt.status === "IN_PROGRESS" ? (
                              <div className="flex flex-col items-center gap-2 min-w-[120px]">
                                <span className="text-xs text-teal-400 font-medium">Bác sĩ đang khám...</span>
                                <button
                                  onClick={() => router.push(`/doctor/medical-record/${appt._id}`)}
                                  className="px-4 py-1.5 bg-[#0b171c] hover:bg-gray-800 text-gray-300 border border-gray-600 rounded-lg text-[10px] font-semibold transition-all shadow-sm"
                                >
                                  Xem chi tiết
                                </button>
                              </div>
                            ) : appt.status === "COMPLETED" ? (
                              <div className="flex flex-col gap-2 min-w-[120px] items-center">
                                <button
                                    onClick={() => setSelectedCompletedAppointmentId(appt._id)}
                                    className="w-full px-4 py-1.5 bg-green-500/10 hover:bg-green-500/20 text-green-500 border border-green-500/50 rounded-lg text-xs font-semibold transition-all"
                                  >
                                    Xem Bệnh án
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); window.open(`/print/medical-record/${appt._id}`, '_blank'); }}
                                  className="w-full px-4 py-1.5 bg-teal-600/20 hover:bg-teal-600/40 text-teal-400 border border-teal-600/50 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                                  title="In Hồ Sơ"
                                >
                                  <FaPrint size={12} /> In Hồ Sơ
                                </button>
                              </div>
                            ) : appt.status === "SCHEDULED" || appt.status === "PENDING" ? (
                              <div className="flex flex-col gap-2 min-w-[120px] items-center">
                                <span className="text-xs text-amber-500 font-medium whitespace-nowrap">⏳ Chờ check-in</span>
                                <button
                                  onClick={() => handleCancelClick(appt)}
                                  disabled={cancelMutation.isPending}
                                  className="px-4 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/50 rounded-lg text-xs font-bold transition-all w-full flex justify-center"
                                >
                                  {cancelMutation.isPending && cancelMutation.variables?.id === appt._id ? (
                                    <div className="h-3 w-3 animate-spin rounded-full border-2 border-red-500 border-t-transparent" />
                                  ) : "Hủy lịch"}
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-gray-500 italic min-w-[120px] inline-block">Không khả dụng</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          
          {/* Pagination */}
          {!timelineLoading && totalRecords > 0 && (
            <PaginationControl
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
              limit={limit}
              onLimitChange={setLimit}
              total={totalRecords}
              startRecord={startIndex + 1}
              endRecord={endIndex}
              recordLabel="lịch khám"
              className="border-0 border-t border-teal-900/30 rounded-none shadow-none bg-transparent pt-4 mt-2"
            />
          )}
        </div>
      </div>

      {selectedCompletedAppointmentId && (
        <MedicalRecordDetailModal
          appointmentId={selectedCompletedAppointmentId}
          onClose={() => setSelectedCompletedAppointmentId(null)}
        />
      )}

      {/* Cancel Modal */}
      <AnimatePresence>
        {isCancelModalOpen && selectedAppointmentForCancel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-gray-900 border border-red-500/30 rounded-2xl p-6 w-full max-w-md shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3 text-red-400">
                  <div className="p-2 bg-red-500/10 rounded-lg">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold">Hủy lịch hẹn</h3>
                </div>
                <button
                  onClick={() => setIsCancelModalOpen(false)}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-4">
                  <p className="text-sm text-red-300">
                    Bạn đang chuẩn bị hủy lịch khám cho thú cưng <strong>{selectedAppointmentForCancel.pet?.name || "N/A"}</strong>. Hệ thống sẽ tự động gửi thông báo cho Chủ nuôi. Hành động này không thể hoàn tác.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Lý do hủy lịch <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Vui lòng nhập lý do hủy lịch..."
                    className="w-full bg-[#0b171c] border border-gray-700 rounded-xl p-3 text-white placeholder-gray-500 focus:outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/50 transition-all min-h-[100px] resize-none"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setIsCancelModalOpen(false)}
                    className="flex-1 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-medium transition-all"
                  >
                    Bỏ qua
                  </button>
                  <button
                    onClick={() => cancelMutation.mutate({ id: selectedAppointmentForCancel._id, reason: cancelReason })}
                    disabled={cancelMutation.isPending || !cancelReason.trim()}
                    className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/50 rounded-xl font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {cancelMutation.isPending ? (
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-red-500 border-t-transparent" />
                    ) : (
                      "Xác nhận hủy"
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}
