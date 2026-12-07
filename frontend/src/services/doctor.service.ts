// ============================================================
// DOCTOR MODULE - Mock Data & API Placeholders
// ============================================================
import type {
  QueueAppointment,
  MedicalRecord,
  Medicine,
  HospitalizedPet,
} from "@/types/doctor";
import api from "@/lib/api";

// =================== MOCK DATA ===================

export const MOCK_LEAVES = [
  {
    _id: "leave-001",
    startDate: new Date(new Date().setDate(new Date().getDate() + 5)).toISOString(),
    endDate: new Date(new Date().setDate(new Date().getDate() + 7)).toISOString(),
    reason: "Tham gia hội thảo Y khoa thú y thường niên",
    status: "APPROVED",
    createdAt: new Date(new Date().setDate(new Date().getDate() - 2)).toISOString(),
  },
  {
    _id: "leave-002",
    startDate: new Date(new Date().setDate(new Date().getDate() + 15)).toISOString(),
    endDate: new Date(new Date().setDate(new Date().getDate() + 16)).toISOString(),
    reason: "Giải quyết việc gia đình",
    status: "PENDING",
    createdAt: new Date().toISOString(),
  }
];

export const MOCK_SCHEDULE_DATA: Record<string, any[]> = {
  [new Date().toISOString().split("T")[0]]: [
    { _id: "appt-s1", time: "08:30", patientName: "Mochi (Mèo)", reason: "Ho, sổ mũi, biếng ăn", status: "COMPLETED" },
    { _id: "appt-s2", time: "10:00", patientName: "Rex (Chó)", reason: "Tái khám sau phẫu thuật", status: "CONFIRMED" },
    { _id: "appt-s3", time: "14:15", patientName: "Bơ (Chó)", reason: "Tiêm phòng định kỳ", status: "PENDING" },
  ],
  [new Date(new Date().setDate(new Date().getDate() + 1)).toISOString().split("T")[0]]: [
    { _id: "appt-s4", time: "09:00", patientName: "Pikachu (Chó)", reason: "Kiểm tra tiêu hóa", status: "CONFIRMED" },
  ]
};

export const MOCK_QUEUE: QueueAppointment[] = [
  {
    _id: "appt-001",
    queueNumber: 1,
    status: "CHECKED_IN",
    scheduledAt: new Date().toISOString(),
    reason: "Ho, sổ mũi, biếng ăn 2 ngày",
    pet: {
      _id: "pet-001",
      name: "Mochi",
      species: "CAT",
      breed: "British Shorthair",
      ageYears: 3,
      weightKg: 4.2,
      gender: "FEMALE",
      allergies: ["Amoxicillin"],
    },
    owner: {
      _id: "owner-001",
      fullName: "Nguyễn Thị Lan",
      phone: "0000000001",
      email: "lan.nguyen@example.invalid",
    },
    assignedDoctorId: "doc-001",
  },
  {
    _id: "appt-002",
    queueNumber: 2,
    status: "CHECKED_IN",
    scheduledAt: new Date().toISOString(),
    reason: "Tái khám sau phẫu thuật",
    pet: {
      _id: "pet-002",
      name: "Rex",
      species: "DOG",
      breed: "Golden Retriever",
      ageYears: 5,
      weightKg: 28.5,
      gender: "MALE",
      allergies: [],
    },
    owner: {
      _id: "owner-002",
      fullName: "Trần Văn Minh",
      phone: "0000000002",
      email: "minh.tran@example.invalid",
    },
    assignedDoctorId: "doc-001",
  },
  {
    _id: "appt-003",
    queueNumber: 3,
    status: "CHECKED_IN",
    scheduledAt: new Date().toISOString(),
    reason: "Tiêm phòng định kỳ",
    pet: {
      _id: "pet-003",
      name: "Bơ",
      species: "DOG",
      breed: "Poodle",
      ageYears: 1,
      weightKg: 3.8,
      gender: "MALE",
      allergies: ["Penicillin"],
    },
    owner: {
      _id: "owner-003",
      fullName: "Phạm Thị Hoa",
      phone: "0000000003",
      email: "hoa.pham@example.invalid",
    },
    assignedDoctorId: "doc-001",
  },
];

