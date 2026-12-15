"use client";
import React, { useState, useRef, useEffect } from "react";
import type { Medicine, PrescriptionItem } from "@/types/doctor";
import { checkPrescriptionAllergy, searchMedications, type AiAllergyCheckResult } from "@/services/doctorApi";
import CdssAlert from "./CdssAlert";
import { FaSearch, FaTrash, FaPills, FaPlus } from "react-icons/fa";
import { toast } from "sonner";

/** CDSS inline check: kiểm tra dị ứng trực tiếp phía client (offline) */
async function checkCDSSInteractions(
  petAllergies: string[],
  medicineName: string,
  allergyTags: string[]
): Promise<{ hasAllergy: boolean; message: string }> {
  const triggered = allergyTags.some((tag) => petAllergies.includes(tag));
  if (triggered) {
    return {
      hasAllergy: true,
      message: `⚠️ CẢNH BÁO DỊ ỨNG: Thú cưng có tiền sử dị ứng với "${medicineName}". Không kê đơn thuốc này!`,
    };
  }
  return { hasAllergy: false, message: "" };
}

const aiStatusLabels: Record<AiAllergyCheckResult["status"], string> = {
  REVIEW: "Cần rà soát khả năng trùng tên hoặc tên đồng nghĩa",
  NO_MATCH: "Không phát hiện liên hệ trong dữ liệu đã kiểm tra",
  INSUFFICIENT_DATA: "Không đủ dữ liệu để đối chiếu",
};

