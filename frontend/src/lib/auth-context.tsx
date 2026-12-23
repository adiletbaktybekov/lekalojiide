"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { User } from "../types";
import { api, ApiError } from "./api";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isLoggingOut: boolean;
  login: (identifier: string, password: string) => Promise<User | undefined>;
  register: (data: {
    email: string;
    phone: string;
    password: string;
    firstName?: string;
    lastName?: string;
  }) => Promise<void>;
  logout: (redirectTo?: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (isLoggingOut && !pathname?.startsWith("/cabinet") && !pathname?.startsWith("/admin")) {
      setIsLoggingOut(false);
    }
  }, [pathname, isLoggingOut]);

  const fetchCurrentUser = useCallback(async (authToken: string) => {
    try {
      const res = await api.get<{ success: boolean; data: any }>(
        "/api/v1/auth/me",
        { token: authToken }
      );
      if (res.success && res.data) {
        const u = res.data.user || res.data;
        if (u && (u.id || u.email)) {
          setToken(authToken);
          setUser(u);
          return;
        }
      }
      // Valid HTTP 200 but empty user payload — treat as unauthenticated
      localStorage.removeItem("lekalo_token");
      setToken(null);
      setUser(null);
    } catch (err: any) {
      // If access token is expired (401), attempt to rotate via HttpOnly refresh cookie
      if (err?.status === 401) {
        try {
          const refreshRes = await api.post<{
            success: boolean;
            data: { accessToken: string; user?: User };
          }>("/api/v1/auth/refresh", {});

          if (refreshRes.success && refreshRes.data?.accessToken) {
            const newAccessToken = refreshRes.data.accessToken;
            localStorage.setItem("lekalo_token", newAccessToken);
            setToken(newAccessToken);

            if (refreshRes.data.user) {
              setUser(refreshRes.data.user);
              return;
            }

            const meRes = await api.get<{ success: boolean; data: any }>(
              "/api/v1/auth/me",
              { token: newAccessToken }
            );
            if (meRes.success && meRes.data) {
              const u = meRes.data.user || meRes.data;
              if (u && (u.id || u.email)) {
                setUser(u);
                return;
              }
            }
          }
        } catch (refreshErr: any) {
          // Real server (5xx) or network errors must remain visible
          if (!refreshErr?.status || refreshErr.status >= 500) {
            console.error("Auth refresh failed:", refreshErr);
          }
        }

        // Expected guest / expired-session transition: clear stale token quietly
        localStorage.removeItem("lekalo_token");
        setToken(null);
        setUser(null);
        return;
      }

      // Preserve visibility of real server (5xx), forbidden (403), or network errors
      console.error("Failed to verify user session:", err);
      if (err?.status && err.status >= 400 && err.status < 500) {
        localStorage.removeItem("lekalo_token");
        setToken(null);
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    const savedToken = localStorage.getItem("lekalo_token");
    if (savedToken) {
      // Validate savedToken before exposing it to dependent contexts (e.g. CartProvider)
      fetchCurrentUser(savedToken).finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [fetchCurrentUser]);

  // Proactively rotate the access token well before its 15-minute expiry so
  // it almost never actually expires mid-session. Without this, a user
  // doing more than ~15 minutes of continuous work had to log in again on
  // every page that doesn't go through the shared `api` helper's reactive
  // 401-retry (many admin pages call fetch() directly).
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(async () => {
      try {
        const res = await api.post<{
          success: boolean;
          data: { accessToken: string; user?: User };
        }>("/api/v1/auth/refresh", {});
        if (res.success && res.data?.accessToken) {
          localStorage.setItem("lekalo_token", res.data.accessToken);
          setToken(res.data.accessToken);
        }
      } catch {
        // Refresh cookie expired/invalid — the next request will surface
        // the real 401 and the user will be asked to log in again.
      }
    }, 10 * 60 * 1000); // every 10 min, comfortably inside the 15-min window
    return () => clearInterval(interval);
  }, [user]);

  const login = async (identifier: string, password: string): Promise<User | undefined> => {
    setIsLoggingOut(false);
    const res = await api.post<{
      success: boolean;
      data: { user: User; accessToken: string };
    }>("/api/v1/auth/login", { identifier: identifier.trim(), password });

    if (res.success && res.data) {
      const { user: loggedInUser, accessToken } = res.data;
      localStorage.setItem("lekalo_token", accessToken);
      setToken(accessToken);
      setUser(loggedInUser);
      return loggedInUser;
    }
    return undefined;
  };

  const register = async (data: {
    email: string;
    phone: string;
    password: string;
    firstName?: string;
    lastName?: string;
  }) => {
    setIsLoggingOut(false);
    const payload = {
      email: data.email.trim().toLowerCase(),
      phone: data.phone.trim(),
      password: data.password,
      firstName: data.firstName?.trim() || undefined,
      lastName: data.lastName?.trim() || undefined,
    };

    const res = await api.post<{
      success: boolean;
      data: { user: User; accessToken: string };
    }>("/api/v1/auth/register", payload);

    if (res.success && res.data) {
      const { user: registeredUser, accessToken } = res.data;
      if (accessToken) {
        localStorage.setItem("lekalo_token", accessToken);
        setToken(accessToken);
      }
      if (registeredUser) {
        setUser(registeredUser);
      }
    }
  };

  const logout = async (redirectTo?: string) => {
    setIsLoggingOut(true);
    try {
      await api.post("/api/v1/auth/logout", {});
    } catch {
      // Ignore logout errors
    } finally {
      localStorage.removeItem("lekalo_token");
      setToken(null);
      setUser(null);
      const target =
        redirectTo ??
        (pathname?.startsWith("/cabinet") || pathname?.startsWith("/admin") ? "/" : undefined);
      if (target) {
        router.replace(target);
      } else {
        setIsLoggingOut(false);
      }
    }
  };

  const refreshUser = async () => {
    const savedToken = localStorage.getItem("lekalo_token");
    if (savedToken) {
      await fetchCurrentUser(savedToken);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isLoggingOut,
        login,
        register,
        logout,
        refreshUser,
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
