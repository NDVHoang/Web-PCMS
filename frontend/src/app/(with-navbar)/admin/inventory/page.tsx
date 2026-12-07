"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { inventoryService, InventoryBatch } from "@/services/inventory.service";
import { medicationService, Medication } from "@/services/medication.service";
import {
  PackageSearch,
  Search,
  ArrowRightLeft,
  X,
  AlertTriangle,
  Loader2,
  Pencil,
  Trash2,
  PackagePlus,
} from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import PaginationControl from "@/components/common/PaginationControl";
import * as z from "zod";
import LayoutToggle, { ViewMode } from "@/components/common/LayoutToggle";

// Zod Schema
const receiveSchema = z.object({
  medicationId: z.string().regex(/^[a-f0-9]{24}$/, "Vui lòng chọn thuốc"),
  batchNo: z.string().min(1, "Số lô không được để trống").max(100),
  quantity: z.string().transform(v => parseInt(v)).refine(val => !isNaN(val) && val >= 1, "Số lượng tối thiểu 1"),
  minQuantity: z.string().optional().transform(v => v ? parseInt(v) : undefined),
  receivedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Định dạng ngày YYYY-MM-DD").optional(),
  expireDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Định dạng ngày YYYY-MM-DD"),
  supplier: z.string().max(200).optional(),
  unitCost: z.string().optional().transform(v => v ? parseFloat(v) : undefined),
});

const adjustSchema = z.object({
  newQuantity: z.string().transform(v => parseInt(v)).refine(val => !isNaN(val) && val >= 0, "Số lượng tối thiểu 0"),
  reason: z.string().min(5, "Lý do ít nhất 5 ký tự").max(500),
});

const SPECIES_OPTIONS = [
  { value: "", label: "-- Tất cả loài --" },
  { value: "DOG", label: "Chó (DOG)" },
  { value: "CAT", label: "Mèo (CAT)" },
  { value: "BIRD", label: "Chim (BIRD)" },
  { value: "RABBIT", label: "Thỏ (RABBIT)" },
  { value: "HAMSTER", label: "Hamster" },
  { value: "FISH", label: "Cá (FISH)" },
  { value: "REPTILE", label: "Bò sát (REPTILE)" },
  { value: "OTHER", label: "Khác (OTHER)" },
];

