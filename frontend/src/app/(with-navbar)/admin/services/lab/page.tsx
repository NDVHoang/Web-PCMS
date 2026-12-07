"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { labService, LabService } from "@/services/lab.service";
import {
  Microscope,
  Search,
  Plus,
  X as CloseIcon,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import PaginationControl from "@/components/common/PaginationControl";

const labSchema = z.object({
  testCode: z.string().min(1, "Mã xét nghiệm là bắt buộc"),
  testName: z.string().min(1, "Tên xét nghiệm là bắt buộc"),
  price: z.string().transform(v => parseInt(v)).refine(v => !isNaN(v) && v >= 0, "Giá phải >= 0"),
  description: z.string().optional(),
});

export default function AdminLabServicesPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  const [services, setServices] = useState<LabService[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [search, setSearch] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const form = useForm<z.infer<typeof labSchema>>({
    resolver: zodResolver(labSchema) as any,
  });

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated || user?.role !== "ADMIN") {
        router.push("/auth/login");
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const fetchServices = async () => {
    try {
      setLoadingData(true);
      const data = await labService.getLabServices();
      setServices(data);
    } catch (error) {
      toast.error("Không thể tải danh sách xét nghiệm");
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (mounted && user?.role === "ADMIN") fetchServices();
  }, [mounted, user]);

  const filteredServices = services.filter(s => 
    s.testName.toLowerCase().includes(search.toLowerCase()) || 
    s.testCode.toLowerCase().includes(search.toLowerCase())
  );

  const total = filteredServices.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const currentItems = filteredServices.slice((page - 1) * limit, page * limit);
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(page * limit, total);

  useEffect(() => { setPage(1); }, [search, limit]);

  const handleCreate = async (data: any) => {
    try {
      await labService.createLabService(data);
      toast.success("Thêm dịch vụ xét nghiệm thành công");
      setShowCreateModal(false);
      form.reset();
      fetchServices();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi khi thêm dịch vụ");
    }
  };

  if (!mounted || isLoading || user?.role !== "ADMIN") return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-6 animate-pulse">
      <div className="h-8 w-48 bg-gray-200 dark:bg-gray-800 rounded-lg"></div>
      <div className="h-96 w-full bg-gray-100 dark:bg-gray-800 rounded-3xl"></div>
    </div>
  );

  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 dark:bg-blue-900/30 rounded-2xl shadow-sm text-blue-600 dark:text-blue-400">
              <Microscope className="size-7" />
            </div>
            Dịch vụ Xét nghiệm
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm ml-1">Quản lý danh mục các gói xét nghiệm tại phòng khám.</p>
        </div>
        <button onClick={() => setShowCreateModal(true)} className="group bg-primary-main hover:bg-primary-main/90 text-white font-bold px-5 py-2.5 rounded-xl flex items-center gap-2 transition-all shadow-md hover:shadow-lg active:scale-95">
          <Plus className="size-5 group-hover:rotate-90 transition-transform" /> Thêm Xét nghiệm
        </button>
      </div>

      <div className="bg-white dark:bg-secondary-dark p-5 rounded-3xl border border-gray-100 dark:border-neutral-dark flex shadow-sm">
        <div className="flex-1 relative group max-w-md">
          <Search className="absolute left-4 top-3 size-5 text-gray-400 group-focus-within:text-primary-main transition-colors" />
          <input type="text" placeholder="Tìm kiếm theo mã hoặc tên..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl pl-12 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
        </div>
      </div>

      <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark overflow-hidden shadow-sm min-h-[400px]">
        <PaginationControl
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          total={total}
          startRecord={startRecord}
          endRecord={endRecord}
          recordLabel="xét nghiệm"
          limit={limit}
          onLimitChange={setLimit}
          className="border-0 border-b border-gray-100 dark:border-neutral-dark rounded-none shadow-none bg-gray-50/50 dark:bg-black/20"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-gray-50 dark:bg-black/20 border-b border-gray-100 dark:border-gray-800">
              <tr>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Mã DV</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Tên Xét nghiệm</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Mức giá (VNĐ)</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50">
              {loadingData ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 w-24 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-48 bg-gray-200 dark:bg-gray-800 rounded mb-2"></div>
                      <div className="h-3 w-32 bg-gray-100 dark:bg-gray-900 rounded"></div>
                    </td>
                    <td className="px-6 py-4"><div className="h-5 w-24 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                    <td className="px-6 py-4"><div className="h-6 w-24 bg-gray-200 dark:bg-gray-800 rounded-full"></div></td>
                  </tr>
                ))
              ) : currentItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                        <Microscope className="size-8 text-gray-400 dark:text-gray-500" />
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Không tìm thấy xét nghiệm</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Chưa có dữ liệu xét nghiệm nào khớp với tìm kiếm.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                currentItems.map((s) => (
                  <tr key={s._id} className="even:bg-gray-50/50 dark:even:bg-white/[0.01] hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-colors duration-200 group">
                    <td className="px-6 py-4 font-mono text-xs font-bold text-gray-500 dark:text-gray-400">{s.testCode}</td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-gray-900 dark:text-white">{s.testName}</div>
                      <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400 mt-0.5 truncate max-w-xs">{s.description || "-"}</div>
                    </td>
                    <td className="px-6 py-4 font-bold text-amber-600 dark:text-yellow-400">{s.price.toLocaleString("vi-VN")} ₫</td>
                    <td className="px-6 py-4">
                      {s.isActive ? (
                        <span className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 w-max bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800/50">
                          <CheckCircle2 className="size-3.5" /> Hoạt động
                        </span>
                      ) : (
                        <span className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 w-max bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800/50">
                          <XCircle className="size-3.5" /> Ngừng cung cấp
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark w-full max-w-lg shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-xl font-bold font-display text-gray-900 dark:text-white flex items-center gap-2">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-xl text-blue-600 dark:text-blue-400">
                  <Plus className="size-5" />
                </div>
                Thêm Xét nghiệm mới
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"><CloseIcon className="size-5" /></button>
            </div>
            <form onSubmit={form.handleSubmit(handleCreate)} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Mã Xét nghiệm <span className="text-red-500">*</span></label>
                <input {...form.register("testCode")} placeholder="VD: BLOOD-01" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all uppercase text-gray-900 dark:text-white placeholder:text-gray-400 font-mono" />
                {form.formState.errors.testCode && <p className="text-red-500 text-xs mt-1.5 font-medium">{form.formState.errors.testCode.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Tên Xét nghiệm <span className="text-red-500">*</span></label>
                <input {...form.register("testName")} placeholder="VD: Khám máu tổng quát..." className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
                {form.formState.errors.testName && <p className="text-red-500 text-xs mt-1.5 font-medium">{form.formState.errors.testName.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Mức giá (VNĐ) <span className="text-red-500">*</span></label>
                <input type="number" {...form.register("price")} min={0} placeholder="VD: 150000" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
                {form.formState.errors.price && <p className="text-red-500 text-xs mt-1.5 font-medium">{form.formState.errors.price.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Mô tả chi tiết</label>
                <textarea {...form.register("description")} rows={3} placeholder="Ghi chú thêm về xét nghiệm..." className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400"></textarea>
              </div>
              <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100 dark:border-gray-800">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium transition-all active:scale-95">Hủy</button>
                <button type="submit" disabled={form.formState.isSubmitting} className="bg-primary-main text-white hover:bg-primary-main/90 font-bold px-6 py-2.5 rounded-xl disabled:opacity-50 shadow-md transition-all active:scale-95">Lưu Dịch vụ</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
