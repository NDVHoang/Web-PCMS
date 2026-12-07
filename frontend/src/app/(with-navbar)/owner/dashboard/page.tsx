"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  PawPrint,
  Calendar,
  Plus,
  AlertCircle,
  Clock,
  Stethoscope,
  Scissors,
  Home,
} from "lucide-react";

import { useAuthStore } from "@/stores/authStore";
import api from "@/lib/api";
import { boardingService } from "@/services/boarding.service";

/* ═══════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════ */
interface PetItem {
  id: string;
  name: string;
  species: string;
  breed?: string;
  gender: string;
  weightKg?: number;
  photoUrl?: string;
  status: string;
}

interface AppointmentItem {
  id: string;
  petId: string;
  appointmentType: "MEDICAL" | "GROOMING" | "BOARDING";
  scheduledAt: string;
  estimatedDurationMinutes: number;
  status: string;
  qrCode?: string;
}

/* ═══════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════ */
const speciesEmoji: Record<string, string> = {
  DOG: "🐶",
  CAT: "🐱",
  BIRD: "🐦",
  RABBIT: "🐰",
  HAMSTER: "🐹",
  FISH: "🐠",
  REPTILE: "🦎",
  OTHER: "🐾",
};

const speciesLabel: Record<string, string> = {
  DOG: "Chó",
  CAT: "Mèo",
  BIRD: "Chim",
  RABBIT: "Thỏ",
  HAMSTER: "Hamster",
  FISH: "Cá",
  REPTILE: "Bò sát",
  OTHER: "Khác",
};

const statusLabel: Record<string, { text: string; color: string }> = {
  SCHEDULED: {
    text: "Đã lên lịch",
    color:
      "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  },
  CHECKED_IN: {
    text: "Đã check-in",
    color:
      "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
  },
  IN_PROGRESS: {
    text: "Đang thực hiện",
    color:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  },
  COMPLETED: {
    text: "Hoàn thành",
    color:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  },
  CANCELLED: {
    text: "Đã hủy",
    color: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  },
  NO_SHOW: {
    text: "Vắng mặt",
    color:
      "bg-gray-100 text-gray-600 dark:bg-gray-800/40 dark:text-gray-400",
  },
};

const typeIcon: Record<string, React.ReactNode> = {
  MEDICAL: <Stethoscope className="size-4" />,
  GROOMING: <Scissors className="size-4" />,
  BOARDING: <Home className="size-4" />,
};

const typeLabel: Record<string, string> = {
  MEDICAL: "Khám bệnh",
  GROOMING: "Làm đẹp / Spa",
  BOARDING: "Lưu trú",
};

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("vi-VN", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const FALLBACK_IMG = "/images/icons/ZOZO-cat.png";

/* ═══════════════════════════════════════════════════
   Skeleton Components
   ═══════════════════════════════════════════════════ */
function PetCardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl overflow-hidden bg-white dark:bg-white/5 border border-black/5 dark:border-white/10 shadow">
      <div className="aspect-square bg-gray-200 dark:bg-gray-700" />
      <div className="p-4 space-y-3">
        <div className="h-5 w-3/4 rounded-full bg-gray-200 dark:bg-gray-700" />
        <div className="h-4 w-1/2 rounded-full bg-gray-200 dark:bg-gray-700" />
        <div className="flex gap-2">
          <div className="h-5 w-14 rounded-full bg-gray-200 dark:bg-gray-700" />
        </div>
      </div>
    </div>
  );
}

