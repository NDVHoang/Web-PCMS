"use client";

import React, { useEffect, useState } from "react";
import type { HospitalizedPet, HospitalizationStatus } from "@/types/doctor";
import {
  fetchHospitalizedPatients,
  addHospitalizationLog,
} from "@/services/doctor.service";
import { toast } from "sonner";
import {
  FaHospital,
  FaThermometerHalf,
  FaPills,
  FaPlus,
  FaTimes,
  FaClock,
  FaHeartbeat,
  FaClipboardList,
} from "react-icons/fa";

// ─── Status config ───────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<
  HospitalizationStatus,
  { label: string; borderClass: string; badgeClass: string; emoji: string }
> = {
  CRITICAL: {
    label: "Nguy kịch / Cấp cứu",
    borderClass: "border-l-4 border-danger shadow-danger/20",
    badgeClass: "bg-danger/15 text-danger border border-danger/30",
    emoji: "🔴",
  },
  RECOVERING: {
    label: "Đang hồi phục",
    borderClass: "border-l-4 border-warning shadow-warning/10",
    badgeClass: "bg-warning/15 text-warning border border-warning/30",
    emoji: "🟡",
  },
  STABLE: {
    label: "Ổn định",
    borderClass: "border-l-4 border-green-500 shadow-green-500/10",
    badgeClass: "bg-green-100 text-green-700 border border-green-200 dark:bg-green-900/20 dark:text-green-400",
    emoji: "🟢",
  },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function daysSince(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

// ─── Log Form Modal ──────────────────────────────────────────────────────────
interface LogFormData {
  temperatureCelsius: string;
  medicinesGiven: string;
  condition: string;
  notes: string;
}

const emptyLog: LogFormData = {
  temperatureCelsius: "",
  medicinesGiven: "",
  condition: "",
  notes: "",
};

function UpdateLogModal({
  patient,
  onClose,
  onSaved,
}: {
  patient: HospitalizedPet;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<LogFormData>(emptyLog);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!form.temperatureCelsius) {
      toast.error("Vui lòng nhập nhiệt độ.");
      return;
    }
    setSaving(true);
    try {
      await addHospitalizationLog(patient._id, {
        date: new Date().toISOString(),
        temperatureCelsius: parseFloat(form.temperatureCelsius),
        medicinesGiven: form.medicinesGiven,
        condition: form.condition,
        notes: form.notes,
      });
      toast.success(`Đã lưu log cho ${patient.pet.name}!`);
      onSaved();
      onClose();
    } catch {
      toast.error("Lưu thất bại. Thử lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-secondary-dark shadow-2xl animate-fade-in">
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-neutral-light dark:border-neutral-dark">
            <div>
              <h2 className="font-extrabold text-foreground flex items-center gap-2">
                <FaClipboardList className="text-primary-dark dark:text-primary-light" />
                Cập nhật hôm nay
              </h2>
              <p className="text-xs text-foreground/50 mt-0.5">
                Bệnh nhân: <strong>{patient.pet.name}</strong>
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-neutral-light dark:hover:bg-neutral-dark rounded-xl transition-colors"
            >
              <FaTimes className="text-foreground/60" />
            </button>
          </div>

          {/* Form */}
          <div className="p-5 space-y-4">
            {/* Temperature */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold uppercase tracking-wide text-foreground/50 flex items-center gap-1.5">
                <FaThermometerHalf className="text-warning" /> Nhiệt độ (°C)
                <span className="text-danger ml-1">*</span>
              </label>
              <input
                type="number"
                step="0.1"
                min="35"
                max="43"
                value={form.temperatureCelsius}
                onChange={(e) => setForm((f) => ({ ...f, temperatureCelsius: e.target.value }))}
                placeholder="38.5"
                className="rounded-xl border-2 border-neutral-light dark:border-neutral-dark bg-transparent px-4 py-2.5 text-sm outline-none focus:border-primary-dark transition"
              />
            </div>

            {/* Medicines Given */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold uppercase tracking-wide text-foreground/50 flex items-center gap-1.5">
                <FaPills className="text-primary-dark dark:text-primary-light" /> Thuốc đã dùng
              </label>
              <input
                type="text"
                value={form.medicinesGiven}
                onChange={(e) => setForm((f) => ({ ...f, medicinesGiven: e.target.value }))}
                placeholder="VD: Furosemide 40mg x1, Infusion 500ml"
                className="rounded-xl border-2 border-neutral-light dark:border-neutral-dark bg-transparent px-4 py-2.5 text-sm outline-none focus:border-primary-dark transition"
              />
            </div>

            {/* Condition */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold uppercase tracking-wide text-foreground/50">
                Diễn biến bệnh
              </label>
              <input
                type="text"
                value={form.condition}
                onChange={(e) => setForm((f) => ({ ...f, condition: e.target.value }))}
                placeholder="VD: Ổn định hơn, ăn được 1/2 khẩu phần"
                className="rounded-xl border-2 border-neutral-light dark:border-neutral-dark bg-transparent px-4 py-2.5 text-sm outline-none focus:border-primary-dark transition"
              />
            </div>

            {/* Notes */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold uppercase tracking-wide text-foreground/50">
                Ghi chú thêm
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Dự kiến tháo nẹp, siêu âm sáng mai..."
                className="resize-none rounded-xl border-2 border-neutral-light dark:border-neutral-dark bg-transparent px-4 py-2.5 text-sm outline-none focus:border-primary-dark transition"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-5 border-t border-neutral-light dark:border-neutral-dark">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-neutral-light dark:border-neutral-dark text-sm font-semibold hover:bg-neutral-light dark:hover:bg-neutral-dark transition-colors"
            >
              Hủy
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary-dark text-white font-bold text-sm hover:bg-secondary-dark transition-colors disabled:opacity-70"
            >
              {saving ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <FaPlus />
              )}
              Lưu nhật ký
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Patient Card ────────────────────────────────────────────────────────────
function PatientCard({
  patient,
  onUpdate,
}: {
  patient: HospitalizedPet;
  onUpdate: (p: HospitalizedPet) => void;
}) {
  const [showModal, setShowModal] = useState(false);
  const cfg = STATUS_CONFIG[patient.status];
  const speciesEmoji =
    patient.pet.species === "CAT" ? "🐱" : patient.pet.species === "DOG" ? "🐶" : "🐾";
  const lastLog = patient.logs[patient.logs.length - 1];

  return (
    <>
      <div
        className={`rounded-2xl bg-white dark:bg-secondary-dark/40 shadow-md hover:shadow-xl transition-all duration-200 overflow-hidden ${cfg.borderClass} hover:scale-[1.01]`}
      >
        {/* Card header */}
        <div className="p-5">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{speciesEmoji}</span>
              <div>
                <h3 className="font-extrabold text-foreground text-lg leading-tight">
                  {patient.pet.name}
                </h3>
                <p className="text-xs text-foreground/50">
                  {patient.pet.breed} · {patient.pet.ageYears}t · {patient.pet.weightKg}kg
                </p>
              </div>
            </div>
            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${cfg.badgeClass}`}>
              {cfg.emoji} {cfg.label}
            </span>
          </div>

          {/* Diagnosis */}
          <p className="text-sm text-foreground/70 leading-snug mb-3 line-clamp-2">
            🩺 {patient.diagnosis}
          </p>

          {/* Meta info */}
          <div className="grid grid-cols-2 gap-2 text-xs text-foreground/50">
            <div className="flex items-center gap-1">
              <FaClock className="opacity-60" />
              <span>Nhập viện: {formatDate(patient.admittedAt)}</span>
            </div>
            <div className="flex items-center gap-1">
              <FaClock className="opacity-60" />
              <span>Ngày thứ {daysSince(patient.admittedAt)}</span>
            </div>
          </div>

          {/* Owner */}
          <p className="text-xs text-foreground/50 mt-1.5">
            👤 {patient.owner.fullName} · {patient.owner.phone}
          </p>

          {/* Last log */}
          {lastLog && (
            <div className="mt-3 p-3 rounded-xl bg-neutral-light/50 dark:bg-neutral-dark/20 text-xs space-y-0.5">
              <p className="text-foreground/40 font-semibold uppercase tracking-wide text-[10px]">
                Log gần nhất – {formatDate(lastLog.date)}
              </p>
              <div className="flex items-center gap-3 text-foreground/70">
                <span>
                  <FaThermometerHalf className="inline mr-0.5 text-warning" />
                  {lastLog.temperatureCelsius}°C
                </span>
                <span className="truncate">{lastLog.condition}</span>
              </div>
            </div>
          )}
        </div>

        {/* Card footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-neutral-light dark:border-neutral-dark bg-neutral-light/20 dark:bg-neutral-dark/10">
          <span className="text-xs text-foreground/40">
            {patient.logs.length} bản ghi log
          </span>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-dark text-white text-xs font-bold hover:bg-secondary-dark transition-all hover:scale-105 active:scale-95"
          >
            <FaPlus />
            Cập nhật hôm nay
          </button>
        </div>
      </div>

      {showModal && (
        <UpdateLogModal
          patient={patient}
          onClose={() => setShowModal(false)}
          onSaved={() => onUpdate(patient)}
        />
      )}
    </>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function HospitalizationPage() {
  const [patients, setPatients] = useState<HospitalizedPet[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<HospitalizationStatus | "ALL">("ALL");

  useEffect(() => {
    fetchHospitalizedPatients()
      .then(setPatients)
      .catch(() => toast.error("Không thể tải danh sách bệnh nhân nội trú."))
      .finally(() => setLoading(false));
  }, []);

  const handlePatientUpdate = (updated: HospitalizedPet) => {
    // In real app, refetch. For now just toast.
    toast.info(`Đã cập nhật log cho ${updated.pet.name}.`);
  };

  const filtered =
    filter === "ALL" ? patients : patients.filter((p) => p.status === filter);

  const counts = {
    ALL: patients.length,
    CRITICAL: patients.filter((p) => p.status === "CRITICAL").length,
    RECOVERING: patients.filter((p) => p.status === "RECOVERING").length,
    STABLE: patients.filter((p) => p.status === "STABLE").length,
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark p-5 md:p-8 animate-fade-in">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <FaHospital className="text-3xl text-danger" />
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            Quản lý Nội trú
          </h1>
          <p className="text-sm text-foreground/50">
            Theo dõi tình trạng thú cưng đang điều trị
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {(["ALL", "CRITICAL", "RECOVERING", "STABLE"] as const).map((s) => {
          const isActive = filter === s;
          const labels: Record<string, string> = {
            ALL: "Tất cả",
            CRITICAL: "🔴 Nguy kịch",
            RECOVERING: "🟡 Hồi phục",
            STABLE: "🟢 Ổn định",
          };
          return (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 border ${
                isActive
                  ? "bg-primary-dark text-white border-primary-dark shadow-md scale-[1.03]"
                  : "border-neutral-light dark:border-neutral-dark bg-white dark:bg-secondary-dark/30 text-foreground/60 hover:text-foreground hover:bg-primary-light/10"
              }`}
            >
              {labels[s]}
              <span className="ml-1.5 text-xs opacity-70">({counts[s]})</span>
            </button>
          );
        })}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 rounded-2xl bg-neutral-light/50 dark:bg-neutral-dark/20 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-foreground/40">
          <FaHospital className="text-6xl mb-4 opacity-20" />
          <p className="text-base">Không có bệnh nhân nào trong danh mục này</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((patient) => (
            <PatientCard
              key={patient._id}
              patient={patient}
              onUpdate={handlePatientUpdate}
            />
          ))}
        </div>
      )}
    </div>
  );
}
