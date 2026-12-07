"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar as CalendarIcon, Clock, Plus, X, Stethoscope, Scissors, Building, AlertTriangle, ChevronRight, ChevronLeft, ArrowLeft, Loader2, LayoutGrid, List } from "lucide-react";

import { appointmentService, PetItem, DoctorItem, GroomingServiceItem, RoomItem } from "@/services/appointment.service";
import { reviewService, Review } from "@/services/review.service";
import { boardingService } from "@/services/boarding.service";
import { useViewMode } from "@/hooks/useViewMode";
import LayoutToggle from "@/components/common/LayoutToggle";
import PaginationControl from "@/components/common/PaginationControl";

/* ═══════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════ */
interface AppointmentItem {
  id: string;
  _id?: string;
  petId: any;
  appointmentType: "MEDICAL" | "GROOMING" | "BOARDING";
  scheduledAt: string;
  estimatedDurationMinutes: number;
  status: string;
  // Boarding-specific fields
  checkIn?: string;
  checkOut?: string;
  roomNumber?: string;
  roomTier?: string;
  priceBreakdown?: {
    baseAmount: number;
    taxAmount: number;
    discountAmount: number;
    totalAmount: number;
  };
  depositAmount?: number;
  specialRequests?: string;
  cancelReason?: string;
  // Appointment-specific
  doctorId?: any;
  serviceId?: any;
  symptoms?: string;
  notes?: string;
}

type ServiceType = "MEDICAL" | "GROOMING" | "BOARDING" | null;

/* ═══════════════════════════════════════════════════
   SCHEMAS
   ═══════════════════════════════════════════════════ */
const medicalSchema = z.object({
  petId: z.string().min(1, "Vui lòng chọn thú cưng"),
  doctorId: z.string().min(1, "Vui lòng chọn bác sĩ"),
  scheduledDate: z.string().min(1, "Vui lòng chọn ngày").refine((val) => new Date(val) >= new Date(new Date().setHours(0,0,0,0)), "Không được chọn ngày trong quá khứ"),
  scheduledTime: z.string().min(1, "Vui lòng chọn giờ"),
  symptoms: z.string().optional(),
  notes: z.string().optional(),
});

const groomingSchema = z.object({
  petId: z.string().min(1, "Vui lòng chọn thú cưng"),
  staffId: z.string().min(1, "Vui lòng chọn nhân viên"),
  scheduledDate: z.string().min(1, "Vui lòng chọn ngày").refine((val) => new Date(val) >= new Date(new Date().setHours(0,0,0,0)), "Không được chọn ngày trong quá khứ"),
  scheduledTime: z.string().min(1, "Vui lòng chọn giờ").regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Giờ phải có định dạng HH:mm"),
  serviceIds: z.array(z.string()).min(1, "Vui lòng chọn ít nhất 1 dịch vụ"),
  coatType: z.string().optional(),
  specialRequests: z.string().optional(),
});

const boardingSchema = z.object({
  petId: z.string().min(1, "Vui lòng chọn thú cưng"),
  checkIn: z.string().min(1, "Vui lòng chọn ngày nhận phòng").refine((val) => new Date(val) >= new Date(new Date().setHours(0,0,0,0)), "Không được chọn ngày trong quá khứ"),
  checkOut: z.string().min(1, "Vui lòng chọn ngày trả phòng"),
  roomId: z.string().min(1, "Vui lòng chọn phòng"),
  specialRequests: z.string().optional(),
}).refine(data => new Date(data.checkOut) > new Date(data.checkIn), {
  message: "Ngày trả phòng phải sau ngày nhận phòng",
  path: ["checkOut"]
});

type MedicalFormValues = z.infer<typeof medicalSchema>;
type GroomingFormValues = z.infer<typeof groomingSchema>;
type BoardingFormValues = z.infer<typeof boardingSchema>;

const reviewSchema = z.object({
  rating: z.number().min(1, "Vui lòng chọn số sao từ 1 đến 5").max(5, "Số sao tối đa là 5"),
  comment: z.string().min(10, "Đánh giá tối thiểu 10 ký tự").max(500, "Đánh giá tối đa 500 ký tự"),
});
type ReviewFormValues = z.infer<typeof reviewSchema>;

