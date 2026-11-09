"use client";

import { useEffect, useState, useRef } from "react";
import { FaBell, FaCheckCircle, FaCircle } from "react-icons/fa";
import { useAuthStore } from "@/stores/authStore";
import api from "@/lib/api";

interface NotificationItem {
  _id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  type: string;
}

export default function NotificationBell() {
  const { isAuthenticated, user } = useAuthStore();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Lấy dữ liệu thông báo
  const fetchNotifications = async () => {
    try {
      const res = await api.get("/notifications", { params: { limit: 10 } });
      const items = res.data?.data?.items || [];
      setNotifications(items);
      setUnreadCount(items.filter((n: NotificationItem) => !n.isRead).length);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user) {
      fetchNotifications();
      // Optional: Polling every 1 minute
      const interval = setInterval(fetchNotifications, 60000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, user]);

  // Click ra ngoài để đóng dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Đánh dấu đã đọc
  const handleRead = async (id: string, isRead: boolean) => {
    if (isRead) return; // Nếu đọc rồi thì bỏ qua
    try {
      await api.patch(`/notifications/${id}/read`);
      // Cập nhật state nội bộ để UI phản hồi ngay lập tức
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error("Failed to mark as read:", err);
    }
  };

  if (!isAuthenticated || !user) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Icon chuông */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-3 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors flex items-center justify-center text-primary-dark dark:text-primary-light"
      >
        <FaBell className="w-6 h-6" />
        {unreadCount > 0 && (
          <span className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-neutral-dark">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-neutral-800 rounded-2xl shadow-xl border border-black/5 dark:border-white/10 overflow-hidden z-[100] transform origin-top-right transition-all">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-black/20">
            <h3 className="font-bold text-gray-800 dark:text-gray-100">Thông báo</h3>
            <span className="text-xs bg-primary-dark/10 text-primary-dark dark:bg-primary-light/10 dark:text-primary-light px-2 py-1 rounded-full font-semibold">
              {unreadCount} mới
            </span>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-gray-500 dark:text-gray-400 text-sm">
                Bạn không có thông báo nào.
              </div>
            ) : (
              <div className="flex flex-col">
                {notifications.map((n) => (
                  <div
                    key={n._id}
                    onClick={() => handleRead(n._id, n.isRead)}
                    className={`p-4 cursor-pointer border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors flex gap-3 ${
                      !n.isRead ? "bg-blue-50/50 dark:bg-blue-900/10" : ""
                    }`}
                  >
                    <div className="flex-shrink-0 mt-1">
                      {!n.isRead ? (
                        <FaCircle className="text-primary-dark dark:text-primary-light w-2 h-2" />
                      ) : (
                        <FaCheckCircle className="text-gray-300 dark:text-gray-600 w-3 h-3" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p
                        className={`text-sm ${
                          !n.isRead
                            ? "font-bold text-gray-900 dark:text-white"
                            : "font-medium text-gray-600 dark:text-gray-300"
                        }`}
                      >
                        {n.title}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                        {n.body}
                      </p>
                      <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-2">
                        {new Date(n.createdAt).toLocaleString("vi-VN")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div className="p-2 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-black/10 text-center">
            <button
              onClick={() => setIsOpen(false)}
              className="text-xs text-gray-500 hover:text-primary-dark transition-colors font-medium"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
