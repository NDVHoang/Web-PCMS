"use client";

import { useSidebar } from "@/context/SidebarContext";
import UserPill from "./UserPill";
import Link from "next/link";
import {
  FaHome,
  FaShoppingCart,
  FaSignOutAlt,
  FaUser,
  FaUsers,
  FaPills,
  FaStar,
  FaClipboardList,
  FaStethoscope,
  FaHospital,
  FaFileAlt,
} from "react-icons/fa";
import { GiDogHouse } from "react-icons/gi";
import { FaCalendarDays } from "react-icons/fa6";
import { MdHomeRepairService, MdOutlineDashboardCustomize } from "react-icons/md";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Cookies from "js-cookie";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import { authService } from "@/services/auth.service";

export default function Sidebar() {
  const { isOpen, close } = useSidebar();
  const { user, isAuthenticated, logout: storeLogout } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const getLinkClass = (href: string) => {
    const isActive = pathname === href || (href !== '/' && !href.startsWith('/#') && pathname.startsWith(href));
    return `flex pl-8 py-5 transition-transform hover:translate-x-2 items-center rounded-3xl ${
      isActive 
        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border-l-4 border-emerald-500" 
        : "text-gray-700 dark:text-gray-300 dark:hover:bg-primary-dark hover:bg-primary-light"
    }`;
  };

  const getDashboardLink = () => {
    switch (user?.role) {
      case "ADMIN": return "/admin/dashboard";
      case "OWNER": return "/owner/dashboard";
      case "DOCTOR": return "/doctor/dashboard";
      case "STAFF": return "/staff/dashboard";
      default: return "/dashboard";
    }
  };
  const dashboardLink = getDashboardLink();

  const handleLogout = async () => {
    setLoading(true);
    try {
      await authService.logout();
    } catch {
      // Ignore — we clear local state regardless
    } finally {
      Cookies.remove("accessToken", { path: "/" });
      Cookies.remove("refreshToken", { path: "/" });
      storeLogout();
      setLoading(false);
      close();
      toast.success("Đã đăng xuất thành công");
      router.replace("/");
    }
  };

  const handleClose = () => {
    close();
  };

  return (
    <>
      {/* OVERLAY */}
      <div
        className={[
          "  bg-black/50 xl:bg-black/30 transition-opacity duration-300 overflow-hidden ",
          isOpen ? "opacity-100 z-40 fixed inset-0 " : "opacity-0 z-0",
        ].join(" ")}
        onClick={handleClose}
      ></div>

      {/* The sidebar */}
      <div
        className={[
          "fixed bg-secondary-light top-0 right-0 z-50 min-w-[30dvh] shadow-xl dark:bg-secondary-dark back  h-full transform transition-transform  duration-300 ease-in-out ",
          isOpen ? "translate-x-0" : "translate-x-full",
        ].join(" ")}
      >
        {/* header */}
        <div className="flex justify-between border-b-2 shadow-lg rounded-xl border-background-light dark:border-neutral-dark p-6 px-8  ">
          <div className="font-display font-bold text-3xl hover:scale-150 transition-transform">
            MENU
          </div>
          <div
            className="font-display font-bold text-3xl cursor-pointer hover:scale-150 transition-transform "
            onClick={handleClose}
          >
            X
          </div>
        </div>
        {loading ? (
          <div className="w-5 h-5 my-10 mx-auto rounded-full border border-t-transparent animate-spin"></div>
        ) : (
          <div className="p-6 flex items-center justify-center border-background-light dark:border-neutral-dark">
            <UserPill />
          </div>
        )}

        {/* items */}
        <nav className=" border-b-2 border-t-2 rounded-3xl border-background-light flex flex-col justify-between dark:border-neutral-dark">
         

          {/* Dynamic Dashboard cho mọi user đã đăng nhập */}
          {isAuthenticated && (
            <Link
              href={dashboardLink}
              onClick={handleClose}
              className={getLinkClass(dashboardLink)}
            >
              <MdOutlineDashboardCustomize className="w-5 h-5 mr-3" />
              <span>Dashboard</span>
            </Link>
          )}

          {/* Quản lý thú cưng hệ thống cho STAFF & ADMIN */}
          {isAuthenticated && (user?.role === "STAFF" || user?.role === "ADMIN") && (
            <Link
              href="/staff/pets"
              onClick={handleClose}
              className={getLinkClass("/staff/pets")}
            >
              <GiDogHouse className="w-5 h-5 mr-3" />
              <span>Quản lý thú cưng</span>
            </Link>
          )}

          {/* Menu của ADMIN */}
          {isAuthenticated && user?.role === "ADMIN" && (
            
            <>
             <Link
            href="/admin/spa"
            onClick={handleClose}
            className={getLinkClass("/admin/spa")}
          >
            <MdHomeRepairService className="w-5 h-5 mr-3 " />
            <span>Dịch vụ Spa</span>
          </Link>
              <Link
                href="/admin/users"
                onClick={handleClose}
                className={getLinkClass("/admin/users")}
              >
                <FaUsers className="w-5 h-5 mr-3" />
                <span>Người dùng</span>
              </Link>
              <Link
                href="/admin/medications"
                onClick={handleClose}
                className={getLinkClass("/admin/medications")}
              >
                <FaPills className="w-5 h-5 mr-3" />
                <span>Dược phẩm</span>
              </Link>
              <Link
                href="/admin/inventory"
                onClick={handleClose}
                className={getLinkClass("/admin/inventory")}
              >
                <FaClipboardList className="w-5 h-5 mr-3" />
                <span>Kho hàng</span>
              </Link>
              <Link
                href="/admin/appointments"
                onClick={handleClose}
                className={getLinkClass("/admin/appointments")}
              >
                <FaStethoscope className="w-5 h-5 mr-3" />
                <span>Lịch hẹn</span>
              </Link>
              <Link
                href="/admin/leave-requests"
                onClick={handleClose}
                className={getLinkClass("/admin/leave-requests")}
              >
                <FaCalendarDays className="w-5 h-5 mr-3" />
                <span>Nghỉ phép</span>
              </Link>
              <Link
                href="/admin/reviews"
                onClick={handleClose}
                className={getLinkClass("/admin/reviews")}
              >
                <FaStar className="w-5 h-5 mr-3" />
                <span>Đánh giá</span>
              </Link>

              <Link
                href="/admin/audit-logs"
                onClick={handleClose}
                className={getLinkClass("/admin/audit-logs")}
              >
                <FaClipboardList className="w-5 h-5 mr-3" />
                <span>Nhật ký</span>
              </Link>
              <Link
                href="/admin/payments"
                onClick={handleClose}
                className={getLinkClass("/admin/payments")}
              >
                <FaShoppingCart className="w-5 h-5 mr-3" />
                <span>Thanh toán</span>
              </Link>
            </>
          )}

          {/* Nếu là OWNER thì hiện menu của Owner */}
          {isAuthenticated && user?.role === "OWNER" && (
            <>
              <Link
                href="/owner/pets"
                onClick={handleClose}
                className={getLinkClass("/owner/pets")}
              >
                <GiDogHouse className="w-5 h-5 mr-3" />
                <span>Thú cưng của tôi</span>
              </Link>
              <Link
                href="/owner/appointments"
                onClick={handleClose}
                className={getLinkClass("/owner/appointments")}
              >
                <FaCalendarDays className="w-5 h-5 mr-3" />
                <span>Lịch hẹn</span>
              </Link>
              <Link
                href="/owner/payments"
                onClick={handleClose}
                className={getLinkClass("/owner/payments")}
              >
                <FaShoppingCart className="w-5 h-5 mr-3" />
                <span>Thanh toán</span>
              </Link>
              <Link
                href="/owner/reviews"
                onClick={handleClose}
                className={getLinkClass("/owner/reviews")}
              >
                <FaStar className="w-5 h-5 mr-3" />
                <span>Đánh giá dịch vụ</span>
              </Link>
            </>
          )}

          {/* Menu của STAFF */}
          {isAuthenticated && user?.role === "STAFF" && (
            <>
              <Link
                href="/staff/appointments"
                onClick={handleClose}
                className={getLinkClass("/staff/appointments")}
              >
                <FaCalendarDays className="w-5 h-5 mr-3" />
                <span>Lịch hẹn & Check-in</span>
              </Link>
              <Link
                href="/staff/boarding"
                onClick={handleClose}
                className={getLinkClass("/staff/boarding")}
              >
                <GiDogHouse className="w-5 h-5 mr-3" />
                <span>Lưu chuồng</span>
              </Link>

              <Link
                href="/staff/inventory"
                onClick={handleClose}
                className={getLinkClass("/staff/inventory")}
              >
                <FaClipboardList className="w-5 h-5 mr-3" />
                <span>Kho</span>
              </Link>
              <Link
                href="/staff/payments"
                onClick={handleClose}
                className={getLinkClass("/staff/payments")}
              >
                <FaShoppingCart className="w-5 h-5 mr-3" />
                <span>Thu ngân</span>
              </Link>
              <Link
                href="/staff/leave"
                onClick={handleClose}
                className={getLinkClass("/staff/leave")}
              >
                <FaCalendarDays className="w-5 h-5 mr-3" />
                <span>Nghỉ phép</span>
              </Link>
            </>
          )}

          {/* Menu của DOCTOR */}
          {isAuthenticated && user?.role === "DOCTOR" && (
            <>
              <Link
                href="/doctor/queue"
                onClick={handleClose}
                className={getLinkClass("/doctor/queue")}
              >
                <FaStethoscope className="w-5 h-5 mr-3" />
                <span>Hàng đợi khám</span>
              </Link>
              <Link
                href="/doctor/medical-records"
                onClick={handleClose}
                className={getLinkClass("/doctor/medical-records")}
              >
                <FaFileAlt className="w-5 h-5 mr-3" />
                <span>Sổ Y bạ</span>
              </Link>
              <Link
                href="/doctor/schedule"
                onClick={handleClose}
                className={getLinkClass("/doctor/schedule")}
              >
                <FaCalendarDays className="w-5 h-5 mr-3" />
                <span>Lịch biểu / Nghỉ phép</span>
              </Link>
            </>
          )}

         
        </nav>

        <div>
          {/* Đăng xuất — chỉ hiện khi đã đăng nhập */}
          {isAuthenticated && (
            <div
              onClick={handleLogout}
              className="mb-3 mt-1 p-5 flex transition-transform hover:translate-x-2 items-center text-red-600 hover:animate-pulse dark:hover:bg-primary-dark hover:bg-primary-light rounded-3xl cursor-pointer"
            >
              <FaSignOutAlt className="w-5 h-5 mr-3 group-hover:scale-110 transition-transform " />
              <span>Đăng xuất</span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
