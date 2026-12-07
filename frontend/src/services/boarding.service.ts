import api from "@/lib/api";

export interface PriceBreakdown {
  baseAmount: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
}

export interface BoardingBookingItem {
  _id: string;
  roomId: string;
  petId: any;
  ownerId: string;
  roomNumber: string;
  roomTier: string;
  checkIn: string;
  checkOut: string;
  status: string;
  priceBreakdown: PriceBreakdown;
  depositAmount: number;
  lockId?: string;
  lockExpireAt?: string;
  createdAt: string;
  updatedAt: string;
}

export const boardingService = {
  // Lấy danh sách lưu chuồng của tôi
  getMyBoardings: async (): Promise<BoardingBookingItem[]> => {
    const response = await api.get("/boarding-bookings/my-bookings");
    return response.data.data || [];
  },

  // Lấy danh sách tất cả đơn đặt phòng (Staff/Admin)
  getAllBookings: async (params?: any) => {
    const response = await api.get("/boarding-bookings", { params: { limit: 100, ...params } });
    return response.data.data.items || [];
  },

  // Thanh toán cọc
  payDeposit: async (id: string) => {
    const response = await api.post(`/boarding-bookings/${id}/pay-deposit`);
    return response.data;
  },

  // Hủy đặt phòng
  cancelBoardingBooking: async (id: string, cancelReason: string) => {
    const response = await api.patch(`/boarding-bookings/${id}/cancel`, { cancelReason });
    return response.data;
  },

  // Staff hủy đặt phòng
  cancelBoardingBookingByStaff: async (id: string, cancelReason: string) => {
    const response = await api.patch(`/boarding-bookings/${id}/cancel-by-staff`, { cancelReason });
    return response.data;
  },

  // Cập nhật trạng thái phòng lưu trú
  updateBookingStatus: async (id: string, payload: { status: string; roomId?: string; initialHealthStatus?: string }) => {
    const response = await api.patch(`/boarding-bookings/${id}/status`, payload);
    return response.data;
  },

  // Ghi nhật ký chăm sóc hàng ngày
  createDailyLog: async (id: string, payload: FormData) => {
    const response = await api.post(`/boarding-bookings/${id}/daily-logs`, payload);
    return response.data;
  },

  // Lấy nhật ký chăm sóc
  getDailyLogs: async (id: string) => {
    const response = await api.get(`/boarding-bookings/${id}/daily-logs`);
    return response.data.data;
  },

  // Lấy danh sách phòng
  getAvailableRooms: async (params?: any) => {
    const response = await api.get(`/rooms/available`, { params });
    return response.data.data || [];
  },

  // Cập nhật trạng thái phòng
  updateRoomStatus: async (id: string, status: string) => {
    const response = await api.patch(`/rooms/${id}/status`, { status });
    return response.data;
  },

  getVisualMap: async () => {
    const response = await api.get(`/rooms/visual-map`);
    return response.data.data;
  },

  getExpiringToday: async (filter?: string) => {
    const response = await api.get(`/boarding/expiring-today`, { params: { filter } });
    return response.data.data;
  },

  checkIn: async (payload: { roomId: string; bookingId: string }) => {
    const response = await api.post(`/boarding/checkin`, payload);
    return response.data;
  },

  checkOut: async (payload: { roomId: string; earlyCheckOutReason?: string; refundAmount?: number; bookingId?: string }) => {
    const response = await api.post(`/boarding/checkout`, payload);
    return response.data;
  },
};
