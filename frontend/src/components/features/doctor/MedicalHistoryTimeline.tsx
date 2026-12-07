"use client";
import React from "react";
import type { MedicalRecord } from "@/types/doctor";
import { FaPaw, FaStethoscope, FaPills, FaThermometerHalf } from "react-icons/fa";

interface MedicalHistoryTimelineProps {
  records: MedicalRecord[];
  isLoading?: boolean;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function MedicalHistoryTimeline({
  records,
  isLoading,
}: MedicalHistoryTimelineProps) {
  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-xl bg-neutral-light/50 dark:bg-neutral-dark/20" />
        ))}
      </div>
    );
  }

  if (!records.length) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center opacity-50">
        <FaPaw className="text-4xl mb-2" />
        <p className="text-sm">Chưa có bệnh án nào</p>
      </div>
    );
  }

  return (
    <ol className="relative border-l-2 border-primary-light dark:border-primary-dark ml-3 space-y-0">
      {records.map((rec, idx) => (
        <li key={rec._id} className="mb-6 ml-5">
          {/* Timeline dot */}
          <span className="absolute -left-[11px] flex h-5 w-5 items-center justify-center rounded-full bg-primary-light dark:bg-primary-dark ring-4 ring-background-light dark:ring-background-dark">
            <FaStethoscope className="text-[10px] text-white" />
          </span>

          {/* Card */}
          <div className="rounded-xl border border-neutral-light dark:border-neutral-dark bg-white/60 dark:bg-secondary-dark/40 p-4 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-1">
              <time className="text-xs font-semibold text-primary-dark dark:text-primary-light">
                {formatDate(rec.date)}
              </time>
              <span className="text-xs text-gray-400">{rec.doctorName}</span>
            </div>

            <p className="text-sm font-bold text-foreground/90 truncate">
              {rec.diagnosis}
            </p>
            <p className="text-xs text-foreground/60 mt-0.5 truncate">
              🩺 {rec.symptoms}
            </p>

            {/* Vital Signs mini */}
            {rec.vitalSigns?.temperatureCelsius && (
              <div className="flex gap-3 mt-2 text-xs text-foreground/60">
                <span>
                  <FaThermometerHalf className="inline mr-1 text-warning" />
                  {rec.vitalSigns.temperatureCelsius}°C
                </span>
                {rec.vitalSigns?.heartRateBpm && (
                  <span>❤️ {rec.vitalSigns.heartRateBpm} bpm</span>
                )}
                {rec.vitalSigns?.weightKg && (
                  <span>⚖️ {rec.vitalSigns.weightKg} kg</span>
                )}
              </div>
            )}

            {/* Prescriptions mini */}
            {(rec.prescriptions?.length ?? 0) > 0 && (
              <div className="mt-2 flex items-center gap-1 text-xs text-primary-dark dark:text-primary-light">
                <FaPills />
                <span>
                  {rec.prescriptions?.map((p) => p.medicineName).join(", ")}
                </span>
              </div>
            )}

            {rec.notes && (
              <p className="mt-2 text-xs italic text-foreground/50 line-clamp-2">
                📝 {rec.notes}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
