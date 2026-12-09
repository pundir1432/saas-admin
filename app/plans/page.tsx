"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import {
  ApiError,
  createPlan,
  deactivatePlan,
  fetchPlans,
  updatePlan,
} from "@/lib/api";
import { CURRENCIES, PLAN_MODULES } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import { canManagePlans } from "@/lib/permissions";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import {
  AccessRestrictedState,
  EmptyState,
  ErrorState,
  LoadingCards,
} from "@/components/ui/States";
import { IconLayers, IconPlus, IconRefreshCw } from "@/components/ui/icons";
import type { Plan, UpsertPlanPayload } from "@/types/platform";

interface PlanFormState {
  name: string;
  slug: string;
  description: string;
  priceMonthly: string;
  priceYearly: string;
  currency: string;
  maxProperties: string;
  maxOutlets: string;
  maxUsers: string;
  maxDevices: string;
  modules: string[];
  featuresText: string;
  isActive: boolean;
}

const DEFAULT_FORM: PlanFormState = {
  name: "",
  slug: "",
  description: "",
  priceMonthly: "",
  priceYearly: "",
  currency: "INR",
  maxProperties: "",
  maxOutlets: "",
  maxUsers: "",
  maxDevices: "",
  modules: [],
  featuresText: "",
  isActive: true,
};

