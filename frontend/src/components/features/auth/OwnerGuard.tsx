"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";

export default function OwnerGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) {
      if (!isAuthenticated || !user || user.role !== "OWNER") {
        router.replace("/auth/login");
      }
    }
  }, [mounted, isAuthenticated, user, router]);

  if (!mounted) {
    return (
      <div className="flex h-[80vh] w-full items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-dark border-t-transparent dark:border-primary-light dark:border-t-transparent"></div>
      </div>
    );
  }

  if (!isAuthenticated || !user || user.role !== "OWNER") {
    return null; 
  }

  return <>{children}</>;
}