export const MOCK_MEDICAL_HISTORY: MedicalRecord[] = [
  {
    _id: "mr-001",
    appointmentId: "appt-prev-001",
    petId: "pet-001",
    pet: { name: "Mochi", species: "CAT" },
    owner: { fullName: "Nguyễn Thị Lan", phone: "0000000001" },
    doctorId: "doc-001",
    doctorName: "BS. Hoàng Đại Việt",
    date: "2024-03-15T09:00:00.000Z",
    symptoms: "Ho khan, chảy mũi, sốt nhẹ",
    diagnosis: "Viêm đường hô hấp trên do virus",
    vitalSigns: {
      weightKg: 4.1,
      heartRateBpm: 140,
      temperatureCelsius: 39.2,
      respiratoryRate: 28,
    },
    prescriptions: [
      {
        id: "rx-001",
        medicineId: "med-003",
        medicineName: "Interferon Alpha",
        dosage: "0.5ml/ngày",
        durationDays: 5,
        note: "Tiêm dưới da",
        stock: 20,
      },
    ],
    notes: "Theo dõi nhiệt độ mỗi ngày. Tái khám sau 1 tuần nếu không khỏi.",
    followUpDate: "2024-03-22T09:00:00.000Z",
    createdAt: "2024-03-15T10:30:00.000Z",
  },
  {
    _id: "mr-002",
    appointmentId: "appt-prev-002",
    petId: "pet-001",
    pet: { name: "Mochi", species: "CAT" },
    owner: { fullName: "Nguyễn Thị Lan", phone: "0000000001" },
    doctorId: "doc-002",
    doctorName: "BS. Lê Minh Tuấn",
    date: "2023-11-20T14:00:00.000Z",
    symptoms: "Tiêm phòng định kỳ (Vaccine FVRCP)",
    diagnosis: "Sức khỏe tốt, đủ điều kiện tiêm phòng",
    vitalSigns: {
      weightKg: 3.9,
      heartRateBpm: 135,
      temperatureCelsius: 38.5,
      respiratoryRate: 24,
    },
    prescriptions: [],
    notes: "Nhắc nhở tái chủng ngừa sau 1 năm.",
    createdAt: "2023-11-20T14:45:00.000Z",
  },
];

export const MOCK_MEDICINES: Medicine[] = [
  {
    _id: "med-001",
    name: "Amoxicillin 250mg",
    unit: "viên",
    stock: 150,
    pricePerUnit: 3500,
    allergyTags: ["Amoxicillin"],
  },
  {
    _id: "med-002",
    name: "Penicillin G 400.000 IU",
    unit: "lọ",
    stock: 45,
    pricePerUnit: 12000,
    allergyTags: ["Penicillin"],
  },
  {
    _id: "med-003",
    name: "Interferon Alpha",
    unit: "ống 1ml",
    stock: 20,
    pricePerUnit: 85000,
    allergyTags: [],
  },
  {
    _id: "med-004",
    name: "Prednisolone 5mg",
    unit: "viên",
    stock: 200,
    pricePerUnit: 2000,
    allergyTags: [],
  },
  {
    _id: "med-005",
    name: "Doxycycline 100mg",
    unit: "viên",
    stock: 0,
    pricePerUnit: 4500,
    allergyTags: [],
  },
  {
    _id: "med-006",
    name: "Metronidazole 250mg",
    unit: "viên",
    stock: 80,
    pricePerUnit: 3000,
    allergyTags: [],
  },
  {
    _id: "med-007",
    name: "Furosemide 40mg",
    unit: "viên",
    stock: 60,
    pricePerUnit: 5000,
    allergyTags: [],
  },
];

