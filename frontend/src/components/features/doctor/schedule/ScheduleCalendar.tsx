"use client";

import React, { useState } from "react";
import { FaChevronLeft, FaChevronRight, FaCalendarAlt, FaStethoscope, FaClock } from "react-icons/fa";

export interface AppointmentSchedule {
  _id: string;
  time: string;
  patientName: string;
  reason: string;
  status: "PENDING" | "CONFIRMED" | "COMPLETED";
}

interface ScheduleCalendarProps {
  data: Record<string, AppointmentSchedule[]>; // key: YYYY-MM-DD
  onDateSelect?: (date: string) => void;
  title?: string;
  emptyText?: string;
}

export default function ScheduleCalendar({ data, onDateSelect, title, emptyText }: ScheduleCalendarProps) {
  // Monthly calendar logic
  const [currentMonthStart, setCurrentMonthStart] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState<string>(
    new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split("T")[0]
  );

  const prevMonth = () => {
    setCurrentMonthStart(new Date(currentMonthStart.getFullYear(), currentMonthStart.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentMonthStart(new Date(currentMonthStart.getFullYear(), currentMonthStart.getMonth() + 1, 1));
  };

  const getMonthDays = () => {
    const year = currentMonthStart.getFullYear();
    const month = currentMonthStart.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    
    let startDayOfWeek = firstDayOfMonth.getDay();
    startDayOfWeek = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1; // Mon = 0
    
    const days = [];
    
    // Prev month padding
    for (let i = 0; i < startDayOfWeek; i++) {
      days.push({ date: new Date(year, month, -startDayOfWeek + i + 1), isCurrentMonth: false });
    }
    
    // Current month
    for (let i = 1; i <= lastDayOfMonth.getDate(); i++) {
      days.push({ date: new Date(year, month, i), isCurrentMonth: true });
    }
    
    // Next month padding
    const remainingDays = Math.ceil(days.length / 7) * 7 - days.length;
    for (let i = 1; i <= remainingDays; i++) {
      days.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
    }
    
    return days;
  };

  const monthDays = getMonthDays();
  const monthYearStr = `Tháng ${currentMonthStart.getMonth() + 1} năm ${currentMonthStart.getFullYear()}`;

  const handleDayClick = (isoString: string) => {
    setSelectedDate(isoString);
    if (onDateSelect) onDateSelect(isoString);
  };

  const selectedAppointments = data[selectedDate] || [];

  // Fix timezone issue when displaying selected date
  const [yearStr, monthStr, dayStr] = selectedDate.split("-");
  const displaySelectedDate = `${dayStr}/${monthStr}/${yearStr}`;

  return (
    <div className="flex flex-col xl:flex-row gap-6">
      {/* Calendar Area */}
      <div className="flex-1 rounded-2xl bg-white dark:bg-secondary-dark/60 border border-neutral-light dark:border-neutral-dark/60 shadow-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-light dark:border-neutral-dark/60 bg-neutral-light/10 dark:bg-background-dark/30">
          <h2 className="font-bold text-foreground flex items-center gap-2">
            <FaCalendarAlt className="text-primary-dark" />
            Lịch làm việc ({monthYearStr})
          </h2>
          <div className="flex items-center gap-2">
            <button onClick={prevMonth} className="p-2 rounded-lg bg-neutral-light/50 dark:bg-neutral-dark/50 text-foreground/60 hover:bg-primary-dark hover:text-white transition-colors">
              <FaChevronLeft />
            </button>
            <button onClick={nextMonth} className="p-2 rounded-lg bg-neutral-light/50 dark:bg-neutral-dark/50 text-foreground/60 hover:bg-primary-dark hover:text-white transition-colors">
              <FaChevronRight />
            </button>
          </div>
        </div>

        {/* Monthly Grid */}
        <div className="p-6">
          <div className="grid grid-cols-7 gap-3">
            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((dayName, idx) => (
              <div key={idx} className="text-center font-bold text-xs text-foreground/50 mb-2">
                {dayName}
              </div>
            ))}
            {monthDays.map(({ date, isCurrentMonth }, idx) => {
              const iso = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().split("T")[0];
              const todayIso = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split("T")[0];
              const isToday = iso === todayIso;
              const isSelected = iso === selectedDate;
              const hasEvents = data[iso] && data[iso].length > 0;

              return (
                <button
                  key={idx}
                  onClick={() => handleDayClick(iso)}
                  className={`
                    flex flex-col items-center justify-center p-2 rounded-xl border transition-all h-14
                    ${!isCurrentMonth ? "opacity-30 border-transparent hover:opacity-100" : ""}
                    ${isSelected ? "border-primary-dark bg-primary-dark text-white shadow-md scale-105" : 
                      isToday ? "border-primary-dark/40 bg-primary-dark/10 text-primary-dark dark:text-primary-light font-bold" : 
                      "border-neutral-light dark:border-neutral-dark/60 text-foreground/70 hover:bg-neutral-light dark:hover:bg-neutral-dark/50"}
                  `}
                >
                  <span className={`text-base ${isSelected ? "mb-0.5" : ""}`}>{date.getDate()}</span>
                  {hasEvents && (
                    <div className="flex gap-1 mt-0.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-warning'}`}></span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Daily Details Area */}
      <div className="w-full xl:w-96 shrink-0 rounded-2xl bg-white dark:bg-secondary-dark/60 border border-neutral-light dark:border-neutral-dark/60 shadow-lg overflow-hidden flex flex-col h-[400px]">
        <div className="px-6 py-5 border-b border-neutral-light dark:border-neutral-dark/60 bg-primary-dark/10">
           <h3 className="font-bold text-primary-dark dark:text-primary-light flex items-center gap-2">
              <FaClock /> {title || "Ca khám ngày"} {displaySelectedDate}
           </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
           {selectedAppointments.length === 0 ? (
             <div className="flex flex-col items-center justify-center h-full text-foreground/40 space-y-3">
                <FaStethoscope className="text-4xl opacity-30" />
                <p className="text-sm font-medium">{emptyText || "Không có ca khám nào."}</p>
             </div>
           ) : (
             <div className="space-y-3">
                {selectedAppointments.map((appt, idx) => (
                   <div key={appt._id || `fallback-appt-${idx}`} className="p-4 rounded-xl border border-neutral-light dark:border-neutral-dark/60 bg-background-light dark:bg-background-dark/50 hover:border-primary-dark/40 transition-colors">
                      <div className="flex items-center justify-between mb-2">
                         <span className="text-xs font-bold text-primary-dark dark:text-primary-light bg-primary-dark/10 px-2 py-1 rounded-md">{appt.time}</span>
                         <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase ${appt.status === "CONFIRMED" ? "bg-info/20 text-info" : appt.status === "COMPLETED" ? "bg-primary-dark/20 text-primary-dark dark:text-primary-light" : "bg-warning/20 text-warning"}`}>
                           {appt.status}
                         </span>
                      </div>
                      <h4 className="font-extrabold text-sm text-foreground">{appt.patientName}</h4>
                      <p className="text-xs text-foreground/60 mt-1 line-clamp-2">{appt.reason}</p>
                   </div>
                ))}
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
