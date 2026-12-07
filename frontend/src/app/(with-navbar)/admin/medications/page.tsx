"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { medicationService, Medication } from "@/services/medication.service";
import {
  Pill,
  Search,
  Plus,
  Edit2,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Check,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import LayoutToggle, { ViewMode } from "@/components/common/LayoutToggle";
import PaginationControl from "@/components/common/PaginationControl";

// Constants
const SPECIES_OPTIONS = [
  { value: "DOG", label: "Chó (DOG)" },
  { value: "CAT", label: "Mèo (CAT)" },
  { value: "BIRD", label: "Chim (BIRD)" },
  { value: "RABBIT", label: "Thỏ (RABBIT)" },
  { value: "HAMSTER", label: "Hamster" },
  { value: "FISH", label: "Cá (FISH)" },
  { value: "REPTILE", label: "Bò sát (REPTILE)" },
  { value: "OTHER", label: "Khác (OTHER)" },
];

// Zod Schema
const medicationSchema = z.object({
  code: z.string().optional(),
  name: z.string().min(1, "Tên không được để trống").max(200, "Tối đa 200 ký tự"),
  genericName: z.string().optional(),
  category: z.string().optional(),
  dosageForm: z.string().optional(),
  baseUnit: z.string().optional(),
  manufacturer: z.string().optional(),
  speciesApproved: z.array(z.string()).optional(),
  activeComponents: z.string().optional(),
  excipients: z.string().optional(),
  contraindications: z.string().optional(),
  dosageGuidelines: z.array(z.object({
    species: z.string().min(1, "Chọn loài"),
    min: z.coerce.number(),
    max: z.coerce.number(),
    unit: z.string().min(1, "Đơn vị không được để trống"),
    freq: z.string().min(1, "Tần suất không được để trống"),
  })).optional(),
  requiresPrescription: z.boolean().default(true),
});

type MedicationFormValues = z.infer<typeof medicationSchema>;

export default function AdminMedicationsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  // Data states
  const [medications, setMedications] = useState<Medication[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingData, setLoadingData] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("LIST");

  // Filters
  const [search, setSearch] = useState("");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState<{ isOpen: boolean; med: Medication | null }>({ isOpen: false, med: null });
  const [showEditModal, setShowEditModal] = useState<{ isOpen: boolean; med: Medication | null }>({ isOpen: false, med: null });
  const [showDeleteModal, setShowDeleteModal] = useState<{ isOpen: boolean; med: Medication | null }>({ isOpen: false, med: null });

  // Forms
  const createForm = useForm<MedicationFormValues>({
    resolver: zodResolver(medicationSchema) as any,
    defaultValues: { requiresPrescription: true }
  });

  const editForm = useForm<MedicationFormValues>({
    resolver: zodResolver(medicationSchema) as any,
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
  const fetchMedications = async () => {
    try {
      setLoadingData(true);
      const params: any = { page, limit };
      if (search) params.search = search;

      const data = await medicationService.getMedications(params);
      setMedications(data.items);
      setTotal(data.pagination.total);
      setTotalPages(data.pagination.totalPages);
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải danh sách thuốc");
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [search, limit]);

  useEffect(() => {
    if (mounted && user?.role === "ADMIN") {
      fetchMedications();
    }
  }, [mounted, user, page, search, limit]);

  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(page * limit, total);

  // Parse Helper
  const parseArray = (str?: string) => str ? str.split(",").map(s => s.trim()).filter(Boolean) : undefined;

  const transformPayload = (data: MedicationFormValues) => {
    const payload: any = { ...data };
    // speciesApproved is already an array from the form
    payload.activeComponents = parseArray(data.activeComponents);
    payload.excipients = parseArray(data.excipients);
    payload.contraindications = parseArray(data.contraindications);

    if (data.dosageGuidelines && data.dosageGuidelines.length > 0) {
      const dosageRecord: Record<string, any> = {};
      data.dosageGuidelines.forEach(item => {
        dosageRecord[item.species] = {
          min: item.min,
          max: item.max,
          unit: item.unit,
          freq: item.freq
        };
      });
      payload.dosageGuidelines = dosageRecord;
    } else {
      payload.dosageGuidelines = null; // or undefined
    }
    return payload;
  };

  const handleCreate = async (data: MedicationFormValues) => {
    try {
      const payload = transformPayload(data);
      await medicationService.createMedication(payload);
      toast.success("Thêm thuốc thành công");
      setShowCreateModal(false);
      createForm.reset();
      fetchMedications();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi khi thêm thuốc");
    }
  };

  const handleEdit = async (data: MedicationFormValues) => {
    if (!showEditModal.med) return;
    try {
      const payload = transformPayload(data);
      await medicationService.updateMedication(showEditModal.med._id, payload);
      toast.success("Cập nhật thuốc thành công");
      setShowEditModal({ isOpen: false, med: null });
      fetchMedications();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi cập nhật thuốc");
    }
  };

  const handleDelete = async () => {
    if (!showDeleteModal.med) return;
    try {
      await medicationService.deleteMedication(showDeleteModal.med._id);
      toast.success("Đã xóa thuốc");
      setShowDeleteModal({ isOpen: false, med: null });
      fetchMedications();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi xóa thuốc");
    }
  };

  const openEditModal = (med: Medication) => {
    let dosageGuidelinesArray: any[] = [];
    if (med.dosageGuidelines) {
      dosageGuidelinesArray = Object.entries(med.dosageGuidelines).map(([species, val]: [string, any]) => ({
        species,
        min: val.min,
        max: val.max,
        unit: val.unit,
        freq: val.freq
      }));
    }

    editForm.reset({
      code: (med as any).code || "",
      name: med.name,
      genericName: med.genericName || "",
      category: med.category || "",
      dosageForm: (med as any).dosageForm || "",
      baseUnit: (med as any).baseUnit || "",
      manufacturer: (med as any).manufacturer || "",
      speciesApproved: med.speciesApproved || [],
      activeComponents: med.activeComponents?.join(", ") || "",
      excipients: med.excipients?.join(", ") || "",
      contraindications: med.contraindications?.join(", ") || "",
      dosageGuidelines: dosageGuidelinesArray,
      requiresPrescription: med.requiresPrescription,
    });
    setShowEditModal({ isOpen: true, med });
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
              <Pill className="size-7" />
            </div>
            Quản lý Dược phẩm
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm ml-1">Danh mục các loại thuốc, liều dùng và chỉ định.</p>
        </div>
        <div className="flex items-center gap-3">
         
          <button
            onClick={() => setShowCreateModal(true)}
            className="group bg-primary-main hover:bg-primary-main/90 text-white font-bold px-6 py-3 rounded-xl flex items-center gap-2 transition-all shadow-md active:scale-95 shrink-0"
          >
            <Plus className="size-5 group-hover:rotate-90 transition-transform" /> Thêm thuốc mới
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-secondary-dark p-5 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative group">
          <Search className="absolute left-4 top-3 size-5 text-gray-400 group-focus-within:text-primary-main transition-colors" />
          <input
            type="text"
            placeholder="Tìm kiếm tên thuốc..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl pl-12 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-800 dark:text-gray-200 placeholder:text-gray-400"
          />
        </div>
        <LayoutToggle viewMode={viewMode} onViewModeChange={setViewMode} />
      </div>

      {/* Main Content */}
      <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm flex flex-col min-h-[500px] overflow-hidden">
        <PaginationControl
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          total={total}
          startRecord={startRecord}
          endRecord={endRecord}
          recordLabel="thuốc"
          limit={limit}
          onLimitChange={setLimit}
          className="border-0 border-b border-gray-100 dark:border-neutral-dark rounded-none shadow-none bg-gray-50/50 dark:bg-black/20"
        />
        {loadingData ? (
          <div className="py-20 text-center text-gray-500 dark:text-gray-400 flex flex-col items-center justify-center">
            <div className="size-8 border-2 border-primary-main border-t-transparent rounded-full animate-spin mb-3"></div>
            Đang tải dữ liệu...
          </div>
        ) : medications.length === 0 ? (
          <div className="py-20 text-center">
            <div className="flex flex-col items-center justify-center">
              <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                <Pill className="size-8 text-gray-400 dark:text-gray-500" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Không tìm thấy dược phẩm</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Kho thuốc hiện tại chưa có dữ liệu khớp.</p>
            </div>
          </div>
        ) : viewMode === "LIST" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 dark:bg-black/20 border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Tên thuốc</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Phân loại</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Chỉ định cho</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Đơn thuốc</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50">
                {loadingData ? (
                  // Skeleton
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4">
                        <div className="h-4 w-32 bg-gray-200 dark:bg-gray-800 rounded mb-2"></div>
                        <div className="h-3 w-20 bg-gray-100 dark:bg-gray-900 rounded"></div>
                      </td>
                      <td className="px-6 py-4"><div className="h-4 w-24 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                      <td className="px-6 py-4"><div className="h-6 w-32 bg-gray-200 dark:bg-gray-800 rounded-full"></div></td>
                      <td className="px-6 py-4"><div className="h-6 w-16 bg-gray-200 dark:bg-gray-800 rounded-full"></div></td>
                      <td className="px-6 py-4 text-right"><div className="h-8 w-16 bg-gray-200 dark:bg-gray-800 rounded-lg ml-auto"></div></td>
                    </tr>
                  ))
                ) : medications.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                          <Pill className="size-8 text-gray-400 dark:text-gray-500" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Không tìm thấy dược phẩm</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Kho thuốc hiện tại chưa có dữ liệu khớp.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  medications.map((m) => (
                    <tr key={m._id} className="even:bg-gray-50/50 dark:even:bg-white/[0.01] hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-colors duration-200 group">
                      <td className="px-6 py-4">
                        <div className="font-bold text-gray-900 dark:text-white">{m.name}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{m.genericName || "-"}</div>
                      </td>
                      <td className="px-6 py-4 text-gray-600 dark:text-gray-400 font-medium">{m.category || "-"}</td>
                      <td className="px-6 py-4">
                        <div className="flex gap-1 flex-wrap w-48">
                          {m.speciesApproved && m.speciesApproved.length > 0 ? m.speciesApproved.map(s => (
                            <span key={s} className="px-2.5 py-1 rounded-lg text-[10px] font-bold tracking-wider uppercase bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50">
                              {s}
                            </span>
                          )) : <span className="text-gray-400">-</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold tracking-wider uppercase border ${
                          m.requiresPrescription ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/50' : 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800/50'
                        }`}>
                          {m.requiresPrescription ? 'Cần đơn' : 'Không cần'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2 opacity-70 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => setShowViewModal({ isOpen: true, med: m })} className="p-2.5 bg-gray-50 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl transition-all border border-transparent hover:border-gray-300 dark:hover:border-gray-600" title="Xem">
                            <Eye className="size-4" />
                          </button>
                          <button onClick={() => openEditModal(m)} className="p-2.5 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-600 dark:text-blue-500 rounded-xl transition-all border border-transparent hover:border-blue-200 dark:hover:border-blue-700/50" title="Sửa">
                            <Edit2 className="size-4" />
                          </button>
                          <button onClick={() => setShowDeleteModal({ isOpen: true, med: m })} className="p-2.5 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-500 rounded-xl transition-all border border-transparent hover:border-red-200 dark:hover:border-red-700/50" title="Xóa">
                            <Trash2 className="size-4" />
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
            {loadingData ? (
               // Skeleton
                Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-gray-100 dark:bg-gray-800/50 rounded-2xl p-5 h-48 animate-pulse"></div>
                ))
            ) : medications.length === 0 ? (
                // Empty state
                <div className="col-span-full py-20 text-center flex flex-col items-center">
                  <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                    <Pill className="size-8 text-gray-400 dark:text-gray-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Không tìm thấy dược phẩm</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Kho thuốc hiện tại chưa có dữ liệu khớp.</p>
                </div>
            ) : (
              medications.map((m) => (
                <div key={m._id} className="bg-[#0a1e1b] rounded-2xl border border-emerald-900/40 p-5 flex flex-col shadow-sm hover:shadow-lg hover:border-emerald-500/50 transition-all group relative">
                  <div className="absolute top-4 right-4 flex gap-1">
                    <span className={`px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase border ${
                      m.requiresPrescription ? 'bg-amber-900/30 text-amber-400 border-amber-800/50' : 'bg-green-900/30 text-green-400 border-green-800/50'
                    }`}>
                      {m.requiresPrescription ? 'Cần đơn' : 'Không cần'}
                    </span>
                  </div>

                  <div className="pr-20">
                    <div className="font-bold text-white text-lg group-hover:text-primary-main transition-colors line-clamp-1" title={m.name}>{m.name}</div>
                    <div className="text-xs text-gray-400 mt-0.5 line-clamp-1" title={m.genericName}>{m.genericName || "—"}</div>
                  </div>

                  <div className="mt-4 mb-4">
                    <div className="text-xs text-emerald-500/70 font-semibold mb-1 uppercase tracking-wider">Phân loại</div>
                    <div className="font-medium text-gray-300">{m.category || "—"}</div>
                  </div>

                  <div className="mt-auto">
                    <div className="text-xs text-emerald-500/70 font-semibold mb-2 uppercase tracking-wider">Chỉ định cho</div>
                    <div className="flex gap-1.5 flex-wrap">
                      {m.speciesApproved && m.speciesApproved.length > 0 ? m.speciesApproved.slice(0, 3).map(s => (
                        <span key={s} className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase bg-blue-900/30 text-blue-400 border border-blue-800/50">
                          {s}
                        </span>
                      )) : <span className="text-gray-500 text-sm">—</span>}
                      {m.speciesApproved && m.speciesApproved.length > 3 && (
                        <span className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wider bg-gray-800 text-gray-400 border border-gray-700">
                          +{m.speciesApproved.length - 3}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-emerald-900/30 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => setShowViewModal({ isOpen: true, med: m })} className="p-2 hover:bg-gray-800 text-gray-300 rounded-lg transition-all" title="Xem chi tiết">
                      <Eye className="size-4" />
                    </button>
                    <button onClick={() => openEditModal(m)} className="p-2 hover:bg-blue-900/30 text-blue-400 rounded-lg transition-all" title="Chỉnh sửa">
                      <Edit2 className="size-4" />
                    </button>
                    <button onClick={() => setShowDeleteModal({ isOpen: true, med: m })} className="p-2 hover:bg-red-900/30 text-red-400 rounded-lg transition-all" title="Xóa">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* MODAL: Thêm / Sửa Thuốc */}
      {(showCreateModal || showEditModal.isOpen) && (() => {
        const activeForm = showCreateModal ? createForm : editForm;
        const onSubmit = showCreateModal ? handleCreate : handleEdit;
        const selectedSpecies = activeForm.watch("speciesApproved") || [];
        const dosageList = activeForm.watch("dosageGuidelines") || [];

        const toggleSpecies = (val: string) => {
          if (selectedSpecies.includes(val)) {
            activeForm.setValue("speciesApproved", selectedSpecies.filter(s => s !== val));
          } else {
            activeForm.setValue("speciesApproved", [...selectedSpecies, val]);
          }
        };

        const addDosage = () => {
          activeForm.setValue("dosageGuidelines", [...dosageList, { species: "DOG", min: 0, max: 0, unit: "mg/kg", freq: "BID" }]);
        };

        const removeDosage = (idx: number) => {
          activeForm.setValue("dosageGuidelines", dosageList.filter((_, i) => i !== idx));
        };

        return (
          <div className="fixed inset-0 z-[100] flex flex-col bg-gray-50 dark:bg-[#081a17] overflow-y-auto animate-in slide-in-from-bottom-10 duration-300">
            <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-[#134038] sticky top-0 bg-[#0d2b26] text-white shadow-sm z-10 px-8">
              <h3 className="text-2xl font-bold font-display flex items-center gap-3">
                <div className="p-2.5 bg-white/20 rounded-xl text-white">
                  {showCreateModal ? <Plus className="size-6" /> : <Edit2 className="size-6" />}
                </div>
                {showCreateModal ? "Thêm Dược phẩm mới" : `Sửa Dược phẩm: ${showEditModal.med?.name}`}
              </h3>
              <button onClick={() => { setShowCreateModal(false); setShowEditModal({ isOpen: false, med: null }); }} className="p-3 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors flex items-center gap-2 font-bold"><X className="size-6" /> Đóng</button>
            </div>
            
            <div className="flex-1 w-full max-w-5xl mx-auto py-10 px-4">
              <div className="bg-white dark:bg-[#0b241e] rounded-3xl border border-gray-200 dark:border-[#134038] shadow-xl p-8 md:p-10">
                <form id="medication-form" onSubmit={activeForm.handleSubmit(onSubmit)} className="space-y-8">
                  {/* Section 1: Thông tin cơ bản */}
                  <div>
                    <h4 className="text-sm font-bold text-[#0d2b26] dark:text-emerald-400 uppercase tracking-wider mb-4 border-b border-gray-100 dark:border-gray-800 pb-2">1. Thông tin cơ bản</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Tên thuốc <span className="text-red-500">*</span></label>
                        <input {...activeForm.register("name")} placeholder="VD: Amoxicillin 250mg Capsule" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white" />
                        {(activeForm.formState.errors as any).name && <p className="text-red-500 text-xs mt-1.5 font-medium">{(activeForm.formState.errors as any).name.message}</p>}
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Tên chung (Generic)</label>
                        <input {...activeForm.register("genericName")} placeholder="VD: Amoxicillin" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Mã thuốc</label>
                        <input {...activeForm.register("code")} placeholder="VD: AMX-250" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white uppercase" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Phân loại (Category)</label>
                        <input {...activeForm.register("category")} placeholder="VD: Kháng sinh (ANTIBIOTIC)" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Dạng bào chế</label>
                        <input {...activeForm.register("dosageForm")} placeholder="VD: Viên nang, Dung dịch, Bột..." className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Đơn vị tính</label>
                        <input {...activeForm.register("baseUnit")} placeholder="VD: Viên, Vỉ, Lọ, Gói..." className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Nhà sản xuất</label>
                        <input {...activeForm.register("manufacturer")} placeholder="VD: Pfizer, Zoetis, Virbac..." className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white" />
                      </div>
                      <div className="flex items-center">
                        <label className="flex items-center gap-3 cursor-pointer group mt-6 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors w-max">
                          <div className="relative flex items-center justify-center">
                            <input type="checkbox" {...activeForm.register("requiresPrescription")} className="peer appearance-none w-5 h-5 border-2 border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 checked:bg-[#0d2b26] checked:border-[#0d2b26] dark:checked:bg-emerald-500 dark:checked:border-emerald-500 transition-colors" />
                            <Check className="absolute size-3.5 text-white opacity-0 peer-checked:opacity-100 pointer-events-none" />
                          </div>
                          <span className="text-sm font-bold text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">Bắt buộc kê đơn</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Dược lý & Chỉ định */}
                  <div>
                    <h4 className="text-sm font-bold text-[#0d2b26] dark:text-emerald-400 uppercase tracking-wider mb-4 border-b border-gray-100 dark:border-gray-800 pb-2">2. Dược lý & Chỉ định</h4>
                    
                    <div className="mb-5">
                      <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Chỉ định cho thú (Chọn nhiều)</label>
                      <div className="flex flex-wrap gap-2">
                        {SPECIES_OPTIONS.map((opt) => {
                          const isSelected = selectedSpecies.includes(opt.value);
                          return (
                            <button
                              type="button"
                              key={opt.value}
                              onClick={() => toggleSpecies(opt.value)}
                              className={`px-3 py-1.5 rounded-xl text-sm font-bold flex items-center gap-1.5 transition-all active:scale-95 border ${isSelected ? 'bg-[#0d2b26] border-[#0d2b26] text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-gray-900 shadow-md' : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-[#0d2b26] dark:bg-black/20 dark:border-gray-800 dark:text-gray-400 dark:hover:border-emerald-500'}`}
                            >
                              {opt.label}
                              {isSelected && <X className="size-3.5" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mb-2">
                      <p className="text-xs text-gray-500 font-medium italic">* Nhập nhiều giá trị bằng cách ngăn cách nhau bởi dấu phẩy (,)</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Thành phần hoạt tính</label>
                        <input {...activeForm.register("activeComponents")} placeholder="VD: amoxicillin, clavulanate" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Tá dược</label>
                        <input {...activeForm.register("excipients")} placeholder="VD: lactose, cellulose" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-900 dark:text-white mb-1.5">Chống chỉ định</label>
                        <input {...activeForm.register("contraindications")} placeholder="VD: Suy thận, Mẫn cảm penicillin" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0d2b26] transition-all text-gray-900 dark:text-white" />
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Hướng dẫn liều lượng */}
                  <div>
                    <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-gray-800 pb-2">
                      <h4 className="text-sm font-bold text-[#0d2b26] dark:text-emerald-400 uppercase tracking-wider">3. Hướng dẫn liều lượng theo loài</h4>
                      <button type="button" onClick={addDosage} className="text-sm font-bold text-[#0d2b26] dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors">
                        <Plus className="size-4" /> Thêm hướng dẫn
                      </button>
                    </div>

                    {dosageList.length === 0 ? (
                      <div className="text-center py-6 bg-gray-50 dark:bg-black/20 border border-dashed border-gray-300 dark:border-gray-700 rounded-2xl">
                        <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">Chưa có hướng dẫn liều lượng nào.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {dosageList.map((item: any, idx: number) => (
                          <div key={idx} className="relative bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 pr-12 animate-in slide-in-from-top-2">
                            <button type="button" onClick={() => removeDosage(idx)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all" title="Xóa dòng">
                              <Trash2 className="size-4" />
                            </button>
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-start">
                              <div className="col-span-2 md:col-span-1">
                                <label className="block text-xs font-bold text-gray-500 mb-1">Loài áp dụng</label>
                                <select {...activeForm.register(`dosageGuidelines.${idx}.species`)} className="w-full bg-white dark:bg-secondary-dark border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0d2b26] font-medium">
                                  {SPECIES_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs font-bold text-gray-500 mb-1">Tối thiểu (min)</label>
                                <input type="number" step="any" {...activeForm.register(`dosageGuidelines.${idx}.min`)} placeholder="VD: 5" className="w-full bg-white dark:bg-secondary-dark border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0d2b26]" />
                              </div>
                              <div>
                                <label className="block text-xs font-bold text-gray-500 mb-1">Tối đa (max)</label>
                                <input type="number" step="any" {...activeForm.register(`dosageGuidelines.${idx}.max`)} placeholder="VD: 15" className="w-full bg-white dark:bg-secondary-dark border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0d2b26]" />
                              </div>
                              <div>
                                <label className="block text-xs font-bold text-gray-500 mb-1">Đơn vị (unit)</label>
                                <input type="text" {...activeForm.register(`dosageGuidelines.${idx}.unit`)} placeholder="VD: mg/kg" className="w-full bg-white dark:bg-secondary-dark border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0d2b26]" />
                              </div>
                              <div>
                                <label className="block text-xs font-bold text-gray-500 mb-1">Tần suất (freq)</label>
                                <input type="text" {...activeForm.register(`dosageGuidelines.${idx}.freq`)} placeholder="VD: BID" className="w-full bg-white dark:bg-secondary-dark border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0d2b26]" />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </form>

                <div className="flex justify-end gap-4 mt-10 pt-8 border-t border-gray-200 dark:border-[#134038]">
                  <button type="button" onClick={() => { setShowCreateModal(false); setShowEditModal({ isOpen: false, med: null }); }} className="px-8 py-3.5 rounded-xl border border-gray-200 dark:border-[#134038] hover:bg-gray-100 dark:hover:bg-[#134038] text-gray-700 dark:text-gray-300 font-bold transition-all active:scale-95 disabled:opacity-50 text-base">Hủy bỏ</button>
                  <button type="submit" form="medication-form" disabled={activeForm.formState.isSubmitting} className="bg-[#0d2b26] dark:bg-emerald-600 text-white hover:bg-[#0d2b26]/90 dark:hover:bg-emerald-500 font-bold px-10 py-3.5 rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100 flex items-center justify-center min-w-[220px] text-base">
                    {showCreateModal ? "Thêm Thuốc" : "Lưu Thay Đổi"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: Xóa thuốc */}
      {showDeleteModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark w-full max-w-md shadow-2xl p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-4 mb-4 text-red-600 dark:text-red-500">
              <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-full">
                <AlertTriangle className="size-6" />
              </div>
              <h3 className="text-xl font-bold font-display">Xác nhận xóa thuốc</h3>
            </div>
            <p className="text-gray-600 dark:text-gray-300 mb-6 font-medium">Bạn có chắc chắn muốn xóa thuốc <strong className="text-gray-900 dark:text-white">{showDeleteModal.med?.name}</strong>? Hành động này không thể hoàn tác.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowDeleteModal({ isOpen: false, med: null })} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium transition-all active:scale-95">Hủy</button>
              <button onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-xl font-bold shadow-md transition-all active:scale-95">Đồng ý Xóa</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Xem Chi Tiết Thuốc (A4 Medical Style) */}
      {showViewModal.isOpen && showViewModal.med && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-gray-100 dark:bg-[#081a17] overflow-y-auto animate-in slide-in-from-bottom-10 duration-300">
          {/* Header Bar */}
          <div className="flex justify-between items-center p-6  dark:border-[#134038] sticky top-0  text-white  z-10 px-8">
            <h3 className="text-2xl font-bold font-display flex items-center gap-3">
              <div className="p-2.5 bg-white/20 rounded-xl text-white">
                <Eye className="w-6 h-6" />
              </div>
             
            </h3>
            <button onClick={() => setShowViewModal({ isOpen: false, med: null })} className="p-3 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors flex items-center gap-2 font-bold"><X className="w-6 h-6" /> Đóng</button>
          </div>

          <div className="flex-1 w-full flex justify-center py-10 px-4">
            <div className="relative bg-[#fdfcf8] w-full max-w-4xl min-h-[800px] h-fit mb-10 shadow-[0_10px_40px_rgba(0,0,0,0.2)] rounded-sm border border-gray-300 flex flex-col">
              {/* Ribbon / Top Edge */}
              <div className="h-2 w-full bg-[#0d2b26]"></div>

              <div className="p-10 md:p-14 flex-1 font-serif text-gray-800">
              {/* Header */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b-2 border-[#0d2b26] pb-6 mb-8 gap-4">
                <div>
                  <h1 className="text-3xl font-bold text-[#0d2b26] mb-1 font-sans uppercase tracking-tight">THÔNG TIN DƯỢC PHẨM</h1>
                  <p className="text-sm text-gray-500 font-sans tracking-widest uppercase">Mã Hồ Sơ: {showViewModal.med._id.slice(-6).toUpperCase()}</p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-sans font-bold text-gray-500">KÊ ĐƠN</div>
                  <div className={`text-lg font-bold font-sans uppercase ${showViewModal.med.requiresPrescription ? 'text-amber-600' : 'text-green-600'}`}>
                    {showViewModal.med.requiresPrescription ? "BẮT BUỘC" : "KHÔNG BẮT BUỘC"}
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="space-y-8">
                {/* Section 1 */}
                <div>
                  <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide">1. Định Danh Thuốc</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 font-sans text-sm">
                    <div><span className="text-gray-500 font-semibold block mb-0.5">Tên thương mại:</span><span className="text-lg font-bold text-gray-900">{showViewModal.med.name}</span></div>
                    <div><span className="text-gray-500 font-semibold block mb-0.5">Tên gốc (Generic):</span><span className="text-base text-gray-800">{showViewModal.med.genericName || "Không có"}</span></div>
                    <div><span className="text-gray-500 font-semibold block mb-0.5">Phân loại:</span><span className="text-base text-gray-800">{showViewModal.med.category || "Không có"}</span></div>
                    <div className="flex flex-col"><span className="text-xs font-bold text-gray-400 mb-1 tracking-wider uppercase">Dạng bào chế</span><span className="text-base text-gray-800">{(showViewModal.med as any).dosageForm || "Không có"}</span></div>
                    <div className="flex flex-col"><span className="text-xs font-bold text-gray-400 mb-1 tracking-wider uppercase">Đơn vị cơ bản</span><span className="text-base text-gray-800">{(showViewModal.med as any).baseUnit || "Không có"}</span></div>
                    <div className="flex flex-col"><span className="text-xs font-bold text-gray-400 mb-1 tracking-wider uppercase">Nhà sản xuất</span><span className="text-base text-gray-800">{(showViewModal.med as any).manufacturer || "Không có"}</span></div>
                  </div>
                </div>

                {/* Section 2 */}
                <div>
                  <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide">2. Dược Lý & Chỉ Định</h2>
                  <div className="space-y-4 font-sans text-sm">
                    <div>
                      <span className="text-gray-500 font-semibold block mb-1">Chỉ định cho loài:</span>
                      <div className="flex flex-wrap gap-2">
                        {showViewModal.med.speciesApproved && showViewModal.med.speciesApproved.length > 0 ? (
                          showViewModal.med.speciesApproved.map(s => (
                            <span key={s} className="px-3 py-1 bg-gray-100 border border-gray-300 text-gray-700 font-bold uppercase text-xs rounded-sm tracking-wider">{s}</span>
                          ))
                        ) : (
                          <span className="text-gray-400 italic">Không có chỉ định</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <span className="text-gray-500 font-semibold block mb-1">Thành phần hoạt tính:</span>
                      <p className="text-base text-gray-800 leading-relaxed">{showViewModal.med.activeComponents?.join(", ") || "Không có dữ liệu"}</p>
                    </div>
                    <div>
                      <span className="text-gray-500 font-semibold block mb-1">Tá dược:</span>
                      <p className="text-base text-gray-800 leading-relaxed">{showViewModal.med.excipients?.join(", ") || "Không có dữ liệu"}</p>
                    </div>
                    <div>
                      <span className="text-gray-500 font-semibold block mb-1 text-red-600/80">Chống chỉ định:</span>
                      <p className="text-base text-red-700 font-medium leading-relaxed">{showViewModal.med.contraindications?.join(", ") || "Không có chống chỉ định"}</p>
                    </div>
                  </div>
                </div>

                {/* Section 3 */}
                <div>
                  <h2 className="text-lg font-bold text-[#0d2b26] uppercase border-b border-gray-200 pb-2 mb-4 font-sans tracking-wide">3. Hướng Dẫn Liều Lượng</h2>
                  {showViewModal.med.dosageGuidelines && Object.keys(showViewModal.med.dosageGuidelines).length > 0 ? (
                    <div className="overflow-x-auto border border-gray-200 rounded-sm">
                      <table className="w-full text-left font-sans text-sm border-collapse">
                        <thead className="bg-gray-100">
                          <tr>
                            <th className="p-3 border-b border-gray-200 font-bold text-gray-700">Loài</th>
                            <th className="p-3 border-b border-gray-200 font-bold text-gray-700">Liều tối thiểu</th>
                            <th className="p-3 border-b border-gray-200 font-bold text-gray-700">Liều tối đa</th>
                            <th className="p-3 border-b border-gray-200 font-bold text-gray-700">Đơn vị</th>
                            <th className="p-3 border-b border-gray-200 font-bold text-gray-700">Tần suất</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {Object.entries(showViewModal.med.dosageGuidelines).map(([species, dosage]: [string, any]) => (
                            <tr key={species} className="hover:bg-gray-50 transition-colors">
                              <td className="p-3 font-bold text-[#0d2b26]">{species}</td>
                              <td className="p-3 text-gray-700">{dosage.min}</td>
                              <td className="p-3 text-gray-700">{dosage.max}</td>
                              <td className="p-3 text-gray-700">{dosage.unit}</td>
                              <td className="p-3 text-gray-700">{dosage.freq}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-gray-500 italic font-sans text-sm">Chưa có hướng dẫn liều lượng cụ thể.</p>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="mt-16 pt-6 border-t border-dashed border-gray-300 text-center flex flex-col items-center">
                <div className="w-48 h-12 bg-[url('https://cdn-icons-png.flaticon.com/512/103/103289.png')] bg-contain bg-center bg-no-repeat opacity-20 mb-2"></div>
                <p className="text-xs text-gray-400 font-sans uppercase tracking-widest">Lưu hành nội bộ - Thông tin Dược phẩm</p>
                <p className="text-[10px] text-gray-300 mt-1">Xuất bản: {new Date().toLocaleDateString('vi-VN')}</p>
              </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
