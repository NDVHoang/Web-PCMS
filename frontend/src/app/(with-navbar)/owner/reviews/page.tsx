"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { Star, MessageSquareHeart, CheckCircle, Clock, X, Calendar as CalendarIcon, History, LayoutGrid, List } from "lucide-react";

import { appointmentService, PetItem } from "@/services/appointment.service";
import { reviewService, Review } from "@/services/review.service";
import { useViewMode } from "@/hooks/useViewMode";

/* ═══════════════════════════════════════════════════
   TYPES & SCHEMAS
   ═══════════════════════════════════════════════════ */
const reviewSchema = z.object({
  rating: z.number().min(1, "Vui lòng chọn số sao từ 1 đến 5").max(5, "Số sao tối đa là 5"),
  comment: z.string().min(10, "Đánh giá tối thiểu 10 ký tự").max(500, "Đánh giá tối đa 500 ký tự"),
});
type ReviewFormValues = z.infer<typeof reviewSchema>;

export default function OwnerReviewsPage() {
  const [activeTab, setActiveTab] = useState<"WAITING" | "HISTORY">("WAITING");
  const { viewMode, setViewMode } = useViewMode("reviewsViewMode", "LIST");

  const [completedAppointments, setCompletedAppointments] = useState<any[]>([]);
  const [reviewsHistory, setReviewsHistory] = useState<Review[]>([]);
  const [pets, setPets] = useState<PetItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hoveredStar, setHoveredStar] = useState(0);

  const reviewForm = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 5, comment: "" },
  });

  /* ── Fetch Data ── */
  const fetchData = async () => {
    setLoading(true);
    try {
      const [aptRes, reviewRes, petRes] = await Promise.all([
        appointmentService.getAppointments({ status: "COMPLETED" }),
        reviewService.getReviews(),
        appointmentService.getMyPets(),
      ]);

      const aptItems = Array.isArray(aptRes) ? aptRes : [];
      setReviewsHistory(reviewRes || []);
      setPets(petRes || []);

      // Filter out appointments that are already reviewed
      const reviewedAppointmentIds = new Set(
        (reviewRes || []).map((r) => r.referenceId?.toString())
      );
      
      const unreviewed = aptItems.filter((apt) => {
        const idStr = apt.id || apt._id;
        return !reviewedAppointmentIds.has(idStr?.toString());
      });

      // Sort by scheduledDate descending
      unreviewed.sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());

      setCompletedAppointments(unreviewed);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi tải dữ liệu");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  /* ── Handlers ── */
  const handleOpenReview = (apt: any) => {
    setSelectedAppointment(apt);
    reviewForm.reset({ rating: 5, comment: "" });
    setHoveredStar(0);
    setIsReviewModalOpen(true);
  };

  const onSubmitReview = async (data: ReviewFormValues) => {
    if (!selectedAppointment) return;
    setIsSubmitting(true);
    try {
      await reviewService.createReview({
        appointmentId: selectedAppointment.id || selectedAppointment._id,
        rating: data.rating,
        comment: data.comment,
      });
      toast.success("Gửi đánh giá thành công! Cảm ơn bạn.");
      setIsReviewModalOpen(false);
      fetchData(); // Refresh data to move it to history
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Đã xảy ra lỗi khi gửi đánh giá.");
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ── Helpers ── */
  const getPetName = (petId: any) => {
    const idStr = typeof petId === "object" ? (petId?.id || petId?._id) : petId;
    const pet = pets.find((p) => (p.id || p._id) === idStr);
    return pet?.name || petId?.name || "Thú cưng";
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`size-4 ${star <= rating ? "fill-amber-400 text-amber-400" : "fill-gray-200 text-gray-200"}`}
          />
        ))}
      </div>
    );
  };

  const currentRating = reviewForm.watch("rating");

  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-primary-dark dark:text-primary-light flex items-center gap-3">
            <MessageSquareHeart className="size-8 text-primary-main" />
            Đánh giá Dịch vụ
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Những đóng góp của bạn giúp phòng khám không ngừng cải thiện và mang lại trải nghiệm tốt nhất cho thú cưng.
          </p>
        </div>
        <div className="hidden md:flex items-center bg-gray-100 dark:bg-gray-800 p-1 rounded-xl shrink-0">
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
      </div>

      {/* ── Tabs ── */}
      <div className="flex items-center gap-4 border-b border-gray-200 dark:border-neutral-dark">
        <button
          onClick={() => setActiveTab("WAITING")}
          className={`flex items-center gap-2 pb-4 text-sm font-bold border-b-2 transition-colors ${
            activeTab === "WAITING"
              ? "border-primary-main text-primary-main"
              : "border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
          }`}
        >
          <Clock className="size-4" /> Chờ duyệt ({reviewsHistory.filter(r => r.status === "PENDING_MODERATION").length})
        </button>
        <button
          onClick={() => setActiveTab("HISTORY")}
          className={`flex items-center gap-2 pb-4 text-sm font-bold border-b-2 transition-colors ${
            activeTab === "HISTORY"
              ? "border-primary-main text-primary-main"
              : "border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
          }`}
        >
          <History className="size-4" /> Lịch sử đánh giá ({reviewsHistory.filter(r => r.status !== "PENDING_MODERATION").length})
        </button>
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="w-8 h-8 rounded-full border-4 border-primary-main border-t-transparent animate-spin" />
        </div>
      ) : (
        <div className={viewMode === "GRID" ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" : "flex flex-col gap-4"}>
          {(() => {
            const displayReviews = reviewsHistory.filter((review) => 
              activeTab === "WAITING" ? review.status === "PENDING_MODERATION" : review.status !== "PENDING_MODERATION"
            );

            if (displayReviews.length === 0) {
              return (
                <div className="py-20 text-center rounded-3xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-white/[0.02]">
                  {activeTab === "WAITING" ? (
                    <Clock className="size-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
                  ) : (
                    <History className="size-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
                  )}
                  <p className="text-gray-500">
                    {activeTab === "WAITING" ? "Không có đánh giá nào đang chờ duyệt." : "Bạn chưa có lịch sử đánh giá nào."}
                  </p>
                </div>
              );
            }

            return displayReviews.map((review) => (
              <div key={review._id} className={`p-6 rounded-2xl bg-white dark:bg-secondary-dark border border-gray-100 dark:border-neutral-dark shadow-sm flex ${viewMode === "LIST" ? "flex-col md:flex-row gap-6 md:items-start" : "flex-col gap-4"}`}>
                <div className={`flex justify-between items-start ${viewMode === "LIST" ? "md:w-1/3 shrink-0" : ""}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-900/30 flex justify-center items-center text-orange-500">
                      <MessageSquareHeart className="size-5" />
                    </div>
                    <div>
                      {renderStars(review.rating)}
                      <div className="text-xs text-gray-400 mt-1">
                        {new Date(review.createdAt).toLocaleDateString("vi-VN")}
                      </div>
                    </div>
                  </div>
                  {viewMode === "GRID" && (
                    <div>
                      {review.status === "PENDING_MODERATION" && <span className="px-3 py-1 bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 text-xs font-bold rounded-full">ĐANG DUYỆT</span>}
                      {review.status === "APPROVED" && <span className="px-3 py-1 bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400 text-xs font-bold rounded-full">ĐÃ HIỂN THỊ</span>}
                      {review.status === "REJECTED" && <span className="px-3 py-1 bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400 text-xs font-bold rounded-full">TỪ CHỐI</span>}
                    </div>
                  )}
                </div>
                
                <div className={`flex-1 flex flex-col ${viewMode === "LIST" ? "" : ""}`}>
                  <p className="text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-black/20 p-4 rounded-xl italic">
                    "{review.comment}"
                  </p>
                  {review.status === "REJECTED" && review.rejectionReason && (
                    <p className="mt-3 text-sm text-red-500">
                      <span className="font-bold">Lý do từ chối:</span> {review.rejectionReason}
                    </p>
                  )}
                </div>

                {viewMode === "LIST" && (
                  <div className="w-full md:w-auto md:min-w-[120px] flex justify-end md:justify-center">
                    {review.status === "PENDING_MODERATION" && <span className="px-3 py-1 bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 text-xs font-bold rounded-full">ĐANG DUYỆT</span>}
                    {review.status === "APPROVED" && <span className="px-3 py-1 bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400 text-xs font-bold rounded-full">ĐÃ HIỂN THỊ</span>}
                    {review.status === "REJECTED" && <span className="px-3 py-1 bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400 text-xs font-bold rounded-full">TỪ CHỐI</span>}
                  </div>
                )}
              </div>
            ));
          })()}
        </div>
      )}

      {/* ── Modal Đánh Giá ── */}
      <AnimatePresence>
        {isReviewModalOpen && selectedAppointment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white dark:bg-secondary-dark rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-neutral-dark bg-gray-50 dark:bg-black/20">
                <h2 className="text-2xl font-bold font-display text-gray-900 dark:text-white">Gửi Đánh Giá</h2>
                <button
                  onClick={() => setIsReviewModalOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-full transition-colors"
                >
                  <X className="size-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto">
                <div className="mb-6 p-4 bg-primary-50 dark:bg-primary-900/10 rounded-2xl border border-primary-100 dark:border-primary-900/20">
                  <p className="text-sm font-semibold text-primary-dark dark:text-primary-light">
                    Dịch vụ: {selectedAppointment.appointmentType === "MEDICAL" ? "Khám bệnh" : "Làm đẹp/Spa"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Cho bé: {getPetName(selectedAppointment.petId)}
                  </p>
                </div>

                <form id="review-form" onSubmit={reviewForm.handleSubmit(onSubmitReview)} className="space-y-6">
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <label className="text-sm font-bold text-gray-700 dark:text-gray-300">Trải nghiệm của bạn thế nào? <span className="text-red-500">*</span></label>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoveredStar(star)}
                          onMouseLeave={() => setHoveredStar(0)}
                          onClick={() => {
                            reviewForm.setValue("rating", star, { shouldValidate: true });
                          }}
                          className="p-1 transition-transform hover:scale-125 focus:outline-none"
                        >
                          <Star
                            className={`size-10 transition-colors ${
                              star <= (hoveredStar || currentRating)
                                ? "fill-amber-400 text-amber-400"
                                : "fill-gray-200 text-gray-200 dark:fill-gray-700 dark:text-gray-700"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    {reviewForm.formState.errors.rating && (
                      <p className="text-red-500 text-xs">{reviewForm.formState.errors.rating.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
                      Chia sẻ thêm (Ít nhất 10 ký tự) <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      {...reviewForm.register("comment")}
                      rows={4}
                      placeholder="Bác sĩ rất nhiệt tình, bé nhà mình rất thích..."
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 dark:border-neutral-dark bg-transparent focus:border-primary-main outline-none dark:text-white resize-none transition-colors"
                    />
                    {reviewForm.formState.errors.comment && (
                      <p className="text-red-500 text-xs mt-1">{reviewForm.formState.errors.comment.message}</p>
                    )}
                  </div>
                </form>
              </div>

              <div className="p-6 border-t border-gray-100 dark:border-neutral-dark bg-gray-50 dark:bg-black/20 flex gap-4">
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(false)}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-gray-700 dark:text-gray-300 bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  form="review-form"
                  disabled={isSubmitting}
                  className="flex-1 py-3 rounded-xl text-sm font-bold bg-primary-main text-white hover:bg-primary-dark transition-colors disabled:opacity-50 flex justify-center items-center"
                >
                  {isSubmitting ? (
                    <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  ) : (
                    "Gửi đánh giá"
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
