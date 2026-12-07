"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { userService, User } from "@/services/user.service";
import {
  Users,
  Search,
  Plus,
  Edit2,
  Lock,
  Unlock,
  KeyRound,
  Filter,
  MoreVertical,
  X,
  UserX,
  ChevronLeft,
  ChevronRight,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import UserAvatar from "@/components/common/UserAvatar";
import LayoutToggle, { ViewMode } from "@/components/common/LayoutToggle";
import PaginationControl from "@/components/common/PaginationControl";

const PERMISSION_OPTIONS = [
  { value: "pets:read", label: "Xem Thú cưng" },
  { value: "pets:write", label: "Quản lý Thú cưng" },
  { value: "users:read", label: "Xem Người dùng" },
  { value: "users:write", label: "Quản lý Người dùng" },
  { value: "appointments:read", label: "Xem Lịch hẹn" },
  { value: "appointments:write", label: "Quản lý Lịch hẹn" },
  { value: "inventory:read", label: "Xem Kho hàng" },
  { value: "inventory:write", label: "Quản lý Kho hàng" },
  { value: "medical:read", label: "Xem Hồ sơ bệnh án" },
  { value: "medical:write", label: "Quản lý Hồ sơ bệnh án" },
  { value: "payments:read", label: "Xem Thanh toán" },
  { value: "payments:write", label: "Quản lý Thanh toán" },
  { value: "dashboard:read", label: "Xem Báo cáo/Thống kê" }
];

const getPermissionLabel = (val: string) => {
  const opt = PERMISSION_OPTIONS.find(p => p.value === val);
  return opt ? `${opt.label} (${opt.value})` : val;
};

// Zod Schemas
const createUserSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  fullName: z.string().min(2, "Họ và tên ít nhất 2 ký tự").max(100, "Tối đa 100 ký tự"),
  phone: z.string().regex(/^\+?[0-9]{9,15}$/, "Số điện thoại từ 9-15 số"),
  role: z.enum(["STAFF", "DOCTOR", "ADMIN","OWNER"], { message: "Vui lòng chọn vai trò" }),
  permissions: z.array(z.string()).optional(),
  department: z.string().optional(),
});

const editUserSchema = z.object({
  fullName: z.string().min(2, "Họ và tên ít nhất 2 ký tự").max(100, "Tối đa 100 ký tự"),
  phone: z.string().regex(/^\+?[0-9]{9,15}$/, "Số điện thoại từ 9-15 số"),
  role: z.enum(["STAFF", "DOCTOR", "ADMIN"]),
  permissions: z.array(z.string()).optional(),
  reason: z.string().min(5, "Lý do ít nhất 5 ký tự").max(500, "Tối đa 500 ký tự").optional(),
});

const statusUserSchema = z.object({
  status: z.enum(["ACTIVE", "LOCKED", "DEACTIVATED"]),
  reason: z.string().min(5, "Lý do ít nhất 5 ký tự").max(500),
  lockDurationDays: z.string().optional(),
});

const resetPasswordSchema = z.object({
  reason: z.string().min(5, "Lý do ít nhất 5 ký tự"),
});

