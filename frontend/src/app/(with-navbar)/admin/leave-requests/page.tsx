"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { leaveRequestService, LeaveRequest } from "@/services/leave-request.service";
import {
  CalendarDays,
  Check,
  X as CloseIcon,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRightLeft,
  CalendarX2,
  CalendarCheck2
} from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

const processSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
});

export default function AdminLeaveRequestsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [showProcessModal, setShowProcessModal] = useState<{ isOpen: boolean; req: LeaveRequest | null }>({ isOpen: false, req: null });

  const form = useForm<z.infer<typeof processSchema>>({
    resolver: zodResolver(processSchema),
    defaultValues: { status: "APPROVED" }
  });

  const watchStatus = form.watch("status");

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated || user?.role !== "ADMIN") {
        router.push("/auth/login");
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const fetchRequests = async () => {
    try {
      setLoadingData(true);
      const data = await leaveRequestService.getLeaveRequests({ status: statusFilter });
      setRequests(data);
    } catch (error) {
      toast.error("Không thể tải danh sách đơn nghỉ phép");
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (mounted && user?.role === "ADMIN") fetchRequests();
  }, [mounted, user, statusFilter]);

  const handleProcess = async (data: any) => {
    if (!showProcessModal.req) return;
    try {
      await leaveRequestService.updateStatus(showProcessModal.req._id, {
        status: data.status,
      });
      toast.success(data.status === "APPROVED" ? "Đã duyệt đơn" : "Đã từ chối đơn");
      setShowProcessModal({ isOpen: false, req: null });
      form.reset();
      fetchRequests();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi khi xử lý đơn");
    }
  };

  const openProcessModal = (req: LeaveRequest) => {
    form.reset({ status: "APPROVED" });
    setShowProcessModal({ isOpen: true, req });
  };

  if (!mounted || isLoading || user?.role !== "ADMIN") {
    return (
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-gray-200 dark:bg-gray-800 rounded-lg"></div>
        <div className="h-96 w-full bg-gray-100 dark:bg-gray-800 rounded-3xl"></div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 dark:bg-blue-900/30 rounded-2xl shadow-sm text-blue-600 dark:text-blue-400">
              <CalendarDays className="size-7" />
            </div>
            Duyệt Đơn Nghỉ Phép
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm ml-1">
            Quản lý và giải quyết xung đột lịch hẹn khi nhân sự xin nghỉ.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#0b241e] p-2.5 rounded-2xl border border-gray-200 dark:border-[#134038] inline-flex flex-wrap gap-2 shadow-sm max-w-full overflow-x-auto custom-scrollbar">
        {[
          { value: "", label: "Tất cả đơn", icon: null, color: "bg-[#0d2b26] dark:bg-emerald-600 text-white" },
          { value: "PENDING", label: "Chờ duyệt", icon: <Clock className="size-4" />, color: "bg-amber-500 text-white" },
          { value: "APPROVED", label: "Đã duyệt", icon: <CheckCircle2 className="size-4" />, color: "bg-green-600 text-white" },
          { value: "REJECTED", label: "Từ chối", icon: <XCircle className="size-4" />, color: "bg-red-600 text-white" },
        ].map(status => {
          const isActive = statusFilter === status.value;
          return (
            <button
              key={status.value}
              onClick={() => setStatusFilter(status.value)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap active:scale-95 ${
                isActive 
                  ? `${status.color} shadow-md` 
                  : 'bg-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#134038]'
              }`}
            >
              {status.icon}
              {status.label}
            </button>
          )
        })}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-gray-50 dark:bg-black/20 border-b border-gray-100 dark:border-gray-800">
              <tr>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Người nộp đơn</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Thời gian nghỉ</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Ảnh hưởng</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Trạng thái</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50">
              {loadingData ? (
                // Skeleton
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="h-4 w-32 bg-gray-200 dark:bg-gray-800 rounded mb-2"></div>
                      <div className="h-3 w-40 bg-gray-100 dark:bg-gray-900 rounded"></div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-48 bg-gray-200 dark:bg-gray-800 rounded mb-2"></div>
                      <div className="h-3 w-64 bg-gray-100 dark:bg-gray-900 rounded"></div>
                    </td>
                    <td className="px-6 py-4"><div className="h-4 w-24 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                    <td className="px-6 py-4"><div className="h-6 w-24 bg-gray-200 dark:bg-gray-800 rounded-full"></div></td>
                    <td className="px-6 py-4 text-right"><div className="h-8 w-20 bg-gray-200 dark:bg-gray-800 rounded-lg ml-auto"></div></td>
                  </tr>
                ))
              ) : requests.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan={5} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                        <CalendarCheck2 className="size-8 text-gray-400 dark:text-gray-500" />
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Không có đơn nghỉ phép</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Không tìm thấy đơn nào phù hợp với bộ lọc hiện tại.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                requests.map((r) => {
                  const u = r.employeeId as any;
                  return (
                    <tr key={r._id} className="even:bg-gray-50/50 dark:even:bg-white/[0.01] hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-colors duration-200 group">
                      <td className="px-6 py-4">
                        <div className="font-bold text-gray-900 dark:text-white">{u?.fullName || "N/A"}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{u?.role} - {u?.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-gray-900 dark:text-white font-semibold">
                          {new Date(r.dateFrom).toLocaleDateString("vi-VN")} - {new Date(r.dateTo).toLocaleDateString("vi-VN")}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-[250px] truncate" title={r.reason}>{r.reason}</div>
                      </td>
                      <td className="px-6 py-4">
                        {r.affectedCount > 0 ? (
                          <span className="text-red-600 dark:text-red-400 font-bold bg-red-50 dark:bg-red-900/20 px-2 py-1 rounded-md text-xs">{r.affectedCount} lịch hẹn</span>
                        ) : (
                          <span className="text-gray-500 dark:text-gray-400 text-xs font-medium">Không ảnh hưởng</span>
                        )}
                        {r.resolutionType && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 font-medium flex items-center gap-1">
                            <ArrowRightLeft className="size-3" />
                            {r.resolutionType === "REASSIGN" ? "Đã chuyển BS" : r.resolutionType === "RESCHEDULE" ? "Đã dời lịch" : "Đã hủy lịch"}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1.5 rounded-full text-[11px] font-bold tracking-wider uppercase inline-flex items-center gap-1.5 w-max ${
                          r.status === 'APPROVED' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                          r.status === 'REJECTED' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' :
                          r.status === 'WITHDRAWN' ? 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400' :
                          'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                        }`}>
                          {r.status === 'APPROVED' ? <CheckCircle2 className="size-3.5"/> :
                           r.status === 'REJECTED' ? <XCircle className="size-3.5"/> :
                           <Clock className="size-3.5"/>}
                          {r.status === 'APPROVED' ? 'Đã duyệt' : r.status === 'REJECTED' ? 'Từ chối' : r.status === 'WITHDRAWN' ? 'Đã rút' : 'Chờ duyệt'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {(r.status === "PENDING" || (r.status as string) === "PENDING_MODERATION") && (
                          <button onClick={() => openProcessModal(r)} className="px-4 py-2 bg-primary-main hover:bg-primary-main/90 text-white font-bold rounded-xl transition-all shadow-sm active:scale-95">
                            Xử lý
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL XỬ LÝ */}
      {showProcessModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark w-full max-w-lg shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-xl font-bold font-display text-gray-900 dark:text-white">Xử lý Đơn xin nghỉ phép</h3>
              <button onClick={() => setShowProcessModal({ isOpen: false, req: null })} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors">
                <CloseIcon className="size-5" />
              </button>
            </div>
            <form onSubmit={form.handleSubmit(handleProcess)} className="p-6 space-y-6">
              
              <div className="bg-gray-50 dark:bg-black/20 p-5 rounded-2xl border border-gray-100 dark:border-gray-800 text-sm">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-gray-500 dark:text-gray-400 font-medium">Số lịch hẹn bị ảnh hưởng:</span>
                  <span className={`font-bold text-xl ${showProcessModal.req?.affectedCount ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                    {showProcessModal.req?.affectedCount}
                  </span>
                </div>
                {showProcessModal.req?.affectedCount ? (
                  <p className="text-amber-600 dark:text-amber-400 text-xs mt-2 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-xl">
                    ⚠️ <b>Cảnh báo:</b> Duyệt đơn này sẽ bị trùng với các lịch hẹn đã đặt. Bạn nên <b>Từ chối</b> và yêu cầu nhân sự tự xử lý lịch hẹn trước khi xin nghỉ.
                  </p>
                ) : null}
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-3">Quyết định của bạn</label>
                <div className="flex gap-4">
                  <label className={`flex-1 flex flex-col items-center justify-center p-5 border-2 rounded-2xl cursor-pointer transition-all ${watchStatus === "APPROVED" ? 'border-green-500 bg-green-50 dark:bg-green-900/10 text-green-600 dark:text-green-400 shadow-sm' : 'border-gray-100 dark:border-gray-800 text-gray-400 hover:border-gray-300 dark:hover:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900'}`}>
                    <input type="radio" value="APPROVED" {...form.register("status")} className="sr-only" />
                    <CheckCircle2 className="size-8 mb-2" />
                    <span className="font-bold text-sm">Duyệt Đơn</span>
                  </label>
                  <label className={`flex-1 flex flex-col items-center justify-center p-5 border-2 rounded-2xl cursor-pointer transition-all ${watchStatus === "REJECTED" ? 'border-red-500 bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 shadow-sm' : 'border-gray-100 dark:border-gray-800 text-gray-400 hover:border-gray-300 dark:hover:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900'}`}>
                    <input type="radio" value="REJECTED" {...form.register("status")} className="sr-only" />
                    <XCircle className="size-8 mb-2" />
                    <span className="font-bold text-sm">Từ chối</span>
                  </label>
                </div>
              </div>



              <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100 dark:border-gray-800">
                <button type="button" onClick={() => setShowProcessModal({ isOpen: false, req: null })} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium transition-all active:scale-95">Hủy</button>
                <button type="submit" disabled={form.formState.isSubmitting} className="bg-primary-main text-white hover:bg-primary-main/90 font-bold px-6 py-2.5 rounded-xl disabled:opacity-50 shadow-md transition-all active:scale-95">Xác nhận</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
