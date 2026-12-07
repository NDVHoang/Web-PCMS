"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle, XCircle, ArrowRight, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";
import LoadingScreen from "@/components/ui/LoadingScreen";

function VNPayReturnContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const responseCode = searchParams.get("vnp_ResponseCode");
  const amountStr = searchParams.get("vnp_Amount");
  const txnRef = searchParams.get("vnp_TxnRef");
  const orderInfo = searchParams.get("vnp_OrderInfo");

  const isSuccess = responseCode === "00";
  const amount = amountStr ? parseInt(amountStr, 10) / 100 : 0;
  const [webhookStatus, setWebhookStatus] = useState<"pending" | "success" | "error">("pending");
  const [webhookError, setWebhookError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(7);

  useEffect(() => {
    const confirmPayment = async () => {
      if (!isSuccess) {
        setWebhookStatus("error");
        return;
      }

      try {
        // Forward the original VNPay query string to the backend GET webhook
        // This preserves the exact encoding that VNPay signed
        const backendBaseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api/v1";
        const vnpayQueryString = searchParams.toString();
        const webhookUrl = `${backendBaseUrl}/payments/webhook?${vnpayQueryString}`;
        
        const res = await fetch(webhookUrl);
        const data = await res.json();

        if (data.success || data.RspCode === "00") {
          setWebhookStatus("success");
        } else {
          setWebhookStatus("error");
          setWebhookError(data.Message || "Không thể xác nhận giao dịch");
        }
      } catch (error) {
        console.error("Error confirming VNPay payment:", error);
        setWebhookStatus("error");
        setWebhookError("Không thể kết nối đến máy chủ để xác nhận giao dịch");
      }
    };

    confirmPayment();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          router.push("/owner/payments");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [router]);

  return (
    <main className="min-h-[100dvh] flex items-center justify-center flex-col px-4 bg-gradient-to-br from-[#060e0c] via-emerald-950 to-[#060e0c] text-white relative overflow-hidden">
      {/* Glow Effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md rounded-3xl border border-emerald-900/30 bg-[#081512]/80 backdrop-blur-md p-8 shadow-2xl relative z-10 text-center"
      >
        {isSuccess ? (
          <div className="flex flex-col items-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 120 }}
            >
              {webhookStatus === "pending" ? (
                <Loader2 className="text-emerald-500 size-20 mb-6 animate-spin" />
              ) : (
                <CheckCircle className="text-emerald-500 size-20 mb-6" />
              )}
            </motion.div>
            <h1 className="text-3xl font-bold text-white mb-2">
              {webhookStatus === "pending" ? "Đang xác nhận..." : "Thành công!"}
            </h1>
            <p className="text-gray-400 text-sm mb-6">
              {webhookStatus === "pending"
                ? "Đang xác nhận thanh toán với hệ thống..."
                : webhookStatus === "success"
                  ? "Giao dịch đã được ghi nhận thành công."
                  : "Giao dịch VNPay thành công nhưng ghi nhận hệ thống gặp lỗi."}
            </p>
            {webhookError && (
              <div className="rounded-2xl bg-red-950/20 border border-red-900/30 p-3 text-sm text-red-300 w-full mb-4">
                <p>{webhookError}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 120 }}
            >
              <XCircle className="text-red-500 size-20 mb-6" />
            </motion.div>
            <h1 className="text-3xl font-bold text-white mb-2">Thất bại!</h1>
            <p className="text-gray-400 text-sm mb-6">Thanh toán không thành công hoặc đã bị hủy.</p>
          </div>
        )}

        {/* Transaction details card */}
        <div className="bg-[#0b1a17]/60 rounded-2xl p-5 border border-emerald-900/20 text-left space-y-3 mb-8">
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-400">Số tiền:</span>
            <span className="font-semibold text-emerald-400 text-base">
              {amount.toLocaleString("vi-VN")} đ
            </span>
          </div>
          {txnRef && (
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-400">Mã giao dịch:</span>
              <span className="font-mono text-gray-300 text-xs">{txnRef}</span>
            </div>
          )}
          {orderInfo && (
            <div className="flex flex-col gap-1 text-sm border-t border-emerald-900/10 pt-3">
              <span className="text-gray-400">Nội dung:</span>
              <span className="text-gray-300 text-xs leading-relaxed">{decodeURIComponent(orderInfo.replace(/\+/g, ' '))}</span>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Link
            href="/owner/payments"
            className="w-full rounded-xl h-12 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold hover:shadow-lg hover:shadow-emerald-900/40 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            Quay lại trang Hóa đơn
            <ArrowRight className="size-5" />
          </Link>
          
          <p className="text-xs text-gray-500">
            Tự động chuyển hướng sau <span className="font-semibold text-emerald-500">{countdown}s</span>...
          </p>
        </div>
      </motion.div>
    </main>
  );
}

export default function VNPayReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100vh] flex justify-center items-center bg-[#060e0c]">
          <LoadingScreen />
        </div>
      }
    >
      <VNPayReturnContent />
    </Suspense>
  );
}
