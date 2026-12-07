"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Edit2, Trash2, X, PawPrint, AlertTriangle, Upload, LayoutGrid, List, Image as ImageIcon, Search, User as UserIcon } from "lucide-react";

import api from "@/lib/api";
import { useViewMode } from "@/hooks/useViewMode";

/* ═══════════════════════════════════════════════════
   TYPES & SCHEMAS
   ═══════════════════════════════════════════════════ */
interface OwnerInfo {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
}

interface PetItem {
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
  ownerId?: OwnerInfo; // Now populated from backend!
}

const petSchema = z.object({
  name: z.string().min(1, "Tên thú cưng là bắt buộc").max(100),
  species: z.enum(["DOG", "CAT", "BIRD", "RABBIT", "HAMSTER", "FISH", "REPTILE", "OTHER"], {
    message: "Vui lòng chọn một loài",
  }),
  gender: z.enum(["MALE", "FEMALE", "UNKNOWN"], {
    message: "Vui lòng chọn giới tính",
  }),
  breed: z.string().max(100).optional(),
  weightKg: z.coerce.number().min(0).optional(),
  birthDate: z.string().optional(),
  dietNotes: z.string().max(1000).optional(),
  chronicDiseases: z.string().optional(),
  ownerId: z.string().min(1, "Vui lòng chọn chủ nuôi cho thú cưng"),
});

type PetFormValues = z.infer<typeof petSchema>;

const SPECIES_OPTIONS = [
  { value: "DOG", label: "Chó 🐶" },
  { value: "CAT", label: "Mèo 🐱" },
  { value: "BIRD", label: "Chim 🐦" },
  { value: "RABBIT", label: "Thỏ 🐰" },
  { value: "HAMSTER", label: "Hamster 🐹" },
  { value: "FISH", label: "Cá 🐠" },
  { value: "REPTILE", label: "Bò sát 🦎" },
  { value: "OTHER", label: "Khác 🐾" },
];

const GENDER_OPTIONS = [
  { value: "MALE", label: "Đực ♂️" },
  { value: "FEMALE", label: "Cái ♀️" },
  { value: "UNKNOWN", label: "Không rõ" },
];

const FALLBACK_IMG = "/images/icons/ZOZO-cat.png";

/* ═══════════════════════════════════════════════════
   PAGE COMPONENT
   ═══════════════════════════════════════════════════ */
