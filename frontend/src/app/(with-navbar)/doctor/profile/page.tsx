"use client";

import React, { useState } from "react";
import { FaUserMd, FaSave, FaEnvelope, FaPhoneAlt, FaLock, FaStethoscope } from "react-icons/fa";
import { toast } from "sonner";

export default function DoctorProfilePage() {
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState({
    fullName: "BS. Hoàng Đại Việt",
    email: "viet.hd@example.invalid",
    phone: "0000000001",
    specialty: "Khoa Nội - Hô hấp",
    experienceYears: 5,
    bio: "Chuyên gia về các bệnh hô hấp và truyền nhiễm ở chó mèo.",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Simulate API call
    setTimeout(() => {
      setLoading(false);
      toast.success("Đã cập nhật thông tin thành công!");
    }, 800);
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark p-5 md:p-8 animate-fade-in">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8 flex items-center gap-3">
          <FaUserMd className="text-3xl text-info" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
              Hồ sơ Bác sĩ
            </h1>
            <p className="text-sm text-foreground/50">
              Quản lý thông tin cá nhân và thiết lập tài khoản
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-secondary-dark/40 rounded-2xl border border-neutral-light dark:border-neutral-dark shadow-sm overflow-hidden">
          <div className="p-6 border-b border-neutral-light dark:border-neutral-dark bg-primary-light/5 dark:bg-primary-dark/10 flex items-center gap-6">
            <div className="w-24 h-24 rounded-full bg-primary-light dark:bg-primary-dark flex items-center justify-center text-white text-4xl font-bold shadow-md">
              <FaUserMd />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">{profile.fullName}</h2>
              <p className="text-sm text-foreground/60 flex items-center gap-1 mt-1">
                <FaStethoscope className="text-primary-dark dark:text-primary-light" />
                {profile.specialty}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-foreground/70 uppercase tracking-wider mb-2">
                  Họ và tên
                </label>
                <div className="relative">
                  <input
                    type="text"
                    name="fullName"
                    value={profile.fullName}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-neutral-light dark:border-neutral-dark bg-transparent px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary-dark/50 transition-all pl-10"
                  />
                  <FaUserMd className="absolute left-3.5 top-3.5 text-foreground/40" />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-bold text-foreground/70 uppercase tracking-wider mb-2">
                  Chuyên khoa
                </label>
                <div className="relative">
                  <input
                    type="text"
                    name="specialty"
                    value={profile.specialty}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-neutral-light dark:border-neutral-dark bg-transparent px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary-dark/50 transition-all pl-10"
                  />
                  <FaStethoscope className="absolute left-3.5 top-3.5 text-foreground/40" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground/70 uppercase tracking-wider mb-2">
                  Email liên hệ
                </label>
                <div className="relative">
                  <input
                    type="email"
                    name="email"
                    value={profile.email}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-neutral-light dark:border-neutral-dark bg-transparent px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary-dark/50 transition-all pl-10"
                  />
                  <FaEnvelope className="absolute left-3.5 top-3.5 text-foreground/40" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground/70 uppercase tracking-wider mb-2">
                  Số điện thoại
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    name="phone"
                    value={profile.phone}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-neutral-light dark:border-neutral-dark bg-transparent px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary-dark/50 transition-all pl-10"
                  />
                  <FaPhoneAlt className="absolute left-3.5 top-3.5 text-foreground/40" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-foreground/70 uppercase tracking-wider mb-2">
                Giới thiệu bản thân
              </label>
              <textarea
                name="bio"
                value={profile.bio}
                onChange={handleChange}
                rows={4}
                className="w-full resize-none rounded-xl border border-neutral-light dark:border-neutral-dark bg-transparent p-4 text-sm outline-none focus:ring-2 focus:ring-primary-dark/50 transition-all"
              ></textarea>
            </div>

            <div className="pt-4 border-t border-neutral-light dark:border-neutral-dark flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-white transition-all shadow-md ${
                  loading
                    ? "bg-primary-light cursor-not-allowed opacity-70"
                    : "bg-primary-dark hover:bg-secondary-dark dark:bg-primary-dark dark:hover:brightness-110 active:scale-95"
                }`}
              >
                {loading ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <FaSave />
                )}
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
        
        {/* Security Section Placeholder */}
        <div className="mt-6 bg-white dark:bg-secondary-dark/40 rounded-2xl border border-neutral-light dark:border-neutral-dark shadow-sm overflow-hidden p-6">
           <div className="flex items-center gap-3 mb-4">
              <FaLock className="text-xl text-foreground/60" />
              <h2 className="text-lg font-bold text-foreground">Bảo mật & Đăng nhập</h2>
           </div>
           <p className="text-sm text-foreground/60 mb-4">Cập nhật mật khẩu và các phương thức xác thực tài khoản.</p>
           <button className="px-5 py-2 rounded-lg border border-neutral-light dark:border-neutral-dark text-sm font-bold text-foreground hover:bg-neutral-light/50 dark:hover:bg-neutral-dark/50 transition-colors">
              Đổi mật khẩu
           </button>
        </div>
      </div>
    </div>
  );
}
