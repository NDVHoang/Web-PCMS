import api from "@/lib/api";


export interface SizeTier {
  size: "SMALL" | "MEDIUM" | "LARGE" | "XLARGE";
  price: number;
  extraMinutes?: number;
}

export interface GroomingServiceDto {
  name: string;
  petType: "DOG" | "CAT";
  category: "BATH" | "TRIM" | "SPA" | "NAIL" | "FULL_PACKAGE" | "SPECIALTY";
  price: number;
  duration: number;
  description?: string;
  isActive?: boolean;
  sizeTiers?: SizeTier[];
}

export const groomingService = {
  getServices: async (params?: { page?: number; limit?: number; petType?: string; size?: string }) => {
    const res = await api.get("grooming-services", { params });
    return res.data;
  },

  createService: async (data: GroomingServiceDto) => {
    const res = await api.post("grooming-services", data);
    return res.data;
  },

  updateService: async (id: string, data: Partial<GroomingServiceDto>) => {
    const res = await api.patch(`grooming-services/${id}`, data);
    return res.data;
  },

  deleteService: async (id: string) => {
    const res = await api.delete(`grooming-services/${id}`);
    return res.data;
  },
};
