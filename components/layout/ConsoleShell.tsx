"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useSupportChat } from "@/context/SupportChatContext";
import { getBackendApiUrl } from "@/lib/api";
import { formatDateTime, getRoleLabel } from "@/lib/format";
import {
  canManageFeatureFlags,
  canManagePlans,
  canViewAuditLogs,
  canViewBilling,
  canViewSecurityEvents,
} from "@/lib/permissions";
import {
  IconBell,
  IconBuilding2,
  IconFileText,
  IconFlag,
  IconLayers,
  IconLayoutDashboard,
  IconLogOut,
  IconMenu,
  IconMessageSquare,
  IconReceipt,
  IconSettings,
  IconShieldAlert,
  IconShieldCheck,
  IconX,
} from "@/components/ui/icons";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  visible: boolean;
  section: "core" | "governance" | "account";
  badge?: number;
}

export function ConsoleShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, isLoading, logout } = useAuth();
  const { threads, totalUnread, socketState, setSelectedTenantId } = useSupportChat();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notifOpen) return;
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    window.addEventListener("mousedown", handleOutside);
    return () => window.removeEventListener("mousedown", handleOutside);
  }, [notifOpen]);

  const unreadThreads = useMemo(
    () => threads.filter((t) => t.unreadCount > 0),
    [threads]
  );

  const apiBase = useMemo(() => getBackendApiUrl(), []);
  const isLocalApi = apiBase.includes("localhost") || apiBase.includes("127.0.0.1");

  const navItems: NavItem[] = useMemo(() => {
    const role = user?.role;
    return [
      {
        href: "/",
        label: "Overview",
        icon: IconLayoutDashboard,
        visible: true,
        section: "core",
      },
      {
        href: "/tenants",
        label: "Tenants",
        icon: IconBuilding2,
        visible: true,
        section: "core",
      },
      {
        href: "/support-chats",
        label: "Support Chat",
        icon: IconMessageSquare,
        visible: true,
        section: "core",
        badge: totalUnread,
      },
      {
        href: "/plans",
        label: "SaaS Plans",
        icon: IconLayers,
        visible: canManagePlans(role),
        section: "core",
      },
      {
        href: "/billing",
        label: "Billing",
        icon: IconReceipt,
        visible: canViewBilling(role),
        section: "core",
      },
      {
        href: "/feature-flags",
        label: "Feature Flags",
        icon: IconFlag,
        visible: canManageFeatureFlags(role),
        section: "governance",
      },
      {
        href: "/audit",
        label: "Audit Logs",
        icon: IconFileText,
        visible: canViewAuditLogs(role),
        section: "governance",
      },
      {
        href: "/security",
        label: "Security Events",
        icon: IconShieldAlert,
        visible: canViewSecurityEvents(role),
        section: "governance",
      },
      {
        href: "/settings",
        label: "Settings",
        icon: IconSettings,
        visible: true,
        section: "account",
      },
    ];
  }, [user?.role, totalUnread]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f3ef]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" />
          <p className="text-sm font-medium text-stone-600">Verifying platform session…</p>
        </div>
      </div>
    );
  }

  const isActivePath = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNavGroup = (section: NavItem["section"], label: string) => {
    const items = navItems.filter((item) => item.visible && item.section === section);
    if (items.length === 0) return null;

    return (
      <div className="space-y-1">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
          {label}
        </p>
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${
                active
                  ? "bg-teal-600/20 text-teal-300 ring-1 ring-inset ring-teal-500/30"
                  : "text-stone-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              {active ? (
                <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-teal-400" />
              ) : null}
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-teal-300" : "text-stone-400 group-hover:text-stone-200"
                }`}
              />
              <span className="flex-1">{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    );
  };

  const initials = (user.name || "PA")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#141716] text-stone-100">
      <div className="flex h-16 items-center justify-between border-b border-[#252a28] px-5">
        <Link href="/" className="flex items-center gap-3" onClick={() => setMobileNavOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 text-white shadow-sm ring-1 ring-white/15">
            <IconShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight text-white">
              HospitalityOS
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-teal-400">
              Platform Console
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded-lg p-1 text-stone-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <IconX className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
        {renderNavGroup("core", "Operations")}
        {renderNavGroup("governance", "Governance & Security")}
        {renderNavGroup("account", "Account")}
      </nav>

      <div className="border-t border-[#252a28] p-3.5">
        <div className="rounded-xl border border-[#2a302d] bg-[#1b1f1e] p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600/20 font-mono text-xs font-bold text-teal-300 ring-1 ring-teal-500/30">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-xs font-semibold text-white">{user.name}</span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                    isLocalApi
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {isLocalApi ? "LOCAL" : "LIVE"}
                </span>
              </div>
              <p className="truncate font-mono text-[11px] text-stone-400">{user.email}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#282d2b] pt-2">
            <span className="truncate rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-medium text-stone-300">
              {getRoleLabel(user.role)}
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-stone-300 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
            >
              <IconLogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f3ef] text-zinc-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-[#252a28] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] shadow-2xl">{sidebarContent}</div>
        </div>
      ) : null}

      {/* Main Content — Full Width Fluid Container (No Right-Side Gutter Waste) */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-[#e4e2dc] bg-[#faf9f6]/90 backdrop-blur-md">
          <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="rounded-lg border border-[#e4e2dc] bg-white p-2 text-zinc-700 hover:bg-stone-100 lg:hidden"
                aria-label="Open navigation"
              >
                <IconMenu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-lg font-semibold tracking-tight text-zinc-900 sm:text-xl">
                    {title}
                  </h1>
                </div>
                {subtitle ? (
                  <p className="truncate text-xs text-stone-500 sm:text-[13px]">{subtitle}</p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Socket Connection Pill */}
              <Link
                href="/support-chats"
                title="Open Support Chat Inbox"
                className="hidden items-center gap-1.5 rounded-xl border border-[#e4e2dc] bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-stone-100 sm:inline-flex"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    socketState === "connected"
                      ? "bg-emerald-500"
                      : socketState === "connecting"
                      ? "animate-pulse bg-amber-500"
                      : "bg-stone-400"
                  }`}
                />
                <span>
                  {socketState === "connected"
                    ? "Socket Live"
                    : socketState === "connecting"
                    ? "Connecting"
                    : "Offline"}
                </span>
              </Link>

              {/* Notification Bell */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Support chat notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#e4e2dc] bg-white text-zinc-700 transition-colors hover:bg-stone-100"
                >
                  <IconBell className="h-4 w-4" />
                  {totalUnread > 0 ? (
                    <span className="absolute -right-1 -top-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-bold text-white ring-2 ring-[#faf9f6]">
                      {totalUnread > 99 ? "99+" : totalUnread}
                    </span>
                  ) : null}
                </button>

                {notifOpen ? (
                  <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-[#e4e2dc] bg-white shadow-xl sm:w-96">
                    <div className="flex items-center justify-between border-b border-[#eceae4] bg-[#faf9f6] px-4 py-3">
                      <div>
                        <p className="text-xs font-semibold text-zinc-900">
                          Tenant Support Messages
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {totalUnread > 0
                            ? `${totalUnread} unread message${totalUnread === 1 ? "" : "s"}`
                            : "No unread alerts"}
                        </p>
                      </div>
                      <Link
                        href="/support-chats"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] font-semibold text-teal-700 hover:text-teal-800"
                      >
                        Open Inbox
                      </Link>
                    </div>

                    <div className="max-h-72 divide-y divide-[#f1efe9] overflow-y-auto">
                      {unreadThreads.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-stone-500">
                          All tenant conversations are caught up.
                        </div>
                      ) : (
                        unreadThreads.map((th) => (
                          <button
                            key={th.tenantId}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              setSelectedTenantId(th.tenantId);
                              router.push(
                                `/support-chats?tenantId=${encodeURIComponent(th.tenantId)}`
                              );
                            }}
                            className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#faf9f6]"
                          >
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-xs font-semibold text-zinc-900">
                                  {th.tenantName}
                                  {th.lastSenderName ? ` • ${th.lastSenderName}` : ""}
                                </p>
                                <span className="shrink-0 rounded-full bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700">
                                  {th.unreadCount}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-xs text-stone-600">
                                {th.lastMessageText || "New message received"}
                              </p>
                              <p className="mt-0.5 font-mono text-[10px] text-stone-400">
                                {formatDateTime(th.lastMessageAt)}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                ) : null}
              </div>

              {actions}
            </div>
          </div>
        </header>

        <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
