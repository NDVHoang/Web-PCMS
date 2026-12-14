import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { FaSpinner, FaCheckCircle, FaTimesCircle, FaEye, FaCheck, FaCamera, FaChevronLeft, FaChevronRight, FaPrint } from 'react-icons/fa';

interface AppointmentsTableProps {
  appointments: any[];
  loading: boolean;
  onCheckIn: (apt: any) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onViewDetails: (apt: any) => void;
  onProgressUpdate: (apt: any) => void;
  onCancelClick: (apt: any) => void;
}

export default function AppointmentsTable({ appointments, loading, onCheckIn, onApprove, onReject, onViewDetails, onProgressUpdate, onCancelClick }: AppointmentsTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [appointments]);

  const totalPages = Math.ceil(appointments.length / itemsPerPage) || 1;
  const paginatedAppointments = appointments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING": return <span className="px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-full text-xs font-bold border border-gray-200 dark:border-gray-700">CHỜ DUYỆT</span>;
      case "SCHEDULED": return <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full text-xs font-bold border border-blue-200 dark:border-blue-800">CHỜ CHECK-IN</span>;
      case "CHECKED_IN": return <span className="px-3 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 rounded-full text-xs font-bold border border-yellow-200 dark:border-yellow-800">ĐÃ CHECK-IN</span>;
      case "IN_PROGRESS": return <span className="px-3 py-1 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 rounded-full text-xs font-bold border border-orange-200 dark:border-orange-800">ĐANG THỰC HIỆN</span>;
      case "COMPLETED": return <span className="px-3 py-1 bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-400 rounded-full text-xs font-bold border border-teal-200 dark:border-teal-800">HOÀN THÀNH</span>;
      default: return <span className="px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-full text-xs font-bold border border-gray-200 dark:border-gray-700">{status}</span>;
    }
  };

  return (
    <div className="bg-white dark:bg-[#112328] rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 overflow-hidden">
      <div className="max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Bảng lịch hẹn">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 dark:bg-[#0b171c] text-gray-500 dark:text-gray-400 text-sm border-b border-gray-100 dark:border-gray-800">
              <th className="p-4 font-medium whitespace-nowrap">Thời gian</th>
              <th className="p-4 font-medium whitespace-nowrap">Thú cưng & Chủ</th>
              <th className="p-4 font-medium whitespace-nowrap">Dịch vụ</th>
              <th className="p-4 font-medium whitespace-nowrap">Nhân viên/Bác sĩ phụ trách</th>
              <th className="p-4 font-medium whitespace-nowrap">Trạng thái</th>
              <th className="p-4 font-medium text-right whitespace-nowrap">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500">
                  <FaSpinner className="animate-spin inline-block mr-2" /> Đang tải dữ liệu...
                </td>
              </tr>
            ) : paginatedAppointments.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500 italic">
                  Không có lịch hẹn nào phù hợp.
                </td>
              </tr>
            ) : (
              paginatedAppointments.map((apt) => (
                <tr
                  key={apt.id || apt._id}
                  className="border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                >
                  <td className="p-4">
                    <div className="font-bold text-gray-900 dark:text-white text-lg">
                      {apt.scheduledTime}
                    </div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                      {apt.scheduledDate ? format(new Date(apt.scheduledDate), "dd/MM/yyyy") : ""}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="font-bold text-white flex items-center gap-2">
                      {apt.petId?.name || "N/A"}
                      {(apt.id || apt._id) && (
                        <span className="text-xs bg-teal-900/40 text-teal-400 px-2 py-0.5 rounded-full font-mono border border-teal-800 flex items-center gap-1 cursor-pointer hover:bg-teal-800 transition-colors"
                          onClick={() => {
                            navigator.clipboard.writeText(`APT-${(apt.id || apt._id).slice(-4).toUpperCase()}`);
                          }}
                        >
                          #APT-{(apt.id || apt._id).slice(-4).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-gray-400">Chủ: {apt.ownerId?.fullName || "N/A"}</div>
                    <div className="text-sm text-gray-500">
                      {apt.appointmentType === "GROOMING" ? "NV/BS: " : "BS: "}
                      {apt.appointmentType === "GROOMING" ? (apt.staffId?.fullName || apt.doctorId?.fullName || "Chưa xếp") : (apt.doctorId?.fullName || "Chưa xếp")}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="font-medium text-gray-700 dark:text-gray-300">
                      {apt.appointmentType === "MEDICAL" ? "Khám bệnh" : apt.appointmentType === "GROOMING" ? "Spa / Grooming" : "Khác"}
                    </div>
                  </td>
                  <td className="p-4 text-gray-700 dark:text-gray-300">
                    {apt.appointmentType === "GROOMING"
                      ? (apt.staffId?.fullName ? `Nv. ${apt.staffId.fullName}` : (apt.doctorId?.fullName ? `Bs. ${apt.doctorId.fullName}` : "-"))
                      : (apt.doctorId?.fullName ? `Bs. ${apt.doctorId.fullName}` : "-")}
                  </td>
                  <td className="p-4">
                    {getStatusBadge(apt.status)}
                  </td>
                  <td className="p-4 text-right space-x-2 whitespace-nowrap">
                    {/* Mock Hành động cho PENDING */}
                    {apt.status === "PENDING" && (
                      <>
                        <button
                          onClick={() => onApprove(apt.id || apt._id)}
                          className="bg-teal-500 hover:bg-teal-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2 shadow-sm"
                        >
                          <FaCheck /> Duyệt
                        </button>
                        <button
                          onClick={() => onReject(apt.id || apt._id)}
                          className="border border-red-500 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2"
                        >
                          <FaTimesCircle /> Từ chối
                        </button>
                      </>
                    )}

                    {/* CONFIRMED (SCHEDULED) -> CHECK-IN */}
                    {apt.status === "SCHEDULED" && (
                      <button
                        onClick={() => onCheckIn(apt)}
                        className="bg-teal-500 hover:bg-teal-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2 shadow-sm"
                      >
                        <FaCheckCircle /> Điểm danh / Check-in
                      </button>
                    )}

                    {/* CANCEL cho PENDING hoặc SCHEDULED */}
                    {(apt.status === "PENDING" || apt.status === "SCHEDULED") && (
                      <button
                        onClick={() => onCancelClick(apt)}
                        className="border border-red-500 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2 shadow-sm"
                      >
                        <FaTimesCircle /> Hủy lịch
                      </button>
                    )}
                    
                    {/* IN_PROGRESS (Grooming) -> Cập nhật Tiến độ */}
                    {apt.status === "IN_PROGRESS" && apt.appointmentType === "GROOMING" && (
                      <button
                        onClick={() => onProgressUpdate(apt)}
                        className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2 shadow-sm"
                      >
                        <FaCamera /> Cập nhật tiến độ
                      </button>
                    )}
                    
                    {/* COMPLETED -> XEM CHI TIẾT & IN BÀN GIAO */}
                    {apt.status === "COMPLETED" && (
                      <>
                        <button
                          onClick={() => onViewDetails(apt)}
                          className="bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2"
                        >
                          <FaEye /> Xem chi tiết
                        </button>
                        <button
                          onClick={() => window.open(`/print/handover/${apt.id || apt._id}`, '_blank')}
                          className="bg-teal-50 hover:bg-teal-100 dark:bg-teal-900/20 dark:hover:bg-teal-900/40 text-teal-600 dark:text-teal-400 border border-teal-200 dark:border-teal-800 px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2"
                        >
                          <FaPrint /> In bàn giao
                        </button>
                      </>
                    )}
                    
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {!loading && appointments.length > 0 && (
        <div className="flex flex-col sm:flex-row justify-between items-center p-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-[#0b171c]">
          <div className="flex items-center gap-2 mb-4 sm:mb-0">
            <span className="text-sm text-gray-500 dark:text-gray-400">Hiển thị</span>
            <select
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              className="bg-white dark:bg-[#112328] border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-sm rounded-lg focus:ring-teal-500 focus:border-teal-500 block p-2 outline-none"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>
            <span className="text-sm text-gray-500 dark:text-gray-400">ca / trang</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <FaChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm text-gray-600 dark:text-gray-300 font-medium">
              Trang {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <FaChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