export default function PlansPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const allowed = canManagePlans(user?.role);

  const [plans, setPlans] = useState<Plan[]>([]);
  const [showInactive, setShowInactive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [form, setForm] = useState<PlanFormState>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deactivatingPlan, setDeactivatingPlan] = useState<Plan | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const loadPlans = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchPlans(true);
      setPlans(res.plans || []);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to load SaaS plans.");
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadPlans();
    });
    return () => {
      active = false;
    };
  }, [user, loadPlans]);

  function openCreateModal() {
    setEditingPlan(null);
    setForm(DEFAULT_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(plan: Plan) {
    setEditingPlan(plan);
    setForm({
      name: plan.name,
      slug: plan.slug || "",
      description: plan.description || "",
      priceMonthly: String(plan.priceMonthly ?? 0),
      priceYearly: String(plan.priceYearly ?? 0),
      currency: plan.currency || "INR",
      maxProperties: String(plan.maxProperties ?? 1),
      maxOutlets: String(plan.maxOutlets ?? 1),
      maxUsers: String(plan.maxUsers ?? 5),
      maxDevices: String(plan.maxDevices ?? 2),
      modules: Array.isArray(plan.modules) ? [...plan.modules] : [],
      featuresText: Array.isArray(plan.features) ? plan.features.join(", ") : "",
      isActive: plan.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  }

  function toggleModule(mod: string) {
    setForm((prev) => ({
      ...prev,
      modules: prev.modules.includes(mod)
        ? prev.modules.filter((m) => m !== mod)
        : [...prev.modules, mod],
    }));
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim()) {
      setFormError("Plan name is required.");
      return;
    }

    const payload: UpsertPlanPayload = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      description: form.description.trim() || undefined,
      priceMonthly: Number(form.priceMonthly) || 0,
      priceYearly: Number(form.priceYearly) || 0,
      currency: form.currency || "INR",
      maxProperties: Math.max(0, Number(form.maxProperties) || 0),
      maxOutlets: Math.max(0, Number(form.maxOutlets) || 0),
      maxUsers: Math.max(0, Number(form.maxUsers) || 0),
      maxDevices: Math.max(0, Number(form.maxDevices) || 0),
      modules: form.modules,
      features: form.featuresText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      isActive: form.isActive,
    };

    setSubmitting(true);
    try {
      if (editingPlan) {
        await updatePlan(editingPlan._id, payload);
        toast({
          title: "Plan Updated",
          description: `${payload.name} limits and pricing have been saved.`,
          variant: "success",
        });
      } else {
        await createPlan(payload);
        toast({
          title: "Plan Created",
          description: `${payload.name} is now available in the catalog.`,
          variant: "success",
        });
      }
      setModalOpen(false);
      await loadPlans();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to save plan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeactivate() {
    if (!deactivatingPlan) return;
    setDeactivating(true);
    try {
      await deactivatePlan(deactivatingPlan._id);
      toast({
        title: "Plan Deactivated",
        description: `${deactivatingPlan.name} has been marked inactive.`,
        variant: "warning",
      });
      setDeactivatingPlan(null);
      await loadPlans();
    } catch (err) {
      toast({
        title: "Deactivation Failed",
        description: err instanceof ApiError ? err.message : "Unable to deactivate plan.",
        variant: "error",
      });
    } finally {
      setDeactivating(false);
    }
  }

  const visiblePlans = showInactive ? plans : plans.filter((p) => p.isActive);

  return (
    <ConsoleShell
      title="SaaS Plans & Entitlements"
      subtitle="Configure pricing tiers, property/outlet/user/device quotas, and module bundles"
      actions={
        allowed ? (
          <>
            <button
              type="button"
              onClick={() => void loadPlans()}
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
              Create Plan
            </button>
          </>
        ) : undefined
      }
    >
      {!allowed ? (
        <AccessRestrictedState
          resourceName="SaaS Plans"
          requiredRoles="platform_owner, platform_admin, billing_finance"
        />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500">
              Showing {visiblePlans.length} of {plans.length} plans
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-teal-700 focus:ring-teal-600"
              />
              Include inactive plans
            </label>
          </div>

          {loading ? (
            <LoadingCards count={3} />
          ) : errorMsg ? (
            <ErrorState message={errorMsg} onRetry={() => void loadPlans()} />
          ) : visiblePlans.length === 0 ? (
            <EmptyState
              icon={<IconLayers className="h-5 w-5" />}
              title="No SaaS plans found"
              description="Create your first hospitality & POS subscription plan to assign during tenant provisioning."
              action={
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <IconPlus className="h-3.5 w-3.5" />
                  Create Plan
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
              {visiblePlans.map((plan) => (
                <div
                  key={plan._id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-6 transition-shadow hover:shadow-sm ${
                    plan.isActive ? "border-[#e4e2dc]" : "border-[#e4e2dc] bg-[#faf9f6] opacity-85"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">{plan.name}</h3>
                        <p className="font-mono text-xs text-slate-400">{plan.slug}</p>
                      </div>
                      <Badge tone={plan.isActive ? "emerald" : "amber"}>
                        {plan.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>

                    {plan.description ? (
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                        {plan.description}
                      </p>
                    ) : null}

                    <div className="mt-4 flex items-baseline gap-3 rounded-xl bg-[#faf9f6] px-4 py-3 ring-1 ring-[#eceae4]">
                      <div>
                        <span className="font-mono text-xl font-bold text-zinc-900">
                          {formatCurrency(plan.priceMonthly, plan.currency)}
                        </span>
                        <span className="text-xs text-stone-500"> / mo</span>
                      </div>
                      <span className="text-stone-300">|</span>
                      <div className="font-mono text-xs text-stone-600">
                        {formatCurrency(plan.priceYearly, plan.currency)} / yr
                      </div>
                    </div>

                    {/* Limits */}
                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl border border-[#eceae4] bg-[#faf9f6] px-3 py-2">
                        <span className="text-stone-500">Properties</span>
                        <p className="font-mono font-semibold text-zinc-900">
                          {plan.maxProperties}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#eceae4] bg-[#faf9f6] px-3 py-2">
                        <span className="text-stone-500">Outlets</span>
                        <p className="font-mono font-semibold text-zinc-900">{plan.maxOutlets}</p>
                      </div>
                      <div className="rounded-xl border border-[#eceae4] bg-[#faf9f6] px-3 py-2">
                        <span className="text-stone-500">Users</span>
                        <p className="font-mono font-semibold text-zinc-900">{plan.maxUsers}</p>
                      </div>
                      <div className="rounded-xl border border-[#eceae4] bg-[#faf9f6] px-3 py-2">
                        <span className="text-stone-500">Devices</span>
                        <p className="font-mono font-semibold text-zinc-900">{plan.maxDevices}</p>
                      </div>
                    </div>

                    {/* Modules */}
                    <div className="mt-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Modules ({plan.modules?.length || 0})
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {(plan.modules || []).map((mod) => (
                          <Badge key={mod} tone="indigo">
                            {mod}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {plan.features && plan.features.length > 0 ? (
                      <div className="mt-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Features
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                          {plan.features.map((feat, idx) => (
                            <li key={`${feat}-${idx}`} className="flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => openEditModal(plan)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Edit Plan
                    </button>
                    {plan.isActive ? (
                      <button
                        type="button"
                        onClick={() => setDeactivatingPlan(plan)}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Deactivate
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPlan ? `Edit Plan: ${editingPlan.name}` : "Create SaaS Plan"}
        description="Define pricing, operational quotas, and enabled hospitality modules."
        size="lg"
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          {formError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Plan Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Growth Hospitality"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Slug (Optional)</label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="growth-hospitality"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Multi-outlet restaurants, boutique hotels & camps"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Monthly Price *</label>
              <input
                type="number"
                min={0}
                required
                value={form.priceMonthly}
                onChange={(e) => setForm((f) => ({ ...f, priceMonthly: e.target.value }))}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Yearly Price *</label>
              <input
                type="number"
                min={0}
                required
                value={form.priceYearly}
                onChange={(e) => setForm((f) => ({ ...f, priceYearly: e.target.value }))}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                Plan is Active
              </label>
            </div>
          </div>

          {/* Quotas */}
          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Max Properties</label>
              <input
                type="number"
                min={0}
                required
                value={form.maxProperties}
                onChange={(e) => setForm((f) => ({ ...f, maxProperties: e.target.value }))}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Max Outlets</label>
              <input
                type="number"
                min={0}
                required
                value={form.maxOutlets}
                onChange={(e) => setForm((f) => ({ ...f, maxOutlets: e.target.value }))}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Max Users</label>
              <input
                type="number"
                min={0}
                required
                value={form.maxUsers}
                onChange={(e) => setForm((f) => ({ ...f, maxUsers: e.target.value }))}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Max Devices</label>
              <input
                type="number"
                min={0}
                required
                value={form.maxDevices}
                onChange={(e) => setForm((f) => ({ ...f, maxDevices: e.target.value }))}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Modules */}
          <div className="border-t border-slate-100 pt-4">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Included Modules
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PLAN_MODULES.map((mod) => {
                const checked = form.modules.includes(mod.value);
                return (
                  <label
                    key={mod.value}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      checked
                        ? "border-teal-300 bg-teal-50 text-teal-900"
                        : "border-[#dcd9d0] bg-white text-zinc-700 hover:bg-[#faf9f6]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleModule(mod.value)}
                      className="h-3.5 w-3.5 rounded border-stone-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span>{mod.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Features */}
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Marketing Features (comma-separated)
            </label>
            <input
              type="text"
              value={form.featuresText}
              onChange={(e) => setForm((f) => ({ ...f, featuresText: e.target.value }))}
              placeholder="24/7 Priority Support, Custom GST Invoices, API Access"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {submitting ? "Saving…" : editingPlan ? "Update Plan" : "Create Plan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Deactivate Confirmation */}
      <Modal
        open={Boolean(deactivatingPlan)}
        onClose={() => setDeactivatingPlan(null)}
        title="Deactivate SaaS Plan"
        description="Prevent new tenants from subscribing to this plan."
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Are you sure you want to deactivate{" "}
            <span className="font-semibold text-slate-900">{deactivatingPlan?.name}</span>? Existing
            subscriptions remain intact, but the plan will no longer appear for new provisioning.
          </p>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setDeactivatingPlan(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deactivating}
              onClick={() => void handleDeactivate()}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {deactivating ? "Deactivating…" : "Confirm Deactivate"}
            </button>
          </div>
        </div>
      </Modal>
    </ConsoleShell>
  );
}
