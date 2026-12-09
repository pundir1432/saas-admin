import type { PlatformUser } from "@/types/platform";

const ACCESS_TOKEN_KEY = "platformAccessToken";
const REFRESH_TOKEN_KEY = "platformRefreshToken";
const USER_KEY = "platformUser";
const SESSION_ID_KEY = "platformSessionId";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getAccessToken(): string | null {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getRefreshToken(): string | null {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): PlatformUser | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PlatformUser;
  } catch {
    return null;
  }
}

export function setPlatformSession(params: {
  accessToken: string;
  refreshToken?: string | null;
  user?: PlatformUser | null;
  sessionId?: string | null;
}): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, params.accessToken);
    if (params.refreshToken) {
      window.localStorage.setItem(REFRESH_TOKEN_KEY, params.refreshToken);
    }
    if (params.user) {
      window.localStorage.setItem(USER_KEY, JSON.stringify(params.user));
    }
    if (params.sessionId) {
      window.localStorage.setItem(SESSION_ID_KEY, params.sessionId);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function setStoredUser(user: PlatformUser): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore
  }
}

export function clearPlatformSession(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    window.localStorage.removeItem(SESSION_ID_KEY);
  } catch {
    // Ignore
  }
}
