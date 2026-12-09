import type { BusinessType, PlanModule, PlatformRole, TenantStatus } from "@/types/platform";

export const DEFAULT_API_URL = "http://localhost:5000/api";

export const BUSINESS_TYPES: { value: BusinessType; label: string; shortLabel: string }[] = [
  { value: "restaurant", label: "Restaurant", shortLabel: "Restaurant" },
  { value: "cafe", label: "Café", shortLabel: "Café" },
  { value: "hotel", label: "Hotel", shortLabel: "Hotel" },
  { value: "camp", label: "Camp", shortLabel: "Camp" },
  { value: "resort", label: "Resort", shortLabel: "Resort" },
  { value: "multi_concept", label: "Multi-Concept", shortLabel: "Multi-Concept" },
];

export const PRIMARY_VERTICALS: BusinessType[] = ["restaurant", "cafe", "hotel", "camp"];

export const TENANT_STATUSES: { value: TenantStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
];

export const PLAN_MODULES: { value: PlanModule; label: string }[] = [
  { value: "pos", label: "POS Terminal" },
  { value: "menu", label: "Menu Management" },
  { value: "inventory", label: "Inventory" },
  { value: "orders", label: "Orders & KOT" },
  { value: "bills", label: "Billing & Invoices" },
  { value: "payments", label: "Payments" },
  { value: "gst", label: "GST Compliance" },
  { value: "bookings", label: "Bookings & Reservations" },
  { value: "housekeeping", label: "Housekeeping" },
  { value: "reports", label: "Analytics & Reports" },
];

export const PLATFORM_ROLE_LABELS: Record<PlatformRole, string> = {
  platform_owner: "Platform Owner",
  platform_admin: "Platform Admin",
  support_agent: "Support Agent",
  billing_finance: "Billing & Finance",
  sales_partner_manager: "Sales & Partner Manager",
  security_compliance: "Security & Compliance",
  developer_devops: "Developer & DevOps",
};

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED"] as const;