const statusLabel: Record<string, { text: string; color: string }> = {
  SCHEDULED: { text: "Chờ xác nhận", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  CHECKED_IN: { text: "Đã Check-in", color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300" },
  IN_PROGRESS: { text: "Đang thực hiện", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
  COMPLETED: { text: "Hoàn thành", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" },
  CANCELLED: { text: "Đã hủy", color: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300" },
};

/* ═══════════════════════════════════════════════════
   PAGE COMPONENT
   ═══════════════════════════════════════════════════ */
export default function ManageAppointmentsPage() {
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [pets, setPets] = useState<PetItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [staffList, setStaffList] = useState<DoctorItem[]>([]);
  const [services, setServices] = useState<GroomingServiceItem[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<ServiceType>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewAppointmentId, setReviewAppointmentId] = useState<string | null>(null);

  // Dynamic Data State
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [availableRooms, setAvailableRooms] = useState<RoomItem[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);

  // View Mode & Pagination State
  const { viewMode, setViewMode } = useViewMode("appointmentsViewMode", "GRID");
  const [currentPage, setCurrentPage] = useState(1);

  // New UI States
  const [currentTab, setCurrentTab] = useState<"ALL" | "PENDING" | "COMPLETED" | "CANCELLED" | "IN_PROGRESS">("ALL");
  const [currentServiceFilter, setCurrentServiceFilter] = useState<"ALL" | "MEDICAL" | "GROOMING" | "BOARDING">("ALL");
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [dailyLogs, setDailyLogs] = useState<any[]>([]);
  const [isFetchingLogs, setIsFetchingLogs] = useState(false);

  const [itemsPerPage, setItemsPerPage] = useState(5);

  /* ── Fetch Initial Data ── */
  const fetchData = async () => {
    setLoading(true);
    try {
      const [aptItems, boardingItems, reviewItems] = await Promise.all([
        appointmentService.getAppointments(),
        boardingService.getMyBoardings(),
        reviewService.getReviews(),
      ]);

      const validBoardings = boardingItems.filter((b) => b.status !== "DRAFT");
      const mappedBoardings = validBoardings.map((b) => {
        let mappedStatus = b.status;
        if (b.status === "CONFIRMED") mappedStatus = "SCHEDULED";
        if (b.status === "CHECKED_OUT") mappedStatus = "COMPLETED";

        return {
          id: b._id,
          petId: b.petId,
          appointmentType: "BOARDING" as const,
          scheduledAt: b.checkIn,
          estimatedDurationMinutes: 0,
          status: mappedStatus,
          // Preserve all boarding-specific fields
          checkIn: b.checkIn,
          checkOut: b.checkOut,
          roomNumber: b.roomNumber,
          roomTier: (b as any).roomTier,
          priceBreakdown: b.priceBreakdown,
          depositAmount: b.depositAmount,
          specialRequests: (b as any).specialRequests,
          cancelReason: (b as any).cancelReason,
        } satisfies AppointmentItem;
      });

      const combined = [...(Array.isArray(aptItems) ? aptItems : []), ...mappedBoardings];
      combined.sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());

      setAppointments(combined);
      setReviews(reviewItems || []);
      setCurrentPage(1);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || "Không thể tải danh sách lịch hẹn.");
    } finally {
      setLoading(false);
    }
  };

  const fetchDependencies = async () => {
    try {
      const [resPets, resDoctors, resServices, resStaff] = await Promise.all([
        appointmentService.getMyPets(),
        appointmentService.getDoctors(),
        appointmentService.getGroomingServices(),
        appointmentService.getStaff(),
      ]);
      setPets(resPets);
      setDoctors(resDoctors);
      setServices(resServices);
      setStaffList(resStaff);
    } catch (err) {
      console.error("Failed to fetch dependencies", err);
    }
  };

  useEffect(() => {
    fetchData();
    fetchDependencies();
  }, []);

  /* ── Forms Setup ── */
  const medicalForm = useForm<MedicalFormValues>({ resolver: zodResolver(medicalSchema), defaultValues: { petId: "", doctorId: "", scheduledDate: "", scheduledTime: "", symptoms: "", notes: "" } });
  const groomingForm = useForm<GroomingFormValues>({ resolver: zodResolver(groomingSchema), defaultValues: { petId: "", staffId: "", scheduledDate: "", scheduledTime: "", serviceIds: [], coatType: "", specialRequests: "" } });
  const boardingForm = useForm<BoardingFormValues>({ resolver: zodResolver(boardingSchema), defaultValues: { petId: "", roomId: "", checkIn: "", checkOut: "", specialRequests: "" } });
  const reviewForm = useForm<ReviewFormValues>({ resolver: zodResolver(reviewSchema), defaultValues: { rating: 5, comment: "" } });

  /* ── Handlers ── */
  const handleOpenAdd = () => {
    setSelectedType(null);
    medicalForm.reset({ petId: pets.length === 1 ? (pets[0].id || pets[0]._id) : "" });
    groomingForm.reset({ petId: pets.length === 1 ? (pets[0].id || pets[0]._id) : "", staffId: "", serviceIds: [] });
    boardingForm.reset({ petId: pets.length === 1 ? (pets[0].id || pets[0]._id) : "" });
    setAvailableSlots([]);
    setAvailableRooms([]);
    setIsFormModalOpen(true);
  };

  // Watchers for dynamic fetching
  const watchMedDoctor = medicalForm.watch("doctorId");
  const watchMedDate = medicalForm.watch("scheduledDate");
  const watchBoardPet = boardingForm.watch("petId");
  const watchBoardCheckIn = boardingForm.watch("checkIn");
  const watchBoardCheckOut = boardingForm.watch("checkOut");
  const watchGroomingPet = groomingForm.watch("petId");
  const watchGroomingStaff = groomingForm.watch("staffId");
  const watchGroomingDate = groomingForm.watch("scheduledDate");
  const watchGroomingServices = groomingForm.watch("serviceIds");

  useEffect(() => {
    if (selectedType === "MEDICAL") {
      if (watchMedDoctor && watchMedDate) {
        setIsLoadingSlots(true);
        appointmentService.getDoctorAvailableSlots(watchMedDoctor, watchMedDate)
          .then(setAvailableSlots)
          .catch(() => toast.error("Lỗi khi tải khung giờ trống"))
          .finally(() => setIsLoadingSlots(false));
      } else {
        setAvailableSlots([]);
      }
    } else if (selectedType === "GROOMING") {
      if (watchGroomingStaff && watchGroomingDate && watchGroomingServices.length > 0) {
        setIsLoadingSlots(true);
        const duration = watchGroomingServices.reduce((acc, id) => {
          const svc = services.find((s: any) => (s.id || s._id) === id);
          return acc + (svc?.duration || 0);
        }, 0);

        appointmentService.getGroomingAvailableSlots(watchGroomingDate, watchGroomingStaff, duration)
          .then(setAvailableSlots)
          .catch(() => toast.error("Lỗi khi tải khung giờ trống"))
          .finally(() => setIsLoadingSlots(false));
      } else {
        setAvailableSlots([]);
      }
    }
  }, [selectedType, watchMedDoctor, watchMedDate, watchGroomingStaff, watchGroomingDate, watchGroomingServices, services]);

  useEffect(() => {
    if (selectedType === "BOARDING" && watchBoardPet && watchBoardCheckIn && watchBoardCheckOut) {
      if (new Date(watchBoardCheckOut) <= new Date(watchBoardCheckIn)) return;
      const pet = pets.find(p => (p.id || (p as any)._id) === watchBoardPet);
      if (!pet || !pet.species) return;
      
      setIsLoadingRooms(true);
      appointmentService.getAvailableRooms(watchBoardCheckIn, watchBoardCheckOut, pet.species)
        .then(setAvailableRooms)
        .catch(() => toast.error("Lỗi khi tải phòng trống"))
        .finally(() => setIsLoadingRooms(false));
    } else {
      setAvailableRooms([]);
    }
  }, [selectedType, watchBoardPet, watchBoardCheckIn, watchBoardCheckOut, pets]);

  // Submit Handlers
  const onSubmitMedical = async (data: MedicalFormValues) => {
    setIsSubmitting(true);
    try {
      await appointmentService.createMedicalAppointment(data);
      toast.success("Đặt lịch khám bệnh thành công!");
      setIsFormModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Đã xảy ra lỗi khi đặt lịch.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmitGrooming = async (data: GroomingFormValues) => {
    setIsSubmitting(true);
    try {
      const payload: any = {
        petId: data.petId,
        staffId: data.staffId,
        scheduledDate: data.scheduledDate,
        scheduledTime: data.scheduledTime,
        serviceIds: Array.isArray(data.serviceIds) ? data.serviceIds : [data.serviceIds],
      };
      if (data.coatType && data.coatType.trim() !== "") {
        payload.coatType = data.coatType;
      }
      if (data.specialRequests && data.specialRequests.trim() !== "") {
        payload.specialRequests = data.specialRequests;
      }

      await appointmentService.createGroomingAppointment(payload);
      toast.success("Đặt lịch làm đẹp thành công!");
      setIsFormModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Đã xảy ra lỗi khi đặt lịch.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmitBoarding = async (data: BoardingFormValues) => {
    setIsSubmitting(true);
    try {
      const payload = {
        ...data,
        checkIn: new Date(data.checkIn).toISOString(),
        checkOut: new Date(data.checkOut).toISOString(),
      };
      await appointmentService.createBoardingBooking(payload);
      toast.success("Đặt phòng lưu trú thành công! Vui lòng thanh toán cọc trong vòng 15 phút.");
      setIsFormModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Đã xảy ra lỗi khi đặt phòng.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenReview = (appointmentId: string) => {
    setReviewAppointmentId(appointmentId);
    const existingReview = reviews.find(r => r.referenceId === appointmentId);
    if (existingReview) {
      reviewForm.reset({ rating: existingReview.rating, comment: existingReview.comment });
    } else {
      reviewForm.reset({ rating: 5, comment: "" });
    }
    setIsReviewModalOpen(true);
  };

  const onSubmitReview = async (data: ReviewFormValues) => {
    if (!reviewAppointmentId) return;
    setIsSubmitting(true);
    try {
      const payload = {
        appointmentId: reviewAppointmentId,
        rating: data.rating,
        comment: data.comment,
      };
      await reviewService.createReview(payload);
      toast.success("Gửi đánh giá thành công!");
      setIsReviewModalOpen(false);
      setReviewAppointmentId(null);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Đã xảy ra lỗi khi gửi đánh giá.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDetail = (apt: any) => {
    setSelectedAppointment(apt);
    setIsDetailModalOpen(true);
  };

  const handleOpenCancel = (apt: any) => {
    setSelectedAppointment(apt);
    setCancelReason("");
    setIsCancelModalOpen(true);
  };

  const handleOpenLog = async (bookingId: string) => {
    setIsLogModalOpen(true);
    setIsFetchingLogs(true);
    setDailyLogs([]);
    try {
      const logs = await boardingService.getDailyLogs(bookingId);
      setDailyLogs(logs);
    } catch (err: any) {
      toast.error("Không thể tải nhật ký chăm sóc");
    } finally {
      setIsFetchingLogs(false);
    }
  };

  const submitCancel = async () => {
    if (!selectedAppointment) return;
    if (!cancelReason.trim()) {
      toast.error("Vui lòng nhập lý do hủy!");
      return;
    }
    setIsSubmitting(true);
    try {
      const id = selectedAppointment.id || selectedAppointment._id;
      if (selectedAppointment.appointmentType === "BOARDING") {
        await boardingService.cancelBoardingBooking(id, cancelReason);
      } else {
        await appointmentService.cancelAppointment(id, cancelReason);
      }
      toast.success("Hủy lịch thành công!");
      setIsCancelModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Lỗi khi hủy lịch.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredAppointments = appointments.filter((apt: any) => {
    // Service Filter
    if (currentServiceFilter !== "ALL" && apt.appointmentType !== currentServiceFilter) return false;

    // Status Filter
    if (currentTab === "ALL") return true;
    if (currentTab === "PENDING" && (apt.status === "SCHEDULED" || apt.status === "PENDING" || apt.status === "CONFIRMED")) return true;
    if (currentTab === "IN_PROGRESS" && (apt.status === "CHECKED_IN" || apt.status === "IN_PROGRESS")) return true;
    if (currentTab === "COMPLETED" && apt.status === "COMPLETED") return true;
    if (currentTab === "CANCELLED" && apt.status === "CANCELLED") return true;
    return false;
  });

  const totalPages = Math.ceil(filteredAppointments.length / itemsPerPage);
  const paginatedAppointments = filteredAppointments.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [currentTab, currentServiceFilter, itemsPerPage]);


  /* ═══════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════ */
  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 text-gray-100 min-h-screen animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-2">
            <CalendarIcon className="size-8 text-teal-500" />
            Lịch hẹn của tôi
          </h1>
          <p className="mt-1 text-gray-400">
            Quản lý và theo dõi các lịch hẹn Khám bệnh, Spa và Lưu chuồng.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-teal-600 text-white hover:bg-teal-700 transition-colors shadow-md"
          >
            <Plus className="size-5" /> Đặt lịch hẹn mới
          </button>
        </div>
      </div>

      {/* ── Filter Tabs & Service Filter ── */}
      <div className="flex flex-col md:flex-row justify-between gap-4 pb-2">
        <div className="flex overflow-x-auto gap-2 custom-scrollbar">
          {[
            { id: "ALL", label: "Tất cả" },
            { id: "PENDING", label: "Sắp tới" },
            { id: "IN_PROGRESS", label: "Đã check-in/Đang tiến hành" },
            { id: "COMPLETED", label: "Đã hoàn thành" },
            { id: "CANCELLED", label: "Đã hủy" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setCurrentTab(tab.id as any)}
              className={`px-5 py-2.5 rounded-xl font-bold text-sm whitespace-nowrap transition-all ${
                currentTab === tab.id
                  ? "bg-teal-600 text-white shadow-md"
                  : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="shrink-0 flex items-center gap-3">
          <select
            value={currentServiceFilter}
            onChange={(e) => setCurrentServiceFilter(e.target.value as any)}
            className="w-full md:w-auto bg-gray-800 text-white border border-gray-700/50 rounded-xl px-4 py-2.5 font-semibold text-sm outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer transition-colors"
          >
            <option value="ALL">Tất cả dịch vụ</option>
            <option value="MEDICAL">Khám bệnh</option>
            <option value="GROOMING">Spa / Làm đẹp</option>
            <option value="BOARDING">Lưu chuồng</option>
          </select>
          <LayoutToggle viewMode={viewMode} onViewModeChange={setViewMode} />
        </div>
      </div>
           {filteredAppointments.length > 0 && (
        <div >
          <PaginationControl
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            limit={itemsPerPage}
            onLimitChange={setItemsPerPage}
            total={filteredAppointments.length}
            startRecord={(currentPage - 1) * itemsPerPage + 1}
            endRecord={Math.min(currentPage * itemsPerPage, filteredAppointments.length)}
            recordLabel="lịch hẹn"
            className="!bg-gray-800/50 !border-gray-700/50"
          />
        </div>
      )}
      {/* ── Content List ── */}
      {filteredAppointments.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-gray-800/50 rounded-3xl border border-gray-700/50 border-dashed">
          <div className="text-6xl mb-4 opacity-50">😴</div>
          <h3 className="text-xl font-semibold text-gray-300">Không có lịch hẹn nào</h3>
          <p className="text-gray-500 mt-2">Chưa có lịch hẹn nào ở trạng thái này.</p>
        </div>
      ) : (
        <div className={viewMode === 'LIST' ? "flex flex-col gap-4" : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"}>
          <AnimatePresence>
            {paginatedAppointments.map((apt: any, i: number) => {
              const isMedical = apt.appointmentType === "MEDICAL";
              const isBoarding = apt.appointmentType === "BOARDING";
              const isGrooming = apt.appointmentType === "GROOMING";

              const petName = apt.petId?.name || "Thú cưng";
              const petBreed = apt.petId?.breed || "";

              let statusLabel = "Chờ xác nhận";
              let statusColorClass = "bg-amber-500/20 text-amber-400 border border-amber-500/30";
              if (apt.status === "COMPLETED") {
                statusLabel = "Hoàn thành";
                statusColorClass = "bg-green-500/20 text-green-400 border border-green-500/30";
              } else if (apt.status === "CANCELLED") {
                statusLabel = "Đã hủy";
                statusColorClass = "bg-red-500/20 text-red-400 border border-red-500/30";
              } else if (apt.status === "CHECKED_IN" || apt.status === "IN_PROGRESS") {
                statusLabel = apt.status === "CHECKED_IN" ? "Đã Check-in" : "Đang thực hiện";
                statusColorClass = "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30";
              }

              const date = new Date(apt.scheduledAt);

              return (
                <motion.div
                  key={apt.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.05 }}
                  className={`w-full bg-gray-800 rounded-2xl border border-gray-700/50 shadow-sm hover:border-teal-500/50 transition-colors group ${
                    viewMode === 'LIST' 
                      ? 'flex flex-col md:flex-row items-center gap-5 p-5' 
                      : 'flex flex-col p-6'
                  }`}
                >
                  {/* Top / Left: Icon & Status */}
                  <div className={`flex ${viewMode === 'LIST' ? 'shrink-0' : 'justify-between items-start w-full mb-4'}`}>
                    <div className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-inner ${isMedical ? 'bg-gradient-to-br from-blue-500 to-blue-700' : isBoarding ? 'bg-gradient-to-br from-purple-500 to-purple-700' : 'bg-gradient-to-br from-pink-500 to-pink-700'}`}>
                      {isMedical ? <Stethoscope className="size-7" /> : isBoarding ? <Building className="size-7" /> : <Scissors className="size-7" />}
                    </div>
                    {viewMode === 'GRID' && (
                      <div className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${statusColorClass}`}>
                        {statusLabel}
                      </div>
                    )}
                    {viewMode === 'LIST' && isBoarding && apt.roomNumber && (
                      <span className="ml-3 px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 text-[11px] font-bold border border-purple-500/30">
                        Phòng {apt.roomNumber}
                      </span>
                    )}
                  </div>

                  {/* Middle: Info */}
                  <div className={`flex-1 w-full flex ${viewMode === 'LIST' ? 'flex-col md:flex-row md:items-center justify-between gap-4' : 'flex-col gap-4'}`}>
                    <div>
                      <h3 className="text-lg font-bold text-white leading-tight">
                        {isMedical ? "Khám bệnh" : isBoarding ? "Lưu chuồng" : "Spa / Làm đẹp"}
                      </h3>
                      <div className="text-sm text-gray-400 mt-1">
                        {petName} {petBreed && <span className="opacity-75">({petBreed})</span>}
                      </div>
                    </div>

                    <div className={`flex items-center gap-6 ${viewMode === 'GRID' ? 'bg-gray-900/50 p-4 rounded-xl w-full justify-between' : ''}`}>
                      {isBoarding ? (
                        // Boarding: show check-in / check-out dates
                        <>
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                              <CalendarIcon className="size-3.5" /> Nhận phòng
                            </span>
                            <span className="text-sm font-bold text-gray-200 mt-1">
                              {apt.checkIn ? new Date(apt.checkIn).toLocaleDateString("vi-VN") : "--"}
                            </span>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                              <CalendarIcon className="size-3.5" /> Trả phòng
                            </span>
                            <span className="text-sm font-bold text-gray-200 mt-1">
                              {apt.checkOut ? new Date(apt.checkOut).toLocaleDateString("vi-VN") : "--"}
                            </span>
                          </div>
                          {viewMode === 'GRID' && apt.roomNumber && (
                            <div className="flex flex-col">
                              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                                <Building className="size-3.5" /> Phòng
                              </span>
                              <span className="text-sm font-bold text-purple-300 mt-1">
                                {apt.roomNumber}
                              </span>
                            </div>
                          )}
                        </>
                      ) : (
                        // Medical / Grooming: show date + time
                        <>
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                              <CalendarIcon className="size-3.5" /> Ngày Hẹn
                            </span>
                            <span className="text-sm font-bold text-gray-200 mt-1">
                              {date.toLocaleDateString("vi-VN")}
                            </span>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                              <Clock className="size-3.5" /> Giờ Hẹn
                            </span>
                            <span className="text-sm font-bold text-gray-200 mt-1">
                              {date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right: Actions & Status */}
                  <div className={`${viewMode === 'LIST' ? 'flex flex-row md:flex-col items-center justify-between w-full md:w-auto md:min-w-[140px] gap-3 border-t md:border-t-0 border-gray-700 pt-4 md:pt-0 pl-0 md:pl-4 md:border-l' : 'mt-4 pt-4 border-t border-gray-700'}`}>
                    {viewMode === 'LIST' && (
                      <div className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${statusColorClass} whitespace-nowrap`}>
                        {statusLabel}
                      </div>
                    )}

                    <div className={`flex flex-wrap items-center gap-2 ${viewMode === 'GRID' ? 'grid grid-cols-2' : ''}`}>
                      <button onClick={() => handleOpenDetail(apt)} className={`px-3 py-2 text-xs font-bold text-gray-300 hover:text-white bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors ${viewMode === 'GRID' ? 'w-full' : ''}`}>
                        Chi tiết
                      </button>
                      
                      {(apt.status === "SCHEDULED" || apt.status === "PENDING" || apt.status === "CONFIRMED") && (
                        <button onClick={() => handleOpenCancel(apt)} className={`px-3 py-2 text-xs font-bold text-red-400 hover:text-white bg-red-500/10 hover:bg-red-500 border border-red-500/30 hover:border-red-500 rounded-lg transition-colors ${viewMode === 'GRID' ? 'w-full' : ''}`}>
                          Hủy lịch
                        </button>
                      )}

                      {apt.appointmentType === "BOARDING" && (apt.status === "CHECKED_IN" || apt.status === "IN_PROGRESS") && (
                        <button onClick={() => handleOpenLog(apt.id)} className={`px-3 py-2 text-xs font-bold text-teal-400 hover:text-white bg-teal-500/10 hover:bg-teal-500 border border-teal-500/30 hover:border-teal-500 rounded-lg transition-colors ${viewMode === 'GRID' ? 'w-full' : ''}`}>
                          Nhật ký
                        </button>
                      )}

                      {apt.status === "COMPLETED" && (
                        (() => {
                          const hasReviewed = reviews.some(r => r.referenceId === apt.id);
                          return hasReviewed ? (
                            <button disabled className={`px-3 py-2 text-xs font-bold text-gray-500 bg-gray-700 rounded-lg cursor-not-allowed shadow-none ${viewMode === 'GRID' ? 'w-full' : ''}`}>
                              Đã đánh giá
                            </button>
                          ) : (
                            <button onClick={() => handleOpenReview(apt.id)} className={`px-3 py-2 text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 rounded-lg transition-colors shadow-md ${viewMode === 'GRID' ? 'w-full' : ''}`}>
                              Đánh giá
                            </button>
                          );
                        })()
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* ── Pagination Controls ── */}
     


      {/* ── Modals for Refactored Logic ── */}
      <AnimatePresence>
        {isDetailModalOpen && selectedAppointment && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsDetailModalOpen(false)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-lg bg-gray-900 rounded-3xl shadow-2xl overflow-hidden border border-gray-700">
              <div className="p-5 border-b border-gray-800 flex justify-between items-center bg-gray-800/50">
                <h3 className="text-xl font-bold text-white">Chi tiết Lịch hẹn</h3>
                <button onClick={() => setIsDetailModalOpen(false)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full transition-colors"><X className="size-5" /></button>
              </div>
              <div className="p-6 space-y-4 text-sm text-gray-300">
                <div className="flex justify-between border-b border-gray-800 pb-3">
                  <span className="text-gray-500">Mã Lịch Hẹn</span>
                  <span className="font-bold text-white font-mono text-xs">{selectedAppointment.id}</span>
                </div>
                <div className="flex justify-between border-b border-gray-800 pb-3">
                  <span className="text-gray-500">Dịch vụ</span>
                  <span className="font-bold text-white">{selectedAppointment.appointmentType === "MEDICAL" ? "Khám bệnh" : selectedAppointment.appointmentType === "BOARDING" ? "Lưu chuồng" : "Spa / Làm đẹp"}</span>
                </div>
                <div className="flex justify-between border-b border-gray-800 pb-3">
                  <span className="text-gray-500">Thú cưng</span>
                  <span className="font-bold text-white">{selectedAppointment.petId?.name}</span>
                </div>

                {selectedAppointment.appointmentType === "BOARDING" ? (
                  // Boarding-specific fields
                  <>
                    <div className="flex justify-between border-b border-gray-800 pb-3">
                      <span className="text-gray-500">Ngày nhận phòng</span>
                      <span className="font-bold text-white">
                        {selectedAppointment.checkIn ? new Date(selectedAppointment.checkIn).toLocaleDateString("vi-VN") : "--"}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-gray-800 pb-3">
                      <span className="text-gray-500">Ngày trả phòng</span>
                      <span className="font-bold text-white">
                        {selectedAppointment.checkOut ? new Date(selectedAppointment.checkOut).toLocaleDateString("vi-VN") : "--"}
                      </span>
                    </div>
                    {selectedAppointment.roomNumber && (
                      <div className="flex justify-between border-b border-gray-800 pb-3">
                        <span className="text-gray-500">Phòng</span>
                        <span className="font-bold text-purple-300">{selectedAppointment.roomNumber} ({selectedAppointment.roomTier})</span>
                      </div>
                    )}
                    {selectedAppointment.priceBreakdown && (
                      <div className="flex justify-between border-b border-gray-800 pb-3">
                        <span className="text-gray-500">Tổng tiền</span>
                        <span className="font-bold text-teal-300">
                          {selectedAppointment.priceBreakdown.totalAmount?.toLocaleString("vi-VN")}₫
                        </span>
                      </div>
                    )}
                    {selectedAppointment.depositAmount != null && (
                      <div className="flex justify-between border-b border-gray-800 pb-3">
                        <span className="text-gray-500">Đặt cọc</span>
                        <span className="font-bold text-amber-300">
                          {selectedAppointment.depositAmount?.toLocaleString("vi-VN")}₫
                        </span>
                      </div>
                    )}
                    {selectedAppointment.specialRequests && (
                      <div className="flex justify-between border-b border-gray-800 pb-3">
                        <span className="text-gray-500">Yêu cầu đặc biệt</span>
                        <span className="font-bold text-gray-200 text-right max-w-[60%]">{selectedAppointment.specialRequests}</span>
                      </div>
                    )}
                    {selectedAppointment.cancelReason && (
                      <div className="flex justify-between border-b border-gray-800 pb-3">
                        <span className="text-gray-500">Lý do hủy</span>
                        <span className="font-bold text-red-400 text-right max-w-[60%]">{selectedAppointment.cancelReason}</span>
                      </div>
                    )}
                  </>
                ) : (
                  // Medical / Grooming fields
                  <div className="flex justify-between border-b border-gray-800 pb-3">
                    <span className="text-gray-500">Ngày giờ</span>
                    <span className="font-bold text-white">{new Date(selectedAppointment.scheduledAt).toLocaleString("vi-VN")}</span>
                  </div>
                )}

                <div className="flex justify-between pb-3">
                  <span className="text-gray-500">Trạng thái</span>
                  <span className="font-bold text-teal-400">{selectedAppointment.status === "COMPLETED" ? "Hoàn thành" : selectedAppointment.status === "CANCELLED" ? "Đã hủy" : selectedAppointment.status === "CHECKED_IN" ? "Đã Check-in" : "Chờ xác nhận"}</span>
                </div>
              </div>
              <div className="p-5 border-t border-gray-800 bg-gray-800/30 flex justify-end">
                <button onClick={() => setIsDetailModalOpen(false)} className="px-5 py-2.5 rounded-xl bg-gray-700 hover:bg-gray-600 text-white font-bold transition-colors">Đóng</button>
              </div>
            </motion.div>
          </div>
        )}

        {isCancelModalOpen && selectedAppointment && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsCancelModalOpen(false)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-md bg-gray-900 rounded-3xl shadow-2xl overflow-hidden border border-red-900/50">
              <div className="p-6 flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center mb-4 text-red-500">
                  <AlertTriangle className="size-8" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Xác nhận Hủy Lịch</h3>
                <p className="text-sm text-gray-400 mb-6">Bạn có chắc chắn muốn hủy lịch hẹn cho bé <strong className="text-white">{selectedAppointment.petId?.name}</strong>{selectedAppointment.appointmentType === 'BOARDING' && selectedAppointment.checkIn ? <> nhận phòng vào ngày <strong className="text-white">{new Date(selectedAppointment.checkIn).toLocaleDateString('vi-VN')}</strong></> : <> vào lúc <strong className="text-white">{new Date(selectedAppointment.scheduledAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</strong></>} không? Hành động này không thể hoàn tác.</p>
                
                <div className="w-full text-left mb-6">
                  <label className="block text-sm font-bold text-gray-300 mb-2">Lý do hủy <span className="text-red-500">*</span></label>
                  <textarea 
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Vui lòng nhập lý do hủy lịch..." 
                    rows={3}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:ring-2 focus:ring-red-500 outline-none resize-none"
                  />
                </div>

                <div className="flex w-full gap-3">
                  <button onClick={() => setIsCancelModalOpen(false)} className="flex-1 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-white font-bold transition-colors">Quay lại</button>
                  <button onClick={submitCancel} disabled={isSubmitting} className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition-colors disabled:opacity-50 flex items-center justify-center">
                    {isSubmitting ? <Loader2 className="size-5 animate-spin" /> : "Xác nhận hủy"}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Form Modal ── */}
      <AnimatePresence>
        {isFormModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsFormModalOpen(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-2xl bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              
              {/* Modal Header */}
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center bg-gray-50 dark:bg-black/20 shrink-0">
                <div className="flex items-center gap-3">
                  {selectedType && (
                    <button onClick={() => setSelectedType(null)} className="p-1.5 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-full">
                      <ArrowLeft className="size-5" />
                    </button>
                  )}
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    {selectedType === "MEDICAL" ? "Đặt lịch Khám bệnh" : 
                     selectedType === "GROOMING" ? "Đặt lịch Làm đẹp" : 
                     selectedType === "BOARDING" ? "Đặt phòng Lưu chuồng" : 
                     "Chọn loại dịch vụ"}
                  </h3>
                </div>
                <button onClick={() => setIsFormModalOpen(false)} className="p-2 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-full transition-colors">
                  <X className="size-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto custom-scrollbar">
                {!selectedType ? (
                  <div className="grid gap-4 md:grid-cols-3">
                    <button onClick={() => setSelectedType("MEDICAL")} className="flex flex-col items-center p-6 text-center rounded-2xl border-2 border-transparent bg-blue-50 dark:bg-blue-900/10 hover:border-blue-500 hover:shadow-lg transition-all group">
                      <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                        <Stethoscope className="size-8 text-blue-600 dark:text-blue-400" />
                      </div>
                      <h4 className="font-bold text-gray-900 dark:text-white mb-2">Khám Bệnh</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Khám tổng quát, tiêm phòng, chẩn đoán bệnh</p>
                    </button>
                    <button onClick={() => setSelectedType("GROOMING")} className="flex flex-col items-center p-6 text-center rounded-2xl border-2 border-transparent bg-pink-50 dark:bg-pink-900/10 hover:border-pink-500 hover:shadow-lg transition-all group">
                      <div className="w-16 h-16 rounded-full bg-pink-100 dark:bg-pink-900/50 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                        <Scissors className="size-8 text-pink-600 dark:text-pink-400" />
                      </div>
                      <h4 className="font-bold text-gray-900 dark:text-white mb-2">Spa / Làm Đẹp</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Tắm, cắt tỉa lông, vệ sinh tai móng</p>
                    </button>
                    <button onClick={() => setSelectedType("BOARDING")} className="flex flex-col items-center p-6 text-center rounded-2xl border-2 border-transparent bg-purple-50 dark:bg-purple-900/10 hover:border-purple-500 hover:shadow-lg transition-all group">
                      <div className="w-16 h-16 rounded-full bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                        <Building className="size-8 text-purple-600 dark:text-purple-400" />
                      </div>
                      <h4 className="font-bold text-gray-900 dark:text-white mb-2">Lưu Chuồng</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Gửi chăm sóc thú cưng qua đêm</p>
                    </button>
                  </div>
                ) : (
                  <div className="animate-fade-in">
                    
                    {/* MEDICAL FORM */}
                    {selectedType === "MEDICAL" && (
                      <form id="medical-form" onSubmit={medicalForm.handleSubmit(onSubmitMedical)} className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-white mb-1">Thú cưng <span className="text-red-500">*</span></label>
                            <select {...medicalForm.register("petId")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white">
                              <option value="" disabled>Chọn thú cưng</option>
                              {pets.map((p) => <option key={p.id || (p as any)._id} value={p.id || (p as any)._id} className="dark:bg-gray-800">{p.name}</option>)}
                            </select>
                            {medicalForm.formState.errors.petId && <p className="text-red-500 text-xs mt-1">{medicalForm.formState.errors.petId.message}</p>}
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-white mb-1">Bác sĩ <span className="text-red-500">*</span></label>
                            <select {...medicalForm.register("doctorId")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white">
                              <option value="" disabled>Chọn bác sĩ</option>
                              {doctors.map((d) => <option key={d._id} value={d._id} className="dark:bg-gray-800">{d.fullName} {d.department ? `(${d.department})` : ""}</option>)}
                            </select>
                            {medicalForm.formState.errors.doctorId && <p className="text-red-500 text-xs mt-1">{medicalForm.formState.errors.doctorId.message}</p>}
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-white mb-1">Ngày hẹn <span className="text-red-500">*</span></label>
                            <input type="date" {...medicalForm.register("scheduledDate")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white [color-scheme:light] dark:[color-scheme:dark]" />
                            {medicalForm.formState.errors.scheduledDate && <p className="text-red-500 text-xs mt-1">{medicalForm.formState.errors.scheduledDate.message}</p>}
                          </div>
                          <div className="col-span-full">
                            <label className="block text-sm font-medium text-white mb-2">Khung giờ <span className="text-red-500">*</span></label>
                            {isLoadingSlots ? (
                              <div className="flex items-center justify-center py-8">
                                <Loader2 className="size-6 animate-spin text-primary-dark" />
                              </div>
                            ) : !watchMedDoctor || !watchMedDate ? (
                              <div className="text-center py-8 text-sm text-gray-500 bg-gray-50 dark:bg-black/20 rounded-xl border border-dashed border-gray-200 dark:border-gray-800">
                                Vui lòng chọn Bác sĩ và Ngày hẹn để xem khung giờ trống.
                              </div>
                            ) : availableSlots.length === 0 ? (
                              <div className="text-center py-6 text-sm text-red-600 bg-red-50 dark:bg-red-900/10 rounded-xl border border-red-100 dark:border-red-900/30">
                                👨‍⚕️ Bác sĩ hiện không có lịch làm việc vào ngày này.<br/>Vui lòng chọn ngày khác hoặc đổi Bác sĩ khác.
                              </div>
                            ) : (
                              <div className="grid grid-cols-4 gap-3">
                                {availableSlots.map((slot) => {
                                  const isSelected = medicalForm.watch("scheduledTime") === slot;
                                  return (
                                    <button
                                      key={slot}
                                      type="button"
                                      onClick={() => medicalForm.setValue("scheduledTime", slot, { shouldValidate: true })}
                                      className={`py-2 px-3 text-sm font-semibold rounded-xl border transition-all ${
                                        isSelected 
                                          ? "bg-primary-dark text-white border-primary-dark shadow-md scale-[1.02]" 
                                          : "bg-white dark:bg-black/20 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:border-primary-light hover:text-primary-dark dark:hover:text-primary-light hover:bg-primary-50 dark:hover:bg-primary-900/20"
                                      }`}
                                    >
                                      {slot}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                            <input type="hidden" {...medicalForm.register("scheduledTime")} />
                            {medicalForm.formState.errors.scheduledTime && <p className="text-red-500 text-xs mt-1">{medicalForm.formState.errors.scheduledTime.message}</p>}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-white mb-1">Triệu chứng lâm sàng</label>
                          <textarea {...medicalForm.register("symptoms")} rows={2} placeholder="Ví dụ: Nôn mửa, bỏ ăn..." className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white resize-none" />
                        </div>
                      </form>
                    )}

                    {/* GROOMING FORM */}
                    {selectedType === "GROOMING" && (
                      <form id="grooming-form" onSubmit={groomingForm.handleSubmit(onSubmitGrooming)} className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-white mb-1">Thú cưng <span className="text-red-500">*</span></label>
                            <select {...groomingForm.register("petId")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white">
                              <option value="" disabled>Chọn thú cưng</option>
                              {pets.map((p) => <option key={p.id || (p as any)._id} value={p.id || (p as any)._id} className="dark:bg-gray-800">{p.name}</option>)}
                            </select>
                            {groomingForm.formState.errors.petId && <p className="text-red-500 text-xs mt-1">{groomingForm.formState.errors.petId.message}</p>}
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-white mb-1">Kiểu lông (Tùy chọn)</label>
                            <input type="text" {...groomingForm.register("coatType")} placeholder="Dài, ngắn, xù..." className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white" />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-white mb-1">Nhân viên <span className="text-red-500">*</span></label>
                            <select {...groomingForm.register("staffId")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white">
                              <option value="" disabled>Chọn nhân viên</option>
                              {staffList.map((s) => <option key={s._id} value={s._id} className="dark:bg-gray-800">{s.fullName}</option>)}
                            </select>
                            {groomingForm.formState.errors.staffId && <p className="text-red-500 text-xs mt-1">{groomingForm.formState.errors.staffId.message}</p>}
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-white mb-1">Ngày hẹn <span className="text-red-500">*</span></label>
                            <input type="date" {...groomingForm.register("scheduledDate")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white [color-scheme:light] dark:[color-scheme:dark]" />
                            {groomingForm.formState.errors.scheduledDate && <p className="text-red-500 text-xs mt-1">{groomingForm.formState.errors.scheduledDate.message}</p>}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-white mb-2">Dịch vụ Spa <span className="text-red-500">*</span></label>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-48 overflow-y-auto p-3 border border-gray-200 dark:border-gray-800 rounded-xl custom-scrollbar">
                            {services.filter((svc) => {
                              if (!watchGroomingPet) return true;
                              const pet = pets.find(p => (p.id || (p as any)._id) === watchGroomingPet);
                              if (pet?.species && svc.petType) {
                                return pet.species === svc.petType;
                              }
                              return true;
                            }).map((svc: any) => (
                              <label key={svc.id || svc._id} className="flex flex-col justify-center p-3 bg-white dark:bg-black/20 hover:bg-primary-light/5 hover:border-primary-light/50 border border-gray-100 dark:border-white/5 rounded-xl cursor-pointer transition-all shadow-sm hover:shadow">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-3 mt-0.5">
                                    <input type="checkbox" value={svc.id || svc._id} {...groomingForm.register("serviceIds")} className="w-4 h-4 mt-0.5 text-primary-dark rounded border-gray-300 focus:ring-primary-dark" />
                                    <div className="flex flex-col">
                                      <span className="text-sm font-bold text-gray-900 dark:text-gray-100">{svc.name}</span>
                                      <span className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1"><Clock className="size-3" /> {svc.duration} phút</span>
                                    </div>
                                  </div>
                                  {svc.price && (
                                    <span className="text-sm font-bold text-primary-dark dark:text-primary-light whitespace-nowrap">
                                      {typeof svc.price === 'number' ? svc.price.toLocaleString("vi-VN") : svc.price}đ
                                    </span>
                                  )}
                                </div>
                              </label>
                            ))}
                            {watchGroomingPet && services.filter(svc => {
                              const pet = pets.find(p => (p.id || (p as any)._id) === watchGroomingPet);
                              return pet?.species && svc.petType && pet.species === svc.petType;
                            }).length === 0 && services.length > 0 && (
                              <div className="col-span-full text-center py-6 text-sm text-gray-500 flex flex-col items-center">
                                <span className="text-3xl mb-2">🐾</span>
                                Không có dịch vụ Spa nào phù hợp cho loài thú cưng này.
                              </div>
                            )}
                          </div>
                            {groomingForm.formState.errors.serviceIds && <p className="text-red-500 text-xs mt-1">{groomingForm.formState.errors.serviceIds.message}</p>}
                          </div>
                          <div className="col-span-full mt-4">
                            <label className="block text-sm font-medium text-white mb-2">Khung giờ <span className="text-red-500">*</span></label>
                            {isLoadingSlots ? (
                              <div className="flex items-center justify-center py-8">
                                <Loader2 className="size-6 animate-spin text-primary-dark" />
                              </div>
                            ) : !watchGroomingStaff || !watchGroomingDate || watchGroomingServices.length === 0 ? (
                              <div className="text-center py-8 text-sm text-gray-500 bg-gray-50 dark:bg-black/20 rounded-xl border border-dashed border-gray-200 dark:border-gray-800">
                                Vui lòng chọn Nhân viên, Ngày hẹn và ít nhất 1 dịch vụ Spa để xem khung giờ trống.
                              </div>
                            ) : availableSlots.length === 0 ? (
                              <div className="text-center py-6 text-sm text-red-600 bg-red-50 dark:bg-red-900/10 rounded-xl border border-red-100 dark:border-red-900/30">
                                👨‍⚕️ Nhân viên hiện không có lịch rảnh vào ngày này hoặc khung giờ không đủ thời gian.<br/>Vui lòng chọn ngày khác hoặc đổi Nhân viên khác.
                              </div>
                            ) : (
                              <div className="grid grid-cols-4 gap-3">
                                {availableSlots.map((slot) => {
                                  const isSelected = groomingForm.watch("scheduledTime") === slot;
                                  return (
                                    <button
                                      key={slot}
                                      type="button"
                                      onClick={() => groomingForm.setValue("scheduledTime", slot, { shouldValidate: true })}
                                      className={`py-2 px-3 text-sm font-semibold rounded-xl border transition-all ${
                                        isSelected 
                                          ? "bg-primary-dark text-white border-primary-dark shadow-md scale-[1.02]" 
                                          : "bg-white dark:bg-black/20 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:border-primary-light hover:text-primary-dark dark:hover:text-primary-light hover:bg-primary-50 dark:hover:bg-primary-900/20"
                                      }`}
                                    >
                                      {slot}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                            <input type="hidden" {...groomingForm.register("scheduledTime")} />
                            {groomingForm.formState.errors.scheduledTime && <p className="text-red-500 text-xs mt-1">{groomingForm.formState.errors.scheduledTime.message}</p>}
                          </div>

                        <div>
                          <label className="block text-sm font-medium text-white mb-1">Yêu cầu đặc biệt</label>
                          <textarea {...groomingForm.register("specialRequests")} rows={2} placeholder="Không cắt trụi, chỉ cạo bàn..." className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white resize-none" />
                        </div>
                      </form>
                    )}

                    {/* BOARDING FORM */}
                    {selectedType === "BOARDING" && (
                      <form id="boarding-form" onSubmit={boardingForm.handleSubmit(onSubmitBoarding)} className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-white mb-1">Thú cưng <span className="text-red-500">*</span></label>
                            <select {...boardingForm.register("petId")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white">
                              <option value="" disabled>Chọn thú cưng</option>
                              {pets.map((p) => <option key={p.id || (p as any)._id} value={p.id || (p as any)._id} className="dark:bg-gray-800">{p.name}</option>)}
                            </select>
                            {boardingForm.formState.errors.petId && <p className="text-red-500 text-xs mt-1">{boardingForm.formState.errors.petId.message}</p>}
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-white mb-1">Ngày gửi <span className="text-red-500">*</span></label>
                            <input type="date" {...boardingForm.register("checkIn")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white [color-scheme:light] dark:[color-scheme:dark]" />
                            {boardingForm.formState.errors.checkIn && <p className="text-red-500 text-xs mt-1">{boardingForm.formState.errors.checkIn.message}</p>}
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-white mb-1">Ngày đón <span className="text-red-500">*</span></label>
                            <input type="date" disabled={!watchBoardCheckIn} {...boardingForm.register("checkOut")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white disabled:opacity-50 [color-scheme:light] dark:[color-scheme:dark]" />
                            {boardingForm.formState.errors.checkOut && <p className="text-red-500 text-xs mt-1">{boardingForm.formState.errors.checkOut.message}</p>}
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-white mb-1">Phòng khả dụng <span className="text-red-500">*</span></label>
                            <select disabled={!watchBoardPet || !watchBoardCheckIn || !watchBoardCheckOut || isLoadingRooms} {...boardingForm.register("roomId")} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white disabled:opacity-50">
                              <option value="" disabled>{isLoadingRooms ? "Đang tải..." : "Chọn phòng"}</option>
                              {availableRooms.map((r) => <option key={r._id} value={r._id} className="dark:bg-gray-800">Phòng {r.roomNumber} ({r.type}) - {r.pricePerNight.toLocaleString('vi-VN')}đ/đêm</option>)}
                            </select>
                            {boardingForm.formState.errors.roomId && <p className="text-red-500 text-xs mt-1">{boardingForm.formState.errors.roomId.message}</p>}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-white mb-1">Ghi chú lưu chuồng</label>
                          <textarea {...boardingForm.register("specialRequests")} rows={2} placeholder="Thói quen ăn uống, lưu ý chuồng trại..." className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white resize-none" />
                        </div>
                      </form>
                    )}

                  </div>
                )}
              </div>

              {/* Modal Footer */}
              {selectedType && (
                <div className="p-5 border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-black/20 flex justify-end gap-3 shrink-0">
                  <button type="button" onClick={() => setIsFormModalOpen(false)} className="px-5 py-2.5 rounded-xl font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors">
                    Hủy
                  </button>
                  <button 
                    form={selectedType === "MEDICAL" ? "medical-form" : selectedType === "GROOMING" ? "grooming-form" : "boarding-form"}
                    type="submit" 
                    disabled={isSubmitting} 
                    className="px-6 py-2.5 rounded-xl font-medium bg-primary-dark text-white hover:bg-secondary-dark transition-colors flex items-center gap-2"
                  >
                    {isSubmitting && <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" />}
                    Xác nhận đặt lịch
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Review Modal ── */}
      <AnimatePresence>
        {isReviewModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  {reviewAppointmentId && reviews.some(r => r.referenceId === reviewAppointmentId) ? "Chi tiết đánh giá" : "Đánh giá dịch vụ"}
                </h2>
                <button onClick={() => setIsReviewModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"><X className="size-6" /></button>
              </div>
              <div className="p-6 overflow-y-auto">
                <form id="review-form" onSubmit={reviewForm.handleSubmit(onSubmitReview)} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-white mb-1">Đánh giá (Số sao) <span className="text-red-500">*</span></label>
                    <select {...reviewForm.register("rating", { valueAsNumber: true })} className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none transition-all !text-white">
                      <option value={5} className="bg-neutral-900 text-white">⭐⭐⭐⭐⭐ (5 sao)</option>
                      <option value={4} className="bg-neutral-900 text-white">⭐⭐⭐⭐ (4 sao)</option>
                      <option value={3} className="bg-neutral-900 text-white">⭐⭐⭐ (3 sao)</option>
                      <option value={2} className="bg-neutral-900 text-white">⭐⭐ (2 sao)</option>
                      <option value={1} className="bg-neutral-900 text-white">⭐ (1 sao)</option>
                    </select>
                    {reviewForm.formState.errors.rating && <p className="text-red-500 text-xs mt-1">{reviewForm.formState.errors.rating.message}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white mb-1">Nhận xét <span className="text-red-500">*</span></label>
                    <textarea {...reviewForm.register("comment")} rows={4} placeholder="Chia sẻ trải nghiệm của bạn..." className="w-full px-4 py-2.5 rounded-xl border border-emerald-900/30 !bg-black/40 focus:ring-2 focus:ring-primary-dark outline-none resize-none !text-white" />
                    {reviewForm.formState.errors.comment && <p className="text-red-500 text-xs mt-1">{reviewForm.formState.errors.comment.message}</p>}
                  </div>
                </form>
              </div>
              <div className="p-6 border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 flex justify-end gap-3">
                <button type="button" onClick={() => setIsReviewModalOpen(false)} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">Hủy</button>
                <button type="submit" form="review-form" disabled={isSubmitting} className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary-dark text-white hover:bg-secondary-dark transition-colors disabled:opacity-50">
                  {isSubmitting ? "Đang xử lý..." : (reviewAppointmentId && reviews.some(r => r.referenceId === reviewAppointmentId) ? "Cập nhật đánh giá" : "Gửi đánh giá")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Daily Logs Modal ── */}
      <AnimatePresence>
        {isLogModalOpen && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="w-full max-w-2xl bg-gray-900 rounded-3xl shadow-2xl overflow-hidden border border-teal-900/50 flex flex-col max-h-[90vh]">
              <div className="flex items-center justify-between p-5 border-b border-gray-800 bg-gray-800/50">
                <h2 className="text-xl font-bold text-white font-display">Nhật ký chăm sóc</h2>
                <button onClick={() => setIsLogModalOpen(false)} className="text-gray-400 hover:text-white hover:bg-gray-700 p-2 rounded-full transition-colors"><X className="size-5" /></button>
              </div>
              
              <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
                {isFetchingLogs ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                    <p className="text-gray-400">Đang tải nhật ký...</p>
                  </div>
                ) : dailyLogs.length === 0 ? (
                  <div className="text-center py-12 bg-black/20 rounded-2xl border border-gray-800">
                    <div className="text-4xl mb-3 opacity-50">📝</div>
                    <h3 className="text-lg font-medium text-gray-300">Chưa có nhật ký nào</h3>
                    <p className="text-gray-500 text-sm mt-1">Thú cưng chưa có ghi chép chăm sóc hàng ngày.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {dailyLogs.map((log: any, idx: number) => (
                      <div key={log._id || idx} className="bg-black/30 border border-teal-900/30 rounded-2xl p-5 relative">
                        <div className="absolute top-5 right-5 text-sm font-bold text-teal-400 bg-teal-500/10 px-3 py-1 rounded-full border border-teal-500/20">
                          {new Date(log.date).toLocaleDateString('vi-VN')} {new Date(log.date).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        
                        <h4 className="text-lg font-bold text-white mb-4">Báo cáo ngày {new Date(log.date).toLocaleDateString('vi-VN')}</h4>
                        
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                          <div className="bg-gray-800/50 p-3 rounded-xl border border-gray-700/50">
                            <p className="text-xs text-gray-400 uppercase font-semibold mb-1">Nhiệt độ</p>
                            <p className="text-white font-bold">{log.temperatureCelsius}°C</p>
                          </div>
                          <div className="bg-gray-800/50 p-3 rounded-xl border border-gray-700/50">
                            <p className="text-xs text-gray-400 uppercase font-semibold mb-1">Ăn uống</p>
                            <p className="text-white font-bold">{log.dietStatus}</p>
                          </div>
                          <div className="bg-gray-800/50 p-3 rounded-xl border border-gray-700/50">
                            <p className="text-xs text-gray-400 uppercase font-semibold mb-1">Hoạt động</p>
                            <p className="text-white font-bold">{log.activityLevel}</p>
                          </div>
                          <div className="bg-gray-800/50 p-3 rounded-xl border border-gray-700/50">
                            <p className="text-xs text-gray-400 uppercase font-semibold mb-1">Người phụ trách</p>
                            <p className="text-white font-bold text-sm truncate">{log.staffId?.fullName || "Nhân viên"}</p>
                          </div>
                        </div>

                        {log.behavior && (
                          <div className="mb-4">
                            <p className="text-sm text-gray-400 font-semibold mb-1">Hành vi / Tình trạng chung</p>
                            <p className="text-gray-200 bg-gray-800/30 p-3 rounded-xl text-sm leading-relaxed">{log.behavior}</p>
                          </div>
                        )}

                        {log.photos && log.photos.length > 0 && (
                          <div>
                            <p className="text-sm text-gray-400 font-semibold mb-2">Hình ảnh đính kèm</p>
                            <div className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar">
                              {log.photos.map((photo: string, pIdx: number) => (
                                <img key={pIdx} src={`${process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '')}${photo}`} alt="Daily Log" className="w-24 h-24 object-cover rounded-xl border border-gray-700 shrink-0" />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
