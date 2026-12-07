"use client";
import Link from "next/link";

import { useState } from "react";
import { MdKeyboardArrowRight } from "react-icons/md";

export default function AdminSidebar() {

  const [open, setOpen] = useState(false);
  return (
    <>
      {" "}
      {!open && (
        <>
          <div
            className="fixed ml-2 bottom-1/2 hover:scale-105 will-change-transform cursor-pointer ring-black  transition-transform ring-transparent hover:ring-2 dark:ring-white rounded-full"
            onClick={() => setOpen(true)}
          >
            <MdKeyboardArrowRight size={40} />
          </div>
        </>
      )}
      {open && (
        <div
          className="fixed z-30 inset-0"
          onClick={() => {
            setOpen(false);
          }}
        />
      )}
      <aside
        className={[
          !open ? "-translate-x-[calc(100%)]" : "translate-x-0",
          "fixed left-0 bottom-1/2 z-30  transition-transform duration-300 will-change-transform  w-64 rounded-e-3xl border-r border-black/10 dark:border-white/10 bg-white/90 dark:bg-white/5 backdrop-blur px-4 py-6",
        ].join(" ")}
      >
        <div className="mb-6 px-2 flex justify-between items-center">
          <div>
            {" "}
            <h2 className="text-lg font-semibold">Bảng điều khiển</h2>
            <p className="text-xs text-black/60 dark:text-white/60">
              Quản trị hệ thống
            </p>
          </div>
        </div>

        <nav className="space-y-1">
          {/* Appointments luôn hiện */}
          <Link
            href="/dashboard"
            className="block rounded-xl px-3 py-2 text-sm hover:bg-black/5 dark:hover:bg-white/10 border border-transparent hover:border-black/10 dark:hover:border-white/10"
          >
            Lịch hẹn
          </Link>

        </nav>
      </aside>
    </>
  );
}
