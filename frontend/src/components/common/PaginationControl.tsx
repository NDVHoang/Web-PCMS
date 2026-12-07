"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationControlProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  total?: number;
  startRecord?: number;
  endRecord?: number;
  recordLabel?: string;
  limit?: number;
  onLimitChange?: (limit: number) => void;
  className?: string;
}

export default function PaginationControl({
  currentPage,
  totalPages,
  onPageChange,
  total,
  startRecord,
  endRecord,
  recordLabel = "bản ghi",
  limit,
  onLimitChange,
  className = "",
}: PaginationControlProps) {
  if (totalPages <= 1 && total === 0) return null;

  return (
    <div className={`py-2 px-5 bg-gray-50 dark:bg-secondary-dark border border-gray-100 dark: border-neutral-dark flex flex-col sm:flex-row items-center justify-between gap-4 rounded-3xl shadow-sm ${className}`}>
      <div className="flex flex-col sm:flex-row items-center gap-4 text-sm text-gray-500 dark:text-gray-400 font-medium w-full sm:w-auto">
        {limit !== undefined && onLimitChange !== undefined && (
          <div className="flex items-center gap-2">
            <span>Hiển thị</span>
            <select
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-main transition-colors text-gray-900 dark:text-white cursor-pointer"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
            <span>trên trang</span>
          </div>
        )}
        
        {limit !== undefined && onLimitChange !== undefined && total !== undefined && (
          <div className="hidden sm:block h-4 w-px bg-gray-300 dark:bg-gray-700"></div>
        )}
        
        {total !== undefined && startRecord !== undefined && endRecord !== undefined && (
          <div>
            Hiển thị <span className="text-gray-900 dark:text-white font-bold">{startRecord} - {endRecord}</span> {recordLabel} trên tổng số <span className="text-gray-900 dark:text-white font-bold">{total}</span>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400 disabled:opacity-50 transition-all active:scale-95"
          title="Trang trước"
        >
          <ChevronLeft className="size-4" />
        </button>

        <div className="flex items-center px-4 bg-white dark:bg-gray-800 rounded-xl text-sm font-bold border border-gray-200 dark:border-gray-700 shadow-sm">
          <span className="text-gray-900 dark:text-white">{currentPage}</span>
          <span className="text-gray-400 mx-1.5">/</span>
          <span className="text-gray-500">{totalPages || 1}</span>
        </div>

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400 disabled:opacity-50 transition-all active:scale-95"
          title="Trang tiếp"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
