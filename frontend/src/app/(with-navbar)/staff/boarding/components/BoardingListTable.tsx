import React, { useState } from 'react';
import { format } from 'date-fns';
import { FaSpinner, FaSearch, FaCheckSquare, FaSignOutAlt, FaBookMedical, FaClock, FaPaw, FaUser, FaInfoCircle } from 'react-icons/fa';
import LayoutToggle from '@/components/common/LayoutToggle';
import PaginationControl from '@/components/common/PaginationControl';

interface BoardingListTableProps {
  boardings: any[];
  loading: boolean;
  onCheckIn: (booking: any) => void;
  onCheckOut: (booking: any) => void;
  onLog: (booking: any) => void;
}

export default function BoardingListTable({ boardings, loading, onCheckIn, onCheckOut, onLog }: BoardingListTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilters, setStatusFilters] = useState<string[]>(["CHECKED_IN", "CONFIRMED"]);
  const [viewMode, setViewMode] = useState<"GRID" | "LIST">("LIST");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(8);

  const filteredBoardings = boardings.filter((b) => {
    // Bỏ qua các ca đã hủy hoặc nháp
    if (b.status === "CANCELLED" || b.status === "DRAFT") return false;

    // Lọc theo text
    const searchLower = searchTerm.toLowerCase();
    const petName = b.petId?.name?.toLowerCase() || "";
    const ownerName = b.ownerId?.fullName?.toLowerCase() || "";
    const ownerPhone = b.ownerId?.phone?.toLowerCase() || "";
    if (searchTerm && !petName.includes(searchLower) && !ownerName.includes(searchLower) && !ownerPhone.includes(searchLower)) {
      return false;
    }

    // Lọc theo trạng thái nhanh
    if (statusFilters.length > 0 && !statusFilters.includes(b.status)) return false;

    return true;
  });

  const total = filteredBoardings.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const paginatedBoardings = filteredBoardings.slice((currentPage - 1) * limit, currentPage * limit);
  const startRecord = total === 0 ? 0 : (currentPage - 1) * limit + 1;
  const endRecord = Math.min(currentPage * limit, total);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "CONFIRMED": return <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full text-xs font-bold border border-blue-200 dark:border-blue-800">CHỜ CHECK-IN</span>;
      case "CHECKED_IN": return <span className="px-3 py-1 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 rounded-full text-xs font-bold border border-orange-200 dark:border-orange-800">ĐANG LƯU CHUỒNG</span>;
      case "COMPLETED": return <span className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-xs font-bold border border-green-200 dark:border-green-800">HOÀN THÀNH</span>;
      case "CHECKED_OUT": return <span className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-xs font-bold border border-green-200 dark:border-green-800">ĐÃ TRẢ PHÒNG</span>;
      default: return <span className="px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-full text-xs font-bold border border-gray-200 dark:border-gray-700">{status}</span>;
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="flex flex-col md:flex-row items-center gap-4 mb-6">
        <div className="relative flex-1 w-full">
          <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm theo SĐT, Tên chủ nuôi hoặc Tên thú cưng..."
            className="w-full pl-11 pr-4 py-3 bg-white dark:bg-[#112328] border border-gray-200 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-700 dark:text-gray-200 shadow-sm transition-all"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
        
        <div className="flex gap-2 overflow-x-auto w-full md:w-auto p-1">
          <button 
            onClick={() => { setStatusFilters([]); setCurrentPage(1); }}
            className={`px-4 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${statusFilters.length === 0 ? 'bg-[#112328] text-white border-2 border-teal-500 shadow-md' : 'bg-gray-100 dark:bg-[#0b171c] text-gray-600 dark:text-gray-400 border border-transparent hover:border-gray-300 dark:hover:border-gray-700'}`}
          >
            Tất cả (Hoạt động)
          </button>
          <button 
            onClick={() => {
              setStatusFilters(prev => prev.includes("CHECKED_IN") ? prev.filter(s => s !== "CHECKED_IN") : [...prev, "CHECKED_IN"]);
              setCurrentPage(1);
            }}
            className={`px-4 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${statusFilters.includes('CHECKED_IN') ? 'bg-[#112328] text-white border-2 border-teal-500 shadow-md' : 'bg-gray-100 dark:bg-[#0b171c] text-gray-600 dark:text-gray-400 border border-transparent hover:border-gray-300 dark:hover:border-gray-700'}`}
          >
            Đang lưu chuồng
          </button>
          <button 
            onClick={() => {
              setStatusFilters(prev => prev.includes("CONFIRMED") ? prev.filter(s => s !== "CONFIRMED") : [...prev, "CONFIRMED"]);
              setCurrentPage(1);
            }}
            className={`px-4 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${statusFilters.includes('CONFIRMED') ? 'bg-[#112328] text-white border-2 border-teal-500 shadow-md' : 'bg-gray-100 dark:bg-[#0b171c] text-gray-600 dark:text-gray-400 border border-transparent hover:border-gray-300 dark:hover:border-gray-700'}`}
          >
            Chờ Check-in
          </button>
        </div>
        <div className="hidden md:block">
          <LayoutToggle viewMode={viewMode} onViewModeChange={setViewMode} />
        </div>
      </div>

      <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm flex flex-col min-h-[500px] overflow-hidden">
        {!loading && (
          <PaginationControl
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            total={total}
            startRecord={startRecord}
            endRecord={endRecord}
            recordLabel="ca nội trú"
            limit={limit}
            onLimitChange={setLimit}
            className="border-0 border-b border-gray-100 dark:border-neutral-dark rounded-none shadow-none bg-gray-50/50 dark:bg-black/20"
          />
        )}

        {loading ? (
          <div className="bg-white dark:bg-[#112328] rounded-3xl p-8 text-center text-gray-500 border border-gray-100 dark:border-gray-800">
            <FaSpinner className="animate-spin inline-block mr-2" /> Đang tải dữ liệu...
          </div>
        ) : filteredBoardings.length === 0 ? (
          <div className="bg-white dark:bg-[#112328] rounded-3xl p-8 text-center text-gray-500 italic border border-gray-100 dark:border-gray-800">
            Không có dữ liệu lưu chuồng phù hợp.
          </div>
        ) : viewMode === 'LIST' ? (
          <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-[#0b171c] text-gray-500 dark:text-gray-400 text-sm border-b border-gray-100 dark:border-gray-800">
                    <th className="p-4 font-medium whitespace-nowrap">Thời gian</th>
                    <th className="p-4 font-medium whitespace-nowrap">Phòng</th>
                    <th className="p-4 font-medium whitespace-nowrap">Thú cưng & Chủ</th>
                    <th className="p-4 font-medium whitespace-nowrap">Trạng thái</th>
                    <th className="p-4 font-medium text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedBoardings.map((b) => (
                    <tr
                      key={b.id || b._id}
                      className="border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                    >
                      <td className="p-4">
                        <div className="font-medium text-gray-900 dark:text-white">
                          {format(new Date(b.checkIn), "dd/MM/yyyy")}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          đến {format(new Date(b.checkOut), "dd/MM/yyyy")}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-teal-600 dark:text-teal-400 text-lg">{b.roomNumber}</div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">{b.roomTier}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                          {b.petId?.name || "N/A"}
                          {(b.id || b._id) && (
                            <span className="text-xs bg-teal-900/40 text-teal-400 px-2 py-0.5 rounded-full font-mono border border-teal-800 flex items-center gap-1 cursor-pointer hover:bg-teal-800 transition-colors"
                              onClick={() => {
                                navigator.clipboard.writeText(`BRD-${(b.id || b._id).slice(-4).toUpperCase()}`);
                              }}
                            >
                              #BRD-{(b.id || b._id).slice(-4).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">Chủ: {b.ownerId?.fullName || "N/A"}</div>
                      </td>
                      <td className="p-4">
                        {getStatusBadge(b.status)}
                      </td>
                      <td className="p-4 text-right space-x-2 whitespace-nowrap">
                        {b.status === "CONFIRMED" && (
                          <button
                            onClick={() => onCheckIn(b)}
                            className="bg-teal-500 hover:bg-teal-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2 shadow-sm"
                          >
                            <FaCheckSquare /> Check-in
                          </button>
                        )}
                        
                        {b.status === "CHECKED_IN" && (
                          <>
                            <button
                              onClick={() => onCheckOut(b)}
                              className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2 shadow-sm"
                            >
                              <FaSignOutAlt /> Check-out
                            </button>
                            <button
                              onClick={() => onLog(b)}
                              className="border border-teal-500 text-teal-500 hover:bg-teal-50 dark:hover:bg-teal-900/20 px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2"
                            >
                              <FaBookMedical /> Nhật ký
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 p-5">
            {paginatedBoardings.map((b) => (
              <div
                key={b.id || b._id}
                className="bg-white dark:bg-[#112328] rounded-3xl p-5 shadow-lg border border-gray-100 dark:border-gray-800 hover:border-teal-500/50 transition-all group flex flex-col"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <div className="font-bold text-teal-600 dark:text-teal-400 text-2xl mb-1">{b.roomNumber}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-md inline-block">{b.roomTier}</div>
                  </div>
                  <div>{getStatusBadge(b.status)}</div>
                </div>

                <div className="space-y-3 mb-6 flex-1">
                  <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
                    <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 shrink-0">
                      <FaPaw />
                    </div>
                    <div>
                      <span className="font-bold text-gray-900 dark:text-white block">{b.petId?.name || "N/A"}</span>
                      {(b.id || b._id) && (
                        <span className="text-[10px] text-gray-400 font-mono">#BRD-{(b.id || b._id).slice(-4).toUpperCase()}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
                    <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 shrink-0">
                      <FaUser />
                    </div>
                    <span className="truncate">{b.ownerId?.fullName || "N/A"}</span>
                  </div>

                  <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
                    <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 shrink-0">
                      <FaClock />
                    </div>
                    <div>
                      <div className="font-medium">{format(new Date(b.checkIn), "dd/MM/yyyy")}</div>
                      <div className="text-xs text-gray-400">đến {format(new Date(b.checkOut), "dd/MM/yyyy")}</div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex gap-2 justify-end mt-auto">
                  {b.status === "CONFIRMED" && (
                    <button
                      onClick={() => onCheckIn(b)}
                      className="flex-1 bg-teal-500 hover:bg-teal-600 text-white px-3 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 shadow-sm"
                    >
                      <FaCheckSquare /> Check-in
                    </button>
                  )}
                  {b.status === "CHECKED_IN" && (
                    <>
                      <button
                        onClick={() => onLog(b)}
                        className="flex-1 border border-teal-500 text-teal-500 hover:bg-teal-50 dark:hover:bg-teal-900/20 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                      >
                        <FaBookMedical /> Nhật ký
                      </button>
                      <button
                        onClick={() => onCheckOut(b)}
                        className="flex-1 bg-orange-500 hover:bg-orange-600 text-white px-3 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 shadow-sm"
                      >
                        <FaSignOutAlt /> Check-out
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
