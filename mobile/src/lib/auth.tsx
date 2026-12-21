import * as SecureStore from "expo-secure-store";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { mobileApi, setApiToken } from "./api";
import type { PublicUser } from "./types";

const TOKEN_KEY = "medilo_jwt_v1";

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  eraseCareData: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  const persistToken = useCallback(async (token: string | null) => {
    setApiToken(token);
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const saved = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!saved) {
        setApiToken(null);
        setUser(null);
        return;
      }
      setApiToken(saved);
      const res = await mobileApi.get<{ user: PublicUser | null }>("/auth/me");
      if (!res.data.user) {
        await persistToken(null);
        setUser(null);
        return;
      }
      setUser(res.data.user);
    } catch {
      setUser(null);
    }
  }, [persistToken]);

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await mobileApi.post<{ user: PublicUser; token?: string }>("/auth/login", {
        email,
        password,
        includeToken: true,
      });
      if (res.data.token) {
        await persistToken(res.data.token);
      }
      setUser(res.data.user);
    },
    [persistToken],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await mobileApi.post<{ user: PublicUser; token?: string }>("/auth/register", {
        fullName,
        email,
        password,
        consent: true,
        includeToken: true,
      });
      if (res.data.token) {
        await persistToken(res.data.token);
      }
      setUser(res.data.user);
    },
    [persistToken],
  );

  const logout = useCallback(async () => {
    try {
      await mobileApi.post("/auth/logout");
    } catch {
      // Clear local session even if offline
    }
    await persistToken(null);
    setUser(null);
  }, [persistToken]);

  const eraseCareData = useCallback(async () => {
    await mobileApi.delete("/auth/me/data");
  }, []);

  const deleteAccount = useCallback(
    async (password: string) => {
      await mobileApi.delete("/auth/me", { password, confirm: "DELETE" });
      await persistToken(null);
      setUser(null);
    },
    [persistToken],
  );

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, eraseCareData, deleteAccount, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
