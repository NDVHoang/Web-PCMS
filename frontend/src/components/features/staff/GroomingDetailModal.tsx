import React, { useState, useEffect } from "react";
import { appointmentService } from "@/services/appointment.service";
import { toast } from "sonner";
import {
  FaTimes, FaCut, FaDog, FaClipboardCheck, FaListAlt, FaCamera
} from "react-icons/fa";
import { getImageUrl } from "@/lib/utils";

function formatDate(isoString?: string) {
  if (!isoString) return "---";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "---";
  return d.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
}

export default function GroomingDetailModal({
  appointmentId,
  onClose,
}: {
  appointmentId: string;
  onClose: () => void;
}) {
  const [record, setRecord] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRecord() {
      try {
        const data = await appointmentService.getAppointmentById(appointmentId);
        setRecord(data);
      } catch (err) {
        toast.error("Không thể tải chi tiết dịch vụ Spa/Grooming");
      } finally {
        setLoading(false);
      }
    }
    loadRecord();
  }, [appointmentId]);

  return (
    <>
      <div className="fixed inset-0 z-[100] flex flex-col bg-gray-100 dark:bg-[#081a17] overflow-y-auto animate-in slide-in-from-bottom-10 duration-300">
        {/* Header Bar */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-[#134038] sticky top-0 bg-[#0d2b26] text-white shadow-sm z-10 px-8">
          <h3 className="text-2xl font-bold font-sans flex items-center gap-3 tracking-tight">
            <div className="p-2.5 bg-white/20 rounded-xl text-white">
              <FaCut className="w-6 h-6" />
            </div>
            Chi Tiết Dịch Vụ Grooming
          </h3>
          <button onClick={onClose} className="p-3 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors flex items-center gap-2 font-bold font-sans">
            <FaTimes className="w-6 h-6" /> Đóng
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#0d2b26] border-t-transparent" />
          </div>
        ) : !record ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500 font-sans">
            <FaCut className="text-5xl mb-4 opacity-30" />
            <p className="text-lg">Không tìm thấy thông tin dịch vụ.</p>
          </div>
        ) : (
          <div className="flex-1 w-full flex justify-center py-10 px-4">
            <div className="relative bg-[#fdfcf8] w-full max-w-4xl min-h-[800px] h-fit mb-10 shadow-[0_10px_40px_rgba(0,0,0,0.2)] rounded-sm border border-gray-300 flex flex-col">
              {/* Ribbon / Top Edge */}
              <div className="h-2 w-full bg-[#0d2b26]"></div>

              <div className="p-10 md:p-14 flex-1 font-serif text-gray-800">
                {/* Document Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b-2 border-[#0d2b26] pb-6 mb-8 gap-4">
                  <div>
                    <h1 className="text-3xl font-bold text-[#0d2b26] mb-1 font-sans uppercase tracking-tight">PHIẾU DỊCH VỤ SPA / GROOMING</h1>
                    <p className="text-sm text-gray-500 font-sans tracking-widest uppercase">Mã phiếu: {record._id.slice(-6).toUpperCase()}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-sans font-bold text-gray-500">NGÀY LÀM DỊCH VỤ</div>
                    <div className="text-lg font-bold font-sans uppercase text-[#0d2b26]">
                      {formatDate(record.scheduledDate || record.createdAt)}
                    </div>
                    {record.status === "COMPLETED" ? (
                      <span className="inline-block mt-2 px-3 py-1 bg-green-100 text-green-700 text-xs font-bold font-sans rounded-sm border border-green-200">ĐÃ HOÀN THÀNH</span>
                    ) : (
                      <span className="inline-block mt-2 px-3 py-1 bg-amber-100 text-amber-700 text-xs font-bold font-sans rounded-sm border border-amber-200">{record.status}</span>
                    )}
                  </div>
                </div>

                <div className="space-y-8">
                  {/* Section 1: Thông tin chung */}
                  <div>
                    <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide flex items-center gap-2">
                      <FaDog className="opacity-70" /> 1. Thông Tin Chung
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 font-sans text-sm">
                      <div><span className="text-gray-500 font-semibold block mb-0.5">Tên thú cưng:</span><span className="text-lg font-bold text-gray-900">{record.petId?.name || "---"}</span></div>
                      <div><span className="text-gray-500 font-semibold block mb-0.5">Loài:</span><span className="text-base text-gray-800">{record.petId?.species === "CAT" ? "Mèo (Cat)" : record.petId?.species === "DOG" ? "Chó (Dog)" : record.petId?.species || "---"}</span></div>
                      <div><span className="text-gray-500 font-semibold block mb-0.5">Chủ nuôi:</span><span className="text-base text-gray-800">{record.ownerId?.fullName || "---"}</span></div>
                      <div><span className="text-gray-500 font-semibold block mb-0.5">Số điện thoại:</span><span className="text-base text-gray-800">{record.ownerId?.phone || "---"}</span></div>
                      <div className="md:col-span-2"><span className="text-gray-500 font-semibold block mb-0.5">Nhân viên phụ trách:</span><span className="text-base font-bold text-[#0d2b26]">{record.staffId?.fullName || record.doctorId?.fullName || "---"}</span></div>
                      <div><span className="text-gray-500 font-semibold block mb-0.5">Giờ nhận thú (Check-in):</span><span className="text-base text-gray-800">{formatDate(record.arrivalTime)}</span></div>
                    </div>
                  </div>

                  {/* Section 2: Thông tin đánh giá trước Grooming */}
                  <div>
                    <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide flex items-center gap-2">
                      <FaClipboardCheck className="opacity-70" /> 2. Đánh Giá Trạng Thái
                    </h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-sans">
                      <div className="p-3 bg-gray-50 border border-gray-200 rounded-sm text-center">
                        <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1">Cân nặng</span>
                        <span className="text-lg font-bold text-[#0d2b26]">{record.weightKg ? `${record.weightKg} kg` : "---"}</span>
                      </div>
                      <div className="p-3 bg-gray-50 border border-gray-200 rounded-sm text-center flex-1 min-w-[200px]">
                        <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1">Tình trạng lông</span>
                        <span className="text-lg font-bold text-[#0d2b26]">{record.coatType || "Bình thường"}</span>
                      </div>
                    </div>
                    {record.arrivalNotes && (
                      <div className="mt-4 font-sans text-sm">
                        <span className="text-gray-500 font-semibold block mb-1 uppercase tracking-wider text-xs">Ghi chú lúc nhận:</span>
                        <p className="text-base text-gray-800 leading-relaxed whitespace-pre-wrap bg-gray-50 p-3 rounded-sm border border-gray-200">{record.arrivalNotes}</p>
                      </div>
                    )}
                  </div>

                  {/* Section 3: Dịch vụ đã sử dụng */}
                  <div>
                    <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide flex items-center gap-2">
                      <FaListAlt className="opacity-70" /> 3. Dịch Vụ Cung Cấp
                    </h2>
                    {(!record.selectedServices || record.selectedServices.length === 0) ? (
                      <p className="text-sm italic text-gray-500 font-sans">Không có thông tin dịch vụ chi tiết.</p>
                    ) : (
                      <div className="border border-gray-300 rounded-sm overflow-hidden font-sans">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-[#0d2b26]/5 text-[#0d2b26] text-xs uppercase font-bold border-b border-gray-300">
                            <tr>
                              <th className="px-4 py-3 border-r border-gray-200">Tên dịch vụ</th>
                              <th className="px-4 py-3 border-r border-gray-200">Phân loại</th>
                              <th className="px-4 py-3 border-r border-gray-200 text-center">Thời gian (phút)</th>
                              <th className="px-4 py-3 text-right">Đơn giá</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 bg-white">
                            {record.selectedServices.map((srv: any, idx: number) => (
                              <tr key={idx}>
                                <td className="px-4 py-3 font-bold text-gray-900 border-r border-gray-200">{srv.serviceName}</td>
                                <td className="px-4 py-3 text-gray-700 border-r border-gray-200">{srv.category}</td>
                                <td className="px-4 py-3 text-center text-gray-700 border-r border-gray-200">{srv.durationMinutes + (srv.extraMinutes || 0)}</td>
                                <td className="px-4 py-3 text-right font-bold text-[#0d2b26]">{formatCurrency(srv.priceSnapshot)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Section 4: Nhật ký tiến độ */}
                  <div>
                    <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide flex items-center gap-2">
                      <FaCamera className="opacity-70" /> 4. Nhật Ký Tiến Độ
                    </h2>
                    {(!record.progressLog || record.progressLog.length === 0) ? (
                      <p className="text-sm italic text-gray-500 font-sans">Chưa có cập nhật tiến độ nào.</p>
                    ) : (
                      <div className="space-y-4 font-sans">
                        {record.progressLog.map((log: any, idx: number) => (
                          <div key={idx} className="p-4 bg-gray-50 border border-gray-200 rounded-sm relative">
                            <div className="flex justify-between items-start mb-2">
                              <span className="font-bold text-[#0d2b26]">{log.stepName}</span>
                              <span className="text-xs text-gray-500 font-medium bg-white px-2 py-1 rounded border border-gray-200">{formatDate(log.completedAt)}</span>
                            </div>
                            {log.notes && (
                              <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed mb-3">{log.notes}</p>
                            )}
                            {log.photos && log.photos.length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-2">
                                {log.photos.map((photo: string, pIdx: number) => (
                                  <img key={pIdx} src={getImageUrl(photo)} alt="Progress" className="w-20 h-20 object-cover rounded-sm border border-gray-300" />
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Signature Area */}
                <div className="mt-16 pt-8 border-t border-gray-200 grid grid-cols-2 gap-8 font-sans">
                  <div className="text-center">
                    <p className="font-bold text-sm text-gray-500 uppercase mb-16 tracking-wider">CHỮ KÝ KHÁCH HÀNG</p>
                    <p className="font-semibold text-gray-800">{record.ownerId?.fullName || ""}</p>
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-sm text-[#0d2b26] uppercase mb-16 tracking-wider">NHÂN VIÊN THỰC HIỆN</p>
                    <p className="font-bold text-lg text-[#0d2b26]">{record.staffId?.fullName || record.doctorId?.fullName || ""}</p>
                  </div>
                </div>

              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
