"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { paymentService } from "@/services/payment.service";
import { useAuthStore } from "@/stores/authStore";

function VNPayReturnContent() {
  const txId = useSearchParams().get("vnp_TxnRef") ?? "";
  const role = useAuthStore((state) => state.user?.role);
  const result = useQuery({
    queryKey: ["checkout-status", txId],
    queryFn: () => paymentService.getCheckoutStatus(txId),
    enabled: /^[A-Za-z0-9-]{1,100}$/.test(txId),
    retry: false,
    refetchInterval: (query) => query.state.data?.status === "PENDING" ? 3000 : false,
  });

  const status = result.data?.status;
  let message = "Thiếu mã giao dịch hợp lệ.";
  if (result.isLoading) message = "Đang tra cứu hóa đơn…";
  else if (result.isError) message = "Không tải được giao dịch. Hãy đăng nhập đúng tài khoản và kiểm tra lại.";
  else if (status === "SUCCESS") message = "Hệ thống đã ghi nhận thanh toán.";
  else if (status === "FAILED") message = "Cổng thanh toán đã báo giao dịch không thành công.";
  else if (status === "PENDING") message = "Đang chờ VNPay xác nhận giao dịch với hệ thống.";
  else if (status) message = "Hóa đơn đã được cập nhật. Xem chi tiết trong danh sách hóa đơn.";

  const paymentsUrl = role === "STAFF" ? "/staff/payments" :
    role === "ADMIN" ? "/admin/payments" : "/owner/payments";

  return (
    <main className="grid min-h-dvh place-items-center bg-emerald-950 p-4 text-white">
      <section className="w-full max-w-md space-y-4 rounded-2xl bg-emerald-900 p-6">
        <h1 className="text-2xl font-bold">Trạng thái thanh toán VNPay</h1>
        <p role="status">{message}</p>
        {result.data && (
          <p>{result.data.invoiceId} · {result.data.amount.toLocaleString("vi-VN")} ₫</p>
        )}
        {result.isError && (
          <button className="rounded-lg border px-4 py-2" onClick={() => result.refetch()}>
            Tra cứu lại
          </button>
        )}
        <Link className="block underline" href={paymentsUrl}>Về danh sách hóa đơn</Link>
      </section>
    </main>
  );
}

export default function VNPayReturnPage() {
  return <Suspense fallback={<p>Đang tải giao dịch…</p>}><VNPayReturnContent /></Suspense>;
}
