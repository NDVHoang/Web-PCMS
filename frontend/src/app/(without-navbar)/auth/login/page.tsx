"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { FaRegEye, FaRegEyeSlash, FaArrowRight } from "react-icons/fa";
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
import "../register/form.css";

/* ── Zod schema ── */
const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email không được để trống")
    .email("Email không hợp lệ"),
  password: z
    .string()
    .min(1, "Mật khẩu không được để trống"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

/* ── Component ── */
function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const { setUser, setToken, isAuthenticated, user } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.mustChangePassword) {
        router.replace("/auth/change-password");
        return;
      }
      if (user.role === "OWNER") {
        router.replace("/owner/dashboard");
      } else {
        router.replace(`/${user.role.toLowerCase()}/dashboard`);
      }
    }
  }, [isAuthenticated, user, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  /* ── Submit ── */
  const onSubmit = async (values: LoginFormValues) => {
    setLoading(true);
    try {
      const data = await authService.login({
        email: values.email,
        password: values.password,
        deviceInfo: navigator.userAgent,
      });

      // Lưu tokens vào cookie
      Cookies.set("accessToken", data.tokens.accessToken, { expires: 1, path: "/" });
      Cookies.set("refreshToken", data.tokens.refreshToken, { expires: 7, path: "/" });

      // Nếu cần đổi mật khẩu, set cờ trong user
      const isMustChangePassword = data.mustChangePassword || data.user.mustChangePassword;

      if (isMustChangePassword) {
        toast.info("Vui lòng đổi mật khẩu trước khi tiếp tục", { duration: 5000 });
      } else {
        toast.success("Đăng nhập thành công!");
      }

      // Cập nhật Zustand store (sẽ trigger useEffect redirect)
      setToken(data.tokens.accessToken);
      setUser({
        id: data.user.id,
        email: data.user.email,
        fullName: data.user.fullName,
        role: data.user.role,
        photoUrl: data.user.photoUrl,
        mustChangePassword: isMustChangePassword
      });

    } catch (err: any) {
      const msg =
        err?.response?.data?.message ??
        err?.response?.data?.error ??
        "Đăng nhập thất bại. Vui lòng thử lại.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main>
      <div className="min-h-[100dvh] flex items-center flex-col pt-10 px-4 bg-gradient-to-br from-[#060e0c] via-emerald-950 to-[#060e0c] text-white relative overflow-hidden">
        <Link
          href="/"
          className="absolute top-10 left-10  text-emerald-500 hover:text-emerald-400 hover:scale-110 transition-transform  z-10 p-2 bg-emerald-900/20 rounded-full border border-emerald-800/30"
          title="Về trang chủ"
        >
          <GiDogHouse size={24} />
        </Link>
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
            width={296}
            height={296}
            className="mb-3 animate-pulse"
          />
        </motion.div>

        <div className="w-full max-w-md rounded-3xl  ring-2 ring-neutral-dark  dark:text-neutral-light bg-secondary-dark p-6 shadow-2xl">
          <div className="flex flex-col text-primary-light items-center">
            <h1 className="text-2xl font-bold">Đăng nhập</h1>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
            {/* ── Email ── */}
            <div className="flex flex-col">
              <label className="text-sm font-semibold text-gray-300 mb-1">Email</label>
              <input
                type="email"
                disabled={loading}
                placeholder="Nhập địa chỉ email của bạn..."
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
                  disabled={loading}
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

            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-sm text-emerald-500 hover:text-emerald-400 hover:underline transition-colors mt-1"
              >
                Quên mật khẩu?
              </Link>
            </div>

            <button
              disabled={loading}
              type="submit"
              className="w-full rounded-xl h-12 mt-6 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold hover:shadow-lg hover:shadow-emerald-900/40 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center disabled:opacity-70 disabled:pointer-events-none"
            >
              {!loading ? (
                "Đăng nhập"
              ) : (
                <div className="w-6 h-6 animate-spin rounded-full border-2 border-t-transparent border-white" />
              )}
            </button>
          </form>
        </div>

        <Link
          href="/auth/register"
          className="flex items-center justify-center text-sm mt-8 text-gray-400 hover:text-emerald-400 transition-colors group relative z-10"
        >
          Bạn chưa có tài khoản? <span className="font-bold ml-1 group-hover:underline">Đăng kí ngay</span>
          <FaArrowRight size={14} className="ml-2 group-hover:translate-x-1 transition-transform" />
        </Link>

      
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-[100vh] flex justify-center items-center">
        <LoadingScreen />
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}
