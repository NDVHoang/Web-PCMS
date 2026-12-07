import React, { useState, useEffect } from "react";
import type { MedicalRecord } from "@/types/doctor";
import { fetchMedicalRecordDetailByAppointment, fetchMedicalRecordById } from "@/services/doctorApi";
import { toast } from "sonner";
import {
  FaTimes, FaFileAlt, FaCat, FaDog, FaUserMd, FaExclamationTriangle,
  FaStethoscope, FaHeartbeat, FaWeight, FaThermometerHalf, FaWind,
  FaFlask, FaPills, FaCalendarAlt, FaFilePdf, FaImage, FaPlus
} from "react-icons/fa";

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

export default function MedicalRecordDetailModal({
  appointmentId,
  recordId,
  onClose,
}: {
  appointmentId?: string;
  recordId?: string;
  onClose: () => void;
}) {
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAddingAddendum, setIsAddingAddendum] = useState(false);
  const [addendumContent, setAddendumContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function loadRecord() {
      try {
        let data = null;
        if (recordId) {
          data = await fetchMedicalRecordById(recordId);
        } else if (appointmentId) {
          data = await fetchMedicalRecordDetailByAppointment(appointmentId);
        }
        setRecord(data);
      } catch (err) {
        toast.error("Không thể tải chi tiết bệnh án");
      } finally {
        setLoading(false);
      }
    }
    loadRecord();
  }, [appointmentId, recordId]);

  const handleSubmitAddendum = async () => {
    if (!addendumContent.trim() || !record) return;
    setIsSubmitting(true);
    try {
      const updatedRecord = await import("@/services/doctorApi").then(m => m.addAddendum(record._id, addendumContent.trim()));
      setRecord(updatedRecord);
      setAddendumContent("");
      setIsAddingAddendum(false);
      toast.success("Thêm phụ lục thành công!");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Thêm phụ lục thất bại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-[100] flex flex-col bg-gray-100 dark:bg-[#081a17] overflow-y-auto animate-in slide-in-from-bottom-10 duration-300">
        {/* Header Bar */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-[#134038] sticky top-0 bg-[#0d2b26] text-white shadow-sm z-10 px-8">
          <h3 className="text-2xl font-bold font-sans flex items-center gap-3 tracking-tight">
            <div className="p-2.5 bg-white/20 rounded-xl text-white">
              <FaFileAlt className="w-6 h-6" />
            </div>
            Chi Tiết Bệnh Án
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
            <FaFileAlt className="text-5xl mb-4 opacity-30" />
            <p className="text-lg">Không tìm thấy thông tin bệnh án.</p>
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
                    <h1 className="text-3xl font-bold text-[#0d2b26] mb-1 font-sans uppercase tracking-tight">HỒ SƠ BỆNH ÁN</h1>
                    <p className="text-sm text-gray-500 font-sans tracking-widest uppercase">Mã BA: {record._id.slice(-6).toUpperCase()}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-sans font-bold text-gray-500">NGÀY KHÁM</div>
                    <div className="text-lg font-bold font-sans uppercase text-[#0d2b26]">
                      {formatDate(record.date)}
                    </div>
                    {record.status === "FINALIZED" ? (
                      <span className="inline-block mt-2 px-3 py-1 bg-green-100 text-green-700 text-xs font-bold font-sans rounded-sm border border-green-200">ĐÃ CHỐT SỔ</span>
                    ) : (
                      <span className="inline-block mt-2 px-3 py-1 bg-amber-100 text-amber-700 text-xs font-bold font-sans rounded-sm border border-amber-200">ĐANG KHÁM</span>
                    )}
                  </div>
                </div>

                <div className="space-y-8">
                  {/* Section 1: Hành chính & Bệnh nhi */}
                  <div>
                    <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide flex items-center gap-2">
                      <FaDog className="opacity-70" /> 1. Thông Tin Bệnh Nhi
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 font-sans text-sm">
                      <div><span className="text-gray-500 font-semibold block mb-0.5">Tên thú cưng:</span><span className="text-lg font-bold text-gray-900">{record.pet?.name || "---"}</span></div>
                      <div><span className="text-gray-500 font-semibold block mb-0.5">Loài:</span><span className="text-base text-gray-800">{record.pet?.species === "CAT" ? "Mèo (Cat)" : record.pet?.species === "DOG" ? "Chó (Dog)" : record.pet?.species || "---"}</span></div>
                      <div><span className="text-gray-500 font-semibold block mb-0.5">Chủ nuôi:</span><span className="text-base text-gray-800">{record.owner?.fullName || "---"}</span></div>
                      <div><span className="text-gray-500 font-semibold block mb-0.5">Số điện thoại:</span><span className="text-base text-gray-800">{record.owner?.phone || "---"}</span></div>
                      <div className="md:col-span-2"><span className="text-gray-500 font-semibold block mb-0.5">Bác sĩ điều trị:</span><span className="text-base font-bold text-[#0d2b26]">{record.doctorName || "---"}</span></div>
                    </div>
                    
                    {record.pet?.allergies && record.pet.allergies.length > 0 && (
                      <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 font-sans text-sm rounded-sm flex items-start gap-3">
                        <FaExclamationTriangle className="mt-0.5 text-lg" />
                        <div>
                          <strong className="block uppercase tracking-wider text-xs mb-1">Cảnh báo dị ứng:</strong>
                          {record.pet.allergies.join(", ")}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 2: Sinh hiệu & Lâm sàng */}
                  <div>
                    <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide flex items-center gap-2">
                      <FaStethoscope className="opacity-70" /> 2. Sinh Hiệu & Lâm Sàng
                    </h2>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 font-sans">
                      <div className="p-3 bg-gray-50 border border-gray-200 rounded-sm text-center">
                        <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1">Cân nặng</span>
                        <span className="text-lg font-bold text-[#0d2b26]">{record.vitalSigns?.weightKg ? `${record.vitalSigns.weightKg} kg` : "---"}</span>
                      </div>
                      <div className="p-3 bg-gray-50 border border-gray-200 rounded-sm text-center">
                        <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1">Nhiệt độ</span>
                        <span className="text-lg font-bold text-[#0d2b26]">{record.vitalSigns?.temperatureCelsius ? `${record.vitalSigns.temperatureCelsius}°C` : "---"}</span>
                      </div>
                      <div className="p-3 bg-gray-50 border border-gray-200 rounded-sm text-center">
                        <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1">Nhịp tim</span>
                        <span className="text-lg font-bold text-[#0d2b26]">{record.vitalSigns?.heartRateBpm ? `${record.vitalSigns.heartRateBpm} bpm` : "---"}</span>
                      </div>
                      <div className="p-3 bg-gray-50 border border-gray-200 rounded-sm text-center">
                        <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1">Nhịp thở</span>
                        <span className="text-lg font-bold text-[#0d2b26]">{record.vitalSigns?.respiratoryRate ? `${record.vitalSigns.respiratoryRate} l/p` : "---"}</span>
                      </div>
                    </div>

                    <div className="space-y-4 font-sans text-sm">
                      <div>
                        <span className="text-gray-500 font-semibold block mb-1 uppercase tracking-wider text-xs">Triệu chứng:</span>
                        <p className="text-base text-gray-800 leading-relaxed whitespace-pre-wrap">{record.symptoms || "Không ghi nhận triệu chứng rõ ràng."}</p>
                      </div>
                      <div>
                        <span className="text-gray-500 font-semibold block mb-1 uppercase tracking-wider text-xs">Chẩn đoán:</span>
                        <p className="text-base font-bold text-[#0d2b26] leading-relaxed whitespace-pre-wrap">{record.diagnosis || "Chưa có kết luận chẩn đoán."}</p>
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Cận lâm sàng */}
                  <div>
                    <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide flex items-center gap-2">
                      <FaFlask className="opacity-70" /> 3. Chỉ Định Cận Lâm Sàng
                    </h2>
                    {(!record.labOrders || record.labOrders.length === 0) ? (
                      <p className="text-sm italic text-gray-500 font-sans">Không có chỉ định xét nghiệm/chẩn đoán hình ảnh.</p>
                    ) : (
                      <div className="space-y-3 font-sans">
                        {record.labOrders.map((lab: any, idx: number) => {
                          const resultDetails = record.labResults ? record.labResults[lab.testCode] : null;

                          return (
                            <div key={lab._id || idx} className="flex flex-col p-3 border border-gray-200 bg-gray-50/50 rounded-sm">
                              <div className="flex items-center justify-between w-full">
                                <div className="flex items-center gap-3">
                                  <div className={`p-2 rounded-md ${lab.type === 'PDF' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
                                    {lab.type === 'PDF' ? <FaFilePdf /> : <FaImage />}
                                  </div>
                                  <div>
                                    <p className="font-bold text-gray-900 text-sm">{lab.testName || lab.testCode}</p>
                                    <p className="text-xs text-gray-500">{formatDate(lab.orderedAt || lab.createdAt)}</p>
                                  </div>
                                </div>
                                <div>
                                  {lab.status === "COMPLETED" ? (
                                    <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-sm">ĐÃ CÓ KẾT QUẢ</span>
                                  ) : (
                                    <span className="px-2 py-1 bg-amber-100 text-amber-700 text-xs font-bold rounded-sm">ĐANG CHỜ</span>
                                  )}
                                </div>
                              </div>

                              {(lab.status === "COMPLETED") && (resultDetails || lab.resultUrl) && (
                                <div className="mt-3 pt-3 border-t border-gray-200 text-sm">
                                  {resultDetails && resultDetails.resultData && (
                                    <div className="mb-2">
                                      <span className="text-gray-500 font-semibold text-xs uppercase tracking-wider block mb-1">Kết quả chi tiết:</span>
                                      {typeof resultDetails.resultData === 'string' ? (
                                        <p className="text-gray-800">{resultDetails.resultData}</p>
                                      ) : (
                                        <pre className="text-gray-800 whitespace-pre-wrap font-sans bg-white p-2 border border-gray-100 rounded text-xs">
                                          {JSON.stringify(resultDetails.resultData, null, 2)}
                                        </pre>
                                      )}
                                    </div>
                                  )}
                                  {(lab.resultUrl || (resultDetails && resultDetails.fileUrl)) && (
                                    <div>
                                      <a href={lab.resultUrl || resultDetails.fileUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:text-blue-800 font-semibold text-sm flex items-center gap-1 w-fit">
                                        <FaImage /> Xem hình ảnh / tệp đính kèm
                                      </a>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Section 4: Đơn thuốc */}
                  <div>
                    <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide flex items-center gap-2">
                      <FaPills className="opacity-70" /> 4. Đơn Thuốc
                    </h2>
                    {(record.prescriptionIds && record.prescriptionIds.length > 0) || (record.prescriptions && record.prescriptions.length > 0) ? (
                      <div className="border border-gray-300 rounded-sm overflow-hidden font-sans">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-[#0d2b26]/5 text-[#0d2b26] text-xs uppercase font-bold border-b border-gray-300">
                            <tr>
                              <th className="px-4 py-3 border-r border-gray-200">Tên thuốc</th>
                              <th className="px-4 py-3 border-r border-gray-200">Liều lượng</th>
                              <th className="px-4 py-3 border-r border-gray-200 text-center">Tần suất</th>
                              <th className="px-4 py-3 border-r border-gray-200 text-center">Số lượng</th>
                              <th className="px-4 py-3 text-left">Hướng dẫn</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 bg-white">
                            {(record.prescriptionIds || record.prescriptions || []).map((p: any, idx: number) => (
                              <tr key={p._id || idx}>
                                <td className="px-4 py-3 font-bold text-gray-900 border-r border-gray-200">{p.medicineName}</td>
                                <td className="px-4 py-3 text-gray-700 border-r border-gray-200">{p.dosage}</td>
                                <td className="px-4 py-3 text-center text-gray-700 border-r border-gray-200">{p.frequency || `${p.durationDays} ngày`}</td>
                                <td className="px-4 py-3 text-center font-bold text-[#0d2b26] border-r border-gray-200">{p.quantity || "---"}</td>
                                <td className="px-4 py-3 text-gray-700 italic text-sm">{p.note || p.instructions || "---"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-sm italic text-gray-500 font-sans">Không có chỉ định thuốc.</p>
                    )}
                  </div>

                  {/* Section 5: Phụ lục & Lời dặn */}
                  <div>
                    <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide flex items-center gap-2">
                      <FaFileAlt className="opacity-70" /> 5. Lời Dặn & Phụ Lục
                    </h2>
                    
                    <div className="font-sans text-sm space-y-6">
                      {record.notes ? (
                        <div>
                          <span className="text-gray-500 font-semibold block mb-1 uppercase tracking-wider text-xs">Lời dặn của bác sĩ:</span>
                          <p className="text-base text-gray-800 leading-relaxed italic whitespace-pre-wrap">{record.notes}</p>
                        </div>
                      ) : (
                        <p className="text-gray-500 italic">Không có lời dặn thêm.</p>
                      )}

                      {record.followUpDate && (
                        <div className="inline-flex items-center gap-3 p-3 bg-[#0d2b26]/5 border border-[#0d2b26]/20 rounded-sm">
                          <FaCalendarAlt className="text-[#0d2b26] text-lg" />
                          <div>
                            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-0.5">Lịch hẹn tái khám</p>
                            <p className="font-bold text-[#0d2b26]">{formatDate(record.followUpDate)}</p>
                          </div>
                        </div>
                      )}

                      {record.addenda && record.addenda.length > 0 && (
                        <div>
                          <span className="text-gray-500 font-semibold block mb-2 uppercase tracking-wider text-xs">Phụ lục bệnh án:</span>
                          <div className="space-y-3">
                            {record.addenda.map((addendum, idx) => (
                              <div key={idx} className="p-4 bg-gray-50 border border-gray-200 rounded-sm relative">
                                <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{addendum.content}</p>
                                <div className="mt-3 pt-2 border-t border-gray-200 flex justify-between items-center text-[11px] text-gray-500 font-medium uppercase tracking-wider">
                                  <span>BS. {addendum.addedBy}</span>
                                  <span>{formatDate(addendum.addedAt)}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                </div>
                
                {/* Footer Signature Area */}
                <div className="mt-16 pt-8 border-t border-gray-200 grid grid-cols-2 gap-8 font-sans">
                  <div className="text-center">
                    <p className="font-bold text-sm text-gray-500 uppercase mb-16 tracking-wider">CHỮ KÝ KHÁCH HÀNG</p>
                    <p className="font-semibold text-gray-800">{record.owner?.fullName || ""}</p>
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-sm text-[#0d2b26] uppercase mb-16 tracking-wider">CHỮ KÝ BÁC SĨ ĐIỀU TRỊ</p>
                    <p className="font-bold text-lg text-[#0d2b26]">{record.doctorName || ""}</p>
                  </div>
                </div>

              </div>

              {/* Addendum Form (Only for finalized records) */}
              {record.status === "FINALIZED" && (
                <div className="bg-gray-50 p-6 md:px-14 md:py-8 border-t border-gray-200 font-sans">
                  {isAddingAddendum ? (
                    <div className="animate-fade-in flex flex-col gap-3">
                      <label className="text-sm font-bold text-[#0d2b26] uppercase tracking-wider">Nội dung phụ lục mới</label>
                      <textarea
                        value={addendumContent}
                        onChange={(e) => setAddendumContent(e.target.value)}
                        placeholder="Nhập ghi chú, theo dõi bổ sung sau khi chốt bệnh án..."
                        className="w-full resize-none rounded-sm border border-gray-300 bg-white p-3 text-sm outline-none focus:border-[#0d2b26] focus:ring-1 focus:ring-[#0d2b26] transition-all"
                        rows={4}
                      />
                      <div className="flex items-center justify-end gap-3 mt-2">
                        <button onClick={() => { setIsAddingAddendum(false); setAddendumContent(""); }} className="px-5 py-2.5 rounded-sm text-sm font-bold text-gray-600 hover:bg-gray-200 transition-all">
                          Hủy Bỏ
                        </button>
                        <button onClick={handleSubmitAddendum} disabled={isSubmitting || !addendumContent.trim()} className="px-6 py-2.5 rounded-sm bg-[#0d2b26] text-white text-sm font-bold hover:bg-[#0a221f] disabled:opacity-50 transition-all flex items-center gap-2 shadow-md">
                          {isSubmitting && <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                          Lưu Phụ Lục
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-gray-500">Bệnh án đã chốt. Nếu có diễn tiến mới, vui lòng cập nhật phụ lục.</p>
                      <button onClick={() => setIsAddingAddendum(true)} className="px-5 py-2.5 rounded-sm bg-[#0d2b26]/10 text-[#0d2b26] font-bold text-sm hover:bg-[#0d2b26]/20 transition-all flex items-center gap-2">
                        <FaPlus /> Thêm Phụ Lục
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}