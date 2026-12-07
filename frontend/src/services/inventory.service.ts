import api from "@/lib/api";

export interface InventoryBatch {
  _id: string;
  medicationId: string;
  medicationName?: string;
  batchNo: string;
  quantity: number;
  minQuantity: number;
  expireDate: string;
  supplier?: string;
  unitCost?: number;
  createdAt: string;
  updatedAt: string;
}

// Backend /inventory endpoint currently does not paginate.
// It returns an array directly in data.data.

export interface ReceiveInventoryDto {
  medicationId: string;
  batchNo: string;
  quantity: number;
  minQuantity?: number;
  expireDate: string;
  supplier?: string;
  unitCost?: number;
}

export interface AdjustInventoryDto {
  batchId: string;
  newQuantity: number;
  reason: string;
}

export const inventoryService = {
  getInventory: async (params?: any): Promise<InventoryBatch[]> => {
    const response = await api.get("/inventory", { params });
    return response.data.data;
  },

  receiveInventory: async (data: ReceiveInventoryDto): Promise<InventoryBatch> => {
    const response = await api.post("/inventory/receive", data);
    return response.data.data;
  },

  adjustInventory: async (data: AdjustInventoryDto): Promise<any> => {
    const response = await api.patch("/inventory/adjust", data);
    return response.data.data;
  },

  updateBatch: async (id: string, updateData: any): Promise<InventoryBatch> => {
    const response = await api.patch(`/inventory/${id}`, updateData);
    return response.data.data;
  },

  deleteBatch: async (id: string, payload: { reason: string }): Promise<any> => {
    const response = await api.delete(`/inventory/${id}`, { data: payload });
    return response.data.data;
  },
};
