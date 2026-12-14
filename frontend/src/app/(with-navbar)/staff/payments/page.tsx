"use client";

import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { FaFileInvoiceDollar, FaCreditCard, FaUndoAlt, FaSpinner, FaSearch, FaChevronDown, FaCheck } from "react-icons/fa";
import { paymentService } from "@/services/payment.service";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

// Custom Select Component for Tailwind Dark Theme
const CustomSelect = ({ value, onChange, options }: { value: string, onChange: (val: string) => void, options: { label: string, value: string }[] }) => {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find(o => o.value === value) || options[0];

  return (
    <div className="relative">
      <div 
        className="w-full border-2 border-gray-200 dark:border-neutral-dark rounded-xl px-4 py-2 bg-transparent focus-within:border-primary-main outline-none cursor-pointer flex justify-between items-center"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span>{selectedOption.label}</span>
        <FaChevronDown className="text-gray-400 text-xs" />
      </div>
      {isOpen && (
        <ul className="absolute z-50 w-full mt-1 bg-[#112328] border border-gray-700 rounded-xl overflow-hidden shadow-2xl">
          {options.map((opt) => (
            <li 
              key={opt.value}
              className={`px-4 py-2 hover:bg-teal-900/50 cursor-pointer text-gray-200 ${value === opt.value ? 'bg-teal-900 text-white font-bold' : ''}`}
              onClick={() => {
                onChange(opt.value);
                setIsOpen(false);
              }}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default function StaffPaymentsPage() {
  const queryClient = useQueryClient();

  // Modal Tìm kiếm
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [searchCode, setSearchCode] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<any>(null);

  // Modal Thanh toán
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState("CASH");

  // Fetch payments PENDING
  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['payments', 'all'],
    queryFn: async () => {
      const data = await paymentService.getMyPayments();
      // Filter out ONLY pending invoices for the staff to process, 
      // but let's show all so they can see history as well. 
      // Actually, user requested "hiển thị danh sách các Hóa đơn đang chờ thu tiền"
      return data;
    },
    refetchInterval: 30000,
  });

  const pendingPayments = payments.filter((p: any) => p.status === 'PENDING' || p.status === 'FAILED');
  const otherPayments = payments.filter((p: any) => p.status !== 'PENDING' && p.status !== 'FAILED');

  const createInvoiceMutation = useMutation({
    mutationFn: (data: any) => paymentService.createInvoice(data),
    onSuccess: (res) => {
      toast.success("Hệ thống đã lập hóa đơn tự động");
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      // Close search modal and open checkout modal
      setIsSearchModalOpen(false);
      setSelectedInvoice(res.data || res);
      setPaymentMethod("CASH");
      setIsCheckoutModalOpen(true);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || "Lỗi tạo hóa đơn");
    }
  });

  const handleSearchReference = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCode) return;
    setSearchLoading(true);
    setSearchResult(null);
    try {
      const res = await paymentService.resolveReference(searchCode);
      if (res.data) {
        setSearchResult(res.data);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Không tìm thấy thông tin phù hợp");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleProceedToInvoice = () => {
    if (!searchResult) return;
    createInvoiceMutation.mutate({
      referenceId: searchResult.data._id,
      serviceType: searchResult.type,
    });
  };

  const payMutation = useMutation({
    mutationFn: (data: { id: string, method: string }) => paymentService.payInvoice(data.id, data.method),
    onSuccess: () => {
      toast.success("Thanh toán thành công!");
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      setIsCheckoutModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || "Lỗi thanh toán");
    }
  });

  const submitCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    
    // Nếu chọn VNPAY, gọi createCheckoutSession
    if (paymentMethod === "VNPAY") {
      try {
        const res = await paymentService.createCheckoutSession({
          invoiceId: selectedInvoice.invoiceId || selectedInvoice.id || selectedInvoice._id,
          paymentMethod: "VNPAY",
        });
        if (res.data?.checkoutUrl) {
          window.open(res.data.checkoutUrl, "_blank");
          toast.success("Đã mở trang thanh toán VNPAY");
        }
        setIsCheckoutModalOpen(false);
      } catch (error: any) {
        toast.error(error?.response?.data?.message || "Lỗi khởi tạo VNPAY");
      }
      return;
    }

    // Tiền mặt hoặc Chuyển khoản (Xác nhận thu tiền tại quầy)
    payMutation.mutate({
      id: selectedInvoice.id || selectedInvoice._id,
      method: paymentMethod,
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING": return <span className="px-3 py-1 bg-orange-900/50 border border-orange-800 text-orange-500 rounded-full text-xs font-bold">CHỜ THANH TOÁN</span>;
      case "SUCCESS": return <span className="px-3 py-1 bg-teal-900/50 border border-teal-800 text-teal-500 rounded-full text-xs font-bold">ĐÃ THANH TOÁN</span>;
      case "FAILED": return <span className="px-3 py-1 bg-red-900/50 border border-red-800 text-red-500 rounded-full text-xs font-bold">THẤT BẠI</span>;
      case "REFUNDED": return <span className="px-3 py-1 bg-gray-800 border border-gray-700 text-gray-400 rounded-full text-xs font-bold">ĐÃ GHI HOÀN TIỀN</span>;
      default: return <span className="px-3 py-1 bg-gray-800 border border-gray-700 text-gray-400 rounded-full text-xs font-bold">{status}</span>;
    }
  };

  const renderTable = (data: any[], emptyMessage: string) => (
    <div className="bg-[#112328] rounded-3xl shadow-lg border border-teal-900/30 overflow-hidden mb-8">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#0b171c]/50 text-gray-400 text-sm border-b border-teal-900/30">
              <th className="p-4 font-medium">Mã Phiếu / Khách hàng</th>
              <th className="p-4 font-medium">Loại Dịch vụ</th>
              <th className="p-4 font-medium">Tổng tạm tính (VNĐ)</th>
              <th className="p-4 font-medium">Cần thanh toán (VNĐ)</th>
              <th className="p-4 font-medium">Trạng thái</th>
              <th className="p-4 font-medium text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500">
                  <FaSpinner className="animate-spin inline-block mr-2" /> Đang tải dữ liệu...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500 italic">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((p) => (
                <tr
                  key={p.id || p._id}
                  className="border-b border-teal-900/10 hover:bg-[#0b171c]/30 transition-colors"
                >
                  <td className="p-4">
                    <div className="font-bold text-teal-400 text-sm mb-1">{p.referenceId?.toString().slice(-6).toUpperCase() || "N/A"}</div>
                    <div className="text-xs text-gray-300">{p.ownerId?.fullName || "Ẩn danh"}</div>
                    <div className="text-xs text-gray-500">{format(new Date(p.createdAt), "dd/MM/yyyy HH:mm")}</div>
                  </td>
                  <td className="p-4 font-medium text-gray-300">
                    {p.serviceType}
                  </td>
                  <td className="p-4 font-bold text-gray-500">
                    {p.subtotal?.toLocaleString() || 0}
                  </td>
                  <td className="p-4 font-bold text-teal-500 text-lg">
                    {p.amount?.toLocaleString() || 0}
                  </td>
                  <td className="p-4">
                    {getStatusBadge(p.status)}
                    {p.method && <div className="text-xs text-gray-500 mt-1">({p.method})</div>}
                  </td>
                  <td className="p-4 text-right space-x-2">
                    {(p.status === "PENDING" || p.status === "FAILED") && (
                      <button
                        onClick={() => {
                          setSelectedInvoice(p);
                          setPaymentMethod("CASH");
                          setIsCheckoutModalOpen(true);
                        }}
                        className="bg-teal-600 hover:bg-teal-500 text-white px-4 py-2 rounded-xl text-sm font-bold transition-colors inline-flex items-center gap-2"
                      >
                        <FaCreditCard /> Thanh toán
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="bg-[#0b171c] min-h-screen text-gray-200">
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-display font-bold text-white flex items-center gap-3">
          <FaFileInvoiceDollar className="text-teal-500" /> Quản lý Thu ngân
        </h1>
        <button
          onClick={() => {
            setSearchCode("");
            setSearchResult(null);
            setIsSearchModalOpen(true);
          }}
          className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-full font-bold transition-colors shadow-lg flex items-center gap-2"
        >
          <FaSearch /> Tìm kiếm Hóa đơn
        </button>
      </div>

      <h2 className="text-xl font-bold mb-4 text-orange-400">Hóa đơn Chờ thanh toán</h2>
      {renderTable(pendingPayments, "Không có hóa đơn nào đang chờ thu tiền.")}

      <h2 className="text-xl font-bold mb-4 text-teal-600">Lịch sử Hóa đơn</h2>
      {renderTable(otherPayments, "Chưa có lịch sử hóa đơn.")}

      {/* Modal Tìm kiếm (Tạo Hóa đơn mới) */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="bg-[#112328] border border-gray-800 rounded-3xl shadow-xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200">
            <h2 className="text-2xl font-bold font-display mb-4 text-white flex items-center gap-2">
              <FaSearch className="text-teal-500" /> Tìm kiếm dịch vụ
            </h2>
            <form onSubmit={handleSearchReference} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Nhập Mã cuộc hẹn (APT-...) hoặc Mã lưu trú (BRD-...)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="VD: APT-8A2F"
                    className="flex-1 border-2 border-gray-700 rounded-xl px-4 py-3 bg-[#0b171c] focus:border-teal-500 outline-none text-white uppercase"
                    value={searchCode}
                    onChange={(e) => setSearchCode(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={searchLoading}
                    className="bg-teal-600 hover:bg-teal-500 text-white px-4 rounded-xl font-bold transition-colors disabled:opacity-50"
                  >
                    {searchLoading ? <FaSpinner className="animate-spin" /> : "Tìm"}
                  </button>
                </div>
              </div>
            </form>

            {searchResult && (
              <div className="mt-6 p-4 bg-[#0b171c] border border-teal-900/50 rounded-xl">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <div className="text-xs text-teal-500 font-bold mb-1">{searchResult.type === 'MEDICAL' ? 'CUỘC HẸN KHÁM BỆNH' : searchResult.type === 'GROOMING' ? 'DỊCH VỤ SPA/GROOMING' : 'ĐẶT PHÒNG LƯU TRÚ'}</div>
                    <div className="font-bold text-white text-lg">{searchResult.data?.petId?.name || "Thú cưng"}</div>
                    <div className="text-sm text-gray-400">Khách hàng: {searchResult.data?.ownerId?.fullName}</div>
                  </div>
                </div>
                <button
                  onClick={handleProceedToInvoice}
                  disabled={createInvoiceMutation.isPending}
                  className="w-full mt-4 py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-xl transition-colors flex justify-center items-center gap-2"
                >
                  {createInvoiceMutation.isPending ? "Đang xử lý..." : "Lập Hóa đơn & Thu tiền"}
                </button>
              </div>
            )}

            <div className="pt-4 mt-6 border-t border-gray-800">
              <button
                type="button"
                onClick={() => setIsSearchModalOpen(false)}
                className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-white font-bold rounded-xl transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xác nhận Thanh toán */}
      {isCheckoutModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="bg-[#112328] border border-gray-800 rounded-3xl shadow-xl w-full max-w-sm p-6 animate-in zoom-in-95 duration-200">
            <h2 className="text-2xl font-bold font-display mb-2 text-center text-white">Xác nhận Thanh toán</h2>
            <div className="text-center mb-6 text-gray-400 text-sm">Hóa đơn: {selectedInvoice.referenceId?.toString().slice(-6).toUpperCase()}</div>
            
            <div className="bg-[#0b171c] p-4 rounded-xl mb-6 text-center border border-teal-900/30">
              <div className="text-sm text-gray-400 mb-1">Tổng tiền cần thu</div>
              <div className="text-3xl font-bold text-teal-400">{selectedInvoice.amount?.toLocaleString() || 0} <span className="text-lg">VNĐ</span></div>
            </div>

            <form onSubmit={submitCheckout} className="space-y-6">
              <div>
                <label className="block text-sm font-medium mb-2 text-gray-300">Phương thức thanh toán</label>
                <CustomSelect
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  options={[
                    { label: "Tiền mặt (CASH)", value: "CASH" },
                    { label: "Chuyển khoản (TRANSFER)", value: "TRANSFER" },
                    { label: "Thẻ (CARD)", value: "CARD" },
                    { label: "VNPAY (Online)", value: "VNPAY" },
                  ]}
                />
              </div>

              <div className="flex gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCheckoutModalOpen(false)}
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white font-bold rounded-xl transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={payMutation.isPending}
                  className="flex-1 py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-xl transition-colors flex justify-center items-center gap-2"
                >
                  <FaCheck /> Xác nhận thu tiền
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
