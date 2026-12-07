"use client";

import { useEffect, useRef } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/authStore";

export default function BootstrapAuth() {
  const { token, setUser, logout } = useAuthStore();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    (async () => {
      try {
        if (!token) return;
        // Lấy lại thông tin user mới nhất nếu đang có token
        const res = await api.get("/users/me");
        const data = res.data.data;
        setUser({
          ...data,
          photoUrl: data.photoUrl || data.avatar || null,
        });
      } catch (e: any) {
        if (e.response?.status === 401) {
          logout();
          toast.error("Phiên đăng nhập đã hết hạn");
        }
      }
    })();
  }, [token, setUser, logout]);

  return null; // component bootstrap, không render gì
}
