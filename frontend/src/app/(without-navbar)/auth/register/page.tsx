"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import "./form.css";
import { motion } from "framer-motion";
import { FaRegEye, FaRegEyeSlash, FaArrowLeft } from "react-icons/fa";
import { GiDogHouse } from "react-icons/gi";
import Link from "next/link";
import Cookies from "js-cookie";
import { toast } from "sonner";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { authService } from "@/services/auth.service";
import { useAuthStore } from "@/stores/authStore";
import LoadingScreen from "@/components/ui/LoadingScreen";

/* ── Zod schema – khớp backend RegisterOwnerDto ── */
const registerSchema = z
  .object({
    fullName: z
      .string()
      .min(2, "Họ và tên phải từ 2 ký tự trở lên")
      .max(100, "Họ và tên tối đa 100 ký tự"),
    phone: z
      .string()
      .optional()
      .refine(
        (val) => !val || /^\+?[0-9]{9,15}$/.test(val),
        "Số điện thoại phải từ 9-15 chữ số, có thể bắt đầu bằng +"
      ),
    email: z
      .string()
      .min(1, "Email không được để trống")
      .email("Email không hợp lệ"),
    password: z
      .string()
      .min(1, "Mật khẩu không được để trống"),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp",
    path: ["confirmPassword"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

/* ── Component ── */
export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const { setUser, setToken, isAuthenticated, user } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === "OWNER") {
        router.replace("/owner/dashboard");
      } else {
        router.replace("/admin/dashboard");
      }
    }
  }, [isAuthenticated, user, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  /* ── Submit ── */
  const onSubmit = async (values: RegisterFormValues) => {
    setLoading(true);
    try {
      const data = await authService.register({
        email: values.email,
        password: values.password,
        fullName: values.fullName,
        phone: values.phone || undefined,
      });

      // Lưu tokens vào cookie
      Cookies.set("accessToken", data.tokens.accessToken, { expires: 1, path: "/" });
      Cookies.set("refreshToken", data.tokens.refreshToken, { expires: 7, path: "/" });

      // Cập nhật Zustand
      setToken(data.tokens.accessToken);
      setUser({
        id: data.user.id,
        email: data.user.email,
        fullName: data.user.fullName,
        role: data.user.role,
        photoUrl: data.user.photoUrl,
      });

      toast.success("Đăng ký thành công. Chào mừng bạn đến với PCMS!");
      router.replace("/");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ??
        err?.response?.data?.error ??
        "Đăng ký thất bại. Vui lòng thử lại.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100vh] flex justify-center items-center">
        <LoadingScreen />
      </div>
    );
  }

  return (
    <main className="min-h-[100dvh] flex items-center flex-col pt-8 pb-10 px-4 bg-gradient-to-br from-[#060e0c] via-emerald-950 to-[#060e0c] text-white relative overflow-hidden">
      {/* Glow Effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, x: -50 }}
        animate={{ opacity: 1, x: 0 }}
        whileHover={{ scale: 1.1 }}
        transition={{ duration: 0.5 }}
        whileTap={{ scale: 0.88 }}
        className="w-auto h-auto relative z-10"
      >
        <Image
          src="/images/icons/ZOZO-cat.png"
          alt="ZOZO"
          width={220}
          height={220}
          className="mb-3 animate-pulse"
        />
      </motion.div>

      <div className="w-full max-w-md max-h-screen rounded-3xl ring-2 ring-neutral-dark  bg-secondary-dark p-6 shadow-2xl">
        <div className="flex flex-col items-center">
          <h1 className="text-2xl font-bold text-primary-light">Đăng Kí</h1>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
          {/* ── Họ tên ── */}
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-300 mb-1">Họ và tên</label>
            <input
              type="text"
              placeholder="Nhập họ và tên..."
              className={[
                "rounded-xl bg-[#0b1a17] text-white p-3 border border-emerald-900/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 placeholder-gray-600 transition-all",
                errors.fullName ? "ring-2 ring-red-500/50 border-red-500/50" : "",
              ].join(" ")}
              {...register("fullName")}
            />
            {errors.fullName && <p className="text-red-400 text-sm mt-1">{errors.fullName.message}</p>}
          </div>

          {/* ── SĐT ── */}
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-300 mb-1">Số điện thoại (Không bắt buộc)</label>
            <input
              type="tel"
              placeholder="Nhập số điện thoại..."
              inputMode="numeric"
              className={[
                "rounded-xl bg-[#0b1a17] text-white p-3 border border-emerald-900/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 placeholder-gray-600 transition-all",
                errors.phone ? "ring-2 ring-red-500/50 border-red-500/50" : "",
              ].join(" ")}
              {...register("phone")}
            />
            {errors.phone && <p className="text-red-400 text-sm mt-1">{errors.phone.message}</p>}
          </div>

          {/* ── Email ── */}
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-300 mb-1">Email</label>
            <input
              type="email"
              placeholder="Nhập địa chỉ email..."
              className={[
                "rounded-xl bg-[#0b1a17] text-white p-3 border border-emerald-900/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 placeholder-gray-600 transition-all",
                errors.email ? "ring-2 ring-red-500/50 border-red-500/50" : "",
              ].join(" ")}
              {...register("email")}
            />
            {errors.email && <p className="text-red-400 text-sm mt-1">{errors.email.message}</p>}
          </div>

          {/* ── Password ── */}
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-300 mb-1">Mật khẩu</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Nhập mật khẩu..."
                className={[
                  "rounded-xl w-full bg-[#0b1a17] text-white p-3 border border-emerald-900/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 placeholder-gray-600 transition-all font-sans",
                  errors.password ? "ring-2 ring-red-500/50 border-red-500/50" : "",
                ].join(" ")}
                {...register("password")}
              />
              <div
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-gray-400 hover:text-emerald-400 transition-colors"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <FaRegEye size={20} /> : <FaRegEyeSlash size={20} />}
              </div>
            </div>
            {errors.password && <p className="text-red-400 text-sm mt-1">{errors.password.message}</p>}
          </div>

          {/* ── Confirm password ── */}
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-300 mb-1">Xác nhận mật khẩu</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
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

          {/* ── Submit ── */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl h-12 mt-6 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold hover:shadow-lg hover:shadow-emerald-900/40 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center disabled:opacity-70 disabled:pointer-events-none"
          >
            {!loading ? (
              "Đăng ký"
            ) : (
              <div className="w-6 h-6 animate-spin rounded-full border-2 border-t-transparent border-white" />
            )}
          </button>
        </form>
      </div>

      <Link
        href="/auth/login"
        className="flex items-center justify-center text-sm mt-8 text-gray-400 hover:text-emerald-400 transition-colors group relative z-10"
      >
        <FaArrowLeft size={14} className="mr-2 group-hover:-translate-x-1 transition-transform" />
        Đã có tài khoản? <span className="font-bold ml-1 group-hover:underline">Đăng nhập</span>
      </Link>

      <Link
        href="/"
        className="absolute top-10 left-10 text-emerald-500 hover:text-emerald-400 hover:scale-110 transition-transform  z-10 p-2 bg-emerald-900/20 rounded-full border border-emerald-800/30"
        title="Về trang chủ"
      >
        <GiDogHouse size={24} />
      </Link>
    </main>
  );
}
