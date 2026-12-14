"use client";

import React, { useEffect, useState } from "react";
import { CreditCard, Receipt, Clock, CheckCircle, XCircle } from "lucide-react";
import { toast } from "react-hot-toast";
import { paymentService, PaymentItem } from "@/services/payment.service";
import { boardingService, BoardingBookingItem } from "@/services/boarding.service";

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
  PENDING: { label: "Chờ thanh toán", color: "text-amber-600 bg-amber-100", icon: Clock },
  SUCCESS: { label: "Đã thanh toán", color: "text-emerald-600 bg-emerald-100", icon: CheckCircle },
  FAILED: { label: "Thất bại", color: "text-red-600 bg-red-100", icon: XCircle },
  REFUNDED: { label: "Đã ghi hoàn tiền", color: "text-blue-600 bg-blue-100", icon: Receipt },
  PARTIALLY_REFUNDED: { label: "Hoàn tiền một phần", color: "text-purple-600 bg-purple-100", icon: Receipt },
};

const CountdownTimer = ({ expireAt, onExpire }: { expireAt: string; onExpire: () => void }) => {
  const [timeLeft, setTimeLeft] = useState("");
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = new Date(expireAt).getTime() - new Date().getTime();
      if (difference <= 0) {
        setIsExpired(true);
        onExpire();
        return "Đã hết hạn giữ chuồng";
      }

      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);

      const minutesStr = minutes < 10 ? `0${minutes}` : minutes;
      const secondsStr = seconds < 10 ? `0${seconds}` : seconds;

      return `Hết hạn sau ${minutesStr}:${secondsStr}`;
    };

    setTimeLeft(calculateTimeLeft());

    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(timer);
  }, [expireAt, onExpire]);

  return (
    <span className={`text-xs font-semibold ${isExpired ? 'text-red-500' : 'text-amber-500'}`}>
      {timeLeft}
    </span>
  );
};

