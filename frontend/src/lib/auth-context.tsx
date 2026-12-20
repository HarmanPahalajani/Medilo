"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { LoginInput, PublicUser, RegisterInput } from "@medilo/shared";
import { api } from "./api";

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<PublicUser>;
  loginWithFirebase: (idToken: string) => Promise<PublicUser>;
  register: (input: RegisterInput) => Promise<PublicUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (user: PublicUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const result = await api.get<{ user: PublicUser | null }>("/auth/me");
      setUser(result.data.user);
    } catch {
      // A failed session lookup is treated as signed out; protected API calls
      // still enforce authentication server-side.
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (input: LoginInput) => {
    const result = await api.post<{ user: PublicUser }>("/auth/login", input);
    setUser(result.data.user);
    return result.data.user;
  }, []);

  const loginWithFirebase = useCallback(async (idToken: string) => {
    const result = await api.post<{ user: PublicUser }>("/auth/firebase", { idToken });
    setUser(result.data.user);
    return result.data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const result = await api.post<{ user: PublicUser }>("/auth/register", input);
    setUser(result.data.user);
    return result.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, loginWithFirebase, register, logout, refresh, setUser }),
    [user, loading, login, loginWithFirebase, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
