"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { FaArrowLeft, FaEnvelope, FaCheckCircle } from "react-icons/fa";
import { GiDogHouse } from "react-icons/gi";
import Link from "next/link";
import { toast } from "sonner";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import  api  from "@/lib/api"; // Note: authService can also be used if defined

/* ── Zod schema ── */
const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, "Email không được để trống")
    .email("Email không hợp lệ"),
});

type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setLoading(true);
    try {
      // Gọi API POST /api/v1/auth/forgot-password
      await api.post("/auth/forgot-password", { email: values.email });
      setSubmittedEmail(values.email);
      setIsSuccess(true);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ??
        err?.response?.data?.error ??
        "Gửi yêu cầu thất bại. Vui lòng thử lại.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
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
        <AnimatePresence mode="wait">
          {!isSuccess ? (
            <motion.div
              key="form"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <div className="flex flex-col items-center mb-6 text-center">
                <h1 className="text-3xl font-display font-bold text-white mb-2">Khôi phục mật khẩu</h1>
                <p className="text-sm text-gray-400">
                  Nhập email đã đăng ký của bạn. Chúng tôi sẽ gửi một liên kết an toàn để đặt lại mật khẩu.
                </p>
              </div>

              <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
                <div className="flex flex-col">
                  <label className="text-sm font-semibold text-gray-300 mb-1">Email</label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                      <FaEnvelope size={18} />
                    </div>
                    <input
                      type="email"
                      disabled={loading}
                      placeholder="VD: boss@zozo.com"
                      className={[
                        "rounded-xl w-full bg-[#0b1a17] text-white p-3 pl-10 border border-emerald-900/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 placeholder-gray-600 transition-all",
                        errors.email ? "ring-2 ring-red-500/50 border-red-500/50" : "",
                      ].join(" ")}
                      {...register("email")}
                    />
                  </div>
                  {errors.email && <p className="text-red-400 text-sm mt-1">{errors.email.message}</p>}
                </div>

                <button
                  disabled={loading}
                  type="submit"
                  className="w-full rounded-xl h-12 mt-6 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold hover:shadow-lg hover:shadow-emerald-900/40 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center disabled:opacity-70 disabled:pointer-events-none"
                >
                  {!loading ? (
                    "Gửi liên kết khôi phục"
                  ) : (
                    <div className="w-6 h-6 animate-spin rounded-full border-2 border-t-transparent border-white" />
                  )}
                </button>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
              className="flex flex-col items-center text-center"
            >
              <FaCheckCircle className="text-emerald-500 mb-6" size={80} />
              <h1 className="text-2xl font-display font-bold text-white mb-4">Kiểm tra hòm thư của bạn!</h1>
              <p className="text-sm text-gray-400 mb-8 leading-relaxed">
                Chúng tôi đã gửi hướng dẫn đặt lại mật khẩu đến email <span className="font-bold text-emerald-400">{submittedEmail}</span>. Vui lòng kiểm tra cả mục Thư rác (Spam).
              </p>
              <button
                onClick={() => router.push("/auth/login")}
                className="w-full rounded-xl h-12 bg-secondary-dark border border-emerald-900/50 text-white font-bold hover:bg-primary-dark transition-all flex items-center justify-center"
              >
                Quay lại trang đăng nhập
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {!isSuccess && (
        <Link
          href="/auth/login"
          className="flex items-center justify-center text-sm mt-8 text-gray-400 hover:text-emerald-400 transition-colors group relative z-10"
        >
          <FaArrowLeft size={14} className="mr-2 group-hover:-translate-x-1 transition-transform" />
          Quay lại Đăng nhập
        </Link>
      )}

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
