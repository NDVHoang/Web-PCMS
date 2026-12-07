"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  PawPrint,
  ArrowLeft,
  Activity,
  Syringe,
  AlertCircle,
  Plus,
  X,
  Calendar,
  Weight,
  Trash2,
  Upload,
  Loader2,
} from "lucide-react";

import api from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";

/* ═══════════════════════════════════════════════════
   TYPES & SCHEMAS
   ═══════════════════════════════════════════════════ */
interface PetProfile {
  id: string;
  _id?: string;
  name: string;
  species: string;
  breed?: string;
  gender: string;
  weightKg?: number;
  birthDate?: string;
  photoUrl?: string;
  status: string;
  dietNotes?: string;
  chronicDiseases?: string[];
  allergyRecords?: any[];
  vacRecords?: any[];
}

const updatePetSchema = z.object({
  name: z.string().min(1, "Tên thú cưng là bắt buộc").max(100),
  status: z.enum(["ACTIVE", "DECEASED", "TRANSFERRED"]),
  gender: z.enum(["MALE", "FEMALE", "UNKNOWN"]),
  breed: z.string().max(100).optional(),
  weightKg: z.coerce.number().min(0).optional(),
  birthDate: z.string().optional(),
  dietNotes: z.string().max(1000).optional(),
  chronicDiseases: z.string().optional(),
});
type UpdatePetValues = z.infer<typeof updatePetSchema>;

const addAllergySchema = z.object({
  substance: z.string().min(1, "Vui lòng nhập chất gây dị ứng").max(200),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  confirmedDate: z.string().optional(),
  notes: z.string().max(1000).optional(),
});
type AddAllergyValues = z.infer<typeof addAllergySchema>;

const addVacSchema = z.object({
  vaccine: z.string().min(1, "Vui lòng nhập tên vaccine").max(200),
  date: z.string().min(1, "Ngày tiêm là bắt buộc"),
  nextDueDate: z.string().min(1, "Ngày tiêm nhắc lại là bắt buộc"),
  batchNo: z.string().optional(),
  doseNo: z.coerce.number().min(1).optional(),
  manufacturer: z.string().optional(),
});
type AddVacValues = z.infer<typeof addVacSchema>;

const FALLBACK_IMG = "/images/icons/ZOZO-cat.png";

const STATUS_MAP: Record<string, string> = {
  ACTIVE: "Đang hoạt động",
  DECEASED: "Đã qua đời",
  TRANSFERRED: "Đã chuyển nhượng",
};

const SEVERITY_MAP: Record<string, string> = {
  LOW: "Nhẹ",
  MEDIUM: "Trung bình",
  HIGH: "Nặng",
  CRITICAL: "Nguy hiểm",
};

