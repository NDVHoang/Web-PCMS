"use client";

import React, { useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { FaTrash, FaPlus } from "react-icons/fa";
import { X, PackagePlus } from "lucide-react";

interface SpaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
  initialData?: any;
}

const CATEGORIES = [
  { value: "BATH", label: "Tắm" },
  { value: "TRIM", label: "Cắt tỉa" },
  { value: "SPA", label: "Spa" },
  { value: "NAIL", label: "Làm móng" },
  { value: "FULL_PACKAGE", label: "Trọn gói" },
  { value: "SPECIALTY", label: "Đặc biệt" },
];

const SIZE_TIERS = [
  { value: "SMALL", label: "SMALL (Nhỏ)" },
  { value: "MEDIUM", label: "MEDIUM (Vừa)" },
  { value: "LARGE", label: "LARGE (Lớn)" },
  { value: "XLARGE", label: "XLARGE (Rất lớn)" },
];

export default function SpaModal({ isOpen, onClose, onSubmit, initialData }: SpaModalProps) {
  const { register, control, handleSubmit, reset, watch, setValue, formState: { isSubmitting } } = useForm<any>({
    defaultValues: {
      name: "",
      petType: "DOG",
      category: "BATH",
      price: "",
      duration: "",
      description: "",
      isActive: true,
      sizeTiers: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "sizeTiers",
  });

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        reset({
          ...initialData,
          petType: initialData.petType || "DOG",
          sizeTiers: initialData.sizeTiers || [],
        });
      } else {
        reset({
          name: "",
          petType: "DOG",
          category: "BATH",
          price: "",
          duration: "",
          description: "",
          isActive: true,
          sizeTiers: [],
        });
      }
    }
  }, [isOpen, initialData, reset]);

  const submitHandler = async (data: any) => {
    const payload = {
      ...data,
      price: Number(data.price) || 0,
      duration: Number(data.duration) || 0,
      sizeTiers: data.sizeTiers?.map((t: any) => ({
        size: t.size,
        price: Number(t.price) || 0,
        extraMinutes: Number(t.extraMinutes || 0),
      })) || [],
    };
    await onSubmit(payload);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-gray-50 dark:bg-[#081a17] overflow-y-auto animate-in slide-in-from-bottom-10 duration-300">
      <div className="flex justify-between items-center p-6  sticky top-0  shadow-sm z-10 px-8">
        <h3 className="text-2xl font-bold font-display text-gray-900 dark:text-white flex items-center gap-3">
          <div className="p-2.5 bg-[#0d2b26]/10 dark:bg-emerald-900/30 rounded-xl text-[#0d2b26] dark:text-emerald-400">
            <PackagePlus className="w-6 h-6" />
          </div>
          {initialData ? "Cập nhật Dịch vụ" : "Thêm Dịch vụ mới"}
        </h3>
        <button onClick={onClose} className="p-3 text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#134038] rounded-full transition-colors flex items-center gap-2 font-bold">
          <X className="w-6 h-6" /> Đóng
        </button>
      </div>

      <div className="flex-1 w-full max-w-4xl mx-auto py-10 px-4">
        <div className="bg-white dark:bg-[#0b241e] rounded-3xl border border-gray-200 dark:border-[#134038] shadow-xl p-8 md:p-10">
          <form id="spa-form" onSubmit={handleSubmit(submitHandler)} className="space-y-8">
            {/* PHẦN A: THÔNG TIN CƠ BẢN */}
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-gray-900 dark:text-emerald-400 border-b border-gray-200 dark:border-emerald-900/50 pb-2 flex items-center">
                <span className="bg-gray-200 dark:bg-emerald-900/50 text-gray-700 dark:text-emerald-400 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm font-bold">A</span>
                THÔNG TIN CƠ BẢN
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Tên dịch vụ <span className="text-red-500">*</span></label>
                  <input
                    {...register("name", { required: true })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-900/30 bg-gray-50 dark:bg-black/40 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-gray-900 dark:text-white"
                    placeholder="VD: Tắm sấy cơ bản (Dưới 5kg)"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Áp dụng cho <span className="text-red-500">*</span></label>
                  <select
                    {...register("petType")}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-900/30 bg-gray-50 dark:bg-black/40 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-gray-900 dark:text-white"
                  >
                    {[
                      { value: "DOG", label: "Chó" },
                      { value: "CAT", label: "Mèo" },
                      { value: "BIRD", label: "Chim" },
                      { value: "RABBIT", label: "Thỏ" },
                      { value: "HAMSTER", label: "Hamster" },
                      { value: "FISH", label: "Cá" },
                      { value: "REPTILE", label: "Bò sát" },
                      { value: "OTHER", label: "Khác" },
                    ].map(opt => <option key={opt.value} value={opt.value} className="bg-white dark:bg-neutral-900">{opt.label}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Nhóm dịch vụ <span className="text-red-500">*</span></label>
                  <select
                    {...register("category")}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-900/30 bg-gray-50 dark:bg-black/40 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-gray-900 dark:text-white"
                  >
                    {CATEGORIES.map(c => <option key={c.value} value={c.value} className="bg-white dark:bg-neutral-900">{c.label}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Giá tiêu chuẩn (VND) <span className="text-red-500">*</span></label>
                  <input
                    type="number"
                    {...register("price", { required: true, min: 0 })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-900/30 bg-gray-50 dark:bg-black/40 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-gray-900 dark:text-white"
                    placeholder="150000"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Thời gian thực hiện (Phút) <span className="text-red-500">*</span></label>
                  <input
                    type="number"
                    {...register("duration", { required: true, min: 1 })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-900/30 bg-gray-50 dark:bg-black/40 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-gray-900 dark:text-white"
                    placeholder="60"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-gray-900 dark:text-gray-200 mb-1.5">Mô tả</label>
                  <textarea
                    {...register("description")}
                    rows={3}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-900/30 bg-gray-50 dark:bg-black/40 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-gray-900 dark:text-white resize-none"
                    placeholder="Chi tiết dịch vụ..."
                  />
                </div>

                <div className="md:col-span-2 flex items-center mt-2">
                  <input
                    type="checkbox"
                    {...register("isActive")}
                    id="isActive"
                    className="w-5 h-5 rounded border-gray-300 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-500 focus:ring-emerald-500 bg-gray-50 dark:bg-black/40 cursor-pointer"
                  />
                  <label htmlFor="isActive" className="ml-3 text-gray-900 dark:text-white font-medium cursor-pointer">Đang hoạt động (Hiển thị cho khách hàng)</label>
                </div>
              </div>
            </div>

            {/* PHẦN B: CẤU HÌNH GIÁ THEO KÍCH THƯỚC */}
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-gray-200 dark:border-emerald-900/50 pb-2">
                <h3 className="text-lg font-bold text-gray-900 dark:text-teal-400 flex items-center">
                  <span className="bg-gray-200 dark:bg-teal-900/50 text-gray-700 dark:text-teal-400 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm font-bold">B</span>
                  CẤU HÌNH GIÁ THEO KÍCH THƯỚC
                </h3>
                <button
                  type="button"
                  onClick={() => append({ size: "SMALL", price: "", extraMinutes: 0 })}
                  className="flex items-center px-4 py-2 bg-teal-100 dark:bg-teal-500/10 text-teal-700 dark:text-teal-400 hover:bg-teal-200 dark:hover:bg-teal-500/20 rounded-lg text-sm font-bold transition-colors"
                >
                  <FaPlus className="mr-2" /> Thêm giá theo kích thước
                </button>
              </div>
              
              <div className="bg-gray-50 dark:bg-black/20 p-4 rounded-xl border border-gray-200 dark:border-emerald-900/20">
                {fields.length === 0 ? (
                  <p className="text-gray-500 dark:text-gray-400 text-center py-4 italic">Chưa có cấu hình phụ phí. Dịch vụ sẽ áp dụng giá và thời gian tiêu chuẩn cho mọi kích thước.</p>
                ) : (
                  <div className="space-y-4">
                    {fields.map((field, index) => (
                      <div key={field.id} className="grid grid-cols-12 gap-4 items-end bg-white dark:bg-black/40 p-4 rounded-xl border border-gray-200 dark:border-emerald-900/30">
                        <div className="col-span-12 md:col-span-4">
                          <label className="block text-xs font-bold text-gray-700 dark:text-gray-400 mb-1.5">Cấp kích thước</label>
                          <select
                            {...register(`sizeTiers.${index}.size`)}
                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-emerald-900/30 bg-gray-50 dark:bg-black/60 focus:ring-2 focus:ring-teal-500 outline-none text-gray-900 dark:text-white"
                          >
                            {SIZE_TIERS.map(s => <option key={s.value} value={s.value} className="bg-white dark:bg-neutral-900">{s.label}</option>)}
                          </select>
                        </div>
                        <div className="col-span-12 md:col-span-4">
                          <label className="block text-xs font-bold text-gray-700 dark:text-gray-400 mb-1.5">Giá áp dụng (VND)</label>
                          <input
                            type="number"
                            {...register(`sizeTiers.${index}.price`, { required: true, min: 0 })}
                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-emerald-900/30 bg-gray-50 dark:bg-black/60 focus:ring-2 focus:ring-teal-500 outline-none text-gray-900 dark:text-white"
                            placeholder="Giá"
                          />
                        </div>
                        <div className="col-span-10 md:col-span-3">
                          <label className="block text-xs font-bold text-gray-700 dark:text-gray-400 mb-1.5">Phút làm (+)</label>
                          <input
                            type="number"
                            {...register(`sizeTiers.${index}.extraMinutes`, { min: 0 })}
                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-emerald-900/30 bg-gray-50 dark:bg-black/60 focus:ring-2 focus:ring-teal-500 outline-none text-gray-900 dark:text-white"
                            placeholder="Số phút cộng thêm"
                          />
                        </div>
                        <div className="col-span-2 md:col-span-1 pb-1">
                          <button
                            type="button"
                            onClick={() => remove(index)}
                            className="w-full p-2 text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300 bg-red-50 hover:bg-red-100 dark:bg-transparent dark:hover:bg-red-900/20 rounded-lg flex justify-center items-center transition-colors"
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex justify-end gap-4 mt-10 pt-8 border-t border-gray-200 dark:border-[#134038]">
              <button
                type="button"
                onClick={onClose}
                className="px-8 py-3.5 rounded-xl border border-gray-200 dark:border-[#134038] hover:bg-gray-100 dark:hover:bg-[#134038] text-gray-700 dark:text-gray-300 font-bold transition-all active:scale-95 disabled:opacity-50 text-base"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#0d2b26] dark:bg-emerald-600 text-white hover:bg-[#0d2b26]/90 dark:hover:bg-emerald-500 font-bold px-10 py-3.5 rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100 flex items-center justify-center min-w-[220px] text-base"
              >
                {isSubmitting ? (
                  <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></span>
                ) : null}
                {initialData ? "Cập nhật Dịch vụ" : "Tạo Dịch vụ"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>


  );
}
