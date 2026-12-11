'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  refreshAuthSession,
  setAccessToken,
} from '@/lib/apiClient';
import type {
  AuthSessionData,
  OrganizationDto,
  SupportedCurrency,
  UserDto,
} from '@/types/api';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface RegisterPayload {
  organizationName: string;
  currency: SupportedCurrency;
  gstin?: string;
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

interface AuthContextValue {
  status: AuthStatus;
  user: UserDto | null;
  organization: OrganizationDto | null;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setOrganization: (org: OrganizationDto) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserDto | null>(null);
  const [organization, setOrganization] = useState<OrganizationDto | null>(null);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      const session = await refreshAuthSession();
      if (!active) {
        return;
      }

      if (session) {
        setUser(session.user);
        setOrganization(session.organization);
        setStatus('authenticated');
      } else {
        setUser(null);
        setOrganization(null);
        setStatus('unauthenticated');
      }
    }

    void bootstrapSession();

    return () => {
      active = false;
    };
  }, []);

  const applySession = useCallback((session: AuthSessionData) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
    setOrganization(session.organization);
    setStatus('authenticated');
  }, []);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const session = await apiFetch<AuthSessionData>('/api/v1/auth/login', {
        method: 'POST',
        body: payload,
        skipAuthRefresh: true,
      });
      applySession(session);
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const session = await apiFetch<AuthSessionData>('/api/v1/auth/register', {
        method: 'POST',
        body: payload,
        skipAuthRefresh: true,
      });
      applySession(session);
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch<{ loggedOut: boolean }>('/api/v1/auth/logout', {
        method: 'POST',
        skipAuthRefresh: true,
      });
    } finally {
      setAccessToken(null);
      setUser(null);
      setOrganization(null);
      setStatus('unauthenticated');
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await apiFetch<{ user: UserDto; organization: OrganizationDto }>(
      '/api/v1/auth/me',
    );
    setUser(profile.user);
    setOrganization(profile.organization);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        organization,
        login,
        register,
        logout,
        refreshProfile,
        setOrganization,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
