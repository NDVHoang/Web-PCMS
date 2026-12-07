"use client";

import React, { useEffect, useState, use } from "react";
import { format } from "date-fns";
import { appointmentService } from "@/services/appointment.service";
import { FaPaw, FaStethoscope, FaCut, FaFileInvoiceDollar, FaPrint } from "react-icons/fa";

export default function PrintHandoverPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (resolvedParams.id) {
      fetchData(resolvedParams.id);
    }
  }, [resolvedParams.id]);

  const fetchData = async (id: string) => {
    try {
      const res = await appointmentService.getHandoverDocument(id);
      setData(res);
      
      // Auto trigger print after render
      setTimeout(() => {
        window.print();
      }, 500);
    } catch (error) {
      console.error("Lỗi lấy dữ liệu bàn giao", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Đang tải dữ liệu...</div>;
  }

  if (!data || !data.appointment) {
    return <div className="p-8 text-center text-red-500">Không tìm thấy dữ liệu bàn giao.</div>;
  }

  const { appointment, payment, medicalRecord, groomingAppointment } = data;
  const owner = appointment.ownerId;
  const pet = appointment.petId;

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

      <div className="print-page w-[148mm] min-h-[210mm] mx-auto bg-white p-[10mm] text-sm leading-tight border border-gray-200 print:border-none shadow-lg print:shadow-none print:m-0 print:p-[5mm] box-border">
        {/* Header */}
        <div className="text-center border-b-2 border-gray-800 pb-3 mb-4">
          <h1 className="text-xl font-bold uppercase tracking-wider mb-1">
            <FaPaw className="inline-block mr-2 -mt-1 text-teal-700" />
            Phòng Khám Thú Y & Spa
          </h1>
          <p className="text-xs text-gray-600">Địa chỉ: 123 Đường Tôn Thất Thuyết, Hà Nội</p>
          <p className="text-xs text-gray-600">Điện thoại: 0123.456.789 | Web: pcms-vet.com</p>
          
          <h2 className="text-lg font-bold mt-4 uppercase">Hồ Sơ Bàn Giao Thú Cưng</h2>
          <p className="text-xs text-gray-500 italic">Mã LH: #{appointment._id.slice(-6).toUpperCase()}</p>
          <p className="text-xs text-gray-500 italic">Ngày in: {format(new Date(), "dd/MM/yyyy HH:mm")}</p>
        </div>

        {/* Thông tin Khách hàng & Thú cưng */}
        <div className="mb-4">
          <h3 className="font-bold text-[15px] border-b border-gray-300 mb-2 pb-1 text-teal-800">
            Thông Tin Khách Hàng
          </h3>
          <div className="grid grid-cols-2 gap-2 text-[13px]">
            <div>
              <p><span className="font-semibold w-[70px] inline-block">Khách hàng:</span> {owner?.fullName || "N/A"}</p>
              <p><span className="font-semibold w-[70px] inline-block">SĐT:</span> {owner?.phone || "N/A"}</p>
            </div>
            <div>
              <p><span className="font-semibold w-[70px] inline-block">Thú cưng:</span> <strong>{pet?.name || "N/A"}</strong></p>
              <p><span className="font-semibold w-[70px] inline-block">Loài/Giống:</span> {pet?.species} {pet?.breed ? ` - ${pet.breed}` : ""}</p>
              <p><span className="font-semibold w-[70px] inline-block">Cân nặng:</span> {appointment.actualWeightKg || pet?.weightKg || "N/A"} kg</p>
            </div>
          </div>
        </div>

        {/* Nội dung Khám Bệnh */}
        {medicalRecord && (
          <div className="mb-4">
            <h3 className="font-bold text-[15px] border-b border-gray-300 mb-2 pb-1 text-teal-800">
              <FaStethoscope className="inline-block mr-1 -mt-1" /> Kết Quả Khám Bệnh
            </h3>
            <div className="text-[13px] space-y-1">
              <p><span className="font-semibold">Bác sĩ phụ trách:</span> {appointment.doctorId?.fullName || "N/A"}</p>
              <p><span className="font-semibold">Triệu chứng:</span> {medicalRecord.symptoms || appointment.symptoms || "Không ghi nhận"}</p>
              <p><span className="font-semibold">Chẩn đoán:</span> {medicalRecord.diagnosis || "Chưa có chẩn đoán"}</p>
              {medicalRecord.notes && (
                <p><span className="font-semibold">Ghi chú:</span> {medicalRecord.notes}</p>
              )}
            </div>
          </div>
        )}

        {/* Nội dung Spa / Grooming */}
        {groomingAppointment && groomingAppointment.progressLogs && groomingAppointment.progressLogs.length > 0 && (
          <div className="mb-4">
            <h3 className="font-bold text-[15px] border-b border-gray-300 mb-2 pb-1 text-teal-800">
              <FaCut className="inline-block mr-1 -mt-1" /> Quy Trình Spa & Làm Đẹp
            </h3>
            <div className="text-[13px]">
              <p className="mb-1"><span className="font-semibold">Chuyên viên:</span> {appointment.staffId?.fullName || "N/A"}</p>
              <ul className="list-disc pl-4 space-y-1">
                {groomingAppointment.progressLogs.map((log: any, idx: number) => (
                  <li key={idx}>
                    <span className="font-medium">{log.stepName}</span> 
                    {log.notes ? ` - ${log.notes}` : ""} 
                    <span className="text-gray-500 text-[11px] ml-1">({format(new Date(log.timestamp), "HH:mm")})</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Chi tiết Hóa Đơn */}
        {payment && payment.items && payment.items.length > 0 && (
          <div className="mb-4">
            <h3 className="font-bold text-[15px] border-b border-gray-300 mb-2 pb-1 text-teal-800">
              <FaFileInvoiceDollar className="inline-block mr-1 -mt-1" /> Chi Tiết Thanh Toán
            </h3>
            <table className="w-full text-[12px] text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-300 text-gray-700">
                  <th className="py-1">Mô tả</th>
                  <th className="py-1 text-center w-[30px]">SL</th>
                  <th className="py-1 text-right w-[70px]">Đơn giá</th>
                  <th className="py-1 text-right w-[80px]">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {payment.items.map((item: any, idx: number) => (
                  <tr key={idx} className="border-b border-gray-100 border-dashed">
                    <td className="py-1 font-medium">{item.description}</td>
                    <td className="py-1 text-center">{item.quantity}</td>
                    <td className="py-1 text-right">{item.unitPrice.toLocaleString('vi-VN')}</td>
                    <td className="py-1 text-right font-semibold">{item.totalPrice.toLocaleString('vi-VN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            <div className="mt-2 text-[13px] flex flex-col items-end w-full">
              <div className="flex justify-between w-[200px] mb-0.5">
                <span>Tổng cộng:</span>
                <span>{payment.subtotal?.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between w-[200px] mb-0.5">
                <span>Giảm giá:</span>
                <span>{payment.discount?.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between w-[200px] font-bold text-[14px] mt-1 pt-1 border-t border-gray-300">
                <span>Cần thanh toán:</span>
                <span>{payment.amount?.toLocaleString('vi-VN')} đ</span>
              </div>
            </div>
            
            <p className="text-[11px] text-center mt-3 font-semibold text-gray-600 uppercase">
              Trạng thái: {payment.status === 'SUCCESS' ? 'Đã Thanh Toán' : payment.status === 'PENDING' ? 'Chưa Thanh Toán' : payment.status}
            </p>
          </div>
        )}

        {/* Footer Signatures */}
        <div className="mt-8 pt-4 grid grid-cols-2 text-center text-[13px]">
          <div>
            <p className="font-bold mb-12">Khách Hàng</p>
            <p className="italic text-gray-500">(Ký và ghi rõ họ tên)</p>
          </div>
          <div>
            <p className="font-bold mb-12">Nhân Viên Bàn Giao</p>
            <p className="italic text-gray-500">(Ký và ghi rõ họ tên)</p>
          </div>
        </div>
        
        <div className="mt-12 text-center text-[11px] text-gray-500 border-t border-gray-200 pt-2 print:absolute print:bottom-[10mm] print:left-0 print:right-0 print:border-none print:pt-0">
          Cảm ơn quý khách đã tin tưởng sử dụng dịch vụ tại hệ thống của chúng tôi!
        </div>
      </div>
    </div>
  );
}
