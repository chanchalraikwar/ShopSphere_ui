
export type UserRole =
  | 'Customer'
  | 'Seller'
  | 'Admin'
  | 'Guest';

export type AccountType =
  | 'Registered'
  | 'Guest';

// ==========================================
// AUTHENTICATION RESPONSE
// ==========================================

export interface AuthResponse {

  accessToken: string;

  tokenType?: string;

  userId: string;

  displayName: string;

  email: string;

  role: string;

  expiresAtUtc: string;

  // ========================================
  // GUEST ACCOUNT INFORMATION
  // ========================================

  accountType?: AccountType;

  isGuest?: boolean;

  sessionExpiresAtUtc?: string | null;
}

// ==========================================
// CUSTOMER REGISTRATION REQUEST
// ==========================================

export interface RegisterRequest {

  displayName: string;

  email: string;

  password: string;
}

// ==========================================
// REGISTERED USER LOGIN REQUEST
// ==========================================

export interface LoginRequest {

  email: string;

  password: string;
}

// ==========================================
// CURRENT ACCOUNT RESPONSE
// GET /api/auth/me
// ==========================================

export interface CurrentAccountResponse {

  userId: string;

  displayName: string;

  email: string;

  role: string;

  accountType: AccountType;

  isGuest: boolean;
}

// ==========================================
// GUEST LOGOUT RESPONSE
// ==========================================

export interface GuestLogoutResponse {

  message: string;
}
