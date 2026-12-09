"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useAuth } from "@/context/AuthContext";
import { ApiError, fetchPlatformOverview, fetchTenants } from "@/lib/api";
import { BUSINESS_TYPES } from "@/lib/constants";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getBusinessTypeLabel,
  getTenantDisplayName,
  getTenantOwner,
  getTenantPlan,
} from "@/lib/format";
import {
  canCreateTenant,
  canManageFeatureFlags,
  canManagePlans,
  canViewAuditLogs,
  canViewBilling,
  canViewSecurityEvents,
} from "@/lib/permissions";
import { Badge, statusTone, verticalTone } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingCards, LoadingTable } from "@/components/ui/States";
import {
  IconActivity,
  IconBuilding2,
  IconChevronRight,
  IconFileText,
  IconFlag,
  IconLayers,
  IconPlus,
  IconReceipt,
  IconRefreshCw,
  IconShieldAlert,
  IconUsers,
} from "@/components/ui/icons";
import type { BusinessType, PlatformOverview, Tenant } from "@/types/platform";

export default function DashboardOverviewPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<PlatformOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [selectedVertical, setSelectedVertical] = useState<BusinessType | "">("");
  const [verticalTenants, setVerticalTenants] = useState<Tenant[]>([]);
  const [verticalTotal, setVerticalTotal] = useState(0);
  const [verticalLoading, setVerticalLoading] = useState(true);
  const [verticalError, setVerticalError] = useState<string | null>(null);

  const [allTenantsSnapshot, setAllTenantsSnapshot] = useState<Tenant[]>([]);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const [overviewRes, snapshotRes] = await Promise.all([
        fetchPlatformOverview(),
        fetchTenants({ page: 1, limit: 100 }).catch(() => null),
      ]);
      setOverview(overviewRes.overview);
      if (snapshotRes?.tenants) {
        setAllTenantsSnapshot(snapshotRes.tenants);
      }
    } catch (err) {
      setOverviewError(err instanceof ApiError ? err.message : "Failed to load platform KPIs.");
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadVerticalTenants = useCallback(async (businessType: BusinessType | "") => {
    setVerticalLoading(true);
    setVerticalError(null);
    try {
      const res = await fetchTenants({
        businessType: businessType || undefined,
        page: 1,
        limit: 8,
      });
      setVerticalTenants(res.tenants || []);
      setVerticalTotal(res.total || 0);
    } catch (err) {
      setVerticalError(err instanceof ApiError ? err.message : "Failed to load vertical tenants.");
    } finally {
      setVerticalLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadOverview();
    });
    return () => {
      active = false;
    };
  }, [user, loadOverview]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadVerticalTenants(selectedVertical);
    });
    return () => {
      active = false;
    };
  }, [user, selectedVertical, loadVerticalTenants]);

  const role = user?.role;

  const activeRate = useMemo(() => {
    if (!overview || !overview.totalTenants) return 0;
    return Math.round((overview.activeTenants / overview.totalTenants) * 100);
  }, [overview]);

  const subscriptionRate = useMemo(() => {
    if (!overview || !overview.totalTenants) return 0;
    return Math.round((overview.activeSubscriptions / overview.totalTenants) * 100);
  }, [overview]);

  const verticalMix = useMemo(() => {
    const counts = new Map<string, number>();
    allTenantsSnapshot.forEach((t) => {
      const key = t.businessType || "unknown";
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const totalCount = allTenantsSnapshot.length;
    return BUSINESS_TYPES.map((vt) => {
      const count = counts.get(vt.value) || 0;
      const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
      return {
        ...vt,
        count,
        pct,
      };
    });
  }, [allTenantsSnapshot]);

  const quickLinks = [
    {
      href: "/tenants",
      title: "Tenants Directory",
      desc: "Search verticals, provision owners, toggle active or suspended status",
      icon: IconBuilding2,
      visible: true,
    },
    {
      href: "/plans",
      title: "SaaS Plans",
      desc: "Manage property, outlet, user, device limits & module bundles",
      icon: IconLayers,
      visible: canManagePlans(role),
    },
    {
      href: "/billing",
      title: "Platform Billing",
      desc: "Inspect tenant invoices, payment states, and billing cycles",
      icon: IconReceipt,
      visible: canViewBilling(role),
    },
    {
      href: "/feature-flags",
      title: "Feature Flags",
      desc: "Roll out global or tenant-specific capability switches",
      icon: IconFlag,
      visible: canManageFeatureFlags(role),
    },
    {
      href: "/audit",
      title: "Audit Trail",
      desc: "Review admin changes, status updates, and break-glass logs",
      icon: IconFileText,
      visible: canViewAuditLogs(role),
    },
    {
      href: "/security",
      title: "Security Events",
      desc: "Monitor failed logins, lockouts, and emergency access events",
      icon: IconShieldAlert,
      visible: canViewSecurityEvents(role),
    },
  ].filter((link) => link.visible);

  return (
    <ConsoleShell
      title="Command Overview"
      subtitle="Live multi-vertical Hospitality & POS SaaS telemetry"
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              void loadOverview();
              void loadVerticalTenants(selectedVertical);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e4e2dc] bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-stone-100"
          >
            <IconRefreshCw className="h-3.5 w-3.5" />
            Sync Live Data
          </button>
          {canCreateTenant(role) ? (
            <Link
              href="/tenants?create=1"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-800"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Provision Tenant
            </Link>
          ) : null}
        </>
      }
    >
      <div className="space-y-6">
        {/* Executive Telemetry Strip */}
        {overviewLoading ? (
          <LoadingCards count={3} />
        ) : overviewError ? (
          <ErrorState message={overviewError} onRetry={() => void loadOverview()} />
        ) : overview ? (
          <section
            aria-label="Platform Telemetry"
            className="grid grid-cols-1 gap-4 lg:grid-cols-12"
          >
            {/* Dark Hero Revenue Card */}
            <div className="flex flex-col justify-between rounded-2xl bg-[#141716] p-6 text-stone-100 shadow-sm lg:col-span-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/15 px-2.5 py-1 text-[11px] font-semibold text-teal-300 ring-1 ring-teal-500/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
                    Cumulative SaaS Revenue
                  </span>
                  <p className="mt-4 font-mono text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    {formatCurrency(overview.totalPlatformRevenue)}
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-teal-300 ring-1 ring-white/10">
                  <IconReceipt className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-400">
                    Active Subscriptions
                  </p>
                  <p className="mt-1 font-mono text-lg font-semibold text-white">
                    {formatNumber(overview.activeSubscriptions)}
                    <span className="ml-1.5 text-xs font-normal text-teal-300">
                      ({subscriptionRate}%)
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-400">
                    Total Tenant Users
                  </p>
                  <p className="mt-1 font-mono text-lg font-semibold text-white">
                    {formatNumber(overview.totalTenantUsers)}
                  </p>
                </div>
              </div>
            </div>

            {/* Tenant Lifecycle & Health Split */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
              <div className="flex flex-col justify-between rounded-2xl border border-[#e4e2dc] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Total Tenants
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-zinc-800">
                    <IconBuilding2 className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="my-3">
                  <p className="font-mono text-3xl font-bold text-zinc-900">
                    {formatNumber(overview.totalTenants)}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-stone-500">
                    <span>Operational ratio</span>
                    <span className="font-mono font-semibold text-zinc-800">{activeRate}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all"
                      style={{ width: `${activeRate}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-[#e4e2dc] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Active Live
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <IconActivity className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="my-3">
                  <p className="font-mono text-3xl font-bold text-emerald-700">
                    {formatNumber(overview.activeTenants)}
                  </p>
                </div>
                <p className="text-xs text-stone-500">
                  Tenants with active Owner &amp; Staff login access
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-[#e4e2dc] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Inactive / Locked
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <IconUsers className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="my-3">
                  <p className="font-mono text-3xl font-bold text-amber-700">
                    {formatNumber(overview.inactiveTenants)}
                  </p>
                </div>
                <p className="text-xs text-stone-500">
                  Sessions revoked &amp; logins blocked until reactivated
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {/* Asymmetric 12-Col Bento Grid */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left 8 cols: Verticals Live Directory */}
          <section className="flex flex-col overflow-hidden rounded-2xl border border-[#e4e2dc] bg-white xl:col-span-8">
            <div className="flex flex-col gap-3 border-b border-[#eceae4] bg-[#faf9f6] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  Live Tenants by Vertical
                </h2>
                <p className="text-xs text-stone-500">
                  Filter operations across hospitality concepts
                </p>
              </div>
              <Link
                href={selectedVertical ? `/tenants?businessType=${selectedVertical}` : "/tenants"}
                className="inline-flex items-center gap-1 rounded-lg border border-[#e4e2dc] bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 transition-colors hover:bg-teal-50"
              >
                Open Directory ({verticalTotal})
                <IconChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Vertical Selector Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-[#eceae4] px-6 py-3">
              <button
                type="button"
                onClick={() => setSelectedVertical("")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedVertical === ""
                    ? "bg-zinc-900 text-white"
                    : "bg-[#f4f3ef] text-stone-600 hover:bg-stone-200/70 hover:text-zinc-900"
                }`}
              >
                All Verticals
              </button>
              {BUSINESS_TYPES.map((vt) => (
                <button
                  key={vt.value}
                  type="button"
                  onClick={() => setSelectedVertical(vt.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selectedVertical === vt.value
                      ? "bg-teal-700 text-white"
                      : "bg-[#f4f3ef] text-stone-600 hover:bg-stone-200/70 hover:text-zinc-900"
                  }`}
                >
                  {vt.label}
                </button>
              ))}
            </div>

            <div className="flex-1 p-5">
              {verticalLoading ? (
                <LoadingTable rows={5} cols={5} />
              ) : verticalError ? (
                <ErrorState
                  message={verticalError}
                  onRetry={() => void loadVerticalTenants(selectedVertical)}
                />
              ) : verticalTenants.length === 0 ? (
                <EmptyState
                  title="No tenants in this vertical"
                  description={
                    selectedVertical
                      ? `No ${getBusinessTypeLabel(selectedVertical)} tenants are currently provisioned.`
                      : "No tenants found."
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#eceae4] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        <th className="pb-3 pr-4">Tenant</th>
                        <th className="pb-3 pr-4">Vertical</th>
                        <th className="pb-3 pr-4">Owner</th>
                        <th className="pb-3 pr-4">Plan</th>
                        <th className="pb-3 pr-4">Status</th>
                        <th className="pb-3 text-right">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1efe9]">
                      {verticalTenants.map((tenant) => {
                        const owner = getTenantOwner(tenant.ownerUserId);
                        const plan = getTenantPlan(tenant.planId);
                        return (
                          <tr key={tenant._id} className="group hover:bg-[#faf9f6]">
                            <td className="py-3.5 pr-4">
                              <Link
                                href={`/tenants/${tenant._id}`}
                                className="font-semibold text-zinc-900 group-hover:text-teal-700"
                              >
                                {getTenantDisplayName(tenant)}
                              </Link>
                              {tenant.gstin ? (
                                <p className="font-mono text-[11px] text-stone-400">
                                  GSTIN: {tenant.gstin}
                                </p>
                              ) : null}
                            </td>
                            <td className="py-3.5 pr-4">
                              <Badge tone={verticalTone(tenant.businessType)}>
                                {getBusinessTypeLabel(tenant.businessType)}
                              </Badge>
                            </td>
                            <td className="py-3.5 pr-4">
                              {owner ? (
                                <div>
                                  <p className="text-xs font-medium text-zinc-800">{owner.name}</p>
                                  <p className="font-mono text-[11px] text-stone-500">
                                    {owner.email}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-xs text-stone-400">—</span>
                              )}
                            </td>
                            <td className="py-3.5 pr-4 text-xs text-zinc-700">
                              {plan ? plan.name : "—"}
                            </td>
                            <td className="py-3.5 pr-4">
                              <Badge tone={statusTone(tenant.status)}>{tenant.status}</Badge>
                            </td>
                            <td className="py-3.5 text-right font-mono text-xs text-stone-500">
                              {formatDate(tenant.createdAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Right 4 cols: Live Vertical Distribution + Role-Aware Console Modules */}
          <div className="space-y-6 xl:col-span-4">
            {/* Vertical Mix */}
            <section className="rounded-2xl border border-[#e4e2dc] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#eceae4] pb-3.5">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900">Vertical Mix</h2>
                  <p className="text-xs text-stone-500">
                    Distribution across {allTenantsSnapshot.length} sampled tenants
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-3">
                {verticalMix.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() =>
                      setSelectedVertical((prev) => (prev === item.value ? "" : item.value))
                    }
                    className="block w-full text-left transition-opacity hover:opacity-90"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`font-medium ${
                          selectedVertical === item.value ? "text-teal-700 font-semibold" : "text-zinc-700"
                        }`}
                      >
                        {item.label}
                      </span>
                      <span className="font-mono text-stone-500">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#f0eee8]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          selectedVertical === item.value ? "bg-teal-700" : "bg-zinc-800"
                        }`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Quick Modules */}
            <section className="rounded-2xl border border-[#e4e2dc] bg-white p-5">
              <h2 className="border-b border-[#eceae4] pb-3.5 text-sm font-semibold text-zinc-900">
                Console Workspaces
              </h2>
              <div className="mt-3 space-y-2">
                {quickLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group flex items-center gap-3 rounded-xl border border-transparent p-2.5 transition-all hover:border-[#e4e2dc] hover:bg-[#faf9f6]"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f4f3ef] text-zinc-700 transition-colors group-hover:bg-teal-700 group-hover:text-white">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-zinc-900 group-hover:text-teal-800">
                          {item.title}
                        </p>
                        <p className="truncate text-[11px] text-stone-500">{item.desc}</p>
                      </div>
                      <IconChevronRight className="h-4 w-4 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700" />
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>
    </ConsoleShell>
  );
}
