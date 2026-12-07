"use client";

import { LayoutGrid, List } from "lucide-react";

export type ViewMode = "LIST" | "GRID";

interface LayoutToggleProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}

export default function LayoutToggle({ viewMode, onViewModeChange }: LayoutToggleProps) {
  return (
    <div className="flex bg-[#0b241e] border border-emerald-900/30 rounded-xl p-1 shadow-inner h-11 shrink-0">
      <button
        onClick={() => onViewModeChange("LIST")}
        className={`flex items-center justify-center w-12 h-full rounded-lg transition-all ${
          viewMode === "LIST"
            ? "bg-emerald-600 text-white shadow-sm"
            : "text-emerald-500/60 hover:text-emerald-400 hover:bg-emerald-950/50"
        }`}
        title="Hiển thị dạng Danh sách"
      >
        <List className="size-5" />
      </button>
      <button
        onClick={() => onViewModeChange("GRID")}
        className={`flex items-center justify-center w-12 h-full rounded-lg transition-all ${
          viewMode === "GRID"
            ? "bg-emerald-600 text-white shadow-sm"
            : "text-emerald-500/60 hover:text-emerald-400 hover:bg-emerald-950/50"
        }`}
        title="Hiển thị dạng Lưới"
      >
        <LayoutGrid className="size-5" />
      </button>
    </div>
  );
}
