"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useMutation } from "@tanstack/react-query";

import type {
  QueueAppointment,
  MedicalRecord,
  VitalSigns,
  PrescriptionItem,
} from "@/types/doctor";
import {
  fetchAppointmentById,
  fetchPetMedicalHistory,
  submitMedicalRecord,
  createPrescription,
  uploadLabResult,
  finalizeMedicalRecord,
  generateIdempotencyKey,
  updateMedicalRecord,
  updatePrescriptionStatus,
  updateAppointmentStatus,
  type CreateMedicalRecordPayload,
} from "@/services/doctorApi";

import MedicalHistoryTimeline from "@/components/features/doctor/MedicalHistoryTimeline";
import PrescriptionTab from "@/components/features/doctor/PrescriptionTab";
import LabOrdersForm from "@/components/features/doctor/LabOrdersForm";

import {
  FaStethoscope,
  FaPaw,
  FaPhoneAlt,
  FaWeight,
  FaHeartbeat,
  FaThermometerHalf,
  FaWind,
  FaCheckCircle,
  FaArrowLeft,
  FaClipboardList,
  FaPills,
  FaHistory,
  FaExclamationTriangle,
  FaArrowRight,
  FaFileAlt,
  FaSync,
  FaCloudShowersHeavy,
} from "react-icons/fa";
import { useAutoSave } from "@/hooks/useAutoSave";

// ─── Utility: Calculate Step ──────────────────────────────────────────────────
function calculateCurrentStep(draftData: WorkspaceFormData): "CLINICAL" | "PRESCRIPTION" | "SIGNATURE" {
  if (draftData.prescriptions && draftData.prescriptions.length > 0) return "SIGNATURE";
  if (draftData.diagnosis && draftData.diagnosis.trim().length > 0) return "PRESCRIPTION";
  return "CLINICAL";
}

// ─── Types for form ───────────────────────────────────────────────────────────
export interface WorkspaceFormData {
  symptoms: string;
  diagnosis: string;
  notes: string;
  followUpDate: string;
  vitalSigns: VitalSigns;
  prescriptions: PrescriptionItem[];
  labOrders: import("@/components/features/doctor/LabOrdersForm").LabOrder[];
}

const initialForm: WorkspaceFormData = {
  symptoms: "",
  diagnosis: "",
  notes: "",
  followUpDate: "",
  vitalSigns: {
    weightKg: null,
    heartRateBpm: null,
    temperatureCelsius: null,
    respiratoryRate: null,
  },
  prescriptions: [],
  labOrders: [],
};

// ─── Vital sign normal ranges ─────────────────────────────────────────────────
const VITAL_WARNINGS = {
  temperatureCelsius: { min: 37.5, max: 39.5, label: "Nhiệt độ" },
  heartRateBpm: { min: 60, max: 180, label: "Nhịp tim" },
  respiratoryRate: { min: 15, max: 40, label: "Nhịp thở" },
};

function isVitalAbnormal(field: keyof typeof VITAL_WARNINGS, value: number | null): boolean {
  if (value === null) return false;
  const range = VITAL_WARNINGS[field];
  return value < range.min || value > range.max;
}

// ─── Pet Info Header ──────────────────────────────────────────────────────────
function PetInfoHeader({ appt }: { appt: QueueAppointment }) {
  const speciesEmoji = appt.pet.species === "CAT" ? "🐱" : appt.pet.species === "DOG" ? "🐶" : "🐾";
  return (
    <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/70 dark:bg-secondary-dark/40 shadow border border-neutral-light dark:border-neutral-dark">
      <div className="text-4xl">{speciesEmoji}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-extrabold text-foreground">{appt.pet.name}</h2>
          <span className="text-xs px-2 py-0.5 rounded-full bg-primary-light dark:bg-primary-dark text-white font-medium">
            #{appt.queueNumber}
          </span>
        </div>
        <p className="text-xs text-foreground/60 truncate">
          {appt.pet.breed} · {appt.pet.ageYears} tuổi · {appt.pet.gender === "MALE" ? "♂" : "♀"}
        </p>
        <p className="text-xs text-foreground/50 mt-0.5 truncate">
          <FaPhoneAlt className="inline mr-1 opacity-60" />
          {appt.owner.fullName} – {appt.owner.phone}
        </p>
      </div>
      {appt.pet.allergies && appt.pet.allergies.length > 0 && (
        <div className="shrink-0 flex items-center gap-1 text-xs font-semibold text-danger bg-danger/10 rounded-xl px-3 py-1.5">
          <FaExclamationTriangle />
          <span>Dị ứng: {appt.pet.allergies.join(", ")}</span>
        </div>
      )}
    </div>
  );
}