const SEVERITY_COLORS: Record<string, string> = {
  LOW: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  MEDIUM: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  HIGH: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  CRITICAL: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

/* ═══════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════ */
export default function PetDetailPage() {
  const params = useParams();
  const router = useRouter();
  const petId = params?.petId as string;
  const { user } = useAuthStore();

  const [pet, setPet] = useState<PetProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"GENERAL" | "ALLERGY" | "VACCINE">("GENERAL");

  const [isAllergyModalOpen, setIsAllergyModalOpen] = useState(false);
  const [isDeleteAllergyModalOpen, setIsDeleteAllergyModalOpen] = useState(false);
  const [allergyToDelete, setAllergyToDelete] = useState<string | null>(null);
  const [isVacModalOpen, setIsVacModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Forms
  const formGen = useForm<UpdatePetValues>({ resolver: zodResolver(updatePetSchema) as any });
  const formAllergy = useForm<AddAllergyValues>({
    resolver: zodResolver(addAllergySchema) as any,
    defaultValues: { severity: "MEDIUM" },
  });
  const formVac = useForm<AddVacValues>({
    resolver: zodResolver(addVacSchema) as any,
    defaultValues: { doseNo: 1 },
  });

  const fetchPetData = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/pets/${petId}`);
      const data = res.data?.data;
      setPet(data);
      if (data) {
        formGen.reset({
          name: data.name,
          status: data.status as any,
          gender: data.gender as any,
          breed: data.breed || "",
          weightKg: data.weightKg || undefined,
          birthDate: data.birthDate ? data.birthDate.split("T")[0] : "",
          dietNotes: data.dietNotes || "",
          chronicDiseases: data.chronicDiseases ? data.chronicDiseases.join(", ") : "",
        });
      }
    } catch (err: any) {
      toast.error("Không thể tải thông tin thú cưng.");
      if (user?.role === "STAFF" || user?.role === "ADMIN") {
        router.push("/staff/pets");
      } else {
        router.push("/owner/pets");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (petId) fetchPetData();
  }, [petId]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !petId) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Kích thước file không được vượt quá 5MB");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setIsUploadingAvatar(true);
    try {
      await api.post(`/pets/${petId}/avatar`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Cập nhật ảnh đại diện thành công!");
      fetchPetData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Lỗi khi tải ảnh lên.");
    } finally {
      setIsUploadingAvatar(false);
      e.target.value = ""; // reset input
    }
  };

  /* ── Submit Handlers ── */
  const onUpdateGeneral = async (data: UpdatePetValues) => {
    setIsSubmitting(true);
    try {
      const payload: any = {
        ...data,
        chronicDiseases: data.chronicDiseases
          ? data.chronicDiseases.split(",").map((s) => s.trim()).filter(Boolean)
          : [],
      };
      await api.patch(`/pets/${petId}`, payload);
      toast.success("Cập nhật hồ sơ thành công!");
      fetchPetData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Lỗi khi cập nhật.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onAddAllergy = async (data: AddAllergyValues) => {
    setIsSubmitting(true);
    try {
      await api.post(`/pets/${petId}/allergies`, data);
      toast.success("Báo cáo dị ứng thành công!");
      setIsAllergyModalOpen(false);
      formAllergy.reset();
      fetchPetData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Lỗi khi báo cáo dị ứng.");
    } finally {
      setIsSubmitting(false);
    }
  };
  const confirmRemoveAllergy = async () => {
    if (!allergyToDelete) return;
    setIsSubmitting(true);
    try {
      await api.delete(`/pets/${petId}/allergies/${allergyToDelete}`);
      toast.success("Đã xóa dị ứng thành công!");
      setIsDeleteAllergyModalOpen(false);
      setAllergyToDelete(null);
      fetchPetData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Lỗi khi xóa dị ứng.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onAddVac = async (data: AddVacValues) => {
    setIsSubmitting(true);
    try {
      await api.post(`/pets/${petId}/vaccinations`, data);
      toast.success("Cập nhật lịch sử tiêm phòng thành công!");
      setIsVacModalOpen(false);
      formVac.reset();
      fetchPetData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Lỗi khi cập nhật tiêm phòng.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 flex justify-center py-20">
        <div className="w-10 h-10 border-4 border-primary-dark border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!pet) return null;

  /* ═══════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════ */
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 md:py-12 space-y-8">
      {/* ── Header ── */}
      <button
        onClick={() => {
          if (user?.role === "STAFF" || user?.role === "ADMIN") {
            router.push("/staff/pets");
          } else {
            router.push("/owner/pets");
          }
        }}
        className="flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-primary-dark transition-colors"
      >
        <ArrowLeft className="size-4" /> Quay lại danh sách
      </button>

      <div className="bg-white dark:bg-white/5 rounded-3xl p-6 md:p-8 shadow-sm border border-black/5 dark:border-white/10 flex flex-col md:flex-row gap-8 items-start">
        <div className="w-32 h-32 md:w-40 md:h-40 rounded-2xl overflow-hidden bg-gray-100 flex-shrink-0 relative shadow-inner group">
          <Image
            src={pet.photoUrl ? (pet.photoUrl.startsWith('http') ? pet.photoUrl : `http://localhost:3001${pet.photoUrl}`) : FALLBACK_IMG}
            alt={pet.name}
            unoptimized
            fill
            className="object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).src = FALLBACK_IMG;
            }}
          />
          <label className="absolute inset-0 bg-black/50 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
            {isUploadingAvatar ? (
              <Loader2 className="size-6 mb-1 animate-spin" />
            ) : (
              <Upload className="size-6 mb-1" />
            )}
            <span className="text-xs font-medium">{isUploadingAvatar ? "Đang tải..." : "Đổi ảnh"}</span>
            <input type="file" className="hidden" accept="image/jpeg, image/png, image/jpg" onChange={handleAvatarChange} disabled={isUploadingAvatar} />
          </label>
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{pet.name}</h1>
            <span className={`px-3 py-1 rounded-full text-xs font-bold ${pet.status === 'ACTIVE' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'}`}>
              {STATUS_MAP[pet.status] || pet.status}
            </span>
          </div>
          <p className="text-gray-500 dark:text-gray-400 text-lg mb-4">
            {pet.species} {pet.breed && `• ${pet.breed}`}
          </p>
          <div className="flex flex-wrap gap-4 text-sm font-medium text-gray-600 dark:text-gray-300">
            <span className="flex items-center gap-1.5"><PawPrint className="size-4" /> {pet.gender === 'MALE' ? 'Đực' : pet.gender === 'FEMALE' ? 'Cái' : 'Không rõ'}</span>
            {pet.weightKg && <span className="flex items-center gap-1.5"><Activity className="size-4" /> {pet.weightKg} kg</span>}
            {pet.birthDate && <span className="flex items-center gap-1.5"><Calendar className="size-4" /> {new Date(pet.birthDate).toLocaleDateString('vi-VN')}</span>}
          </div>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="border-b border-gray-200 dark:border-gray-800 flex gap-6">
        {[
          { id: "GENERAL", label: "Thông tin chung", icon: PawPrint },
          { id: "ALLERGY", label: "Dị ứng", icon: AlertCircle }
         
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`pb-4 flex items-center gap-2 font-semibold text-sm transition-colors border-b-2 ${
              activeTab === tab.id
                ? "border-primary-dark text-primary-dark dark:border-primary-light dark:text-primary-light"
                : "border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
            }`}
          >
            <tab.icon className="size-4" /> {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab Content ── */}
      <div className="bg-white dark:bg-white/5 rounded-3xl p-6 md:p-8 shadow-sm border border-black/5 dark:border-white/10">
        
        {/* TAB GENERAL */}
        {activeTab === "GENERAL" && (
          <form onSubmit={formGen.handleSubmit(onUpdateGeneral)} className="space-y-6">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Cập nhật hồ sơ</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tên thú cưng</label>
                <input {...formGen.register("name")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none dark:text-white" />
                {formGen.formState.errors.name && <p className="text-red-500 text-xs mt-1">{formGen.formState.errors.name.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Trạng thái</label>
                <select {...formGen.register("status")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none dark:text-white appearance-none">
                  <option value="ACTIVE" className="dark:bg-gray-800">Đang hoạt động</option>
                  <option value="DECEASED" className="dark:bg-gray-800">Đã qua đời</option>
                  <option value="TRANSFERRED" className="dark:bg-gray-800">Đã chuyển nhượng</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Giới tính</label>
                <select {...formGen.register("gender")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none dark:text-white appearance-none">
                  <option value="MALE" className="dark:bg-gray-800">Đực</option>
                  <option value="FEMALE" className="dark:bg-gray-800">Cái</option>
                  <option value="UNKNOWN" className="dark:bg-gray-800">Không rõ</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Giống loài</label>
                <input {...formGen.register("breed")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none dark:text-white" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Cân nặng (kg)</label>
                <input type="number" step="0.1" {...formGen.register("weightKg")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none dark:text-white" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Ngày sinh</label>
                <input type="date" {...formGen.register("birthDate")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none dark:text-white [color-scheme:light] dark:[color-scheme:dark]" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Lưu ý dinh dưỡng</label>
                <textarea {...formGen.register("dietNotes")} rows={2} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none dark:text-white resize-none" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bệnh lý nền (cách nhau dấu phẩy)</label>
                <input {...formGen.register("chronicDiseases")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-primary-dark outline-none dark:text-white" />
              </div>
            </div>
            <div className="flex justify-end pt-4 border-t border-gray-100 dark:border-gray-800">
              <button type="submit" disabled={isSubmitting} className="px-6 py-3 rounded-xl font-bold bg-primary-dark text-white hover:bg-secondary-dark transition-colors flex items-center gap-2">
                {isSubmitting && <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin" />}
                Lưu hồ sơ
              </button>
            </div>
          </form>
        )}

        {/* TAB ALLERGY */}
        {activeTab === "ALLERGY" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Lịch sử dị ứng</h3>
              <button onClick={() => setIsAllergyModalOpen(true)} className="px-4 py-2 text-sm font-bold bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition flex items-center gap-2">
                <Plus className="size-4" /> Báo cáo dị ứng
              </button>
            </div>
            {!pet.allergyRecords || pet.allergyRecords.length === 0 ? (
              <p className="text-gray-500 italic py-8 text-center">Bé chưa có ghi nhận dị ứng nào.</p>
            ) : (
              <div className="space-y-4">
                {pet.allergyRecords.map((a: any, i: number) => (
                  <div key={i} className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-black/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-gray-900 dark:text-white text-lg">{a.substance}</span>
                        <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${SEVERITY_COLORS[a.severity]}`}>
                          {SEVERITY_MAP[a.severity] || a.severity}
                        </span>
                      </div>
                      {a.notes && <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{a.notes}</p>}
                    </div>
                    <div className="flex items-center gap-4">
                      {a.confirmedDate && (
                        <div className="text-sm font-medium text-gray-500">
                          <Calendar className="size-4 inline mr-1" /> {new Date(a.confirmedDate).toLocaleDateString('vi-VN')}
                        </div>
                      )}
                      <button onClick={() => { setAllergyToDelete(a._id); setIsDeleteAllergyModalOpen(true); }} className="p-2 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-full transition-colors" title="Xóa">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

       
      </div>

      {/* ── MODALS ── */}
      <AnimatePresence>
        {isDeleteAllergyModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsDeleteAllergyModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-md bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl p-6 text-center">
              <div className="w-16 h-16 mx-auto bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
                <Trash2 className="size-8 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Xóa bản ghi dị ứng?</h3>
              <p className="text-gray-500 dark:text-gray-400 mb-6">
                Bạn có chắc chắn muốn xóa bản ghi dị ứng này không? Hành động này không thể hoàn tác.
              </p>
              <div className="flex gap-3 w-full">
                <button type="button" onClick={() => setIsDeleteAllergyModalOpen(false)} className="flex-1 py-3 rounded-xl font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                  Hủy
                </button>
                <button type="button" onClick={confirmRemoveAllergy} disabled={isSubmitting} className="flex-1 py-3 rounded-xl font-medium bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 flex justify-center items-center gap-2">
                  {isSubmitting && <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" />}
                  Xóa
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {isAllergyModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsAllergyModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-md bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl overflow-hidden">
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex justify-between bg-gray-50 dark:bg-black/20">
                <h3 className="font-bold text-gray-900 dark:text-white">Báo cáo dị ứng</h3>
                <button onClick={() => setIsAllergyModalOpen(false)} className="text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-800 p-1.5 rounded-full"><X className="size-5" /></button>
              </div>
              <form onSubmit={formAllergy.handleSubmit(onAddAllergy)} className="p-5 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Chất gây dị ứng (Thực phẩm, Thuốc...)</label>
                  <input {...formAllergy.register("substance")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-blue-500 dark:text-white" />
                  {formAllergy.formState.errors.substance && <p className="text-red-500 text-xs mt-1">{formAllergy.formState.errors.substance.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Mức độ nghiêm trọng</label>
                  <select {...formAllergy.register("severity")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-blue-500 dark:text-white appearance-none">
                    <option value="LOW" className="dark:bg-gray-800">Nhẹ</option>
                    <option value="MEDIUM" className="dark:bg-gray-800">Trung bình</option>
                    <option value="HIGH" className="dark:bg-gray-800">Nặng</option>
                    <option value="CRITICAL" className="dark:bg-gray-800">Nguy hiểm</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Ngày ghi nhận</label>
                  <input type="date" {...formAllergy.register("confirmedDate")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-blue-500 dark:text-white [color-scheme:light] dark:[color-scheme:dark]" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Triệu chứng / Ghi chú</label>
                  <textarea {...formAllergy.register("notes")} rows={2} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-blue-500 dark:text-white resize-none" />
                </div>
                <button type="submit" disabled={isSubmitting} className="w-full py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 flex justify-center mt-2 disabled:opacity-50">
                  {isSubmitting ? <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin" /> : "Lưu dị ứng"}
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {isVacModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsVacModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-lg bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl overflow-hidden">
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex justify-between bg-gray-50 dark:bg-black/20">
                <h3 className="font-bold text-gray-900 dark:text-white">Cập nhật sổ tiêm phòng</h3>
                <button onClick={() => setIsVacModalOpen(false)} className="text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-800 p-1.5 rounded-full"><X className="size-5" /></button>
              </div>
              <form onSubmit={formVac.handleSubmit(onAddVac)} className="p-5 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Tên Vaccine / Bệnh phòng ngừa <span className="text-red-500">*</span></label>
                  <input {...formVac.register("vaccine")} placeholder="VD: Dại (Rabies), 5 bệnh..." className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-green-500 dark:text-white" />
                  {formVac.formState.errors.vaccine && <p className="text-red-500 text-xs mt-1">{formVac.formState.errors.vaccine.message}</p>}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Ngày tiêm <span className="text-red-500">*</span></label>
                    <input type="date" {...formVac.register("date")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-green-500 dark:text-white [color-scheme:light] dark:[color-scheme:dark]" />
                    {formVac.formState.errors.date && <p className="text-red-500 text-xs mt-1">{formVac.formState.errors.date.message}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Hẹn nhắc lại <span className="text-red-500">*</span></label>
                    <input type="date" {...formVac.register("nextDueDate")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-green-500 dark:text-white [color-scheme:light] dark:[color-scheme:dark]" />
                    {formVac.formState.errors.nextDueDate && <p className="text-red-500 text-xs mt-1">{formVac.formState.errors.nextDueDate.message}</p>}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Mũi số</label>
                    <input type="number" {...formVac.register("doseNo")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-green-500 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Số lô (Batch No)</label>
                    <input {...formVac.register("batchNo")} className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-green-500 dark:text-white" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Hãng sản xuất</label>
                  <input {...formVac.register("manufacturer")} placeholder="VD: Zoetis, Boehringer Ingelheim..." className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent focus:ring-2 focus:ring-green-500 dark:text-white" />
                </div>
                
                <button type="submit" disabled={isSubmitting} className="w-full py-3 rounded-xl font-bold bg-green-600 text-white hover:bg-green-700 flex justify-center mt-2 disabled:opacity-50">
                  {isSubmitting ? <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin" /> : "Lưu sổ tiêm"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
