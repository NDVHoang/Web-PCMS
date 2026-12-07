import api from "@/lib/api";

export interface LabService {
  _id: string;
  testCode: string;
  testName: string;
  price: number;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLabServiceDto {
  testCode: string;
  testName: string;
  price: number;
  description?: string;
}

export const labService = {
  getLabServices: async (): Promise<LabService[]> => {
    const response = await api.get("/lab-services");
    return response.data.data;
  },

  createLabService: async (data: CreateLabServiceDto): Promise<LabService> => {
    const response = await api.post("/lab-services", data);
    return response.data.data;
  },
};
