"use client";

import React, { useState } from "react";
import { FaCalendarDays, FaPlus } from "react-icons/fa6";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import ScheduleCalendar, { AppointmentSchedule } from "@/components/features/doctor/schedule/ScheduleCalendar";
import LeaveHistoryTable from "@/components/features/doctor/schedule/LeaveHistoryTable";
import type { LeaveRequest } from "@/components/features/doctor/schedule/LeaveHistoryTable";
import LeaveRequestModal from "@/components/features/doctor/schedule/LeaveRequestModal";
import { useAuthStore } from "@/stores/authStore";
import {
  fetchMyLeaveRequests,
  submitLeaveRequest,
  generateIdempotencyKey,
} from "@/services/doctorApi";
import api from "@/lib/api";

export default function StaffLeavePage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);

  // ── Query: Lịch làm việc (grouped by date) ──────────────────────────────────
  const {
    data: scheduleData = {},
    isLoading: loadingSchedule,
  } = useQuery<Record<string, AppointmentSchedule[]>>({
    queryKey: ["staff-schedule", user?.id],
    queryFn: async () => {
      const res = await api.get("/grooming-appointments", { params: { limit: 100, staffId: user?.id } });
      const items: any[] = res.data?.data?.items || res.data?.data?.data || res.data?.data || [];
      const grouped: Record<string, AppointmentSchedule[]> = {};
      items.forEach((appt: any) => {
        const d = new Date(appt.scheduledDate || appt.scheduledAt || appt.createdAt || "");
        const date = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split("T")[0];
        if (!date || isNaN(d.getTime())) return;
        if (!grouped[date]) grouped[date] = [];
        grouped[date].push({
          _id: appt._id || appt.id || `appt-${Math.random().toString(36).substring(2, 9)}`,
          time: new Date(appt.scheduledDate || appt.scheduledAt || appt.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
          patientName: `${appt.petId?.name ?? "Thú cưng"} (${appt.petId?.species ?? ""})`,
          reason: appt.reason || appt.notes || "Làm đẹp (Grooming)",
          status: appt.status ?? "PENDING",
        });
      });
      return grouped;
    },
    enabled: !!user?.id,
  });

  // ── Query: Lịch sử đơn nghỉ phép ────────────────────────────────────────────
  const {
    data: leavesData = [],
    isLoading: loadingLeaves,
  } = useQuery<LeaveRequest[]>({
    queryKey: ["staff-leaves"],
    queryFn: async () => {
      const items = await fetchMyLeaveRequests();
      // Map về đúng interface mà LeaveHistoryTable cần (startDate/endDate)
      return items.map((item) => ({
        _id: item._id,
        startDate: item.startDate,
        endDate: item.endDate,
        reason: item.reason,
        status: item.status as "PENDING" | "APPROVED" | "REJECTED",
        createdAt: item.createdAt,
      }));
    },
  });

  // ── Mutation: Tạo đơn nghỉ phép ─────────────────────────────────────────────
  const leaveMutation = useMutation({
    mutationFn: async (data: { startDate: string; endDate: string; reason: string }) => {
      const idempotencyKey = generateIdempotencyKey();
      return submitLeaveRequest(
        {
          dateFrom: data.startDate,
          dateTo: data.endDate,
          reason: data.reason,
        },
        idempotencyKey
      );
    },
    onSuccess: (newLeave) => {
      // Optimistic: thêm vào cache mà không cần refetch
      queryClient.setQueryData<LeaveRequest[]>(["staff-leaves"], (old = []) => [
        {
          _id: newLeave._id,
          startDate: newLeave.startDate,
          endDate: newLeave.endDate,
          reason: newLeave.reason,
          status: newLeave.status as "PENDING" | "APPROVED" | "REJECTED",
          createdAt: newLeave.createdAt,
        },
        ...old,
      ]);
      toast.success("Đã gửi đơn xin nghỉ phép thành công.");
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ??
        err?.response?.data?.error ??
        "Gửi đơn thất bại. Vui lòng thử lại.";
      toast.error(msg);
    },
  });

  const handleLeaveSubmit = async (data: { startDate: string; endDate: string; reason: string }) => {
    await leaveMutation.mutateAsync(data);
    setShowModal(false);
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark text-foreground">
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-primary-dark/20 text-primary-dark dark:text-primary-light flex items-center justify-center text-2xl border border-primary-dark/30 shadow-sm">
            <FaCalendarDays />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
              Lịch làm việc &amp; Nghỉ phép
            </h1>
            <p className="text-sm text-foreground/50 mt-0.5">Quản lý ca trực, lịch hẹn Grooming và đơn xin nghỉ</p>
          </div>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary-dark text-white font-bold text-sm hover:brightness-110 shadow-lg transition-all active:scale-95"
        >
          <FaPlus /> Tạo đơn xin nghỉ phép
        </button>
      </div>

      {/* Area 1: Calendar View */}
      <section>
        {loadingSchedule ? (
          <div className="flex items-center justify-center py-20">
            <div className="h-8 w-8 rounded-full border-4 border-primary-dark border-t-transparent animate-spin" />
          </div>
        ) : (
          <ScheduleCalendar 
            data={scheduleData} 
            title="Ca làm đẹp ngày"
            emptyText="Không có ca làm đẹp nào."
          />
        )}
      </section>

      {/* Area 2: Leave History */}
      <section className="pt-4">
        <LeaveHistoryTable data={leavesData} loading={loadingLeaves} />
      </section>

      {/* Modal */}
      {showModal && (
        <LeaveRequestModal
          onClose={() => setShowModal(false)}
          onSubmit={handleLeaveSubmit}
        />
      )}
      </div>
    </div>
  );
}
