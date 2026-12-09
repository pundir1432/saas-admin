"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { ApiError, createTenantWithOwner, fetchPlans } from "@/lib/api";
import { BUSINESS_TYPES } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import { useToast } from "@/context/ToastContext";
import type { BillingCycle, BusinessType, Plan, Tenant } from "@/types/platform";

interface CreateTenantModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (tenant: Tenant) => void;
}

function CreateTenantForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (tenant: Tenant) => void;
}) {
  const { toast } = useToast();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);

  const [tenantName, setTenantName] = useState("");
  const [businessType, setBusinessType] = useState<BusinessType>("restaurant");
  const [gstin, setGstin] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [planId, setPlanId] = useState("");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPlans(false)
      .then((res) => {
        if (active) {
          setPlans((res.plans || []).filter((p) => p.isActive));
        }
      })
      .catch(() => {
        if (active) setPlans([]);
      })
      .finally(() => {
        if (active) setLoadingPlans(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!tenantName.trim() || !ownerName.trim() || !ownerEmail.trim() || !ownerPassword) {
      setErrorMsg("Please fill in all required tenant and owner fields.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await createTenantWithOwner({
        tenantName: tenantName.trim(),
        businessType,
        gstin: gstin.trim() || undefined,
        stateCode: stateCode.trim() || undefined,
        ownerName: ownerName.trim(),
        ownerEmail: ownerEmail.trim(),
        ownerPhone: ownerPhone.trim() || undefined,
        ownerPassword,
        planId: planId || undefined,
        billingCycle,
      });

      toast({
        title: "Tenant & Owner Provisioned",
        description: `${tenantName.trim()} (${businessType}) is ready with default property & outlet.`,
        variant: "success",
      });

      onCreated(res.tenant);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to create tenant.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {errorMsg ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      ) : null}

      {/* Tenant Details */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Tenant &amp; Tax Details
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Tenant / Business Name *
            </label>
            <input
              type="text"
              required
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
              placeholder="Spice Garden"
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Business Vertical *
            </label>
            <select
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value as BusinessType)}
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              {BUSINESS_TYPES.map((vt) => (
                <option key={vt.value} value={vt.value}>
                  {vt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">GSTIN</label>
            <input
              type="text"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              placeholder="29ABCDE1234F1Z5"
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">State Code</label>
            <input
              type="text"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              placeholder="29"
              maxLength={4}
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>
      </div>

      {/* Owner Account */}
      <div className="border-t border-slate-100 pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Primary Owner Account (Admin Provisioned)
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Owner Name *</label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Pankaj"
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Owner Email *</label>
            <input
              type="email"
              required
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="owner@spicegarden.com"
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Owner Phone</label>
            <input
              type="tel"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="9876543210"
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Initial Owner Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={ownerPassword}
              onChange={(e) => setOwnerPassword(e.target.value)}
              placeholder="Min 6 characters"
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>
      </div>

      {/* Subscription */}
      <div className="border-t border-slate-100 pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          SaaS Plan &amp; Billing Cycle
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              SaaS Plan (Optional)
            </label>
            <select
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              disabled={loadingPlans}
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="">
                {loadingPlans ? "Loading plans…" : "Default / No Plan Assigned"}
              </option>
              {plans.map((plan) => (
                <option key={plan._id} value={plan._id}>
                  {plan.name} ({formatCurrency(plan.priceMonthly, plan.currency)}/mo)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Billing Cycle</label>
            <select
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
              className="mt-1 block w-full rounded-lg border border-[#dcd9d0] bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Provisioning…" : "Create Tenant & Owner"}
        </button>
      </div>
    </form>
  );
}

export function CreateTenantModal({ open, onClose, onCreated }: CreateTenantModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Provision New Tenant & Owner"
      description="Creates Tenant, Owner user account, default Property/Outlet, and optional SaaS Plan subscription."
      size="lg"
    >
      {open ? <CreateTenantForm onClose={onClose} onCreated={onCreated} /> : null}
    </Modal>
  );
}
