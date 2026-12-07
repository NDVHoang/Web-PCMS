import api from "@/lib/api";

export interface LeaveRequest {
  _id: string;
  employeeId: { _id: string; fullName: string; email: string; role: string; phone?: string } | string;
  dateFrom: string;
  dateTo: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";
  resolutionType?: "REASSIGN" | "RESCHEDULE" | "CANCEL";
  affectedCount: number;
  reviewedBy?: { _id: string; fullName: string; email: string; role: string } | string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateLeaveRequestStatusDto {
  status: "APPROVED" | "REJECTED";
  resolutionType?: "REASSIGN" | "RESCHEDULE" | "CANCEL";
}

export const leaveRequestService = {
  create: async (data: { dateFrom: string; dateTo: string; reason: string }): Promise<LeaveRequest> => {
    const response = await api.post("/leave-requests", data);
    return response.data.data;
  },

  getLeaveRequests: async (params?: any): Promise<LeaveRequest[]> => {
    const response = await api.get("/leave-requests", { params });
    return response.data.data;
  },

  updateStatus: async (id: string, data: UpdateLeaveRequestStatusDto): Promise<LeaveRequest> => {
    const response = await api.patch(`/leave-requests/${id}/status`, data);
    return response.data.data;
  },
};
