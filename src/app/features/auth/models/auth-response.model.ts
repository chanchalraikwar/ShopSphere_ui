
export interface AuthResponse {
  accessToken: string;
  userId: string;
  displayName: string;
  email: string;
  role: string;
  expiresAtUtc: string;
}

export interface RegisterRequest {
  displayName: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}
