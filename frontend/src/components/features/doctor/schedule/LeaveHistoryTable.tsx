"use client";

import React from "react";
import { FaCalendarTimes, FaCheckCircle, FaTimesCircle, FaClock } from "react-icons/fa";

export interface LeaveRequest {
  _id: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
}

interface LeaveHistoryTableProps {
  data: LeaveRequest[];
  loading?: boolean;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

export default function LeaveHistoryTable({ data, loading }: LeaveHistoryTableProps) {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-dark/20 text-primary-dark dark:text-primary-light text-xs font-bold border border-primary-dark/30">
            <FaCheckCircle /> ĐÃ DUYỆT
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-danger/20 text-danger text-xs font-bold border border-danger/30">
            <FaTimesCircle /> TỪ CHỐI
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning/20 text-warning text-xs font-bold border border-warning/30">
            <FaClock /> CHỜ DUYỆT
          </span>
        );
    }
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-secondary-dark/60 border border-neutral-light dark:border-neutral-dark/60 shadow-lg overflow-hidden">
      <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-light dark:border-neutral-dark/60 bg-neutral-light/10 dark:bg-background-dark/30">
        <h2 className="font-bold text-foreground flex items-center gap-2">
          <FaCalendarTimes className="text-primary-dark" />
          Lịch sử xin nghỉ phép
        </h2>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="h-8 w-8 rounded-full border-4 border-primary-dark border-t-transparent animate-spin" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-foreground/40">
          <div className="w-16 h-16 rounded-full bg-neutral-light dark:bg-neutral-dark/50 flex items-center justify-center mb-4">
            <FaCalendarTimes className="text-2xl opacity-50" />
          </div>
          <p className="text-sm font-medium">Chưa có đơn nghỉ phép nào.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-light/40 dark:bg-background-dark/60 text-foreground/50 uppercase text-xs font-bold tracking-wider">
              <tr>
                <th className="px-6 py-4">Ngày tạo</th>
                <th className="px-6 py-4">Từ ngày</th>
                <th className="px-6 py-4">Đến ngày</th>
                <th className="px-6 py-4">Lý do</th>
                <th className="px-6 py-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-light dark:divide-neutral-dark/40">
              {data.map((req) => (
                <tr
                  key={req._id}
                  className="bg-white dark:bg-transparent hover:bg-primary-light/5 dark:hover:bg-primary-dark/10 transition-colors"
                >
                  <td className="px-6 py-4 text-xs text-foreground/60 align-middle">
                    {formatDate(req.createdAt)}
                  </td>
                  <td className="px-6 py-4 font-semibold text-foreground align-middle">
                    {formatDate(req.startDate)}
                  </td>
                  <td className="px-6 py-4 font-semibold text-foreground align-middle">
                    {formatDate(req.endDate)}
                  </td>
                  <td className="px-6 py-4 max-w-[200px] align-middle">
                    <p className="text-sm text-foreground/80 line-clamp-2" title={req.reason}>
                      {req.reason}
                    </p>
                  </td>
                  <td className="px-6 py-4 align-middle">
                    {getStatusBadge(req.status)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
