"use client";

import React, { useEffect, useState, use } from "react";
import { format } from "date-fns";
import { fetchMedicalRecordDetailByAppointment } from "@/services/doctorApi";
import { FaPaw, FaStethoscope, FaFlask, FaPills, FaPrint, FaDog } from "react-icons/fa";
import { MedicalRecord } from "@/types/doctor";

export default function PrintMedicalRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (resolvedParams.id) {
      fetchData(resolvedParams.id);
    }
  }, [resolvedParams.id]);

  const fetchData = async (id: string) => {
    try {
      const res = await fetchMedicalRecordDetailByAppointment(id);
      setRecord(res);
      
      // Auto trigger print after render
      setTimeout(() => {
        window.print();
      }, 500);
    } catch (error) {
      console.error("Lỗi lấy dữ liệu bệnh án", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Đang tải dữ liệu...</div>;
  }

  if (!record) {
    return <div className="p-8 text-center text-red-500">Không tìm thấy dữ liệu bệnh án.</div>;
  }

  return (
    <div className="bg-white min-h-screen text-black print-container relative">
      {/* Nút Print cho màn hình desktop bình thường */}
      <div className="fixed top-4 right-4 print:hidden">
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-lg font-medium shadow-md transition-all"
        >
          <FaPrint /> In văn bản
        </button>
      </div>

      <div className="print-page w-[148mm] min-h-[210mm] mx-auto bg-[#fcfffb] p-[10mm] text-sm leading-tight border border-gray-200 print:border-none shadow-lg print:shadow-none print:m-0 print:p-[5mm] box-border">
        {/* Header */}
        <div className="flex justify-between items-start border-b-2 border-[#0d2b26] pb-3 mb-6">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-wider mb-1 text-[#0d2b26]">
              <FaStethoscope className="inline-block mr-2 -mt-1 text-teal-700" />
              HỒ SƠ BỆNH ÁN
            </h1>
            <p className="text-xs text-gray-500 font-medium tracking-wide">MÃ BA: {record._id?.slice(-6).toUpperCase()}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider mb-1">Ngày khám</p>
            <p className="text-sm font-bold text-[#0d2b26]">
              {format(new Date(record.date), "HH:mm dd/MM/yyyy")}
            </p>
            <span className="inline-block mt-2 px-2 py-0.5 bg-green-100 text-green-700 text-[10px] font-bold uppercase tracking-wider rounded-sm border border-green-200">
              {record.status === "FINALIZED" ? "Đã chốt sổ" : record.status}
            </span>
          </div>
        </div>

        {/* Section 1: Thông tin bệnh nhi */}
        <div className="mb-6">
          <h2 className="text-sm font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-1 mb-3 font-sans tracking-wide flex items-center gap-2">
            <FaDog className="opacity-70" /> 1. Thông Tin Bệnh Nhi
          </h2>
          <div className="grid grid-cols-2 gap-4 text-[13px]">
            <div>
              <p className="text-xs text-gray-500 mb-0.5">Tên thú cưng:</p>
              <p className="font-bold text-base mb-3">{record.pet?.name || "N/A"}</p>
              
              <p className="text-xs text-gray-500 mb-0.5">Chủ nuôi:</p>
              <p className="font-medium text-gray-800 mb-3">{record.owner?.fullName || "N/A"}</p>
              
              <p className="text-xs text-gray-500 mb-0.5">Bác sĩ điều trị:</p>
              <p className="font-bold text-[#0d2b26]">{record.doctorName || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-0.5">Loài/Giống:</p>
              <p className="font-medium text-gray-800 mb-3">{record.pet?.species || "N/A"}</p>
              
              <p className="text-xs text-gray-500 mb-0.5">Số điện thoại:</p>
              <p className="font-medium text-gray-800 mb-3">{record.owner?.phone || "N/A"}</p>
            </div>
          </div>
        </div>

        {/* Section 2: Sinh hiệu & Lâm sàng */}
        <div className="mb-6">
          <h2 className="text-sm font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-1 mb-3 font-sans tracking-wide flex items-center gap-2">
            <FaStethoscope className="opacity-70" /> 2. Sinh Hiệu & Lâm Sàng
          </h2>
          
          <div className="grid grid-cols-4 gap-2 mb-4 font-sans">
            <div className="p-2 bg-white border border-gray-200 rounded-sm text-center">
              <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider block mb-1">Cân nặng</span>
              <span className="text-sm font-bold text-[#0d2b26]">{record.vitalSigns?.weightKg ? `${record.vitalSigns.weightKg} kg` : "---"}</span>
            </div>
            <div className="p-2 bg-white border border-gray-200 rounded-sm text-center">
              <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider block mb-1">Nhiệt độ</span>
              <span className="text-sm font-bold text-[#0d2b26]">{record.vitalSigns?.temperatureCelsius ? `${record.vitalSigns.temperatureCelsius}°C` : "---"}</span>
            </div>
            <div className="p-2 bg-white border border-gray-200 rounded-sm text-center">
              <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider block mb-1">Nhịp tim</span>
              <span className="text-sm font-bold text-[#0d2b26]">{record.vitalSigns?.heartRateBpm ? `${record.vitalSigns.heartRateBpm} bpm` : "---"}</span>
            </div>
            <div className="p-2 bg-white border border-gray-200 rounded-sm text-center">
              <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider block mb-1">Nhịp thở</span>
              <span className="text-sm font-bold text-[#0d2b26]">{record.vitalSigns?.respiratoryRate ? `${record.vitalSigns.respiratoryRate} l/p` : "---"}</span>
            </div>
          </div>

          <div className="space-y-3 font-sans text-[13px]">
            <div>
              <span className="text-gray-500 font-semibold block mb-0.5 uppercase tracking-wider text-[10px]">Triệu chứng:</span>
              <p className="text-[#0d2b26] leading-relaxed whitespace-pre-wrap">{record.symptoms || "Không ghi nhận triệu chứng rõ ràng."}</p>
            </div>
            <div>
              <span className="text-gray-500 font-semibold block mb-0.5 uppercase tracking-wider text-[10px]">Chẩn đoán:</span>
              <p className="font-bold text-[#0d2b26] leading-relaxed whitespace-pre-wrap">{record.diagnosis || "Chưa có kết luận chẩn đoán."}</p>
            </div>
          </div>
        </div>

        {/* Section 3: Cận lâm sàng */}
        <div className="mb-6">
          <h2 className="text-sm font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-1 mb-3 font-sans tracking-wide flex items-center gap-2">
            <FaFlask className="opacity-70" /> 3. Chỉ Định Cận Lâm Sàng
          </h2>
          {(!record.labOrders || record.labOrders.length === 0) ? (
            <p className="text-[12px] italic text-gray-500 font-sans">Không có chỉ định xét nghiệm/chẩn đoán hình ảnh.</p>
          ) : (
            <div className="space-y-2 font-sans">
              {record.labOrders.map((lab: any, idx: number) => {
                const resultDetails = record.labResults ? record.labResults[lab.testCode] : null;

                return (
                  <div key={lab._id || idx} className="flex flex-col p-2 border border-gray-200 bg-white rounded-sm text-[12px]">
                    <div className="flex justify-between items-start mb-1">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-sm bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                          <FaFlask size={12} />
                        </div>
                        <div>
                          <p className="font-bold text-[#0d2b26]">{lab.testName}</p>
                          {lab.completedAt && (
                            <p className="text-[10px] text-gray-500">
                              {format(new Date(lab.completedAt), "HH:mm dd/MM/yyyy")}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-sm ${
                        lab.status === "COMPLETED" ? "bg-green-100 text-green-700" :
                        lab.status === "IN_PROGRESS" ? "bg-blue-100 text-blue-700" :
                        "bg-gray-100 text-gray-600"
                      }`}>
                        {lab.status === "COMPLETED" ? "Đã có kết quả" : lab.status}
                      </span>
                    </div>

                    {resultDetails && resultDetails.fileUrl && (
                      <div className="mt-1 pt-1 border-t border-dashed border-gray-200">
                        <p className="text-blue-600 font-medium text-[11px] truncate">
                          Đã đính kèm kết quả: {resultDetails.fileUrl.split("/").pop()}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Section 4: Đơn thuốc */}
        <div className="mb-6">
          <h2 className="text-sm font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-1 mb-3 font-sans tracking-wide flex items-center gap-2">
            <FaPills className="opacity-70" /> 4. Đơn Thuốc
          </h2>
          {(!record.prescriptions || record.prescriptions.length === 0) ? (
            <p className="text-[12px] italic text-gray-500 font-sans">Không có chỉ định thuốc.</p>
          ) : (
            <div className="border border-gray-200 rounded-sm overflow-hidden font-sans">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-gray-100/80 border-b border-gray-200">
                    <th className="py-2 px-3 font-bold text-gray-700 w-1/3">TÊN THUỐC</th>
                    <th className="py-2 px-3 font-bold text-gray-700">LIỀU LƯỢNG</th>
                    <th className="py-2 px-3 font-bold text-gray-700 text-center">TẦN SUẤT</th>
                    <th className="py-2 px-3 font-bold text-gray-700 text-center">SỐ LƯỢNG</th>
                    <th className="py-2 px-3 font-bold text-gray-700">HƯỚNG DẪN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {record.prescriptions.map((med: any) => (
                    <tr key={med.id} className="bg-white">
                      <td className="py-2 px-3 font-bold text-[#0d2b26]">{med.medicineName}</td>
                      <td className="py-2 px-3 text-gray-600">{med.dosage || "---"}</td>
                      <td className="py-2 px-3 text-center text-gray-600">{med.frequency || "---"}</td>
                      <td className="py-2 px-3 text-center text-gray-600">{med.durationDays ? `${med.durationDays} ngày` : "---"}</td>
                      <td className="py-2 px-3 text-gray-500 italic text-[10px]">{med.note || "---"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Ký tên */}
        <div className="mt-8 pt-4 grid grid-cols-2 text-center text-[12px]">
          <div>
            <p className="font-bold text-[#0d2b26] mb-12">Chủ Nuôi</p>
            <p className="italic text-gray-400">(Ký và ghi rõ họ tên)</p>
          </div>
          <div>
            <p className="font-bold text-[#0d2b26] mb-12">Bác Sĩ Điều Trị</p>
            <p className="font-bold text-[#0d2b26]">{record.doctorName}</p>
          </div>
        </div>

      </div>
    </div>
  );
}