export const MOCK_HOSPITALIZED: HospitalizedPet[] = [
  {
    _id: "hosp-001",
    status: "CRITICAL",
    admittedAt: "2024-06-17T08:00:00.000Z",
    expectedDischargeAt: "2024-06-24T08:00:00.000Z",
    diagnosis: "Suy thận cấp tính – cần truyền dịch liên tục",
    assignedDoctorName: "BS. Hoàng Đại Việt",
    pet: {
      _id: "pet-010",
      name: "Luna",
      species: "CAT",
      breed: "Siamese",
      ageYears: 8,
      weightKg: 3.5,
      gender: "FEMALE",
      allergies: [],
    },
    owner: {
      _id: "owner-010",
      fullName: "Vũ Thị Mai",
      phone: "0000000004",
      email: "mai.vu@example.invalid",
    },
    logs: [
      {
        _id: "log-001",
        date: "2024-06-18T08:00:00.000Z",
        temperatureCelsius: 40.1,
        medicinesGiven: "Furosemide 40mg x1, Infusion 500ml",
        condition: "Chưa cải thiện, vẫn sốt cao",
        notes: "Tăng liều Furosemide. Siêu âm thận sáng mai.",
      },
    ],
  },
  {
    _id: "hosp-002",
    status: "RECOVERING",
    admittedAt: "2024-06-15T10:00:00.000Z",
    expectedDischargeAt: "2024-06-21T10:00:00.000Z",
    diagnosis: "Gãy chân trái sau – đang hồi phục sau phẫu thuật",
    assignedDoctorName: "BS. Hoàng Đại Việt",
    pet: {
      _id: "pet-011",
      name: "Buddy",
      species: "DOG",
      breed: "Labrador",
      ageYears: 4,
      weightKg: 25.0,
      gender: "MALE",
      allergies: [],
    },
    owner: {
      _id: "owner-011",
      fullName: "Nguyễn Văn Khoa",
      phone: "0000000005",
      email: "khoa.nguyen@example.invalid",
    },
    logs: [
      {
        _id: "log-002",
        date: "2024-06-18T09:00:00.000Z",
        temperatureCelsius: 38.7,
        medicinesGiven: "Meloxicam 1mg/kg x1, Cephalexin 250mg x2",
        condition: "Ăn uống tốt, vết thương lành tốt",
        notes: "Dự kiến tháo nẹp vào ngày mai.",
      },
    ],
  },
  {
    _id: "hosp-003",
    status: "STABLE",
    admittedAt: "2024-06-16T14:00:00.000Z",
    expectedDischargeAt: "2024-06-20T14:00:00.000Z",
    diagnosis: "Viêm dạ dày ruột – điều trị nội khoa",
    assignedDoctorName: "BS. Hoàng Đại Việt",
    pet: {
      _id: "pet-012",
      name: "Pikachu",
      species: "DOG",
      breed: "Shiba Inu",
      ageYears: 2,
      weightKg: 9.0,
      gender: "MALE",
      allergies: [],
    },
    owner: {
      _id: "owner-012",
      fullName: "Đỗ Thị Bích",
      phone: "0000000006",
      email: "bich.do@example.invalid",
    },
    logs: [],
  },
];

// =================== MOCK API FUNCTIONS ===================

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

const logIfNot404 = (message: string, error: any) => {
  if (error?.response?.status !== 404) {
    console.error(message, error);
  }
};

/** GET /api/v1/medical-appointments (status=CHECKED_IN) */
export async function fetchDoctorQueue(): Promise<QueueAppointment[]> {
  try {
    const res = await api.get('/medical-appointments', { params: { status: 'CHECKED_IN' } });
    const items = res.data?.data?.data || [];
    if (items.length > 0) {
      return items.map((appt: any, idx: number) => ({
        _id: appt._id,
        queueNumber: appt.queueNumber || idx + 1,
        status: appt.status,
        scheduledAt: appt.scheduledDate || appt.createdAt || new Date().toISOString(),
        reason: appt.reason || appt.notes || "Khám bệnh",
        pet: {
          _id: appt.petId?._id || "pet-unknown",
          name: appt.petId?.name || "Unknown",
          species: appt.petId?.species || "DOG",
          breed: appt.petId?.breed || "Unknown",
          ageYears: appt.petId?.ageYears || 1,
          weightKg: appt.petId?.weight || 0,
          gender: appt.petId?.gender || "MALE",
          allergies: [],
        },
        owner: {
          _id: appt.userId?._id || "owner-unknown",
          fullName: appt.userId?.fullName || appt.customerName || "Unknown",
          phone: appt.userId?.phone || appt.customerPhone || "000",
          email: appt.userId?.email || "",
        },
        assignedDoctorId: appt.doctorId || null,
      }));
    }
  } catch (error) {
    logIfNot404("Error fetching doctor queue:", error);
  }
  return MOCK_QUEUE;
}

