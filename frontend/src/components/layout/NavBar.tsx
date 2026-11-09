"use client";
import Link from "next/link";
import ThemeToggle from "../ui/ThemeToggle";
import { useEffect, useRef, useState } from "react";
import UserPill from "./UserPill";
import SidebarBtn from "../ui/SidebarBtn";
import NotificationBell from "./NotificationBell";
import { useSidebar } from "@/context/SidebarContext";
import {
  FaShoppingCart,
  FaChevronUp,
  FaUsers,
  FaFileAlt
} from "react-icons/fa";
import { GiDogHouse } from "react-icons/gi";
import { FaCalendarDays } from "react-icons/fa6";
import { MdHomeRepairService, MdOutlineDashboardCustomize } from "react-icons/md";

import { BiHide } from "react-icons/bi";
import { FaArrowLeft } from "react-icons/fa";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { FaUser } from "react-icons/fa";

export default function NavBar() {
  const { toggle } = useSidebar();
  const [hidden, setHidden] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const lastY = useRef(0);
  const router = useRouter();
  const { isAuthenticated, user } = useAuthStore();
  const iconClass = useRef(
    `transition-transform duration-100 
     xl:min-w-40
    hover:ring
    rounded-3xl
    dark:ring-background-light
    ring-background-dark       
    `
  );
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

  // Algorithm to check scroll y
  useEffect(() => {
    let ticking = false;

    const onScroll = () => {
      if (!ticking) {
        const y = window.scrollY;
        window.requestAnimationFrame(() => {
          const delta = 6;

          const isNearTop = y < 10;
          const goingDown = y - lastY.current > delta;
          const goingUp = lastY.current - y > 3 * delta;

          if (isNearTop) setScrolling(false);
          else setScrolling(true);

          if (goingDown && !isNearTop) setHidden(true);
          else if (isNearTop || goingUp) setHidden(false);

          lastY.current = y;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={[
        " w-full top-0 z-30 sticky mb-5 pointer-events-none",
        "transition-trasnform duration-500",
        "ease-out will-change-transform ",
        hidden ? "-translate-y-[calc(100%+1.5rem)]" : "-translate-y-0  ",
      ].join(" ")}
    >
      <nav className=" container  pt-3  mx-auto  max-w-screen-2xl flex justify-center items-center  ">
        <div className="fixed left-10 translate-y-0 pointer-events-auto">
          <FaArrowLeft
            className="hover:scale-105 transition-transform will-change-transform cursor-pointer"
            onClick={() => {
              router.back();
            }}
            size={24}
          />
        </div>
        <div
          className={[
            "flex  min-w-[250] pointer-events-auto max-h-[52] items-center",
            "justify-between rounded-3xl ",
            "line-height-1  backdrop-blur-2xl  ",
            " duration-400 ",
            scrolling
              ? " ring-1 shadow-lg  ring-black/30 dark:ring-white/30 xl:min-w-[400] bg-primary-light/0"
              : " bg-primary-light dark:bg-primary-dark/50 xl:min-w-[800] ",
          ].join(" ")}
        >
          {/* House icon */}
          {scrolling ? (
            <div
              className={[
                "text-3xl  p-3 font-display flex ",
                iconClass.current,
              ].join(" ")}
              onClick={() => window.scrollTo(0, 0)}
            >
              <FaChevronUp />
            </div>
          ) : (
            <Link
              className={[
                "text-3xl  p-3 font-display flex justify-start  ",
                iconClass.current,
              ].join(" ")}
              href="/"
            >
              <GiDogHouse />
            </Link>
          )}

          {/* dashboard icon */}
          {isAuthenticated === true && (
            <Link
              href={dashboardLink}
              className={[
                " hover:ring p-1 rounded-3xl dark:ring-background-light ring-background-dark",
                " hidden hover:scale-105 min-w-40 ",
                scrolling ? "" : "xl:flex justify-center",
              ].join(" ")}
            >
              <MdOutlineDashboardCustomize className="w-10 h-10  " />
            </Link>
          )}

          {/* hide navbar icon */}
          <div
            onClick={() => setHidden(true)}
            className={[
              iconClass.current,
              "p-2   cursor-pointer ",
              scrolling ? " flex justify-end" : " hidden",
            ].join(" ")}
          >
            <BiHide className="w-8 h-8  " />
          </div>

          {/* Role-specific quick links */}
          {isAuthenticated && user?.role === "OWNER" && (
            <Link
              href="/owner/appointments"
              title="Lịch hẹn"
              className={[
                iconClass.current,
                "p-2 hidden hover:scale-110 transition-none",
                scrolling ? " " : "xl:flex justify-center",
              ].join(" ")}
            >
              <FaCalendarDays className="w-7 h-7 " />
            </Link>
          )}

          {isAuthenticated && user?.role === "DOCTOR" && (
            <Link
              href="/doctor/medical-records"
              title="Sổ y bạ"
              className={[
                iconClass.current,
                "p-2 hidden hover:scale-110 transition-none",
                scrolling ? " " : "xl:flex justify-center",
              ].join(" ")}
            >
              <FaFileAlt className="w-7 h-7 " />
            </Link>
          )}

          {isAuthenticated && user?.role === "STAFF" && (
            <Link
              href="/staff/appointments"
              title="Lịch hẹn & Check-in"
              className={[
                iconClass.current,
                "p-2 hidden hover:scale-110 transition-none",
                scrolling ? " " : "xl:flex justify-center",
              ].join(" ")}
            >
              <FaCalendarDays className="w-7 h-7 " />
            </Link>
          )}

          {isAuthenticated && user?.role === "ADMIN" && (
            <Link
              href="/admin/users"
              title="Người dùng"
              className={[
                iconClass.current,
                "p-2 hidden hover:scale-110 transition-none",
                scrolling ? " " : "xl:flex justify-center",
              ].join(" ")}
            >
              <FaUsers className="w-7 h-7 " />
            </Link>
          )}

          {/* notification bell */}
          {isAuthenticated && (
            <div className={["hidden", scrolling ? " " : "xl:flex items-center justify-end"].join(" ")}>
              <NotificationBell />
            </div>
          )}

          {/* auth buttons for guests */}
          {!isAuthenticated && (
            <div className={["items-center gap-2 px-2 hidden ml-auto", scrolling ? "" : "xl:flex"].join(" ")}>
              <Link href="/auth/login" className="px-4 py-2 text-sm font-bold text-emerald-500 hover:text-emerald-400 hover:bg-emerald-900/20 rounded-full transition-all">
                Đăng nhập
              </Link>
              <Link href="/auth/register" className="px-5 py-2 text-sm font-bold bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-full hover:shadow-lg hover:shadow-emerald-900/40 transition-all hover:scale-105">
                Đăng ký
              </Link>
            </div>
          )}
        </div>

        {/* hamburger icon */}
        <div
          className={[
            "mx-2 pointer-events-auto hover:scale-110",
            scrolling ? " absolute right-0" : " absolute right-0",
          ].join(" ")}
          onClick={() => toggle()}
        >
          <SidebarBtn />
        </div>
      </nav>
    </header>
  );
}
