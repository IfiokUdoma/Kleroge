'use client';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getMe, login, logout, register } from './auth';
import { clearTokens, getTokens } from './auth-storage';
import type { LoginPayload, RegisterPayload } from './auth';
import type { User } from '@/types';

interface AuthContextValue {
  user: User | null; isLoading: boolean; isAuthenticated: boolean;
  signUp: (p: RegisterPayload) => Promise<void>; signIn: (p: LoginPayload) => Promise<void>;
  signOut: () => Promise<void>; refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadUser = useCallback(async () => {
    if (!getTokens()) { setIsLoading(false); return; }
    try { setUser(await getMe()); } catch { clearTokens(); setUser(null); } finally { setIsLoading(false); }
  }, []);

  useEffect(() => { loadUser(); }, [loadUser]);

  const signUp = useCallback(async (p: RegisterPayload) => { const r = await register(p); setUser(r.user); }, []);
  const signIn = useCallback(async (p: LoginPayload) => { const r = await login(p); setUser(r.user); }, []);
  const signOut = useCallback(async () => { const t = getTokens(); if (t?.refreshToken) await logout(t.refreshToken); else clearTokens(); setUser(null); }, []);
  const refreshUser = useCallback(async () => { setUser(await getMe()); }, []);

  return <AuthContext.Provider value={{ user, isLoading, isAuthenticated: !!user, signUp, signIn, signOut, refreshUser }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