export default function AdminUsersPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  // Data states
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingData, setLoadingData] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("LIST");

  // Pagination states

  // Filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState<{ isOpen: boolean; user: User | null }>({ isOpen: false, user: null });
  const [showStatusModal, setShowStatusModal] = useState<{ isOpen: boolean; user: User | null }>({ isOpen: false, user: null });
  const [showPasswordModal, setShowPasswordModal] = useState<{ isOpen: boolean; user: User | null }>({ isOpen: false, user: null });

  // Permissions input state
  const [showPermModal, setShowPermModal] = useState<{ isOpen: boolean; mode: 'create' | 'edit' }>({ isOpen: false, mode: 'create' });
  const [permModalSearch, setPermModalSearch] = useState("");

  // Lock body scroll when any modal is open
  useEffect(() => {
    if (showCreateModal || showEditModal.isOpen || showStatusModal.isOpen || showPasswordModal.isOpen || showPermModal.isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [showCreateModal, showEditModal.isOpen, showStatusModal.isOpen, showPasswordModal.isOpen, showPermModal.isOpen]);

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setShowPermModal({ isOpen: false, mode: 'create' });
  };

  const closeEditModal = () => {
    setShowEditModal({ isOpen: false, user: null });
    setShowPermModal({ isOpen: false, mode: 'create' });
  };

  // Forms
  const createForm = useForm<z.infer<typeof createUserSchema>>({
    resolver: zodResolver(createUserSchema),
  });

  const editForm = useForm<z.infer<typeof editUserSchema>>({
    resolver: zodResolver(editUserSchema),
  });

  const statusForm = useForm<z.infer<typeof statusUserSchema>>({
    resolver: zodResolver(statusUserSchema),
    defaultValues: { status: "ACTIVE" }
  });

  const passwordForm = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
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

  // Fetch Users
  const fetchUsers = async () => {
    try {
      setLoadingData(true);
      const params: any = { page, limit };
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.status = statusFilter;

      const data = await userService.getUsers(params);
      setUsers(data.items);
      setTotal(data.pagination.total);
      setTotalPages(data.pagination.totalPages);
    } catch (error) {
      console.error("Lỗi khi tải danh sách người dùng:", error);
      toast.error("Không thể tải danh sách người dùng");
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, statusFilter, limit]);

  useEffect(() => {
    if (mounted && user?.role === "ADMIN") {
      fetchUsers();
    }
  }, [mounted, user, page, search, roleFilter, statusFilter, limit]);

  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(page * limit, total);

  // Handlers
  const handleCreateUser = async (data: z.infer<typeof createUserSchema>) => {
    try {
      const payload = {
        ...data,
        permissions: data.permissions || [],
      };
      await userService.createUser(payload);
      toast.success("Thêm người dùng thành công");
      closeCreateModal();
      createForm.reset();
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi khi thêm người dùng");
    }
  };

  const handleEditUser = async (data: z.infer<typeof editUserSchema>) => {
    if (!showEditModal.user) return;
    try {
      const payload = {
        ...data,
        permissions: data.permissions || [],
      };
      await userService.updateUser((showEditModal?.user as any)?.id || (showEditModal?.user as any)?._id, payload);
      toast.success("Cập nhật thành công");
      closeEditModal();
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi cập nhật người dùng");
    }
  };

  const handleUpdateStatus = async (data: z.infer<typeof statusUserSchema>) => {
    if (!showStatusModal.user) return;
    try {
      const payload = {
        status: data.status,
        reason: data.reason,
        lockDurationDays: data.lockDurationDays ? parseInt(data.lockDurationDays) : undefined,
      };
      await userService.updateUserStatus(showStatusModal.user.id, payload);
      toast.success("Cập nhật trạng thái thành công");
      setShowStatusModal({ isOpen: false, user: null });
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi cập nhật trạng thái");
    }
  };

  const handleResetPassword = async (data: z.infer<typeof resetPasswordSchema>) => {
    if (!showPasswordModal.user) return;
    try {
      await userService.resetPassword(showPasswordModal.user.id, data);
      toast.success("Khôi phục mật khẩu thành công. Email đã được gửi.");
      setShowPasswordModal({ isOpen: false, user: null });
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Lỗi khôi phục mật khẩu");
    }
  };

  const openEditModal = (u: User) => {
    editForm.reset({
      fullName: u.fullName,
      phone: u.phone,
      role: u.role as any,
      permissions: u.permissions || [],
      reason: "",
    });
    setShowEditModal({ isOpen: true, user: u });
  };

  const openStatusModal = (u: User) => {
    // DEACTIVATED không có trong form select, dùng ACTIVE làm mặc định
    const currentStatus = u.status as "ACTIVE" | "LOCKED" | "DEACTIVATED";
    statusForm.reset({ status: currentStatus, reason: "", lockDurationDays: "" });
    setShowStatusModal({ isOpen: true, user: u });
  };

  const openPasswordModal = (u: User) => {
    passwordForm.reset({ reason: "" });
    setShowPasswordModal({ isOpen: true, user: u });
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
            <div className="p-2.5 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl shadow-sm text-indigo-600 dark:text-indigo-400">
              <Users className="size-7" />
            </div>
            Quản lý Người dùng
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm ml-1">Quản lý tài khoản, phân quyền và trạng thái hoạt động trong hệ thống.</p>
        </div>
        <div className="flex items-center gap-3">
          
          <button
            onClick={() => setShowCreateModal(true)}
            className="group bg-primary-main hover:bg-primary-main/90 text-white font-bold px-5 py-2.5 rounded-xl flex items-center gap-2 transition-all shadow-md hover:shadow-lg active:scale-95 shrink-0"
          >
            <Plus className="size-5 group-hover:rotate-90 transition-transform" /> Thêm người dùng mới
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-secondary-dark p-5 rounded-3xl border border-gray-100 dark:border-neutral-dark flex flex-col md:flex-row gap-4 shadow-sm">
        <div className="flex-1 relative group">
          <Search className="absolute left-4 top-3 size-5 text-gray-400 group-focus-within:text-primary-main transition-colors" />
          <input
            type="text"
            placeholder="Tìm kiếm email, họ tên, SĐT..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl pl-12 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative group min-w-[160px]">
            <Filter className="absolute left-4 top-3 size-5 text-gray-400 group-focus-within:text-emerald-500 transition-colors" />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full bg-white dark:bg-[#081a17] border border-gray-200 dark:border-[#134038] rounded-xl pl-12 pr-8 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-900 dark:text-white appearance-none cursor-pointer font-medium"
            >
              <option className="bg-white dark:bg-[#081a17]" value="">Tất cả Vai trò</option>
              <option className="bg-white dark:bg-[#081a17]" value="ADMIN">Quản trị </option>
              <option className="bg-white dark:bg-[#081a17]" value="DOCTOR">Bác sĩ </option>
              <option className="bg-white dark:bg-[#081a17]" value="STAFF">Nhân viên </option>
              <option className="bg-white dark:bg-[#081a17]" value="OWNER">Chủ nuôi </option>
            </select>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto bg-white dark:bg-[#081a17] border border-gray-200 dark:border-[#134038] rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-900 dark:text-white cursor-pointer font-medium"
          >
            <option className="bg-white dark:bg-[#081a17]" value="">Tất cả Trạng thái</option>
            <option className="bg-white dark:bg-[#081a17]" value="ACTIVE">Hoạt động</option>
            <option className="bg-white dark:bg-[#081a17]" value="LOCKED">Khóa tạm thời</option>
            <option className="bg-white dark:bg-[#081a17]" value="DEACTIVATED">Khóa vĩnh viễn</option>
          </select>
        </div>
        <LayoutToggle viewMode={viewMode} onViewModeChange={setViewMode} />
      </div>

      <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm flex flex-col min-h-[500px] overflow-hidden">
        <PaginationControl
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          total={total}
          startRecord={startRecord}
          endRecord={endRecord}
          recordLabel="người dùng"
          limit={limit}
          onLimitChange={setLimit}
          className="border-0 border-b border-gray-100 dark:border-neutral-dark rounded-none shadow-none bg-gray-50/50 dark:bg-black/20"
        />
        {loadingData ? (
          <div className="py-20 text-center text-gray-500 dark:text-gray-400 flex flex-col items-center justify-center">
            <div className="size-8 border-2 border-primary-main border-t-transparent rounded-full animate-spin mb-3"></div>
            Đang tải dữ liệu...
          </div>
        ) : users.length === 0 ? (
          <div className="py-20 text-center">
            <div className="flex flex-col items-center justify-center">
              <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                <UserX className="size-8 text-gray-400 dark:text-gray-500" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Không tìm thấy người dùng</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Chưa có người dùng nào khớp với tiêu chí tìm kiếm.</p>
            </div>
          </div>
        ) : viewMode === "LIST" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 dark:bg-black/20 border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Người dùng</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Vai trò</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Trạng thái</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider">Ngày tạo</th>
                  <th className="px-6 py-4 font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] tracking-wider text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50">
                {users.map((u) => (
                  <tr key={u._id} className="even:bg-gray-50/50 dark:even:bg-white/[0.01] hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-colors duration-200 group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <UserAvatar 
                            fullName={u.fullName} 
                            photoUrl={u.photoUrl} 
                            status={u.status} 
                            className="w-11 h-11 text-base shrink-0" 
                          />
                        </div>
                        <div>
                          <div className="font-bold text-gray-900 dark:text-white group-hover:text-primary-main dark:group-hover:text-primary-main transition-colors">{u.fullName}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{u.email}</div>
                          <div className="text-xs font-medium text-gray-600 dark:text-gray-300 mt-0.5">{u.phone}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase border ${
                        u.role === 'ADMIN' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800/50' :
                        u.role === 'DOCTOR' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800/50' :
                        u.role === 'STAFF' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800/50' :
                        'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-600'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 w-max border ${
                        u.status === 'ACTIVE' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800/50' :
                        u.status === 'LOCKED' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/50' :
                        'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800/50'
                      }`}>
                        <div className={`size-1.5 rounded-full ${u.status === 'ACTIVE' ? 'bg-green-500' : u.status === 'LOCKED' ? 'bg-amber-500' : 'bg-red-500'}`}></div>
                        <span className="font-bold">{u.status === 'ACTIVE' ? 'Hoạt động' : u.status === 'LOCKED' ? 'Khóa tạm' : 'Khóa vĩnh viễn'}</span>
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-500 dark:text-gray-400 text-sm font-medium">
                      {new Date(u.createdAt).toLocaleDateString("vi-VN", { year: 'numeric', month: 'short', day: 'numeric' })}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEditModal(u)} className="p-2 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg transition-all" title="Sửa thông tin">
                          <Edit2 className="size-4" />
                        </button>
                        <button onClick={() => openStatusModal(u)} className={`p-2 rounded-lg transition-all ${u.status === 'ACTIVE' ? 'hover:bg-amber-50 dark:hover:bg-amber-900/30 text-amber-600 dark:text-amber-400' : 'hover:bg-green-50 dark:hover:bg-green-900/30 text-green-600 dark:text-green-400'}`} title={u.status === 'ACTIVE' ? "Khóa tài khoản" : "Mở khóa tài khoản"}>
                          {u.status === 'ACTIVE' ? <Lock className="size-4" /> : <Unlock className="size-4" />}
                        </button>
                        <button onClick={() => openPasswordModal(u)} className="p-2 hover:bg-purple-50 dark:hover:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-lg transition-all" title="Reset Mật khẩu">
                          <KeyRound className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 p-6">
            {users.map((u) => (
              <div key={u._id} className="bg-[#0a1e1b] rounded-2xl border border-emerald-900/40 p-5 flex flex-col items-center text-center shadow-sm hover:shadow-lg hover:border-emerald-500/50 transition-all group">
                <UserAvatar 
                  fullName={u.fullName} 
                  photoUrl={u.photoUrl} 
                  status={u.status} 
                  className="w-20 h-20 text-2xl mb-4" 
                />
                <h3 className="font-bold text-white text-lg group-hover:text-primary-main transition-colors">{u.fullName}</h3>
                <p className="text-emerald-500/70 text-sm mt-1 mb-1 truncate w-full">{u.email}</p>
                <p className="text-emerald-500/50 text-xs font-mono">{u.phone}</p>
                
                <div className="flex items-center gap-2 mt-4 mb-5">
                  <span className={`px-2 py-1 rounded text-[10px] font-bold tracking-wider uppercase border ${
                    u.role === 'ADMIN' ? 'bg-red-900/30 text-red-400 border-red-800/50' :
                    u.role === 'DOCTOR' ? 'bg-blue-900/30 text-blue-400 border-blue-800/50' :
                    u.role === 'STAFF' ? 'bg-green-900/30 text-green-400 border-green-800/50' :
                    'bg-gray-800 text-gray-300 border-gray-600'
                  }`}>
                    {u.role}
                  </span>
                  <span className={`px-2 py-1 rounded text-[10px] font-bold tracking-wider uppercase flex items-center gap-1 border ${
                    u.status === 'ACTIVE' ? 'bg-green-900/30 text-green-400 border-green-800/50' :
                    u.status === 'LOCKED' ? 'bg-amber-900/30 text-amber-400 border-amber-800/50' :
                    'bg-red-900/30 text-red-400 border-red-800/50'
                  }`}>
                    <div className={`size-1 rounded-full ${u.status === 'ACTIVE' ? 'bg-green-500' : u.status === 'LOCKED' ? 'bg-amber-500' : 'bg-red-500'}`}></div>
                    <span className="font-bold">{u.status === 'ACTIVE' ? 'Hoạt động' : u.status === 'LOCKED' ? 'Khóa tạm' : 'Khóa vĩnh viễn'}</span>
                  </span>
                </div>

                <div className="flex items-center justify-center gap-2 mt-auto pt-4 border-t border-emerald-900/30 w-full opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEditModal(u)} className="p-2 hover:bg-blue-900/30 text-blue-400 rounded-lg transition-all" title="Sửa thông tin">
                    <Edit2 className="size-4" />
                  </button>
                  <button onClick={() => openStatusModal(u)} className={`p-2 rounded-lg transition-all ${u.status === 'ACTIVE' ? 'hover:bg-amber-900/30 text-amber-400' : 'hover:bg-green-900/30 text-green-400'}`} title={u.status === 'ACTIVE' ? "Khóa tài khoản" : "Mở khóa tài khoản"}>
                    {u.status === 'ACTIVE' ? <Lock className="size-4" /> : <Unlock className="size-4" />}
                  </button>
                  <button onClick={() => openPasswordModal(u)} className="p-2 hover:bg-purple-900/30 text-purple-400 rounded-lg transition-all" title="Reset Mật khẩu">
                    <KeyRound className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* PERMISSION SELECTION MODAL */}
      {showPermModal.isOpen && (
        <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 9999 }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowPermModal({ isOpen: false, mode: showPermModal.mode })}></div>
          <div className="bg-white dark:bg-secondary-dark rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden relative flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Chọn Quyền hạn</h3>
              <button onClick={() => setShowPermModal({ isOpen: false, mode: showPermModal.mode })} className="text-gray-400 hover:text-gray-500 transition-colors bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 p-2 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 bg-gray-50/50 dark:bg-black/10">
              {(() => {
                const form = showPermModal.mode === 'create' ? createForm : editForm;
                const selected = (form.watch as any)("permissions") || [];
                
                const togglePerm = (perm: string) => {
                  if (selected.includes(perm)) {
                    (form.setValue as any)("permissions", selected.filter((p: string) => p !== perm));
                  } else {
                    (form.setValue as any)("permissions", [...selected, perm]);
                  }
                };

                return (
                  <div className="space-y-6">
                    {/* Custom search / add */}
                    <div>
                      <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Tìm kiếm hoặc Thêm quyền tùy chỉnh</label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="h-5 w-5 text-gray-400" />
                          </div>
                          <input 
                            type="text" 
                            value={permModalSearch}
                            onChange={e => setPermModalSearch(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && permModalSearch.trim()) {
                                e.preventDefault();
                                if (!selected.includes(permModalSearch.trim())) {
                                  togglePerm(permModalSearch.trim());
                                }
                                setPermModalSearch("");
                              }
                            }}
                            placeholder="VD: admin:super..."
                            className="w-full bg-white dark:bg-secondary-dark border border-gray-200 dark:border-gray-800 rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main text-sm text-gray-900 dark:text-white placeholder:text-gray-400"
                          />
                        </div>
                        <button 
                          type="button"
                          onClick={() => {
                            if (permModalSearch.trim() && !selected.includes(permModalSearch.trim())) {
                              togglePerm(permModalSearch.trim());
                              setPermModalSearch("");
                            }
                          }}
                          className="px-4 py-2.5 bg-primary-main hover:bg-primary-hover text-white rounded-xl font-bold text-sm transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" /> Thêm
                        </button>
                      </div>
                    </div>

                    {/* Grid of predefined options */}
                    <div>
                      <label className="block text-sm font-bold text-gray-900 dark:text-white mb-3">Danh sách Quyền hạn Hệ thống</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {PERMISSION_OPTIONS.filter(p => p.label.toLowerCase().includes(permModalSearch.toLowerCase()) || p.value.toLowerCase().includes(permModalSearch.toLowerCase())).map((opt) => {
                          const isSelected = selected.includes(opt.value);
                          return (
                            <div 
                              key={opt.value}
                              onClick={() => togglePerm(opt.value)}
                              className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all hover:scale-[1.01] ${isSelected ? 'border-primary-main bg-primary-main/5 dark:bg-primary-main/10 shadow-sm shadow-primary-main/10' : 'border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700 bg-white dark:bg-secondary-dark hover:shadow-md'}`}
                            >
                              <div className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${isSelected ? 'bg-primary-main border-primary-main text-white' : 'border-gray-300 dark:border-gray-600'}`}>
                                {isSelected && <Check className="w-3.5 h-3.5" />}
                              </div>
                              <div className="flex-1">
                                <p className={`text-sm font-bold ${isSelected ? 'text-primary-main' : 'text-gray-900 dark:text-white'}`}>{opt.label}</p>
                                <p className="text-xs text-gray-500 font-mono mt-0.5">{opt.value}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="p-6 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-3 bg-white dark:bg-secondary-dark">
              <button 
                type="button"
                onClick={() => setShowPermModal({ isOpen: false, mode: showPermModal.mode })}
                className="px-6 py-2.5 bg-primary-main hover:bg-primary-hover text-white rounded-xl font-bold transition-all shadow-sm shadow-primary-main/30"
              >
                Hoàn tất
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Thêm người dùng */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-xl font-bold font-display text-gray-900 dark:text-white flex items-center gap-2">
                <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl text-indigo-600 dark:text-indigo-400">
                  <Plus className="size-5" />
                </div>
                Thêm người dùng mới
              </h3>
              <button type="button" onClick={closeCreateModal} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"><X className="size-5" /></button>
            </div>
            <form onSubmit={createForm.handleSubmit(handleCreateUser)} className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Email <span className="text-red-500">*</span></label>
                  <input {...createForm.register("email")} placeholder="vd: nv.a@example.com" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
                  {createForm.formState.errors.email && <p className="text-red-500 text-xs mt-1.5 font-medium">{createForm.formState.errors.email.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Họ tên <span className="text-red-500">*</span></label>
                  <input {...createForm.register("fullName")} placeholder="Nguyễn Văn A" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
                  {createForm.formState.errors.fullName && <p className="text-red-500 text-xs mt-1.5 font-medium">{createForm.formState.errors.fullName.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Số điện thoại <span className="text-red-500">*</span></label>
                  <input {...createForm.register("phone")} placeholder="0987654321" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
                  {createForm.formState.errors.phone && <p className="text-red-500 text-xs mt-1.5 font-medium">{createForm.formState.errors.phone.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Vai trò <span className="text-red-500">*</span></label>
                  <select {...createForm.register("role")} className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white cursor-pointer font-medium">
                    <option className="bg-white dark:bg-primary-dark" value="">Chọn vai trò...</option>
                    <option className="bg-white dark:bg-primary-dark" value="STAFF">Nhân viên</option>
                    <option className="bg-white dark:bg-primary-dark" value="DOCTOR">Bác sĩ</option>
                    <option className="bg-white dark:bg-primary-dark" value="ADMIN">Quản trị</option>
                  </select>
                  {createForm.formState.errors.role && <p className="text-red-500 text-xs mt-1.5 font-medium">{createForm.formState.errors.role.message}</p>}
                </div>
              </div>
            
              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Phòng ban</label>
                <input {...createForm.register("department")} placeholder="vd: Khoa Ngoại" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
              </div>
              <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100 dark:border-gray-800">
                <button type="button" onClick={closeCreateModal} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium transition-all active:scale-95">Hủy</button>
                <button type="submit" disabled={createForm.formState.isSubmitting} className="bg-primary-main hover:bg-primary-main/90 text-white font-bold px-6 py-2.5 rounded-xl disabled:opacity-50 shadow-md transition-all active:scale-95">Lưu Người dùng</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Sửa người dùng */}
      {showEditModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-xl font-bold font-display text-gray-900 dark:text-white flex items-center gap-2">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-xl text-blue-600 dark:text-blue-400">
                  <Edit2 className="size-5" />
                </div>
                Sửa thông tin
              </h3>
              <button type="button" onClick={closeEditModal} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"><X className="size-5" /></button>
            </div>
            <form onSubmit={editForm.handleSubmit(handleEditUser)} className="p-6 space-y-5">
                <div className="bg-gray-50 dark:bg-black/20 p-4 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center gap-3 mb-2">
                <UserAvatar fullName={showEditModal.user?.fullName} photoUrl={showEditModal.user?.photoUrl} status={showEditModal.user?.status} className="w-10 h-10 text-sm shrink-0" />
                <div>
                  <div className="font-bold text-gray-900 dark:text-white">{showEditModal.user?.email}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Đang chỉnh sửa hồ sơ</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Họ tên <span className="text-red-500">*</span></label>
                  <input {...editForm.register("fullName")} className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
                  {editForm.formState.errors.fullName && <p className="text-red-500 text-xs mt-1.5 font-medium">{editForm.formState.errors.fullName.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Số điện thoại <span className="text-red-500">*</span></label>
                  <input {...editForm.register("phone")} className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
                  {editForm.formState.errors.phone && <p className="text-red-500 text-xs mt-1.5 font-medium">{editForm.formState.errors.phone.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div className="col-span-2">
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Vai trò <span className="text-red-500">*</span></label>
                  <select {...editForm.register("role")} className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white cursor-pointer font-medium">
                    <option className="bg-white dark:bg-[#081a17]" value="STAFF">Staff</option>
                    <option className="bg-white dark:bg-[#081a17]" value="DOCTOR">Doctor</option>
                    <option className="bg-white dark:bg-[#081a17]" value="ADMIN">Admin</option>
                  </select>
                </div>
              </div>
             
              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Lý do cập nhật (Tuỳ chọn)</label>
                <input {...editForm.register("reason")} placeholder="VD: Cập nhật sđt theo yêu cầu..." className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-main transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
                {editForm.formState.errors.reason && <p className="text-red-500 text-xs mt-1.5 font-medium">{editForm.formState.errors.reason.message}</p>}
              </div>
              <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100 dark:border-gray-800">
                <button type="button" onClick={closeEditModal} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium transition-all active:scale-95">Hủy</button>
                <button type="submit" disabled={editForm.formState.isSubmitting} className="bg-primary-main hover:bg-primary-main/90 text-white font-bold px-6 py-2.5 rounded-xl disabled:opacity-50 shadow-md transition-all active:scale-95">Lưu thay đổi</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Đổi trạng thái */}
      {showStatusModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-xl font-bold font-display text-gray-900 dark:text-white flex items-center gap-2">
                <div className="p-2 bg-amber-100 dark:bg-amber-900/30 rounded-xl text-amber-600 dark:text-amber-400">
                  <Lock className="size-5" />
                </div>
                Khóa / Mở khóa
              </h3>
              <button onClick={() => setShowStatusModal({ isOpen: false, user: null })} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"><X className="size-5" /></button>
            </div>
            <form onSubmit={statusForm.handleSubmit(handleUpdateStatus)} className="p-6 space-y-5">
              <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-xl border border-amber-100 dark:border-amber-800/30">
                <p className="text-amber-800 dark:text-amber-300 text-sm font-medium leading-relaxed">
                  Bạn đang thay đổi trạng thái của tài khoản <strong className="text-amber-900 dark:text-amber-100 font-bold">{showStatusModal.user?.email}</strong>.
                </p>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Trạng thái mới</label>
                <select {...statusForm.register("status")} className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all text-gray-900 dark:text-white cursor-pointer font-medium">
                  <option className="bg-white dark:bg-[#081a17]" value="ACTIVE">Hoạt động</option>
                  <option className="bg-white dark:bg-[#081a17]" value="LOCKED">Khóa tạm thời</option>
                  <option className="bg-white dark:bg-[#081a17]" value="DEACTIVATED">Khóa vĩnh viễn</option>
                </select>
              </div>
              {statusForm.watch("status") === "LOCKED" && (
                <div className="animate-in slide-in-from-top-2">
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Số ngày khóa (tuỳ chọn)</label>
                  <input type="number" {...statusForm.register("lockDurationDays")} placeholder="Để trống = Khóa vĩnh viễn" className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all text-gray-900 dark:text-white placeholder:text-gray-400" />
                </div>
              )}
              <div>
                <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Lý do cập nhật <span className="text-red-500">*</span></label>
                <textarea {...statusForm.register("reason")} rows={3} placeholder="VD: Vi phạm nội quy, nhân viên nghỉ việc..." className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all text-gray-900 dark:text-white placeholder:text-gray-400"></textarea>
                {statusForm.formState.errors.reason && <p className="text-red-500 text-xs mt-1.5 font-medium">{statusForm.formState.errors.reason.message}</p>}
              </div>
              <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100 dark:border-gray-800">
                <button type="button" onClick={() => setShowStatusModal({ isOpen: false, user: null })} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium transition-all active:scale-95">Hủy</button>
                <button type="submit" disabled={statusForm.formState.isSubmitting} className="bg-amber-500 hover:bg-amber-600 text-white font-bold px-6 py-2.5 rounded-xl disabled:opacity-50 shadow-md transition-all active:scale-95">Xác nhận</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Reset Password */}
      {showPasswordModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl border border-gray-100 dark:border-neutral-dark w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-xl font-bold font-display text-gray-900 dark:text-white flex items-center gap-2">
                <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-xl text-purple-600 dark:text-purple-400">
                  <KeyRound className="size-5" />
                </div>
                Khôi phục mật khẩu
              </h3>
              <button onClick={() => setShowPasswordModal({ isOpen: false, user: null })} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"><X className="size-5" /></button>
            </div>
            <div className="p-6">
              <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-xl border border-purple-100 dark:border-purple-800/30 mb-5">
                <p className="text-purple-800 dark:text-purple-300 text-sm font-medium leading-relaxed">
                  Mật khẩu mới sẽ được tạo ngẫu nhiên và gửi thẳng tới email <strong className="text-purple-900 dark:text-purple-100 font-bold">{showPasswordModal.user?.email}</strong>.
                </p>
              </div>
              <form onSubmit={passwordForm.handleSubmit(handleResetPassword)} className="space-y-5">
                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-white mb-2">Lý do khôi phục <span className="text-red-500">*</span></label>
                  <textarea {...passwordForm.register("reason")} rows={2} placeholder="VD: Nhân viên quên mật khẩu..." className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all text-gray-900 dark:text-white placeholder:text-gray-400"></textarea>
                  {passwordForm.formState.errors.reason && <p className="text-red-500 text-xs mt-1.5 font-medium">{passwordForm.formState.errors.reason.message}</p>}
                </div>
                <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100 dark:border-gray-800">
                  <button type="button" onClick={() => setShowPasswordModal({ isOpen: false, user: null })} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium transition-all active:scale-95">Hủy</button>
                  <button type="submit" disabled={passwordForm.formState.isSubmitting} className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-6 py-2.5 rounded-xl disabled:opacity-50 shadow-md transition-all active:scale-95">Gửi yêu cầu</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
