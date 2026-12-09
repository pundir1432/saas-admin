"use client";

import React, { Suspense, createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  fetchPlatformMe,
  loginPlatform,
  logoutPlatform,
  registerForceLogoutHandler,
} from "@/lib/api";
import {
  clearPlatformSession,
  getAccessToken,
  getStoredUser,
  setPlatformSession,
  setStoredUser,
} from "@/lib/storage";
import { useToast } from "@/context/ToastContext";
import type { PlatformUser } from "@/types/platform";

interface AuthContextValue {
  user: PlatformUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function AuthRouteGuard({
  user,
  isLoading,
}: {
  user: PlatformUser | null;
  isLoading: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading) return;
    const isLoginPage = pathname === "/login";

    if (!user && !isLoginPage) {
      router.replace("/login");
    } else if (user && isLoginPage) {
      router.replace("/");
    }
  }, [isLoading, user, pathname, router]);

  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PlatformUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    registerForceLogoutHandler((reason) => {
      setUser(null);
      toast({
        title: "Session Ended",
        description: reason || "You have been signed out. Please sign in again.",
        variant: "warning",
      });
      router.replace("/login");
    });

    return () => {
      registerForceLogoutHandler(null);
    };
  }, [router, toast]);

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      return;
    }
    const res = await fetchPlatformMe();
    if (res?.user) {
      setUser(res.user);
      setStoredUser(res.user);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const token = getAccessToken();
      const cachedUser = getStoredUser();

      if (!token) {
        if (!cancelled) {
          setUser(null);
          setIsLoading(false);
        }
        return;
      }

      if (cachedUser && !cancelled) {
        setUser(cachedUser);
      }

      try {
        const res = await fetchPlatformMe();
        if (!cancelled && res?.user) {
          setUser(res.user);
          setStoredUser(res.user);
        }
      } catch {
        // Handled by 401 interceptor if session invalid; keep fallback clean
        if (!getAccessToken() && !cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    bootstrap();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginPlatform({ email, password });
      setPlatformSession({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        user: res.user,
        sessionId: res.sessionId,
      });
      setUser(res.user);
      toast({
        title: `Welcome back, ${res.user.name}`,
        description: "Signed in to Platform Console.",
        variant: "success",
      });
      router.replace("/");
    },
    [router, toast]
  );

  const logout = useCallback(async () => {
    try {
      if (getAccessToken()) {
        await logoutPlatform();
      }
    } catch {
      // Proceed with local cleanup even if backend session already expired
    } finally {
      clearPlatformSession();
      setUser(null);
      toast({
        title: "Signed out",
        description: "Your platform session has been closed.",
        variant: "info",
      });
      router.replace("/login");
    }
  }, [router, toast]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        logout,
        refreshUser,
      }}
    >
      <Suspense fallback={null}>
        <AuthRouteGuard user={user} isLoading={isLoading} />
      </Suspense>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
