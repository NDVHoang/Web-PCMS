"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { FaRegEye, FaRegEyeSlash } from "react-icons/fa";
import { GiDogHouse } from "react-icons/gi";
import Link from "next/link";
import { toast } from "sonner";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import api from "@/lib/api";
import LoadingScreen from "@/components/ui/LoadingScreen";
import { useAuthStore } from "@/stores/authStore";

/* ── Zod schema ── */
const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
    newPassword: z
      .string()
      .min(6, "Mật khẩu mới phải có ít nhất 6 ký tự")
      .regex(
        /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).*$/,
        "Mật khẩu phải chứa ít nhất 1 chữ hoa, 1 số và 1 ký tự đặc biệt (!@#$%^&*)"
      ),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Mật khẩu nhập lại không trùng khớp",
    path: ["confirmPassword"],
  });

type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

function ChangePasswordContent() {
  const router = useRouter();
  const { user, setUser, logout } = useAuthStore();

  const [loading, setLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setLoading(true);
    try {
      await api.patch("/auth/change-password", {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });

      toast.success("Đổi mật khẩu thành công!");
      
      // Cập nhật store và redirect
      if (user) {
        setUser({ ...user, mustChangePassword: false });
        if (user.role === "OWNER") {
          router.replace("/owner/dashboard");
        } else {
          router.replace(`/${user.role.toLowerCase()}/dashboard`);
        }
      } else {
        router.replace("/");
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ??
        err?.response?.data?.error ??
        "Đổi mật khẩu thất bại. Vui lòng kiểm tra lại mật khẩu hiện tại.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.replace("/auth/login");
  };

  return (
    <main className="min-h-[100dvh] flex items-center flex-col pt-10 px-4 bg-gradient-to-br from-[#060e0c] via-emerald-950 to-[#060e0c] text-white relative overflow-hidden">
      {/* Glow Effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-auto h-auto relative z-10"
      >
        <Image
          src="/images/icons/ZOZO-cat.png"
          alt="ZOZO"
          width={180}
          height={180}
          className="mb-6 animate-pulse"
        />
      </motion.div>

      <div className="w-full max-w-md rounded-3xl border border-emerald-900/30 bg-[#081512]/80 backdrop-blur-md p-8 shadow-2xl relative z-10">
        <motion.div
          key="change-form"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="flex flex-col items-center mb-6 text-center">
            <h1 className="text-3xl font-display font-bold text-white mb-2">Đổi mật khẩu bắt buộc</h1>
            <p className="text-sm text-gray-400">
              Đây là lần đăng nhập đầu tiên hoặc tài khoản của bạn được yêu cầu đổi mật khẩu để đảm bảo bảo mật.
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
            {/* Mật khẩu hiện tại */}
            <div className="flex flex-col">
              <label className="text-sm font-semibold text-gray-300 mb-1">Mật khẩu hiện tại</label>
              <div className="relative">
                <input
                  type={showCurrentPassword ? "text" : "password"}
                  disabled={loading}
                  placeholder="Nhập mật khẩu hiện tại..."
                  className={[
                    "rounded-xl w-full bg-[#0b1a17] text-white p-3 border border-emerald-900/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 placeholder-gray-600 transition-all font-sans",
                    errors.currentPassword ? "ring-2 ring-red-500/50 border-red-500/50" : "",
                  ].join(" ")}
                  {...register("currentPassword")}
                />
                <div
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-gray-400 hover:text-emerald-400 transition-colors"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                >
                  {showCurrentPassword ? <FaRegEye size={20} /> : <FaRegEyeSlash size={20} />}
                </div>
              </div>
              {errors.currentPassword && <p className="text-red-400 text-sm mt-1">{errors.currentPassword.message}</p>}
            </div>

            {/* Mật khẩu mới */}
            <div className="flex flex-col">
              <label className="text-sm font-semibold text-gray-300 mb-1">Mật khẩu mới</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  disabled={loading}
                  placeholder="Nhập mật khẩu mới..."
                  className={[
                    "rounded-xl w-full bg-[#0b1a17] text-white p-3 border border-emerald-900/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 placeholder-gray-600 transition-all font-sans",
                    errors.newPassword ? "ring-2 ring-red-500/50 border-red-500/50" : "",
                  ].join(" ")}
                  {...register("newPassword")}
                />
                <div
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-gray-400 hover:text-emerald-400 transition-colors"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <FaRegEye size={20} /> : <FaRegEyeSlash size={20} />}
                </div>
              </div>
              {errors.newPassword && <p className="text-red-400 text-sm mt-1">{errors.newPassword.message}</p>}
            </div>

            {/* Xác nhận mật khẩu mới */}
            <div className="flex flex-col">
              <label className="text-sm font-semibold text-gray-300 mb-1">Xác nhận mật khẩu mới</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  disabled={loading}
                  placeholder="Nhập lại mật khẩu..."
                  className={[
                    "rounded-xl w-full bg-[#0b1a17] text-white p-3 border border-emerald-900/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 placeholder-gray-600 transition-all font-sans",
                    errors.confirmPassword ? "ring-2 ring-red-500/50 border-red-500/50" : "",
                  ].join(" ")}
                  {...register("confirmPassword")}
                />
                <div
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-gray-400 hover:text-emerald-400 transition-colors"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? <FaRegEye size={20} /> : <FaRegEyeSlash size={20} />}
                </div>
              </div>
              {errors.confirmPassword && <p className="text-red-400 text-sm mt-1">{errors.confirmPassword.message}</p>}
            </div>

            <button
              disabled={loading}
              type="submit"
              className="w-full rounded-xl h-12 mt-6 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold hover:shadow-lg hover:shadow-emerald-900/40 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center disabled:opacity-70 disabled:pointer-events-none"
            >
              {!loading ? (
                "Xác nhận đổi mật khẩu"
              ) : (
                <div className="w-6 h-6 animate-spin rounded-full border-2 border-t-transparent border-white" />
              )}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-sm text-gray-400 hover:text-red-400 transition-colors mt-4"
            >
              Đăng xuất
            </button>
          </form>
        </motion.div>
      </div>

      <Link
        href="/"
        className="absolute top-6 left-6 text-emerald-500 hover:text-emerald-400 hover:scale-110 transition-transform relative z-10 p-2 bg-emerald-900/20 rounded-full border border-emerald-800/30"
        title="Về trang chủ"
      >
        <GiDogHouse size={24} />
      </Link>
    </main>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100vh] flex justify-center items-center bg-[#060e0c]">
          <LoadingScreen />
        </div>
      }
    >
      <ChangePasswordContent />
    </Suspense>
  );
}
