"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import {
  ApiError,
  fetchFeatureFlags,
  fetchPlans,
  fetchTenants,
  upsertFeatureFlag,
} from "@/lib/api";
import { formatDateTime, getTenantDisplayName } from "@/lib/format";
import { canManageFeatureFlags } from "@/lib/permissions";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import {
  AccessRestrictedState,
  EmptyState,
  ErrorState,
  LoadingTable,
} from "@/components/ui/States";
import { IconFlag, IconPlus, IconRefreshCw } from "@/components/ui/icons";
import type { FeatureFlag, Plan, Tenant } from "@/types/platform";

export default function FeatureFlagsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const allowed = canManageFeatureFlags(user?.role);

  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [tenantFilter, setTenantFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  // Create / Edit Flag Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [flagKey, setFlagKey] = useState("");
  const [flagEnabled, setFlagEnabled] = useState(true);
  const [flagDesc, setFlagDesc] = useState("");
  const [flagTenantId, setFlagTenantId] = useState("");
  const [flagPlanSlugs, setFlagPlanSlugs] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadFlags = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchFeatureFlags(tenantFilter || undefined);
      setFlags(res.flags || res.featureFlags || []);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to load feature flags.");
    } finally {
      setLoading(false);
    }
  }, [allowed, tenantFilter]);

  useEffect(() => {
    if (!user || !allowed) return;
    fetchTenants({ page: 1, limit: 100 })
      .then((res) => setTenants(res.tenants || []))
      .catch(() => setTenants([]));
    fetchPlans(true)
      .then((res) => setPlans(res.plans || []))
      .catch(() => setPlans([]));
  }, [user, allowed]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadFlags();
    });
    return () => {
      active = false;
    };
  }, [user, loadFlags]);

  async function handleToggleFlag(flag: FeatureFlag) {
    const tenantIdStr =
      flag.tenantId && typeof flag.tenantId === "object"
        ? flag.tenantId._id
        : flag.tenantId || null;

    const identifier = `${flag.key}:${tenantIdStr || "global"}`;
    setTogglingKey(identifier);

    try {
      await upsertFeatureFlag({
        key: flag.key,
        enabled: !flag.enabled,
        description: flag.description,
        tenantId: tenantIdStr,
        planSlugs: flag.planSlugs || [],
      });
      toast({
        title: `Flag "${flag.key}" ${!flag.enabled ? "Enabled" : "Disabled"}`,
        variant: !flag.enabled ? "success" : "warning",
      });
      await loadFlags();
    } catch (err) {
      toast({
        title: "Toggle Failed",
        description: err instanceof ApiError ? err.message : "Unable to update feature flag.",
        variant: "error",
      });
    } finally {
      setTogglingKey(null);
    }
  }

  function openCreateModal() {
    setFlagKey("");
    setFlagEnabled(true);
    setFlagDesc("");
    setFlagTenantId(tenantFilter || "");
    setFlagPlanSlugs("");
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!flagKey.trim()) {
      setFormError("Feature flag key is required (e.g., whatsapp_notifications).");
      return;
    }

    setSaving(true);
    try {
      await upsertFeatureFlag({
        key: flagKey.trim(),
        enabled: flagEnabled,
        description: flagDesc.trim() || undefined,
        tenantId: flagTenantId || null,
        planSlugs: flagPlanSlugs
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      toast({
        title: "Feature Flag Saved",
        description: `${flagKey.trim()} has been updated.`,
        variant: "success",
      });
      setModalOpen(false);
      await loadFlags();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to save feature flag.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ConsoleShell
      title="Feature Flags"
      subtitle="Manage global, plan-scoped, and per-tenant capability switches"
      actions={
        allowed ? (
          <>
            <button
              type="button"
              onClick={() => void loadFlags()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#e4e2dc] bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-stone-100"
            >
              <IconRefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-teal-800"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Create / Upsert Flag
            </button>
          </>
        ) : undefined
      }
    >
      {!allowed ? (
        <AccessRestrictedState
          resourceName="Feature Flags"
          requiredRoles="platform_owner, platform_admin, developer_devops"
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e4e2dc] bg-white p-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-stone-600">Scope Filter:</label>
              <select
                value={tenantFilter}
                onChange={(e) => setTenantFilter(e.target.value)}
                className="rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-xs font-medium text-zinc-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="">All Flags (Global &amp; Tenant Overrides)</option>
                {tenants.map((t) => (
                  <option key={t._id} value={t._id}>
                    Tenant: {getTenantDisplayName(t)}
                  </option>
                ))}
              </select>
            </div>
            <p className="font-mono text-xs text-slate-500">{flags.length} flag(s)</p>
          </div>

          {loading ? (
            <LoadingTable rows={5} cols={5} />
          ) : errorMsg ? (
            <ErrorState message={errorMsg} onRetry={() => void loadFlags()} />
          ) : flags.length === 0 ? (
            <EmptyState
              icon={<IconFlag className="h-5 w-5" />}
              title="No feature flags configured"
              description="Create a feature flag like whatsapp_notifications or kot_auto_print to roll out capabilities safely."
              action={
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <IconPlus className="h-3.5 w-3.5" />
                  Create Flag
                </button>
              }
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#e4e2dc] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#eceae4] bg-[#faf9f6] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    <tr>
                      <th className="px-5 py-3.5">Flag Key</th>
                      <th className="px-4 py-3.5">Scope</th>
                      <th className="px-4 py-3.5">Plan Slugs</th>
                      <th className="px-4 py-3.5">Updated</th>
                      <th className="px-5 py-3.5 text-right">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1efe9]">
                    {flags.map((flag, idx) => {
                      const tenantObj =
                        flag.tenantId && typeof flag.tenantId === "object" ? flag.tenantId : null;
                      const tenantIdStr =
                        typeof flag.tenantId === "string" ? flag.tenantId : tenantObj?._id || null;
                      const rowKey = `${flag.key}:${tenantIdStr || "global"}`;
                      const isToggling = togglingKey === rowKey;

                      return (
                        <tr key={`${rowKey}-${idx}`} className="hover:bg-slate-50/80">
                          <td className="px-5 py-3.5">
                            <p className="font-mono text-xs font-semibold text-slate-900">
                              {flag.key}
                            </p>
                            {flag.description ? (
                              <p className="mt-0.5 text-xs text-slate-500">{flag.description}</p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5">
                            {tenantIdStr ? (
                              <Badge tone="indigo">
                                Tenant: {tenantObj ? getTenantDisplayName(tenantObj) : tenantIdStr}
                              </Badge>
                            ) : (
                              <Badge tone="slate">Global</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {flag.planSlugs && flag.planSlugs.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {flag.planSlugs.map((slug) => (
                                  <Badge key={slug} tone="purple">
                                    {slug}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">All plans</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-slate-500">
                            {formatDateTime(flag.updatedAt || flag.createdAt)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={flag.enabled}
                              disabled={isToggling}
                              onClick={() => void handleToggleFlag(flag)}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none disabled:opacity-50 ${
                                flag.enabled ? "bg-emerald-600" : "bg-slate-300"
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                  flag.enabled ? "translate-x-5" : "translate-x-1"
                                }`}
                              />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create or Update Feature Flag"
        description="Flags can target the entire platform globally or override a specific tenant."
        size="md"
      >
        <form onSubmit={handleSaveModal} className="space-y-4">
          {formError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-medium text-slate-700">Flag Key *</label>
            <input
              type="text"
              required
              value={flagKey}
              onChange={(e) => setFlagKey(e.target.value)}
              placeholder="whatsapp_notifications"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Description</label>
            <input
              type="text"
              value={flagDesc}
              onChange={(e) => setFlagDesc(e.target.value)}
              placeholder="Enable WhatsApp order & bill notifications"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Target Tenant (Leave empty for Global)
            </label>
            <select
              value={flagTenantId}
              onChange={(e) => setFlagTenantId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value="">Global (All Tenants)</option>
              {tenants.map((t) => (
                <option key={t._id} value={t._id}>
                  {getTenantDisplayName(t)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Plan Slugs (Optional, comma-separated)
            </label>
            {plans.length > 0 ? (
              <div className="mt-1.5 mb-2 flex flex-wrap gap-1.5">
                {plans.map((p) => {
                  const selectedSlugs = flagPlanSlugs
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const active = selectedSlugs.includes(p.slug);
                  return (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? selectedSlugs.filter((s) => s !== p.slug)
                          : [...selectedSlugs, p.slug];
                        setFlagPlanSlugs(next.join(", "));
                      }}
                      className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                        active
                          ? "bg-teal-700 text-white"
                          : "bg-stone-100 text-zinc-700 hover:bg-stone-200"
                      }`}
                    >
                      {p.slug}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <input
              type="text"
              value={flagPlanSlugs}
              onChange={(e) => setFlagPlanSlugs(e.target.value)}
              placeholder="Select live plans above or type slugs"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={flagEnabled}
              onChange={(e) => setFlagEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Enabled immediately
          </label>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save Flag"}
            </button>
          </div>
        </form>
      </Modal>
    </ConsoleShell>
  );
}
