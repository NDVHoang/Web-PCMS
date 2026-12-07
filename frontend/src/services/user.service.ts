import api from "@/lib/api";

export interface User {
  id: string;    // Backend returns `id` (formatUserProfile)
  _id?: string;  // legacy compat
  email: string;
  fullName: string;
  phone: string;
  role: "OWNER" | "STAFF" | "DOCTOR" | "ADMIN";
  status: "ACTIVE" | "INACTIVE" | "LOCKED" | "DEACTIVATED";
  photoUrl?: string;
  permissions?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedUsersResponse {
  items: User[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext?: boolean;
    hasPrev?: boolean;
  };
}

export interface CreateUserDto {
  email: string;
  fullName: string;
  phone: string;
  role: string;
  permissions?: string[];
  department?: string;
}

export interface UpdateUserDto {
  fullName?: string;
  phone?: string;
  role?: string;
  permissions?: string[];
  reason?: string;
}

export interface UpdateUserStatusDto {
  status: "ACTIVE" | "LOCKED" | "DEACTIVATED";
  reason: string;
  lockDurationDays?: number;
}

export interface ResetPasswordDto {
  reason: string;
}

export const userService = {
  getUsers: async (params?: any): Promise<PaginatedUsersResponse> => {
    const response = await api.get("/users", { params });
    const data = response.data.data;
    // Normalize: ensure each user has both `id` and `_id`
    if (data?.items) {
      data.items = data.items.map((u: any) => ({
        ...u,
        id: u.id || u._id,
        _id: u._id || u.id,
      }));
    }
    return data;
  },

  createUser: async (data: CreateUserDto): Promise<User> => {
    const response = await api.post("/admin/users", data);
    return response.data.data;
  },

  updateUser: async (id: string, data: UpdateUserDto): Promise<User> => {
    const response = await api.patch(`/users/${id}`, data);
    return response.data.data;
  },

  updateUserStatus: async (id: string, data: UpdateUserStatusDto): Promise<any> => {
    const response = await api.patch(`/admin/users/${id}/status`, data);
    return response.data.data;
  },

  resetPassword: async (id: string, data: ResetPasswordDto): Promise<any> => {
    const response = await api.post(`/admin/users/${id}/password-resets`, data);
    return response.data.data;
  },
};
