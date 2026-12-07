import React from "react";
import { FaStethoscope, FaCut, FaSyringe, FaPaw } from "react-icons/fa";

export function serviceMapper(type: string) {
  switch (type) {
    case "MEDICAL":
      return (
        <span className="flex items-center gap-1">
          <FaStethoscope className="text-[#0d9488]" /> Khám bệnh
        </span>
      );
    case "GROOMING":
      return (
        <span className="flex items-center gap-1">
          <FaCut className="text-amber-500" /> Làm đẹp
        </span>
      );
    case "VACCINE":
      return (
        <span className="flex items-center gap-1">
          <FaSyringe className="text-blue-500" /> Tiêm phòng
        </span>
      );
    default:
      return (
        <span className="flex items-center gap-1">
          <FaPaw className="text-gray-400" /> Dịch vụ khác
        </span>
      );
  }
}

export function statusMapper(status: string) {
  switch (status) {
    case "PENDING":
      return (
        <span className="px-3 py-1 text-xs font-bold rounded-md bg-yellow-500/20 text-yellow-500">
          Chờ duyệt
        </span>
      );
    case "CONFIRMED":
      return (
        <span className="px-3 py-1 text-xs font-bold rounded-md bg-blue-500/20 text-blue-400">
          Chờ Check-in
        </span>
      );
    case "CHECKED_IN":
      return (
        <span className="px-3 py-1 text-xs font-bold rounded-md bg-orange-500/20 text-orange-500">
          Đang chờ khám
        </span>
      );
    case "IN_PROGRESS":
      return (
        <span className="px-3 py-1 text-xs font-bold rounded-md bg-[#0d9488]/20 text-[#0d9488]">
          Đang thực hiện
        </span>
      );
    case "COMPLETED":
      return (
        <span className="px-3 py-1 text-xs font-bold rounded-md bg-green-500/20 text-green-400">
          Hoàn thành
        </span>
      );
    case "CANCELED":
      return (
        <span className="px-3 py-1 text-xs font-bold rounded-md bg-red-500/20 text-red-500">
          Đã hủy
        </span>
      );
    default:
      return (
        <span className="px-3 py-1 text-xs font-bold rounded-md bg-gray-600/40 text-gray-400">
          {status}
        </span>
      );
  }
}
