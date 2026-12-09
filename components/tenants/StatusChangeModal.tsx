"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Badge, statusTone } from "@/components/ui/Badge";
import { IconAlertTriangle } from "@/components/ui/icons";
import { ApiError, updateTenantStatus } from "@/lib/api";
import { TENANT_STATUSES } from "@/lib/constants";
import { getTenantDisplayName } from "@/lib/format";
import { useToast } from "@/context/ToastContext";
import type { Tenant, TenantStatus } from "@/types/platform";

interface StatusChangeModalProps {
  tenant: Tenant | null;
  onClose: () => void;
  onUpdated: (updated: Tenant) => void;
}

function StatusChangeForm({
  tenant,
  onClose,
  onUpdated,
}: {
  tenant: Tenant;
  onClose: () => void;
  onUpdated: (updated: Tenant) => void;
}) {
  const { toast } = useToast();
  const [targetStatus, setTargetStatus] = useState<TenantStatus>(
    tenant.status === "active" ? "inactive" : "active"
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isRevokingAccess = targetStatus === "inactive" || targetStatus === "suspended";

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await updateTenantStatus(tenant._id, targetStatus);
      toast({
        title: `Tenant status updated to ${targetStatus}`,
        description: isRevokingAccess
          ? "All active tenant sessions have been immediately revoked."
          : "Owner and staff logins are now enabled.",
        variant: isRevokingAccess ? "warning" : "success",
      });
      onUpdated(res.tenant);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to update tenant status.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleConfirm} className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-xs font-medium text-slate-500">Current Status</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900">
            {getTenantDisplayName(tenant)}
          </p>
        </div>
        <Badge tone={statusTone(tenant.status)}>{tenant.status}</Badge>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
          New Status
        </label>
        <div className="mt-2 grid grid-cols-3 gap-2.5">
          {TENANT_STATUSES.map((opt) => {
            const selected = targetStatus === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTargetStatus(opt.value)}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                  selected
                    ? opt.value === "active"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20"
                      : opt.value === "inactive"
                      ? "border-amber-600 bg-amber-50 text-amber-800 ring-2 ring-amber-500/20"
                      : "border-rose-600 bg-rose-50 text-rose-800 ring-2 ring-rose-500/20"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {isRevokingAccess ? (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
          <IconAlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div className="space-y-1">
            <p className="font-semibold">Instant Auto-Logout &amp; Login Block</p>
            <p className="leading-relaxed text-rose-800">
              Setting status to <span className="font-mono font-semibold">{targetStatus}</span>{" "}
              immediately revokes all active sessions for this tenant and blocks all Owner and
              Staff logins until Super Admin restores status to{" "}
              <span className="font-mono font-semibold">active</span>.
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
          Restoring status to <span className="font-mono font-semibold">active</span> allows the
          tenant Owner and Staff to sign in again.
        </div>
      )}

      {errorMsg ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {errorMsg}
        </div>
      ) : null}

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
          disabled={submitting || targetStatus === tenant.status}
          className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            isRevokingAccess
              ? "bg-rose-600 hover:bg-rose-700"
              : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          {submitting ? "Updating…" : `Set Status to ${targetStatus}`}
        </button>
      </div>
    </form>
  );
}

export function StatusChangeModal({ tenant, onClose, onUpdated }: StatusChangeModalProps) {
  return (
    <Modal
      open={Boolean(tenant)}
      onClose={onClose}
      title="Change Tenant Lifecycle Status"
      description={tenant ? `Manage access for ${getTenantDisplayName(tenant)}` : undefined}
      size="md"
    >
      {tenant ? (
        <StatusChangeForm
          key={`${tenant._id}-${tenant.status}`}
          tenant={tenant}
          onClose={onClose}
          onUpdated={onUpdated}
        />
      ) : null}
    </Modal>
  );
}
