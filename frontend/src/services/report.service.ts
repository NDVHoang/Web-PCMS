import api from "@/lib/api";

export interface KPISummary {
  totalRevenue: number;
  occupancyRate: number;
  topDiseases: { name: string; count: number }[];
  newPetsRegistered: number;
}

export interface RevenueDataPoint {
  date: string;
  revenue: number;
}

export interface PetRegistrationDataPoint {
  date: string;
  count: number;
}

export interface ServiceUsageDataPoint {
  serviceName: string;
  count: number;
  revenue: number;
}

export interface HealthTrendDataPoint {
  petId: string;
  petName: string;
  species: string;
  issue: string;
  date: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
}

export const reportService = {
  getKPISummary: async (params?: any): Promise<any> => {
    const apiParams = { startDate: params?.dateFrom, endDate: params?.dateTo };
    const response = await api.get("/reports/kpi-summary", { params: apiParams });
    return response.data.data;
  },

  getRevenueReport: async (params?: any): Promise<RevenueDataPoint[]> => {
    const groupBy = params?.dateFrom && new Date(params.dateTo).getTime() - new Date(params.dateFrom).getTime() > 90 * 24 * 60 * 60 * 1000 ? 'month' : 'day';
    const apiParams = { startDate: params?.dateFrom, endDate: params?.dateTo, groupBy };
    const response = await api.get("/reports/revenue", { params: apiParams });
    const rows = response.data.data.breakdown;
    if (!Array.isArray(rows)) throw new Error("Missing revenue breakdown");
    return rows;
  },

  getPetRegistrationsReport: async (params?: any): Promise<PetRegistrationDataPoint[]> => {
    const groupBy = params?.dateFrom && new Date(params.dateTo).getTime() - new Date(params.dateFrom).getTime() > 90 * 24 * 60 * 60 * 1000 ? 'month' : 'day';
    const apiParams = { startDate: params?.dateFrom, endDate: params?.dateTo, groupBy };
    const response = await api.get("/reports/pet-registrations", { params: apiParams });
    return response.data.data;
  },

  getServiceUsageReport: async (params?: any): Promise<ServiceUsageDataPoint[]> => {
    const apiParams = { startDate: params?.dateFrom, endDate: params?.dateTo, limit: 5 };
    const response = await api.get("/reports/service-usage", { params: apiParams });
    return response.data.data;
  },

  getHealthTrendsReport: async (params?: any): Promise<any[]> => {
    const apiParams = { startDate: params?.dateFrom, endDate: params?.dateTo };
    const response = await api.get("/reports/health-trends", { params: apiParams });
    return response.data.data;
  },
};
