export interface ApiResponse<T> {
  message: string;
  data?: T;
  processID?: string;
  statusCode?: number;
  duration?: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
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
] as const;
