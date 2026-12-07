import api from "@/lib/api";

export interface AuditLogUser {
  id: string;
  email: string;
  fullName: string;
}

export interface AuditLog {
  id: string;
  performedBy: AuditLogUser;
  action: string;
  targetUser: AuditLogUser | null;
  oldValue: any;
  newValue: any;
  reason: string;
  result: "SUCCESS" | "FAILED";
  ipAddress: string;
  userAgent: string;
  timestamp: string;
}

export interface PaginatedAuditLogsResponse {
  items: AuditLog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export const auditLogService = {
  getAuditLogs: async (params?: any): Promise<PaginatedAuditLogsResponse> => {
    const response = await api.get("/audit-logs", { params });
    return response.data.data;
  },
};