/** PATCH /api/v1/appointments/:id/status */
export async function startAppointment(appointmentId: string): Promise<void> {
  try {
    await api.patch(`/appointments/${appointmentId}/status`, { status: "IN_PROGRESS" });
  } catch (error) {
    logIfNot404("Error starting appointment:", error);
    await delay(500); // Fallback to mock delay
  }
}

/** GET /api/v1/appointments/:id */
export async function fetchAppointmentById(
  appointmentId: string
): Promise<QueueAppointment> {
  try {
    const res = await api.get(`/appointments/${appointmentId}`);
    if (res.data?.data) {
      const appt = res.data.data;
      return {
        _id: appt._id,
        queueNumber: appt.queueNumber || 1,
        status: appt.status,
        scheduledAt: appt.scheduledDate || appt.createdAt || new Date().toISOString(),
        reason: appt.reason || appt.notes || "Khám bệnh",
        pet: {
          _id: appt.petId?._id || "pet-unknown",
          name: appt.petId?.name || "Unknown",
          species: appt.petId?.species || "DOG",
          breed: appt.petId?.breed || "Unknown",
          ageYears: appt.petId?.ageYears || 1,
          weightKg: appt.petId?.weight || 0,
          gender: appt.petId?.gender || "MALE",
          allergies: [],
        },
        owner: {
          _id: appt.userId?._id || "owner-unknown",
          fullName: appt.userId?.fullName || appt.customerName || "Unknown",
          phone: appt.userId?.phone || appt.customerPhone || "000",
          email: appt.userId?.email || "",
        },
        assignedDoctorId: appt.doctorId || null,
      };
    }
  } catch (error) {
    logIfNot404("Error fetching appointment by ID:", error);
  }
  const found = MOCK_QUEUE.find((a) => a._id === appointmentId);
  return found || MOCK_QUEUE[0];
}

/** GET /api/v1/medical-records?petId=... */
export async function fetchPetMedicalHistory(
  petId: string
): Promise<MedicalRecord[]> {
  try {
    const res = await api.get(`/medical-records`, { params: { petId } });
    if (res.data?.data?.data && res.data.data.data.length > 0) {
      return res.data.data.data;
    }
  } catch (error) {
    logIfNot404("Error fetching medical history:", error);
  }
  return MOCK_MEDICAL_HISTORY;
}

/** GET /api/v1/medications?search=... */
export async function searchMedicines(query: string): Promise<Medicine[]> {
  try {
    const res = await api.get(`/medications`, { params: { search: query, limit: 10 } });
    if (res.data?.data?.data) {
      return res.data.data.data.map((m: any) => ({
        _id: m._id,
        name: m.name,
        unit: m.unit || "viên",
        stock: m.stockQuantity || 0,
        pricePerUnit: m.price || 0,
        allergyTags: [],
      }));
    }
  } catch (error) {
    logIfNot404("Error searching medicines:", error);
  }
  if (!query.trim()) return [];
  return MOCK_MEDICINES.filter((m) =>
    m.name.toLowerCase().includes(query.toLowerCase())
  );
}

/** POST /api/v1/cdss/check-interactions (Mocked for now as backend might lack this route) */
export async function checkCDSSInteractions(
  petAllergies: string[],
  medicineName: string,
  allergyTags: string[]
): Promise<{ hasAllergy: boolean; message: string }> {
  await delay(200);
  const triggered = allergyTags.some((tag) => petAllergies.includes(tag));
  if (triggered) {
    return {
      hasAllergy: true,
      message: `⚠️ CẢNH BÁO DỊ ỨNG: Thú cưng có tiền sử dị ứng với "${medicineName}". Không kê đơn thuốc này!`,
    };
  }
  return { hasAllergy: false, message: "" };
}

/** POST /api/v1/medical-records */
export async function submitMedicalRecord(payload: object): Promise<void> {
  try {
    await api.post(`/medical-records`, payload);
  } catch (error) {
    logIfNot404("Error submitting medical record:", error);
    await delay(800);
  }
}

/** GET /api/v1/medical-records */
export async function searchMedicalRecords(
  query: string
): Promise<MedicalRecord[]> {
  try {
    // Assuming backend supports some search or we fetch all and filter
    const res = await api.get(`/medical-records`);
    if (res.data?.data?.data) {
      return res.data.data.data;
    }
  } catch (error) {
    logIfNot404("Error searching medical records:", error);
  }
  return MOCK_MEDICAL_HISTORY;
}

