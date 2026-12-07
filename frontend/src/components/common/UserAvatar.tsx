"use client";

import { getImageUrl } from "@/lib/utils";
import React from "react";

// ─── Types ───
interface UserAvatarProps {
  fullName?: string | null;
  photoUrl?: string | null;
  status?: "ACTIVE" | "LOCKED" | "DEACTIVATED" | "ONLINE" | "OFFLINE" | string;
  className?: string; // Override kích thước, VD: 'w-11 h-11 text-base'
}

// ─── Bảng màu Jewel-tone deterministic ───
const bgPalette = [
  "bg-purple-600",
  "bg-indigo-600",
  "bg-emerald-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-cyan-600",
  "bg-pink-600",
  "bg-teal-600",
];

// ─── Thuật toán trích xuất Initials chuẩn Tiếng Việt ───
function getInitials(name?: string | null): string {
  if (!name || !name.trim()) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

// ─── Thuật toán chọn màu nền Deterministic (ASCII hash) ───
function getColorIndex(name?: string | null): number {
  if (!name) return 0;
  let sum = 0;
  for (let i = 0; i < name.length; i++) {
    sum += name.charCodeAt(i);
  }
  return sum % bgPalette.length;
}

// ─── Component ───
export default function UserAvatar({ fullName, photoUrl, status, className = "w-10 h-10 text-sm" }: UserAvatarProps) {
  const imageUrl = getImageUrl(photoUrl);
  const initials = getInitials(fullName);
  const colorClass = bgPalette[getColorIndex(fullName)];

  // Xác định màu chấm trạng thái
  let statusDotClass: string | null = null;
  if (status === "ACTIVE" || status === "ONLINE") {
    statusDotClass = "bg-emerald-500";
  } else if (status === "LOCKED" || status === "DEACTIVATED") {
    statusDotClass = "bg-rose-500";
  }

  return (
    <div className={`relative inline-block rounded-full ${className}`}>
      {photoUrl ? (
        <img
          src={imageUrl}
          alt={fullName || "Avatar"}
          className="w-full h-full rounded-full object-cover"
        />
      ) : (
        <div
          className={`${colorClass} w-full h-full rounded-full flex items-center justify-center font-bold text-white tracking-wider`}
        >
          {initials}
        </div>
      )}
      {statusDotClass && (
        <span
          className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-[#0d2b26] ${statusDotClass}`}
        />
      )}
    </div>
  );
}