function AppointmentSkeleton() {
  return (
    <div className="animate-pulse flex items-center gap-4 p-4 rounded-2xl bg-white dark:bg-white/5 border border-black/5 dark:border-white/10">
      <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-1/3 rounded-full bg-gray-200 dark:bg-gray-700" />
        <div className="h-3 w-2/3 rounded-full bg-gray-200 dark:bg-gray-700" />
      </div>
      <div className="h-6 w-20 rounded-full bg-gray-200 dark:bg-gray-700" />
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════ */
export default function OwnerDashboard() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();

  const [pets, setPets] = useState<PetItem[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [petsLoading, setPetsLoading] = useState(true);
  const [aptsLoading, setAptsLoading] = useState(true);
  const [petsError, setPetsError] = useState<string | null>(null);
  const [aptsError, setAptsError] = useState<string | null>(null);

  /* ── Route Guard ── */
  useEffect(() => {
    if (!isAuthenticated || !user) {
      router.replace("/auth/login");
      return;
    }
    if (user.role !== "OWNER") {
      router.replace("/admin");
      return;
    }
  }, [isAuthenticated, user, router]);

  /* ── Data Fetching ── */
  useEffect(() => {
    if (!isAuthenticated || !user || user.role !== "OWNER") return;

    const fetchData = async () => {
      const petsPromise = api
        .get("/pets", { params: { limit: 20 } })
        .then((res) => {
          const items = res.data?.data?.items ?? [];
          setPets(items);
        })
        .catch(() => setPetsError("Không thể tải danh sách thú cưng."))
        .finally(() => setPetsLoading(false));

      const aptsPromise = api
        .get("/appointments", {
          params: { limit: 10, status: "SCHEDULED" }, // Ghi chú: API backend dùng SCHEDULED thay vì pending/confirmed
        })
        .then((res) => res.data?.data?.items ?? []);

      const boardingsPromise = boardingService.getMyBoardings()
        .then((items) => items.filter(b => b.status === "CONFIRMED").map(b => ({
          id: b._id,
          petId: b.petId,
          appointmentType: "BOARDING" as any,
          scheduledAt: b.checkIn,
          estimatedDurationMinutes: 0,
          status: "SCHEDULED",
        })))
        .catch(() => []);

      Promise.all([petsPromise, aptsPromise, boardingsPromise])
        .then(([_, aptItems, boardingItems]) => {
          const combined = [...aptItems, ...boardingItems];
          combined.sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
          setAppointments(combined.slice(0, 10)); // Lấy 10 lịch gần nhất
        })
        .catch(() => setAptsError("Không thể tải lịch hẹn."))
        .finally(() => setAptsLoading(false));
    };

    fetchData();
  }, [isAuthenticated, user]);

  /* ── Guard render ── */
  if (!isAuthenticated || !user || user.role !== "OWNER") {
    return null;
  }

  /* ═══════════════════════════════════════════════════
     Render
     ═══════════════════════════════════════════════════ */
  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ── Header ── */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h1 className="text-3xl md:text-4xl font-bold text-primary-dark dark:text-primary-light">
          Chào mừng trở lại, {user.fullName} 👋
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400 text-lg">
          Dưới đây là tổng quan về các bé thú cưng và lịch trình của bạn.
        </p>

        {/* Quick stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-6">
          <StatCard
            icon={<PawPrint className="size-5" />}
            label="Thú cưng"
            value={petsLoading ? "..." : String(pets.length)}
            color="from-blue-500 to-cyan-400"
          />
          <StatCard
            icon={<Calendar className="size-5" />}
            label="Lịch hẹn sắp tới"
            value={aptsLoading ? "..." : String(appointments.length)}
            color="from-violet-500 to-purple-400"
          />
          <StatCard
            icon={<Stethoscope className="size-5" />}
            label="Khám bệnh"
            value={
              aptsLoading
                ? "..."
                : String(
                    appointments.filter((a) => a.appointmentType === "MEDICAL")
                      .length
                  )
            }
            color="from-emerald-500 to-green-400"
          />
          <StatCard
            icon={<Scissors className="size-5" />}
            label="Làm đẹp"
            value={
              aptsLoading
                ? "..."
                : String(
                    appointments.filter(
                      (a) => a.appointmentType === "GROOMING"
                    ).length
                  )
            }
            color="from-orange-500 to-amber-400"
          />
          <StatCard
            icon={<Home className="size-5" />}
            label="Lưu trú"
            value={
              aptsLoading
                ? "..."
                : String(
                    appointments.filter(
                      (a) => a.appointmentType === "BOARDING"
                    ).length
                  )
            }
            color="from-pink-500 to-rose-400"
          />
        </div>
      </motion.section>

      {/* ── My Pets ── */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15 }}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <PawPrint className="size-6 text-primary-dark dark:text-primary-light" />
            Thú cưng của tôi
          </h2>
          <Link
            href="/owner/pets"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-primary-dark text-white hover:bg-secondary-dark transition-colors"
          >
            Xem tất cả
          </Link>
        </div>

        {/* Loading */}
        {petsLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <PetCardSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Error */}
        {!petsLoading && petsError && (
          <ErrorBox message={petsError} />
        )}

        {/* Empty */}
        {!petsLoading && !petsError && pets.length === 0 && (
          <EmptyState
            icon={<PawPrint className="size-14 opacity-30" />}
            text="Bạn chưa có bé thú cưng nào."
            actionLabel="Thêm thú cưng ngay"
            actionHref="/owner/pets"
          />
        )}

        {/* Data */}
        {!petsLoading && !petsError && pets.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {pets.slice(0, pets.length > 4 ? 3 : 4).map((pet, i) => (
              <motion.div
                key={pet.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.05 }}
                whileHover={{ y: -4 }}
                onClick={() => router.push(`/owner/pets/${pet.id || (pet as any)._id}`)}
                className="group rounded-2xl overflow-hidden bg-white dark:bg-white/5 border border-black/5 dark:border-white/10 shadow-md hover:shadow-xl transition-shadow flex flex-col cursor-pointer"
              >
                <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-primary-light/10 to-secondary-light/10 dark:from-primary-dark/20 dark:to-secondary-dark/20">
                  <Image
                    src={pet.photoUrl ? (pet.photoUrl.startsWith('http') ? pet.photoUrl : `http://localhost:3001${pet.photoUrl}`) : FALLBACK_IMG}
                    alt={pet.name}
                    unoptimized
                    fill
                    sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw"
                    className="object-cover group-hover:scale-110 transition-transform duration-500"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = FALLBACK_IMG;
                    }}
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/80 dark:bg-black/60 backdrop-blur-sm text-xs font-semibold text-primary-dark dark:text-primary-light">
                    {speciesEmoji[pet.species] || "🐾"}{" "}
                    {speciesLabel[pet.species] || pet.species}
                  </div>
                </div>
                <div className="p-4 space-y-1 flex-1">
                  <h4 className="text-lg font-bold text-primary-dark dark:text-primary-light truncate">
                    {pet.name}
                  </h4>
                  {pet.breed && (
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                      {pet.breed}
                    </p>
                  )}
                  {pet.weightKg != null && (
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                      {pet.weightKg} kg
                    </p>
                  )}
                </div>
              </motion.div>
            ))}
            {pets.length > 4 && (
              <Link 
                href="/owner/pets" 
                className="group rounded-2xl overflow-hidden bg-primary-50 dark:bg-primary-900/10 border-2 border-dashed border-primary-200 dark:border-primary-800 flex flex-col items-center justify-center p-6 hover:bg-primary-100 dark:hover:bg-primary-900/20 transition-colors min-h-[200px]"
              >
                <div className="w-16 h-16 rounded-full bg-primary-100 dark:bg-primary-800 text-primary-main flex items-center justify-center text-xl font-bold mb-3 group-hover:scale-110 transition-transform shadow-inner">
                  +{pets.length - 3}
                </div>
                <span className="font-semibold text-primary-dark dark:text-primary-light">Xem tất cả thú cưng</span>
              </Link>
            )}
          </div>
        )}
      </motion.section>

      {/* ── Upcoming Appointments ── */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Calendar className="size-6 text-primary-dark dark:text-primary-light" />
            Lịch hẹn sắp tới
          </h2>
         
        </div>

        {/* Loading */}
        {aptsLoading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <AppointmentSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Error */}
        {!aptsLoading && aptsError && (
          <ErrorBox message={aptsError} />
        )}

        {/* Empty */}
        {!aptsLoading && !aptsError && appointments.length === 0 && (
          <EmptyState
            icon={<Calendar className="size-14 opacity-30" />}
            text="Bạn chưa có lịch hẹn nào sắp tới."
            actionLabel="Đặt lịch hẹn mới"
            actionHref="/owner/appointments"
          />
        )}

        {/* Data */}
        {!aptsLoading && !aptsError && appointments.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {appointments.slice(0, appointments.length > 4 ? 3 : 4).map((apt, i) => {
              const st = statusLabel[apt.status] || { text: apt.status, color: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400" };
              const date = new Date(apt.scheduledAt);
              
              const isBoarding = apt.appointmentType === "BOARDING";
              const isMedical = apt.appointmentType === "MEDICAL";
              const isGrooming = apt.appointmentType === "GROOMING";
              
              // Lookup info
              const petIdStr = typeof apt.petId === 'object' ? ((apt.petId as any)?.id || (apt.petId as any)?._id) : apt.petId;
              const pet = pets.find(p => (p.id || (p as any)._id) === petIdStr);
              const petName = pet?.name || (apt.petId as any)?.name || "Thú cưng";
              
              return (
                <motion.div
                  key={apt.id || (apt as any)._id}
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="relative overflow-hidden group flex flex-col p-6 rounded-3xl bg-white dark:bg-secondary-dark border border-gray-100 dark:border-neutral-dark shadow-sm hover:shadow-xl transition-all duration-300 min-h-[200px]"
                >
                  {/* Background accent */}
                  <div className={`absolute top-0 right-0 w-32 h-32 opacity-5 dark:opacity-10 rounded-bl-[100px] pointer-events-none ${isMedical ? 'bg-blue-500' : isBoarding ? 'bg-purple-500' : 'bg-pink-500'}`} />

                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <div className={`flex-shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-inner ${isMedical ? 'bg-gradient-to-br from-blue-400 to-blue-600' : isBoarding ? 'bg-gradient-to-br from-purple-400 to-purple-600' : 'bg-gradient-to-br from-pink-400 to-pink-600'}`}>
                        {isMedical ? <Stethoscope className="size-7" /> : isBoarding ? <Home className="size-7" /> : <Scissors className="size-7" />}
                      </div>
                      <div>
                        <h3 className="text-xl font-bold font-display text-gray-900 dark:text-white leading-tight">
                          {isMedical ? "Khám bệnh" : isBoarding ? "Lưu chuồng" : "Spa / Làm đẹp"}
                        </h3>
                        <div className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-primary-main"></span>
                          {petName} {pet?.breed && <span className="text-xs font-normal opacity-75">({pet.breed})</span>}
                        </div>
                      </div>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${st.color} whitespace-nowrap`}>
                      {st.text}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 my-4 p-4 rounded-2xl bg-gray-50 dark:bg-black/20">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Calendar className="size-3.5" /> Ngày Hẹn
                      </span>
                      <span className="text-sm font-bold text-gray-800 dark:text-gray-200">
                        {date.toLocaleDateString("vi-VN")}
                      </span>
                    </div>
                    {!isBoarding && (
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                          <Clock className="size-3.5" /> Giờ Hẹn
                        </span>
                        <span className="text-sm font-bold text-gray-800 dark:text-gray-200">
                          {date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                    )}
                    {isBoarding && (
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                          <Clock className="size-3.5" /> Thời Gian
                        </span>
                        <span className="text-sm font-bold text-gray-800 dark:text-gray-200">
                          Từ 12:00
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-auto pt-2 flex items-center justify-between border-t border-gray-100 dark:border-gray-800/50">
                    <div className="text-sm text-gray-500">
                      {!isBoarding && !isMedical && apt.estimatedDurationMinutes > 0 && (
                        <span className="flex items-center gap-1">
                          <Clock className="size-4" /> Thời lượng: {apt.estimatedDurationMinutes}p
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
            
            {appointments.length > 4 && (
              <Link 
                href="/owner/appointments" 
                className="group flex flex-col items-center justify-center p-6 rounded-3xl bg-primary-50 dark:bg-primary-900/10 border-2 border-dashed border-primary-200 dark:border-primary-800 hover:bg-primary-100 dark:hover:bg-primary-900/20 transition-all duration-300 min-h-[200px]"
              >
                <div className="w-16 h-16 rounded-full bg-primary-100 dark:bg-primary-800 text-primary-main flex items-center justify-center text-xl font-bold mb-3 group-hover:scale-110 transition-transform shadow-inner">
                  +{appointments.length - 3}
                </div>
                <span className="font-semibold text-primary-dark dark:text-primary-light">Xem tất cả lịch hẹn</span>
              </Link>
            )}
          </div>
        )}
      </motion.section>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════ */
function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-white/5 border border-black/5 dark:border-white/10 shadow-sm p-4">
      <div
        className={`absolute -top-4 -right-4 w-16 h-16 rounded-full bg-gradient-to-br ${color} opacity-20 blur-xl`}
      />
      <div className="relative z-10">
        <div className="text-gray-500 dark:text-gray-400 mb-1">{icon}</div>
        <p className="text-2xl font-bold text-primary-dark dark:text-primary-light">
          {value}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          {label}
        </p>
      </div>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-red-200 dark:border-red-800/30 bg-red-50 dark:bg-red-900/10 p-5 text-red-600 dark:text-red-400">
      <AlertCircle className="size-5 flex-shrink-0" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

function EmptyState({
  icon,
  text,
  actionLabel,
  actionHref,
}: {
  icon: React.ReactNode;
  text: string;
  actionLabel: string;
  actionHref: string;
}) {
  return (
    <div className="text-center py-14 rounded-2xl border-2 border-dashed border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
      <div className="flex justify-center mb-4 text-gray-400 dark:text-gray-500">
        {icon}
      </div>
      <p className="text-gray-500 dark:text-gray-400 mb-4">{text}</p>
      <Link
        href={actionHref}
        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary-dark text-white hover:bg-secondary-dark transition-colors"
      >
        <Plus className="size-4" />
        {actionLabel}
      </Link>
    </div>
  );
}
