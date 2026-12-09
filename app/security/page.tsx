"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useAuth } from "@/context/AuthContext";
import { ApiError, fetchSecurityEvents } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { canViewSecurityEvents } from "@/lib/permissions";
import { Badge, securityEventTone } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import {
  AccessRestrictedState,
  EmptyState,
  ErrorState,
  LoadingTable,
} from "@/components/ui/States";
import { IconRefreshCw, IconShieldAlert } from "@/components/ui/icons";
import type { SecurityEvent } from "@/types/platform";

const KEY_EVENT_FILTERS = [
  "",
  "LOGIN_FAILED",
  "ACCOUNT_LOCKED",
  "BREAK_GLASS_ACCESS",
  "ACCOUNT_STATUS_CHANGED",
];

export default function SecurityEventsPage() {
  const { user } = useAuth();
  const allowed = canViewSecurityEvents(user?.role);

  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [discoveredEventTypes, setDiscoveredEventTypes] = useState<string[]>([]);
  const [eventTypeFilter, setEventTypeFilter] = useState("");
  const [customEventInput, setCustomEventInput] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<SecurityEvent | null>(null);

  const limit = 20;

  const loadEvents = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchSecurityEvents({
        page,
        limit,
        eventType: eventTypeFilter || undefined,
      });
      const list = res.events || res.securityEvents || [];
      setEvents(list);
      setDiscoveredEventTypes((prev) => {
        const next = new Set(prev);
        list.forEach((evt) => {
          if (evt.eventType) next.add(evt.eventType);
        });
        return Array.from(next);
      });
      setTotal(res.total || list.length);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to load security events.");
    } finally {
      setLoading(false);
    }
  }, [allowed, page, eventTypeFilter]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadEvents();
    });
    return () => {
      active = false;
    };
  }, [user, loadEvents]);

  const eventFilterChips = useMemo(() => {
    const merged = new Set<string>(KEY_EVENT_FILTERS);
    discoveredEventTypes.forEach((t) => merged.add(t));
    if (eventTypeFilter) merged.add(eventTypeFilter);
    return Array.from(merged);
  }, [discoveredEventTypes, eventTypeFilter]);

  return (
    <ConsoleShell
      title="Security Events"
      subtitle="Monitor failed logins, account lockouts, Break-Glass emergency access, and status revocations"
      actions={
        allowed ? (
          <button
            type="button"
            onClick={() => void loadEvents()}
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
          resourceName="Security Events"
          requiredRoles="platform_owner, platform_admin, security_compliance"
        />
      ) : (
        <div className="space-y-5">
          {/* Quick Pills & Custom Filter */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#e4e2dc] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {eventFilterChips.map((evt) => (
                <button
                  key={evt || "ALL"}
                  type="button"
                  onClick={() => {
                    setEventTypeFilter(evt);
                    setCustomEventInput(evt);
                    setPage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    eventTypeFilter === evt
                      ? "bg-zinc-900 text-white"
                      : "bg-[#f4f3ef] text-zinc-700 hover:bg-stone-200"
                  }`}
                >
                  {evt || "ALL EVENTS"}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setEventTypeFilter(customEventInput.trim());
                setPage(1);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={customEventInput}
                onChange={(e) => setCustomEventInput(e.target.value)}
                placeholder="Custom eventType…"
                className="rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-1.5 font-mono text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Filter
              </button>
            </form>
          </div>

          {loading ? (
            <LoadingTable rows={8} cols={5} />
          ) : errorMsg ? (
            <ErrorState message={errorMsg} onRetry={() => void loadEvents()} />
          ) : events.length === 0 ? (
            <EmptyState
              icon={<IconShieldAlert className="h-5 w-5" />}
              title="No security events recorded"
              description="No security events matched the selected event type filter."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#e4e2dc] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#eceae4] bg-[#faf9f6] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    <tr>
                      <th className="px-5 py-3.5">Timestamp</th>
                      <th className="px-4 py-3.5">Event Type</th>
                      <th className="px-4 py-3.5">Actor / Email</th>
                      <th className="px-4 py-3.5">Reason / Summary</th>
                      <th className="px-4 py-3.5">IP Address</th>
                      <th className="px-5 py-3.5 text-right">Payload</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1efe9]">
                    {events.map((evt) => {
                      const actor =
                        evt.actorId && typeof evt.actorId === "object" ? evt.actorId : null;
                      return (
                        <tr key={evt._id} className="hover:bg-slate-50/80">
                          <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-600">
                            {formatDateTime(evt.createdAt)}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge tone={securityEventTone(evt.eventType, evt.severity)}>
                              {evt.eventType}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <p className="font-medium text-slate-800">
                              {actor?.email || evt.email || "—"}
                            </p>
                            {actor?.role ? (
                              <p className="font-mono text-[11px] text-slate-400">{actor.role}</p>
                            ) : null}
                          </td>
                          <td className="max-w-xs truncate px-4 py-3.5 text-xs text-slate-600">
                            {evt.reason ||
                              (evt.metadata?.reason as string | undefined) ||
                              (evt.details?.reason as string | undefined) ||
                              "—"}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-slate-500">
                            {evt.ipAddress || "—"}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedEvent(evt)}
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
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title="Security Event Details"
        description={
          selectedEvent
            ? `${selectedEvent.eventType} • ${formatDateTime(selectedEvent.createdAt)}`
            : undefined
        }
        size="lg"
      >
        {selectedEvent ? (
          <pre className="max-h-[60vh] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-amber-200">
            {JSON.stringify(selectedEvent, null, 2)}
          </pre>
        ) : null}
      </Modal>
    </ConsoleShell>
  );
}
