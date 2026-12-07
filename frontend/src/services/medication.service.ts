import api from "@/lib/api";

export interface Medication {
  _id: string;
  name: string;
  genericName?: string;
  category?: string;
  speciesApproved?: string[];
  activeComponents?: string[];
  excipients?: string[];
  contraindications?: string[];
  dosageGuidelines?: Record<string, any>;
  requiresPrescription: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedMedicationsResponse {
  items: Medication[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface CreateMedicationDto {
  name: string;
  genericName?: string;
  category?: string;
  speciesApproved?: string[];
  activeComponents?: string[];
  excipients?: string[];
  contraindications?: string[];
  dosageGuidelines?: Record<string, any>;
  requiresPrescription?: boolean;
}

export interface UpdateMedicationDto extends Partial<CreateMedicationDto> {}

export const medicationService = {
  getMedications: async (params?: any): Promise<PaginatedMedicationsResponse> => {
    const response = await api.get("/medications", { params });
    return response.data.data;
  },

  createMedication: async (data: CreateMedicationDto): Promise<Medication> => {
    const response = await api.post("/medications", data);
    return response.data.data;
  },

  updateMedication: async (id: string, data: UpdateMedicationDto): Promise<Medication> => {
    const response = await api.patch(`/medications/${id}`, data);
    return response.data.data;
  },

  deleteMedication: async (id: string): Promise<any> => {
    const response = await api.delete(`/medications/${id}`);
    return response.data.data;
  },
};
