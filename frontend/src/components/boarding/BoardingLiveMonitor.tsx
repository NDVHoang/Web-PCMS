"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { boardingService } from "@/services/boarding.service";
import { paymentService } from "@/services/payment.service";
import BoardingListTable from "@/app/(with-navbar)/staff/boarding/components/BoardingListTable";

export default function BoardingLiveMonitor({ viewMode }: { viewMode: "ADMIN" | "STAFF" }) {
  const queryClient = useQueryClient();
  const [boardings, setBoardings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [selectedRoom, setSelectedRoom] = useState<any>(null);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{ type: 'CHECK_IN' | 'CHECK_OUT', room: any } | null>(null);

  // Daily Log Form
  const [logForm, setLogForm] = useState({
    temperatureCelsius: "",
    dietStatus: "FULL",
    activityLevel: "NORMAL",
    behavior: "",
    internalNotes: "",
  });
  const [logPhotos, setLogPhotos] = useState<FileList | null>(null);

  // Check-in / Check-out Forms
  const [checkInForm, setCheckInForm] = useState({
    initialHealthStatus: "",
  });
  const [checkOutForm, setCheckOutForm] = useState({
    earlyCheckOutReason: "",
    refundAmount: "",
  });

  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchBoardings();
  }, []);

  const fetchBoardings = async () => {
    setLoading(true);
    try {
      const data = await boardingService.getAllBookings({ limit: 100 });
      setBoardings(data);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi tải danh sách lưu chuồng");
    } finally {
      setLoading(false);
    }
  };

  const checkInMutation = useMutation({
    mutationFn: (data: { roomId: string; bookingId: string }) => boardingService.checkIn(data),
    onSuccess: () => {
      toast.success("Check-in thành công!");
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      fetchBoardings();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || "Lỗi Check-in");
    }
  });

  const checkOutMutation = useMutation({
    mutationFn: async (data: { roomId: string, earlyCheckOutReason?: string, refundAmount?: number, bookingId?: string }) => {
      const res = await boardingService.checkOut(data);
      // Gọi API cập nhật payment nếu có early check out
      if (data.earlyCheckOutReason || data.refundAmount) {
        try {
          if (data.bookingId) {
            await paymentService.recalculatePaymentByReference(data.bookingId);
          }
        } catch (e) {
          console.error("Lỗi cập nhật hóa đơn", e);
        }
      }
      return res;
    },
    onSuccess: () => {
      toast.success("Check-out thành công!");
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      fetchBoardings();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || "Lỗi Check-out");
    }
  });

  const handleCheckIn = (room: any) => {
    if (!room.bookingId && !room.id && !room._id) {
      toast.error("Không tìm thấy thông tin Booking chờ Check-in cho phòng này.");
      return;
    }
    setConfirmModal({ type: 'CHECK_IN', room });
  };

  const handleCheckOut = (room: any) => {
    setConfirmModal({ type: 'CHECK_OUT', room });
  };

  const confirmAction = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!confirmModal) return;
    const { type, room } = confirmModal;
    
    if (type === 'CHECK_IN') {
      checkInMutation.mutate({ roomId: room.roomId || room.id, bookingId: room.bookingId || room.id || room._id, ...checkInForm });
    } else if (type === 'CHECK_OUT') {
      const refundAmt = checkOutForm.refundAmount ? Number(checkOutForm.refundAmount) : undefined;
      checkOutMutation.mutate({ 
        roomId: room.roomId || room.id, 
        earlyCheckOutReason: checkOutForm.earlyCheckOutReason,
        refundAmount: refundAmt,
        bookingId: room.bookingId || room.id || room._id
      });
    }
    setConfirmModal(null);
  };

  const handleOpenLog = (room: any) => {
    if (!room.bookingId && !room.id && !room._id) {
      toast.error("Không tìm thấy thông tin Booking chờ lưu chuồng.");
      return;
    }
    setSelectedRoom(room);
    setLogForm({
      temperatureCelsius: "",
      dietStatus: "FULL",
      activityLevel: "NORMAL",
      behavior: "",
      internalNotes: "",
    });
    setLogPhotos(null);
    setIsLogModalOpen(true);
  };

  const submitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;
    if (!logForm.temperatureCelsius || isNaN(Number(logForm.temperatureCelsius))) {
      toast.error("Vui lòng nhập nhiệt độ hợp lệ");
      return;
    }

    setActionLoading(true);
    try {
      const formData = new FormData();
      formData.append("temperatureCelsius", logForm.temperatureCelsius);
      formData.append("dietStatus", logForm.dietStatus);
      formData.append("activityLevel", logForm.activityLevel);
      if (logForm.behavior) formData.append("behavior", logForm.behavior);
      if (logForm.internalNotes) formData.append("internalNotes", logForm.internalNotes);

      if (logPhotos) {
        Array.from(logPhotos).forEach((file) => {
          formData.append("photos", file);
        });
      }

      const bookingId = selectedRoom.bookingId || selectedRoom.id || selectedRoom._id;
      
      await boardingService.createDailyLog(bookingId, formData);
      toast.success("Ghi nhật ký thành công");
      setIsLogModalOpen(false);
      fetchBoardings();
    } catch (error: any) {
      const errors = error?.response?.data?.errors;
      const detail = errors && errors.length > 0 ? errors.map((e: any) => e.field + ': ' + e.reason).join(', ') : '';
      toast.error(detail || error?.response?.data?.message || "Lỗi ghi nhật ký");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div>
      <BoardingListTable 
        boardings={boardings} 
        loading={loading} 
        onCheckIn={(booking) => handleCheckIn({ roomId: booking.roomId, bookingId: booking.id || booking._id, roomNumber: booking.roomNumber, checkOut: booking.checkOut })} 
        onCheckOut={(booking) => handleCheckOut({ roomId: booking.roomId, roomNumber: booking.roomNumber, checkOut: booking.checkOut })} 
        onLog={handleOpenLog} 
      />

      {isLogModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="bg-[#112328] border border-gray-800 rounded-3xl shadow-xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200">
            <h2 className="text-2xl font-bold font-display mb-4 text-white">Ghi nhật ký chăm sóc</h2>
            <form onSubmit={submitLog} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Nhiệt độ cơ thể (°C) <span className="text-red-500">*</span></label>
                <input
                  type="number"
                  step="0.1"
                  required
                  className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white"
                  value={logForm.temperatureCelsius}
                  onChange={(e) => setLogForm({ ...logForm, temperatureCelsius: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Tình trạng ăn uống <span className="text-red-500">*</span></label>
                <select
                  className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white"
                  value={logForm.dietStatus}
                  onChange={(e) => setLogForm({ ...logForm, dietStatus: e.target.value })}
                >
                  <option value="FULL">Ăn hết (FULL)</option>
                  <option value="HALF">Ăn một nửa (HALF)</option>
                  <option value="POOR">Ăn kém (POOR)</option>
                  <option value="REFUSED">Bỏ ăn (REFUSED)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Mức độ hoạt động <span className="text-red-500">*</span></label>
                <select
                  className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white"
                  value={logForm.activityLevel}
                  onChange={(e) => setLogForm({ ...logForm, activityLevel: e.target.value })}
                >
                  <option value="ACTIVE">Năng động (ACTIVE)</option>
                  <option value="NORMAL">Bình thường (NORMAL)</option>
                  <option value="LETHARGIC">Lờ đờ/Mệt mỏi (LETHARGIC)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Tình trạng chung / Hành vi (Tùy chọn)</label>
                <textarea
                  className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white"
                  rows={2}
                  placeholder="Ví dụ: Mimi vui vẻ, quấn quýt..."
                  value={logForm.behavior}
                  onChange={(e) => setLogForm({ ...logForm, behavior: e.target.value })}
                ></textarea>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Ghi chú nội bộ (Tùy chọn)</label>
                <textarea
                  className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white"
                  rows={2}
                  placeholder="Ghi chú nội bộ về lượng thức ăn, đi vệ sinh..."
                  value={logForm.internalNotes}
                  onChange={(e) => setLogForm({ ...logForm, internalNotes: e.target.value })}
                ></textarea>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Hình ảnh đính kèm (Tùy chọn)</label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-teal-900 file:text-teal-400 hover:file:bg-teal-800"
                  onChange={(e) => setLogPhotos(e.target.files)}
                />
                <p className="text-xs text-gray-500 mt-1">Tối đa 5 ảnh, định dạng jpg, png, jpeg.</p>
              </div>
              
              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white font-bold rounded-xl transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50"
                >
                  {actionLoading ? "Đang xử lý..." : "Lưu Nhật ký"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="bg-[#112328] border border-gray-800 rounded-3xl shadow-xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200">
            <h2 className="text-2xl font-bold font-display mb-4 text-white">
              {confirmModal.type === 'CHECK_IN' ? 'Check-in Lưu chuồng' : 'Check-out Lưu chuồng'}
            </h2>
            <form onSubmit={confirmAction} className="space-y-4">
              <p className="text-gray-300">
                Xác nhận {confirmModal.type === 'CHECK_IN' ? 'nhận thú cưng vào' : 'trả thú cưng từ'} phòng <span className="font-bold text-teal-400">{confirmModal.room.roomNumber}</span>?
              </p>

              {confirmModal.type === 'CHECK_IN' && (
                <div>
                  <label className="block text-sm font-medium mb-1 text-gray-300">Ghi chú tình trạng thú cưng lúc nhận phòng (Tùy chọn)</label>
                  <textarea
                    className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white"
                    rows={3}
                    placeholder="Khỏe mạnh, vui vẻ..."
                    value={checkInForm.initialHealthStatus}
                    onChange={(e) => setCheckInForm({ ...checkInForm, initialHealthStatus: e.target.value })}
                  ></textarea>
                </div>
              )}

              {confirmModal.type === 'CHECK_OUT' && confirmModal.room.checkOut && new Date() < new Date(confirmModal.room.checkOut) && (
                <div className="bg-orange-500/10 border border-orange-500/50 p-4 rounded-xl space-y-3">
                  <p className="text-sm font-bold text-orange-400">
                    Cảnh báo: Khách hàng Check-out sớm hơn dự kiến ({new Date(confirmModal.room.checkOut).toLocaleDateString('vi-VN')})
                  </p>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-orange-300">Lý do Check-out sớm</label>
                    <input
                      type="text"
                      className="w-full border-2 border-orange-500/30 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-orange-500 outline-none text-white"
                      value={checkOutForm.earlyCheckOutReason}
                      onChange={(e) => setCheckOutForm({ ...checkOutForm, earlyCheckOutReason: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-orange-300">Số tiền hoàn lại (VND) (Tùy chọn)</label>
                    <input
                      type="number"
                      className="w-full border-2 border-orange-500/30 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-orange-500 outline-none text-white"
                      value={checkOutForm.refundAmount}
                      onChange={(e) => setCheckOutForm({ ...checkOutForm, refundAmount: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setConfirmModal(null)}
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white font-bold rounded-xl transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={checkInMutation.isPending || checkOutMutation.isPending}
                  className="flex-1 py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50"
                >
                  {(checkInMutation.isPending || checkOutMutation.isPending) ? "Đang xử lý..." : "Xác nhận"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
