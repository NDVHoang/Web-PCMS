"use client";

import React, { useState } from "react";
import { FaTimes, FaCalendarPlus, FaPaperPlane } from "react-icons/fa";
import { toast } from "sonner";

interface LeaveRequestModalProps {
  onClose: () => void;
  onSubmit: (data: { startDate: string; endDate: string; reason: string }) => Promise<void>;
}

export default function LeaveRequestModal({ onClose, onSubmit }: LeaveRequestModalProps) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason.trim()) {
      toast.error("Vui lòng điền đầy đủ thông tin.");
      return;
    }
    
    if (new Date(startDate) > new Date(endDate)) {
      toast.error("Ngày kết thúc không được trước ngày bắt đầu.");
      return;
    }

    setLoading(true);
    try {
      await onSubmit({ startDate, endDate, reason });
      toast.success("Đã gửi đơn xin nghỉ phép thành công.");
      onClose();
    } catch (error) {
      toast.error("Có lỗi xảy ra khi gửi đơn.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      
      {/* Modal Content */}
      <div className="relative w-full max-w-lg bg-secondary-light dark:bg-secondary-dark rounded-3xl shadow-2xl overflow-hidden animate-slide-up border border-neutral-light dark:border-neutral-dark/60">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-neutral-light dark:border-neutral-dark/60 bg-white/50 dark:bg-background-dark/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-dark/20 text-primary-dark dark:text-primary-light flex items-center justify-center text-lg">
              <FaCalendarPlus />
            </div>
            <h2 className="text-xl font-extrabold text-foreground tracking-tight">Tạo đơn nghỉ phép</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-foreground/50 hover:bg-neutral-light dark:hover:bg-neutral-dark/50 hover:text-foreground transition-all"
          >
            <FaTimes />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wide text-foreground/60">Từ ngày</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-neutral-light dark:border-neutral-dark/60 bg-white dark:bg-background-dark/50 px-4 py-3 text-sm outline-none focus:border-primary-dark focus:ring-1 focus:ring-primary-dark transition-all text-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wide text-foreground/60">Đến ngày</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-neutral-light dark:border-neutral-dark/60 bg-white dark:bg-background-dark/50 px-4 py-3 text-sm outline-none focus:border-primary-dark focus:ring-1 focus:ring-primary-dark transition-all text-foreground"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wide text-foreground/60">Lý do nghỉ phép</label>
            <textarea
              required
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Nhập chi tiết lý do xin nghỉ..."
              className="w-full rounded-xl border border-neutral-light dark:border-neutral-dark/60 bg-white dark:bg-background-dark/50 px-4 py-3 text-sm outline-none focus:border-primary-dark focus:ring-1 focus:ring-primary-dark transition-all text-foreground placeholder:text-foreground/30 resize-none"
            />
          </div>

          {/* Footer actions */}
          <div className="pt-4 flex items-center justify-end gap-3 border-t border-neutral-light dark:border-neutral-dark/60">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl text-sm font-bold text-foreground/60 hover:bg-neutral-light dark:hover:bg-neutral-dark/50 transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-8 py-2.5 rounded-xl bg-primary-dark text-white text-sm font-bold hover:brightness-110 transition-all shadow-md disabled:opacity-70"
            >
              {loading ? (
                <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <FaPaperPlane />
              )}
              Gửi đơn
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
