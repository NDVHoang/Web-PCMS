import api from "@/lib/api";

// ─── Interfaces ───

export interface PetItem {
  id: string;
  _id?: string;
  name: string;
  species?: string;
  breed?: string;
  weightKg?: number;
}

export interface DoctorItem {
  _id: string;
  fullName: string;
  department?: string;
}

export interface GroomingServiceItem {
  _id: string;
  name: string;
  duration: number;
  category: string;
  petType?: string;
  price?: number;
  sizeTiers?: { size: string; price: number; extraMinutes: number }[];
}

export interface RoomItem {
  _id: string;
  roomNumber: string;
  type: string;
  pricePerNight: number;
}

// ─── Service ───

export const appointmentService = {
  updateAppointmentStatus: async (id: string, status: string) => {
    const response = await api.patch('/appointments/' + id + '/status', { status });
    return response.data;
  },

  // Lấy danh sách lịch hẹn chung
  getAppointments: async (params?: any) => {
    const response = await api.get("/appointments", { params: { limit: 100, ...params } });
    return response.data.data.items || [];
  },

  // Lấy danh sách thú cưng của owner
  getMyPets: async (): Promise<PetItem[]> => {
    const response = await api.get("/pets", { params: { limit: 50 } });
    return response.data.data.items || response.data.data || [];
  },

  // Lấy danh sách bác sĩ
  getDoctors: async (): Promise<DoctorItem[]> => {
    const response = await api.get("/doctors");
    return response.data.data || [];
  },

  // Lấy khung giờ trống của bác sĩ
  getDoctorAvailableSlots: async (doctorId: string, date: string): Promise<string[]> => {
    const response = await api.get(`/appointments/available-slots`, {
      params: { type: "MEDICAL", doctorId, date },
    });
    return response.data.data.availableSlots || [];
  },

  // Lấy khung giờ trống của dịch vụ grooming
  getGroomingAvailableSlots: async (date: string, staffId?: string, duration?: number): Promise<string[]> => {
    const response = await api.get(`/appointments/available-slots`, {
      params: { type: "GROOMING", date, staffId, duration },
    });
    return response.data.data.availableSlots || [];
  },

  // Lấy danh sách nhân viên
  getStaff: async (): Promise<DoctorItem[]> => {
    const response = await api.get("/staff");
    return response.data.data || [];
  },

  // Lấy danh mục dịch vụ Spa
  getGroomingServices: async (): Promise<GroomingServiceItem[]> => {
    const response = await api.get("/grooming-services", { params: { limit: 50 } });
    return response.data.data.items || response.data.data || [];
  },

  // Tìm phòng trống
  getAvailableRooms: async (checkIn: string, checkOut: string, petType: string): Promise<RoomItem[]> => {
    const response = await api.get("/rooms/available", {
      params: { checkIn, checkOut, petType },
    });
    return response.data.data || [];
  },

  // POST: Đặt lịch Khám bệnh
  createMedicalAppointment: async (payload: {
    petId: string;
    doctorId: string;
    scheduledDate: string;
    scheduledTime: string;
    symptoms?: string;
    notes?: string;
  }) => {
    const response = await api.post("/medical-appointments", payload, {
      headers: { "x-idempotency-key": crypto.randomUUID() },
    });
    return response.data;
  },

  // POST: Đặt lịch Spa
  createGroomingAppointment: async (payload: {
    petId: string;
    scheduledDate: string;
    scheduledTime: string;
    serviceIds: string[];
    coatType?: string;
    specialRequests?: string;
    staffId?: string;
  }) => {
    const response = await api.post("/grooming-appointments", payload, {
      headers: { "x-idempotency-key": crypto.randomUUID() },
    });
    return response.data;
  },

  // POST: Đặt lịch hẹn chung (Medical & Grooming)
  createUnifiedAppointment: async (payload: {
    petId: string;
    type: string;
    scheduledDate: string;
    scheduledTime: string;
    doctorId?: string;
    symptoms?: string;
    serviceId?: string;
    assignedTo?: string;
    notes?: string;
  }) => {
    const response = await api.post("/appointments", payload, {
      headers: { "x-idempotency-key": crypto.randomUUID() },
    });
    return response.data;
  },

  // POST: Đặt phòng lưu trú
  createBoardingBooking: async (payload: {
    roomId: string;
    petId: string;
    checkIn: string;
    checkOut: string;
    specialRequests?: string;
  }) => {
    const response = await api.post("/boarding-bookings", payload, {
      headers: { "x-idempotency-key": crypto.randomUUID() },
    });
    return response.data;
  },

  // PATCH: Check-in lịch hẹn
  checkInAppointment: async (
    identifier: string,
    payload: { actualWeightKg?: number; temperatureCelsius?: number; arrivalNotes?: string }
  ) => {
    const response = await api.patch(`/appointments/${identifier}/check-in`, payload);
    return response.data;
  },

  // PATCH: Check-out lịch hẹn
  checkOutAppointment: async (identifier: string) => {
    const response = await api.patch(`/appointments/${identifier}/check-out`);
    return response.data;
  },

  // PATCH: Hủy lịch hẹn
  cancelAppointment: async (id: string, cancelReason: string) => {
    const response = await api.patch(`/appointments/${id}/cancel`, { cancelReason });
    return response.data;
  },

  // PATCH: Staff hủy lịch hẹn
  cancelAppointmentByStaff: async (id: string, cancelReason: string) => {
    const response = await api.patch(`/appointments/${id}/cancel-by-staff`, { cancelReason });
    return response.data;
  },

  // GET: Lấy tài liệu bàn giao
  getHandoverDocument: async (id: string) => {
    const response = await api.get(`/appointments/${id}/handover-document`);
    return response.data.data;
  },

  // POST: Thêm nhật ký tiến độ Spa/Grooming (FormData)
  addProgressLog: async (id: string, formData: FormData) => {
    const response = await api.post(`/appointments/${id}/progress-logs`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },

  // POST: Cập nhật tiến độ
  updateProgress: async (id: string, payload: FormData) => {
    const response = await api.post(`/appointments/${id}/progress-logs`, payload);
    return response.data;
  },

  // GET: Thống kê hôm nay/ngày mai/tất cả
  getTodayStats: async (filter?: string) => {
    const response = await api.get(`/appointments/stats/today`, { params: { filter } });
    return response.data.data;
  },

  getAppointmentById: async (id: string) => {
    const response = await api.get(`/appointments/${id}`);
    return response.data.data || response.data;
  },

  // GET: Hàng đợi
  getQueue: async (filter?: string) => {
    const response = await api.get(`/appointments/queue`, { params: { filter } });
    return response.data.data;
  },

  // GET: Lịch hẹn sắp hết hạn
  getExpiringAppointments: async () => {
    const response = await api.get(`/appointments/expiring`);
    return response.data.data;
  },

  // GET: Dữ liệu Lịch tháng (Calendar Hub)
  getCalendarHub: async (startDate: string, endDate: string) => {
    const response = await api.get(`/appointments/calendar-hub`, {
      params: { startDate, endDate },
    });
    return response.data.data;
  },
};
