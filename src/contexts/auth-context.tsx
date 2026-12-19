import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { authApi } from '@/services/api/auth.api';
import { setApiAccessToken, setUnauthorizedHandler } from '@/services/api/client';
import { tokenStorage } from '@/services/storage/token-storage';
import {
  CreateUserRequest,
  DecodedJwtUser,
  LoginRequest,
  RegisterRequest,
  UserProfile,
} from '@/types/auth.types';
import { decodeJwtPayload, isJwtExpired } from '@/utils/jwt';

interface SignInOptions {
  requireStaffOrAdmin?: boolean;
}

interface AuthContextValue {
  isHydrating: boolean;
  isAuthenticated: boolean;
  isStaffOrAdmin: boolean;
  accessToken: string | null;
  user: DecodedJwtUser | null;
  profile: UserProfile | null;
  signIn: (payload: LoginRequest, options?: SignInOptions) => Promise<UserProfile | null>;
  register: (payload: RegisterRequest) => Promise<UserProfile | null>;
  createUser: (payload: CreateUserRequest) => Promise<string>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STAFF_OR_ADMIN_ROLES = new Set(['administrator', 'admin', 'accountant', 'staff']);
const ADMIN_ONLY_PERMISSIONS = new Set([
  'invoice.create',
  'invoice.get_by_id',
  'invoice.get_all',
  'invoice.update',
  'invoice.delete',
  'invoice.send',
  'user.create',
  'user.get_by_id',
  'user.get_all',
  'user.update',
  'user.delete',
  'role.create',
  'role.get_by_id',
  'role.get_all',
  'role.update',
  'role.delete',
  'product.create',
  'product.update',
  'product.delete',
  'category.create',
  'category.update',
  'category.delete',
]);

export function isStaffOrAdminProfile(profile: UserProfile | null): boolean {
  if (!profile) return false;
  const roles = (profile.roles ?? []).map((role) => role.trim().toLowerCase());
  if (roles.some((role) => STAFF_OR_ADMIN_ROLES.has(role))) {
    return true;
  }
  const permissions = profile.permissions ?? [];
  return permissions.some((permission) => ADMIN_ONLY_PERMISSIONS.has(permission));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isHydrating, setIsHydrating] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<DecodedJwtUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const signOut = useCallback(async () => {
    setApiAccessToken(null);
    setAccessToken(null);
    setUser(null);
    setProfile(null);
    await tokenStorage.clearTokens();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const applyAuthenticatedSession = useCallback(
    async (
      nextAccessToken: string,
      nextRefreshToken?: string,
      options?: SignInOptions,
    ): Promise<UserProfile | null> => {
      const decoded = decodeJwtPayload(nextAccessToken);
      setApiAccessToken(nextAccessToken);

      let me: UserProfile | null = null;
      try {
        me = await authApi.getMe();
      } catch {
        me = null;
      }

      if (options?.requireStaffOrAdmin && !isStaffOrAdminProfile(me)) {
        setApiAccessToken(null);
        await tokenStorage.clearTokens();
        throw new Error('Tài khoản này không có quyền truy cập Cổng quản trị.');
      }

      if (nextRefreshToken !== undefined) {
        await tokenStorage.saveTokens(nextAccessToken, nextRefreshToken);
      }

      // Update auth state atomically after profile/roles are resolved
      // so RootNavigator routes directly to (admin) or (shop) without race conditions.
      setProfile(me);
      setUser(decoded);
      setAccessToken(nextAccessToken);

      return me;
    },
    [],
  );

  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const savedToken = await tokenStorage.getAccessToken();
        if (!active) return;

        if (savedToken) {
          const decoded = decodeJwtPayload(savedToken);
          if (decoded && !isJwtExpired(decoded)) {
            await applyAuthenticatedSession(savedToken);
          } else {
            await tokenStorage.clearTokens();
          }
        }
      } finally {
        if (active) {
          setIsHydrating(false);
        }
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, [applyAuthenticatedSession]);

  const signIn = useCallback(
    async (payload: LoginRequest, options?: SignInOptions) => {
      const tokens = await authApi.login(payload);
      return applyAuthenticatedSession(tokens.accessToken, tokens.refreshToken ?? '', options);
    },
    [applyAuthenticatedSession],
  );

  const register = useCallback(
    async (payload: RegisterRequest) => {
      const tokens = await authApi.register(payload);
      return applyAuthenticatedSession(tokens.accessToken, tokens.refreshToken ?? '');
    },
    [applyAuthenticatedSession],
  );

  const createUser = useCallback(async (payload: CreateUserRequest) => {
    return authApi.createUser(payload);
  }, []);

  const isStaffOrAdmin = useMemo(() => isStaffOrAdminProfile(profile), [profile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isHydrating,
      isAuthenticated: Boolean(accessToken),
      isStaffOrAdmin,
      accessToken,
      user,
      profile,
      signIn,
      register,
      createUser,
      signOut,
    }),
    [
      isHydrating,
      accessToken,
      isStaffOrAdmin,
      user,
      profile,
      signIn,
      register,
      createUser,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
