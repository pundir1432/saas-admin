"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import {
  ApiError,
  fetchTenantDetails,
  fetchTenantDiagnostics,
} from "@/lib/api";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  getBusinessTypeLabel,
  getTenantDisplayName,
  getTenantOwner,
  getTenantPlan,
} from "@/lib/format";
import { canToggleTenantStatus, canUseBreakGlass } from "@/lib/permissions";
import { Badge, statusTone, verticalTone } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, LoadingCards } from "@/components/ui/States";
import { StatusChangeModal } from "@/components/tenants/StatusChangeModal";
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconLock,
  IconMessageSquare,
  IconRefreshCw,
  IconShieldAlert,
  IconShieldCheck,
} from "@/components/ui/icons";
import type { TenantDetailResponse, TenantDiagnosticsResponse } from "@/types/platform";

function TenantDetailContent() {
  const params = useParams<{ tenantId: string }>();
  const tenantId = params?.tenantId;
  const { user } = useAuth();
  const { toast } = useToast();

  const [detail, setDetail] = useState<TenantDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  // Diagnostics state
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagnostics, setDiagnostics] = useState<TenantDiagnosticsResponse | null>(null);
  const [consentRequired, setConsentRequired] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);
  const [usedBreakGlassReason, setUsedBreakGlassReason] = useState<string | null>(null);

  // Break-Glass Modal
  const [breakGlassModalOpen, setBreakGlassModalOpen] = useState(false);
  const [breakGlassReason, setBreakGlassReason] = useState("");
  const [breakGlassSubmitting, setBreakGlassSubmitting] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchTenantDetails(tenantId);
      setDetail(res);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to load tenant details.");
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  const loadDiagnostics = useCallback(
    async (breakGlassReasonText?: string) => {
      if (!tenantId) return;
      setDiagLoading(true);
      setDiagError(null);
      setConsentRequired(false);

      try {
        const res = await fetchTenantDiagnostics(
          tenantId,
          breakGlassReasonText ? { reason: breakGlassReasonText } : undefined
        );
        setDiagnostics(res);
        setUsedBreakGlassReason(breakGlassReasonText || null);
        if (breakGlassReasonText) {
          toast({
            title: "Break-Glass Access Granted",
            description: "BREAK_GLASS_ACCESS event has been recorded in Security & Audit logs.",
            variant: "warning",
          });
        }
      } catch (err) {
        setDiagnostics(null);
        if (err instanceof ApiError) {
          if (err.status === 403 && err.code === "CONSENT_REQUIRED") {
            setConsentRequired(true);
          } else {
            setDiagError(err.message);
          }
        } else {
          setDiagError("Failed to load tenant diagnostics.");
        }
      } finally {
        setDiagLoading(false);
      }
    },
    [tenantId, toast]
  );

  useEffect(() => {
    if (!user || !tenantId) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      void loadDetail();
      void loadDiagnostics();
    });
    return () => {
      active = false;
    };
  }, [user, tenantId, loadDetail, loadDiagnostics]);

  async function handleBreakGlassSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = breakGlassReason.trim();
    if (trimmed.length < 5) {
      toast({
        title: "Reason required",
        description: "Provide a clear emergency justification (at least 5 characters).",
        variant: "error",
      });
      return;
    }

    setBreakGlassSubmitting(true);
    try {
      await loadDiagnostics(trimmed);
      setBreakGlassModalOpen(false);
      setBreakGlassReason("");
    } finally {
      setBreakGlassSubmitting(false);
    }
  }

  const tenant = detail?.tenant;
  const owner = getTenantOwner(tenant?.ownerUserId);
  const plan = getTenantPlan(tenant?.planId);
  const allowToggleStatus = canToggleTenantStatus(user?.role);
  const allowBreakGlass = canUseBreakGlass(user?.role);

  return (
    <ConsoleShell
      title={tenant ? getTenantDisplayName(tenant) : "Tenant Details"}
      subtitle={tenant ? `Tenant ID: ${tenant._id}` : "Loading tenant profile & diagnostics"}
      actions={
        <>
          <Link
            href="/tenants"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4e2dc] bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-stone-100"
          >
            <IconArrowLeft className="h-3.5 w-3.5" />
            All Tenants
          </Link>
          <button
            type="button"
            onClick={() => void loadDetail()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4e2dc] bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-stone-100"
          >
            <IconRefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          {tenant ? (
            <Link
              href={`/support-chats?tenantId=${encodeURIComponent(tenant._id)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              <IconMessageSquare className="h-3.5 w-3.5" />
              Support Chat
            </Link>
          ) : null}
          {tenant && allowToggleStatus ? (
            <button
              type="button"
              onClick={() => setStatusModalOpen(true)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-colors ${
                tenant.status === "active"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              Change Status ({tenant.status})
            </button>
          ) : null}
        </>
      }
    >
      {loading ? (
        <LoadingCards count={4} />
      ) : errorMsg || !detail || !tenant ? (
        <ErrorState
          message={errorMsg || "Tenant record not found."}
          onRetry={() => void loadDetail()}
        />
      ) : (
        <div className="space-y-6">
          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#e4e2dc] bg-white p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Lifecycle Status
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <Badge tone={statusTone(tenant.status)}>{tenant.status}</Badge>
                <Badge tone={verticalTone(tenant.businessType)}>
                  {getBusinessTypeLabel(tenant.businessType)}
                </Badge>
              </div>
              <p className="mt-2.5 text-xs text-stone-500">
                Created {formatDateTime(tenant.createdAt)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e4e2dc] bg-white p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Tenant Users
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-zinc-900">
                {formatNumber(detail.usersCount)}
              </p>
              <p className="mt-2 text-xs text-stone-500">Owner &amp; staff accounts</p>
            </div>

            <div className="rounded-2xl border border-[#e4e2dc] bg-white p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Properties / Outlets
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-zinc-900">
                {formatNumber(detail.propertiesCount)} / {formatNumber(detail.outletsCount)}
              </p>
              <p className="mt-2 text-xs text-stone-500">Active operational footprint</p>
            </div>

            <div className="rounded-2xl border border-[#e4e2dc] bg-white p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Subscription
              </p>
              <p className="mt-2 text-lg font-bold text-zinc-900">
                {plan ? plan.name : "No Plan Assigned"}
              </p>
              <p className="mt-2 text-xs text-stone-500">
                {detail.activeSubscription
                  ? `${detail.activeSubscription.status || "active"} • ${
                      detail.activeSubscription.billingCycle || tenant.billingCycle || "monthly"
                    }`
                  : "No active subscription record"}
              </p>
            </div>
          </div>

          {/* Profile & Subscription Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Organization &amp; Owner Profile
              </h2>
              <dl className="mt-4 divide-y divide-[#f1efe9] text-sm">
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-500">Business Name</dt>
                  <dd className="font-medium text-zinc-900">{getTenantDisplayName(tenant)}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-500">GSTIN</dt>
                  <dd className="font-mono text-zinc-900">{tenant.gstin || "—"}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-500">State Code</dt>
                  <dd className="font-mono text-zinc-900">{tenant.stateCode || "—"}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-500">Owner Name</dt>
                  <dd className="font-medium text-zinc-900">{owner?.name || "—"}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-500">Owner Email</dt>
                  <dd className="font-mono text-zinc-900">{owner?.email || "—"}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-500">Owner Phone</dt>
                  <dd className="font-mono text-zinc-900">{owner?.phone || "—"}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Plan Limits &amp; Active Subscription
              </h2>
              {plan ? (
                <dl className="mt-4 divide-y divide-[#f1efe9] text-sm">
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-stone-500">Plan</dt>
                    <dd className="font-semibold text-zinc-900">
                      {plan.name} <span className="font-mono text-xs text-stone-400">({plan.slug})</span>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-stone-500">Monthly / Yearly Price</dt>
                    <dd className="font-mono text-zinc-900">
                      {formatCurrency(plan.priceMonthly, plan.currency)} /{" "}
                      {formatCurrency(plan.priceYearly, plan.currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-stone-500">Entitlements (Props / Outlets / Users / Devices)</dt>
                    <dd className="font-mono text-zinc-900">
                      {plan.maxProperties} / {plan.maxOutlets} / {plan.maxUsers} / {plan.maxDevices}
                    </dd>
                  </div>
                  <div className="py-2.5">
                    <dt className="text-stone-500">Enabled Modules</dt>
                    <dd className="mt-2 flex flex-wrap gap-1.5">
                      {(plan.modules || []).map((mod) => (
                        <Badge key={mod} tone="indigo">
                          {mod}
                        </Badge>
                      ))}
                    </dd>
                  </div>
                </dl>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-[#dcd9d0] p-6 text-center text-xs text-stone-500">
                  No SaaS plan metadata is currently linked to this tenant.
                </div>
              )}
            </div>
          </div>

          {/* Consent-Gated Support Diagnostics Panel */}
          <section className="rounded-2xl border border-[#e4e2dc] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceae4] bg-[#faf9f6] px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Support Diagnostics (Consent-Gated)
                  </h2>
                  {diagnostics?.breakGlass || usedBreakGlassReason ? (
                    <Badge tone="rose">Break-Glass Active</Badge>
                  ) : diagnostics ? (
                    <Badge tone="emerald">Consent Granted</Badge>
                  ) : consentRequired ? (
                    <Badge tone="amber">Consent Required</Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Tenant orders, users, and audit diagnostics require an active ConsentGrant from the
                  Tenant Owner or emergency Break-Glass authorization.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadDiagnostics()}
                  disabled={diagLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <IconRefreshCw className={`h-3.5 w-3.5 ${diagLoading ? "animate-spin" : ""}`} />
                  Check Diagnostics
                </button>
                {consentRequired && allowBreakGlass ? (
                  <button
                    type="button"
                    onClick={() => setBreakGlassModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-rose-700"
                  >
                    <IconShieldAlert className="h-3.5 w-3.5" />
                    Break-Glass Emergency Access
                  </button>
                ) : null}
              </div>
            </div>

            <div className="p-6">
              {diagLoading ? (
                <div className="flex items-center gap-3 py-8 text-sm text-stone-500">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" />
                  Querying consent-gated diagnostics endpoint…
                </div>
              ) : consentRequired ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <IconLock className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-amber-950">
                          Tenant Owner Consent Required (403 CONSENT_REQUIRED)
                        </h3>
                        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-amber-900">
                          Privacy controls prevent platform staff from viewing this tenant&apos;s
                          operational diagnostics without an active, time-limited{" "}
                          <span className="font-mono font-semibold">ConsentGrant</span> approved by
                          the Tenant Owner.
                        </p>
                        {!allowBreakGlass ? (
                          <p className="mt-2 text-xs font-medium text-amber-800">
                            Ask the Tenant Owner to grant support access, or escalate to a{" "}
                            <span className="font-mono">platform_owner</span> /{" "}
                            <span className="font-mono">security_compliance</span> officer for
                            emergency Break-Glass access.
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {allowBreakGlass ? (
                      <button
                        type="button"
                        onClick={() => setBreakGlassModalOpen(true)}
                        className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-rose-700"
                      >
                        <IconShieldAlert className="h-4 w-4" />
                        Break-Glass Emergency Access
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : diagError ? (
                <ErrorState message={diagError} onRetry={() => void loadDiagnostics()} />
              ) : diagnostics ? (
                <div className="space-y-4">
                  {usedBreakGlassReason || diagnostics.breakGlass ? (
                    <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
                      <IconAlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      <div>
                        <p className="font-semibold">
                          Break-Glass Emergency Access Active (BREAK_GLASS_ACCESS Logged)
                        </p>
                        {usedBreakGlassReason ? (
                          <p className="mt-0.5 text-rose-800">
                            Recorded Reason: <span className="font-mono">{usedBreakGlassReason}</span>
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                      <IconShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>
                        Authorized via active Tenant Owner ConsentGrant.
                        {diagnostics.consentGrant?.expiresAt
                          ? ` Expires ${formatDateTime(diagnostics.consentGrant.expiresAt)}.`
                          : ""}
                      </span>
                    </div>
                  )}

                  <div className="rounded-xl border border-[#252a28] bg-[#141716] p-4">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      Diagnostics Payload
                    </p>
                    <pre className="max-h-96 overflow-auto font-mono text-xs leading-relaxed text-teal-300">
                      {JSON.stringify(diagnostics, null, 2)}
                    </pre>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      )}

      {/* Tenant Status Modal */}
      {tenant && allowToggleStatus ? (
        <StatusChangeModal
          tenant={statusModalOpen ? tenant : null}
          onClose={() => setStatusModalOpen(false)}
          onUpdated={(updated) => {
            setDetail((prev) =>
              prev ? { ...prev, tenant: { ...prev.tenant, ...updated } } : prev
            );
          }}
        />
      ) : null}

      {/* Break-Glass Modal */}
      <Modal
        open={breakGlassModalOpen}
        onClose={() => setBreakGlassModalOpen(false)}
        title="Break-Glass Emergency Access"
        description="Bypasses Tenant Owner consent for critical incident response."
        size="md"
      >
        <form onSubmit={handleBreakGlassSubmit} className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
            <IconShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="space-y-1">
              <p className="font-semibold">Mandatory Security &amp; Audit Logging</p>
              <p className="leading-relaxed text-rose-800">
                Submitting this form sends{" "}
                <span className="font-mono font-semibold">x-break-glass: true</span> and{" "}
                <span className="font-mono font-semibold">x-break-glass-reason</span>. The backend
                automatically records a permanent{" "}
                <span className="font-mono font-semibold">BREAK_GLASS_ACCESS</span> security event
                and audit log attributed to your account.
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="break-glass-reason"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-700"
            >
              Emergency Justification Reason *
            </label>
            <textarea
              id="break-glass-reason"
              rows={3}
              required
              value={breakGlassReason}
              onChange={(e) => setBreakGlassReason(e.target.value)}
              placeholder="e.g., Ticket #INC-4821: POS billing outage during peak service; tenant owner unreachable by phone."
              className="mt-1.5 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setBreakGlassModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={breakGlassSubmitting || breakGlassReason.trim().length < 5}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {breakGlassSubmitting ? "Authorizing…" : "Authorize Break-Glass Access"}
            </button>
          </div>
        </form>
      </Modal>
    </ConsoleShell>
  );
}

export default function TenantDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading tenant profile…
        </div>
      }
    >
      <TenantDetailContent />
    </Suspense>
  );
}
