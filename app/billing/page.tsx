"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useAuth } from "@/context/AuthContext";
import { ApiError, fetchBillingInvoices, fetchTenants } from "@/lib/api";
import { formatCurrency, formatDate, getTenantDisplayName } from "@/lib/format";
import { canViewBilling } from "@/lib/permissions";
import { Badge, statusTone } from "@/components/ui/Badge";
import { Pagination } from "@/components/ui/Pagination";
import {
  AccessRestrictedState,
  EmptyState,
  ErrorState,
  LoadingTable,
} from "@/components/ui/States";
import { IconReceipt, IconRefreshCw } from "@/components/ui/icons";
import type { BillingInvoice, Tenant } from "@/types/platform";

export default function BillingPage() {
  const { user } = useAuth();
  const allowed = canViewBilling(user?.role);

  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantIdFilter, setTenantIdFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const limit = 10;

  const loadInvoices = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchBillingInvoices({
        tenantId: tenantIdFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit,
      });
      const list = res.invoices || res.billing || res.records || [];
      setInvoices(list);
      setTotal(res.total || list.length);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to load billing invoices.");
    } finally {
      setLoading(false);
    }
  }, [allowed, tenantIdFilter, statusFilter, page]);

  useEffect(() => {
    if (!user || !allowed) return;
    fetchTenants({ page: 1, limit: 100 })
      .then((res) => setTenants(res.tenants || []))
      .catch(() => setTenants([]));
  }, [user, allowed]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadInvoices();
    });
    return () => {
      active = false;
    };
  }, [user, loadInvoices]);

  return (
    <ConsoleShell
      title="Platform Billing & Invoices"
      subtitle="Track SaaS subscription invoices, payment status, and tenant billing cycles"
      actions={
        allowed ? (
          <button
            type="button"
            onClick={() => void loadInvoices()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e4e2dc] bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-stone-100"
          >
            <IconRefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        ) : undefined
      }
    >
      {!allowed ? (
        <AccessRestrictedState
          resourceName="Platform Billing"
          requiredRoles="platform_owner, platform_admin, billing_finance"
        />
      ) : (
        <div className="space-y-5">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e4e2dc] bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={tenantIdFilter}
                onChange={(e) => {
                  setTenantIdFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by tenant"
                className="rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-xs font-medium text-zinc-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="">All Tenants</option>
                {tenants.map((t) => (
                  <option key={t._id} value={t._id}>
                    {getTenantDisplayName(t)}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by invoice status"
                className="rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-xs font-medium text-zinc-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="">All Statuses</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
                <option value="failed">Failed</option>
              </select>

              {tenantIdFilter || statusFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setTenantIdFilter("");
                    setStatusFilter("");
                    setPage(1);
                  }}
                  className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          </div>

          {loading ? (
            <LoadingTable rows={5} cols={6} />
          ) : errorMsg ? (
            <ErrorState message={errorMsg} onRetry={() => void loadInvoices()} />
          ) : invoices.length === 0 ? (
            <EmptyState
              icon={<IconReceipt className="h-5 w-5" />}
              title="No billing invoices found"
              description="No invoices match the selected tenant or status filters."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#e4e2dc] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#eceae4] bg-[#faf9f6] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    <tr>
                      <th className="px-5 py-3.5">Invoice</th>
                      <th className="px-4 py-3.5">Tenant</th>
                      <th className="px-4 py-3.5">Plan / Cycle</th>
                      <th className="px-4 py-3.5">Amount</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1efe9]">
                    {invoices.map((inv) => {
                      const tenantObj =
                        inv.tenantId && typeof inv.tenantId === "object" ? inv.tenantId : null;
                      const tenantIdStr =
                        typeof inv.tenantId === "string" ? inv.tenantId : tenantObj?._id;
                      const planObj =
                        inv.planId && typeof inv.planId === "object" ? inv.planId : null;

                      return (
                        <tr key={inv._id} className="hover:bg-[#faf9f6]">
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-zinc-900">
                            {inv.invoiceNumber || inv._id}
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            {tenantObj && tenantIdStr ? (
                              <Link
                                href={`/tenants/${tenantIdStr}`}
                                className="font-semibold text-zinc-900 hover:text-teal-700"
                              >
                                {getTenantDisplayName(tenantObj)}
                              </Link>
                            ) : tenantIdStr ? (
                              <Link
                                href={`/tenants/${tenantIdStr}`}
                                className="font-mono text-teal-700 hover:underline"
                              >
                                {tenantIdStr}
                              </Link>
                            ) : (
                              <span className="text-stone-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-700">
                            <span>{planObj?.name || "Subscription"}</span>
                            {inv.billingCycle ? (
                              <span className="ml-1.5 capitalize text-slate-400">
                                ({inv.billingCycle})
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-900">
                            {formatCurrency(inv.amount, inv.currency)}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge tone={statusTone(inv.status)}>{inv.status}</Badge>
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-500">
                            {formatDate(inv.paidAt || inv.createdAt || inv.dueDate)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={page}
                totalPages={totalPages}
                total={total}
                limit={limit}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      )}
    </ConsoleShell>
  );
}
