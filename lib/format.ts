import type { BusinessType, Plan, Tenant, TenantOwnerRef } from "@/types/platform";
import { BUSINESS_TYPES, PLATFORM_ROLE_LABELS } from "@/lib/constants";
import type { PlatformRole } from "@/types/platform";

export function getTenantDisplayName(tenant?: Partial<Tenant> | null): string {
  if (!tenant) return "Unnamed Tenant";
  return tenant.name || tenant.tenantName || "Unnamed Tenant";
}

export function getTenantOwner(owner?: TenantOwnerRef | string | null): TenantOwnerRef | null {
  if (!owner || typeof owner === "string") return null;
  return owner;
}

export function getTenantPlan(plan?: Plan | string | null): Plan | null {
  if (!plan || typeof plan === "string") return null;
  return plan;
}

export function getBusinessTypeLabel(type?: BusinessType | string): string {
  const match = BUSINESS_TYPES.find((item) => item.value === type);
  if (match) return match.label;
  if (!type) return "Unknown";
  return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getRoleLabel(role?: PlatformRole | string | null): string {
  if (!role) return "Unknown Role";
  return PLATFORM_ROLE_LABELS[role as PlatformRole] || role.replace(/_/g, " ");
}

export function formatCurrency(amount?: number | null, currency = "INR"): string {
  const value = typeof amount === "number" && !Number.isNaN(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-IN")}`;
  }
}

export function formatNumber(value?: number | null): string {
  if (typeof value !== "number" || Number.isNaN(value)) return "0";
  return value.toLocaleString("en-IN");
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}
