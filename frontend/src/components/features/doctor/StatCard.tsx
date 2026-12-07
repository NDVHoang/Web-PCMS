"use client";
import React from "react";

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  colorClass: string; // Tailwind bg class using design tokens
  subLabel?: string;
}

export default function StatCard({
  label,
  value,
  icon,
  colorClass,
  subLabel,
}: StatCardProps) {
  return (
    <div
      className={`rounded-2xl p-5 shadow-md flex items-center gap-4 ${colorClass} transition-transform hover:scale-[1.02] duration-200`}
    >
      <div className="text-3xl opacity-80">{icon}</div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider opacity-70">
          {label}
        </p>
        <p className="text-4xl font-extrabold leading-tight">{value}</p>
        {subLabel && (
          <p className="text-xs opacity-60 mt-0.5">{subLabel}</p>
        )}
      </div>
    </div>
  );
}
