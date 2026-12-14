"use client";

import React, { useState, useEffect, useRef } from "react";
import type { MedicalRecord } from "@/types/doctor";
import { searchMedicalRecords, fetchMedicalRecordById } from "@/services/doctorApi";
import { toast } from "sonner";
import {
  FaSearch, FaFileAlt, FaTimes, FaFilter, FaChevronDown,
  FaEye, FaUserMd, FaCat, FaDog, FaPrint
} from "react-icons/fa";
import MedicalRecordDetailModal from "@/components/features/doctor/MedicalRecordDetailModal";

function formatDate(iso: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}



// ─── Main Page ───────────────────────────────────────────────────────────────
export default function MedicalRecordsLibraryPage() {
  const [globalQuery, setGlobalQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [results, setResults] = useState<MedicalRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(globalQuery);
    }, 500);
    return () => clearTimeout(handler);
  }, [globalQuery]);

  useEffect(() => {
    handleFetchData("");
  }, []);

  useEffect(() => {
    if (debouncedQuery || hasSearched) {
      handleFetchData(debouncedQuery);
    }
  }, [debouncedQuery]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setShowFilterPopover(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleFetchData = async (queryToSearch: string) => {
    setLoadError(false);
    setLoading(true);
    setHasSearched(true);
    try {
      const q = queryToSearch.trim();
      const data = await searchMedicalRecords(q);
      
      let filtered = data;
      if (dateFrom) {
         const fromTime = new Date(dateFrom).getTime();
         filtered = filtered.filter(r => new Date(r.date).getTime() >= fromTime);
      }
      if (dateTo) {
         const toTime = new Date(`${dateTo}T23:59:59.999Z`).getTime();
         filtered = filtered.filter(r => new Date(r.date).getTime() <= toTime);
      }

      setResults(filtered);
    } catch {
      setLoadError(true);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    setShowFilterPopover(false);
    handleFetchData(debouncedQuery);
  };

  const handleClearFilter = () => {
    setDateFrom("");
    setDateTo("");
    setTimeout(() => handleFetchData(debouncedQuery), 0);
  };

  const handleRowClick = async (id: string) => {
    try {
      const rec = await fetchMedicalRecordById(id);
      if (rec) setSelectedRecord(rec);
    } catch {
      toast.error("Không tải được chi tiết bệnh án.");
    }
  };



  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark text-foreground">
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8 flex items-center gap-3">
        <FaFileAlt className="text-3xl text-primary-dark dark:text-primary-light" />
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">Tra cứu Sổ Y bạ</h1>
          <p className="text-sm text-foreground/50 mt-0.5">Tìm kiếm toàn diện hồ sơ bệnh án và lịch sử điều trị</p>
        </div>
      </div>

      <div className="mb-8 relative" ref={filterRef}>
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <FaSearch className="absolute left-5 top-1/2 -translate-y-1/2 text-foreground/40 text-lg" />
            <input
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Nhập Tên thú cưng, SĐT chủ nuôi hoặc Mã bệnh án..."
              className="w-full rounded-2xl bg-white dark:bg-secondary-dark/60 border border-neutral-light dark:border-neutral-dark/60 pl-14 pr-5 py-4 text-sm font-medium outline-none focus:border-primary-dark focus:ring-2 focus:ring-primary-dark/30 transition-all placeholder:text-neutral-400 text-neutral-900 dark:text-white shadow-sm"
            />
          </div>

          <div className="flex gap-3 relative shrink-0">
            <button
              type="button"
              onClick={() => setShowFilterPopover(!showFilterPopover)}
              className={`flex items-center gap-3 px-6 py-4 rounded-2xl border transition-all shadow-sm text-sm font-bold ${
                showFilterPopover || dateFrom || dateTo
                  ? "bg-primary-dark/10 border-primary-dark text-primary-dark dark:text-primary-light"
                  : "bg-white dark:bg-secondary-dark/60 border-neutral-light dark:border-neutral-dark/60 text-foreground/70 hover:border-primary-dark hover:text-primary-dark"
              }`}
            >
              <FaFilter />
              Bộ lọc nâng cao
              {(dateFrom || dateTo) && (
                 <span className="w-2.5 h-2.5 rounded-full bg-warning animate-pulse shadow-sm shadow-warning"></span>
              )}
              <FaChevronDown className={`text-xs transition-transform ${showFilterPopover ? "rotate-180" : ""}`} />
            </button>
          </div>
        </div>

        {showFilterPopover && (
          <div className="absolute right-0 top-[115%] z-30 w-full md:w-[450px] bg-white dark:bg-secondary-dark border border-neutral-light dark:border-neutral-dark/60 rounded-3xl shadow-2xl p-6 animate-slide-up origin-top-right">
            <div className="flex items-center justify-between mb-6 border-b border-neutral-light dark:border-neutral-dark/60 pb-3">
              <h3 className="text-base font-extrabold text-foreground flex items-center gap-2">
                 <FaFilter className="text-primary-dark"/> Bộ lọc chi tiết
              </h3>
              <button type="button" onClick={() => setShowFilterPopover(false)} className="p-2 rounded-xl text-foreground/40 hover:bg-neutral-light dark:hover:bg-neutral-dark/50 hover:text-foreground transition-all">
                <FaTimes />
              </button>
            </div>
            
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-foreground/60 mb-2 uppercase tracking-wider">Thời gian khám</label>
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <div className="flex-1 w-full relative">
                     <span className="text-[10px] font-bold text-foreground/50 absolute -top-2 left-3 bg-white dark:bg-secondary-dark px-1">Từ ngày</span>
                     <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-full rounded-xl bg-transparent border border-neutral-light dark:border-neutral-dark/60 px-4 py-3 text-sm font-medium outline-none focus:border-primary-dark focus:ring-1 focus:ring-primary-dark text-foreground transition-all"/>
                  </div>
                  <span className="text-foreground/30 hidden sm:block">-</span>
                  <div className="flex-1 w-full relative">
                     <span className="text-[10px] font-bold text-foreground/50 absolute -top-2 left-3 bg-white dark:bg-secondary-dark px-1">Đến ngày</span>
                     <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-full rounded-xl bg-transparent border border-neutral-light dark:border-neutral-dark/60 px-4 py-3 text-sm font-medium outline-none focus:border-primary-dark focus:ring-1 focus:ring-primary-dark text-foreground transition-all"/>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 flex items-center gap-3">
              <button 
                type="button" 
                onClick={handleClearFilter} 
                className="flex-1 py-3.5 rounded-xl border-2 border-neutral-light dark:border-neutral-dark/60 text-sm font-bold text-foreground/60 hover:bg-neutral-light/50 dark:hover:bg-neutral-dark/30 hover:text-foreground transition-all"
              >
                Xóa bộ lọc
              </button>
              <button 
                type="button" 
                onClick={handleApplyFilter}
                className="flex-1 py-3.5 rounded-xl bg-primary-dark text-white text-sm font-bold hover:brightness-110 shadow-lg shadow-primary-dark/20 transition-all"
              >
                Áp dụng
              </button>
            </div>
          </div>
        )}
      </div>

      {hasSearched && (
        <div className="rounded-3xl bg-white dark:bg-secondary-dark/60 border border-neutral-light dark:border-neutral-dark/60 shadow-xl overflow-hidden animate-fade-in">
          <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-light dark:border-neutral-dark/60 bg-neutral-light/20 dark:bg-background-dark/40">
            <h2 className="font-bold text-foreground flex items-center gap-2">
              <FaFileAlt className="text-primary-dark" />
              Kết quả ({results.length} bệnh án)
            </h2>
            {loading && <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-dark border-t-transparent" />}
          </div>

          {loadError ? (
            <p role="alert" className="p-6">Không tải được bệnh án. Vui lòng thử lại.</p>
          ) : results.length === 0 && !loading ? (
            <div className="flex flex-col items-center justify-center py-24 text-foreground/40">
              <div className="w-20 h-20 rounded-full bg-neutral-light dark:bg-neutral-dark/50 flex items-center justify-center mb-5">
                 <FaSearch className="text-3xl opacity-40 text-primary-dark" />
              </div>
              <p className="text-base font-bold text-foreground/60">Không tìm thấy bệnh án phù hợp</p>
              <p className="text-sm mt-1">Vui lòng thử lại với từ khóa hoặc bộ lọc khác.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-primary-light/5 dark:bg-background-dark/80 text-foreground/50 uppercase text-xs font-bold tracking-wider">
                  <tr>
                    <th className="px-6 py-5">Mã BA</th>
                    <th className="px-6 py-5">Thông tin Thú cưng</th>
                    <th className="px-6 py-5">Thời gian khám</th>
                    <th className="px-6 py-5">Chẩn đoán sơ bộ</th>
                    <th className="px-6 py-5">Bác sĩ phụ trách</th>
                    <th className="px-6 py-5 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-light dark:divide-neutral-dark/40">
                  {results.map((rec) => (
                    <tr
                      key={rec._id}
                      onClick={() => handleRowClick(rec._id)}
                      className="group bg-white dark:bg-transparent hover:bg-primary-light/5 dark:hover:bg-primary-dark/10 transition-colors cursor-pointer"
                    >
                      <td className="px-6 py-4 align-middle">
                        <span className="font-mono text-xs font-bold text-foreground/50 bg-neutral-light/50 dark:bg-neutral-dark/40 px-2.5 py-1.5 rounded-lg border border-neutral-light dark:border-neutral-dark/60">
                           {rec._id.slice(-6).toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4 align-middle">
                        <div className="flex items-center gap-4">
                           <div className="w-12 h-12 rounded-full bg-primary-dark/10 text-primary-dark dark:text-primary-light flex items-center justify-center text-xl shrink-0 border border-primary-dark/20 group-hover:scale-105 transition-transform">
                              {rec.pet?.species === "CAT" ? <FaCat /> : <FaDog />}
                           </div>
                           <div>
                              <p className="font-extrabold text-foreground text-sm">{rec.pet?.name || "Chưa cập nhật"}</p>
                              <p className="text-xs text-foreground/50 font-medium mt-0.5">{rec.owner?.fullName || "Chưa rõ chủ nuôi"}</p>
                           </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-foreground/80 font-medium align-middle">
                         {formatDate(rec.date)}
                      </td>
                      <td className="px-6 py-4 max-w-[250px] align-middle">
                        <p className="font-bold text-foreground line-clamp-1">
                          {rec.diagnosis || "Chưa có chẩn đoán"}
                        </p>
                        <p className="text-xs text-foreground/50 line-clamp-1 mt-1">
                          {rec.symptoms || "Không ghi nhận triệu chứng"}
                        </p>
                      </td>
                      <td className="px-6 py-4 align-middle">
                         <div className="flex items-center gap-2 text-sm font-medium text-foreground/70">
                           <FaUserMd className="text-primary-dark/50" />
                           {rec.doctorName || "---"}
                         </div>
                      </td>
                      <td className="px-6 py-4 text-center align-middle">
                        <div className="flex justify-center items-center gap-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleRowClick(rec._id); }}
                            className="p-2.5 rounded-xl bg-neutral-light/50 dark:bg-neutral-dark/40 text-foreground/50 hover:bg-primary-dark hover:text-white transition-all inline-flex items-center justify-center shadow-sm"
                            title="Xem chi tiết"
                          >
                            <FaEye className="text-lg" />
                          </button>
                          
                          {rec.status === "FINALIZED" && (
                            <button
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                window.open(`/print/medical-record/${rec.appointmentId || rec._id}`, '_blank');
                              }}
                              className="text-teal-600 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 px-3 py-2 rounded-xl flex justify-center items-center gap-1.5 font-bold text-xs shadow-sm transition-all"
                              title="In Hồ Sơ"
                            >
                              <FaPrint size={14} /> In
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {selectedRecord && (
        <MedicalRecordDetailModal
          recordId={selectedRecord._id}
          onClose={() => setSelectedRecord(null)}
        />
      )}
      </div>
    </div>
  );
}
