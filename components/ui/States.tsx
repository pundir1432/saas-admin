import React from "react";
import { IconAlertTriangle, IconLock, IconRefreshCw } from "@/components/ui/icons";

export function LoadingCards({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-[#e4e2dc] bg-white p-5"
        >
          <div className="h-3.5 w-28 rounded bg-stone-200" />
          <div className="mt-3 h-8 w-24 rounded bg-stone-200" />
          <div className="mt-3 h-3 w-36 rounded bg-stone-100" />
        </div>
      ))}
    </div>
  );
}

export function LoadingTable({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#e4e2dc] bg-white">
      <div className="border-b border-[#eceae4] bg-[#faf9f6] px-5 py-3.5">
        <div className="h-4 w-48 animate-pulse rounded bg-stone-200" />
      </div>
      <div className="divide-y divide-[#f1efe9]">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="grid gap-4 px-5 py-4"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((__, cIdx) => (
              <div key={cIdx} className="h-4 animate-pulse rounded bg-stone-100" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#d6d3cb] bg-white px-6 py-12 text-center">
      {icon ? (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
          {icon}
        </div>
      ) : null}
      <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-stone-500">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/80 px-6 py-10 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
        <IconAlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-rose-950">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-rose-700">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
        >
          <IconRefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function AccessRestrictedState({
  requiredRoles,
  resourceName,
}: {
  requiredRoles: string;
  resourceName: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#e4e2dc] bg-white px-6 py-14 text-center shadow-2xs">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
        <IconLock className="h-5 w-5" />
      </div>
      <h2 className="text-base font-semibold text-zinc-900">
        Access Restricted: {resourceName}
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-stone-600">
        Your current platform role does not have permission to view or manage {resourceName.toLowerCase()}.
      </p>
      <p className="mt-3 rounded-lg bg-[#faf9f6] px-3 py-1.5 font-mono text-xs text-stone-600 ring-1 ring-[#e4e2dc]">
        Required role: {requiredRoles}
      </p>
    </div>
  );
}
