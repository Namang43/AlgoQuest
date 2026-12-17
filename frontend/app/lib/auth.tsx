// Copyright 2026 AlgoUniversity YC S21
// SPDX-License-Identifier: Apache-2.0
import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { api, type User } from "~/lib/api";
import { getDeviceIdentity } from "~/lib/device";

const RECENT_LESSONS_STORAGE_KEY = "algoquest_recent_lessons_v1";

export interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, phone: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  requestOtp: (email: string) => Promise<{ message: string }>;
  loginWithOtp: (email: string, otp: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Rehydrate session on mount via HttpOnly refresh cookie (no token in localStorage)
  useEffect(() => {
    let cancelled = false;
    api.initAuthSync?.();

    const checkAuth = async () => {
      try {
        const response = await api.getCurrentUser();
        if (!cancelled) {
          setUser(response.user);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    checkAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync auth state from api.ts (silent refresh failure or BroadcastChannel cross-tab sync)
  useEffect(() => {
    const handleForcedLogout = () => {
      try {
        localStorage.removeItem(RECENT_LESSONS_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      setUser(null);
    };

    const handleSyncedLogin = (event: Event) => {
      const detail = (event as CustomEvent<{ user?: User }>).detail;
      if (detail?.user) {
        setUser(detail.user);
        setIsLoading(false);
      }
    };

    window.addEventListener("auth:logout", handleForcedLogout);
    window.addEventListener("auth:login", handleSyncedLogin);
    return () => {
      window.removeEventListener("auth:logout", handleForcedLogout);
      window.removeEventListener("auth:login", handleSyncedLogin);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { deviceUuid, fingerprintHash } = await getDeviceIdentity();
    const response = await api.login(email, password, deviceUuid, fingerprintHash);
    setUser(response.user);
  }, []);

  const signup = useCallback(async (name: string, email: string, phone: string, password: string) => {
    const { deviceUuid, fingerprintHash } = await getDeviceIdentity();
    const response = await api.signup(name, email, phone, password, deviceUuid, fingerprintHash);
    setUser(response.user);
  }, []);

  const requestOtp = useCallback(async (email: string) => {
    return api.requestLoginOtp(email);
  }, []);

  const loginWithOtp = useCallback(async (email: string, otp: string) => {
    const { deviceUuid, fingerprintHash } = await getDeviceIdentity();
    const response = await api.verifyLoginOtp(email, otp, deviceUuid, fingerprintHash);
    setUser(response.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout errors - we'll clear local state anyway
    } finally {
      try {
        localStorage.removeItem(RECENT_LESSONS_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        signup,
        logout,
        requestOtp,
        loginWithOtp,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
