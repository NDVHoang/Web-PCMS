"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchDoctorQueue, updateAppointmentStatus, fetchPastMedicalRecords, cancelAppointmentByDoctor } from "@/services/doctorApi";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import { FaPlay, FaHistory, FaUserMinus, FaTimes, FaPaw, FaInfoCircle, FaCopy, FaTrashAlt } from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function DoctorQueuePage() {
  const { user } = useAuthStore();
  const doctorId = user?.id || (user as any)?._id || "";
  const tzOffset = new Date().getTimezoneOffset() * 60000;
  const todayStr = new Date(Date.now() - tzOffset).toISOString().split("T")[0];
  const queryClient = useQueryClient();
  const router = useRouter();

  const [selectedPetForHistory, setSelectedPetForHistory] = useState<string | null>(null);
  const [selectedApptForNoShow, setSelectedApptForNoShow] = useState<string | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [selectedAppointmentForCancel, setSelectedAppointmentForCancel] = useState<any>(null);

  const { data: queue, isLoading, isError, refetch } = useQuery({
    queryKey: ["doctorQueue", doctorId, todayStr],
    queryFn: () => fetchDoctorQueue(doctorId, todayStr),
    enabled: !!doctorId,
    refetchInterval: 10000, // Polling 10s
  });

  const { data: pastRecords, isFetching: historyFetching } = useQuery({
    queryKey: ["pastRecords", selectedPetForHistory],
    queryFn: () => fetchPastMedicalRecords(selectedPetForHistory!),
    enabled: !!selectedPetForHistory,
  });

  const startMutation = useMutation({
    mutationFn: (id: string) => updateAppointmentStatus(id, "IN_PROGRESS"),
    onSuccess: (_, id) => {
      toast.success("Đã bắt đầu ca khám!");
      router.push(`/doctor/medical-record/${id}`);
    },
    onError: () => {
      toast.error("Không thể bắt đầu ca khám. Vui lòng thử lại.");
    },
  });

  const noShowMutation = useMutation({
    mutationFn: (id: string) => updateAppointmentStatus(id, "NO_SHOW"),
    onSuccess: () => {
      toast.success("Đã cập nhật: Khách không đến.");
      setSelectedApptForNoShow(null);
      queryClient.invalidateQueries({ queryKey: ["doctorQueue", doctorId, todayStr] });
    },
    onError: () => {
      toast.error("Lỗi khi cập nhật trạng thái. Vui lòng thử lại.");
    },
  });
  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelAppointmentByDoctor(id, reason),
    onSuccess: () => {
      toast.success("Đã hủy lịch khám.");
      setIsCancelModalOpen(false);
      setCancelReason("");
      setSelectedAppointmentForCancel(null);
      queryClient.invalidateQueries({ queryKey: ["doctorQueue", doctorId, todayStr] });
    },
    onError: () => toast.error("Có lỗi xảy ra khi hủy lịch."),
  });

  const handleStart = (id: string) => {
    startMutation.mutate(id);
  };

  const handleNoShowConfirm = () => {
    if (selectedApptForNoShow) {
      noShowMutation.mutate(selectedApptForNoShow);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Đã copy mã cuộc hẹn");
  };

  return (
    <div className="min-h-screen bg-[#0b171c] text-gray-100">
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8">
        <h1 className="text-2xl font-extrabold tracking-tight">Hàng đợi khám</h1>
        <p className="text-sm text-gray-400 mt-1">Danh sách thú cưng đang chờ khám tại phòng của bạn</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse bg-[#112328] border border-teal-900/50 rounded-2xl p-6 flex flex-col md:flex-row gap-6 shadow-sm">
              <div className="w-16 h-16 bg-teal-900/20 rounded-full" />
              <div className="flex-1 space-y-3">
                <div className="h-4 bg-teal-900/20 rounded w-1/4" />
                <div className="h-3 bg-teal-900/20 rounded w-1/2" />
                <div className="h-3 bg-teal-900/20 rounded w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div role="alert">
          Không tải được hàng đợi. <button className="underline" onClick={() => refetch()}>Tải lại</button>
        </div>
      ) : queue?.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-[#112328] rounded-2xl border border-teal-900/50 shadow-sm">
          <FaPaw className="text-6xl text-[#0d9488]/30 mb-4" />
          <p className="text-lg font-medium text-gray-300">Hàng đợi trống</p>
          <p className="text-sm text-gray-500 mt-1">Không có ca khám nào đang chờ.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {queue?.map((appt) => (
            <div key={appt._id} className="bg-[#112328] rounded-2xl p-6 flex flex-col xl:flex-row gap-6 items-start xl:items-center shadow-md border border-teal-900/50 hover:border-[#0d9488] transition-colors relative">
              
              {/* Queue Number */}
              <div className="absolute top-4 left-4 bg-[#0d9488]/20 text-[#0d9488] px-3 py-1 rounded-full text-sm font-black border border-[#0d9488]/30">
                # {appt.queueNumber || "..."}
              </div>

              <div className="flex-1 flex gap-5 mt-8 xl:mt-0 ml-0 xl:ml-12 w-full">
                <div className="h-16 w-16 bg-[#0d9488]/20 rounded-full flex items-center justify-center text-3xl shadow-inner shrink-0">
                  {appt.pet.species === "CAT" ? "🐱" : appt.pet.species === "DOG" ? "🐶" : "🐾"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-xl font-bold text-gray-100 truncate">{appt.pet.name}</h2>
                    {appt.status === "IN_PROGRESS" && (
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-[#0d9488]/20 text-[#0d9488] border border-[#0d9488]/30 rounded-full">
                        Đang khám
                      </span>
                    )}
                    <button 
                      onClick={() => copyToClipboard(appt._id.slice(-6).toUpperCase())}
                      className="flex items-center gap-1 text-xs font-mono text-gray-400 hover:text-gray-200 transition-colors bg-[#0b171c] px-2 py-1 rounded border border-gray-700"
                    >
                      #APT-{appt._id.slice(-6).toUpperCase()} <FaCopy />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                    <div className="space-y-1">
                      <p className="text-sm text-gray-400">
                        <span className="text-gray-500">Loài: </span> 
                        {appt.pet.species === "CAT" ? "Mèo" : appt.pet.species === "DOG" ? "Chó" : appt.pet.species} - {appt.pet.breed}
                      </p>
                      <p className="text-sm text-gray-400">
                        <span className="text-gray-500">Tuổi/Cân nặng: </span> 
                        {appt.pet.ageYears} tuổi - {appt.pet.weightKg} kg
                      </p>
                    </div>
                    <div className="space-y-1 border-l-0 md:border-l border-teal-900/30 md:pl-4">
                      <p className="text-sm text-gray-400">
                        <span className="text-gray-500">Chủ nuôi: </span> 
                        <span className="font-medium text-gray-300">{appt.owner.fullName}</span>
                      </p>
                      <p className="text-sm text-gray-400">
                        <span className="text-gray-500">SĐT: </span> 
                        {appt.owner.phone}
                      </p>
                    </div>
                  </div>

                  <div className="text-sm text-gray-300 mt-4 bg-[#0b171c] p-3 rounded-lg border border-teal-900/30">
                    <span className="font-semibold text-[#0d9488]">Triệu chứng lâm sàng sơ bộ: </span> 
                    {appt.reason || "Không có ghi chú"}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-start xl:items-end gap-4 w-full xl:w-auto mt-4 xl:mt-0 shrink-0">
                <div className="text-left xl:text-right w-full">
                  <p className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-1">Thời gian hẹn</p>
                  <p className="text-2xl font-extrabold text-[#0d9488]">{formatTime(appt.scheduledAt)}</p>
                </div>
                
                <div className="flex flex-wrap xl:flex-nowrap gap-3 w-full justify-start xl:justify-end">
                  <button
                    onClick={() => {
                      setSelectedAppointmentForCancel(appt);
                      setIsCancelModalOpen(true);
                    }}
                    disabled={startMutation.isPending || noShowMutation.isPending || cancelMutation.isPending}
                    className="flex-1 xl:flex-none flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-orange-500 border border-orange-500/50 rounded-xl hover:bg-orange-500/10 disabled:opacity-50 transition-colors"
                  >
                    <FaTrashAlt /> Hủy lịch
                  </button>
                  
                  <button
                    onClick={() => setSelectedApptForNoShow(appt._id)}
                    disabled={startMutation.isPending || noShowMutation.isPending || cancelMutation.isPending}
                    className="flex-1 xl:flex-none flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-red-500 border border-red-500/50 rounded-xl hover:bg-red-500/10 disabled:opacity-50 transition-colors"
                  >
                    <FaUserMinus /> Vắng mặt
                  </button>
                  
                  <button
                    onClick={() => setSelectedPetForHistory(appt.pet._id)}
                    className="flex-1 xl:flex-none flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-gray-300 border border-gray-600 rounded-xl hover:bg-gray-800 transition-colors"
                  >
                    <FaHistory /> Hồ sơ lịch sử
                  </button>

                  <button
                    onClick={() => handleStart(appt._id)}
                    disabled={startMutation.isPending}
                    className="flex-1 xl:flex-none flex items-center justify-center gap-2 px-6 py-2 text-sm font-bold bg-[#0d9488] text-white rounded-xl hover:bg-teal-600 disabled:opacity-70 transition-all shadow-lg shadow-[#0d9488]/20"
                  >
                    {startMutation.isPending && startMutation.variables === appt._id ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <FaPlay />
                    )}
                    Bắt đầu khám
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* No Show Modal */}
      {selectedApptForNoShow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 animate-fade-in">
          <div className="bg-[#112328] rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-teal-900/50">
            <h3 className="text-xl font-bold text-gray-100 mb-3">Xác nhận vắng mặt</h3>
            <p className="text-gray-400 mb-6">Khách hàng không có mặt tại phòng khám? Trạng thái sẽ được cập nhật và bạn không thể hoàn tác thao tác này.</p>
            <div className="flex gap-3 justify-end">
              <button 
                onClick={() => setSelectedApptForNoShow(null)}
                disabled={noShowMutation.isPending}
                className="px-4 py-2 text-sm font-semibold rounded-xl text-gray-300 border border-gray-600 hover:bg-gray-800 transition-colors"
              >
                Hủy
              </button>
              <button 
                onClick={handleNoShowConfirm}
                disabled={noShowMutation.isPending}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-red-500 text-white hover:bg-red-600 transition-colors flex items-center gap-2 shadow-lg shadow-red-500/20"
              >
                {noShowMutation.isPending && <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {selectedPetForHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 animate-fade-in" onClick={() => setSelectedPetForHistory(null)}>
          <div className="bg-[#112328] border border-teal-900/50 rounded-2xl p-6 max-w-2xl w-full max-h-[80vh] flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5 pb-4 border-b border-teal-900/50">
              <h3 className="text-xl font-bold flex items-center gap-2 text-gray-100">
                <FaHistory className="text-[#0d9488]" /> Lịch sử khám bệnh
              </h3>
              <button onClick={() => setSelectedPetForHistory(null)} className="text-gray-500 hover:text-gray-300 text-xl transition-colors">
                <FaTimes />
              </button>
            </div>
            
            <div className="overflow-y-auto flex-1 pr-2 custom-scrollbar">
              {historyFetching ? (
                <div className="flex justify-center py-10">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#0d9488] border-t-transparent" />
                </div>
              ) : !pastRecords || pastRecords.length === 0 ? (
                <div className="text-center py-10 text-gray-500 flex flex-col items-center">
                  <FaInfoCircle className="text-4xl mb-3 opacity-50" />
                  <p>Bé chưa có lịch sử khám bệnh nào.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pastRecords.map(record => (
                    <div key={record._id} className="bg-[#0b171c] p-5 rounded-xl border border-teal-900/30 shadow-sm">
                      <div className="flex flex-wrap justify-between items-start mb-3 gap-2">
                        <span className="font-bold text-[#0d9488] text-lg">
                          Ngày khám: {new Date(record.date).toLocaleDateString("vi-VN")}
                        </span>
                        <span className="text-xs font-medium px-2 py-1 bg-[#112328] rounded border border-gray-700 text-gray-300">
                          Bác sĩ: {record.doctorName}
                        </span>
                      </div>
                      <div className="space-y-2 text-sm text-gray-300">
                        <p className="bg-[#112328] p-3 rounded border border-teal-900/20">
                          <span className="font-semibold text-gray-400 block mb-1">Chẩn đoán:</span> 
                          {record.diagnosis || "Chưa có chẩn đoán"}
                        </p>
                        <p className="bg-[#112328] p-3 rounded border border-teal-900/20">
                          <span className="font-semibold text-gray-400 block mb-1">Ghi chú lâm sàng:</span> 
                          {record.notes || "Không có ghi chú"}
                        </p>
                        {record.prescriptions && record.prescriptions.length > 0 && (
                          <div className="bg-[#112328] p-3 rounded border border-teal-900/20">
                            <span className="font-semibold text-gray-400 block mb-2">Đơn thuốc cũ:</span>
                            <ul className="list-disc list-inside space-y-1 pl-1">
                              {record.prescriptions.map((p, idx) => (
                                <li key={idx} className="text-gray-300">
                                  <span className="font-medium text-gray-200">{p.medicineName}</span> - {p.dosage} x {p.durationDays} ngày
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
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