export default function StaffManagePetsPage() {
  const router = useRouter();
  const [pets, setPets] = useState<PetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters state
  const [searchName, setSearchName] = useState("");
  const [filterOwnerQuery, setFilterOwnerQuery] = useState("");
  const [filterOwnerResults, setFilterOwnerResults] = useState<any[]>([]);
  const [filterSelectedOwner, setFilterSelectedOwner] = useState<any | null>(null);
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  
  // Selection state
  const [selectedPet, setSelectedPet] = useState<PetItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Tabs & Avatar state
  const [activeTab, setActiveTab] = useState<"GENERAL" | "AVATAR">("GENERAL");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  
  const { viewMode, setViewMode } = useViewMode("staffPetsViewMode", "GRID");
  const [isUploading, setIsUploading] = useState(false);

  // Form Owner selection state
  const [formOwnerQuery, setFormOwnerQuery] = useState("");
  const [formOwnerResults, setFormOwnerResults] = useState<any[]>([]);
  const [formSelectedOwner, setFormSelectedOwner] = useState<any | null>(null);
  const [isFormDropdownOpen, setIsFormDropdownOpen] = useState(false);

  // Form setup
  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PetFormValues>({
    resolver: zodResolver(petSchema) as any,
    defaultValues: {
      name: "",
      species: "DOG",
      gender: "UNKNOWN",
      breed: "",
      weightKg: undefined,
      birthDate: "",
      dietNotes: "",
      chronicDiseases: "",
      ownerId: "",
    },
  });

  const fetchPets = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (searchName.trim()) {
        params.search = searchName.trim();
      }
      if (filterSelectedOwner) {
        params.ownerId = filterSelectedOwner._id;
      }
      const res = await api.get("/pets", { params });
      const items = res.data?.data?.items || res.data?.data || [];
      setPets(Array.isArray(items) ? items : []);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || "Không thể tải danh sách thú cưng.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPets();
  }, [searchName, filterSelectedOwner]);

  /* ── Owner Search Handlers ── */
  const handleSearchOwnersForFilter = async (val: string) => {
    setFilterOwnerQuery(val);
    if (!val.trim()) {
      setFilterOwnerResults([]);
      return;
    }
    try {
      const res = await api.get("/users", { params: { role: "OWNER", search: val, limit: 5 } });
      setFilterOwnerResults(res.data?.data?.items || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSearchOwnersForForm = async (val: string) => {
    setFormOwnerQuery(val);
    if (!val.trim()) {
      setFormOwnerResults([]);
      return;
    }
    try {
      const res = await api.get("/users", { params: { role: "OWNER", search: val, limit: 5 } });
      setFormOwnerResults(res.data?.data?.items || []);
    } catch (err) {
      console.error(err);
    }
  };

  /* ── Handlers ── */
  const handleOpenAdd = () => {
    setSelectedPet(null);
    setActiveTab("GENERAL");
    setAvatarFile(null);
    setAvatarPreview(null);
    setFormOwnerQuery("");
    setFormOwnerResults([]);
    setFormSelectedOwner(null);
    reset({ name: "", species: "DOG", gender: "UNKNOWN", breed: "", weightKg: undefined, birthDate: "", dietNotes: "", chronicDiseases: "", ownerId: "" });
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (e: React.MouseEvent, pet: PetItem) => {
    e.stopPropagation();
    setSelectedPet(pet);
    setActiveTab("GENERAL");
    setAvatarFile(null);
    setAvatarPreview(pet.photoUrl || null);
    
    if (pet.ownerId) {
      setFormSelectedOwner(pet.ownerId);
      setFormOwnerQuery(pet.ownerId.fullName);
    } else {
      setFormSelectedOwner(null);
      setFormOwnerQuery("");
    }

    reset({
      name: pet.name,
      species: pet.species as any,
      gender: pet.gender as any,
      breed: pet.breed || "",
      weightKg: pet.weightKg || undefined,
      birthDate: pet.birthDate ? pet.birthDate.split("T")[0] : "",
      dietNotes: pet.dietNotes || "",
      chronicDiseases: pet.chronicDiseases ? pet.chronicDiseases.join(", ") : "",
      ownerId: pet.ownerId?._id || "",
    });
    setIsFormModalOpen(true);
  };

  const handleOpenDelete = (e: React.MouseEvent, pet: PetItem) => {
    e.stopPropagation();
    setSelectedPet(pet);
    setIsDeleteModalOpen(true);
  };

  const onSubmitForm = async (data: PetFormValues) => {
    setIsSubmitting(true);
    try {
      const payload: any = {
        ...data,
        chronicDiseases: data.chronicDiseases
          ? data.chronicDiseases.split(",").map((s) => s.trim()).filter(Boolean)
          : [],
      };

      // Xử lý trường birthDate
      if (payload.birthDate) {
        payload.birthDate = new Date(payload.birthDate).toISOString();
      } else {
        delete payload.birthDate;
      }

      if (selectedPet) {
        // UPDATE
        const petId = selectedPet.id || selectedPet._id;
        const updatePayload = {
          name: payload.name,
          gender: payload.gender,
          breed: payload.breed,
          dietNotes: payload.dietNotes,
          chronicDiseases: payload.chronicDiseases,
        };
        await api.patch(`/pets/${petId}`, updatePayload);
        toast.success("Cập nhật thông tin thú cưng thành công!");
      } else {
        // CREATE
        const res = await api.post("/pets", payload);
        const newPet = res.data?.data?.user || res.data?.data || res.data;
        const newPetId = newPet?.id || newPet?._id;

        // Nếu có chọn ảnh thì upload luôn
        if (newPetId && avatarFile) {
          const formData = new FormData();
          formData.append("file", avatarFile);
          await api.post(`/pets/${newPetId}/avatar`, formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        }
        toast.success("Đã thêm thú cưng mới!");
      }
      setIsFormModalOpen(false);
      fetchPets();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Đã xảy ra lỗi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Kích thước file không được vượt quá 5MB");
        return;
      }
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleUploadAvatar = async () => {
    if (!avatarFile) return;

    if (!selectedPet) {
      toast.success("Đã chọn ảnh! Vui lòng lưu thông tin chung để hoàn tất thêm thú cưng.");
      setActiveTab("GENERAL");
      return;
    }

    const petId = selectedPet.id || selectedPet._id;
    const formData = new FormData();
    formData.append("file", avatarFile);

    setIsUploading(true);
    try {
      await api.post(`/pets/${petId}/avatar`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Cập nhật ảnh đại diện thành công!");
      fetchPets();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Lỗi khi tải ảnh lên.");
    } finally {
      setIsUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!selectedPet) return;
    setIsSubmitting(true);
    try {
      const petId = selectedPet.id || selectedPet._id;
      await api.delete(`/pets/${petId}`);
      toast.success("Đã xoá thú cưng thành công.");
      setIsDeleteModalOpen(false);
      fetchPets();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Không thể xoá thú cưng này.");
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ═══════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════ */
  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary-dark dark:text-primary-light flex items-center gap-2">
            <PawPrint className="size-8" />
            Hệ thống Quản lý Thú cưng
          </h1>
          <p className="mt-1 text-gray-600 dark:text-gray-400">
            Xem danh sách toàn hệ thống, tìm kiếm theo chủ nuôi và quản lý hồ sơ thú cưng của khách hàng.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
            <button
              onClick={() => setViewMode("GRID")}
              className={`p-2 rounded-lg transition-colors ${viewMode === "GRID" ? "bg-white dark:bg-gray-700 shadow-sm text-primary-main" : "text-gray-500 hover:text-gray-900 dark:hover:text-gray-300"}`}
              title="Xem dạng lưới"
            >
              <LayoutGrid className="size-5" />
            </button>
            <button
              onClick={() => setViewMode("LIST")}
              className={`p-2 rounded-lg transition-colors ${viewMode === "LIST" ? "bg-white dark:bg-gray-700 shadow-sm text-primary-main" : "text-gray-500 hover:text-gray-900 dark:hover:text-gray-300"}`}
              title="Xem dạng danh sách"
            >
              <List className="size-5" />
            </button>
          </div>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary-dark text-white hover:bg-secondary-dark transition-colors shadow-md"
          >
            <Plus className="size-5" /> Đăng ký thú cưng mới
          </button>
        </div>
      </div>

      {/* ── Search and Filters ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white dark:bg-white/5 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
        {/* Pet Name Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4.5 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm kiếm theo tên thú cưng..."
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-transparent focus:ring-2 focus:ring-primary-main outline-none text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400"
          />
        </div>

        {/* Owner Autocomplete Filter */}
        <div className="relative">
          {filterSelectedOwner ? (
            <div className="flex items-center justify-between px-4 py-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 text-sm font-medium">
              <span className="truncate">
                Chủ nuôi: <strong>{filterSelectedOwner.fullName}</strong> ({filterSelectedOwner.phone || "Không số ĐT"})
              </span>
              <button
                onClick={() => setFilterSelectedOwner(null)}
                className="p-1 rounded-full hover:bg-emerald-500/10 text-emerald-500 shrink-0"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <div className="relative">
              <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4.5 text-gray-400" />
              <input
                type="text"
                placeholder="Lọc theo Tên/SĐT/Email của chủ nuôi..."
                value={filterOwnerQuery}
                onFocus={() => setIsFilterDropdownOpen(true)}
                onBlur={() => setTimeout(() => setIsFilterDropdownOpen(false), 200)}
                onChange={(e) => handleSearchOwnersForFilter(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-transparent focus:ring-2 focus:ring-primary-main outline-none text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400"
              />
              {/* Results Dropdown */}
              {isFilterDropdownOpen && filterOwnerResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-2 z-50 rounded-xl bg-white dark:bg-neutral-800 border border-gray-200 dark:border-gray-700 shadow-xl overflow-hidden max-h-60 overflow-y-auto">
                  {filterOwnerResults.map((owner) => (
                    <button
                      key={owner.id || owner._id}
                      type="button"
                      onMouseDown={() => {
                        setFilterSelectedOwner(owner);
                        setFilterOwnerQuery("");
                        setFilterOwnerResults([]);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-gray-100 dark:hover:bg-neutral-700/50 flex flex-col transition-colors border-b border-gray-100 dark:border-gray-700 last:border-0"
                    >
                      <span className="font-semibold text-gray-800 dark:text-gray-200 text-sm">{owner.fullName}</span>
                      <span className="text-xs text-gray-500 mt-0.5">SĐT: {owner.phone || "Chưa cập nhật"} • Email: {owner.email}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-2xl bg-white dark:bg-white/5 border border-black/5 dark:border-white/10 p-4">
              <div className="aspect-square bg-gray-200 dark:bg-gray-700 rounded-xl mb-4" />
              <div className="h-5 w-3/4 rounded-full bg-gray-200 dark:bg-gray-700 mb-2" />
              <div className="h-4 w-1/2 rounded-full bg-gray-200 dark:bg-gray-700 mb-4" />
              <div className="flex gap-2 justify-end">
                <div className="h-8 w-8 rounded-full bg-gray-200 dark:bg-gray-700" />
                <div className="h-8 w-8 rounded-full bg-gray-200 dark:bg-gray-700" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 rounded-2xl border border-red-200 dark:border-red-800 flex items-center gap-3">
          <AlertTriangle className="size-6" />
          <p>{error}</p>
        </div>
      ) : pets.length === 0 ? (
        <div className="text-center py-20 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-white/[0.02]">
          <PawPrint className="size-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <h3 className="text-xl font-semibold text-gray-700 dark:text-gray-300 mb-2">Không tìm thấy thú cưng nào</h3>
          <p className="text-gray-500 dark:text-gray-500 mb-6">Hãy thay đổi bộ lọc tìm kiếm hoặc đăng ký thú cưng mới cho khách hàng.</p>
        </div>
      ) : (
        <div className={viewMode === "GRID" ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" : "flex flex-col gap-4"}>
          <AnimatePresence>
            {pets.map((pet) => (
              <motion.div
                key={pet.id || pet._id}
                onClick={() => router.push(`/owner/pets/${pet.id || pet._id}`)}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`group relative rounded-2xl bg-white dark:bg-white/5 border border-black/5 dark:border-white/10 shadow-sm hover:shadow-xl transition-all overflow-hidden flex cursor-pointer ${viewMode === "LIST" ? "flex-row items-center p-4 gap-6" : "flex-col"}`}
              >
                <div className={`relative bg-gradient-to-br from-primary-light/10 to-secondary-light/10 dark:from-primary-dark/20 dark:to-secondary-dark/20 shrink-0 ${viewMode === "LIST" ? "w-20 h-20 rounded-xl overflow-hidden" : "aspect-square"}`}>
                  <Image
                    src={pet.photoUrl ? (pet.photoUrl.startsWith('http') ? pet.photoUrl : `http://localhost:3001${pet.photoUrl}`) : FALLBACK_IMG}
                    alt={pet.name}
                    unoptimized
                    fill
                    className="object-cover"
                    sizes={viewMode === "LIST" ? "80px" : "(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw"}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = FALLBACK_IMG;
                    }}
                  />
                  {pet.status === "DECEASED" && viewMode === "GRID" && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center backdrop-blur-sm">
                      <span className="px-3 py-1 bg-gray-800 text-white rounded-full text-xs font-semibold">Đã qua đời</span>
                    </div>
                  )}
                  {viewMode === "GRID" && (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/90 dark:bg-black/70 backdrop-blur-md text-xs font-semibold text-primary-dark dark:text-primary-light shadow-sm">
                      {SPECIES_OPTIONS.find((s) => s.value === pet.species)?.label || pet.species}
                    </div>
                  )}
                </div>
                <div className={`${viewMode === "LIST" ? "flex-1 flex flex-col md:flex-row md:items-center justify-between" : "p-5 flex-1 flex flex-col"}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <h3 className={`font-bold text-gray-900 dark:text-white truncate ${viewMode === "LIST" ? "text-lg" : "text-xl pr-10"}`}>{pet.name}</h3>
                      {viewMode === "LIST" && pet.status === "DECEASED" && (
                        <span className="px-2 py-0.5 bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded text-[10px] font-bold">ĐÃ MẤT</span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 flex-1">
                      {viewMode === "LIST" && <span className="font-semibold text-primary-main mr-2">{SPECIES_OPTIONS.find((s) => s.value === pet.species)?.label || pet.species}</span>}
                      {pet.breed || "Chưa rõ giống"} • {GENDER_OPTIONS.find(g => g.value === pet.gender)?.label?.split(' ')[0] || "Không rõ"}
                      {pet.weightKg ? ` • ${pet.weightKg}kg` : ""}
                    </p>
                    
                    {/* Owner Details */}
                    {pet.ownerId && (
                      <div className="mt-3 flex items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500 font-medium">
                        <UserIcon className="size-3.5 text-gray-400 shrink-0" />
                        <span className="truncate">Chủ: <strong className="text-gray-700 dark:text-gray-300">{pet.ownerId.fullName}</strong> ({pet.ownerId.phone || "Không SĐT"})</span>
                      </div>
                    )}
                  </div>
                  
                  {/* Action buttons overlay */}
                  <div className={`${viewMode === "LIST" ? "mt-3 md:mt-0 flex gap-2" : "absolute top-3 right-3 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity"}`}>
                    <button
                      onClick={(e) => handleOpenEdit(e, pet)}
                      className="p-2 bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 rounded-full shadow-lg hover:scale-110 transition-transform"
                      title="Sửa thông tin"
                    >
                      <Edit2 className="size-4" />
                    </button>
                    <button
                      onClick={(e) => handleOpenDelete(e, pet)}
                      className="p-2 bg-white dark:bg-gray-800 text-red-600 dark:text-red-400 rounded-full shadow-lg hover:scale-110 transition-transform"
                      title="Xoá thú cưng"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* ── Form Modal (Add/Edit) ── */}
      <AnimatePresence>
        {isFormModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFormModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-4xl bg-neutral-900 border border-emerald-900/30 rounded-3xl shadow-2xl overflow-hidden flex flex-col sm:flex-row max-h-[90vh] text-white"
            >
              {/* Sidebar Tabs */}
              <div className="w-full sm:w-1/4 bg-black/20 border-b sm:border-b-0 sm:border-r border-emerald-900/20 p-4 sm:p-6 flex flex-row sm:flex-col gap-2 overflow-x-auto sm:overflow-visible shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab("GENERAL")}
                  className={`p-3 text-left rounded-xl transition-colors font-medium text-sm flex items-center justify-between whitespace-nowrap ${
                    activeTab === "GENERAL"
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-inner"
                      : "text-gray-400 hover:bg-white/5 hover:text-gray-200"
                  }`}
                >
                  Thông tin chung
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("AVATAR")}
                  className={`p-3 text-left rounded-xl transition-colors font-medium text-sm flex items-center justify-between whitespace-nowrap ${
                    activeTab === "AVATAR"
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-inner"
                      : "text-gray-400 hover:bg-white/5 hover:text-gray-200"
                  }`}
                >
                  Ảnh đại diện
                </button>
              </div>

              {/* Main Content */}
              <div className="w-full sm:w-3/4 flex flex-col h-full overflow-hidden bg-neutral-900">
                <div className="p-6 border-b border-emerald-900/20 flex justify-between items-center shrink-0">
                  <h3 className="text-xl font-display font-bold text-white">
                    {activeTab === "GENERAL" 
                      ? (selectedPet ? "Sửa hồ sơ thú cưng" : "Đăng ký thú cưng mới")
                      : "Cập nhật Ảnh đại diện"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsFormModalOpen(false)}
                    className="p-2 text-gray-400 hover:bg-white/10 hover:text-white rounded-full transition-colors"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {activeTab === "GENERAL" ? (
                  <form onSubmit={handleSubmit(onSubmitForm)} className="p-6 space-y-4 overflow-y-auto grow custom-scrollbar">
                    {/* Owner Selection (Required for create, read-only/disabled for edit) */}
                    <div>
                      <label className="block text-sm font-semibold text-white mb-1">
                        Chủ nuôi (Khách hàng) <span className="text-red-400">*</span>
                      </label>
                      {selectedPet ? (
                        /* Read-only on edit */
                        <div className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/10 bg-black/20 text-gray-400 flex items-center gap-2">
                          <UserIcon className="size-4.5 text-gray-500" />
                          <span>
                            {formSelectedOwner?.fullName} ({formSelectedOwner?.phone || "Không có SĐT"})
                          </span>
                        </div>
                      ) : (
                        /* Autocomplete on creation */
                        <div className="relative">
                          {formSelectedOwner ? (
                            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-sm font-medium shadow-inner">
                              <span className="truncate">
                                Đã chọn: <strong>{formSelectedOwner.fullName}</strong> ({formSelectedOwner.phone || "Không số ĐT"})
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setFormSelectedOwner(null);
                                  setFormOwnerQuery("");
                                  setValue("ownerId", "");
                                }}
                                className="p-1 rounded-full hover:bg-emerald-500/20 text-emerald-400"
                              >
                                <X className="size-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="relative">
                              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4.5 text-gray-500" />
                              <input
                                type="text"
                                placeholder="Gõ để tìm kiếm chủ nuôi theo Tên/SĐT/Email..."
                                value={formOwnerQuery}
                                onFocus={() => setIsFormDropdownOpen(true)}
                                onBlur={() => setTimeout(() => setIsFormDropdownOpen(false), 200)}
                                onChange={(e) => handleSearchOwnersForForm(e.target.value)}
                                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-emerald-900/30 bg-black/40 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none transition-all text-white placeholder-gray-500 shadow-inner text-sm"
                              />
                              {isFormDropdownOpen && formOwnerResults.length > 0 && (
                                <div className="absolute left-0 right-0 mt-2 z-50 rounded-xl bg-neutral-800 border border-emerald-900/20 shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
                                  {formOwnerResults.map((owner) => (
                                    <button
                                      key={owner.id || owner._id}
                                      type="button"
                                      onMouseDown={() => {
                                        setFormSelectedOwner(owner);
                                        setValue("ownerId", owner.id || owner._id);
                                        setFormOwnerQuery("");
                                        setFormOwnerResults([]);
                                      }}
                                      className="w-full text-left px-4 py-3 hover:bg-neutral-700/50 flex flex-col transition-colors border-b border-emerald-900/10 last:border-0"
                                    >
                                      <span className="font-semibold text-white text-sm">{owner.fullName}</span>
                                      <span className="text-xs text-gray-400 mt-0.5">SĐT: {owner.phone || "Không có"} • Email: {owner.email}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {errors.ownerId && <p className="text-red-400 text-xs mt-1">{errors.ownerId.message}</p>}
                    </div>

                    {/* Name */}
                    <div>
                      <label className="block text-sm font-semibold text-white mb-1">
                        Tên thú cưng <span className="text-red-400">*</span>
                      </label>
                      <input
                        {...register("name")}
                        placeholder="VD: Milu, Miu..."
                        className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none transition-all !text-white placeholder-gray-500 shadow-inner"
                      />
                      {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      {/* Species */}
                      <div>
                        <label className="block text-sm font-semibold text-white mb-1">
                          Loài <span className="text-red-400">*</span>
                        </label>
                        <select
                          {...register("species")}
                          className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none transition-all !text-white appearance-none shadow-inner"
                        >
                          {SPECIES_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-neutral-900 text-white">
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {errors.species && <p className="text-red-400 text-xs mt-1">{errors.species.message}</p>}
                      </div>

                      {/* Gender */}
                      <div>
                        <label className="block text-sm font-semibold text-white mb-1">
                          Giới tính <span className="text-red-400">*</span>
                        </label>
                        <select
                          {...register("gender")}
                          className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none transition-all !text-white appearance-none shadow-inner"
                        >
                          {GENDER_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-neutral-900 text-white">
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {errors.gender && <p className="text-red-400 text-xs mt-1">{errors.gender.message}</p>}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {/* Breed */}
                      <div className="sm:col-span-1">
                        <label className="block text-sm font-semibold text-white mb-1">
                          Giống loài
                        </label>
                        <input
                          {...register("breed")}
                          placeholder="VD: Poodle"
                          className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none transition-all !text-white placeholder-gray-500 shadow-inner"
                        />
                      </div>

                      {/* Weight */}
                      <div className="sm:col-span-1">
                        <label className="block text-sm font-semibold text-white mb-1">
                          Cân nặng (kg)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          {...register("weightKg")}
                          placeholder="VD: 4.5"
                          className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none transition-all !text-white placeholder-gray-500 shadow-inner"
                        />
                      </div>

                      {/* BirthDate */}
                      <div className="sm:col-span-1">
                        <label className="block text-sm font-semibold text-white mb-1">
                          Ngày sinh
                        </label>
                        <input
                          type="date"
                          {...register("birthDate")}
                          className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none transition-all !text-white [color-scheme:dark] shadow-inner"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                      {/* Diet Notes */}
                      <div>
                        <label className="block text-sm font-semibold text-white mb-1">
                          Chế độ ăn kiêng / Lưu ý dinh dưỡng
                        </label>
                        <textarea
                          {...register("dietNotes")}
                          placeholder="VD: Dị ứng thịt gà, chỉ ăn hạt..."
                          rows={2}
                          className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none transition-all !text-white placeholder-gray-500 resize-none shadow-inner"
                        />
                      </div>

                      {/* Chronic Diseases */}
                      <div>
                        <label className="block text-sm font-semibold text-white mb-1">
                          Bệnh lý nền (Cách nhau bằng dấu phẩy)
                        </label>
                        <input
                          {...register("chronicDiseases")}
                          placeholder="VD: Suy thận, Rụng lông..."
                          className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 outline-none transition-all !text-white placeholder-gray-500 shadow-inner"
                        />
                      </div>
                    </div>

                    {/* Footer buttons */}
                    <div className="pt-6 mt-4 border-t border-emerald-900/20 flex justify-end gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsFormModalOpen(false)}
                        className="px-5 py-2.5 rounded-xl font-medium text-gray-400 hover:bg-white/10 hover:text-white transition-colors"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="px-6 py-2.5 rounded-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:shadow-lg hover:shadow-emerald-900/40 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-70 disabled:pointer-events-none flex items-center gap-2"
                      >
                        {isSubmitting && <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" />}
                        {selectedPet ? "Lưu thay đổi" : "Đăng ký thú cưng"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="p-6 flex flex-col items-center justify-center space-y-6 overflow-y-auto grow">
                    <div className="w-56 h-56 rounded-3xl border-4 border-dashed border-emerald-900/30 overflow-hidden relative group flex items-center justify-center bg-black/40 shadow-inner">
                      {avatarPreview ? (
                        <img src={avatarPreview.startsWith('http') || avatarPreview.startsWith('blob') ? avatarPreview : `http://localhost:3001${avatarPreview}`} alt="Avatar preview" className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-gray-500 text-center">
                          <ImageIcon className="size-12 mx-auto mb-2 opacity-50" />
                          <span className="text-sm font-medium">Chưa có ảnh</span>
                        </div>
                      )}
                      
                      <label className="absolute inset-0 bg-neutral-900/80 backdrop-blur-sm text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                        <Upload className="size-8 mb-2 text-emerald-400" />
                        <span className="text-sm font-medium">Chọn ảnh mới</span>
                        <input type="file" className="hidden" accept="image/jpeg, image/png, image/jpg" onChange={handleAvatarChange} />
                      </label>
                    </div>

                    <div className="text-center text-sm text-gray-400">
                      Định dạng hỗ trợ: JPG, PNG. Tối đa 5MB.
                    </div>

                    <div className="pt-6 mt-6 border-t border-emerald-900/20 flex w-full justify-end gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsFormModalOpen(false)}
                        className="px-5 py-2.5 rounded-xl font-medium text-gray-400 hover:bg-white/10 hover:text-white transition-colors"
                      >
                        Đóng
                      </button>
                      <button
                        type="button"
                        onClick={handleUploadAvatar}
                        disabled={!avatarFile || isUploading}
                        className="px-6 py-2.5 rounded-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:shadow-lg hover:shadow-emerald-900/40 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-70 disabled:pointer-events-none flex items-center gap-2"
                      >
                        {isUploading && <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" />}
                        {selectedPet ? "Tải ảnh lên" : "Xác nhận chọn ảnh"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Delete Confirm Modal ── */}
      <AnimatePresence>
        {isDeleteModalOpen && selectedPet && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDeleteModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl p-6 text-center"
            >
              <div className="w-16 h-16 mx-auto bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
                <Trash2 className="size-8 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Xóa hồ sơ thú cưng?</h3>
              <p className="text-gray-500 dark:text-gray-400 mb-6">
                Bạn có chắc chắn muốn xóa hồ sơ của bé <strong className="text-gray-900 dark:text-white">{selectedPet.name}</strong> không? Hành động này không thể hoàn tác.
              </p>
              <div className="flex gap-3 w-full">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 py-3 rounded-xl font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  disabled={isSubmitting}
                  className="flex-1 py-3 rounded-xl font-medium bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
                >
                  {isSubmitting && <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" />}
                  Xóa hồ sơ
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
