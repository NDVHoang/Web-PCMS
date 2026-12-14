"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { paymentService, Payment } from "@/services/payment.service";
import {
  Wallet,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  X as CloseIcon,
  ReceiptText,
  ChevronLeft,
  ChevronRight,
  Search
} from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import PaginationControl from "@/components/common/PaginationControl";

const refundSchema = z.object({
  refundReason: z.string().min(5, "Vui lòng nhập lý do hoàn tiền (ít nhất 5 ký tự)"),
});

export default function AdminPaymentsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  const [payments, setPayments] = useState<Payment[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [showRefundModal, setShowRefundModal] = useState<{ isOpen: boolean; payment: Payment | null }>({ isOpen: false, payment: null });

  // Pagination & Search
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const form = useForm<z.infer<typeof refundSchema>>({
    resolver: zodResolver(refundSchema),
  });

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated || user?.role !== "ADMIN") {
        router.push("/auth/login");
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const fetchPayments = async () => {
    try {
      setLoadingData(true);
      const data = await paymentService.getMyPayments() as unknown as Payment[];
      // Sort by newest first
      data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setPayments(data);
    } catch (error) {
      toast.error("Không thể tải danh sách hóa đơn");
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (mounted && user?.role === "ADMIN") fetchPayments();
  }, [mounted, user]);

  const handleRefund = async (data: any) => {
    if (!showRefundModal.payment) return;
    try {
      await paymentService.refundPayment({
        paymentId: showRefundModal.payment._id,
        refundReason: data.refundReason,
      });
      toast.success("Đã ghi nhận hoàn tiền nội bộ");
      setShowRefundModal({ isOpen: false, payment: null });
      form.reset();
      fetchPayments();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi khi hoàn tiền");
    }
  };

  const openRefundModal = (payment: Payment) => {
    form.reset({ refundReason: "" });
    setShowRefundModal({ isOpen: true, payment });
  };

  // Derived data for pagination
  const filteredPayments = payments.filter(p => {
    const matchSearch = (p.txId?.toLowerCase() || "").includes(search.toLowerCase()) ||
      (p._id.toLowerCase()).includes(search.toLowerCase()) ||
      p.serviceType.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter ? p.status === statusFilter : true;
    return matchSearch && matchStatus;
  });
  
  const total = filteredPayments.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const currentItems = filteredPayments.slice((page - 1) * limit, page * limit);
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(page * limit, total);

  useEffect(() => { setPage(1); }, [search, limit]);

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
            <div className="p-2.5 bg-green-100 dark:bg-green-900/30 rounded-2xl shadow-sm text-green-600 dark:text-green-400">
              <Wallet className="size-7" />
            </div>
            Quản lý Tài chính (Payments)
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm ml-1">Kiểm soát giao dịch thanh toán và hỗ trợ hoàn tiền cho khách hàng.</p>
        </div>
      </div>

      <div className="bg-white dark:bg-secondary-dark p-5 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm flex flex-col gap-4">
        <div className="flex-1 relative group">
          <Search className="absolute left-4 top-3 size-5 text-gray-400 group-focus-within:text-primary-main transition-colors" />
          <input
            type="text"
            placeholder="Tìm kiếm mã giao dịch hoặc loại dịch vụ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl pl-12 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-800 dark:text-gray-200 placeholder:text-gray-400"
          />
        </div>
        
        <div className="bg-white dark:bg-[#0b241e] p-2.5 rounded-2xl border border-gray-200 dark:border-[#134038] inline-flex flex-wrap gap-2 shadow-sm max-w-full overflow-x-auto custom-scrollbar">
          {[
            { value: "", label: "Tất cả", icon: null, color: "bg-[#0d2b26] dark:bg-emerald-600 text-white" },
            { value: "SUCCESS", label: "Thành công", icon: <CheckCircle2 className="size-4" />, color: "bg-green-600 text-white" },
            { value: "PENDING", label: "Đang chờ", icon: <Clock className="size-4" />, color: "bg-amber-500 text-white" },
            { value: "FAILED", label: "Thất bại", icon: <XCircle className="size-4" />, color: "bg-red-600 text-white" },
            { value: "REFUNDED", label: "Đã hoàn", icon: <RotateCcw className="size-4" />, color: "bg-purple-600 text-white" },
            { value: "CANCELLED", label: "Đã hủy", icon: <XCircle className="size-4" />, color: "bg-gray-600 text-white" },
          ].map(status => {
            const isActive = statusFilter === status.value;
            return (
              <button
                key={status.value}
                onClick={() => setStatusFilter(status.value)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap active:scale-95 ${
                  isActive 
                    ? `${status.color} shadow-md` 
                    : 'bg-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#134038]'
                }`}
              >
                {status.icon}
                {status.label}
              </button>
            )
          })}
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
          recordLabel="giao dịch"
          limit={limit}
          onLimitChange={setLimit}
          className="border-0 border-b border-gray-100 dark:border-neutral-dark rounded-none shadow-none bg-gray-50/50 dark:bg-black/20"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-gray-50 dark:bg-black/20 border-b border-gray-100 dark:border-gray-800">
              <tr>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Mã Giao dịch</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Loại Dịch vụ</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Tổng Tiền</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Phương thức</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Trạng thái</th>
                <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50 text-sm">
              {loadingData ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="h-4 w-24 bg-gray-200 dark:bg-gray-800 rounded mb-2"></div>
                      <div className="h-3 w-32 bg-gray-100 dark:bg-gray-900 rounded"></div>
                    </td>
                    <td className="px-6 py-4"><div className="h-4 w-20 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                    <td className="px-6 py-4"><div className="h-5 w-24 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                    <td className="px-6 py-4"><div className="h-4 w-16 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                    <td className="px-6 py-4"><div className="h-6 w-24 bg-gray-200 dark:bg-gray-800 rounded-full"></div></td>
                    <td className="px-6 py-4 text-right"><div className="h-8 w-24 bg-gray-200 dark:bg-gray-800 rounded-lg ml-auto"></div></td>
                  </tr>
                ))
              ) : currentItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                        <Wallet className="size-8 text-gray-400 dark:text-gray-500" />
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Không tìm thấy giao dịch</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Chưa có dữ liệu thanh toán nào khớp với tìm kiếm.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                currentItems.map((p) => (
                  <tr key={p._id} className="even:bg-gray-50/50 dark:even:bg-white/[0.01] hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-colors duration-200 group">
                    <td className="px-6 py-4">
                      <div className="font-mono text-xs font-bold text-gray-900 dark:text-gray-200">{p.txId || p._id}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 flex items-center gap-1.5"><Clock className="size-3"/> {new Date(p.createdAt).toLocaleString("vi-VN")}</div>
                    </td>
                    <td className="px-6 py-4 font-bold text-gray-900 dark:text-white">
                      {p.serviceType}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-amber-600 dark:text-yellow-400">{p.amount.toLocaleString("vi-VN")} ₫</div>
                      {p.discount > 0 && <div className="text-[11px] font-semibold text-green-600 dark:text-green-400 mt-1">Giảm: {p.discount.toLocaleString("vi-VN")} ₫</div>}
                    </td>
                    <td className="px-6 py-4 font-bold text-gray-600 dark:text-gray-300">
                      {p.method}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 w-max border ${
                        p.status === 'SUCCESS' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800/50' :
                        p.status === 'REFUNDED' ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800/50' :
                        p.status === 'FAILED' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800/50' :
                        p.status === 'CANCELLED' ? 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-600' :
                        'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/50'
                      }`}>
                        {p.status === 'SUCCESS' ? <CheckCircle2 className="size-3.5"/> :
                         (p.status === 'FAILED' || p.status === 'CANCELLED') ? <XCircle className="size-3.5"/> :
                         p.status === 'REFUNDED' ? <RotateCcw className="size-3.5"/> :
                         <Clock className="size-3.5"/>}
                        {p.status === 'SUCCESS' ? 'Thành công' : 
                         p.status === 'FAILED' ? 'Thất bại' : 
                         p.status === 'CANCELLED' ? 'Đã hủy' : 
                         p.status === 'REFUNDED' ? 'Đã ghi hoàn tiền' :
                         'Chờ thanh toán'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {p.status === "SUCCESS" && (
                        <button onClick={() => openRefundModal(p)} className="px-3.5 py-2 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-500 font-bold rounded-xl transition-all border border-red-200 dark:border-red-800/50 flex items-center gap-2 ml-auto active:scale-95 shadow-sm">
                          <RotateCcw className="size-4" /> Hoàn tiền
                        </button>
                      )}
                      {p.status === "REFUNDED" && p.refundAmount && (
                        <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20 px-2 py-1 rounded-lg border border-purple-200 dark:border-purple-800/50">
                          Đã hoàn: {p.refundAmount.toLocaleString("vi-VN")} ₫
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

      {showRefundModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark w-full max-w-lg shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-xl font-bold font-display text-red-600 dark:text-red-500 flex items-center gap-2">
                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-xl">
                  <RotateCcw className="size-5" />
                </div>
                Ghi nhận hoàn tiền nội bộ
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">Thao tác chỉ cập nhật hóa đơn và trạng thái dịch vụ. Việc trả tiền thực hiện riêng.</p>
              <button onClick={() => setShowRefundModal({ isOpen: false, payment: null })} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"><CloseIcon className="size-5" /></button>
            </div>
            <form onSubmit={form.handleSubmit(handleRefund)} className="p-6 space-y-5">
              
              <div className="bg-gray-50 dark:bg-black/20 p-5 rounded-2xl border border-gray-200 dark:border-gray-800 text-sm mb-4">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-gray-600 dark:text-gray-400 font-medium">Mã giao dịch:</span>
                  <span className="font-mono font-bold text-gray-900 dark:text-white bg-white dark:bg-gray-800 px-2 py-1 rounded-md border border-gray-200 dark:border-gray-700">{showRefundModal.payment?.txId || showRefundModal.payment?._id}</span>
                </div>
                <div className="flex justify-between items-center mb-4">
                  <span className="text-gray-600 dark:text-gray-400 font-medium">Số tiền gốc:</span>
                  <span className="font-bold text-amber-600 dark:text-yellow-400 text-lg">{showRefundModal.payment?.amount.toLocaleString("vi-VN")} ₫</span>
                </div>
                <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-xl border border-blue-100 dark:border-blue-800/30">
                  <p className="text-blue-800 dark:text-blue-300 text-xs font-medium leading-relaxed">
                    <strong className="block mb-1">Quy định hoàn tiền tự động:</strong>
                    • Hủy trước 24h: Hoàn 100%<br/>
                    • Hủy trước 12h: Hoàn 50%<br/>
                    • Dưới 12h: Không hoàn tiền
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Lý do hoàn tiền <span className="text-red-500">*</span></label>
                <textarea 
                  {...form.register("refundReason")} 
                  rows={3} 
                  placeholder="Vui lòng nhập lý do (vd: Khách hàng yêu cầu hủy lịch...)" 
                  className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500 transition-all text-gray-900 dark:text-white placeholder:text-gray-400"
                ></textarea>
                {form.formState.errors.refundReason && <p className="text-red-500 text-xs mt-1.5 font-medium">{form.formState.errors.refundReason.message}</p>}
              </div>

              <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100 dark:border-gray-800">
                <button type="button" onClick={() => setShowRefundModal({ isOpen: false, payment: null })} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium transition-all active:scale-95">Hủy</button>
                <button type="submit" disabled={form.formState.isSubmitting} className="bg-red-600 hover:bg-red-700 text-white font-bold px-6 py-2.5 rounded-xl disabled:opacity-50 shadow-md transition-all active:scale-95">Ghi nhận nội bộ</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
