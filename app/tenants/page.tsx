"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useAuth } from "@/context/AuthContext";
import { ApiError, fetchTenants } from "@/lib/api";
import { BUSINESS_TYPES, TENANT_STATUSES } from "@/lib/constants";
import {
  formatDate,
  getBusinessTypeLabel,
  getTenantDisplayName,
  getTenantOwner,
  getTenantPlan,
} from "@/lib/format";
import { canCreateTenant, canToggleTenantStatus } from "@/lib/permissions";
import { Badge, statusTone, verticalTone } from "@/components/ui/Badge";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, ErrorState, LoadingTable } from "@/components/ui/States";
import { CreateTenantModal } from "@/components/tenants/CreateTenantModal";
import { StatusChangeModal } from "@/components/tenants/StatusChangeModal";
import { IconBuilding2, IconPlus, IconRefreshCw, IconSearch } from "@/components/ui/icons";
import type { Tenant } from "@/types/platform";

function TenantsDirectoryContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();

  const initialVertical = searchParams.get("businessType") || "";
  const initialCreate = searchParams.get("create") === "1";

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [verticalFilter, setVerticalFilter] = useState(initialVertical);
  const [page, setPage] = useState(1);

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(initialCreate);
  const [statusModalTenant, setStatusModalTenant] = useState<Tenant | null>(null);

  const limit = 10;

  const loadTenants = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchTenants({
        search: appliedSearch || undefined,
        status: statusFilter || undefined,
        businessType: verticalFilter || undefined,
        page,
        limit,
      });
      setTenants(res.tenants || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to load tenants.");
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, statusFilter, verticalFilter, page]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadTenants();
    });
    return () => {
      active = false;
    };
  }, [user, loadTenants]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  const allowCreate = canCreateTenant(user?.role);
  const allowStatusToggle = canToggleTenantStatus(user?.role);

  return (
    <ConsoleShell
      title="Tenants Directory"
      subtitle="Provision Hospitality & POS tenants, owner accounts, and lifecycle status"
      actions={
        <>
          <button
            type="button"
            onClick={() => void loadTenants()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e4e2dc] bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-stone-100"
          >
            <IconRefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          {allowCreate ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-teal-800"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Create Tenant &amp; Owner
            </button>
          ) : null}
        </>
      }
    >
      <div className="space-y-5">
        {/* Filters Bar */}
        <div className="rounded-2xl border border-[#e4e2dc] bg-white p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <form onSubmit={handleSearchSubmit} className="flex flex-1 items-center gap-2">
              <div className="relative flex-1">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by tenant name, GSTIN, or owner…"
                  className="w-full rounded-xl border border-[#dcd9d0] bg-[#faf9f6] py-2 pl-9 pr-3 text-sm text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                Search
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={verticalFilter}
                onChange={(e) => {
                  setVerticalFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by business vertical"
                className="rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-xs font-medium text-zinc-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="">All Verticals</option>
                {BUSINESS_TYPES.map((vt) => (
                  <option key={vt.value} value={vt.value}>
                    {vt.label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-xs font-medium text-zinc-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="">All Statuses</option>
                {TENANT_STATUSES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>

              {appliedSearch || statusFilter || verticalFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setAppliedSearch("");
                    setStatusFilter("");
                    setVerticalFilter("");
                    setPage(1);
                  }}
                  className="rounded-xl px-2.5 py-2 text-xs font-medium text-stone-500 hover:bg-stone-100 hover:text-zinc-800"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <LoadingTable rows={6} cols={6} />
        ) : errorMsg ? (
          <ErrorState message={errorMsg} onRetry={() => void loadTenants()} />
        ) : tenants.length === 0 ? (
          <EmptyState
            icon={<IconBuilding2 className="h-5 w-5" />}
            title="No matching tenants"
            description="Adjust your search or filters, or provision a new tenant and owner account."
            action={
              allowCreate ? (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <IconPlus className="h-3.5 w-3.5" />
                  Create Tenant
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#e4e2dc] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#eceae4] bg-[#faf9f6] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-5 py-3.5">Tenant</th>
                    <th className="px-4 py-3.5">Vertical</th>
                    <th className="px-4 py-3.5">Owner</th>
                    <th className="px-4 py-3.5">Plan</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Created</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1efe9]">
                  {tenants.map((tenant) => {
                    const owner = getTenantOwner(tenant.ownerUserId);
                    const plan = getTenantPlan(tenant.planId);
                    return (
                      <tr key={tenant._id} className="hover:bg-[#faf9f6]">
                        <td className="px-5 py-4">
                          <Link
                            href={`/tenants/${tenant._id}`}
                            className="font-semibold text-zinc-900 hover:text-teal-700"
                          >
                            {getTenantDisplayName(tenant)}
                          </Link>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-stone-400">
                            <span>{tenant._id}</span>
                            {tenant.gstin ? <span>• GSTIN {tenant.gstin}</span> : null}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <Badge tone={verticalTone(tenant.businessType)}>
                            {getBusinessTypeLabel(tenant.businessType)}
                          </Badge>
                        </td>
                        <td className="px-4 py-4">
                          {owner ? (
                            <div>
                              <p className="text-xs font-medium text-zinc-800">{owner.name}</p>
                              <p className="font-mono text-[11px] text-stone-500">{owner.email}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-stone-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs text-zinc-700">
                          {plan ? (
                            <div>
                              <p className="font-medium text-zinc-800">{plan.name}</p>
                              {tenant.billingCycle ? (
                                <p className="text-[11px] capitalize text-stone-400">
                                  {tenant.billingCycle}
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-stone-400">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <Badge tone={statusTone(tenant.status)}>{tenant.status}</Badge>
                        </td>
                        <td className="px-4 py-4 font-mono text-xs text-stone-500">
                          {formatDate(tenant.createdAt)}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Link
                              href={`/tenants/${tenant._id}`}
                              className="rounded-lg border border-[#e4e2dc] bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-100"
                            >
                              Details
                            </Link>
                            {allowStatusToggle ? (
                              <button
                                type="button"
                                onClick={() => setStatusModalTenant(tenant)}
                                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                                  tenant.status === "active"
                                    ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                    : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                }`}
                              >
                                {tenant.status === "active" ? "Suspend / Deactivate" : "Activate"}
                              </button>
                            ) : null}
                          </div>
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

      {allowCreate ? (
        <CreateTenantModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setPage(1);
            void loadTenants();
          }}
        />
      ) : null}

      {allowStatusToggle ? (
        <StatusChangeModal
          tenant={statusModalTenant}
          onClose={() => setStatusModalTenant(null)}
          onUpdated={(updated) => {
            setTenants((prev) =>
              prev.map((item) => (item._id === updated._id ? { ...item, ...updated } : item))
            );
          }}
        />
      ) : null}
    </ConsoleShell>
  );
}

export default function TenantsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading tenants directory…
        </div>
      }
    >
      <TenantsDirectoryContent />
    </Suspense>
  );
}
