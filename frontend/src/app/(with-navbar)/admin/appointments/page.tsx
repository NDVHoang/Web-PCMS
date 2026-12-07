"use client";

import React, { useState, useEffect } from "react";
import { format, startOfMonth, endOfMonth, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek, addDays } from "date-fns";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, User, Clock, AlertCircle } from "lucide-react";
import { appointmentService } from "@/services/appointment.service";
import BoardingLiveMonitor from "@/components/boarding/BoardingLiveMonitor";
import UserAvatar from "@/components/common/UserAvatar";
import { toast } from "sonner";
import Image from "next/image";

export default function AdminAppointmentsPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [calendarData, setCalendarData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeModalItem, setActiveModalItem] = useState<any | null>(null);

  const handleCheckIn = async (id: string) => {
    try {
      await appointmentService.checkInAppointment(id, {});
      toast.success("Check-in thành công");
      setActiveModalItem(null);
      fetchCalendarData();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi Check-in");
    }
  };

  const handleProgressLog = async (id: string) => {
    try {
      const fd = new FormData();
      fd.append("notes", "Cập nhật tiến độ từ Hub");
      await appointmentService.addProgressLog(id, fd);
      toast.success("Cập nhật log thành công");
      setActiveModalItem(null);
      fetchCalendarData();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi cập nhật log");
    }
  };

  useEffect(() => {
    fetchCalendarData();
  }, [currentDate]);

  const fetchCalendarData = async () => {
    setLoading(true);
    try {
      const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
      const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
      
      const startDateStr = format(start, "yyyy-MM-dd");
      const endDateStr = format(end, "yyyy-MM-dd");

      const data = await appointmentService.getCalendarHub(startDateStr, endDateStr);
      setCalendarData(data);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi tải dữ liệu lịch hẹn");
    } finally {
      setLoading(false);
    }
  };

  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));

  // Render Calendar Grid
  const renderCalendar = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const dateFormat = "d";
    const days = [];
    let day = startDate;
    let formattedDate = "";

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        formattedDate = format(day, dateFormat);
        const cloneDay = day;
        
        // Find appointments for this day
        const dayAppointments = calendarData.filter(apt => apt.scheduledAt === format(cloneDay, "yyyy-MM-dd"));
        const hasMedical = dayAppointments.some(apt => apt.appointmentType === 'MEDICAL');
        const hasGrooming = dayAppointments.some(apt => apt.appointmentType === 'GROOMING');

        days.push(
          <div
            key={day.toISOString()}
            onClick={() => setSelectedDate(format(cloneDay, "yyyy-MM-dd"))}
            className={`min-h-[100px] p-2 border border-gray-100 dark:border-gray-800 transition-colors cursor-pointer flex flex-col items-center
              ${!isSameMonth(day, monthStart) ? "text-gray-300 dark:text-gray-600 bg-gray-50/50 dark:bg-black/10" : "text-gray-700 dark:text-gray-300 bg-white dark:bg-secondary-dark hover:bg-gray-50 dark:hover:bg-gray-800"}
              ${format(day, "yyyy-MM-dd") === selectedDate ? "ring-2 ring-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 z-10 rounded-lg shadow-sm" : ""}
            `}
          >
            <div className={`flex items-center justify-center size-8 rounded-full text-sm font-semibold mb-2
              ${isSameDay(day, new Date()) ? "bg-teal-600 text-white" : ""}
            `}>
              {formattedDate}
            </div>
            
            <div className="flex gap-1.5 justify-center mt-auto pb-2">
              {hasMedical && <div className="size-2.5 rounded-full bg-blue-500 shadow-sm" title="Khám bệnh"></div>}
              {hasGrooming && <div className="size-2.5 rounded-full bg-pink-500 shadow-sm" title="Spa/Grooming"></div>}
            </div>
          </div>
        );
        day = addDays(day, 1);
      }
    }

    return (
      <div className="grid grid-cols-7 border-l border-t border-gray-100 dark:border-gray-800 rounded-xl overflow-hidden bg-white dark:bg-secondary-dark shadow-sm">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map(d => (
          <div key={d} className="p-3 text-center font-bold text-sm text-gray-500 dark:text-gray-400 border-b border-r border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-[#0b171c]">
            {d}
          </div>
        ))}
        {days.map((dayDiv, idx) => (
          <div key={idx} className="border-r border-b border-gray-100 dark:border-gray-800">
            {dayDiv}
          </div>
        ))}
      </div>
    );
  };

  const selectedDateAppointments = calendarData.filter(apt => apt.scheduledAt === selectedDate);

  return (
    <div className="px-4 pb-4 pt-0  md:px-8 md:pb-8 md:pt-2 w-full max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-teal-100 dark:bg-teal-900/30 rounded-2xl text-teal-600 dark:text-teal-400 shadow-sm border border-teal-200 dark:border-teal-800">
          <CalendarIcon className="size-8" />
        </div>
        <div>
          <h1 className="text-3xl font-display font-bold text-gray-900 dark:text-white">Trung tâm Quản lý Lịch hẹn & Vận hành</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Điều phối toàn bộ lịch khám bệnh, spa và lưu chuồng.</p>
        </div>
      </div>

      <div className="bg-white dark:bg-secondary-dark rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col lg:flex-row gap-8">
        
        {/* CỘT TRÁI (7/12) - BỘ LỊCH THÁNG TƯƠNG TÁC */}
        <div className="flex-1 lg:w-7/12 space-y-4">
          <div className="flex items-center justify-between bg-gray-50 dark:bg-[#0b171c] p-2 rounded-2xl border border-gray-100 dark:border-gray-800">
            <button onClick={prevMonth} className="p-3 rounded-xl hover:bg-white dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors shadow-sm">
              <ChevronLeft className="size-5" />
            </button>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white font-display uppercase tracking-wider">
              Tháng {format(currentDate, "M, yyyy")}
            </h2>
            <button onClick={nextMonth} className="p-3 rounded-xl hover:bg-white dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors shadow-sm">
              <ChevronRight className="size-5" />
            </button>
          </div>

          <div className="flex gap-4 px-2 text-sm">
            <div className="flex items-center gap-2"><div className="size-3 rounded-full bg-blue-500"></div> <span className="text-gray-600 dark:text-gray-400 font-medium">Khám bệnh</span></div>
            <div className="flex items-center gap-2"><div className="size-3 rounded-full bg-pink-500"></div> <span className="text-gray-600 dark:text-gray-400 font-medium">Spa/Grooming</span></div>
          </div>

          {loading ? (
            <div className="h-[400px] flex items-center justify-center animate-pulse bg-gray-50 dark:bg-black/20 rounded-2xl border border-gray-100 dark:border-gray-800">
              <span className="text-gray-400 font-medium">Đang tải lịch...</span>
            </div>
          ) : (
            renderCalendar()
          )}
        </div>

        {/* CỘT PHẢI (5/12) - DANH SÁCH CHI TIẾT TRONG NGÀY */}
        <div className="lg:w-5/12 flex flex-col bg-gray-50 dark:bg-[#0b171c] rounded-3xl p-6 border border-gray-100 dark:border-gray-800 shadow-inner">
          <h3 className="text-xl font-bold font-display text-gray-900 dark:text-white mb-6 border-b border-gray-200 dark:border-gray-800 pb-4">
            Lịch trình ngày <span className="text-teal-600 dark:text-teal-400">{format(new Date(selectedDate), "dd/MM/yyyy")}</span>
          </h3>

          <div className="flex-1 overflow-y-auto pr-2 space-y-2 max-h-[600px] styled-scrollbar">
            {selectedDateAppointments.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-4 text-gray-400">
                <AlertCircle className="size-12 opacity-20" />
                <p className="text-sm font-medium">Không có lịch hẹn nào được xếp trong ngày này.</p>
              </div>
            ) : (
              selectedDateAppointments.map((apt) => (
                <div key={apt.id} className="bg-[#0b171c] p-4 rounded-2xl shadow-sm border border-emerald-900/30 hover:border-emerald-500/50 transition-all">
                  {/* TẦNG 1: HEADER NGANG */}
                  <div className="flex items-center justify-between border-b border-emerald-900/40 pb-3 mb-3">
                    <div className="flex items-center gap-2">
                      <UserAvatar 
                        fullName={apt.assignee?.name} 
                        photoUrl={apt.assignee?.photoUrl} 
                        className="w-7 h-7 text-xs" 
                      />
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-300 text-sm">{apt.assignee?.name || "N/A"}</span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${apt.appointmentType === 'MEDICAL' ? 'bg-blue-900/30 text-blue-400 border border-blue-800' : 'bg-pink-900/30 text-pink-400 border border-pink-800'}`}>
                          {apt.assignee?.roleLabel || "N/A"}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-900/20 text-emerald-400 rounded-lg text-xs font-bold border border-emerald-800">
                      <Clock className="size-3.5" />
                      {apt.scheduledTime}
                    </div>
                  </div>

                  {/* TẦNG 2: NỘI DUNG */}
                  <div>
                    <div className="font-extrabold text-white text-lg mb-1">{apt.pet?.name || "Thú cưng ẩn danh"}</div>
                    <p className="text-sm text-gray-400 mb-4">Chủ: {apt.owner?.name} - {apt.owner?.phone}</p>
                    
                    <div className="flex gap-2">
                      {apt.status === 'SCHEDULED' && (
                        <button onClick={() => handleCheckIn(apt.id)} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded-xl text-sm transition-colors shadow-sm">
                          Check-in
                        </button>
                      )}
                      <button 
                        onClick={() => setActiveModalItem(apt)}
                        className="flex-1 bg-[#112328] hover:bg-[#1a363d] text-emerald-300 border border-emerald-800 font-bold py-2 rounded-xl text-sm transition-colors shadow-sm">
                        Xem chi tiết
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <hr className="my-10 border-gray-200 dark:border-gray-800" />
      
      <div className="space-y-6">
        <h2 className="text-2xl font-display font-bold text-gray-900 dark:text-white flex items-center gap-3">
          <div className="w-2 h-8 bg-teal-500 rounded-full"></div>
          Giám sát Lưu chuồng hằng ngày
        </h2>
        
        <div className="bg-white dark:bg-secondary-dark rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
           <BoardingLiveMonitor viewMode="ADMIN" />
        </div>
      </div>

      {activeModalItem && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#0a1e1b] border border-emerald-800/50 rounded-3xl p-6 w-full max-w-lg shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-start mb-6">
              <h2 className="text-2xl font-display font-bold text-white">Chi tiết Ca hẹn</h2>
              <button onClick={() => setActiveModalItem(null)} className="text-gray-400 hover:text-white text-2xl leading-none">&times;</button>
            </div>
            
            <div className="space-y-4 mb-6">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-emerald-500/70 block mb-1">Mã ca</span>
                  <span className="text-white font-mono bg-emerald-900/30 px-2 py-1 rounded border border-emerald-800/50">#{activeModalItem.id?.slice(-6).toUpperCase()}</span>
                </div>
                <div>
                  <span className="text-emerald-500/70 block mb-1">Trạng thái</span>
                  <span className="text-emerald-300 font-bold bg-emerald-900/30 px-2 py-1 rounded border border-emerald-800/50">{activeModalItem.status}</span>
                </div>
              </div>
              
              <div className="p-4 bg-emerald-900/10 border border-emerald-800/30 rounded-2xl mt-4">
                <div className="flex items-center gap-3 mb-4">
                  <UserAvatar 
                    fullName={activeModalItem.assignee?.name} 
                    photoUrl={activeModalItem.assignee?.photoUrl} 
                    className="w-12 h-12 text-base" 
                  />
                  <div>
                    <div className="text-emerald-300 font-bold text-lg">{activeModalItem.assignee?.name || "N/A"}</div>
                    <div className="text-sm text-emerald-500">{activeModalItem.assignee?.roleLabel || "N/A"}</div>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-sm pt-4 border-t border-emerald-800/30">
                  <div>
                    <span className="text-emerald-500/70 block text-xs mb-1">Thú cưng</span>
                    <span className="text-white font-bold">{activeModalItem.pet?.name || "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-emerald-500/70 block text-xs mb-1">Chủ nuôi</span>
                    <span className="text-white font-bold">{activeModalItem.owner?.name || "N/A"}</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex gap-3 mt-8">
              <button onClick={() => setActiveModalItem(null)} className="flex-1 py-3 rounded-xl bg-gray-800 text-white font-bold hover:bg-gray-700 transition-colors">Đóng</button>
              {activeModalItem.status === 'SCHEDULED' && (
                <button 
                  className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-500 transition-colors shadow-lg"
                  onClick={() => handleCheckIn(activeModalItem.id)}
                >
                  Bấm Check-in ngay
                </button>
              )}
              {activeModalItem.status === 'IN_PROGRESS' && (
                <button 
                  className="flex-1 py-3 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-500 transition-colors shadow-lg"
                  onClick={() => handleProgressLog(activeModalItem.id)}
                >
                  Cập nhật log tiến độ
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
