import api from "@/lib/api";

/* ─── Request / Response types ─── */

export interface LoginRequest {
  email: string;
  password: string;
  deviceInfo?: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface UserInfo {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: "OWNER" | "STAFF" | "DOCTOR" | "ADMIN";
  status: string;
  permissions: string[];
  mustChangePassword: boolean;
  photoUrl: string;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  refreshTokenExpiresIn: number;
  tokenType: string;
}

export interface AuthResponse {
  user: UserInfo;
  tokens: Tokens;
  mustChangePassword?: boolean;
}

/* ─── Service ─── */

/**
 * ✓ Auth Service - Tập hợp tất cả API calls liên quan authentication
 * Mỗi hàm đã bóc `response.data.data` (backend wrap response bên trong `{ success, data, timestamp }`)
 */
export const authService = {
  /**
   * POST /api/v1/auth/login
   * Response body: { success, message, data: { user, tokens, mustChangePassword }, timestamp }
   */
  login: async (data: LoginRequest): Promise<AuthResponse> => {
    const response = await api.post("/auth/login", data);
    return response.data.data;
  },

  /**
   * POST /api/v1/auth/register
   * Response body: { success, message, data: { user, tokens }, timestamp }
   */
  register: async (data: RegisterRequest): Promise<AuthResponse> => {
    const response = await api.post("/auth/register", data);
    return response.data.data;
  },

  /**
   * POST /api/v1/auth/forgot-password
   * Response body: { success, message, timestamp }
   */
  forgotPassword: async (data: ForgotPasswordRequest): Promise<{ success: boolean; message: string }> => {
    const response = await api.post("/auth/forgot-password", data);
    return response.data;
  },

  /**
   * POST /api/v1/auth/refresh
   */
  refreshToken: async (refreshToken: string): Promise<Tokens> => {
    const response = await api.post("/auth/refresh", { refreshToken });
    return response.data.data;
  },

  /**
   * POST /api/v1/auth/logout
   */
  logout: async () => {
    const response = await api.post("/auth/logout");
    return response.data;
  },

  /**
   * GET /api/v1/users/me
   */
  getCurrentUser: async (): Promise<UserInfo> => {
    const response = await api.get("/users/me");
    return response.data.data;
  },
};
