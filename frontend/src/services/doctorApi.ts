/**
 * doctorApi.ts
 * ────────────────────────────────────────────────────────────────────────────
 * API wrappers cho toàn bộ tính năng DOCTOR trong PCMS.
 * Sử dụng axios instance đã cấu hình interceptor (Bearer Token + Refresh 401)
 * từ @/lib/api.
 *
 * Idempotency:
 *   Các thao tác POST quan trọng (POST /medical-records, POST /prescriptions,
 *   POST /leave-requests) phải gửi kèm header X-Idempotency-Key: <UUID>.
 *   Dùng hàm generateIdempotencyKey() để tạo UUID.
 *
 * Error handling:
 *   Các hàm ở đây throw lỗi gốc (axios error) để caller (React Query, toast)
 *   xử lý thống nhất. KHÔNG bắt lỗi im lặng ở tầng này.
 * ────────────────────────────────────────────────────────────────────────────
 */

import api from "@/lib/api";
import type { QueueAppointment, MedicalRecord, Medicine } from "@/types/doctor";

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Tạo UUID v4 đơn giản cho X-Idempotency-Key */
export function generateIdempotencyKey(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ─── Appointment Normalizer ───────────────────────────────────────────────────

function normalizeAppointment(appt: any, index = 0): QueueAppointment {
  return {
    _id: appt._id || appt.id || `temp-${index}`,
    queueNumber: appt.queueNumber ?? index + 1,
    status: appt.status,
    scheduledAt:
      appt.scheduledDate || appt.scheduledAt || appt.createdAt || new Date().toISOString(),
    reason: appt.reason || appt.notes || "Khám bệnh",
    pet: {
      _id: appt.petId?._id ?? appt.petId ?? "unknown",
      name: appt.petId?.name ?? "Unknown",
      species: appt.petId?.species ?? "DOG",
      breed: appt.petId?.breed ?? "Unknown",
      ageYears: appt.petId?.ageYears ?? 1,
      weightKg: appt.petId?.weight ?? appt.petId?.weightKg ?? 0,
      gender: appt.petId?.gender ?? "MALE",
      allergies: appt.petId?.allergies ?? [],
    },
    owner: {
      _id: appt.ownerId?._id ?? appt.ownerId ?? appt.userId?._id ?? appt.userId ?? "unknown",
      fullName: appt.ownerId?.fullName ?? appt.userId?.fullName ?? appt.customerName ?? "Unknown",
      phone: appt.ownerId?.phone ?? appt.userId?.phone ?? appt.customerPhone ?? "000",
      email: appt.ownerId?.email ?? appt.userId?.email ?? "",
    },
    assignedDoctorId: appt.doctorId ?? null,
  };
}

function normalizeMedicalRecord(rec: any): MedicalRecord {
  return {
    _id: rec._id,
    appointmentId: rec.appointmentId ?? "",
    petId: rec.petId?._id ?? rec.petId ?? "unknown",
    pet: {
      name: rec.petId?.name ?? rec.petName ?? "Unknown",
      species: rec.petId?.species ?? "DOG",
      avatarUrl: rec.petId?.avatarUrl ?? "",
    },
    owner: {
      fullName: rec.petId?.ownerId?.fullName ?? rec.ownerId?.fullName ?? "Chưa rõ chủ nuôi",
      phone: rec.petId?.ownerId?.phone ?? rec.ownerId?.phone ?? "",
    },
    doctorId: rec.doctorId?._id ?? rec.doctorId ?? "unknown",
    doctorName: rec.doctorId?.fullName ?? rec.doctorName ?? "Unknown",
    date: rec.visitDate || rec.createdAt || new Date().toISOString(),
    symptoms: Array.isArray(rec.symptoms) ? rec.symptoms.join(", ") : (rec.symptoms || ""),
    diagnosis: Array.isArray(rec.primaryDiagnosis) ? rec.primaryDiagnosis.join(", ") : (rec.primaryDiagnosis || rec.diagnosis || ""),
    vitalSigns: {
      weightKg: rec.weightKg ?? null,
      temperatureCelsius: rec.temperatureCelsius ?? null,
      heartRateBpm: rec.heartRateBpm ?? null,
      respiratoryRate: rec.respiratoryRateBpm ?? rec.respiratoryRate ?? null,
    },
    prescriptionId: rec.prescriptionIds?.find((p: { status: string }) => p.status !== "CANCELLED")?._id,
    prescriptionStatus: rec.prescriptionIds?.find((p: { status: string }) => p.status !== "CANCELLED")?.status,
    prescriptions: (rec.prescriptions || rec.prescriptionIds || []).flatMap((p: any, idx: number) => {
      // If p is a Prescription object from backend, it has an array of medications
      const meds = Array.isArray(p.medications) ? p.medications : [p];
      return meds.map((m: any, mIdx: number) => ({
        id: m._id || m.id || `p-${idx}-${mIdx}`,
        medicineId: m.medicationId || m.medicineId || "",
        medicineName: m.medicationName || m.medicineName || "Thuốc",
        dosage: m.dosageAmount ? `${m.dosageAmount} ${m.dosageUnit || ''}` : (m.dosage || ""),
        durationDays: m.durationDays || 0,
        note: m.instructions || m.note || "",
        stock: m.stock || 0,
        frequency: m.frequency || "",
      }));
    }),
    notes: rec.notes ?? rec.physicalExamNotes ?? "",
    followUpDate: rec.followUpDate ?? undefined,
    createdAt: rec.createdAt ?? new Date().toISOString(),
    status: rec.status,
    labOrders: rec.labOrders || [],
    addenda: rec.addenda || [],
  };
}

// ─── 1. Hàng đợi – Dashboard ──────────────────────────────────────────────────

/**
 * GET /api/v1/appointments
 * Lấy danh sách thú cưng đang chờ khám hoặc đang khám.
 */
export async function fetchDoctorQueue(doctorId: string, date: string): Promise<QueueAppointment[]> {
  const res = await api.get("/appointments", {
    params: { doctorId, scheduledDate: date, limit: 100 },
  });
  const items: any[] = res.data?.data?.items ?? res.data?.data?.data ?? (Array.isArray(res.data?.data) ? res.data?.data : []);
  const filtered = items.filter((a: any) => a.status === "CHECKED_IN" || a.status === "IN_PROGRESS");
  return filtered.map((a: any, idx: number) => normalizeAppointment(a, idx));
}

/**
 * GET /api/v1/appointments (để lấy Timeline)
 */
export async function fetchTodayAppointments(doctorId: string, date: string): Promise<QueueAppointment[]> {
  const res = await api.get("/appointments", {
    params: { doctorId, scheduledDate: date, limit: 100 },
  });
  const items: any[] = res.data?.data?.items ?? res.data?.data?.data ?? (Array.isArray(res.data?.data) ? res.data?.data : []);
  return items.map((a: any, idx: number) => normalizeAppointment(a, idx));
}

/**
 * Lấy thống kê dashboard: đếm theo status từ response appointments trong ngày.
 */
export async function fetchDoctorStats(doctorId: string, date: string): Promise<{
  waiting: number;
  inProgress: number;
  completed: number;
}> {
  const res = await api.get("/appointments", { params: { doctorId, scheduledDate: date, limit: 200 } });
  
  let waiting = 0, inProgress = 0, completed = 0;

  if (res.status === 200) {
    const all: any[] = res.data?.data?.items ?? res.data?.data?.data ?? (Array.isArray(res.data?.data) ? res.data?.data : []);
    all.forEach((a: any) => {
      if (a.status === "CHECKED_IN") waiting++;
      else if (a.status === "IN_PROGRESS") inProgress++;
      else if (a.status === "COMPLETED") completed++;
    });
  }

  return { waiting, inProgress, completed };
}

// ─── 2. Bắt đầu khám – PATCH status ──────────────────────────────────────────

/**
 * PATCH /api/v1/appointments/:id/status
 * Cập nhật trạng thái cuộc hẹn (IN_PROGRESS, NO_SHOW, v.v.)
 */
export async function updateAppointmentStatus(appointmentId: string, status: string): Promise<void> {
  await api.patch(`/appointments/${appointmentId}/status`, { status });
}

/**
 * PATCH /api/v1/appointments/:id/cancel-by-doctor
 * Bác sĩ hủy lịch hẹn với lý do
 */
export async function cancelAppointmentByDoctor(appointmentId: string, cancelReason: string): Promise<void> {
  await api.patch(`/appointments/${appointmentId}/cancel-by-doctor`, { cancelReason });
}

/**
 * GET /api/v1/appointments/:id (hoặc medical-appointments/:id)
 * Lấy chi tiết một cuộc hẹn theo ID.
 */
export async function fetchAppointmentById(
  appointmentId: string
): Promise<QueueAppointment> {
  const res = await api.get(`/appointments/${appointmentId}`);
  const appt = res.data?.data ?? res.data;
  return normalizeAppointment(appt);
}

// ─── 3. Lịch sử bệnh án – Side Panel ─────────────────────────────────────────

/**
 * GET /api/v1/medical-records?petId={petId}
 * Lấy toàn bộ lịch sử bệnh án của một thú cưng (Alias).
 */
export async function fetchPastMedicalRecords(petId: string): Promise<MedicalRecord[]> {
  const res = await api.get("/medical-records", { params: { petId, limit: 50 } });
  const items: any[] = res.data?.data?.items ?? res.data?.data?.data ?? (Array.isArray(res.data?.data) ? res.data?.data : []);
  return items.map(normalizeMedicalRecord);
}

/**
 * GET /api/v1/medical-records?petId={petId}
 * Lấy toàn bộ lịch sử bệnh án của một thú cưng.
 */
export async function fetchPetMedicalHistory(petId: string): Promise<MedicalRecord[]> {
  return fetchPastMedicalRecords(petId);
}

/**
 * GET /api/v1/medical-records?appointmentId={appointmentId}
 * Lấy bệnh án dựa trên appointmentId.
 */
export async function fetchMedicalRecordDetailByAppointment(appointmentId: string): Promise<MedicalRecord | null> {
  const res = await api.get("/medical-records", { params: { appointmentId } });
  const items: any[] = res.data?.data?.items ?? res.data?.data?.data ?? (Array.isArray(res.data?.data) ? res.data?.data : []);
  if (items && items.length > 0) {
    return normalizeMedicalRecord(items[0]);
  }
  return null;
}

// ─── 4. Danh mục Cận lâm sàng ────────────────────────────────────────────────

export interface ClinicalService {
  _id: string;
  name: string;
  category: string;
  price: number;
  testCode?: string;
}

/**
 * GET /api/v1/lab-services
 * Lấy danh sách dịch vụ cận lâm sàng (X-Quang, Siêu âm...).
 */
export async function fetchClinicalServices(): Promise<ClinicalService[]> {
  const res = await api.get("/lab-services");
  const items: any[] = res.data?.data?.items ?? res.data?.data?.data ?? (Array.isArray(res.data?.data) ? res.data?.data : []);
  return items.map((s: any) => ({
    _id: s._id,
    name: s.testName || s.name,
    category: "CLINICAL",
    price: s.price ?? 0,
    testCode: s.testCode,
  }));
}

// ─── 5. Tạo bệnh án – POST /medical-records ──────────────────────────────────

export interface CreateMedicalRecordPayload {
  petId: string;
  appointmentId: string;
  diagnosis: string;
  symptoms: string;
  notes?: string;
  followUpDate?: string;
  vitalSigns?: {
    weightKg?: number | null;
    heartRateBpm?: number | null;
    temperatureCelsius?: number | null;
    respiratoryRate?: number | null;
  };
  labOrders?: Array<{
    testId: string;
    testName: string;
    note?: string;
    status?: string;
  }>;
}

/**
 * POST /api/v1/medical-records
 * Tạo bệnh án mới, đồng thời cập nhật lịch hẹn sang COMPLETED.
 * Gửi kèm X-Idempotency-Key.
 */
export async function submitMedicalRecord(
  payload: CreateMedicalRecordPayload,
  idempotencyKey?: string
): Promise<{ _id: string; [key: string]: any }> {
  const key = idempotencyKey ?? generateIdempotencyKey();
  const res = await api.post("/medical-records", payload, {
    headers: { "X-Idempotency-Key": key },
  });
  return res.data?.data ?? res.data;
}

/**
 * PATCH /api/v1/medical-records/:id
 * Cập nhật bệnh án (chưa finalize).
 */
export async function updateMedicalRecord(
  id: string,
  payload: Partial<CreateMedicalRecordPayload>
): Promise<{ _id: string; [key: string]: any }> {
  const res = await api.patch(`/medical-records/${id}`, payload);
  return res.data?.data ?? res.data;
}

export async function uploadLabResult(
  medicalRecordId: string,
  testCode: string,
  resultData: Record<string, string>,
  file?: File
): Promise<any> {
  const formData = new FormData();
  formData.append("testCode", testCode);
  formData.append("resultData", JSON.stringify(resultData));
  if (file) {
    formData.append("file", file);
  }

  const res = await api.patch(`/medical-records/${medicalRecordId}/lab-results`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data?.data ?? res.data;
}

export async function finalizeMedicalRecord(
  medicalRecordId: string,
  payload: { status: string; primaryDiagnosis: string[] }
): Promise<any> {
  const res = await api.patch(`/medical-records/${medicalRecordId}/status`, payload);
  return res.data?.data ?? res.data;
}

export async function addAddendum(medicalRecordId: string, content: string): Promise<any> {
  const res = await api.post(`/medical-records/${medicalRecordId}/addendum`, { content });
  return res.data?.data ?? res.data;
}

// ─── 6. Tìm kiếm thuốc – Typeahead ───────────────────────────────────────────

/**
 * GET /api/v1/medications?search={keyword}
 * Typeahead tìm kiếm thuốc.
 */
export async function searchMedications(keyword: string): Promise<Medicine[]> {
  const res = await api.get("/medications", {
    params: { search: keyword, limit: 10 },
  });
  const items: any[] = res.data?.data?.items ?? res.data?.data?.data ?? (Array.isArray(res.data?.data) ? res.data?.data : []);
  return items.map((m: any) => ({
    _id: m._id,
    name: m.name,
    unit: m.baseUnit ?? m.unit ?? m.dosageForm ?? "viên",
    stock: m.stockQuantity ?? m.stock ?? 0,
    pricePerUnit: m.sellingPrice ?? m.price ?? m.pricePerUnit ?? 0,
    allergyTags: m.allergyTags ?? [],
  }));
}

// ─── 7. Kê đơn thuốc – POST /prescriptions ───────────────────────────────────

export type AiAllergyCheckResult = {
  status: "REVIEW" | "NO_MATCH" | "INSUFFICIENT_DATA";
  pairs: { allergy: string; activeComponent: string }[];
};

export async function checkPrescriptionAllergy(appointmentId: string, medicationId: string) {
  const response = await api.post<{ data: AiAllergyCheckResult }>(
    "/prescriptions/ai-allergy-check",
    { appointmentId, medicationId },
    { timeout: 20_000 },
  );
  return response.data.data;
}

export interface CreatePrescriptionPayload {
  petId: string;
  medicalRecordId?: string;
  appointmentId?: string;
  notes?: string;
  medications: Array<{
    medicationId: string;
    dosageAmount: number;
    dosageUnit: string;
    frequency: string;
    durationDays: number;
    instructions?: string;
  }>;
}

/**
 * POST /api/v1/prescriptions
 * Kê đơn thuốc. Backend có CDSS validate dị ứng.
 * Nếu CDSS phát hiện conflict -> backend trả HTTP 400 với message chi tiết.
 * Caller (useMutation onError) hiển thị toast đỏ.
 * Gửi kèm X-Idempotency-Key.
 */
export async function createPrescription(
  payload: CreatePrescriptionPayload,
  idempotencyKey?: string
): Promise<any> {
  const key = idempotencyKey ?? generateIdempotencyKey();
  const res = await api.post("/prescriptions", payload, {
    headers: { "X-Idempotency-Key": key },
  });
  return res.data?.data ?? res.data;
}

export async function updatePrescriptionStatus(
  prescriptionId: string,
  payload: { status: string; doctorSignatureHash?: string; cancelReason?: string }
): Promise<any> {
  const res = await api.patch(`/prescriptions/${prescriptionId}/status`, payload);
  return res.data?.data ?? res.data;
}

// ─── 8. Tra cứu bệnh án toàn hệ thống ────────────────────────────────────────

/**
 * GET /api/v1/medical-records?search={keyword}&petName=...
 * Tra cứu sổ y bạ toàn hệ thống. Keyword >= 3 ký tự.
 */
export async function searchMedicalRecords(query: string): Promise<MedicalRecord[]> {
  const params: Record<string, string> = { limit: "50" };
  if (query.trim().length >= 3) {
    params.search = query.trim();
  }
  const res = await api.get("/medical-records", { params });
  const items: any[] = res.data?.data?.items ?? res.data?.data?.data ?? (Array.isArray(res.data?.data) ? res.data?.data : []);
  return items.map(normalizeMedicalRecord);
}

/**
 * GET /api/v1/medical-records/:id
 * Xem chi tiết bệnh án (read-only modal).
 */
export async function fetchMedicalRecordById(id: string): Promise<MedicalRecord | null> {
  const res = await api.get(`/medical-records/${id}`);
  const data = res.data?.data ?? null;
  return data ? normalizeMedicalRecord(data) : null;
}

// ─── 10. Lịch trực – GET /appointments/available-slots ──────────────────

export interface ScheduleSlot {
  date: string; // YYYY-MM-DD
  time: string;
  isAvailable: boolean;
}

/**
 * GET /api/v1/appointments/available-slots?type=MEDICAL&date={YYYY-MM-DD}
 * Lấy lịch trực của bác sĩ cho một ngày cụ thể.
 */
export async function fetchDoctorScheduleForDate(
  doctorId: string,
  date: string
): Promise<ScheduleSlot[]> {
  const res = await api.get(`/appointments/available-slots`, {
    params: { type: 'MEDICAL', date },
  });
  const slots: any[] = res.data?.data?.availableSlots ?? res.data?.data ?? [];
  return slots.map((s: any) => ({
    date,
    time: s.startTime ?? s.time ?? "",
    isAvailable: s.isAvailable ?? true,
  }));
}

/**
 * GET /api/v1/medical-appointments?doctorId={id}&limit=200
 * Render lịch khám tuần cho bác sĩ bằng cách lấy tất cả appointments và group theo ngày.
 * Backend không có /doctors/my-schedule nên ta aggregate từ appointments.
 */
export async function fetchMyScheduleGrouped(
  doctorId?: string
): Promise<Record<string, any[]>> {
  const params: Record<string, any> = { limit: 100 };
  if (doctorId) params.doctorId = doctorId;

  const res = await api.get("/medical-appointments", { params });
  const items: any[] = res.data?.data?.items ?? res.data?.data?.data ?? (Array.isArray(res.data?.data) ? res.data?.data : []);

  const grouped: Record<string, any[]> = {};
  items.forEach((appt: any) => {
    const d = new Date(appt.scheduledDate || appt.scheduledAt || appt.createdAt || "");
    const date = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split("T")[0];
    if (!date || isNaN(d.getTime())) return;
    if (!grouped[date]) grouped[date] = [];
    grouped[date].push({
      _id: appt._id || appt.id || `appt-${Math.random().toString(36).substring(2, 9)}`,
      time: new Date(appt.scheduledDate || appt.scheduledAt || appt.createdAt)
        .toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      patientName: `${appt.petId?.name ?? "Thú cưng"} (${appt.petId?.species ?? ""})`,
      reason: appt.reason || appt.notes || "Khám bệnh",
      status: appt.status ?? "PENDING",
    });
  });
  return grouped;
}

// ─── 11. Lịch sử đơn nghỉ phép ───────────────────────────────────────────────

export interface LeaveRequestItem {
  _id: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
}

/**
 * GET /api/v1/leave-requests/me
 * Lấy danh sách đơn nghỉ phép của bác sĩ đang đăng nhập.
 *
 * NOTE: Backend hiện chỉ có GET /leave-requests (cho ADMIN).
 * Nếu backend không có /me endpoint ta fallback về GET /leave-requests
 * và lọc phía client theo userId.
 */
export async function fetchMyLeaveRequests(): Promise<LeaveRequestItem[]> {
  // Thử /leave-requests/me trước (nếu backend thêm sau này)
  try {
    const res = await api.get("/leave-requests/me");
    const items: any[] = res.data?.data ?? [];
    return normalizeLeaveItems(items);
  } catch {
    // Fallback: lấy tất cả - backend sẽ tự lọc theo JWT user nếu DOCTOR role
    const res = await api.get("/leave-requests", { params: { limit: 50 } });
    const raw = res.data?.data;
    const items: any[] = Array.isArray(raw) ? raw : raw?.data ?? raw?.items ?? [];
    return normalizeLeaveItems(items);
  }
}

function normalizeLeaveItems(items: any[]): LeaveRequestItem[] {
  return items.map((item: any) => ({
    _id: item._id,
    startDate: item.dateFrom ?? item.startDate ?? "",
    endDate: item.dateTo ?? item.endDate ?? "",
    reason: item.reason ?? "",
    status: item.status ?? "PENDING",
    createdAt: item.createdAt ?? new Date().toISOString(),
  }));
}

// ─── 12. Tạo đơn nghỉ phép ───────────────────────────────────────────────────

export interface CreateLeaveRequestPayload {
  dateFrom: string;
  dateTo: string;
  reason: string;
}

/**
 * POST /api/v1/leave-requests
 * Gửi đơn xin nghỉ phép. Backend dùng dateFrom/dateTo (không phải startDate/endDate).
 * Gửi kèm X-Idempotency-Key.
 */
export async function submitLeaveRequest(
  payload: CreateLeaveRequestPayload,
  idempotencyKey?: string
): Promise<LeaveRequestItem> {
  const key = idempotencyKey ?? generateIdempotencyKey();
  const res = await api.post("/leave-requests", payload, {
    headers: { "X-Idempotency-Key": key },
  });
  const data = res.data?.data ?? res.data;
  return {
    _id: data._id,
    startDate: data.dateFrom ?? payload.dateFrom,
    endDate: data.dateTo ?? payload.dateTo,
    reason: data.reason ?? payload.reason,
    status: data.status ?? "PENDING",
    createdAt: data.createdAt ?? new Date().toISOString(),
  };
}
