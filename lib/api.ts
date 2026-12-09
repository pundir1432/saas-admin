import { DEFAULT_API_URL } from "@/lib/constants";
import {
  clearPlatformSession,
  getAccessToken,
  getRefreshToken,
  setPlatformSession,
} from "@/lib/storage";
import type {
  ApiErrorPayload,
  AuditLogsListResponse,
  BillingListResponse,
  CreateTenantPayload,
  CreateTenantResponse,
  FeatureFlag,
  FeatureFlagsListResponse,
  PlanDetailResponse,
  PlansListResponse,
  PlatformLoginRequest,
  PlatformLoginResponse,
  PlatformMeResponse,
  PlatformOverviewResponse,
  PlatformRefreshResponse,
  SecurityEventsListResponse,
  SupportChatMessagesResponse,
  SupportChatThreadsResponse,
  TenantDetailResponse,
  TenantDiagnosticsResponse,
  TenantStatus,
  TenantsListResponse,
  UpdateTenantStatusResponse,
  UpsertFeatureFlagPayload,
  UpsertPlanPayload,
} from "@/types/platform";

export function getBackendApiUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL).trim().replace(/\/+$/, "");
  return raw.endsWith("/api") ? raw : `${raw}/api`;
}

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    return "/proxy-api";
  }
  return getBackendApiUrl();
}

export function getSocketBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL).trim();
  return raw.replace(/\/api\/?$/, "").replace(/\/+$/, "");
}

export class ApiError extends Error {
  status: number;
  code?: string;
  forceLogout?: boolean;
  data?: ApiErrorPayload;

  constructor(message: string, status: number, data?: ApiErrorPayload) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = data?.code;
    this.forceLogout = data?.forceLogout;
    this.data = data;
  }
}

type ForceLogoutHandler = (reason?: string) => void;
let onForceLogoutHandler: ForceLogoutHandler | null = null;

export function registerForceLogoutHandler(handler: ForceLogoutHandler | null): void {
  onForceLogoutHandler = handler;
}

function triggerForceLogout(reason?: string): void {
  clearPlatformSession();
  if (onForceLogoutHandler) {
    onForceLogoutHandler(reason);
  } else if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
}

let inFlightRefresh: Promise<string | null> | null = null;

export async function attemptPlatformTokenRefresh(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      return null;
    }

    try {
      const response = await fetch(`${getApiBaseUrl()}/platform/auth/refresh`, {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refreshToken }),
      });

      const payload = (await response.json().catch(() => ({}))) as PlatformRefreshResponse & ApiErrorPayload;

      if (!response.ok || payload.forceLogout === true || !payload.accessToken) {
        return null;
      }

      setPlatformSession({
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken || refreshToken,
        user: payload.user,
        sessionId: payload.sessionId,
      });

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("platform-token-refreshed", { detail: payload.accessToken })
        );
      }

      return payload.accessToken;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  _retried?: boolean;
}

