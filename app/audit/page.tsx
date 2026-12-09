"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useAuth } from "@/context/AuthContext";
import { ApiError, fetchAuditLogs } from "@/lib/api";
import { formatDateTime, getTenantDisplayName } from "@/lib/format";
import { canViewAuditLogs } from "@/lib/permissions";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import {
  AccessRestrictedState,
  EmptyState,
  ErrorState,
  LoadingTable,
} from "@/components/ui/States";
import { IconFileText, IconRefreshCw } from "@/components/ui/icons";
import type { AuditLog } from "@/types/platform";

export default function AuditLogsPage() {
  const { user } = useAuth();
  const allowed = canViewAuditLogs(user?.role);

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [discoveredResources, setDiscoveredResources] = useState<string[]>([]);
  const [discoveredActions, setDiscoveredActions] = useState<string[]>([]);
  const [resourceType, setResourceType] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [appliedResource, setAppliedResource] = useState("");
  const [appliedAction, setAppliedAction] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const limit = 20;

  const loadLogs = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchAuditLogs({
        page,
        limit,
        resourceType: appliedResource || undefined,
        action: appliedAction || undefined,
      });
      const list = res.logs || res.auditLogs || [];
      setLogs(list);
      setDiscoveredResources((prev) => {
        const next = new Set(prev);
        list.forEach((l) => {
          if (l.resourceType) next.add(l.resourceType);
        });
        return Array.from(next);
      });
      setDiscoveredActions((prev) => {
        const next = new Set(prev);
        list.forEach((l) => {
          if (l.action) next.add(l.action);
        });
        return Array.from(next);
      });
      setTotal(res.total || list.length);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, [allowed, page, appliedResource, appliedAction]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadLogs();
    });
    return () => {
      active = false;
    };
  }, [user, loadLogs]);

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedResource(resourceType.trim());
    setAppliedAction(actionFilter.trim());
  }

  return (
    <ConsoleShell
      title="Platform Audit Logs"
      subtitle="Immutable administrative trail across tenant provisioning, status changes, plans, and break-glass actions"
      actions={
        allowed ? (
          <button
            type="button"
            onClick={() => void loadLogs()}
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
          resourceName="Platform Audit Logs"
          requiredRoles="platform_owner, platform_admin, security_compliance"
        />
      ) : (
        <div className="space-y-5">
          <form
            onSubmit={handleFilterSubmit}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#e4e2dc] bg-white p-4"
          >
            <input
              type="text"
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value)}
              placeholder="Resource Type (e.g., Tenant, Plan, FeatureFlag)"
              className="w-full rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-xs focus:border-teal-600 focus:bg-white focus:outline-none sm:w-64"
            />
            <input
              type="text"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              placeholder="Action (e.g., BREAK_GLASS_ACCESS, CREATE)"
              className="w-full rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-xs focus:border-teal-600 focus:bg-white focus:outline-none sm:w-64"
            />
            <button
              type="submit"
              className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Apply Filters
            </button>
            {appliedResource || appliedAction ? (
              <button
                type="button"
                onClick={() => {
                  setResourceType("");
                  setActionFilter("");
                  setAppliedResource("");
                  setAppliedAction("");
                  setPage(1);
                }}
                className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
              >
                Clear
              </button>
            ) : null}
            {discoveredResources.length > 0 || discoveredActions.length > 0 ? (
              <div className="flex w-full flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                {discoveredResources.map((rt) => (
                  <button
                    key={`rt-${rt}`}
                    type="button"
                    onClick={() => {
                      setResourceType(rt);
                      setAppliedResource(rt);
                      setPage(1);
                    }}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      appliedResource === rt
                        ? "bg-teal-700 text-white"
                        : "bg-[#f4f3ef] text-zinc-700 hover:bg-stone-200"
                    }`}
                  >
                    {rt}
                  </button>
                ))}
                {discoveredActions.map((act) => (
                  <button
                    key={`act-${act}`}
                    type="button"
                    onClick={() => {
                      setActionFilter(act);
                      setAppliedAction(act);
                      setPage(1);
                    }}
                    className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                      appliedAction === act
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {act}
                  </button>
                ))}
              </div>
            ) : null}
          </form>

          {loading ? (
            <LoadingTable rows={8} cols={5} />
          ) : errorMsg ? (
            <ErrorState message={errorMsg} onRetry={() => void loadLogs()} />
          ) : logs.length === 0 ? (
            <EmptyState
              icon={<IconFileText className="h-5 w-5" />}
              title="No audit records found"
              description="No audit entries match the current resource type or action filters."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#e4e2dc] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#eceae4] bg-[#faf9f6] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    <tr>
                      <th className="px-5 py-3.5">Timestamp</th>
                      <th className="px-4 py-3.5">Action</th>
                      <th className="px-4 py-3.5">Resource</th>
                      <th className="px-4 py-3.5">Actor</th>
                      <th className="px-4 py-3.5">IP Address</th>
                      <th className="px-5 py-3.5 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1efe9]">
                    {logs.map((log) => {
                      const actor =
                        log.actorId && typeof log.actorId === "object" ? log.actorId : null;
                      const tenantObj =
                        log.tenantId && typeof log.tenantId === "object" ? log.tenantId : null;
                      return (
                        <tr key={log._id} className="hover:bg-slate-50/80">
                          <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-600">
                            {formatDateTime(log.createdAt)}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge
                              tone={
                                log.action.includes("BREAK_GLASS") || log.action.includes("SUSPEND")
                                  ? "rose"
                                  : "indigo"
                              }
                            >
                              {log.action}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <p className="font-medium text-slate-800">
                              {log.resourceType || "Platform"}
                            </p>
                            {tenantObj ? (
                              <p className="text-[11px] text-slate-500">
                                {getTenantDisplayName(tenantObj)}
                              </p>
                            ) : log.resourceId ? (
                              <p className="font-mono text-[11px] text-slate-400">
                                {log.resourceId}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <p className="font-medium text-slate-800">
                              {actor?.email || log.actorEmail || "System"}
                            </p>
                            {(actor?.role || log.actorRole) ? (
                              <p className="font-mono text-[11px] text-slate-400">
                                {actor?.role || log.actorRole}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-slate-500">
                            {log.ipAddress || "—"}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedLog(log)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Inspect
                            </button>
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

      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Audit Log Payload"
        description={selectedLog ? `${selectedLog.action} • ${formatDateTime(selectedLog.createdAt)}` : undefined}
        size="lg"
      >
        {selectedLog ? (
          <pre className="max-h-[60vh] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
            {JSON.stringify(selectedLog, null, 2)}
          </pre>
        ) : null}
      </Modal>
    </ConsoleShell>
  );
}
