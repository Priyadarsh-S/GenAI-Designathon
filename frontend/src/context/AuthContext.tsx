import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, clearStoredAuth, getStoredToken, getStoredUser, setStoredAuth } from '@/lib/api';
import type { HealthResponse, TokenResponse, User, UserRole } from '@/types/api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  health: HealthResponse | null;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: { email: string; full_name: string; password: string; role: UserRole }) => Promise<User>;
  loginDemo: (role: UserRole, email?: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function toUser(res: TokenResponse): User {
  return {
    user_id: res.user_id,
    email: res.email,
    full_name: res.full_name,
    role: res.role,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser());
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));

    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .me()
      .then((me) => {
        setUser(me);
        setStoredAuth(token, me);
      })
      .catch(() => {
        clearStoredAuth();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const applyTokenResponse = useCallback((res: TokenResponse): User => {
    const u = toUser(res);
    setStoredAuth(res.access_token, u);
    setUser(u);
    return u;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      return applyTokenResponse(res);
    },
    [applyTokenResponse],
  );

  const register = useCallback(
    async (payload: { email: string; full_name: string; password: string; role: UserRole }) => {
      const res = await api.register(payload);
      return applyTokenResponse(res);
    },
    [applyTokenResponse],
  );

  const loginDemo = useCallback(
    async (role: UserRole, email?: string) => {
      const res = await api.demoToken(role, email);
      return applyTokenResponse(res);
    },
    [applyTokenResponse],
  );

  const logout = useCallback(() => {
    clearStoredAuth();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, health, login, register, loginDemo, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