function assertPlatformRealmPath(path: string): void {
  if (!path.startsWith("/platform/") && !path.startsWith("/plans")) {
    throw new Error(`Realm separation violation: "${path}" is outside Platform Realm (/platform/* or /plans).`);
  }
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  assertPlatformRealmPath(path);

  const { method = "GET", body, headers = {}, auth = true, _retried = false } = options;
  const requestHeaders: Record<string, string> = {
    ...headers,
  };

  if (body !== undefined && !requestHeaders["Content-Type"]) {
    requestHeaders["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getAccessToken();
    if (token) {
      requestHeaders["Authorization"] = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    cache: "no-store",
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = (await response.json().catch(() => ({}))) as T & ApiErrorPayload;

  if (response.status === 401 && auth) {
    const isAuthEndpoint = path === "/platform/auth/login" || path === "/platform/auth/refresh";
    if (!isAuthEndpoint && !_retried && (data?.forceLogout === true || Boolean(getRefreshToken()))) {
      const nextToken = await attemptPlatformTokenRefresh();
      if (nextToken) {
        return apiRequest<T>(path, {
          ...options,
          _retried: true,
        });
      }
      triggerForceLogout(data?.message || "Your platform session expired. Please sign in again.");
      throw new ApiError(
        data?.message || "Session expired. Please sign in again.",
        401,
        data
      );
    }

    if (!isAuthEndpoint && (data?.forceLogout === true || _retried || !getRefreshToken())) {
      triggerForceLogout(data?.message || "Authentication required. Please sign in again.");
    }
  }

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const str = search.toString();
  return str ? `?${str}` : "";
}

// ==========================================
// A. Platform Auth
// ==========================================

export function loginPlatform(payload: PlatformLoginRequest): Promise<PlatformLoginResponse> {
  return apiRequest<PlatformLoginResponse>("/platform/auth/login", {
    method: "POST",
    body: payload,
    auth: false,
  });
}

export function refreshPlatformToken(refreshToken: string): Promise<PlatformRefreshResponse> {
  return apiRequest<PlatformRefreshResponse>("/platform/auth/refresh", {
    method: "POST",
    body: { refreshToken },
    auth: false,
  });
}

export function fetchPlatformMe(): Promise<PlatformMeResponse> {
  return apiRequest<PlatformMeResponse>("/platform/auth/me");
}

export function logoutPlatform(): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>("/platform/auth/logout", {
    method: "POST",
    body: { refreshToken: getRefreshToken() },
  });
}

export function changePlatformPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>("/platform/auth/change-password", {
    method: "POST",
    body: payload,
  });
}

// ==========================================
// B. Dashboard Overview
// ==========================================

export function fetchPlatformOverview(): Promise<PlatformOverviewResponse> {
  return apiRequest<PlatformOverviewResponse>("/platform/console/overview");
}

// ==========================================
// C. Tenants & Owner Provisioning
// ==========================================

export function fetchTenants(params: {
  search?: string;
  status?: string;
  businessType?: string;
  page?: number;
  limit?: number;
} = {}): Promise<TenantsListResponse> {
  const query = buildQuery({
    search: params.search,
    status: params.status,
    businessType: params.businessType,
    page: params.page ?? 1,
    limit: params.limit ?? 10,
  });
  return apiRequest<TenantsListResponse>(`/platform/console/tenants${query}`);
}

export function fetchTenantDetails(tenantId: string): Promise<TenantDetailResponse> {
  return apiRequest<TenantDetailResponse>(`/platform/console/tenants/${encodeURIComponent(tenantId)}`);
}

export function createTenantWithOwner(payload: CreateTenantPayload): Promise<CreateTenantResponse> {
  return apiRequest<CreateTenantResponse>("/platform/console/tenants", {
    method: "POST",
    body: payload,
  });
}

export function updateTenantStatus(
  tenantId: string,
  status: TenantStatus
): Promise<UpdateTenantStatusResponse> {
  return apiRequest<UpdateTenantStatusResponse>(
    `/platform/console/tenants/${encodeURIComponent(tenantId)}/status`,
    {
      method: "PATCH",
      body: { status },
    }
  );
}

export function fetchTenantDiagnostics(
  tenantId: string,
  breakGlass?: { reason: string }
): Promise<TenantDiagnosticsResponse> {
  const headers: Record<string, string> = {};
  if (breakGlass?.reason) {
    headers["x-break-glass"] = "true";
    headers["x-break-glass-reason"] = breakGlass.reason;
  }

  return apiRequest<TenantDiagnosticsResponse>(
    `/platform/console/tenants/${encodeURIComponent(tenantId)}/diagnostics`,
    { headers }
  );
}

// ==========================================
// D. SaaS Plans & Platform Billing
// ==========================================

export function fetchPlans(includeInactive = true): Promise<PlansListResponse> {
  return apiRequest<PlansListResponse>(`/plans${buildQuery({ includeInactive })}`);
}

export function fetchPlan(id: string): Promise<PlanDetailResponse> {
  return apiRequest<PlanDetailResponse>(`/plans/${encodeURIComponent(id)}`);
}

export function createPlan(payload: UpsertPlanPayload): Promise<PlanDetailResponse> {
  return apiRequest<PlanDetailResponse>("/plans", {
    method: "POST",
    body: payload,
  });
}

export function updatePlan(id: string, payload: Partial<UpsertPlanPayload>): Promise<PlanDetailResponse> {
  return apiRequest<PlanDetailResponse>(`/plans/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: payload,
  });
}

export function deactivatePlan(id: string): Promise<{ success: boolean; message?: string; plan?: PlanDetailResponse["plan"] }> {
  return apiRequest<{ success: boolean; message?: string; plan?: PlanDetailResponse["plan"] }>(
    `/plans/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

export function fetchBillingInvoices(params: {
  tenantId?: string;
  status?: string;
  page?: number;
  limit?: number;
} = {}): Promise<BillingListResponse> {
  const query = buildQuery({
    tenantId: params.tenantId,
    status: params.status,
    page: params.page ?? 1,
    limit: params.limit ?? 10,
  });
  return apiRequest<BillingListResponse>(`/platform/console/billing${query}`);
}

// ==========================================
// E. Feature Flags, Audit Logs & Security Events
// ==========================================

export function fetchFeatureFlags(tenantId?: string): Promise<FeatureFlagsListResponse> {
  const query = buildQuery({ tenantId });
  return apiRequest<FeatureFlagsListResponse>(`/platform/console/feature-flags${query}`);
}

export function upsertFeatureFlag(
  payload: UpsertFeatureFlagPayload
): Promise<{ success: boolean; flag?: FeatureFlag; featureFlag?: FeatureFlag; message?: string }> {
  return apiRequest<{ success: boolean; flag?: FeatureFlag; featureFlag?: FeatureFlag; message?: string }>(
    "/platform/console/feature-flags",
    {
      method: "PUT",
      body: payload,
    }
  );
}

export function fetchAuditLogs(params: {
  page?: number;
  limit?: number;
  resourceType?: string;
  action?: string;
} = {}): Promise<AuditLogsListResponse> {
  const query = buildQuery({
    page: params.page ?? 1,
    limit: params.limit ?? 20,
    resourceType: params.resourceType,
    action: params.action,
  });
  return apiRequest<AuditLogsListResponse>(`/platform/console/audit-logs${query}`);
}

export function fetchSecurityEvents(params: {
  page?: number;
  limit?: number;
  eventType?: string;
} = {}): Promise<SecurityEventsListResponse> {
  const query = buildQuery({
    page: params.page ?? 1,
    limit: params.limit ?? 20,
    eventType: params.eventType,
  });
  return apiRequest<SecurityEventsListResponse>(`/platform/console/security-events${query}`);
}

// ==========================================
// F. Support Chat (Platform Realm)
// ==========================================

export function fetchSupportChatThreads(): Promise<SupportChatThreadsResponse> {
  return apiRequest<SupportChatThreadsResponse>("/platform/console/chat/threads");
}

export function fetchSupportChatMessages(
  tenantId: string,
  params: { limit?: number; before?: string } = {}
): Promise<SupportChatMessagesResponse> {
  const query = buildQuery({
    limit: params.limit ?? 50,
    before: params.before,
  });
  return apiRequest<SupportChatMessagesResponse>(
    `/platform/console/chat/${encodeURIComponent(tenantId)}/messages${query}`
  );
}
