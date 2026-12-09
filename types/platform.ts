export type PlatformRole =
  | "platform_owner"
  | "platform_admin"
  | "support_agent"
  | "billing_finance"
  | "sales_partner_manager"
  | "security_compliance"
  | "developer_devops";

export type BusinessType =
  | "restaurant"
  | "cafe"
  | "hotel"
  | "camp"
  | "resort"
  | "multi_concept";

export type TenantStatus = "active" | "inactive" | "suspended";

export type BillingCycle = "monthly" | "yearly";

export type PlanModule =
  | "pos"
  | "menu"
  | "inventory"
  | "orders"
  | "bills"
  | "payments"
  | "gst"
  | "bookings"
  | "housekeeping"
  | "reports";

export interface PlatformUser {
  _id: string;
  name: string;
  email: string;
  role: PlatformRole;
  status: "active" | "inactive" | "suspended" | string;
  lastLogin?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlatformLoginRequest {
  email: string;
  password: string;
}

export interface PlatformLoginResponse {
  success: boolean;
  accessToken: string;
  refreshToken: string;
  sessionId?: string;
  user: PlatformUser;
  message?: string;
}

export interface PlatformRefreshResponse {
  success: boolean;
  accessToken: string;
  refreshToken?: string;
  sessionId?: string;
  user?: PlatformUser;
  forceLogout?: boolean;
  message?: string;
}

export interface PlatformMeResponse {
  success: boolean;
  user: PlatformUser;
}

export interface PlatformOverview {
  totalTenants: number;
  activeTenants: number;
  inactiveTenants: number;
  totalTenantUsers: number;
  activeSubscriptions: number;
  totalPlatformRevenue: number;
}

export interface PlatformOverviewResponse {
  success: boolean;
  overview: PlatformOverview;
}

export interface Plan {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  priceMonthly: number;
  priceYearly: number;
  currency?: string;
  maxProperties: number;
  maxOutlets: number;
  maxUsers: number;
  maxDevices: number;
  modules: string[];
  features: string[];
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlansListResponse {
  success: boolean;
  plans: Plan[];
}

export interface PlanDetailResponse {
  success: boolean;
  plan: Plan;
}

export interface UpsertPlanPayload {
  name: string;
  slug?: string;
  description?: string;
  priceMonthly: number;
  priceYearly: number;
  currency?: string;
  maxProperties: number;
  maxOutlets: number;
  maxUsers: number;
  maxDevices: number;
  modules: string[];
  features: string[];
  isActive: boolean;
}

export interface TenantOwnerRef {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  status?: string;
}

export interface Tenant {
  _id: string;
  name?: string;
  tenantName?: string;
  slug?: string;
  businessType: BusinessType;
  status: TenantStatus;
  gstin?: string;
  stateCode?: string;
  ownerUserId?: TenantOwnerRef | string | null;
  planId?: Plan | string | null;
  billingCycle?: BillingCycle;
  createdAt?: string;
  updatedAt?: string;
}

export interface TenantsListResponse {
  success: boolean;
  tenants: Tenant[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface TenantSubscription {
  _id: string;
  planId?: Plan | string;
  status?: string;
  billingCycle?: BillingCycle;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  startedAt?: string;
  expiresAt?: string;
  amount?: number;
  currency?: string;
  [key: string]: unknown;
}

export interface TenantDetailResponse {
  success: boolean;
  tenant: Tenant;
  usersCount: number;
  propertiesCount: number;
  outletsCount: number;
  activeSubscription?: TenantSubscription | null;
}

export interface CreateTenantPayload {
  tenantName: string;
  businessType: BusinessType;
  gstin?: string;
  stateCode?: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone?: string;
  ownerPassword: string;
  planId?: string;
  billingCycle?: BillingCycle;
}

export interface CreateTenantResponse {
  success: boolean;
  message?: string;
  tenant: Tenant;
  owner?: TenantOwnerRef;
}

export interface UpdateTenantStatusResponse {
  success: boolean;
  message?: string;
  tenant: Tenant;
}

export interface TenantDiagnosticsResponse {
  success: boolean;
  breakGlass?: boolean;
  consentGrant?: {
    _id?: string;
    grantedBy?: string;
    expiresAt?: string;
    scope?: string[];
    reason?: string;
    [key: string]: unknown;
  } | null;
  diagnostics?: Record<string, unknown>;
  tenant?: Partial<Tenant>;
  summary?: Record<string, unknown>;
  recentOrders?: unknown[];
  recentErrors?: unknown[];
  activeSessionsCount?: number;
  [key: string]: unknown;
}

export interface BillingInvoice {
  _id: string;
  invoiceNumber?: string;
  tenantId?: Pick<Tenant, "_id" | "name" | "tenantName" | "businessType"> | string | null;
  planId?: Pick<Plan, "_id" | "name" | "slug"> | string | null;
  amount: number;
  currency?: string;
  status: "paid" | "pending" | "overdue" | "failed" | "void" | string;
  billingCycle?: BillingCycle | string;
  periodStart?: string;
  periodEnd?: string;
  dueDate?: string;
  paidAt?: string;
  createdAt?: string;
}

export interface BillingListResponse {
  success: boolean;
  invoices?: BillingInvoice[];
  billing?: BillingInvoice[];
  records?: BillingInvoice[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FeatureFlag {
  _id?: string;
  key: string;
  enabled: boolean;
  description?: string;
  tenantId?: Pick<Tenant, "_id" | "name" | "tenantName"> | string | null;
  planSlugs?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface FeatureFlagsListResponse {
  success: boolean;
  flags?: FeatureFlag[];
  featureFlags?: FeatureFlag[];
}

export interface UpsertFeatureFlagPayload {
  key: string;
  enabled: boolean;
  description?: string;
  tenantId?: string | null;
  planSlugs?: string[];
}

export interface ActorRef {
  _id?: string;
  name?: string;
  email?: string;
  role?: string;
}

export interface AuditLog {
  _id: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  actorId?: ActorRef | string | null;
  actorEmail?: string;
  actorRole?: string;
  tenantId?: Pick<Tenant, "_id" | "name" | "tenantName"> | string | null;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AuditLogsListResponse {
  success: boolean;
  logs?: AuditLog[];
  auditLogs?: AuditLog[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SecurityEvent {
  _id: string;
  eventType: string;
  severity?: "low" | "medium" | "high" | "critical" | string;
  actorId?: ActorRef | string | null;
  email?: string;
  ipAddress?: string;
  userAgent?: string;
  tenantId?: Pick<Tenant, "_id" | "name" | "tenantName"> | string | null;
  reason?: string;
  details?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface SecurityEventsListResponse {
  success: boolean;
  events?: SecurityEvent[];
  securityEvents?: SecurityEvent[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiErrorPayload {
  success?: false;
  message?: string;
  error?: string;
  code?: string;
  forceLogout?: boolean;
  details?: unknown;
}

export type ChatSenderRole = "super_admin" | "owner" | "admin" | string;

export interface SupportChatMessage {
  id: string;
  _id?: string;
  conversationId: string;
  tenantId: string;
  tenantName?: string;
  senderId?: string;
  senderName: string;
  senderEmail?: string;
  senderRole: ChatSenderRole;
  text: string;
  createdAt: string;
  readBySuperAdmin?: boolean;
  readByTenant?: boolean;
}

export interface SupportChatThread {
  conversationId: string;
  tenantId: string;
  tenantName: string;
  businessType?: BusinessType | string;
  tenantStatus?: TenantStatus | string;
  owner?: TenantOwnerRef | null;
  lastMessageText?: string;
  lastSenderRole?: ChatSenderRole;
  lastSenderName?: string;
  lastMessageAt?: string;
  unreadCount: number;
  recentMessages?: SupportChatMessage[];
  isOnline?: boolean;
  isTyping?: boolean;
}

export interface SupportChatThreadsResponse {
  success: boolean;
  threads: SupportChatThread[];
}

export interface SupportChatMessagesResponse {
  success: boolean;
  conversationId: string;
  tenantId: string;
  messages: SupportChatMessage[];
  hasMore: boolean;
}

export type SocketConnectionState = "disconnected" | "connecting" | "connected" | "error";