function AiAllergyCheck({ appointmentId, medicationId }: { appointmentId: string; medicationId: string }) {
  const [result, setResult] = useState<AiAllergyCheckResult | "pending" | "error" | null>(null);

  async function check() {
    setResult("pending");
    try {
      setResult(await checkPrescriptionAllergy(appointmentId, medicationId));
    } catch {
      setResult("error");
    }
  }

  return (
    <div className="mt-2 min-w-44 text-xs font-normal text-foreground/80">
      <button type="button" onClick={check} disabled={result === "pending"}
        className="rounded-lg border border-neutral-light px-2 py-1 text-left hover:bg-primary-light/10 disabled:opacity-50 dark:border-neutral-dark">
        {result === "pending" ? "Đang kiểm tra…" : "Kiểm tra dị ứng bằng AI"}
      </button>
      <div role="status" className="mt-1">
        {result === "error" && "Chưa kiểm tra được bằng AI. Hãy thử lại sau."}
        {result && typeof result === "object" && (
          <>
            <p className={result.status === "REVIEW" ? "font-semibold text-danger" : undefined}>
              {aiStatusLabels[result.status]}
            </p>
            {result.pairs.length > 0 && (
              <ul className="mt-1 list-disc pl-4">
                {result.pairs.map((pair, index) => (
                  <li key={index}>Dị ứng: {pair.allergy} · Hoạt chất: {pair.activeComponent}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      <p>Chỉ đối chiếu hoạt chất; kết quả để tham khảo.</p>
    </div>
  );
}

interface PrescriptionTabProps {
  appointmentId: string;
  petAllergies: string[];
  items: PrescriptionItem[];
  onChange: (items: PrescriptionItem[]) => void;
}



export default function PrescriptionTab({
  appointmentId,
  petAllergies,
  items,
  onChange,
}: PrescriptionTabProps) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Medicine[]>([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [cdssAlert, setCdssAlert] = useState<string | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Typeahead debounce
  useEffect(() => {
    if (!query.trim()) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchMedications(query);
        setSuggestions(results);
        setShowDropdown(true);
      } catch {
        // Silently fail typeahead - không crash app
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const addMedicine = async (med: Medicine) => {
    setShowDropdown(false);
    setQuery("");

    if (med.stock === 0) {
      toast.error(`"${med.name}" hiện đã hết hàng trong kho!`);
      return;
    }

    // CDSS check
    const cdss = await checkCDSSInteractions(
      petAllergies,
      med.name,
      med.allergyTags ?? []
    );
    if (cdss.hasAllergy) {
      setCdssAlert(cdss.message);
      return; // block adding
    }

    // Check duplicate
    if (items.some((i) => i.medicineId === med._id)) {
      toast.warning("Thuốc này đã có trong đơn.");
      return;
    }

    const newItem: PrescriptionItem = {
      id: crypto.randomUUID(),
      medicineId: med._id,
      medicineName: med.name,
      dosage: "1 " + med.unit + "/ngày",
      durationDays: 7,
      note: "",
      stock: med.stock,
    };
    onChange([...items, newItem]);
    toast.success(`Đã thêm "${med.name}" vào đơn thuốc.`);
  };

  const removeItem = (id: string) => {
    onChange(items.filter((i) => i.id !== id));
  };

  const updateItem = (
    id: string,
    field: keyof PrescriptionItem,
    value: string | number
  ) => {
    onChange(
      items.map((i) => (i.id === id ? { ...i, [field]: value } : i))
    );
  };

  return (
    <div className="space-y-5">
      {/* CDSS Alert */}
      {cdssAlert && (
        <CdssAlert message={cdssAlert} onDismiss={() => setCdssAlert(null)} />
      )}

      {/* Search / Typeahead */}
      <div ref={searchRef} className="relative">
        <div className="flex items-center gap-2 rounded-xl border-2 border-primary-light dark:border-primary-dark bg-white dark:bg-secondary-dark/30 px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-primary-dark transition">
          <FaSearch className="text-primary-dark dark:text-primary-light opacity-60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên thuốc… (VD: Amoxicillin)"
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-foreground/40 font-medium"
          />
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1 bg-teal-500/10 text-teal-600 dark:text-teal-400 px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wider border border-teal-500/20">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-pulse"></span>
              CDSS ENABLED
            </span>
            {searching && (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-dark border-t-transparent" />
            )}
          </div>
        </div>

        {/* Dropdown suggestions */}
        {showDropdown && suggestions.length > 0 && (
          <ul className="absolute z-30 mt-1 w-full rounded-xl border border-neutral-light dark:border-neutral-dark bg-white dark:bg-secondary-dark shadow-xl overflow-hidden animate-fade-in">
            {suggestions.map((med) => (
              <li key={med._id}>
                <button
                  type="button"
                  disabled={med.stock === 0}
                  onClick={() => addMedicine(med)}
                  className={`w-full flex items-center justify-between px-4 py-3 text-sm text-left transition-colors
                    ${med.stock === 0
                      ? "opacity-40 cursor-not-allowed"
                      : "hover:bg-primary-light/20 dark:hover:bg-primary-dark/20"
                    }`}
                >
                  <div className="flex items-center gap-2">
                    <FaPills className="text-primary-dark dark:text-primary-light opacity-60" />
                    <span className="font-medium">{med.name}</span>
                    <span className="text-xs text-foreground/50">/ {med.unit}</span>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      med.stock === 0
                        ? "bg-danger/10 text-danger"
                        : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                    }`}
                  >
                    {med.stock === 0 ? "Hết hàng" : `Tồn: ${med.stock}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {showDropdown && suggestions.length === 0 && !searching && (
          <div className="absolute z-30 mt-1 w-full rounded-xl border border-neutral-light dark:border-neutral-dark bg-white dark:bg-secondary-dark px-4 py-3 text-sm text-foreground/50 shadow-xl animate-fade-in">
            Không tìm thấy thuốc phù hợp.
          </div>
        )}
      </div>

      {/* Prescription Table */}
      {items.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-neutral-light dark:border-neutral-dark shadow-sm">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-primary-light/20 dark:bg-primary-dark/20 text-foreground/70 uppercase text-xs tracking-wide">
              <tr>
                <th className="px-4 py-4 text-left font-bold rounded-tl-lg">#</th>
                <th className="px-4 py-4 text-left font-bold">Tên thuốc</th>
                <th className="px-4 py-4 text-left font-bold">Liều lượng</th>
                <th className="px-4 py-4 text-left font-bold">Số ngày</th>
                <th className="px-4 py-4 text-left font-bold">Ghi chú</th>
                <th className="px-4 py-4 text-center font-bold rounded-tr-lg">Xoá</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-light dark:divide-neutral-dark">
              {items.map((item, idx) => (
                <tr
                  key={item.id}
                  className="bg-white dark:bg-secondary-dark/30 hover:bg-primary-light/10 dark:hover:bg-primary-dark/10 transition-colors"
                >
                  <td className="px-4 py-4 font-medium text-foreground/60">{idx + 1}</td>
                  <td className="px-4 py-4 font-semibold text-primary-dark dark:text-primary-light">
                    {item.medicineName}
                    <AiAllergyCheck key={item.medicineId} appointmentId={appointmentId} medicationId={item.medicineId} />
                  </td>
                  <td className="px-4 py-4">
                    <input
                      type="text"
                      value={item.dosage}
                      onChange={(e) => updateItem(item.id, "dosage", e.target.value)}
                      className="w-full min-w-[120px] rounded-lg border border-neutral-light dark:border-neutral-dark bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium placeholder:text-foreground/30"
                    />
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-1 bg-neutral-light/30 dark:bg-neutral-dark/30 rounded-lg border border-neutral-light dark:border-neutral-dark p-1 w-fit">
                      <button
                        type="button"
                        onClick={() => updateItem(item.id, "durationDays", Math.max(1, item.durationDays - 1))}
                        className="w-7 h-7 flex items-center justify-center rounded bg-white dark:bg-secondary-dark text-foreground/70 shadow-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={item.durationDays}
                        onChange={(e) =>
                          updateItem(item.id, "durationDays", Number(e.target.value))
                        }
                        className="w-10 text-center bg-transparent text-sm font-bold focus:outline-none appearance-none"
                        style={{ MozAppearance: "textfield" }}
                      />
                      <button
                        type="button"
                        onClick={() => updateItem(item.id, "durationDays", Math.min(90, item.durationDays + 1))}
                        className="w-7 h-7 flex items-center justify-center rounded bg-white dark:bg-secondary-dark text-foreground/70 shadow-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <input
                      type="text"
                      value={item.note}
                      onChange={(e) => updateItem(item.id, "note", e.target.value)}
                      placeholder="Uống sau ăn..."
                      className="w-full min-w-[140px] rounded-lg border border-neutral-light dark:border-neutral-dark bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all placeholder:text-foreground/30"
                    />
                  </td>
                  <td className="px-4 py-4 text-center">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-danger hover:text-danger/70 transition-colors p-2 rounded-lg hover:bg-danger/10"
                      aria-label="Xoá thuốc"
                    >
                      <FaTrash />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-10 rounded-xl border-2 border-dashed border-neutral-light dark:border-neutral-dark text-foreground/40">
          <FaPlus className="text-3xl mb-2 opacity-40" />
          <p className="text-sm">Tìm kiếm và thêm thuốc vào đơn</p>
        </div>
      )}
    </div>
  );
}
