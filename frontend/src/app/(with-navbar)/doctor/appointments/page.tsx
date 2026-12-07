"use client";

import React, { useState } from "react";
import { FaCalendarAlt, FaChevronLeft, FaChevronRight, FaClock } from "react-icons/fa";

export default function DoctorAppointmentsPage() {
  const [currentWeek, setCurrentWeek] = useState(new Date());

  const daysOfWeek = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"];
  const slots = [
    { time: "08:00 - 10:00", type: "Khám bệnh" },
    { time: "10:00 - 12:00", type: "Phẫu thuật" },
    { time: "13:30 - 15:30", type: "Khám bệnh" },
    { time: "15:30 - 17:30", type: "Trực nội trú" },
  ];

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark p-5 md:p-8 animate-fade-in">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FaCalendarAlt className="text-3xl text-warning" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
              Lịch làm việc cá nhân
            </h1>
            <p className="text-sm text-foreground/50">
              Quản lý ca trực và lịch phẫu thuật
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-secondary-dark rounded-xl border border-neutral-light dark:border-neutral-dark p-1 shadow-sm">
          <button className="p-2 hover:bg-neutral-light dark:hover:bg-neutral-dark rounded-lg transition-colors">
            <FaChevronLeft className="text-foreground/60" />
          </button>
          <span className="text-sm font-bold px-4">Tuần này</span>
          <button className="p-2 hover:bg-neutral-light dark:hover:bg-neutral-dark rounded-lg transition-colors">
            <FaChevronRight className="text-foreground/60" />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-secondary-dark/40 rounded-2xl border border-neutral-light dark:border-neutral-dark shadow-sm overflow-hidden">
        <div className="grid grid-cols-8 border-b border-neutral-light dark:border-neutral-dark">
          <div className="p-4 border-r border-neutral-light dark:border-neutral-dark bg-neutral-light/50 dark:bg-neutral-dark/30 flex items-center justify-center">
            <FaClock className="text-foreground/40 text-xl" />
          </div>
          {daysOfWeek.map((day, idx) => (
            <div key={day} className={`p-4 text-center border-r border-neutral-light dark:border-neutral-dark ${idx === 2 ? "bg-primary-light/10 dark:bg-primary-dark/20" : ""}`}>
              <p className="text-xs font-bold text-foreground/50 uppercase tracking-wider mb-1">{day}</p>
              <p className={`text-lg font-extrabold ${idx === 2 ? "text-primary-dark dark:text-primary-light" : "text-foreground"}`}>
                {12 + idx}
              </p>
            </div>
          ))}
        </div>
        
        <div className="divide-y divide-neutral-light dark:divide-neutral-dark">
          {slots.map((slot, sIdx) => (
            <div key={sIdx} className="grid grid-cols-8 group">
              <div className="p-4 border-r border-neutral-light dark:border-neutral-dark flex items-center justify-center bg-neutral-light/20 dark:bg-neutral-dark/10">
                <span className="text-xs font-bold text-foreground/60">{slot.time}</span>
              </div>
              {daysOfWeek.map((_, dIdx) => {
                const isActive = (sIdx % 2 === 0 && dIdx % 2 !== 0) || (sIdx % 2 !== 0 && dIdx % 2 === 0);
                return (
                  <div key={dIdx} className="p-2 border-r border-neutral-light dark:border-neutral-dark transition-colors hover:bg-neutral-light/50 dark:hover:bg-neutral-dark/30">
                    {isActive ? (
                      <div className={`h-full w-full rounded-xl p-3 flex flex-col justify-center items-center text-center cursor-pointer transition-transform hover:scale-105 ${
                        slot.type === "Phẫu thuật" ? "bg-danger/10 text-danger border border-danger/20" :
                        slot.type === "Trực nội trú" ? "bg-warning/10 text-warning border border-warning/20" :
                        "bg-info/10 text-info border border-info/20"
                      }`}>
                        <span className="text-xs font-bold">{slot.type}</span>
                      </div>
                    ) : (
                      <div className="h-full w-full rounded-xl border border-dashed border-transparent group-hover:border-neutral-light dark:group-hover:border-neutral-dark"></div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
