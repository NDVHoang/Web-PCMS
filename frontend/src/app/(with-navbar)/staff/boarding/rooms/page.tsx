"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { format, addDays } from "date-fns";
import { FaSearch, FaSpinner, FaEdit, FaArrowLeft } from "react-icons/fa";
import Link from "next/link";
import { boardingService } from "@/services/boarding.service";

export default function StaffRoomsPage() {
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Search form
  const [searchForm, setSearchForm] = useState({
    checkIn: format(new Date(), "yyyy-MM-dd"),
    checkOut: format(addDays(new Date(), 1), "yyyy-MM-dd"),
    petType: "DOG",
  });

  // Modal
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<any>(null);
  const [statusInput, setStatusInput] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    handleSearch();
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const data = await boardingService.getAvailableRooms({
        checkIn: searchForm.checkIn,
        checkOut: searchForm.checkOut,
        petType: searchForm.petType,
      });
      setRooms(data);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi tìm kiếm phòng");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenUpdate = (room: any) => {
    setSelectedRoom(room);
    setStatusInput(room.status);
    setIsUpdateModalOpen(true);
  };

  const submitUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;
    setActionLoading(true);
    try {
      await boardingService.updateRoomStatus(selectedRoom.id || selectedRoom._id, statusInput);
      toast.success("Cập nhật trạng thái phòng thành công");
      setIsUpdateModalOpen(false);
      handleSearch();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi cập nhật phòng");
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "AVAILABLE": return <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">TRỐNG</span>;
      case "RESERVED": return <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">ĐÃ ĐẶT</span>;
      case "OCCUPIED": return <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-bold">CÓ KHÁCH</span>;
      case "MAINTENANCE": return <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-bold">BẢO TRÌ</span>;
      case "DIRTY": return <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">CHƯA DỌN</span>;
      default: return <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-bold">{status}</span>;
    }
  };

  return (
    <div className="p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8">
        <Link
          href="/staff/boarding"
          className="text-gray-500 hover:text-primary-main inline-flex items-center gap-2 mb-4 font-medium transition-colors"
        >
          <FaArrowLeft /> Quay lại Quản lý Lưu chuồng
        </Link>
        <h1 className="text-3xl font-display font-bold text-neutral-dark dark:text-neutral-light">
          Quản lý Trạng thái Phòng
        </h1>
        <p className="text-gray-500 mt-2">Tra cứu phòng trống và cập nhật trạng thái phòng (Dọn dẹp, Bảo trì...)</p>
      </div>

      <div className="bg-white dark:bg-secondary-dark rounded-3xl shadow-lg border border-gray-100 dark:border-neutral-dark p-6 mb-8">
        <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-sm font-medium mb-1">Ngày nhận phòng</label>
            <input
              type="date"
              className="w-full border-2 border-gray-200 dark:border-neutral-dark rounded-xl px-4 py-2 bg-transparent focus:border-primary-main outline-none"
              value={searchForm.checkIn}
              onChange={(e) => setSearchForm({ ...searchForm, checkIn: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Ngày trả phòng</label>
            <input
              type="date"
              className="w-full border-2 border-gray-200 dark:border-neutral-dark rounded-xl px-4 py-2 bg-transparent focus:border-primary-main outline-none"
              value={searchForm.checkOut}
              onChange={(e) => setSearchForm({ ...searchForm, checkOut: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Loại thú cưng</label>
            <select
              className="w-full border-2 border-gray-200 dark:border-neutral-dark rounded-xl px-4 py-2 bg-transparent focus:border-primary-main outline-none"
              value={searchForm.petType}
              onChange={(e) => setSearchForm({ ...searchForm, petType: e.target.value })}
              required
            >
              <option value="DOG">Chó (DOG)</option>
              <option value="CAT">Mèo (CAT)</option>
            </select>
          </div>
          <div>
            <button
              type="submit"
              className="w-full py-2.5 bg-primary-main hover:bg-primary-dark text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              disabled={loading}
            >
              <FaSearch /> Lọc Phòng
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white dark:bg-secondary-dark rounded-3xl shadow-lg border border-gray-100 dark:border-neutral-dark overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-neutral-dark/50 text-gray-500 dark:text-gray-400 text-sm border-b border-gray-100 dark:border-neutral-dark">
                <th className="p-4 font-medium">Số Phòng</th>
                <th className="p-4 font-medium">Loại / Phân khúc</th>
                <th className="p-4 font-medium">Dành cho</th>
                <th className="p-4 font-medium">Giá / Đêm</th>
                <th className="p-4 font-medium">Trạng thái hiện tại</th>
                <th className="p-4 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-gray-500">
                    <FaSpinner className="animate-spin inline-block mr-2" /> Đang tìm kiếm phòng...
                  </td>
                </tr>
              ) : rooms.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-gray-500 italic">
                    Không tìm thấy phòng nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                rooms.map((room) => (
                  <tr
                    key={room.id || room._id}
                    className="border-b border-gray-50 dark:border-neutral-dark hover:bg-gray-50 dark:hover:bg-neutral-dark/30 transition-colors"
                  >
                    <td className="p-4">
                      <div className="font-bold text-primary-dark text-lg">{room.roomNumber}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-medium">{room.type}</div>
                      <div className="text-sm text-gray-500">Sức chứa: {room.capacity}</div>
                    </td>
                    <td className="p-4 font-medium">
                      {room.petType.join(", ")}
                    </td>
                    <td className="p-4 font-medium text-green-600 dark:text-green-400">
                      {room.pricePerNight?.toLocaleString()} VND
                    </td>
                    <td className="p-4">
                      {getStatusBadge(room.status)}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleOpenUpdate(room)}
                        className="bg-gray-100 hover:bg-gray-200 dark:bg-neutral-dark dark:hover:bg-gray-700 text-gray-800 dark:text-white px-4 py-2 rounded-full text-sm font-medium transition-colors inline-flex items-center gap-2"
                      >
                        <FaEdit /> Sửa Trạng thái
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Cập nhật Phòng */}
      {isUpdateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl shadow-xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200">
            <h2 className="text-2xl font-bold font-display mb-4">Cập nhật Trạng thái Phòng {selectedRoom?.roomNumber}</h2>
            <form onSubmit={submitUpdateStatus} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Trạng thái <span className="text-red-500">*</span></label>
                <select
                  required
                  className="w-full border-2 border-gray-200 dark:border-neutral-dark rounded-xl px-4 py-2 bg-transparent focus:border-primary-main outline-none"
                  value={statusInput}
                  onChange={(e) => setStatusInput(e.target.value)}
                >
                  <option value="AVAILABLE">AVAILABLE (Trống)</option>
                  <option value="RESERVED">RESERVED (Đã đặt)</option>
                  <option value="OCCUPIED">OCCUPIED (Có khách)</option>
                  <option value="MAINTENANCE">MAINTENANCE (Bảo trì)</option>
                  <option value="DIRTY">DIRTY (Chưa dọn)</option>
                </select>
                <p className="text-xs text-gray-500 mt-2">
                  * Ghi chú: Chuyển phòng từ DIRTY sang AVAILABLE sau khi nhân viên đã dọn dẹp vệ sinh xong.
                </p>
              </div>
              
              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setIsUpdateModalOpen(false)}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-3 bg-primary-main hover:bg-primary-dark text-white font-bold rounded-xl transition-colors disabled:opacity-50"
                >
                  {actionLoading ? "Đang xử lý..." : "Cập nhật"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