// ─── Vital Signs Form ─────────────────────────────────────────────────────────
interface VitalFormProps {
  vitalSigns: VitalSigns;
  onChange: (vs: VitalSigns) => void;
}
function VitalSignsForm({ vitalSigns, onChange }: VitalFormProps) {
  const handleChange = (field: keyof VitalSigns, raw: string) => {
    const num = raw === "" ? null : Number(raw);
    onChange({ ...vitalSigns, [field]: num });
  };

  const fields: {
    key: keyof VitalSigns;
    label: string;
    unit: string;
    icon: React.ReactNode;
    step?: string;
  }[] = [
    {
      key: "weightKg",
      label: "Cân nặng",
      unit: "kg",
      icon: <FaWeight className="text-primary-dark dark:text-primary-light" />,
      step: "0.1",
    },
    {
      key: "temperatureCelsius",
      label: "Nhiệt độ",
      unit: "°C",
      icon: <FaThermometerHalf className="text-warning" />,
      step: "0.1",
    },
    {
      key: "heartRateBpm",
      label: "Nhịp tim",
      unit: "bpm",
      icon: <FaHeartbeat className="text-danger" />,
      step: "1",
    },
    {
      key: "respiratoryRate",
      label: "Nhịp thở",
      unit: "lần/phút",
      icon: <FaWind className="text-info" />,
      step: "1",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {fields.map(({ key, label, unit, icon, step }) => {
        const isAbnormal =
          key !== "weightKg" &&
          isVitalAbnormal(key as keyof typeof VITAL_WARNINGS, vitalSigns[key]);
        return (
          <div
            key={key}
            className={`flex flex-col gap-1 rounded-xl border-2 p-3 transition-colors ${
              isAbnormal
                ? "border-danger bg-danger/5"
                : "border-neutral-light dark:border-neutral-dark bg-white dark:bg-secondary-dark/30"
            }`}
          >
            <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground/60 uppercase tracking-wide">
              {label}
              {isAbnormal && (
                <FaExclamationTriangle className="text-danger ml-auto animate-pulse" title="Bất thường!" />
              )}
            </label>
            <div className="relative flex items-center mt-1">
              <span className="absolute left-3 text-foreground/40 text-sm">
                {icon}
              </span>
              <input
                type="number"
                step={step}
                min={0}
                value={vitalSigns[key] ?? ""}
                onChange={(e) => handleChange(key, e.target.value)}
                className={`w-full pl-9 pr-12 py-2.5 rounded-lg border bg-secondary-dark/50 text-sm font-bold outline-none transition-all ${
                  isAbnormal
                    ? "border-danger focus:border-danger focus:ring-1 focus:ring-danger text-danger"
                    : "border-neutral-dark focus:border-teal-500 focus:ring-1 focus:ring-teal-500 text-foreground"
                }`}
                placeholder="–"
              />
              <span className="absolute right-3 text-xs text-foreground/40 font-medium">
                {unit}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Main Page Component ──────────────────────────────────────────────────────
interface WorkspacePageProps {
  appointmentId: string;
}

export default function MedicalWorkspacePage({ appointmentId }: WorkspacePageProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"clinical" | "prescription" | "signature">("clinical");
  const [appointment, setAppointment] = useState<QueueAppointment | null>(null);
  const [history, setHistory] = useState<MedicalRecord[]>([]);
  const [loadingAppt, setLoadingAppt] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [form, setForm] = useState<WorkspaceFormData>(initialForm);

  const [workflowStep, setWorkflowStep] = useState<"CLINICAL" | "PRESCRIPTION" | "SIGNATURE">("CLINICAL");
  const [savedMedicalRecordId, setSavedMedicalRecordId] = useState<string | null>(null);
  const [savedPrescriptionId, setSavedPrescriptionId] = useState<string | null>(null);
  const [hasSignedPrescription, setHasSignedPrescription] = useState(false);

  const isCompleted = appointment?.status === "COMPLETED";

  // ── Auto-save Hook ──────────────────────────────────────────────────────────
  const { syncStatus, lastSavedAt } = useAutoSave(form, appointmentId, !isCompleted);

  // ── Load appointment + history + draft ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setLoadingAppt(true);

    Promise.all([
      fetchAppointmentById(appointmentId),
      // Mock API Draft fetch
      new Promise<WorkspaceFormData | null>((resolve) => {
        setTimeout(() => {
          const localDraft = localStorage.getItem(`draft_${appointmentId}`);
          if (localDraft) {
            try {
              resolve(JSON.parse(localDraft));
            } catch {
              resolve(null);
            }
          } else {
            resolve(null);
          }
        }, 500); // simulate network
      })
    ])
      .then(([appt, draftData]) => {
        if (cancelled) return;
        setAppointment(appt);

        if (draftData) {
          setForm(draftData);
        }
        
        if (appt.status === "COMPLETED") {
          setWorkflowStep("SIGNATURE");
          setActiveTab("signature");
        }

        // Load lịch sử bệnh án của thú cưng
        setLoadingHistory(true);
        return fetchPetMedicalHistory(appt.pet._id).then((recs) => ({ recs, appt }));
      })
      .then((result) => {
        if (cancelled || !result) return;
        const { recs, appt } = result;
        setHistory(recs);

        // Check if there is an existing record for THIS appointment in the DB
        const existingRecord = recs.find(r => r.appointmentId === appointmentId);
        if (existingRecord) {
          setSavedMedicalRecordId(existingRecord._id);
          setSavedPrescriptionId(existingRecord.prescriptionId ?? null);
          setHasSignedPrescription(existingRecord.prescriptionStatus === "SIGNED_READ_ONLY");
          
          setForm((prev) => ({
            ...prev,
            diagnosis: existingRecord.diagnosis || prev.diagnosis,
            symptoms: existingRecord.symptoms || prev.symptoms,
            notes: existingRecord.notes || prev.notes,
            followUpDate: existingRecord.followUpDate || prev.followUpDate,
            vitalSigns: {
              ...prev.vitalSigns,
              ...(existingRecord.vitalSigns || {})
            },
            prescriptions: existingRecord.prescriptions?.length ? existingRecord.prescriptions : prev.prescriptions,
          }));

          // DB Record takes precedence to jump to the right step
          const step = (existingRecord.status === "FINALIZED" || appt.status === "COMPLETED") ? "SIGNATURE" : calculateCurrentStep(existingRecord as any);
          setWorkflowStep(step);
          setActiveTab(step.toLowerCase() as any);
        } else if (appt.status === "COMPLETED") {
          setWorkflowStep("SIGNATURE");
          setActiveTab("signature");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err?.response?.data?.message ??
          "Không thể tải thông tin cuộc hẹn. Kiểm tra kết nối và thử lại.";
        toast.error(msg);
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingAppt(false);
          setLoadingHistory(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [appointmentId]);

  const handleFormChange = useCallback(
    <K extends keyof WorkspaceFormData>(field: K, value: WorkspaceFormData[K]) => {
      setForm((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  // ── useMutation: Lưu Lâm sàng ─────────────────────────────────────────────────
  const saveClinicalMutation = useMutation({
    mutationFn: async () => {
      if (!appointment) throw new Error("Không có thông tin cuộc hẹn.");

      const payload: CreateMedicalRecordPayload = {
        petId: appointment.pet._id,
        appointmentId,
        diagnosis: form.diagnosis.trim(),
        symptoms: form.symptoms.trim(),
        notes: form.notes.trim() || undefined,
        followUpDate: form.followUpDate || undefined,
        vitalSigns: {
          weightKg: form.vitalSigns.weightKg === null ? undefined : form.vitalSigns.weightKg,
          heartRateBpm: form.vitalSigns.heartRateBpm === null ? undefined : form.vitalSigns.heartRateBpm,
          temperatureCelsius: form.vitalSigns.temperatureCelsius === null ? undefined : form.vitalSigns.temperatureCelsius,
          respiratoryRate: form.vitalSigns.respiratoryRate === null ? undefined : form.vitalSigns.respiratoryRate,
        },
        labOrders: form.labOrders.map((lo) => ({
          testId: lo.testId,
          testName: lo.testName,
          note: lo.note || undefined,
          status: lo.status,
        })),
      };

      const idempotencyKey = generateIdempotencyKey();
      let medicalRecordId = savedMedicalRecordId;

      if (medicalRecordId) {
        await updateMedicalRecord(medicalRecordId, payload);
      } else {
        const recordData = await submitMedicalRecord(payload, idempotencyKey);
        medicalRecordId = recordData._id;
        setSavedMedicalRecordId(medicalRecordId);
      }

      const completedLabs = form.labOrders.filter(lo => lo.status === "DONE" && lo.resultData);
      for (const lab of completedLabs) {
        await uploadLabResult(medicalRecordId!, lab.testCode || lab.testId, lab.resultData!, lab.resultFile);
      }

      return medicalRecordId!;
    },
    onSuccess: (recId) => {
      toast.success("Đã lưu Lâm sàng & Cận lâm sàng! Vui lòng Kê đơn thuốc.");
      if (!savedMedicalRecordId) setSavedMedicalRecordId(recId);
      setWorkflowStep("PRESCRIPTION");
      setActiveTab("prescription");
    },
    onError: (err: any) => {
      let msg = "Lưu hồ sơ thất bại. Vui lòng thử lại.";
      if (err?.response?.data?.message) {
         msg = Array.isArray(err.response.data.message) ? err.response.data.message.join(", ") : err.response.data.message;
      } else if (err?.response?.data?.error) {
         msg = err.response.data.error;
      } else if (err?.message) {
         msg = err.message;
      }
      toast.error(msg);
    },
  });

  // ── useMutation: Lưu Đơn thuốc & Hoàn thành ──────────────────────────────────
  // ── useMutation: Lưu Đơn thuốc ────────────────────────────────────────────────
  const savePrescriptionMutation = useMutation({
    mutationFn: async () => {
      if (!savedMedicalRecordId || !appointment) throw new Error("Vui lòng Lưu Lâm Sàng trước khi lưu Đơn thuốc.");

      if (savedPrescriptionId) return savedPrescriptionId;
      if (form.prescriptions.length === 0) return null;
      const res = await createPrescription({
        petId: appointment.pet._id,
        medicalRecordId: savedMedicalRecordId,
        appointmentId,
        medications: form.prescriptions.map((p) => ({
          medicationId: p.medicineId,
          dosageAmount: parseFloat(p.dosage) || 1,
          dosageUnit: "viên",
          frequency: "BID",
          durationDays: p.durationDays,
          instructions: p.note,
        })),
      });
      return res._id;
    },
    onSuccess: (prescriptionId) => {
      if (prescriptionId) setSavedPrescriptionId(prescriptionId);
      toast.success(prescriptionId ? "Đã lưu đơn thuốc. Hãy xác nhận đơn trước khi chốt bệnh án." : "Có thể chốt bệnh án không kèm đơn thuốc.");
      setWorkflowStep("SIGNATURE");
      setActiveTab("signature");
    },
    onError: (err: any) => {
      let msg = "Lưu đơn thuốc thất bại.";
      if (err?.response?.data?.message) {
         msg = Array.isArray(err.response.data.message) ? err.response.data.message.join(", ") : err.response.data.message;
      } else if (err?.response?.data?.error) {
         msg = err.response.data.error;
      } else if (err?.message) {
         msg = err.message;
      }
      toast.error(msg);
    },
  });

  const confirmPrescription = useMutation({
    mutationFn: async () => {
      if (!savedPrescriptionId) throw new Error("Chưa lưu đơn thuốc.");
      await updatePrescriptionStatus(savedPrescriptionId, { status: "SIGNED_READ_ONLY" });
    },
    onSuccess: () => {
      setHasSignedPrescription(true);
      toast.success("Đã xác nhận đơn thuốc và cập nhật tồn kho.");
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Không thể xác nhận đơn thuốc."),
  });

  const finalizeMutation = useMutation({
    mutationFn: async () => {
      if (!savedMedicalRecordId) throw new Error("Chưa lưu bệnh án.");
      await finalizeMedicalRecord(savedMedicalRecordId, {
        status: "FINALIZED",
        primaryDiagnosis: [form.diagnosis.trim()],
      });
      await updateAppointmentStatus(appointmentId, "COMPLETED");
    },
    onSuccess: () => {
      toast.success("Hoàn thành khám! Bệnh án đã được chốt và chuyển sang Thu ngân.");
      router.push("/doctor/dashboard");
    },
    onError: (err: any) => {
      let msg = "Hoàn thành ca khám thất bại.";
      if (err?.response?.data?.message) {
         msg = Array.isArray(err.response.data.message) ? err.response.data.message.join(", ") : err.response.data.message;
      } else if (err?.response?.data?.error) {
         msg = err.response.data.error;
      } else if (err?.message) {
         msg = err.message;
      }
      toast.error(msg);
    },
  });

  const handleNextStep = () => {
    if (!form.symptoms.trim() || !form.diagnosis.trim()) {
      toast.error("Vui lòng nhập triệu chứng và chẩn đoán trước khi lưu.");
      return;
    }
    saveClinicalMutation.mutate();
  };

  const handleNextToSignature = () => {
    savePrescriptionMutation.mutate();
  };

  const handleFinalize = () => {
    if (!savedMedicalRecordId) {
      toast.error("Vui lòng quay lại tab 'Khám Lâm sàng' và ấn 'Lưu Lâm sàng' trước khi chốt sổ.");
      return;
    }
    if (savedPrescriptionId && !hasSignedPrescription) {
      toast.error("Vui lòng xác nhận đơn thuốc trước khi chốt bệnh án.");
      return;
    }
    finalizeMutation.mutate();
  };



  // ── Loading state ─────────────────────────────────────────────────────────────
  if (loadingAppt) {
    return (
      <div className="flex items-center justify-center h-[80vh]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-dark border-t-transparent" />
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="flex flex-col items-center justify-center h-[80vh] gap-3 text-foreground/50">
        <FaExclamationTriangle className="text-4xl text-warning" />
        <p>Không tìm thấy thông tin cuộc hẹn.</p>
        <button
          onClick={() => router.push("/doctor/dashboard")}
          className="text-sm text-primary-dark hover:underline"
        >
          ← Quay lại Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100dvh-80px)] flex-col bg-background-light dark:bg-background-dark p-4 md:p-6 animate-fade-in lg:h-[calc(100dvh-80px)] lg:overflow-hidden">
      {/* ── Page Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 shrink-0">
        <button
          onClick={() => router.push("/doctor/dashboard")}
          className="flex items-center gap-2 text-sm text-foreground/60 hover:text-foreground transition-colors"
        >
          <FaArrowLeft />
          Dashboard
        </button>
        <div className="flex items-center gap-2">
          <FaStethoscope className="text-primary-dark dark:text-primary-light" />
          <h1 className="text-xl font-extrabold tracking-tight text-foreground">
            Không gian Khám bệnh
          </h1>
        </div>
        {isCompleted ? (
          <span className="text-xs bg-success/10 text-success font-semibold px-3 py-1 rounded-full border border-success/20">
            ĐÃ HOÀN THÀNH
          </span>
        ) : (
          <span className="text-xs bg-warning/10 text-warning font-semibold px-3 py-1 rounded-full border border-warning/20">
            ĐANG KHÁM
          </span>
        )}
      </div>

      {/* ── Pet Header ──────────────────────────────────────────────────────── */}
      <div className="mb-4 shrink-0">
        <PetInfoHeader appt={appointment} />
      </div>

      {/* ── Split Panel ─────────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col gap-5 lg:min-h-0 lg:flex-row">
        {/* ── LEFT PANEL – Medical History (35%) ────────────────────────────── */}
        <aside className="order-last flex w-full shrink-0 flex-col gap-3 lg:order-none lg:h-full lg:w-[35%] bg-white/50 dark:bg-secondary-dark/20 p-4 rounded-2xl border border-neutral-light dark:border-neutral-dark">
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-neutral-light dark:border-neutral-dark shrink-0">
            <FaHistory className="text-primary-dark dark:text-primary-light" />
            <h2 className="font-bold text-sm text-foreground uppercase tracking-wider">
              Lịch sử bệnh án
            </h2>
            <span className="ml-auto text-xs font-medium text-foreground/50 bg-neutral-light dark:bg-neutral-dark px-2 py-0.5 rounded-full">
              {history.length} bản ghi
            </span>
          </div>

          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            <MedicalHistoryTimeline
              records={history}
              isLoading={loadingHistory}
            />
          </div>
        </aside>

        {/* ── RIGHT PANEL – Input Form (65%) ────────────────────────────────── */}
        <main className="relative flex min-w-0 flex-1 flex-col gap-4 lg:h-full">
          {/* Stepper & Tab switcher */}
          <div className="flex flex-col gap-3 shrink-0">
            {/* Minimal Stepper */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold px-1">
              <div className={`flex items-center gap-1.5 ${workflowStep === "CLINICAL" ? "text-primary-dark dark:text-primary-light" : "text-success"}`}>
                <div className={`flex items-center justify-center w-5 h-5 rounded-full ${workflowStep === "CLINICAL" ? "bg-primary-dark/20" : "bg-success/20"}`}>
                  {workflowStep === "CLINICAL" ? "1" : <FaCheckCircle />}
                </div>
                Khám Lâm sàng
              </div>
              <div className="hidden h-px w-8 bg-neutral-light dark:bg-neutral-dark sm:block" />
              <div className={`flex items-center gap-1.5 ${workflowStep === "PRESCRIPTION" || workflowStep === "SIGNATURE" ? "text-primary-dark dark:text-primary-light" : "text-foreground/40"}`}>
                <div className={`flex items-center justify-center w-5 h-5 rounded-full ${workflowStep === "PRESCRIPTION" ? "bg-primary-dark/20" : workflowStep === "SIGNATURE" ? "bg-success/20 text-success" : "bg-neutral-light dark:bg-neutral-dark"}`}>
                  {workflowStep === "SIGNATURE" ? <FaCheckCircle /> : "2"}
                </div>
                Kê đơn thuốc
              </div>
              <div className="hidden h-px w-8 bg-neutral-light dark:bg-neutral-dark sm:block" />
              <div className={`flex items-center gap-1.5 ${workflowStep === "SIGNATURE" ? "text-primary-dark dark:text-primary-light" : "text-foreground/40"}`}>
                <div className={`flex items-center justify-center w-5 h-5 rounded-full ${workflowStep === "SIGNATURE" ? "bg-primary-dark/20" : "bg-neutral-light dark:bg-neutral-dark"}`}>
                  3
                </div>
                Xác nhận hồ sơ
              </div>
            </div>

            <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-neutral-light p-1 shadow-inner dark:bg-secondary-dark">
              <button
                onClick={() => setActiveTab("clinical")}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm sm:px-5 font-bold transition-all duration-200 ${
                  activeTab === "clinical"
                    ? "bg-white dark:bg-secondary-dark/80 shadow text-primary-dark dark:text-primary-light scale-[1.02]"
                    : "text-foreground/50 hover:text-foreground"
                }`}
              >
                <FaClipboardList />
                Khám Lâm sàng
                {savedMedicalRecordId && <FaCheckCircle className="text-success ml-1 text-xs" />}
              </button>
              <button
                onClick={() => setActiveTab("prescription")}
                disabled={workflowStep === "CLINICAL"}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm sm:px-5 font-bold transition-all duration-200 ${
                  activeTab === "prescription"
                    ? "bg-white dark:bg-secondary-dark/80 shadow text-primary-dark dark:text-primary-light scale-[1.02]"
                    : workflowStep === "CLINICAL"
                    ? "text-foreground/30 cursor-not-allowed opacity-50"
                    : "text-foreground/50 hover:text-foreground"
                }`}
              >
                <FaPills />
                Kê đơn thuốc
                {workflowStep === "CLINICAL" && <FaExclamationTriangle className="ml-1 text-[10px]" />}
                {workflowStep === "SIGNATURE" && <FaCheckCircle className="text-success ml-1 text-xs" />}
                {form.prescriptions.length > 0 && (
                  <span className="ml-1 bg-primary-dark text-white text-[10px] px-1.5 py-0.5 rounded-full">
                    {form.prescriptions.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab("signature")}
                disabled={workflowStep !== "SIGNATURE"}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm sm:px-5 font-bold transition-all duration-200 ${
                  activeTab === "signature"
                    ? "bg-white dark:bg-secondary-dark/80 shadow text-primary-dark dark:text-primary-light scale-[1.02]"
                    : workflowStep !== "SIGNATURE"
                    ? "text-foreground/30 cursor-not-allowed opacity-50"
                    : "text-foreground/50 hover:text-foreground"
                }`}
              >
                <FaCheckCircle />
                Xác nhận
              </button>
            </div>
          </div>

          {/* Form Content Area (Scrollable) */}
          <div className="flex-1 custom-scrollbar lg:overflow-y-auto lg:pr-2 lg:pb-24">
            {/* ─ Tab: Clinical ────────────────────────────────────────────────── */}
            {activeTab === "clinical" && (
              <div className="space-y-4 animate-fade-in">
                {/* Vital Signs */}
                <section className="rounded-2xl bg-white/80 dark:bg-secondary-dark/40 border border-neutral-light dark:border-neutral-dark p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-foreground/70 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FaHeartbeat className="text-danger" />
                    Chỉ số sinh tồn
                  </h3>
                  <VitalSignsForm
                    vitalSigns={form.vitalSigns}
                    onChange={(vs) => handleFormChange("vitalSigns", vs)}
                  />
                </section>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Symptoms */}
                  <section className="rounded-2xl bg-white/80 dark:bg-secondary-dark/40 border border-neutral-light dark:border-neutral-dark p-5 shadow-sm">
                    <label className="block text-sm font-bold text-foreground/70 uppercase tracking-wider mb-3">
                      🩺 Triệu chứng lâm sàng
                    </label>
                    <textarea
                      rows={4}
                      value={form.symptoms}
                      onChange={(e) => handleFormChange("symptoms", e.target.value)}
                      placeholder="Mô tả triệu chứng quan sát được..."
                      className="w-full resize-none rounded-xl border border-neutral-light dark:border-neutral-dark bg-transparent p-3 text-sm outline-none focus:ring-2 focus:ring-primary-dark/50 transition-all placeholder:text-foreground/30"
                    />
                  </section>

                  {/* Diagnosis */}
                  <section className="rounded-2xl bg-white/80 dark:bg-secondary-dark/40 border border-neutral-light dark:border-neutral-dark p-5 shadow-sm">
                    <label className="block text-sm font-bold text-foreground/70 uppercase tracking-wider mb-3">
                      📋 Chẩn đoán
                    </label>
                    <textarea
                      rows={4}
                      value={form.diagnosis}
                      onChange={(e) => handleFormChange("diagnosis", e.target.value)}
                      placeholder="Chẩn đoán sơ bộ / xác định..."
                      className="w-full resize-none rounded-xl border border-neutral-light dark:border-neutral-dark bg-transparent p-3 text-sm outline-none focus:ring-2 focus:ring-primary-dark/50 transition-all placeholder:text-foreground/30"
                    />
                  </section>
                </div>

                {/* Lab Orders */}
                <LabOrdersForm
                  selectedOrders={form.labOrders}
                  onChange={(orders) => handleFormChange("labOrders", orders)}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Doctor Notes */}
                  <section className="rounded-2xl bg-white/80 dark:bg-secondary-dark/40 border border-neutral-light dark:border-neutral-dark p-5 shadow-sm">
                    <label className="block text-sm font-bold text-foreground/70 uppercase tracking-wider mb-3">
                      📝 Lời dặn / Ghi chú
                    </label>
                    <textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => handleFormChange("notes", e.target.value)}
                      placeholder="Lời dặn cho chủ nuôi..."
                      className="w-full resize-none rounded-xl border border-neutral-light dark:border-neutral-dark bg-transparent p-3 text-sm outline-none focus:ring-2 focus:ring-primary-dark/50 transition-all placeholder:text-foreground/30"
                    />
                  </section>

                  {/* Follow-up date */}
                  <section className="rounded-2xl bg-white/80 dark:bg-secondary-dark/40 border border-neutral-light dark:border-neutral-dark p-5 shadow-sm">
                    <label className="block text-sm font-bold text-foreground/70 uppercase tracking-wider mb-3">
                      📅 Ngày hẹn tái khám (Tùy chọn)
                    </label>
                    <input
                      type="date"
                      value={form.followUpDate}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => handleFormChange("followUpDate", e.target.value)}
                      className="w-full rounded-xl border border-neutral-light dark:border-neutral-dark bg-transparent px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary-dark/50 transition-all"
                    />
                  </section>
                </div>
              </div>
            )}

            {/* ─ Tab: Prescription ────────────────────────────────────────────── */}
            {activeTab === "prescription" && (
              <div className="rounded-2xl bg-white/80 dark:bg-secondary-dark/40 border border-neutral-light dark:border-neutral-dark p-5 shadow-sm animate-fade-in min-h-[400px]">
                <h3 className="text-sm font-bold text-foreground/70 uppercase tracking-wider mb-4 flex items-center gap-2">
                  <FaPills className="text-primary-dark dark:text-primary-light" />
                  Danh mục thuốc kê đơn
                  <span className="text-xs font-normal text-foreground/40 ml-1">
                    (CDSS enabled)
                  </span>
                </h3>
                {savedPrescriptionId && (
                  <p className="mb-3 text-sm">Đơn thuốc đã lưu. Mở bước Xác nhận để tiếp tục.</p>
                )}
                <fieldset disabled={!!savedPrescriptionId}>
                  <PrescriptionTab
                    key={appointmentId}
                    appointmentId={appointmentId}
                    petAllergies={appointment.pet.allergies ?? []}
                    items={form.prescriptions}
                    onChange={(items) => handleFormChange("prescriptions", items)}
                  />
                </fieldset>
              </div>
            )}

            {/* ─ Tab: Signature ────────────────────────────────────────────── */}
            {activeTab === "signature" && (
              <div className="rounded-2xl bg-white/80 dark:bg-secondary-dark/40 border border-neutral-light dark:border-neutral-dark p-5 shadow-sm animate-fade-in flex flex-col gap-6">
                <div>
                  <h3 className="text-sm font-bold text-foreground/70 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <FaPills className="text-primary-dark dark:text-primary-light" />
                    Xác nhận đơn thuốc
                  </h3>
                  <p className="text-sm text-foreground/60 mb-4">
                    {savedPrescriptionId
                      ? "Xác nhận đơn thuốc sẽ ghi nhận bác sĩ và cập nhật tồn kho."
                      : "Ca khám này chưa có đơn thuốc đã lưu."}
                  </p>
                  <button
                    type="button"
                    onClick={() => confirmPrescription.mutate()}
                    disabled={!savedPrescriptionId || hasSignedPrescription || confirmPrescription.isPending}
                    className={`px-6 py-3 rounded-xl font-bold text-sm shadow-sm transition-all ${
                      hasSignedPrescription
                        ? "bg-success/20 text-success border border-success cursor-default"
                        : "bg-primary-dark text-white hover:brightness-110"
                    }`}
                  >
                    {hasSignedPrescription ? "✅ Đã xác nhận đơn thuốc" : "Xác nhận đơn thuốc"}
                  </button>
                </div>
                
                <hr className="border-neutral-light dark:border-neutral-dark" />

                <div className={`mt-8 bg-neutral-dark/5 dark:bg-neutral-light/5 border border-neutral-light dark:border-neutral-dark rounded-xl p-8 flex flex-col items-center text-center ${savedPrescriptionId && !hasSignedPrescription ? "opacity-50 pointer-events-none" : ""}`}>
                  <div className="bg-teal-500/20 p-4 rounded-full mb-4">
                    <FaFileAlt className="text-3xl text-teal-600 dark:text-teal-400" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2 uppercase tracking-wider">
                    Chốt bệnh án
                  </h3>
                  <p className="text-sm text-foreground/60 mb-6 max-w-md">
                    Hoàn tất các bước khám, kê đơn và lưu trữ bệnh án vào hệ thống.
                  </p>
                  
                  <button
                    type="button"
                    onClick={handleFinalize}
                    disabled={finalizeMutation.isPending || (savedPrescriptionId !== null && !hasSignedPrescription) || appointment?.status === "COMPLETED"}
                    className={`w-full max-w-lg flex justify-center items-center gap-3 font-bold py-4 px-6 rounded-xl shadow-lg transition-all text-lg ${
                      appointment?.status === "COMPLETED" 
                        ? "bg-neutral-light dark:bg-neutral-dark text-foreground/50 cursor-not-allowed" 
                        : "bg-teal-600 hover:bg-teal-700 text-white active:scale-[0.98]"
                    }`}
                  >
                    {finalizeMutation.isPending ? (
                      <div className="h-6 w-6 animate-spin rounded-full border-4 border-white border-t-transparent" />
                    ) : (
                      <FaCheckCircle className="text-2xl" />
                    )}
                    {appointment?.status === "COMPLETED" ? "Bệnh án đã hoàn thành" : "Chốt bệnh án và hoàn thành ca khám"}
                  </button>
                  <p className="text-xs text-danger font-semibold mt-4 bg-danger/10 px-3 py-1.5 rounded-md">
                    ⚠️ Thao tác này sẽ chốt bệnh án (FINALIZED) và không thể hoàn tác.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* ── Summary Footer + Submit (Absolute positioned at bottom) ── */}
          <div className="sticky bottom-0 z-10 bg-gradient-to-t from-background-light via-background-light to-transparent pt-2 dark:from-background-dark dark:via-background-dark lg:absolute lg:left-0 lg:right-0 lg:pr-2 lg:pt-4">
            <div className="flex flex-col gap-3 rounded-2xl bg-white dark:bg-secondary-dark border border-neutral-light dark:border-neutral-dark px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4 shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.1)]">
              <div className="text-xs text-foreground/60 space-y-1">
                <p>
                  <strong className="text-foreground/80">Trạng thái:</strong>{" "}
                  {workflowStep === "CLINICAL" ? (
                    <span className="text-warning dark:text-warning font-semibold">1. Nhập Khám Lâm sàng</span>
                  ) : workflowStep === "PRESCRIPTION" ? (
                    <span className="text-primary-dark dark:text-primary-light font-semibold">2. Kê đơn thuốc</span>
                  ) : (
                    <span className="text-success dark:text-success font-semibold">3. Xác nhận hồ sơ</span>
                  )}
                </p>
                <p>
                  <strong className="text-foreground/80">Chẩn đoán:</strong>{" "}
                  {form.diagnosis ? form.diagnosis.slice(0, 50) + (form.diagnosis.length > 50 ? "…" : "") : <em className="text-danger/70">Chưa nhập</em>}
                </p>
                {!isCompleted && (
                  <div className="flex items-center gap-1.5 mt-2 font-medium">
                    {syncStatus === "saving" && (
                      <span className="flex items-center gap-1 text-warning">
                        <FaSync className="animate-spin" /> Đang lưu nháp...
                      </span>
                    )}
                    {syncStatus === "saved" && lastSavedAt && (
                      <span className="flex items-center gap-1 text-success">
                        <FaCheckCircle /> Đã lưu nháp lúc {lastSavedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    )}
                    {syncStatus === "error" && (
                      <span className="flex items-center gap-1 text-danger">
                        <FaCloudShowersHeavy /> Mất kết nối mạng. Đã lưu cục bộ.
                      </span>
                    )}
                  </div>
                )}
              </div>

              {workflowStep === "CLINICAL" && (
                <button
                  onClick={handleNextStep}
                  disabled={saveClinicalMutation.isPending || !form.diagnosis.trim() || !form.symptoms.trim()}
                  className={`flex items-center gap-3 px-8 py-3.5 rounded-xl text-white font-bold text-sm transition-all duration-200 shadow-md ${
                    saveClinicalMutation.isPending || !form.diagnosis.trim() || !form.symptoms.trim()
                      ? "bg-neutral-light dark:bg-neutral-dark text-foreground/30 cursor-not-allowed"
                      : "bg-primary-dark hover:bg-secondary-dark dark:bg-primary-dark dark:hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0"
                  }`}
                >
                  {saveClinicalMutation.isPending ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      Đang lưu...
                    </>
                  ) : (
                    <>
                      Lưu Lâm sàng & Tiếp tục <FaArrowRight />
                    </>
                  )}
                </button>
              )}
              {workflowStep === "PRESCRIPTION" && (
                <button
                  onClick={handleNextToSignature}
                  disabled={savePrescriptionMutation.isPending}
                  className={`flex items-center gap-3 px-8 py-3.5 rounded-xl text-white font-bold text-sm transition-all duration-200 shadow-md ${
                    savePrescriptionMutation.isPending
                      ? "bg-neutral-light dark:bg-neutral-dark text-foreground/30 cursor-not-allowed"
                      : "bg-primary-dark hover:bg-secondary-dark dark:bg-primary-dark dark:hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0"
                  }`}
                >
                  {savePrescriptionMutation.isPending ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      Đang lưu...
                    </>
                  ) : (
                    <>
                      Lưu Đơn Thuốc & Tiếp tục <FaArrowRight />
                    </>
                  )}
                </button>
              )}
              {workflowStep === "SIGNATURE" && (
                <div className="text-sm font-bold text-foreground/60 italic">
                  Chuyển sang Tab "Xác nhận" để chốt hồ sơ
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