export default function OwnerPaymentsPage() {
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [boardings, setBoardings] = useState<BoardingBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [paymentsData, boardingsData] = await Promise.all([
        paymentService.getMyPayments(),
        boardingService.getMyBoardings()
      ]);
      setPayments(paymentsData);
      setBoardings(boardingsData);
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải dữ liệu");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCheckout = async (invoiceId: string) => {
    if (!invoiceId) {
      toast.error("Hóa đơn không hợp lệ");
      return;
    }
    
    try {
      setProcessingId(invoiceId);
      const res = await paymentService.createCheckoutSession({
        invoiceId,
        paymentMethod: "VNPAY",
      });

      if (res?.data?.checkoutUrl) {
        // Chuyển hướng người dùng sang VNPAY
        window.location.href = res.data.checkoutUrl;
      } else {
        toast.error("Không lấy được đường dẫn thanh toán");
        setProcessingId(null);
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.message || "Đã xảy ra lỗi khi tạo phiên thanh toán");
      setProcessingId(null);
    }
  };

  const handlePayBoardingDeposit = async (id: string) => {
    try {
      setProcessingId(id);
      
      // 1. Tạo Invoice (Payment record) cho tiền cọc
      const invoice = await paymentService.createInvoice({
        referenceId: id,
        serviceType: "BOARDING_DEPOSIT"
      });

      // 2. Lấy URL thanh toán VNPay
      const res = await paymentService.createCheckoutSession({
        invoiceId: invoice._id,
        paymentMethod: "VNPAY",
      });

      if (res?.data?.checkoutUrl || res?.checkoutUrl) {
        // Chuyển hướng người dùng sang VNPAY
        window.location.href = res.data?.checkoutUrl || res.checkoutUrl;
      } else {
        toast.error("Không lấy được đường dẫn thanh toán VNPAY");
        setProcessingId(null);
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.message || "Đã xảy ra lỗi khi tạo thanh toán cọc");
      setProcessingId(null);
    }
  };

  const pendingBoardings = boardings.filter(b => b.status === "DRAFT");

  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary-dark dark:text-primary-light flex items-center gap-2">
            <CreditCard className="size-8" />
            Lịch sử Giao dịch
          </h1>
          <p className="mt-1 text-gray-600 dark:text-gray-400">
            Quản lý các hóa đơn và thực hiện thanh toán trực tuyến
          </p>
        </div>
      </div>

      {/* Boarding Deposits Section */}
      {!loading && pendingBoardings.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-purple-200 dark:border-purple-900/50 overflow-hidden mb-8">
          <div className="bg-purple-50 dark:bg-purple-900/20 px-6 py-4 border-b border-purple-100 dark:border-purple-900/30">
            <h2 className="text-lg font-bold text-purple-800 dark:text-purple-300 flex items-center gap-2">
              <Clock className="size-5" />
              Đơn đặt phòng đang chờ cọc
            </h2>
            <p className="text-sm text-purple-600 dark:text-purple-400 mt-1">
              Bạn có {pendingBoardings.length} đơn đặt phòng cần thanh toán cọc trong vòng 15 phút để giữ chỗ.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300">Phòng</th>
                  <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300">Ngày lưu trú</th>
                  <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300">Tiền cọc</th>
                  <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {pendingBoardings.map((boarding) => {
                  const isExpired = boarding.lockExpireAt && new Date(boarding.lockExpireAt).getTime() < new Date().getTime();
                  return (
                    <tr key={boarding._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900 dark:text-white">
                          Phòng {boarding.roomNumber} ({boarding.roomTier})
                        </div>
                        <div className="text-sm text-gray-500 flex flex-col gap-1 mt-0.5">
                          <span>Thú cưng: {boarding.petId?.name || "Không rõ"}</span>
                          {boarding.lockExpireAt && (
                            <CountdownTimer expireAt={boarding.lockExpireAt} onExpire={fetchData} />
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                        {new Date(boarding.checkIn).toLocaleDateString("vi-VN")} - {new Date(boarding.checkOut).toLocaleDateString("vi-VN")}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-semibold text-purple-700 dark:text-purple-400">
                          {boarding.depositAmount.toLocaleString("vi-VN")} đ
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <button
                          onClick={() => handlePayBoardingDeposit(boarding._id)}
                          disabled={isExpired || processingId === boarding._id}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-semibold rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
                        >
                          {isExpired ? "Hết hạn giữ phòng" : (processingId === boarding._id ? "Đang xử lý..." : "Thanh toán cọc")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Đang tải dữ liệu...</div>
        ) : payments.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            Chưa có giao dịch hoặc hóa đơn nào.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
                  <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300">Mã hóa đơn</th>
                  <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300">Dịch vụ</th>
                  <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300">Tổng tiền</th>
                  <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300">Trạng thái</th>
                  <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {payments.map((payment) => {
                  const statusInfo = statusConfig[payment.status] || { label: payment.status, color: "bg-gray-100 text-gray-700", icon: Receipt };
                  const StatusIcon = statusInfo.icon;
                  const isPending = payment.status === "PENDING" || payment.status === "FAILED";
                  
                  return (
                    <tr key={payment._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900 dark:text-white">
                          {payment.invoiceId || "Đang xử lý"}
                        </div>
                        <div className="text-sm text-gray-500">
                          {new Date(payment.createdAt).toLocaleDateString("vi-VN")}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                          {payment.serviceType}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {payment.amount.toLocaleString("vi-VN")} đ
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${statusInfo.color}`}>
                          <StatusIcon className="size-3.5" />
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        {isPending && payment.invoiceId && (
                          <button
                            onClick={() => handleCheckout(payment.invoiceId!)}
                            disabled={processingId === payment.invoiceId}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-dark text-white text-sm font-semibold rounded-lg hover:bg-secondary-dark transition-colors disabled:opacity-50"
                          >
                            {processingId === payment.invoiceId ? "Đang xử lý..." : "Thanh toán VNPay"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
