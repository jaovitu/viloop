'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { UserDto } from '@viloop/shared';
import { api, resolveApiMode } from './api/client';
import { clearSession, getStoredToken, getStoredUser } from './api/session';
import type { ApiMode, AuthCredentials } from './api/types';

interface AuthContextValue {
  user: UserDto | null;
  loading: boolean;
  apiMode: ApiMode | null;
  login: (input: AuthCredentials) => Promise<void>;
  register: (input: AuthCredentials) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiMode, setApiMode] = useState<ApiMode | null>(null);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      return;
    }

    try {
      const next = await api.me();
      setUser(next);
    } catch {
      clearSession();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const mode = await resolveApiMode();
      if (cancelled) return;
      setApiMode(mode);

      const stored = getStoredUser();
      if (stored && getStoredToken()) {
        setUser(stored);
        await refreshUser();
      }

      if (!cancelled) {
        setLoading(false);
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  const login = useCallback(async (input: AuthCredentials) => {
    const session = await api.login(input);
    setUser(session.user);
  }, []);

  const register = useCallback(async (input: AuthCredentials) => {
    const session = await api.register(input);
    setUser(session.user);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, apiMode, login, register, logout, refreshUser }),
    [user, loading, apiMode, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return context;
}