export default function AdminInventoryPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  // Data states
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [medicationsList, setMedicationsList] = useState<Medication[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingData, setLoadingData] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("LIST");

  // Filters
  const [search, setSearch] = useState("");
  // Modals
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState<{ isOpen: boolean; batch: InventoryBatch | null }>({ isOpen: false, batch: null });
  const [showMedicationPicker, setShowMedicationPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerSpecies, setPickerSpecies] = useState("");
  const [selectedMedName, setSelectedMedName] = useState("");

  const [showEditBatchModal, setShowEditBatchModal] = useState<{ isOpen: boolean; batch: InventoryBatch | null }>({ isOpen: false, batch: null });
  const [showEditMedicationPicker, setShowEditMedicationPicker] = useState(false);
  const [editSelectedMedName, setEditSelectedMedName] = useState("");

  const [showDeleteModal, setShowDeleteModal] = useState<{ isOpen: boolean; batch: InventoryBatch | null }>({ isOpen: false, batch: null });
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteBatchConfirm, setDeleteBatchConfirm] = useState("");

  // Forms
  const receiveForm = useForm<z.infer<typeof receiveSchema>>({
    resolver: zodResolver(receiveSchema) as any,
  });

  const editBatchForm = useForm<z.infer<typeof receiveSchema>>({
    resolver: zodResolver(receiveSchema) as any,
  });

  const adjustForm = useForm<z.infer<typeof adjustSchema>>({
    resolver: zodResolver(adjustSchema) as any,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  // Route Guard
  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated || user?.role !== "ADMIN") {
        router.push("/auth/login");
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  // Fetch
  const fetchInventory = async () => {
    try {
      setLoadingData(true);
      // Backend does not support pagination/search natively, it returns all items.
      const data = await inventoryService.getInventory();
      setBatches(data);
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải danh sách kho");
    } finally {
      setLoadingData(false);
    }
  };

  const fetchMedications = async () => {
    try {
      const data = await medicationService.getMedications({ limit: 100 });
      setMedicationsList(data.items);
    } catch (error) {
      console.error("Lỗi lấy danh sách thuốc:", error);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [search, limit]);

  useEffect(() => {
    if (mounted && user?.role === "ADMIN") {
      fetchInventory();
      fetchMedications();
    }
  }, [mounted, user]);

  // Client-side filtering and pagination
  const filteredBatches = batches.filter(b => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (b.batchNo?.toLowerCase().includes(term) || b.medicationName?.toLowerCase().includes(term));
  });

  const totalFiltered = filteredBatches.length;
  const totalPagesCalculated = Math.max(1, Math.ceil(totalFiltered / limit));
  const startRecord = totalFiltered === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(page * limit, totalFiltered);
  const displayedBatches = filteredBatches.slice((page - 1) * limit, page * limit);

  // Medication Picker filter logic
  const filteredPickerMeds = medicationsList.filter(m => {
    const term = pickerSearch.toLowerCase();
    const matchSearch = m.name.toLowerCase().includes(term);
    const matchSpecies = pickerSpecies ? m.speciesApproved?.includes(pickerSpecies as any) : true;
    return matchSearch && matchSpecies;
  });

  const handleSelectMedication = (med: Medication) => {
    receiveForm.setValue("medicationId", med._id, { shouldValidate: true });
    setSelectedMedName(med.name);
    setShowMedicationPicker(false);
  };

  const handleEditSelectMedication = (med: Medication) => {
    editBatchForm.setValue("medicationId", med._id, { shouldValidate: true });
    setEditSelectedMedName(med.name);
    setShowEditMedicationPicker(false);
  };

  const openEditBatchModal = (batch: InventoryBatch) => {
    editBatchForm.reset({
      medicationId: batch.medicationId,
      batchNo: batch.batchNo,
      quantity: batch.quantity.toString() as any,
      minQuantity: batch.minQuantity ? batch.minQuantity.toString() as any : undefined,
      expireDate: batch.expireDate ? new Date(batch.expireDate).toISOString().split('T')[0] : "",
      receivedDate: batch.createdAt ? new Date(batch.createdAt).toISOString().split('T')[0] : undefined,
      supplier: batch.supplier || "",
      unitCost: batch.unitCost ? batch.unitCost.toString() as any : undefined,
    });
    setEditSelectedMedName(batch.medicationName || "Đã chọn thuốc");
    setShowEditBatchModal({ isOpen: true, batch });
  };

  const handleEditBatch = async (data: any) => {
    if (!showEditBatchModal.batch) return;
    try {
      await inventoryService.updateBatch(showEditBatchModal.batch._id, data);
      toast.success("Cập nhật lô hàng thành công");
      setShowEditBatchModal({ isOpen: false, batch: null });
      fetchInventory();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi khi cập nhật");
    }
  };

  // Handlers
  const handleReceive = async (data: any) => {
    try {
      const payload: any = {
        medicationId: data.medicationId,
        batchNo: data.batchNo,
        quantity: Number(data.quantity),
        expireDate: data.expireDate, // should already be YYYY-MM-DD from input type="date"
      };

      if (data.receivedDate && data.receivedDate.trim() !== "") {
        payload.receivedDate = data.receivedDate;
      }
      if (data.minQuantity !== undefined && data.minQuantity !== "") {
        payload.minQuantity = Number(data.minQuantity);
      }
      if (data.supplier && data.supplier.trim() !== "") {
        payload.supplier = data.supplier.trim();
      }
      if (data.unitCost !== undefined && data.unitCost !== "") {
        payload.unitCost = Number(data.unitCost);
      }

      await inventoryService.receiveInventory(payload);
      toast.success(`Nhập kho lô ${data.batchNo} thành công!`);
      setShowReceiveModal(false);
      receiveForm.reset();
      fetchInventory();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi khi nhập kho");
    }
  };

  const handleAdjust = async (data: any) => {
    if (!showAdjustModal.batch) return;
    try {
      await inventoryService.adjustInventory({
        batchId: showAdjustModal.batch._id,
        newQuantity: data.newQuantity,
        reason: data.reason,
      });
      toast.success("Điều chỉnh kho thành công");
      setShowAdjustModal({ isOpen: false, batch: null });
      fetchInventory();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi điều chỉnh kho");
    }
  };

  const openAdjustModal = (batch: InventoryBatch) => {
    adjustForm.reset({
      newQuantity: batch.quantity.toString() as any,
      reason: "",
    });
    setShowAdjustModal({ isOpen: true, batch });
  };

  const openDeleteModal = (batch: InventoryBatch) => {
    setDeleteReason("");
    setDeleteBatchConfirm("");
    setShowDeleteModal({ isOpen: true, batch });
  };

  const handleDeleteBatch = async () => {
    if (!showDeleteModal.batch) return;
    if (deleteBatchConfirm !== showDeleteModal.batch.batchNo) {
      toast.error("Mã lô hàng không khớp!");
      return;
    }
    if (deleteReason.trim().length < 5) {
      toast.error("Vui lòng nhập lý do xóa ít nhất 5 ký tự.");
      return;
    }
    try {
      await inventoryService.deleteBatch(showDeleteModal.batch._id, { reason: deleteReason });
      toast.success("Xóa lô hàng thành công");
      setShowDeleteModal({ isOpen: false, batch: null });
      fetchInventory();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi khi xóa lô hàng");
    }
  };

  if (!mounted || isLoading || user?.role !== "ADMIN") {
    return (
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-gray-200 dark:bg-gray-800 rounded-lg"></div>
        <div className="h-96 w-full bg-gray-100 dark:bg-gray-800 rounded-3xl"></div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 dark:bg-blue-900/30 rounded-2xl shadow-sm text-blue-600 dark:text-blue-400">
              <PackageSearch className="size-7" />
            </div>
            Quản lý Kho thuốc
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm ml-1">Kiểm soát lô hàng nhập, xuất và theo dõi số lượng tồn kho.</p>
        </div>
        <div className="flex items-center gap-3">
         
          <button
            onClick={() => setShowReceiveModal(true)}
            className="group bg-primary-main hover:bg-primary-main/90 text-white font-bold px-6 py-3 rounded-xl flex items-center gap-2 transition-all shadow-md active:scale-95 shrink-0"
          >
            <PackagePlus className="size-5 group-hover:scale-110 transition-transform" /> Nhập kho mới
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-secondary-dark p-5 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative group">
          <Search className="absolute left-4 top-3 size-5 text-gray-400 group-focus-within:text-primary-main transition-colors" />
          <input
            type="text"
            placeholder="Tìm kiếm mã lô, tên thuốc..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl pl-12 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-800 dark:text-gray-200 placeholder:text-gray-400"
          />
        </div>
        <LayoutToggle viewMode={viewMode} onViewModeChange={setViewMode} />
      </div>

      {/* Main Content */}
      <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm flex flex-col overflow-hidden">
        <PaginationControl
          currentPage={page}
          totalPages={totalPagesCalculated}
          onPageChange={setPage}
          total={totalFiltered}
          startRecord={startRecord}
          endRecord={endRecord}
          recordLabel="lô hàng"
          limit={limit}
          onLimitChange={setLimit}
          className="border-0 border-b border-gray-100 dark:border-neutral-dark rounded-none shadow-none bg-gray-50/50 dark:bg-black/20"
        />
        {viewMode === "LIST" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 dark:bg-black/20 border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Mã lô hàng (Batch)</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Tên thuốc</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Tồn kho</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Hạn sử dụng</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider text-right">Điều chỉnh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50">
                {loadingData ? (
                  // Skeleton
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4">
                        <div className="h-4 w-24 bg-gray-200 dark:bg-gray-800 rounded mb-2"></div>
                        <div className="h-3 w-32 bg-gray-100 dark:bg-gray-900 rounded"></div>
                      </td>
                      <td className="px-6 py-4"><div className="h-4 w-32 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                      <td className="px-6 py-4"><div className="h-6 w-12 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                      <td className="px-6 py-4"><div className="h-4 w-20 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                      <td className="px-6 py-4 text-right"><div className="h-8 w-8 bg-gray-200 dark:bg-gray-800 rounded-lg ml-auto"></div></td>
                    </tr>
                  ))
                ) : displayedBatches.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                          <PackageSearch className="size-8 text-gray-400 dark:text-gray-500" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Kho hiện tại trống</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Chưa có lô hàng nào hoặc không khớp với tìm kiếm.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  displayedBatches.map((b) => {
                    const isLow = b.quantity <= (b.minQuantity || 0);
                    return (
                      <tr key={b._id} className="even:bg-gray-50/50 dark:even:bg-white/[0.01] hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-colors duration-200 group">
                        <td className="px-6 py-4">
                          <div className="font-bold text-gray-900 dark:text-white">{b.batchNo}</div>
                          {b.supplier && <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5" title="Nhà cung cấp">{b.supplier}</div>}
                        </td>
                        <td className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300">{b.medicationName || b.medicationId}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            {isLow ? (
                              <span className="px-2.5 py-1 rounded-lg text-sm font-bold bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 inline-flex items-center gap-1.5 border border-red-200 dark:border-red-800/50">
                                {b.quantity} <AlertTriangle className="size-3.5" />
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg text-sm font-bold bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 inline-flex items-center gap-1.5 border border-green-200 dark:border-green-800/50">
                                {b.quantity}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-gray-600 dark:text-gray-400 font-medium text-xs">
                          {new Date(b.expireDate).toLocaleDateString("vi-VN", { year: 'numeric', month: '2-digit', day: '2-digit' })}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button onClick={() => openEditBatchModal(b)} className="p-2.5 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-600 dark:text-blue-500 rounded-xl transition-all border border-transparent hover:border-blue-200 dark:hover:border-blue-700/50" title="Chỉnh sửa thông tin lô">
                              <Pencil className="size-4" />
                            </button>
                            <button onClick={() => openAdjustModal(b)} className="p-2.5 bg-yellow-50 dark:bg-yellow-900/20 hover:bg-yellow-100 dark:hover:bg-yellow-900/40 text-yellow-600 dark:text-yellow-500 rounded-xl transition-all border border-transparent hover:border-yellow-200 dark:hover:border-yellow-700/50" title="Điều chỉnh số lượng">
                              <ArrowRightLeft className="size-4" />
                            </button>
                            <button onClick={() => openDeleteModal(b)} className="p-2.5 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-500 rounded-xl transition-all border border-transparent hover:border-red-200 dark:hover:border-red-700/50" title="Xóa lô hàng">
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 p-6">
            {loadingData ? (
               // Skeleton
                Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-gray-100 dark:bg-gray-800/50 rounded-2xl p-5 h-48 animate-pulse"></div>
                ))
            ) : displayedBatches.length === 0 ? (
                // Empty state
                <div className="col-span-full py-20 text-center flex flex-col items-center">
                  <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                    <PackageSearch className="size-8 text-gray-400 dark:text-gray-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Kho hiện tại trống</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Chưa có lô hàng nào hoặc không khớp với tìm kiếm.</p>
                </div>
            ) : (
              displayedBatches.map((b) => {
                const isLow = b.quantity <= (b.minQuantity || 0);
                const progressPercentage = b.quantity && b.minQuantity ? Math.min(100, Math.round((b.quantity / b.minQuantity) * 100)) : 100;
                return (
                  <div key={b._id} className="bg-[#0a1e1b] rounded-2xl border border-emerald-900/40 p-5 flex flex-col shadow-sm hover:shadow-lg hover:border-emerald-500/50 transition-all group relative">
                    <div className="font-bold text-white text-lg">{b.batchNo}</div>
                    <div className="text-sm text-gray-400 mb-2">{b.medicationName || b.medicationId}</div>
                    <div className="text-xs text-emerald-500/80 mb-4 font-mono">HSD: {b.expireDate ? new Date(b.expireDate).toLocaleDateString("vi-VN") : "N/A"}</div>
                    <div className="w-full bg-gray-800 rounded-full h-2 mb-4 overflow-hidden">
                      <div className={`h-2 rounded-full ${isLow ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${progressPercentage}%` }}></div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-4 border-t border-emerald-900/30 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEditBatchModal(b)} className="p-2 hover:bg-blue-900/30 text-blue-400 rounded-lg transition-all" title="Chỉnh sửa thông tin lô"><Pencil className="size-4" /></button>
                      <button onClick={() => openAdjustModal(b)} className="p-2 hover:bg-yellow-900/30 text-yellow-400 rounded-lg transition-all" title="Điều chỉnh số lượng"><ArrowRightLeft className="size-4" /></button>
                      <button onClick={() => openDeleteModal(b)} className="p-2 hover:bg-red-900/30 text-red-400 rounded-lg transition-all" title="Xóa lô hàng"><Trash2 className="size-4" /></button>
                    </div>

                    <div className="mt-auto">
                      <div className="flex justify-between items-end mb-2">
                        <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">Tồn kho</span>
                        <div className="flex items-center gap-1.5">
                          {isLow && <AlertTriangle className="size-4 text-red-500" />}
                          <span className={`text-xl font-black ${isLow ? 'text-red-500' : 'text-white'}`}>{b.quantity}</span>
                          <span className="text-xs text-gray-500">/ {b.minQuantity || 0} min</span>
                        </div>
                      </div>
                      
                      <div className="w-full bg-gray-800 rounded-full h-2 mt-2 mb-4 overflow-hidden">
                        <div className={`h-2 rounded-full ${isLow ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${progressPercentage}%` }}></div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-4 border-t border-emerald-900/30 opacity-0 group-hover:opacity-100 transition-opacity mt-auto">
                        <button onClick={() => openEditBatchModal(b)} className="p-2 hover:bg-blue-900/30 text-blue-400 rounded-lg transition-all" title="Chỉnh sửa thông tin lô"><Pencil className="size-4" /></button>
                        <button onClick={() => openAdjustModal(b)} className="p-2 hover:bg-yellow-900/30 text-yellow-400 rounded-lg transition-all" title="Điều chỉnh số lượng"><ArrowRightLeft className="size-4" /></button>
                        <button onClick={() => openDeleteModal(b)} className="p-2 hover:bg-red-900/30 text-red-400 rounded-lg transition-all" title="Xóa lô hàng"><Trash2 className="size-4" /></button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            </div>
          )}
      </div>

      {/* TOÀN MÀN HÌNH: Nhập kho */}
      {showReceiveModal && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-gray-50 dark:bg-[#081a17] overflow-y-auto animate-in slide-in-from-bottom-10 duration-300">
          <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-[#134038] sticky top-0 bg-white dark:bg-[#081a17] shadow-sm z-10 px-8">
            <h3 className="text-2xl font-bold font-display text-gray-900 dark:text-white flex items-center gap-3">
              <div className="p-2.5 bg-[#0d2b26]/10 dark:bg-emerald-900/30 rounded-xl text-[#0d2b26] dark:text-emerald-400">
                <PackagePlus className="w-6 h-6" />
              </div>
              Nhập lô thuốc mới
            </h3>
            <button onClick={() => setShowReceiveModal(false)} className="p-3 text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#134038] rounded-full transition-colors flex items-center gap-2 font-bold"><X className="w-6 h-6" /> Đóng</button>
          </div>
          
          <div className="flex-1 w-full max-w-4xl mx-auto py-10 px-4">
            <div className="bg-white dark:bg-[#0b241e] rounded-3xl border border-gray-200 dark:border-[#134038] shadow-xl p-8 md:p-10">
              <form onSubmit={receiveForm.handleSubmit(handleReceive)} className="space-y-6">
              <fieldset disabled={receiveForm.formState.isSubmitting} className="space-y-5 group">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Sản phẩm / Dược phẩm <span className="text-red-500">*</span></label>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="relative flex-1">
                        <input type="text" readOnly value={selectedMedName} placeholder="Chưa chọn thuốc..." className="w-full bg-gray-100 dark:bg-[#081a17]/50 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-3 focus:outline-none transition-all text-gray-900 dark:text-white font-medium cursor-not-allowed opacity-80" />
                        <input type="hidden" {...receiveForm.register("medicationId")} />
                      </div>
                      <button type="button" onClick={() => setShowMedicationPicker(true)} className="bg-[#0d2b26] dark:bg-emerald-600 hover:bg-[#0d2b26]/90 dark:hover:bg-emerald-500 text-white px-5 py-3 rounded-xl font-bold transition-all active:scale-95 flex items-center justify-center gap-2 whitespace-nowrap shadow-sm">
                        <Search className="w-5 h-5" /> Chọn từ danh mục
                      </button>
                    </div>
                    {receiveForm.formState.errors.medicationId && <p className="text-red-500 text-xs mt-1.5 font-medium">{receiveForm.formState.errors.medicationId.message}</p>}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Mã Lô hàng (Batch No) <span className="text-red-500">*</span></label>
                    <input {...receiveForm.register("batchNo")} placeholder="VD: B1-AMOX-0501" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white uppercase font-mono" />
                    {receiveForm.formState.errors.batchNo && <p className="text-red-500 text-xs mt-1.5 font-medium">{receiveForm.formState.errors.batchNo.message}</p>}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Hạn sử dụng <span className="text-red-500">*</span></label>
                    <input type="date" min={new Date().toISOString().split('T')[0]} {...receiveForm.register("expireDate")} className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white dark:[color-scheme:dark]" />
                    {receiveForm.formState.errors.expireDate && <p className="text-red-500 text-xs mt-1.5 font-medium">{receiveForm.formState.errors.expireDate.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Số lượng nhập <span className="text-red-500">*</span></label>
                    <input type="number" {...receiveForm.register("quantity")} min={1} placeholder="VD: 800" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white" />
                    {receiveForm.formState.errors.quantity && <p className="text-red-500 text-xs mt-1.5 font-medium">{receiveForm.formState.errors.quantity.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Tồn kho tối thiểu (Cảnh báo)</label>
                    <input type="number" {...receiveForm.register("minQuantity")} min={1} placeholder="VD: 150 (Mặc định: 10)" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white" />
                  </div>

                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-5 mt-4 pt-6 border-t border-gray-100 dark:border-[#134038]">
                    <div className="md:col-span-2">
                      <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider">Thông tin nhập kho</h4>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Ngày nhập (Mặc định: Hôm nay)</label>
                      <input type="date" defaultValue={new Date().toISOString().split('T')[0]} {...receiveForm.register("receivedDate")} className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white dark:[color-scheme:dark]" />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Nhà cung cấp</label>
                      <input {...receiveForm.register("supplier")} placeholder="VD: Dược thú y miền Bắc" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white" />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Đơn giá nhập</label>
                      <input type="number" step="0.01" {...receiveForm.register("unitCost")} placeholder="VD: 350" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white" />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-4 mt-10 pt-8 border-t border-gray-200 dark:border-[#134038]">
                  <button type="button" onClick={() => setShowReceiveModal(false)} className="px-8 py-3.5 rounded-xl border border-gray-200 dark:border-[#134038] hover:bg-gray-100 dark:hover:bg-[#134038] text-gray-700 dark:text-gray-300 font-bold transition-all active:scale-95 disabled:opacity-50 text-base">Hủy bỏ</button>
                  <button type="submit" className="bg-[#0d2b26] dark:bg-emerald-600 text-white hover:bg-[#0d2b26]/90 dark:hover:bg-emerald-500 font-bold px-10 py-3.5 rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100 flex items-center justify-center min-w-[220px] text-base">
                    {receiveForm.formState.isSubmitting ? (
                      <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Đang xử lý...</>
                    ) : (
                      "Xác nhận Nhập Kho"
                    )}
                  </button>
                </div>
              </fieldset>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TOÀN MÀN HÌNH: Chỉnh sửa lô hàng */}
      {showEditBatchModal.isOpen && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-gray-50 dark:bg-[#081a17] overflow-y-auto animate-in slide-in-from-bottom-10 duration-300">
          <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-[#134038] sticky top-0 bg-white dark:bg-[#081a17] shadow-sm z-10 px-8">
            <h3 className="text-2xl font-bold font-display text-gray-900 dark:text-white flex items-center gap-3">
              <div className="p-2.5 bg-[#0d2b26]/10 dark:bg-emerald-900/30 rounded-xl text-[#0d2b26] dark:text-emerald-400">
                <Pencil className="w-6 h-6" />
              </div>
              Chỉnh sửa thông tin lô hàng
            </h3>
            <button onClick={() => setShowEditBatchModal({ isOpen: false, batch: null })} className="p-3 text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#134038] rounded-full transition-colors flex items-center gap-2 font-bold"><X className="w-6 h-6" /> Đóng</button>
          </div>
          
          <div className="flex-1 w-full max-w-4xl mx-auto py-10 px-4">
            <div className="bg-white dark:bg-[#0b241e] rounded-3xl border border-gray-200 dark:border-[#134038] shadow-xl p-8 md:p-10">
              <form onSubmit={editBatchForm.handleSubmit(handleEditBatch)} className="space-y-6">
              <fieldset disabled={editBatchForm.formState.isSubmitting} className="space-y-5 group">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Sản phẩm / Dược phẩm <span className="text-red-500">*</span></label>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="relative flex-1">
                        <input type="text" readOnly value={editSelectedMedName} placeholder="Chưa chọn thuốc..." className="w-full bg-gray-100 dark:bg-[#081a17]/50 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-3 focus:outline-none transition-all text-gray-900 dark:text-white font-medium cursor-not-allowed opacity-80" />
                        <input type="hidden" {...editBatchForm.register("medicationId")} />
                      </div>
                      <button type="button" onClick={() => setShowEditMedicationPicker(true)} className="bg-[#0d2b26] dark:bg-emerald-600 hover:bg-[#0d2b26]/90 dark:hover:bg-emerald-500 text-white px-5 py-3 rounded-xl font-bold transition-all active:scale-95 flex items-center justify-center gap-2 whitespace-nowrap shadow-sm">
                        <Search className="w-5 h-5" /> Chọn lại thuốc
                      </button>
                    </div>
                    {editBatchForm.formState.errors.medicationId && <p className="text-red-500 text-xs mt-1.5 font-medium">{editBatchForm.formState.errors.medicationId.message}</p>}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Mã Lô hàng (Batch No) <span className="text-red-500">*</span></label>
                    <input {...editBatchForm.register("batchNo")} placeholder="VD: B1-AMOX-0501" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white uppercase font-mono" />
                    {editBatchForm.formState.errors.batchNo && <p className="text-red-500 text-xs mt-1.5 font-medium">{editBatchForm.formState.errors.batchNo.message}</p>}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Hạn sử dụng <span className="text-red-500">*</span></label>
                    <input type="date" min={new Date().toISOString().split('T')[0]} {...editBatchForm.register("expireDate")} className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white dark:[color-scheme:dark]" />
                    {editBatchForm.formState.errors.expireDate && <p className="text-red-500 text-xs mt-1.5 font-medium">{editBatchForm.formState.errors.expireDate.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Số lượng nhập <span className="text-red-500">*</span></label>
                    <input type="number" {...editBatchForm.register("quantity")} min={1} placeholder="VD: 800" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white" />
                    {editBatchForm.formState.errors.quantity && <p className="text-red-500 text-xs mt-1.5 font-medium">{editBatchForm.formState.errors.quantity.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Tồn kho tối thiểu (Cảnh báo)</label>
                    <input type="number" {...editBatchForm.register("minQuantity")} min={1} placeholder="VD: 150" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white" />
                  </div>

                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-5 mt-4 pt-6 border-t border-gray-100 dark:border-[#134038]">
                    <div className="md:col-span-2">
                      <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider">Thông tin thêm</h4>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Ngày nhập</label>
                      <input type="date" {...editBatchForm.register("receivedDate")} className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white dark:[color-scheme:dark]" />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Nhà cung cấp</label>
                      <input {...editBatchForm.register("supplier")} placeholder="VD: Dược thú y miền Bắc" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white" />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Đơn giá nhập</label>
                      <input type="number" step="0.01" {...editBatchForm.register("unitCost")} placeholder="VD: 350" className="w-full bg-gray-50 dark:bg-[#0d2b26]/30 border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white" />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-4 mt-10 pt-8 border-t border-gray-200 dark:border-[#134038]">
                  <button type="button" onClick={() => setShowEditBatchModal({ isOpen: false, batch: null })} className="px-8 py-3.5 rounded-xl border border-gray-200 dark:border-[#134038] hover:bg-gray-100 dark:hover:bg-[#134038] text-gray-700 dark:text-gray-300 font-bold transition-all active:scale-95 disabled:opacity-50 text-base">Hủy bỏ</button>
                  <button type="submit" className="bg-[#0d2b26] dark:bg-emerald-600 text-white hover:bg-[#0d2b26]/90 dark:hover:bg-emerald-500 font-bold px-10 py-3.5 rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100 flex items-center justify-center min-w-[220px] text-base">
                    {editBatchForm.formState.isSubmitting ? (
                      <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Đang xử lý...</>
                    ) : (
                      "Lưu thay đổi"
                    )}
                  </button>
                </div>
              </fieldset>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Điều chỉnh số lượng kho */}
      {showAdjustModal.isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#0b241e] w-full max-w-2xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-gray-200 dark:border-[#134038] flex flex-col overflow-hidden max-h-[90vh]">
            {/* Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-[#134038] bg-gray-50/50 dark:bg-[#081a17]">
              <h3 className="text-xl font-bold font-display text-[#0d2b26] dark:text-emerald-400 flex items-center gap-3">
                <div className="p-2 bg-yellow-500/20 rounded-lg text-yellow-500">
                  <ArrowRightLeft className="w-5 h-5" />
                </div>
                Điều chỉnh tồn kho lô {showAdjustModal.batch?.batchNo}
              </h3>
              <button onClick={() => setShowAdjustModal({ isOpen: false, batch: null })} className="text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors bg-white dark:bg-[#134038] hover:bg-gray-100 p-2 rounded-full shadow-sm"><X className="w-5 h-5" /></button>
            </div>
            
            {/* Content */}
            <div className="p-6 md:p-8 overflow-y-auto custom-scrollbar">
              <form onSubmit={adjustForm.handleSubmit(handleAdjust)} className="space-y-6">
                <div className="bg-[#0d2b26]/5 dark:bg-[#0d2b26]/30 p-5 rounded-2xl border border-[#0d2b26]/10 dark:border-[#134038] flex justify-between items-center mb-2">
                  <span className="text-gray-600 dark:text-gray-400 font-bold text-base">Tồn kho hiện tại:</span>
                  <span className="text-2xl font-black text-[#0d2b26] dark:text-emerald-400">{showAdjustModal.batch?.quantity}</span>
                </div>
                
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Số lượng thực tế (mới) <span className="text-red-500">*</span></label>
                    <input type="number" {...adjustForm.register("newQuantity")} min={0} className="w-full bg-gray-50 dark:bg-[#081a17] border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white text-lg font-bold" />
                    {adjustForm.formState.errors.newQuantity && <p className="text-red-500 text-xs mt-1.5 font-medium">{adjustForm.formState.errors.newQuantity.message}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Lý do điều chỉnh (Kiểm kê rớt, bể vỡ...) <span className="text-red-500">*</span></label>
                    <textarea {...adjustForm.register("reason")} rows={4} className="w-full bg-gray-50 dark:bg-[#081a17] border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-gray-900 dark:text-white"></textarea>
                    {adjustForm.formState.errors.reason && <p className="text-red-500 text-xs mt-1.5 font-medium">{adjustForm.formState.errors.reason.message}</p>}
                  </div>
                </div>

                <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100 dark:border-[#134038]">
                  <button type="button" onClick={() => setShowAdjustModal({ isOpen: false, batch: null })} className="px-6 py-2.5 rounded-xl border border-gray-200 dark:border-[#134038] hover:bg-gray-100 dark:hover:bg-[#134038] text-gray-700 dark:text-gray-300 font-bold transition-all active:scale-95 text-sm">Hủy bỏ</button>
                  <button type="submit" disabled={adjustForm.formState.isSubmitting} className="bg-yellow-600 hover:bg-yellow-500 text-white font-bold px-8 py-2.5 rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-50 text-sm flex items-center justify-center">
                    {adjustForm.formState.isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    Lưu điều chỉnh
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {/* MODAL: CHỌN THUỐC NÂNG CAO */}
      {(showMedicationPicker || showEditMedicationPicker) && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#0b241e] w-full max-w-4xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-gray-200 dark:border-[#134038] flex flex-col overflow-hidden max-h-[90vh]">
            {/* Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-[#134038] bg-gray-50/50 dark:bg-[#081a17]">
              <h3 className="text-xl font-bold font-display text-[#0d2b26] dark:text-emerald-400 flex items-center gap-2">
                <Search className="w-5 h-5" /> Chọn dược phẩm từ danh mục
              </h3>
              <button onClick={() => { setShowMedicationPicker(false); setShowEditMedicationPicker(false); }} className="text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors bg-white dark:bg-[#134038] hover:bg-gray-100 p-2 rounded-full shadow-sm"><X className="w-5 h-5" /></button>
            </div>
            
            {/* Toolbar */}
            <div className="p-4 border-b border-gray-100 dark:border-[#134038] bg-white dark:bg-[#0b241e] flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input 
                  type="text" 
                  placeholder="Tìm theo mã hoặc tên thuốc..." 
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-[#081a17] border border-gray-200 dark:border-[#134038] rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-sm font-medium dark:text-white"
                />
              </div>
              <select 
                value={pickerSpecies}
                onChange={(e) => setPickerSpecies(e.target.value)}
                className="bg-gray-50 dark:bg-[#081a17] border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] dark:focus:ring-emerald-500 transition-all text-sm font-medium dark:text-white sm:w-48 appearance-none cursor-pointer"
              >
                {SPECIES_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-y-auto max-h-[50vh] p-4 bg-gray-50/30 dark:bg-[#081a17]/30 custom-scrollbar relative">
              {loadingData ? (
                <div className="space-y-4 animate-pulse p-4">
                  {[1,2,3,4].map(i => (
                    <div key={i} className="flex justify-between items-center">
                      <div className="w-48 h-10 bg-gray-200 dark:bg-[#134038] rounded-lg"></div>
                      <div className="w-24 h-10 bg-gray-200 dark:bg-[#134038] rounded-lg"></div>
                      <div className="w-24 h-10 bg-gray-200 dark:bg-[#134038] rounded-lg"></div>
                    </div>
                  ))}
                </div>
              ) : filteredPickerMeds.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 bg-gray-100 dark:bg-[#134038] rounded-full flex items-center justify-center mb-4">
                    <Search className="w-8 h-8 text-gray-400 dark:text-emerald-500/50" />
                  </div>
                  <p className="text-gray-500 dark:text-gray-400 font-medium">Không tìm thấy dược phẩm nào khớp với từ khóa.</p>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#0b241e] rounded-xl border border-gray-200 dark:border-[#134038] overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-[#134038] bg-gray-50/50 dark:bg-[#134038]/20">
                        <th className="py-3 px-4 font-bold text-xs uppercase text-gray-500 dark:text-gray-400 tracking-wider">Mã / Tên thuốc</th>
                        <th className="py-3 px-4 font-bold text-xs uppercase text-gray-500 dark:text-gray-400 tracking-wider hidden sm:table-cell">Phân loại</th>
                        <th className="py-3 px-4 font-bold text-xs uppercase text-gray-500 dark:text-gray-400 tracking-wider hidden md:table-cell">Chỉ định</th>
                        <th className="py-3 px-4 font-bold text-xs uppercase text-gray-500 dark:text-gray-400 tracking-wider text-right w-24">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPickerMeds.map((med) => (
                        <tr key={med._id} className="border-b border-gray-100 dark:border-[#134038]/50 hover:bg-gray-50 dark:hover:bg-[#134038]/30 transition-colors group">
                          <td className="py-4 px-4">
                            <div className="flex flex-col">
                              <span className="font-bold text-gray-900 dark:text-white text-sm">{med.name}</span>
                              <span className="text-[11px] text-gray-500 mt-0.5">{med.genericName || "Không có tên gốc"}</span>
                            </div>
                          </td>
                          <td className="py-4 px-4 hidden sm:table-cell text-sm text-gray-600 dark:text-gray-300">
                            {med.category || "-"}
                          </td>
                          <td className="py-4 px-4 hidden md:table-cell">
                            <div className="flex flex-wrap gap-1">
                              {med.speciesApproved?.slice(0, 2).map((s: string) => (
                                <span key={s} className="text-[10px] bg-blue-100 text-blue-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-full font-bold">
                                  {s}
                                </span>
                              ))}
                              {med.speciesApproved && med.speciesApproved.length > 2 && (
                                <span className="text-[10px] bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 px-2 py-0.5 rounded-full font-bold">+{med.speciesApproved.length - 2}</span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-4 text-right">
                            <button 
                              type="button"
                              onClick={() => showEditMedicationPicker ? handleEditSelectMedication(med) : handleSelectMedication(med)}
                              className="bg-gray-100 text-[#0d2b26] hover:bg-[#0d2b26] hover:text-white dark:bg-[#134038] dark:text-emerald-400 dark:hover:bg-emerald-500 dark:hover:text-gray-900 px-3 py-1.5 rounded-lg font-bold text-xs transition-all active:scale-95 shadow-sm opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                            >
                              Chọn
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TOÀN MÀN HÌNH: Xóa lô hàng */}
      {showDeleteModal.isOpen && showDeleteModal.batch && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in p-4">
          <div className="bg-white dark:bg-secondary-dark w-full max-w-lg rounded-3xl shadow-xl overflow-hidden animate-in zoom-in-95 duration-200 border border-gray-100 dark:border-gray-800">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center bg-red-50 dark:bg-red-900/10">
              <h3 className="text-xl font-bold font-display text-red-600 dark:text-red-500 flex items-center gap-2">
                <Trash2 className="size-6" /> Xóa Lô Hàng
              </h3>
              <button onClick={() => setShowDeleteModal({ isOpen: false, batch: null })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-2 rounded-full hover:bg-gray-200/50 dark:hover:bg-gray-800 transition-colors">
                <X className="size-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4 text-gray-700 dark:text-gray-300">
              <p>Bạn đang yêu cầu xóa lô hàng <strong>{showDeleteModal.batch.batchNo}</strong> thuộc thuốc <strong>{showDeleteModal.batch.medicationName}</strong>.</p>
              
              {showDeleteModal.batch.quantity > 0 && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-xl border border-red-100 dark:border-red-800/50 flex gap-2">
                  <AlertTriangle className="size-5 shrink-0 mt-0.5" />
                  <p className="text-sm font-medium">Cảnh báo: Lô hàng này <strong>VẪN CÒN HÀNG</strong> ({showDeleteModal.batch.quantity} sản phẩm).</p>
                </div>
              )}

              {new Date(showDeleteModal.batch.expireDate) > new Date() && (
                <div className="bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 p-3 rounded-xl border border-amber-100 dark:border-amber-800/50 flex gap-2">
                  <AlertTriangle className="size-5 shrink-0 mt-0.5" />
                  <p className="text-sm font-medium">Cảnh báo: Lô hàng này <strong>VẪN CÒN HẠN SỬ DỤNG</strong> (đến {new Date(showDeleteModal.batch.expireDate).toLocaleDateString("vi-VN")}).</p>
                </div>
              )}

              <div className="space-y-4 mt-6">
                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Lý do xóa lô hàng <span className="text-red-500">*</span></label>
                  <textarea
                    value={deleteReason}
                    onChange={e => setDeleteReason(e.target.value)}
                    placeholder="Nhập lý do chi tiết..."
                    className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all min-h-[100px]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Nhập mã lô <strong>{showDeleteModal.batch.batchNo}</strong> để xác nhận <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={deleteBatchConfirm}
                    onChange={e => setDeleteBatchConfirm(e.target.value)}
                    placeholder={showDeleteModal.batch.batchNo}
                    className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-3 bg-gray-50 dark:bg-black/20">
              <button 
                onClick={() => setShowDeleteModal({ isOpen: false, batch: null })}
                className="px-5 py-2.5 rounded-xl font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors"
              >
                Hủy
              </button>
              <button 
                onClick={handleDeleteBatch}
                disabled={deleteBatchConfirm !== showDeleteModal.batch.batchNo || deleteReason.trim().length < 5}
                className="px-5 py-2.5 rounded-xl font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm flex items-center gap-2"
              >
                <Trash2 className="size-4" /> Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
