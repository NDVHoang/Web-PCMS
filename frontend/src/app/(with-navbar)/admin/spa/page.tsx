"use client";

import React, { useEffect, useState } from "react";
import { FaPlus, FaEdit, FaTrash } from "react-icons/fa";
import { Scissors } from "lucide-react";
import { toast } from "sonner";
import { groomingService } from "@/services/grooming.service";
import SpaModal from "./SpaModal";
import LayoutToggle, { ViewMode } from "@/components/common/LayoutToggle";
import PaginationControl from "@/components/common/PaginationControl";

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

export default function SpaManagementPage() {
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [petTypeFilter, setPetTypeFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState<ViewMode>("GRID");
  
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<any>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const fetchServices = async () => {
    setLoading(true);
    try {
      const params: any = { page, limit };
      if (petTypeFilter !== "ALL") params.petType = petTypeFilter;
      // Backend might support category, but we'll do client-side if it doesn't
      const res = await groomingService.getServices(params);
      
      let fetchedServices = res.data?.items || [];
      
      // Filter category on client-side if API doesn't support category filter
      if (categoryFilter !== "ALL") {
        fetchedServices = fetchedServices.filter((s: any) => s.category === categoryFilter);
      }
      
      setServices(fetchedServices);
      
      // Update pagination based on response, fallback to length if client filtered
      if (categoryFilter === "ALL") {
        setTotal(res.data?.pagination?.total || fetchedServices.length);
        setTotalPages(res.data?.pagination?.totalPages || 1);
      } else {
        setTotal(fetchedServices.length);
        setTotalPages(Math.ceil(fetchedServices.length / limit));
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi khi tải danh sách dịch vụ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [petTypeFilter, categoryFilter, limit]);

  useEffect(() => {
    fetchServices();
  }, [page, petTypeFilter, categoryFilter, limit]);

  const handleOpenAddModal = () => {
    setEditingService(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (service: any) => {
    setEditingService({
      ...service,
      price: service.price,
    });
    setIsModalOpen(true);
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    // Optimistic UI Update
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, isActive: !currentStatus } : s))
    );

    try {
      await groomingService.updateService(id, { isActive: !currentStatus });
      toast.success("Cập nhật trạng thái thành công");
    } catch (error: any) {
      // Revert if API fails
      setServices((prev) =>
        prev.map((s) => (s.id === id ? { ...s, isActive: currentStatus } : s))
      );
      toast.error(error?.response?.data?.message || "Lỗi cập nhật trạng thái");
    }
  };

  const handleDeleteClick = (id: string) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      await groomingService.deleteService(deleteConfirmId);
      toast.success("Đã ngừng hoạt động dịch vụ");
      setDeleteConfirmId(null);
      fetchServices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi xóa dịch vụ");
    }
  };

  const handleModalSubmit = async (data: any) => {
    try {
      const { id, _id, basePrice, displayPrice, createdAt, updatedAt, __v, ...submitData } = data;

      if (editingService) {
        await groomingService.updateService(editingService.id, submitData);
        toast.success("Cập nhật dịch vụ thành công");
      } else {
        await groomingService.createService(submitData);
        toast.success("Thêm dịch vụ thành công");
      }
      setIsModalOpen(false);
      fetchServices();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Có lỗi xảy ra, vui lòng thử lại");
    }
  };

  const renderPetTypeBadge = (type: string) => {
    const labelMap: Record<string, string> = {
      DOG: "Chó", CAT: "Mèo", BIRD: "Chim", RABBIT: "Thỏ", 
      HAMSTER: "Hamster", FISH: "Cá", REPTILE: "Bò sát", OTHER: "Khác"
    };
    
    if (type === "DOG") return <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full text-xs font-bold border border-blue-200 dark:border-blue-800">Chó</span>;
    if (type === "CAT") return <span className="px-3 py-1 bg-pink-100 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400 rounded-full text-xs font-bold border border-pink-200 dark:border-pink-800">Mèo</span>;
    
    return <span className="px-3 py-1 bg-gray-100 dark:bg-gray-800/50 text-gray-600 dark:text-gray-400 rounded-full text-xs font-bold border border-gray-200 dark:border-gray-700">{labelMap[type] || type}</span>;
  };

  const renderCategoryBadge = (cat: string) => {
    const map: any = {
      BATH: { label: "Tắm", color: "bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400 border-cyan-200 dark:border-cyan-800" },
      TRIM: { label: "Cắt tỉa", color: "bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800" },
      SPA: { label: "Spa", color: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800" },
      NAIL: { label: "Làm móng", color: "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800" },
      FULL_PACKAGE: { label: "Trọn gói", color: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800" },
      SPECIALTY: { label: "Đặc biệt", color: "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800" },
    };
    const mapped = map[cat];
    if (!mapped) return <span className="px-3 py-1 rounded-full text-xs font-bold bg-gray-100 dark:bg-gray-800/50 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700">{cat}</span>;
    return <span className={`px-3 py-1 rounded-full text-xs font-bold border ${mapped.color}`}>{mapped.label}</span>;
  };

  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(page * limit, total);

  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <div className="p-2.5 bg-rose-100 dark:bg-rose-900/30 rounded-2xl shadow-sm text-rose-600 dark:text-rose-400">
              <Scissors className="size-7" />
            </div>
            Dịch vụ Spa & Grooming
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm ml-1">Quản lý danh sách, cấu hình giá cả và các tùy chọn dịch vụ chăm sóc thú cưng.</p>
        </div>
        <div className="flex items-center gap-3">
          
          <button
            onClick={handleOpenAddModal}
            className="group bg-primary-main hover:bg-primary-main/90 text-white font-bold px-5 py-2.5 rounded-xl flex items-center gap-2 transition-all shadow-md hover:shadow-lg active:scale-95 shrink-0"
          >
            <FaPlus className="mr-1" /> Thêm dịch vụ
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
          <select
            value={petTypeFilter}
            onChange={(e) => setPetTypeFilter(e.target.value)}
            className="px-4 py-2.5 bg-white dark:bg-secondary-dark border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 outline-none focus:ring-2 focus:ring-primary-main min-w-[200px] shadow-sm"
          >
            <option value="ALL">Tất cả thú cưng</option>
            <option value="DOG">Chó </option>
            <option value="CAT">Mèo </option>
            <option value="BIRD">Chim </option>
            <option value="RABBIT">Thỏ </option>
            <option value="HAMSTER">Hamster</option>
            <option value="FISH">Cá </option>
            <option value="REPTILE">Bò sát</option>
            <option value="OTHER">Khác</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-4 py-2.5 bg-white dark:bg-secondary-dark border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 outline-none focus:ring-2 focus:ring-primary-main min-w-[200px] shadow-sm"
          >
            <option value="ALL">Tất cả danh mục</option>
            <option value="BATH">Tắm</option>
            <option value="TRIM">Cắt tỉa</option>
            <option value="SPA">Spa</option>
            <option value="NAIL">Làm móng</option>
            <option value="FULL_PACKAGE">Trọn gói</option>
            <option value="SPECIALTY">Đặc biệt</option>
          </select>
        </div>
        
        <div className="flex items-center self-end md:self-auto">
          <LayoutToggle viewMode={viewMode} onViewModeChange={setViewMode} />
        </div>
      </div>

      <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm overflow-hidden flex flex-col min-h-[500px]">
        <PaginationControl
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          total={total}
          startRecord={startRecord}
          endRecord={endRecord}
          recordLabel="dịch vụ"
          limit={limit}
          onLimitChange={setLimit}
          className="border-0 border-b border-gray-100 dark:border-neutral-dark rounded-none shadow-none bg-gray-50/50 dark:bg-black/20"
        />

        {viewMode === "LIST" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 dark:bg-black/20 border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="p-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Tên dịch vụ</th>
                  <th className="p-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Áp dụng</th>
                  <th className="p-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Phân loại</th>
                  <th className="p-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Thời gian</th>
                  <th className="p-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Giá tiêu chuẩn</th>
                  <th className="p-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider text-center">Trạng thái</th>
                  <th className="p-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider text-center">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-gray-500">
                      <div className="w-8 h-8 border-4 border-primary-main/30 border-t-primary-main rounded-full animate-spin mx-auto mb-2"></div>
                      Đang tải dữ liệu...
                    </td>
                  </tr>
                ) : services.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-gray-400">
                      Không tìm thấy dịch vụ nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  services.map((service) => (
                    <tr key={service.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-gray-900 dark:text-white">{service.name}</div>
                        {service.sizeTiers && service.sizeTiers.length > 0 && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Có {service.sizeTiers.length} mức giá theo size</div>
                        )}
                      </td>
                      <td className="p-4">{renderPetTypeBadge(service.petType)}</td>
                      <td className="p-4">{renderCategoryBadge(service.category)}</td>
                      <td className="p-4 text-gray-700 dark:text-gray-300 font-medium">{service.duration} phút</td>
                      <td className="p-4 text-primary-main font-bold">
                        {typeof service.displayPrice === 'string' ? `${service.displayPrice} đ` : formatVND(service.displayPrice)}
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleToggleActive(service.id, service.isActive)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${service.isActive ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'}`}
                        >
                          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${service.isActive ? 'translate-x-6' : 'translate-x-1'}`} />
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            onClick={() => handleOpenEditModal(service)}
                            className="p-2 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                            title="Sửa"
                          >
                            <FaEdit size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteClick(service.id)}
                            className="p-2 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                            title="Ngừng hoạt động"
                          >
                            <FaTrash size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 p-6">
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="bg-gray-100 dark:bg-gray-800/50 rounded-2xl p-5 h-40 animate-pulse"></div>
              ))
            ) : services.length === 0 ? (
              <div className="col-span-full py-10 text-center text-gray-400">Không tìm thấy dịch vụ nào.</div>
            ) : (
              services.map((service) => (
                <div key={service.id} className="bg-white dark:bg-[#0a1e1b] rounded-2xl border border-gray-200 dark:border-emerald-900/40 p-5 flex flex-col shadow-sm hover:shadow-lg hover:border-primary-main/50 transition-all group">
                  <div className="flex justify-between items-start mb-3">
                    <div className="font-bold text-gray-900 dark:text-white text-lg leading-tight group-hover:text-primary-main transition-colors">{service.name}</div>
                    <button
                      onClick={() => handleToggleActive(service.id, service.isActive)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${service.isActive ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'}`}
                    >
                      <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${service.isActive ? 'translate-x-4.5' : 'translate-x-1'}`} />
                    </button>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 mb-4">
                    {renderPetTypeBadge(service.petType)}
                    {renderCategoryBadge(service.category)}
                  </div>
                  
                  <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400 mt-auto pt-4 border-t border-gray-100 dark:border-emerald-900/30">
                    <span className="font-medium">{service.duration} phút</span>
                    <span className="font-bold text-primary-main text-base">
                      {typeof service.displayPrice === 'string' ? `${service.displayPrice} đ` : formatVND(service.displayPrice)}
                    </span>
                  </div>
                  
                  <div className="flex justify-end gap-2 mt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleOpenEditModal(service)}
                      className="p-1.5 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30 rounded-md transition-colors"
                    >
                      <FaEdit size={14} />
                    </button>
                    <button
                      onClick={() => handleDeleteClick(service.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30 rounded-md transition-colors"
                    >
                      <FaTrash size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <SpaModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleModalSubmit}
        initialData={editingService}
      />

      {deleteConfirmId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/50 dark:bg-black/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#0a1e1b] rounded-2xl w-full max-w-md p-6 border border-gray-200 dark:border-emerald-900/50 shadow-2xl">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Xác nhận ngừng hoạt động</h3>
            <p className="text-gray-600 dark:text-gray-300 mb-6">Bạn có chắc muốn ngừng hoạt động dịch vụ này? (Thao tác này sẽ ẩn dịch vụ khỏi khách hàng)</p>
            <div className="flex justify-end gap-4">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
              >
                Hủy
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl font-bold bg-red-600 hover:bg-red-500 text-white transition-all shadow-lg shadow-red-900/20"
              >
                Đồng ý
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
