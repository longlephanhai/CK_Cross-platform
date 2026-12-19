export interface ApiResponse<T> {
  message: string;
  data?: T;
  processID?: string;
  statusCode?: number;
  duration?: string;
}

export type UserRoleName = 'administrator' | 'accountant' | 'customer' | string;

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export interface UserProfile {
  id?: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  roles: UserRoleName[];
  permissions: string[];
}

export interface CreateUserRequest {
  firstName: string;
  lastName: string;
  email: string;
  roles: string[];
  password: string;
}

export interface DecodedJwtUser {
  sub: string;
  email?: string;
  preferred_username?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  exp?: number;
  iat?: number;
}

export const DEFAULT_ROLE_ID = '68a3f2f1b3e811435a8ad004';

export const ADMIN_ROLE_PRESETS = [
  {
    key: 'administrator',
    label: 'Administrator',
    roleId: DEFAULT_ROLE_ID,
  },
  {
    key: 'accountant',
    label: 'Accountant',
    roleId: '68a3f2f1b3e811435a8ad005',
  },
  {
    key: 'customer',
    label: 'Customer',
    roleId: '68a3f2f1b3e811435a8ad006',
  },
] as const;
