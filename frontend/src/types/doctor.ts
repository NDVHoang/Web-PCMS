// ============================================================
// DOCTOR MODULE - Type Definitions
// ============================================================

export type AppointmentStatus =
  | "SCHEDULED"
  | "CHECKED_IN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW"
  | "PENDING"
  | "CONFIRMED";

export type HospitalizationStatus = "STABLE" | "CRITICAL" | "RECOVERING";

export interface Pet {
  _id: string;
  name: string;
  species: "DOG" | "CAT" | "OTHER";
  breed: string;
  ageYears: number;
  weightKg: number;
  gender: "MALE" | "FEMALE";
  avatarUrl?: string;
  allergies?: string[]; // list of medicine names this pet is allergic to
}

export interface Owner {
  _id: string;
  fullName: string;
  phone: string;
  email: string;
  avatarUrl?: string;
}

export interface QueueAppointment {
  _id: string;
  queueNumber: number;
  status: AppointmentStatus;
  scheduledAt: string; // ISO date
  reason: string;
  pet: Pet;
  owner: Owner;
  assignedDoctorId: string;
  appointmentType?: string;
}

// ---- Medical Record ----
export interface VitalSigns {
  weightKg: number | null;
  heartRateBpm: number | null;
  temperatureCelsius: number | null;
  respiratoryRate: number | null;
}

export interface PrescriptionItem {
  id: string; // local uuid
  medicineId: string;
  medicineName: string;
  dosage: string;      // e.g. "2 viên/ngày"
  durationDays: number;
  note: string;
  stock: number;       // current inventory
}

export interface MedicalRecord {
  prescriptionStatus?: string;
  prescriptionId?: string;
  _id: string;
  appointmentId: string;
  petId: string;
  pet?: {
    name: string;
    avatarUrl?: string;
    species: string;
    allergies?: string[];
  };
  owner?: {
    fullName: string;
    phone: string;
  };
  doctorId: string;
  doctorName?: string;
  date: string; // ISO date
  symptoms: string;
  diagnosis: string;
  vitalSigns?: VitalSigns;
  prescriptions: PrescriptionItem[];
  notes: string;
  followUpDate?: string;
  createdAt: string;
  status?: string;
  addenda?: { addedBy: string; content: string; addedAt: string }[];
  labOrders?: Record<string, any>[];
  labResults?: Record<string, any>;
  prescriptionIds?: string[] | any[];
}

export interface Medicine {
  _id: string;
  name: string;
  unit: string;       // e.g. "viên", "ml"
  stock: number;
  pricePerUnit: number;
  allergyTags?: string[]; // species/breed tags that may react
}

// ---- Hospitalization ----
export interface HospitalizationLog {
  _id: string;
  date: string;
  temperatureCelsius: number;
  medicinesGiven: string;
  condition: string;
  notes: string;
}

export interface HospitalizedPet {
  _id: string;
  pet: Pet;
  owner: Owner;
  status: HospitalizationStatus;
  admittedAt: string;
  expectedDischargeAt?: string;
  diagnosis: string;
  assignedDoctorName: string;
  logs: HospitalizationLog[];
}
