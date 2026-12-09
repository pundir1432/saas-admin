import type { PlatformRole } from "@/types/platform";

export const ROLE_GROUPS = {
  CREATE_TENANT: ["platform_owner", "platform_admin", "sales_partner_manager"] as PlatformRole[],
  TOGGLE_TENANT_STATUS: ["platform_owner", "platform_admin", "security_compliance"] as PlatformRole[],
  BREAK_GLASS: ["platform_owner", "security_compliance"] as PlatformRole[],
  PLANS_AND_BILLING: ["platform_owner", "platform_admin", "billing_finance"] as PlatformRole[],
  FEATURE_FLAGS: ["platform_owner", "platform_admin", "developer_devops"] as PlatformRole[],
  AUDIT_AND_SECURITY: ["platform_owner", "platform_admin", "security_compliance"] as PlatformRole[],
};

function hasRole(role: PlatformRole | undefined | null, allowed: PlatformRole[]): boolean {
  if (!role) return false;
  return allowed.includes(role);
}

export function canCreateTenant(role?: PlatformRole | null): boolean {
  return hasRole(role, ROLE_GROUPS.CREATE_TENANT);
}

export function canToggleTenantStatus(role?: PlatformRole | null): boolean {
  return hasRole(role, ROLE_GROUPS.TOGGLE_TENANT_STATUS);
}

export function canUseBreakGlass(role?: PlatformRole | null): boolean {
  return hasRole(role, ROLE_GROUPS.BREAK_GLASS);
}

export function canManagePlans(role?: PlatformRole | null): boolean {
  return hasRole(role, ROLE_GROUPS.PLANS_AND_BILLING);
}

export function canViewBilling(role?: PlatformRole | null): boolean {
  return hasRole(role, ROLE_GROUPS.PLANS_AND_BILLING);
}

export function canManageFeatureFlags(role?: PlatformRole | null): boolean {
  return hasRole(role, ROLE_GROUPS.FEATURE_FLAGS);
}

export function canViewAuditLogs(role?: PlatformRole | null): boolean {
  return hasRole(role, ROLE_GROUPS.AUDIT_AND_SECURITY);
}

export function canViewSecurityEvents(role?: PlatformRole | null): boolean {
  return hasRole(role, ROLE_GROUPS.AUDIT_AND_SECURITY);
}
