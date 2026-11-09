"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  Stethoscope, Sparkles, Hotel, ShieldCheck, Camera, HeartPulse,
  ArrowRight, Star, Phone, MapPin, Clock, ChevronRight, Mail,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import UserAvatar from "@/components/common/UserAvatar";
import api from "@/lib/api";

// ─── Animation Variants ───
const fadeUp: any = {
  hidden: { opacity: 0, y: 40 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.12, duration: 0.6, ease: "easeOut" },
  }),
};

// ─── Formatter ───
const vnd = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

// ─── Constants ───
// No mock data anymore

// ═════════════════════════════════════════════════════
// MAIN COMPONENT
// ═════════════════════════════════════════════════════
export default function Home() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [doctors, setDoctors] = useState<any[]>([]);
  const [groomingServices, setGroomingServices] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingGrooming, setLoadingGrooming] = useState(true);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [activeTab, setActiveTab] = useState<"SPA" | "HOTEL">("SPA");

  useEffect(() => {
    // Fetch Doctors
    api.get("/doctors").then(res => {
      const data = res.data?.data || [];
      setDoctors(data.length > 0 ? data.slice(0, 4) : []);
    }).catch(() => setDoctors([])).finally(() => setLoadingDoctors(false));

    // Fetch Grooming Services
    api.get("/grooming-services", { params: { limit: 6 } }).then(res => {
      const items = res.data?.data?.items || res.data?.data || [];
      setGroomingServices(items);
    }).catch(() => setGroomingServices([])).finally(() => setLoadingGrooming(false));

    // Fetch Rooms
    api.get("/rooms/available", { params: { checkIn: new Date().toISOString().split("T")[0], checkOut: new Date(Date.now() + 86400000).toISOString().split("T")[0], petType: "DOG" } }).then(res => {
      setRooms(res.data?.data || []);
    }).catch(() => setRooms([])).finally(() => setLoadingRooms(false));

    // Fetch Public Reviews
    api.get("/reviews/public").then(res => {
      const data = res.data?.data || [];
      setReviews(data);
    }).catch(() => setReviews([])).finally(() => setLoadingReviews(false));
  }, []);

  const handleCTA = () => {
    if (isAuthenticated) router.push("/owner/appointments");
    else router.push("/auth/login");
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="bg-[#060e0c] text-white overflow-hidden">

      {/* ═══════════════ SECTION 1: HERO ═══════════════ */}
      <section className="relative min-h-[92vh] flex items-center justify-center px-4 overflow-hidden">
        {/* BG Glow */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-emerald-600/10 rounded-full blur-[160px] pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-teal-500/8 rounded-full blur-[120px] pointer-events-none" />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-900/40 border border-emerald-700/40 text-emerald-400 text-sm font-semibold mb-8">
            <HeartPulse className="size-4" /> PCMS — Hệ sinh thái #1 Việt Nam
          </motion.div>

          <motion.h1 initial="hidden" animate="visible" variants={fadeUp} custom={1}
            className="text-4xl md:text-6xl lg:text-7xl font-display font-extrabold leading-tight tracking-tight mb-6">
            Hệ sinh thái Chăm sóc Thú cưng{" "}
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
              Toàn diện & Minh bạch nhất
            </span>
          </motion.h1>

          <motion.p initial="hidden" animate="visible" variants={fadeUp} custom={2}
            className="text-lg md:text-xl text-gray-400 max-w-3xl mx-auto mb-10 leading-relaxed">
            Từ Khám chữa bệnh chuyên sâu, Spa tạo kiểu thời thượng đến Khách sạn 5 sao có nhật ký hình ảnh hằng ngày. Tất cả trong một nền tảng.
          </motion.p>

          <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={3}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <button onClick={handleCTA}
              className="group relative px-8 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-2xl font-bold text-lg shadow-lg shadow-emerald-900/40 hover:shadow-emerald-800/60 transition-all hover:scale-105 active:scale-95 flex items-center gap-2">
              Đặt lịch ngay <ArrowRight className="size-5 group-hover:translate-x-1 transition-transform" />
            </button>
            <button onClick={() => scrollToSection("pricing")}
              className="px-8 py-4 rounded-2xl font-bold text-lg border-2 border-emerald-700/50 text-emerald-400 hover:bg-emerald-900/20 transition-all hover:scale-105 active:scale-95 flex items-center gap-2">
              Khám phá Bảng giá <ChevronRight className="size-5" />
            </button>
          </motion.div>

          {/* Trust Badges */}
          <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={4}
            className="flex flex-wrap justify-center gap-6 md:gap-10 text-sm text-gray-500">
            <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-emerald-500" /> <span>100% Bác sĩ có chứng chỉ</span></div>
            <div className="flex items-center gap-2"><Camera className="size-5 text-emerald-500" /> <span>Cập nhật ảnh hằng ngày</span></div>
            <div className="flex items-center gap-2"><Phone className="size-5 text-emerald-500" /> <span>Hỗ trợ khẩn cấp 24/7</span></div>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════ SECTION 2: BA TRỤ CỘT ═══════════════ */}
      <section className="max-w-6xl mx-auto px-4 py-20 md:py-28">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0} className="text-center mb-16">
          <h2 className="text-3xl md:text-5xl font-display font-extrabold mb-4">Ba trụ cột Dịch vụ</h2>
          <p className="text-gray-400 max-w-2xl mx-auto">Mỗi dịch vụ được thiết kế chuyên biệt, vận hành bởi đội ngũ chuyên gia hàng đầu.</p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {[
            { icon: <Stethoscope className="size-8" />, title: "Khám Bệnh Chuyên Sâu", tag: "MEDICAL", color: "from-blue-600 to-indigo-700", desc: "Chẩn đoán chính xác, xét nghiệm tại chỗ, lưu trữ bệnh án điện tử trọn đời. Đội ngũ bác sĩ giàu kinh nghiệm sẵn sàng phục vụ." },
            { icon: <Sparkles className="size-8" />, title: "Spa & Grooming", tag: "GROOMING", color: "from-pink-600 to-rose-700", desc: "Phân luồng riêng biệt cho Chó và Mèo. Tắm massage, cắt tỉa thời thượng, sấy không hoảng loạn." },
            { icon: <Hotel className="size-8" />, title: "Khách Sạn Thú Cưng", tag: "BOARDING", color: "from-amber-600 to-orange-700", desc: "Hệ thống phòng lưu chuồng phân cấp (Standard, Deluxe, Royal) kèm dịch vụ ghi nhật ký sức khỏe mỗi ngày." },
          ].map((s, i) => (
            <motion.div key={s.tag} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i + 1}
              className="group relative bg-[#0b1a17] border border-emerald-900/30 rounded-3xl p-8 hover:border-emerald-700/50 transition-all hover:-translate-y-2 duration-300">
              <div className={`inline-flex p-4 rounded-2xl bg-gradient-to-br ${s.color} text-white shadow-lg mb-6`}>
                {s.icon}
              </div>
              <h3 className="text-xl font-bold mb-3 text-white">{s.title}</h3>
              <p className="text-gray-400 leading-relaxed text-sm">{s.desc}</p>
              <div className="mt-4 text-xs font-mono text-emerald-500 bg-emerald-900/20 inline-block px-3 py-1 rounded-full border border-emerald-800/40">{s.tag}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ═══════════════ SECTION 3: ĐỘI NGŨ BÁC SĨ ═══════════════ */}
      <section className="bg-[#081512] py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-4">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0} className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-display font-extrabold mb-4">Gặp gỡ những &ldquo;Người hùng&rdquo; của Boss</h2>
            <p className="text-gray-400 max-w-2xl mx-auto">Đội ngũ bác sĩ thú y giàu kinh nghiệm, tận tâm với nghề.</p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {loadingDoctors ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-[#0b1a17] border border-emerald-900/30 rounded-3xl p-6 text-center animate-pulse">
                  <div className="flex justify-center mb-4">
                    <div className="w-20 h-20 bg-gray-800 rounded-full"></div>
                  </div>
                  <div className="h-5 bg-gray-800 w-3/4 mx-auto rounded mb-2"></div>
                  <div className="h-4 bg-gray-800 w-1/2 mx-auto rounded"></div>
                </div>
              ))
            ) : doctors.length > 0 ? (
              doctors.map((doc, i) => (
                <motion.div key={doc._id || doc.id || i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i + 1}
                  className="bg-[#0b1a17] border border-emerald-900/30 rounded-3xl p-6 text-center hover:border-emerald-700/50 transition-all group">
                  <div className="flex justify-center mb-4">
                    <UserAvatar fullName={doc.fullName} photoUrl={doc.photoUrl} className="w-20 h-20 text-2xl" />
                  </div>
                  <h4 className="font-bold text-white text-lg mb-1 group-hover:text-emerald-400 transition-colors">{doc.fullName}</h4>
                  <p className="text-sm text-emerald-500">{doc.department || doc.specialization || "Bác sĩ Đa khoa"}</p>
                </motion.div>
              ))
            ) : (
              <div className="col-span-full text-center py-12 text-gray-500">
                <div className="text-4xl mb-4">🩺</div>
                <p>Hiện chưa có thông tin Bác sĩ nào.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ═══════════════ SECTION 4: BẢNG GIÁ ═══════════════ */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 py-20 md:py-28">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0} className="text-center mb-12">
          <h2 className="text-3xl md:text-5xl font-display font-extrabold mb-4">Bảng giá & Dịch vụ nổi bật</h2>
          <p className="text-gray-400 max-w-2xl mx-auto">Minh bạch giá cả, không phát sinh chi phí ẩn.</p>
        </motion.div>

        {/* Tabs */}
        <div className="flex justify-center mb-10">
          <div className="inline-flex bg-[#0b1a17] border border-emerald-900/30 rounded-2xl p-1.5">
            <button onClick={() => setActiveTab("SPA")}
              className={`px-6 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === "SPA" ? "bg-emerald-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}>
              🧖 Spa & Grooming
            </button>
            <button onClick={() => setActiveTab("HOTEL")}
              className={`px-6 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === "HOTEL" ? "bg-emerald-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}>
              🏨 Khách sạn Thú cưng
            </button>
          </div>
        </div>

        {activeTab === "SPA" ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {loadingGrooming ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-[#0b1a17] border border-emerald-900/30 rounded-3xl p-6 animate-pulse">
                  <div className="flex justify-between items-start mb-3">
                    <div className="h-5 bg-gray-800 w-1/2 rounded"></div>
                    <div className="h-5 bg-gray-800 w-1/4 rounded"></div>
                  </div>
                  <div className="h-4 bg-gray-800 w-full rounded mb-1"></div>
                  <div className="h-4 bg-gray-800 w-2/3 rounded mb-3"></div>
                  <div className="flex gap-2">
                    <div className="h-6 bg-gray-800 w-16 rounded-full"></div>
                    <div className="h-6 bg-gray-800 w-16 rounded-full"></div>
                  </div>
                </div>
              ))
            ) : groomingServices.length > 0 ? (
              groomingServices.map((svc, i) => (
                <motion.div key={svc._id || svc.id || i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i}
                  className="bg-[#0b1a17] border border-emerald-900/30 rounded-3xl p-6 hover:border-pink-600/40 transition-all">
                  <div className="flex justify-between items-start mb-3">
                    <h4 className="font-bold text-white">{svc.name}</h4>
                    <span className="text-pink-400 font-bold text-lg whitespace-nowrap">{vnd(svc.price || 0)}</span>
                  </div>
                  <p className="text-sm text-gray-400 mb-3 line-clamp-2">{svc.description || `Dịch vụ ${svc.name} chuyên nghiệp.`}</p>
                  <div className="flex gap-2 text-xs">
                    <span className="px-2 py-1 rounded-full bg-pink-900/20 text-pink-400 border border-pink-800/40">{svc.duration || 30} phút</span>
                    {svc.petType && <span className="px-2 py-1 rounded-full bg-emerald-900/20 text-emerald-400 border border-emerald-800/40">{svc.petType}</span>}
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="col-span-full text-center py-12 text-gray-500">
                <div className="text-4xl mb-4">✂️</div>
                <p>Chưa có dịch vụ Spa nào đang hoạt động.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {loadingRooms ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-[#0b1a17] border border-emerald-900/30 rounded-3xl p-6 animate-pulse">
                  <div className="h-4 bg-gray-800 w-1/3 rounded mb-3"></div>
                  <div className="h-8 bg-gray-800 w-1/2 rounded mb-1"></div>
                  <div className="h-4 bg-gray-800 w-1/4 rounded mb-4"></div>
                  <div className="h-4 bg-gray-800 w-full rounded"></div>
                </div>
              ))
            ) : rooms.length > 0 ? (
              Object.entries(rooms.reduce((acc: any, room: any) => {
                const tier = room.type || room.roomTier || "STANDARD";
                if (!acc[tier]) acc[tier] = room;
                return acc;
              }, {})).map(([tier, room]: [string, any], i) => (
                <motion.div key={tier} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i}
                  className={`border rounded-3xl p-6 transition-all ${tier === "ROYAL" ? "bg-gradient-to-br from-amber-900/20 to-[#0b1a17] border-amber-700/40" : tier === "DELUXE" ? "bg-gradient-to-br from-indigo-900/20 to-[#0b1a17] border-indigo-700/40" : "bg-[#0b1a17] border-emerald-900/30"}`}>
                  <div className="text-xs font-bold uppercase tracking-wider mb-3 text-emerald-500">{tier}</div>
                  <h4 className="text-2xl font-extrabold text-white mb-1">{vnd(room.pricePerNight || 0)}</h4>
                  <p className="text-sm text-gray-400 mb-4">/ đêm</p>
                  <p className="text-sm text-gray-400">Phòng {room.roomNumber} — {tier === "ROYAL" ? "Suite cao cấp, view vườn" : tier === "DELUXE" ? "Phòng rộng, có camera" : "Phòng tiêu chuẩn, sạch sẽ"}</p>
                </motion.div>
              ))
            ) : (
              <div className="col-span-full text-center py-12 text-gray-500">
                <div className="text-4xl mb-4">🏨</div>
                <p>Chưa có phòng Khách sạn nào đang hoạt động.</p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ═══════════════ SECTION 5: KILLER USP ═══════════════ */}
      <section className="bg-[#081512] py-20 md:py-28 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-12 lg:gap-20 items-center">
            {/* TEXT */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-900/30 border border-amber-700/40 text-amber-400 text-sm font-semibold mb-6">
                <Camera className="size-4" /> Tính năng Độc quyền
              </div>
              <h2 className="text-3xl md:text-4xl font-display font-extrabold mb-6 leading-tight">
                Đi công tác xa? Hãy nhìn Boss ăn ngon mỗi ngày qua màn hình!
              </h2>
              <p className="text-gray-400 leading-relaxed mb-8">
                Khi gửi Thú cưng tại Khách sạn PCMS, mỗi ngày vào đúng khung giờ, chuyên viên của chúng tôi sẽ chụp ảnh thực tế bữa ăn, đo nhiệt độ cơ thể và chấm điểm mức độ hoạt động của bé để gửi thẳng vào ứng dụng của bạn. Không còn lo lắng, không còn phỏng đoán.
              </p>
              <div className="space-y-4">
                {["Đo nhiệt độ cơ thể hằng ngày", "Chấm điểm tình trạng ăn uống (FULL / HALF / POOR)", "Ảnh thực tế kèm ghi chú nội bộ"].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm">
                    <div className="size-6 rounded-full bg-emerald-900/40 border border-emerald-700/40 flex items-center justify-center shrink-0">
                      <ShieldCheck className="size-3.5 text-emerald-400" />
                    </div>
                    <span className="text-gray-300">{item}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* MOCK UI */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={2}
              className="relative flex justify-center">
              <div className="w-[280px] bg-[#0b1a17] border-2 border-emerald-800/50 rounded-[2.5rem] p-4 shadow-2xl shadow-emerald-900/30">
                <div className="bg-[#060e0c] rounded-[2rem] p-5 space-y-4">
                  <div className="text-center">
                    <div className="text-xs text-emerald-500 font-bold mb-1">📋 Nhật ký ngày 20/06</div>
                    <div className="text-lg font-bold text-white">Bé Mimi 🐱</div>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between bg-emerald-900/20 px-3 py-2 rounded-xl border border-emerald-800/30">
                      <span className="text-gray-400">🌡️ Nhiệt độ</span><span className="text-emerald-400 font-bold">38.5°C ✓</span>
                    </div>
                    <div className="flex justify-between bg-emerald-900/20 px-3 py-2 rounded-xl border border-emerald-800/30">
                      <span className="text-gray-400">🍽️ Ăn uống</span><span className="text-emerald-400 font-bold">FULL ✓</span>
                    </div>
                    <div className="flex justify-between bg-emerald-900/20 px-3 py-2 rounded-xl border border-emerald-800/30">
                      <span className="text-gray-400">🏃 Hoạt động</span><span className="text-emerald-400 font-bold">ACTIVE ✓</span>
                    </div>
                  </div>
                  <div className="bg-emerald-900/10 rounded-xl p-3 border border-emerald-800/20">
                    <p className="text-xs text-gray-400 italic">&ldquo;Mimi vui vẻ, chơi đùa tích cực, ăn hết phần. Đã tắm nắng buổi sáng.&rdquo;</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="aspect-square bg-emerald-900/20 rounded-xl flex items-center justify-center text-2xl border border-emerald-800/20">📷</div>
                    <div className="aspect-square bg-emerald-900/20 rounded-xl flex items-center justify-center text-2xl border border-emerald-800/20">📷</div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ═══════════════ SECTION 6: SOCIAL PROOF & FOOTER ═══════════════ */}
      <section className="max-w-6xl mx-auto px-4 py-20 md:py-28">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0} className="text-center mb-16">
          <h2 className="text-3xl md:text-5xl font-display font-extrabold mb-4">Khách hàng nói gì?</h2>
          <p className="text-gray-400">Hàng nghìn Boss đã tin tưởng chọn PCMS.</p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6">
          {loadingReviews ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-[#0b1a17] border border-emerald-900/30 rounded-3xl p-6 animate-pulse">
                <div className="flex gap-1 mb-4">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <div key={j} className="size-4 bg-gray-800 rounded-full"></div>
                  ))}
                </div>
                <div className="h-4 bg-gray-800 w-full rounded mb-2"></div>
                <div className="h-4 bg-gray-800 w-5/6 rounded mb-4"></div>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-gray-800 rounded-full"></div>
                  <div className="h-4 bg-gray-800 w-1/3 rounded"></div>
                </div>
              </div>
            ))
          ) : reviews.length > 0 ? (
            reviews.map((t, i) => (
              <motion.div key={t._id || i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i + 1}
                className="bg-[#0b1a17] border border-emerald-900/30 rounded-3xl p-6 hover:border-emerald-700/50 transition-all">
                <div className="flex gap-1 mb-4">
                  {Array.from({ length: t.rating || 5 }).map((_, j) => (
                    <Star key={j} className="size-4 text-amber-400 fill-amber-400" />
                  ))}
                </div>
                <p className="text-gray-300 text-sm leading-relaxed mb-4 italic">&ldquo;{t.comment || t.text}&rdquo;</p>
                <div className="flex items-center gap-3">
                  <UserAvatar fullName={t.ownerId?.fullName || t.name} photoUrl={t.ownerId?.photoUrl} className="w-9 h-9 text-xs" />
                  <div className="font-bold text-white text-sm">{t.ownerId?.fullName || t.name}</div>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="col-span-full text-center py-12 text-gray-500">
              <div className="text-4xl mb-4">💬</div>
              <p>Chưa có đánh giá nào từ khách hàng.</p>
            </div>
          )}
        </div>
      </section>

      {/* CTA Final */}
      <section className="py-20">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
            <h2 className="text-3xl md:text-4xl font-display font-extrabold mb-6">Sẵn sàng cho Boss trải nghiệm dịch vụ 5 sao?</h2>
            <p className="text-gray-400 mb-8">Đặt lịch chỉ mất 30 giây. Đội ngũ chuyên gia luôn sẵn sàng chào đón bé.</p>
            <button onClick={handleCTA}
              className="px-10 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-2xl font-bold text-lg shadow-lg shadow-emerald-900/40 hover:shadow-emerald-800/60 transition-all hover:scale-105 active:scale-95">
              Đặt lịch ngay →
            </button>
          </motion.div>
        </div>
      </section>

     
    </div>
  );
}
