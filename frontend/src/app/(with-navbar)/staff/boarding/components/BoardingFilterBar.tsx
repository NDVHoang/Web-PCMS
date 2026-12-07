"use client";

import React, { useState, useRef, useEffect } from 'react';
import { FaSearch, FaChevronDown } from 'react-icons/fa';

export interface FilterState {
  searchQuery: string;
  roomTier: string;
  status: string;
  petType: string;
}

interface BoardingFilterBarProps {
  filters: FilterState;
  onFilterChange: (newFilters: FilterState) => void;
}

const CustomSelect = ({ value, onChange, options, label }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((o: any) => o.value === value) || options[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative min-w-[200px]" ref={dropdownRef}>
      <div 
        className="w-full border-2 border-teal-900/50 rounded-xl px-4 py-3 bg-[#112328] hover:border-teal-700 focus-within:border-teal-500 outline-none cursor-pointer flex justify-between items-center text-gray-200 text-sm transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span><span className="text-teal-600 font-bold mr-1">{label}:</span> {selectedOption.label}</span>
        <FaChevronDown className={`text-teal-600 text-xs transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </div>
      {isOpen && (
        <ul className="absolute z-50 w-full mt-2 bg-[#112328] border border-teal-900/50 rounded-xl overflow-hidden shadow-2xl py-1">
          {options.map((opt: any) => (
            <li 
              key={opt.value}
              className={`px-4 py-3 hover:bg-[#0b171c] cursor-pointer text-gray-200 text-sm transition-colors ${value === opt.value ? 'bg-teal-900/40 text-teal-400 font-bold' : ''}`}
              onClick={() => {
                onChange(opt.value);
                setIsOpen(false);
              }}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default function BoardingFilterBar({ filters, onFilterChange }: BoardingFilterBarProps) {
  
  const updateFilter = (key: keyof FilterState, value: string) => {
    onFilterChange({ ...filters, [key]: value });
  };

  return (
    <div className="bg-[#112328] p-4 rounded-2xl flex flex-wrap xl:flex-nowrap gap-4 items-center border border-teal-900/50 shadow-lg justify-between">
      
      {/* Global Search */}
      <div className="relative flex-1 min-w-[300px]">
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
          <FaSearch className="text-teal-600" />
        </div>
        <input
          type="text"
          placeholder="Tìm theo Tên Pet, Chủ nuôi hoặc Số phòng..."
          value={filters.searchQuery}
          onChange={(e) => updateFilter('searchQuery', e.target.value)}
          className="w-full border-2 border-teal-900/50 rounded-xl pl-11 pr-4 py-3 bg-[#0b171c] hover:border-teal-700 focus:border-teal-500 outline-none text-gray-200 text-sm transition-colors"
        />
      </div>

      <div className="flex flex-wrap sm:flex-nowrap gap-4">
        {/* Dropdown Room Tier */}
        <CustomSelect
          label="Loại phòng"
          value={filters.roomTier}
          onChange={(val: string) => updateFilter('roomTier', val)}
          options={[
            { label: "Tất cả", value: "ALL" },
            { label: "STANDARD", value: "STANDARD" },
            { label: "DELUXE", value: "DELUXE" },
            { label: "ROYAL", value: "ROYAL" },
          ]}
        />

        {/* Dropdown Status */}
        <CustomSelect
          label="Trạng thái"
          value={filters.status}
          onChange={(val: string) => updateFilter('status', val)}
          options={[
            { label: "Tất cả", value: "ALL" },
            { label: "Phòng trống", value: "AVAILABLE" },
            { label: "Chờ Check-in", value: "RESERVED" },
            { label: "Đang ở", value: "OCCUPIED" },
            { label: "Cần dọn dẹp", value: "DIRTY" },
          ]}
        />

        {/* Dropdown Pet Type */}
        <CustomSelect
          label="Thú cưng"
          value={filters.petType}
          onChange={(val: string) => updateFilter('petType', val)}
          options={[
            { label: "Tất cả", value: "ALL" },
            { label: "Chó", value: "DOG" },
            { label: "Mèo", value: "CAT" },
          ]}
        />
      </div>
    </div>
  );
}
