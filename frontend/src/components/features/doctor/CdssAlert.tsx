"use client";
import React from "react";
import { FaExclamationTriangle } from "react-icons/fa";

interface CdssAlertProps {
  message: string;
  onDismiss: () => void;
}

/**
 * CDSS Alert Banner — màu đỏ đậm theo global.css --color-danger
 * Hiện lên khi có cảnh báo tương tác thuốc / dị ứng
 */
export default function CdssAlert({ message, onDismiss }: CdssAlertProps) {
  return (
    <div
      role="alert"
      className="animate-fade-in flex items-start gap-3 rounded-xl border-2 border-danger bg-danger/10 px-5 py-4 text-danger shadow-lg"
    >
      <FaExclamationTriangle className="mt-0.5 shrink-0 text-xl" />
      <div className="flex-1 text-sm font-semibold leading-snug">{message}</div>
      <button
        onClick={onDismiss}
        className="shrink-0 text-danger/60 hover:text-danger transition-colors text-lg leading-none"
        aria-label="Đóng cảnh báo"
      >
        ✕
      </button>
    </div>
  );
}
