import React from "react";

export type BadgeTone = "slate" | "emerald" | "amber" | "rose" | "indigo" | "sky" | "purple";

const TONE_CLASSES: Record<BadgeTone, string> = {
  slate: "bg-stone-100 text-stone-700 ring-stone-300/70",
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-300/70",
  amber: "bg-amber-50 text-amber-800 ring-amber-300/70",
  rose: "bg-rose-50 text-rose-800 ring-rose-300/70",
  indigo: "bg-teal-50 text-teal-800 ring-teal-300/70",
  sky: "bg-cyan-50 text-cyan-800 ring-cyan-300/70",
  purple: "bg-orange-50 text-orange-800 ring-orange-300/70",
};

export function Badge({
  children,
  tone = "slate",
  className = "",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function statusTone(status?: string): BadgeTone {
  switch (status?.toLowerCase()) {
    case "active":
    case "paid":
    case "enabled":
      return "emerald";
    case "inactive":
    case "pending":
      return "amber";
    case "suspended":
    case "overdue":
    case "failed":
    case "locked":
      return "rose";
    default:
      return "slate";
  }
}

export function verticalTone(vertical?: string): BadgeTone {
  switch (vertical) {
    case "restaurant":
      return "indigo";
    case "cafe":
      return "amber";
    case "hotel":
      return "sky";
    case "camp":
      return "emerald";
    case "resort":
      return "purple";
    case "multi_concept":
      return "slate";
    default:
      return "slate";
  }
}

export function securityEventTone(eventType?: string, severity?: string): BadgeTone {
  const sev = severity?.toLowerCase();
  if (sev === "critical" || sev === "high") return "rose";
  if (sev === "medium") return "amber";
  if (sev === "low") return "sky";

  const ev = eventType?.toUpperCase() || "";
  if (ev.includes("BREAK_GLASS") || ev.includes("LOCKED") || ev.includes("FAILED")) return "rose";
  if (ev.includes("STATUS_CHANGED") || ev.includes("CONSENT")) return "amber";
  if (ev.includes("LOGIN_SUCCESS")) return "emerald";
  return "indigo";
}
