"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { User, Shield, Phone, Mail, KeyRound } from "lucide-react";

import { useAuthStore } from "@/stores/authStore";
import api from "@/lib/api";
import UserAvatar from "@/components/common/UserAvatar";
import { Camera } from "lucide-react";
import { getImageUrl } from "@/lib/utils";

/* ═══════════════════════════════════════════════════
   SCHEMAS
   ═══════════════════════════════════════════════════ */
const profileSchema = z.object({
  fullName: z.string().min(2, "Họ và tên phải từ 2 đến 100 ký tự").max(100),
  phone: z
    .string()
    .min(1, "Số điện thoại là bắt buộc")
    .regex(/^\+?[0-9]{9,15}$/, "Số điện thoại không hợp lệ"),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
    newPassword: z
      .string()
      .min(8, "Mật khẩu mới phải từ 8 đến 72 ký tự")
      .max(72)
      .regex(
        /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).*$/,
        "Mật khẩu phải chứa ít nhất 1 chữ hoa, 1 số và 1 ký tự đặc biệt (!@#$%^&*)"
      ),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu mới"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Xác nhận mật khẩu không khớp",
    path: ["confirmPassword"],
  });

type ProfileFormValues = z.infer<typeof profileSchema>;
type PasswordFormValues = z.infer<typeof passwordSchema>;

/* ═══════════════════════════════════════════════════
   PAGE COMPONENT
   ═══════════════════════════════════════════════════ */
export default function OwnerProfilePage() {
  const { user, setUser } = useAuthStore();
  const [isSubmittingProfile, setIsSubmittingProfile] = useState(false);
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Form Profile
  const {
    register: registerProfile,
    handleSubmit: handleSubmitProfile,
    reset: resetProfile,
    formState: { errors: errorsProfile },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: "",
      phone: "",
    },
  });

  // Form Password
  const {
    register: registerPassword,
    handleSubmit: handleSubmitPassword,
    reset: resetPassword,
    formState: { errors: errorsPassword },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  /* ── Initial Data ── */
  useEffect(() => {
    if (user) {
      // Fetch the latest profile data to get phone number (not stored in basic token payload)
      api.get("/users/me")
        .then((res) => {
          const data = res.data?.data;
          resetProfile({
            fullName: data?.fullName || user.fullName || "",
            phone: data?.phone || "",
          });
        })
        .catch(() => {
          // Fallback to local store user
          resetProfile({
            fullName: user.fullName || "",
            phone: "",
          });
        });
    }
  }, [user, resetProfile]);

  /* ── Handlers ── */
  const onProfileSubmit = async (data: ProfileFormValues) => {
    setIsSubmittingProfile(true);
    try {
      const res = await api.patch("/users/me", data);
      toast.success("Cập nhật thông tin cá nhân thành công!");
      
      // Update local store
      if (user) {
        setUser({
          ...user,
          fullName: data.fullName,
        });
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Cập nhật thất bại. Vui lòng thử lại.");
    } finally {
      setIsSubmittingProfile(false);
    }
  };

  const onPasswordSubmit = async (data: PasswordFormValues) => {
    setIsSubmittingPassword(true);
    try {
      await api.patch("/auth/change-password", {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
        confirmPassword: data.confirmPassword,
      });
      toast.success("Đổi mật khẩu thành công!");
      resetPassword();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Đổi mật khẩu thất bại. Vui lòng kiểm tra lại mật khẩu hiện tại.");
    } finally {
      setIsSubmittingPassword(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    setIsUploadingAvatar(true);
    try {
      const res = await api.post(`/users/me/avatar`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Cập nhật ảnh đại diện thành công!");
      
      // Update local store with new avatar
      if (user) {
        setUser({
          ...user,
          photoUrl: res.data.data.photoUrl,
        });
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Lỗi cập nhật ảnh đại diện. Kích thước tối đa 5MB.");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  /* ═══════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════ */
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 md:py-12 space-y-8">
      {/* ── Header ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-4 border-b border-gray-200 dark:border-gray-800 pb-6"
      >
        <UserAvatar fullName={user?.fullName} photoUrl={user?.photoUrl} status="ACTIVE" className="w-16 h-16 text-2xl" />
        <div>
          <h1 className="text-3xl font-bold text-primary-dark dark:text-primary-light">
            Hồ sơ & Cài đặt
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Quản lý thông tin cá nhân và bảo mật tài khoản của bạn.
          </p>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* ── Profile Info Form ── */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white dark:bg-white/5 rounded-3xl p-6 md:p-8 shadow-sm border border-black/5 dark:border-white/10"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 rounded-xl bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <User className="size-5" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Thông tin cá nhân</h2>
          </div>

          <form onSubmit={handleSubmitProfile(onProfileSubmit)} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 flex items-center gap-2">
                <Mail className="size-4" /> Email (Không thể đổi)
              </label>
              <input
                type="text"
                disabled
                value={user?.email || ""}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 flex items-center gap-2">
                <User className="size-4" /> Họ và tên <span className="text-red-500">*</span>
              </label>
              <input
                {...registerProfile("fullName")}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none transition-all dark:text-white"
              />
              {errorsProfile.fullName && (
                <p className="text-red-500 text-xs mt-1">{errorsProfile.fullName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 flex items-center gap-2">
                <Phone className="size-4" /> Số điện thoại <span className="text-red-500">*</span>
              </label>
              <input
                {...registerProfile("phone")}
                placeholder="VD: 0912345678"
                className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none transition-all dark:text-white"
              />
              {errorsProfile.phone && (
                <p className="text-red-500 text-xs mt-1">{errorsProfile.phone.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmittingProfile}
              className="w-full mt-2 py-3 rounded-xl font-bold bg-primary-dark text-white hover:bg-secondary-dark transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isSubmittingProfile && <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" />}
              Lưu thông tin
            </button>
          </form>
        </motion.div>

        {/* ── Change Password Form ── */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white dark:bg-white/5 rounded-3xl p-6 md:p-8 shadow-sm border border-black/5 dark:border-white/10"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <Shield className="size-5" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Đổi mật khẩu</h2>
          </div>

          <form onSubmit={handleSubmitPassword(onPasswordSubmit)} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 flex items-center gap-2">
                <KeyRound className="size-4" /> Mật khẩu hiện tại <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                {...registerPassword("currentPassword")}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-amber-500 outline-none transition-all dark:text-white"
              />
              {errorsPassword.currentPassword && (
                <p className="text-red-500 text-xs mt-1">{errorsPassword.currentPassword.message}</p>
              )}
            </div>

            <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Mật khẩu mới <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                {...registerPassword("newPassword")}
                placeholder="Ít nhất 8 ký tự, 1 chữ hoa, 1 số, 1 ký tự đặc biệt"
                className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-amber-500 outline-none transition-all dark:text-white"
              />
              {errorsPassword.newPassword && (
                <p className="text-red-500 text-xs mt-1">{errorsPassword.newPassword.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Xác nhận mật khẩu mới <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                {...registerPassword("confirmPassword")}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-amber-500 outline-none transition-all dark:text-white"
              />
              {errorsPassword.confirmPassword && (
                <p className="text-red-500 text-xs mt-1">{errorsPassword.confirmPassword.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmittingPassword}
              className="w-full mt-2 py-3 rounded-xl font-bold bg-amber-500 text-white hover:bg-amber-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isSubmittingPassword && <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" />}
              Cập nhật mật khẩu
            </button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
