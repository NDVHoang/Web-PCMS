import React from 'react';
import { FaSearch, FaCalendarAlt } from 'react-icons/fa';

interface AppointmentsToolbarProps {
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  dateFilter: string;
  setDateFilter: (val: string) => void;
  serviceFilter: string;
  setServiceFilter: (val: string) => void;
}

export default function AppointmentsToolbar({ searchTerm, setSearchTerm, dateFilter, setDateFilter, serviceFilter, setServiceFilter }: AppointmentsToolbarProps) {
  return (
    <div className="flex flex-col md:flex-row flex-wrap items-center gap-4 mb-6">
      <div className="relative flex-1 min-w-[200px] w-full">
        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Tìm theo SĐT, Tên chủ nuôi hoặc Tên thú cưng..."
          className="w-full pl-11 pr-4 py-3 bg-white dark:bg-[#112328] border border-gray-200 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-700 dark:text-gray-200 shadow-sm transition-all"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
      
      <div className="relative w-full md:w-48">
        <select
          className="w-full px-4 py-3 bg-white dark:bg-[#112328] border border-gray-200 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-700 dark:text-gray-200 shadow-sm appearance-none transition-all cursor-pointer"
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
        >
          <option value="all">Tất cả dịch vụ</option>
          <option value="MEDICAL">Khám bệnh</option>
          <option value="GROOMING">Spa / Grooming</option>
        </select>
      </div>

      <div className="relative w-full md:w-56">
        <FaCalendarAlt className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <select
          className="w-full pl-11 pr-4 py-3 bg-white dark:bg-[#112328] border border-gray-200 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-700 dark:text-gray-200 shadow-sm appearance-none transition-all cursor-pointer"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        >
          <option value="today">Hôm nay</option>
          <option value="tomorrow">Ngày mai</option>
          <option value="all">Tất cả thời gian</option>
        </select>
      </div>
    </div>
  );
}
