import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { authApi } from '@/services/api/auth.api';
import { setApiAccessToken, setUnauthorizedHandler } from '@/services/api/client';
import { tokenStorage } from '@/services/storage/token-storage';
import { CreateUserRequest, DecodedJwtUser, LoginRequest } from '@/types/auth.types';
import { decodeJwtPayload, isJwtExpired } from '@/utils/jwt';

interface AuthContextValue {
  isHydrating: boolean;
  isAuthenticated: boolean;
  accessToken: string | null;
  user: DecodedJwtUser | null;
  signIn: (payload: LoginRequest) => Promise<void>;
  createUser: (payload: CreateUserRequest) => Promise<string>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isHydrating, setIsHydrating] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<DecodedJwtUser | null>(null);

  const signOut = useCallback(async () => {
    setApiAccessToken(null);
    setAccessToken(null);
    setUser(null);
    await tokenStorage.clearTokens();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const savedToken = await tokenStorage.getAccessToken();
        if (!active) return;

        if (savedToken) {
          const decoded = decodeJwtPayload(savedToken);
          if (decoded && !isJwtExpired(decoded)) {
            setApiAccessToken(savedToken);
            setAccessToken(savedToken);
            setUser(decoded);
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
  }, []);

  const signIn = useCallback(async (payload: LoginRequest) => {
    const tokens = await authApi.login(payload);
    const decoded = decodeJwtPayload(tokens.accessToken);

    setApiAccessToken(tokens.accessToken);
    setAccessToken(tokens.accessToken);
    setUser(decoded);
    await tokenStorage.saveTokens(tokens.accessToken, tokens.refreshToken ?? '');
  }, []);

  const createUser = useCallback(async (payload: CreateUserRequest) => {
    return authApi.createUser(payload);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isHydrating,
      isAuthenticated: Boolean(accessToken),
      accessToken,
      user,
      signIn,
      createUser,
      signOut,
    }),
    [isHydrating, accessToken, user, signIn, createUser, signOut],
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
