"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { auditLogService, AuditLog } from "@/services/audit-log.service";
import {
  ShieldAlert,
  Search,
  ChevronLeft,
  ChevronRight,
  MonitorSmartphone,
  CheckCircle2,
  XCircle,
  Clock,
  Filter,
  Inbox
} from "lucide-react";
import { toast } from "sonner";
import LayoutToggle, { ViewMode } from "@/components/common/LayoutToggle";
import PaginationControl from "@/components/common/PaginationControl";

export default function AdminAuditLogsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("LIST");

  const [actionFilter, setActionFilter] = useState("");
  const [resultFilter, setResultFilter] = useState("");

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated || user?.role !== "ADMIN") {
        router.push("/auth/login");
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const fetchLogs = async () => {
    try {
      setLoadingData(true);
      const data = await auditLogService.getAuditLogs({
        page,
        limit,
        action: actionFilter || undefined,
        result: resultFilter || undefined,
      });
      setLogs(data.items);
      setTotalPages(data.pagination.totalPages);
      setTotal(data.pagination.total);
    } catch (error) {
      toast.error("Không thể tải nhật ký hệ thống");
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (mounted && user?.role === "ADMIN") fetchLogs();
  }, [mounted, user, page, actionFilter, resultFilter, limit]);

  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(page * limit, total);

  const handleFilterChange = (setter: any, value: string) => {
    setter(value);
    setPage(1); // Reset page on filter
  };

  if (!mounted || isLoading || user?.role !== "ADMIN") return null;

  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 dark:bg-blue-900/30 rounded-2xl shadow-sm text-blue-600 dark:text-blue-400">
              <ShieldAlert className="size-7" />
            </div>
            Nhật ký Hệ thống
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm ml-1">
            Giám sát toàn bộ lịch sử hoạt động, truy cập và thay đổi dữ liệu quan trọng.
          </p>
        </div>
        <LayoutToggle viewMode={viewMode} onViewModeChange={setViewMode} />
      </div>

      {/* ── Filters ── */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div className="bg-white dark:bg-[#0b241e] p-2.5 rounded-2xl border border-gray-200 dark:border-[#134038] flex flex-col sm:flex-row gap-4 shadow-sm xl:max-w-md w-full">
          <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 font-bold px-3 shrink-0">
            <Filter className="size-4" /> Hành động
          </div>
          <select
            value={actionFilter}
            onChange={(e) => handleFilterChange(setActionFilter, e.target.value)}
            className="flex-1 bg-white dark:bg-[#081a17] border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all cursor-pointer text-gray-800 dark:text-gray-200"
          >
            <option className="bg-white dark:bg-[#081a17]" value="">Tất cả Hành động</option>
            <option className="bg-white dark:bg-[#081a17]" value="LOGIN">Đăng nhập</option>
            <option className="bg-white dark:bg-[#081a17]" value="LOGOUT">Đăng xuất</option>
            <option className="bg-white dark:bg-[#081a17]" value="CREATE_USER">Tạo người dùng</option>
            <option className="bg-white dark:bg-[#081a17]" value="UPDATE_USER">Cập nhật người dùng</option>
            <option className="bg-white dark:bg-[#081a17]" value="LOCK_ACCOUNT">Khóa tài khoản</option>
            <option className="bg-white dark:bg-[#081a17]" value="CREATE_MEDICATION">Thêm Dược phẩm</option>
            <option className="bg-white dark:bg-[#081a17]" value="DELETE_MEDICATION">Xóa Dược phẩm</option>
            <option className="bg-white dark:bg-[#081a17]" value="ADJUST_INVENTORY">Điều chỉnh Kho</option>
          </select>
        </div>

        <div className="bg-white dark:bg-[#0b241e] p-2.5 rounded-2xl border border-gray-200 dark:border-[#134038] inline-flex gap-2 shadow-sm max-w-full overflow-x-auto custom-scrollbar w-max">
          <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 font-bold px-3 border-r border-gray-200 dark:border-[#134038] shrink-0 hidden sm:flex">
            <Filter className="size-4" /> Kết quả
          </div>
          {[
            { value: "", label: "Tất cả", icon: null, color: "bg-[#0d2b26] dark:bg-emerald-600 text-white" },
            { value: "SUCCESS", label: "Thành công", icon: <CheckCircle2 className="size-4" />, color: "bg-green-600 text-white" },
            { value: "FAILED", label: "Thất bại", icon: <XCircle className="size-4" />, color: "bg-red-600 text-white" },
          ].map(opt => {
            const isActive = resultFilter === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => handleFilterChange(setResultFilter, opt.value)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap active:scale-95 shrink-0 ${
                  isActive
                    ? `${opt.color} shadow-md`
                    : 'bg-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#134038]'
                }`}
              >
                {opt.icon}
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>



      {/* ── Table Container ── */}
      <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm overflow-hidden flex flex-col min-h-[500px]">
        <PaginationControl
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          total={total}
          startRecord={startRecord}
          endRecord={endRecord}
          recordLabel="bản ghi"
          limit={limit}
          onLimitChange={setLimit}
          className="border-0 border-b border-gray-100 dark:border-neutral-dark rounded-none shadow-none bg-gray-50/50 dark:bg-black/20"
        />
        {viewMode === 'LIST' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 dark:bg-black/20 border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Thời gian</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Người thực hiện</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Hành động</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Đối tượng / Chi tiết</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Thiết bị / IP</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider text-right">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50">
                {loadingData ? (
                  // Skeleton Loading
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4"><div className="h-4 w-24 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                      <td className="px-6 py-4">
                        <div className="h-4 w-32 bg-gray-200 dark:bg-gray-800 rounded mb-2"></div>
                        <div className="h-3 w-24 bg-gray-100 dark:bg-gray-900 rounded"></div>
                      </td>
                      <td className="px-6 py-4"><div className="h-6 w-20 bg-gray-200 dark:bg-gray-800 rounded-full"></div></td>
                      <td className="px-6 py-4"><div className="h-4 w-40 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                      <td className="px-6 py-4"><div className="h-4 w-20 bg-gray-200 dark:bg-gray-800 rounded"></div></td>
                      <td className="px-6 py-4 text-right"><div className="h-6 w-16 bg-gray-200 dark:bg-gray-800 rounded-full ml-auto"></div></td>
                    </tr>
                  ))
                ) : logs.length === 0 ? (
                  // Empty State
                  <tr>
                    <td colSpan={6} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <Inbox className="size-16 text-gray-300 dark:text-gray-700 mb-4" />
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Không tìm thấy bản ghi</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Chưa có hoạt động nào khớp với bộ lọc của bạn.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="even:bg-gray-50/50 dark:even:bg-white/[0.01] hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-colors duration-200">
                      <td className="px-6 py-4 text-gray-500 dark:text-gray-400 font-medium text-xs">
                        <div className="flex items-center gap-1.5"><Clock className="size-3.5"/> {new Date(log.timestamp).toLocaleString("vi-VN")}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-gray-900 dark:text-white">{log.performedBy.fullName || log.performedBy.email || log.performedBy.id}</div>
                        {log.performedBy.email && <div className="text-gray-500 dark:text-gray-400 text-xs mt-0.5">{log.performedBy.email}</div>}
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg text-xs font-bold tracking-wide uppercase">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {log.targetUser ? (
                          <div className="text-sm text-gray-600 dark:text-gray-300">Mục tiêu: <span className="font-bold text-gray-900 dark:text-white">{log.targetUser.email || log.targetUser.id}</span></div>
                        ) : (
                          <div className="text-gray-400 dark:text-gray-600">-</div>
                        )}
                        {log.reason && <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate max-w-[200px]" title={log.reason}>Lý do: {log.reason}</div>}
                      </td>
                      <td className="px-6 py-4 text-gray-500 dark:text-gray-400 font-mono text-xs">
                        <div>{log.ipAddress}</div>
                        <div className="flex items-center gap-1 mt-1 text-[10px] opacity-70 max-w-[150px] truncate" title={log.userAgent}>
                          <MonitorSmartphone className="size-3" /> {log.userAgent}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {log.result === 'SUCCESS' ? (
                          <span className="px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase inline-flex items-center gap-1.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                            <CheckCircle2 className="size-3.5" /> SUCCESS
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase inline-flex items-center gap-1.5 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400">
                            <XCircle className="size-3.5" /> FAILED
                          </span>
                        )}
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
              // Skeleton for grid
              Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="bg-gray-100 dark:bg-gray-800/50 rounded-2xl p-5 h-40 animate-pulse"></div>
              ))
            ) : logs.length === 0 ? (
               // Empty State
               <div className="col-span-full py-20 text-center flex flex-col items-center">
                  <Inbox className="size-16 text-gray-300 dark:text-gray-700 mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Không tìm thấy bản ghi</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Chưa có hoạt động nào khớp với bộ lọc của bạn.</p>
               </div>
            ) : (
              logs.map((log) => {
                let badgeColor = 'bg-gray-800/50 text-gray-400 border-gray-700/50';
                if (log.action.includes('CREATE')) badgeColor = 'bg-green-900/30 text-green-400 border-green-800/50';
                if (log.action.includes('UPDATE')) badgeColor = 'bg-blue-900/30 text-blue-400 border-blue-800/50';
                if (log.action.includes('DELETE')) badgeColor = 'bg-red-900/30 text-red-400 border-red-800/50';
                if (log.action.includes('LOGIN') || log.action.includes('LOGOUT')) badgeColor = 'bg-teal-900/30 text-teal-400 border-teal-800/50';
                
                return (
                  <div key={log.id} className="bg-[#0a1e1b] rounded-2xl border border-emerald-900/40 p-5 flex flex-col shadow-sm hover:shadow-lg hover:border-emerald-500/50 transition-all">
                    <div className="flex justify-between items-start mb-4">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold tracking-wider uppercase border ${badgeColor}`}>
                        {log.action}
                      </span>
                      {log.result === 'SUCCESS' ? (
                        <CheckCircle2 className="size-5 text-green-500" />
                      ) : (
                        <XCircle className="size-5 text-red-500" />
                      )}
                    </div>
                    
                    <div className="font-bold text-white mb-1 truncate">{log.performedBy.fullName || log.performedBy.email || log.performedBy.id}</div>
                    
                    {log.targetUser && (
                      <div className="text-xs text-emerald-500/70 mb-2 truncate">
                        Mục tiêu: {log.targetUser.email || log.targetUser.id}
                      </div>
                    )}
                    
                    <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-auto pt-4 border-t border-emerald-900/30">
                      <Clock className="size-3.5"/> {new Date(log.timestamp).toLocaleString("vi-VN")}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
