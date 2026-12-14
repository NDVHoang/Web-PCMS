import api from "@/lib/api";

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  serviceCode?: string;
}

export interface PaymentItem {
  _id: string;
  invoiceId?: string;
  referenceId: string;
  referenceType: string;
  serviceType: string;
  items: InvoiceItem[];
  subtotal: number;
  vatAmount: number;
  discount: number;
  depositPaid: number;
  amount: number;
  method: string;
  status: string;
  gatewayCode?: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  txId?: string;
  refundId?: string;
  refundAmount?: number;
  refundedAt?: string;
  rejectionReason?: string;
}

export type Payment = PaymentItem;

export const paymentService = {
  // Lấy danh sách hóa đơn của tôi
  getMyPayments: async (): Promise<PaymentItem[]> => {
    const response = await api.get("/payments");
    return response.data.data || [];
  },

  // Lập hóa đơn mới
  createInvoice: async (payload: {
    referenceId: string;
    serviceType: string;
    discountCode?: string;
    examinationFee?: number;
  }) => {
    const response = await api.post("/payments/invoices", payload);
    return response.data.data;
  },

  // Khởi tạo phiên thanh toán trực tuyến
  createCheckoutSession: async (payload: {
    invoiceId: string;
    paymentMethod: "VNPAY";
  }) => {
    const response = await api.post("/payments/checkout-sessions", payload, {
      headers: { "x-idempotency-key": crypto.randomUUID() },
    });
    return response.data;
  },

  getCheckoutStatus: async (txId: string): Promise<{
    invoiceId?: string; amount: number; status: string;
  }> => {
    const response = await api.get('/payments/checkout-sessions/' + encodeURIComponent(txId));
    return response.data.data;
  },

  // Ghi nhận hoàn tiền nội bộ
  refundPayment: async (data: any) => {
    const response = await api.post("/payments/refund", data);
    return response.data;
  },

  resolveReference: async (code: string) => {
    const cleanCode = code.replace('#', '');
    const response = await api.get(`/payments/resolve-reference?code=${encodeURIComponent(cleanCode)}`);
    return response.data;
  },

  payInvoice: async (id: string, paymentMethod: string) => {
    const response = await api.patch(`/payments/${id}/pay`, { paymentMethod });
    return response.data;
  },

  recalculatePaymentByReference: async (referenceId: string) => {
    const response = await api.patch(`/payments/recalculate/${referenceId}`);
    return response.data;
  }
};
