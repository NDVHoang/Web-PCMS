import api from "@/lib/api";

export const medicalRecordService = {
  getMedicalRecords: async (params?: any) => {
    const response = await api.get("/medical-records", { params });
    return response.data.data.items || [];
  },

  recordLabResult: async (id: string, payload: { testCode: string; resultData: any; fileUrl?: string }) => {
    const response = await api.patch(`/medical-records/${id}/lab-results`, payload);
    return response.data;
  },
};
