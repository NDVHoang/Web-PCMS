"use client";

import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FaPencilAlt } from "react-icons/fa";
import { useAuthStore } from "@/stores/authStore";
import { getImageUrl } from "@/lib/utils";
import UserAvatar from "@/components/common/UserAvatar";

/* ── Role label mapping ── */
const roleLabel: Record<string, string> = {
  OWNER: "Chủ nuôi",
  STAFF: "Nhân viên",
  DOCTOR: "Bác sĩ",
  ADMIN: "Quản trị",
};

const roleBadgeColor: Record<string, string> = {
  OWNER: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  STAFF: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  DOCTOR: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
  ADMIN: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
};

export default function UserPill() {
  const router = useRouter();
  const pathName = usePathname();
  const searchParams = useSearchParams();

  const { user, isAuthenticated } = useAuthStore();
  console.log("user o userpill",user)

  /* ── Chưa đăng nhập → nút Login / Register ── */
  if (!isAuthenticated || !user) {
    return (
      <div className="flex justify-center items-center gap-3 h-full w-full">
        <div
          className="ring-2 rounded-xl dark:hover:bg-neutral-dark dark:text-black dark:bg-background-light dark:ring-white ring-black hover:scale-105 hover:bg-primary-dark transition-all cursor-pointer w-28 text-center p-2 bg-background-dark text-white text-sm font-medium"
          onClick={() => {
            router.push(
              "/auth/login?next=" +
                encodeURIComponent(pathName + "?" + searchParams.toString())
            );
          }}
        >
          Đăng nhập
        </div>
        <div
          className="ring-2 rounded-xl ring-background-dark w-28 text-center p-2 hover:bg-background-light/50 hover:scale-105 transition-all cursor-pointer text-sm font-medium"
          onClick={() => {
            router.push("/auth/register");
          }}
        >
          Đăng kí
        </div>
      </div>
    );
  }

  /* ── Đã đăng nhập → Avatar + Name + Role ── */

  const handleProfileClick = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (user.role === "OWNER") {
      router.push("/owner/profile");
    } else {
      router.push("/me");
    }
  };

  return (
    <div className="relative flex items-center bg-secondary-light dark:bg-secondary-dark pr-3 gap-3 ring-1 ring-black/50 dark:ring-white/30 max-w-[280px] p-2 rounded-full">
      {/* Edit icon — mobile */}
      <FaPencilAlt
        onClick={handleProfileClick}
        className="w-8 h-8 xl:hidden cursor-pointer"
      />

      {/* Avatar */}
      <div className="relative flex-shrink-0 group cursor-pointer" onClick={handleProfileClick}>
        <UserAvatar 
          fullName={user.fullName} 
          photoUrl={user.photoUrl ? user.photoUrl : null} 
          status="ACTIVE" 
          className="w-12 h-12 text-sm" 
        />
        {/* Hover overlay */}
        <div className="absolute inset-0 rounded-full bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>

      {/* Name + Role */}
      <div className="truncate min-w-0 flex-1">
        <h6 className="font-medium text-sm truncate">
          {user.fullName}
        </h6>
        <span
          className={[
            "inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full",
            roleBadgeColor[user.role] || "bg-gray-100 text-gray-600",
          ].join(" ")}
        >
          {roleLabel[user.role] || user.role}
        </span>
      </div>

      {/* Edit overlay — desktop */}
      <div className="absolute max-xl:hidden inset-0 group opacity-0 hover:opacity-100 hover:bg-black/30 rounded-full transition-all duration-300">
        <FaPencilAlt
          onClick={handleProfileClick}
          size={32}
          className="opacity-100 cursor-pointer text-white absolute top-1/2 -translate-y-1/2 right-1/2 translate-x-1/2"
        />
      </div>
    </div>
  );
}