/** GET /api/v1/medical-records/:id */
export async function fetchMedicalRecordById(
  id: string
): Promise<MedicalRecord | null> {
  try {
    const res = await api.get(`/medical-records/${id}`);
    if (res.data?.data) {
      return res.data.data;
    }
  } catch (error) {
    // Suppress console error because backend route might not be ready (returns 500).
    // We will silently fallback to MOCK_MEDICAL_HISTORY.
  }
  return MOCK_MEDICAL_HISTORY.find((r) => r._id === id) ?? null;
}

/** GET /api/v1/boarding-bookings */
export async function fetchHospitalizedPatients(): Promise<HospitalizedPet[]> {
  try {
    const res = await api.get(`/boarding-bookings`);
    if (res.data?.data?.data && res.data.data.data.length > 0) {
      return res.data.data.data.map((b: any) => ({
        _id: b._id,
        status: b.status === "CHECKED_IN" ? "RECOVERING" : "STABLE",
        admittedAt: b.checkInDate || b.startDate,
        expectedDischargeAt: b.checkOutDate || b.endDate,
        diagnosis: b.notes || "Lưu trú",
        assignedDoctorName: "BS Phụ trách",
        pet: {
          _id: b.petId?._id || "unknown",
          name: b.petId?.name || "Unknown",
          species: b.petId?.species || "DOG",
          breed: b.petId?.breed || "Unknown",
          ageYears: b.petId?.ageYears || 1,
          weightKg: b.petId?.weight || 0,
          gender: b.petId?.gender || "MALE",
          allergies: [],
        },
        owner: {
          _id: b.userId?._id || "unknown",
          fullName: b.userId?.fullName || "Unknown",
          phone: b.userId?.phone || "000",
          email: b.userId?.email || "",
        },
        logs: [],
      }));
    }
  } catch (error) {
    logIfNot404("Error fetching hospitalized patients:", error);
  }
  return MOCK_HOSPITALIZED;
}

/** POST /api/v1/boarding-bookings/:id/daily-logs */
export async function addHospitalizationLog(
  hospitalizationId: string,
  log: object
): Promise<void> {
  try {
    await api.post(`/boarding-bookings/${hospitalizationId}/daily-logs`, log);
  } catch (error) {
    logIfNot404("Error adding hospitalization log:", error);
    await delay(500);
  }
}

/** GET /api/v1/appointments/stats/today (Fallback to mock if endpoint missing) */
export async function fetchDoctorStats(): Promise<{
  waiting: number;
  inProgress: number;
  completed: number;
  hospitalized: number;
}> {
  try {
    // If there's an actual stats endpoint, we can use it, else we fetch queue and count
    const res = await api.get('/medical-appointments');
    const all = res.data?.data?.data || [];
    let waiting = 0;
    let inProgress = 0;
    let completed = 0;
    all.forEach((a: any) => {
      if (a.status === 'CHECKED_IN') waiting++;
      if (a.status === 'IN_PROGRESS') inProgress++;
      if (a.status === 'COMPLETED') completed++;
    });
    
    // Also fetch boarding for hospitalized
    const bRes = await api.get('/boarding-bookings');
    let hospitalized = bRes.data?.data?.data?.length || 0;

    // If it successfully fetches, return real stats
    if (waiting > 0 || inProgress > 0 || completed > 0 || hospitalized > 0) {
       return { waiting, inProgress, completed, hospitalized };
    }
  } catch (error) {
    logIfNot404("Error fetching stats:", error);
  }
  
  // Return mock stats as fallback so the UI looks populated
  await delay(400);
  return { waiting: 3, inProgress: 1, completed: 7, hospitalized: 3 };
}

/** GET /api/v1/doctors/my-schedule */
export async function fetchMySchedule(): Promise<Record<string, any[]>> {
  await delay(300);
  return MOCK_SCHEDULE_DATA;
}

/** GET /api/v1/leave-requests/me */
export async function fetchMyLeaves(): Promise<any[]> {
  await delay(300);
  return MOCK_LEAVES;
}

/** POST /api/v1/leave-requests */
export async function submitLeaveRequest(data: { startDate: string; endDate: string; reason: string }): Promise<void> {
  await delay(500);
  // Just simulate success
}
