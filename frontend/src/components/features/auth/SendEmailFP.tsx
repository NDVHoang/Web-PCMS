"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { authService } from "@/services/auth.service";

/* ── Zod schema ── */
const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, "Email không được để trống")
    .email("Email không hợp lệ"),
});

type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export default function SendEmailFP() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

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
      const result = await authService.forgotPassword({ email: values.email });
      toast.success(
        result.message ||
          "Nếu email tồn tại trong hệ thống, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu."
      );
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ??
        "Có lỗi xảy ra. Vui lòng thử lại sau.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-gradient-to-br from-primary-dark/30 to-background-dark">
      <div className="w-full max-w-md rounded-3xl shadow-2xl border border-black/10 dark:border-white/10 bg-white/80 dark:bg-white/5 backdrop-blur p-8">
        <div className="text-center mb-6">
          <h1 className="text-2xl md:text-3xl font-semibold text-secondary-dark dark:text-primary-light">
            Quên mật khẩu
          </h1>
          <p className="mt-2 text-sm text-black/70 dark:text-white/70">
            Nhập email để nhận liên kết đặt lại mật khẩu.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="text-left">
            <label className="block mb-2 text-sm font-medium text-secondary-dark dark:text-primary-light">
              Email
            </label>
            <input
              type="email"
              disabled={loading}
              placeholder="Nhập email của bạn"
              className={[
                "w-full rounded-xl text-black px-4 py-3 text-base",
                "bg-white",
                "border",
                errors.email
                  ? "border-error ring-2 ring-error"
                  : "border-black/10 dark:border-white/30",
                "placeholder:text-black/50 dark:placeholder:text-white/50",
                "focus:outline-none focus:ring-2 focus:ring-primary-light/60 dark:focus:ring-primary-light/50",
              ].join(" ")}
              {...register("email")}
            />
            {errors.email && (
              <p className="text-error text-sm mt-1">{errors.email.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className={[
              "w-full rounded-xl px-4 py-3 text-base font-semibold flex items-center justify-center",
              "bg-primary-dark text-white hover:bg-secondary-dark",
              "disabled:opacity-60 disabled:cursor-not-allowed",
              "transition-colors",
            ].join(" ")}
          >
            {!loading ? (
              "Gửi mã xác thực"
            ) : (
              <div className="w-5 h-5 m-auto rounded-full border-2 border-white border-t-transparent animate-spin" />
            )}
          </button>
        </form>

        <button
          type="button"
          onClick={() => router.replace("/")}
          className={[
            "w-full mt-4 rounded-xl px-4 py-3 text-base",
            "border border-black/10 dark:border-white/20",
            "bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10",
            "text-secondary-dark dark:text-primary-light",
            "transition-colors",
          ].join(" ")}
        >
          Quay về trang chủ
        </button>
      </div>
    </div>
  );
}
