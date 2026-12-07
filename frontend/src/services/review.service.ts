import api from "@/lib/api";

export interface Review {
  _id: string;
  ownerId: string | any;
  referenceId: string | any;
  referenceType: string;
  rating: number;
  comment: string;
  status: "PENDING_MODERATION" | "APPROVED" | "REJECTED";
  rejectionReason?: string;
  moderatedBy?: string | any;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateReviewStatusDto {
  status: "APPROVED" | "REJECTED";
  rejectionReason?: string;
}

export const reviewService = {
  // Gửi đánh giá dịch vụ
  createReview: async (payload: {
    appointmentId: string;
    rating: number;
    comment: string;
  }) => {
    const response = await api.post("/reviews", payload);
    return response.data;
  },

  // Admin lấy danh sách đánh giá
  getReviews: async (params?: any): Promise<Review[]> => {
    const response = await api.get("/reviews", { params });
    return response.data.data;
  },

  // Admin cập nhật trạng thái đánh giá
  updateStatus: async (id: string, data: UpdateReviewStatusDto): Promise<Review> => {
    const response = await api.patch(`/reviews/${id}/status`, data);
    return response.data.data;
  },
};
