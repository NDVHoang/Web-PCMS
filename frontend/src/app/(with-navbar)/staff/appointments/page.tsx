"use client";

import { useEffect, useState } from "react";
import { format, isToday, isTomorrow } from "date-fns";
import { toast } from "sonner";
import { appointmentService } from "@/services/appointment.service";
import AppointmentsToolbar from "./components/AppointmentsToolbar";
import AppointmentsTabs, { AppointmentTabType } from "./components/AppointmentsTabs";
import AppointmentsTable from "./components/AppointmentsTable";
import MedicalRecordDetailModal from "@/components/features/doctor/MedicalRecordDetailModal";
import GroomingDetailModal from "@/components/features/staff/GroomingDetailModal";
import { FaCamera } from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";

export default function StaffAppointmentsPage() {
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters state
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("today");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [activeTab, setActiveTab] = useState<AppointmentTabType>("ALL");

  // Modals state
  const [isCheckInModalOpen, setIsCheckInModalOpen] = useState(false);
  const [isProgressModalOpen, setIsProgressModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [selectedAppointmentForCancel, setSelectedAppointmentForCancel] = useState<any>(null);
  const [selectedMedicalRecordId, setSelectedMedicalRecordId] = useState<string | null>(null);
  const [selectedGroomingRecordId, setSelectedGroomingRecordId] = useState<string | null>(null);

  // Form states
  const [checkInForm, setCheckInForm] = useState({
    actualWeightKg: "",
    temperatureCelsius: "",
    arrivalNotes: "",
  });
  const [progressForm, setProgressForm] = useState({
    stepName: "",
    notes: "",
  });
  const [photos, setPhotos] = useState<FileList | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const data = await appointmentService.getAppointments({ limit: 100 });
      
      setAppointments(data);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi tải danh sách lịch hẹn");
    } finally {
      setLoading(false);
    }
  };

  // Filter & Sort Logic
  const filteredAppointments = appointments.filter((apt) => {
    // Search
    const searchLower = searchTerm.toLowerCase();
    const petName = apt.petId?.name?.toLowerCase() || "";
    const ownerName = apt.ownerId?.fullName?.toLowerCase() || "";
    const ownerPhone = apt.ownerId?.phone?.toLowerCase() || "";
    if (searchTerm && !petName.includes(searchLower) && !ownerName.includes(searchLower) && !ownerPhone.includes(searchLower)) {
      return false;
    }

    // Date
    if (dateFilter !== "all" && apt.scheduledDate) {
      const aptDate = new Date(apt.scheduledDate);
      if (dateFilter === "today" && !isToday(aptDate)) return false;
      if (dateFilter === "tomorrow" && !isTomorrow(aptDate)) return false;
    }

    // Service Type
    if (serviceFilter !== "all" && apt.appointmentType !== serviceFilter) return false;

    // Tabs
    if (activeTab === "PENDING" && apt.status !== "PENDING") return false;
    if (activeTab === "CONFIRMED" && apt.status !== "SCHEDULED") return false; // SCHEDULED is mapped to Chờ Check-in
    if (activeTab === "COMPLETED" && apt.status !== "COMPLETED") return false;

    return true;
  }).sort((a, b) => {
    const timeA = new Date(`${a.scheduledDate || "1970-01-01"}T${a.scheduledTime || "00:00"}`).getTime();
    const timeB = new Date(`${b.scheduledDate || "1970-01-01"}T${b.scheduledTime || "00:00"}`).getTime();
    return timeA - timeB; // Sắp xếp tăng dần (sáng -> chiều)
  });


  // Actions
  const handleOpenCheckIn = (apt: any) => {
    setSelectedAppointment(apt);
    setCheckInForm({
      actualWeightKg: apt.weightKg?.toString() || "",
      temperatureCelsius: "",
      arrivalNotes: "",
    });
    setIsCheckInModalOpen(true);
  };

  const handleOpenProgress = (apt: any) => {
    setSelectedAppointment(apt);
    setProgressForm({ stepName: "", notes: "" });
    setPhotos(null);
    setIsProgressModalOpen(true);
  };

  const handleApprove = async (id: string) => {
    // Lời gọi API giả định:
    // await api.patch(`/appointments/${id}/status`, { status: "SCHEDULED" });
    toast.success(`Đã duyệt lịch hẹn #${id.substring(0, 8)}`);
    fetchAppointments();
  };

  const handleReject = async (id: string) => {
    // Lời gọi API giả định:
    // await api.patch(`/appointments/${id}/status`, { status: "CANCELLED" });
    toast.success(`Đã từ chối lịch hẹn #${id.substring(0, 8)}`);
    fetchAppointments();
  };

  const handleViewDetails = (apt: any) => {
    if (apt.appointmentType === "MEDICAL") {
      setSelectedMedicalRecordId(apt.id || apt._id);
    } else if (apt.appointmentType === "GROOMING") {
      setSelectedGroomingRecordId(apt.id || apt._id);
    } else {
      toast.info("Tính năng xem chi tiết đang được phát triển cho loại lịch hẹn này.");
    }
  };

  const handleCancelClick = (apt: any) => {
    setSelectedAppointmentForCancel(apt);
    setCancelReason("");
    setIsCancelModalOpen(true);
  };

  const handleCancelSubmit = async () => {
    if (!selectedAppointmentForCancel || !cancelReason.trim()) return;
    setIsCanceling(true);
    try {
      const aptId = selectedAppointmentForCancel.id || selectedAppointmentForCancel._id;
      await appointmentService.cancelAppointmentByStaff(aptId, cancelReason);
      toast.success("Đã hủy lịch hẹn.");
      setIsCancelModalOpen(false);
      setSelectedAppointmentForCancel(null);
      fetchAppointments();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Có lỗi xảy ra khi hủy lịch.");
    } finally {
      setIsCanceling(false);
    }
  };

  // Submit Modals
  const submitCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppointment) return;
    setActionLoading(true);
    try {
      await appointmentService.checkInAppointment(selectedAppointment.id || selectedAppointment._id, {
        actualWeightKg: checkInForm.actualWeightKg ? Number(checkInForm.actualWeightKg) : undefined,
        temperatureCelsius: checkInForm.temperatureCelsius ? Number(checkInForm.temperatureCelsius) : undefined,
        arrivalNotes: checkInForm.arrivalNotes || undefined,
      });
      toast.success("Check-in thành công");
      setIsCheckInModalOpen(false);
      fetchAppointments();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi khi Check-in");
    } finally {
      setActionLoading(false);
    }
  };

  const submitProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppointment) return;
    if (!progressForm.stepName) {
      toast.error("Vui lòng nhập tên bước thực hiện");
      return;
    }

    setActionLoading(true);
    try {
      const formData = new FormData();
      formData.append("stepName", progressForm.stepName);
      if (progressForm.notes) {
        formData.append("notes", progressForm.notes);
      }
      if (photos) {
        Array.from(photos).forEach((file) => {
          formData.append("photos", file);
        });
      }

      await appointmentService.addProgressLog(selectedAppointment.id || selectedAppointment._id, formData);
      toast.success("Cập nhật tiến độ thành công");
      setIsProgressModalOpen(false);
      fetchAppointments();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi cập nhật tiến độ");
    } finally {
      setActionLoading(false);
    }
  };


  return (
    <div className="bg-[#0b171c] min-h-screen text-gray-200">
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-display font-bold text-white">
          Quản lý Lịch hẹn & Check-in
        </h1>
      </div>

      <AppointmentsToolbar
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        dateFilter={dateFilter}
        setDateFilter={setDateFilter}
        serviceFilter={serviceFilter}
        setServiceFilter={setServiceFilter}
      />

      <AppointmentsTabs
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      <AppointmentsTable
        appointments={filteredAppointments}
        loading={loading}
        onCheckIn={handleOpenCheckIn}
        onApprove={handleApprove}
        onReject={handleReject}
        onViewDetails={handleViewDetails}
        onProgressUpdate={handleOpenProgress}
        onCancelClick={handleCancelClick}
      />

      {/* Modal Check-in */}
      {isCheckInModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-sm">
          <div className="bg-[#112328] border border-gray-800 rounded-3xl shadow-xl w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-4 sm:p-6 animate-in zoom-in-95 duration-200">
            <h2 className="text-2xl font-bold font-display mb-4 text-white">Check-in Lịch hẹn</h2>
            <form onSubmit={submitCheckIn} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Cân nặng thực tế (Kg) (Tùy chọn)</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white"
                  value={checkInForm.actualWeightKg}
                  onChange={(e) => setCheckInForm({ ...checkInForm, actualWeightKg: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Nhiệt độ cơ thể (°C) (Tùy chọn)</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white"
                  value={checkInForm.temperatureCelsius}
                  onChange={(e) => setCheckInForm({ ...checkInForm, temperatureCelsius: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Ghi chú lúc đến (Tùy chọn)</label>
                <textarea
                  className="w-full border-2 border-gray-700 rounded-xl px-4 py-2 bg-[#0b171c] focus:border-teal-500 outline-none text-white"
                  rows={3}
                  value={checkInForm.arrivalNotes}
                  onChange={(e) => setCheckInForm({ ...checkInForm, arrivalNotes: e.target.value })}
                ></textarea>
              </div>
              
              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setIsCheckInModalOpen(false)}
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white font-bold rounded-xl transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50"
                >
                  {actionLoading ? "Đang xử lý..." : "Xác nhận Check-in"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Progress Log */}
      {isProgressModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="bg-[#132a30] border border-teal-900/50 rounded-3xl shadow-2xl shadow-teal-900/20 w-full max-w-md p-7 animate-in zoom-in-95 duration-200">
            <h2 className="text-2xl font-bold font-display mb-6 text-white flex items-center gap-2">
              <span className="p-2 bg-teal-500/20 rounded-lg text-teal-400"><FaCamera /></span>
              Cập nhật Tiến độ Spa
            </h2>
            <form onSubmit={submitProgress} className="space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-teal-50">Tên bước thực hiện <span className="text-red-400">*</span></label>
                <input
                  type="text"
                  required
                  placeholder="VD: Tắm xong, Đang sấy khô..."
                  className="w-full border-2 border-teal-900/60 rounded-xl px-4 py-3 bg-[#0c1a1e] focus:border-teal-400 focus:ring-1 focus:ring-teal-400/50 outline-none text-white placeholder:text-gray-500 transition-all"
                  value={progressForm.stepName}
                  onChange={(e) => setProgressForm({ ...progressForm, stepName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-teal-50">Ghi chú (Tùy chọn)</label>
                <textarea
                  className="w-full border-2 border-teal-900/60 rounded-xl px-4 py-3 bg-[#0c1a1e] focus:border-teal-400 focus:ring-1 focus:ring-teal-400/50 outline-none text-white placeholder:text-gray-500 transition-all"
                  rows={2}
                  placeholder="Nhập ghi chú thêm nếu có..."
                  value={progressForm.notes}
                  onChange={(e) => setProgressForm({ ...progressForm, notes: e.target.value })}
                ></textarea>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-teal-50">Hình ảnh đính kèm (Tùy chọn)</label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="w-full border-2 border-teal-900/60 rounded-xl px-4 py-3 bg-[#0c1a1e] focus:border-teal-400 focus:ring-1 focus:ring-teal-400/50 outline-none text-white file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-bold file:bg-teal-500 file:text-white hover:file:bg-teal-400 transition-all cursor-pointer"
                  onChange={(e) => setPhotos(e.target.files)}
                />
                <p className="text-xs text-teal-200/50 mt-2">Tối đa 5 ảnh, định dạng jpg, png, jpeg.</p>
              </div>
              
              <div className="flex gap-4 pt-4 mt-2 border-t border-teal-900/30">
                <button
                  type="button"
                  onClick={() => setIsProgressModalOpen(false)}
                  className="flex-1 py-3.5 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-all shadow-md active:scale-95"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-3.5 bg-teal-500 hover:bg-teal-400 text-white font-bold rounded-xl transition-all shadow-lg shadow-teal-500/30 disabled:opacity-50 active:scale-95"
                >
                  {actionLoading ? "Đang xử lý..." : "Lưu Nhật ký"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {selectedMedicalRecordId && (
        <MedicalRecordDetailModal
          appointmentId={selectedMedicalRecordId}
          onClose={() => setSelectedMedicalRecordId(null)}
        />
      )}
      {selectedGroomingRecordId && (
        <GroomingDetailModal
          appointmentId={selectedGroomingRecordId}
          onClose={() => setSelectedGroomingRecordId(null)}
        />
      )}

      {/* Cancel Modal */}
      <AnimatePresence>
        {isCancelModalOpen && selectedAppointmentForCancel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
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
                    Bạn đang chuẩn bị hủy lịch khám cho thú cưng <strong>{selectedAppointmentForCancel.petId?.name || "N/A"}</strong>. Hệ thống sẽ tự động gửi thông báo cho Chủ nuôi. Hành động này không thể hoàn tác.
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
                    onClick={handleCancelSubmit}
                    disabled={isCanceling || !cancelReason.trim()}
                    className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/50 rounded-xl font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isCanceling ? (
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
