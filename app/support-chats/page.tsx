"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useSupportChat } from "@/context/SupportChatContext";
import { formatDateTime, getBusinessTypeLabel } from "@/lib/format";
import { Badge, statusTone, verticalTone } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/States";
import {
  IconBell,
  IconCheckCheck,
  IconMessageSquare,
  IconRefreshCw,
  IconSearch,
  IconSend,
  IconVolume2,
  IconVolumeX,
} from "@/components/ui/icons";

function SupportChatsInbox() {
  const searchParams = useSearchParams();
  const queryTenantId = searchParams.get("tenantId");

  const {
    threads,
    threadsLoading,
    threadsError,
    messagesByTenant,
    hasMoreByTenant,
    loadingMessagesFor,
    selectedTenantId,
    setSelectedTenantId,
    totalUnread,
    socketState,
    socketUrl,
    soundEnabled,
    toggleSound,
    desktopNotifyStatus,
    requestDesktopNotifications,
    refreshThreads,
    loadMessages,
    sendReply,
    emitTyping,
    markAsRead,
  } = useSupportChat();

  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "unread">("all");
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPaginatingOlderRef = useRef(false);

  // Sync ?tenantId= query param into selected thread
  useEffect(() => {
    if (!queryTenantId) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setSelectedTenantId(queryTenantId);
    });
    return () => {
      active = false;
    };
  }, [queryTenantId, setSelectedTenantId]);

  const effectiveTenantId = selectedTenantId || threads[0]?.tenantId || null;

  const activeThread = useMemo(
    () => threads.find((t) => t.tenantId === effectiveTenantId) || null,
    [threads, effectiveTenantId]
  );

  const activeMessages = useMemo(
    () => (effectiveTenantId ? messagesByTenant[effectiveTenantId] || [] : []),
    [messagesByTenant, effectiveTenantId]
  );

  const hasMore = effectiveTenantId ? Boolean(hasMoreByTenant[effectiveTenantId]) : false;
  const isLoadingMsgs = effectiveTenantId ? loadingMessagesFor === effectiveTenantId : false;

  // Hydrate full message history & emit chat:read when opening a thread
  useEffect(() => {
    if (!effectiveTenantId) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (!messagesByTenant[effectiveTenantId]) {
        void loadMessages(effectiveTenantId);
      }
      markAsRead(effectiveTenantId);
    });
    return () => {
      active = false;
    };
  }, [effectiveTenantId, loadMessages, markAsRead, messagesByTenant]);

  // Auto-scroll to latest message (skip if loading older page)
  useEffect(() => {
    if (isPaginatingOlderRef.current) {
      isPaginatingOlderRef.current = false;
      return;
    }
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, effectiveTenantId]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (filterTab === "unread" && t.unreadCount === 0) return false;
      if (!q) return true;
      return (
        t.tenantName.toLowerCase().includes(q) ||
        (t.owner?.name || "").toLowerCase().includes(q) ||
        (t.owner?.email || "").toLowerCase().includes(q) ||
        (t.lastMessageText || "").toLowerCase().includes(q)
      );
    });
  }, [threads, filterTab, search]);

  function handleTypingChange(value: string) {
    setReplyText(value);
    if (!effectiveTenantId) return;
    const isTyping = value.trim().length > 0;
    emitTyping(effectiveTenantId, isTyping);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (isTyping) {
      typingTimeoutRef.current = setTimeout(() => {
        emitTyping(effectiveTenantId, false);
      }, 1800);
    }
  }

  async function handleSend(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!effectiveTenantId || !replyText.trim() || sending) return;

    setSending(true);
    try {
      const ok = await sendReply(effectiveTenantId, replyText);
      if (ok) {
        setReplyText("");
        emitTyping(effectiveTenantId, false);
      }
    } finally {
      setSending(false);
    }
  }

  async function handleLoadOlder() {
    if (!effectiveTenantId || activeMessages.length === 0 || isLoadingMsgs) return;
    const oldest = activeMessages[0];
    isPaginatingOlderRef.current = true;
    await loadMessages(effectiveTenantId, oldest.createdAt);
  }

  return (
    <ConsoleShell
      title="Support Chat Inbox"
      subtitle="Real-time Tenant Owner & Admin support conversations"
      actions={
        <>
          <button
            type="button"
            onClick={toggleSound}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4e2dc] bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-stone-100"
          >
            {soundEnabled ? (
              <IconVolume2 className="h-3.5 w-3.5 text-teal-700" />
            ) : (
              <IconVolumeX className="h-3.5 w-3.5 text-stone-400" />
            )}
            <span>{soundEnabled ? "Sound On" : "Muted"}</span>
          </button>

          {desktopNotifyStatus === "default" ? (
            <button
              type="button"
              onClick={() => void requestDesktopNotifications()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <IconBell className="h-3.5 w-3.5" />
              Enable Browser Alerts
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void refreshThreads()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4e2dc] bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-stone-100"
          >
            <IconRefreshCw className={`h-3.5 w-3.5 ${threadsLoading ? "animate-spin" : ""}`} />
            Refresh Inbox
          </button>
        </>
      }
    >
      {threadsError && threads.length === 0 ? (
        <ErrorState message={threadsError} onRetry={() => void refreshThreads()} />
      ) : (
        <div className="flex h-[calc(100vh-10.5rem)] min-h-[540px] flex-col overflow-hidden rounded-2xl border border-[#e4e2dc] bg-white lg:flex-row">
          {/* Left Column: Searchable Tenant Thread List */}
          <aside className="flex w-full shrink-0 flex-col border-b border-[#eceae4] bg-[#faf9f6] lg:w-88 lg:border-b-0 lg:border-r xl:w-96">
            <div className="space-y-3 border-b border-[#eceae4] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      socketState === "connected"
                        ? "bg-emerald-500"
                        : socketState === "connecting"
                        ? "animate-pulse bg-amber-500"
                        : "bg-stone-400"
                    }`}
                  />
                  <span className="text-xs font-semibold text-zinc-800">
                    {socketState === "connected"
                      ? "Socket Connected"
                      : socketState === "connecting"
                      ? "Connecting Socket…"
                      : "Socket Reconnecting"}
                  </span>
                </div>
                <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] text-stone-500 ring-1 ring-[#e4e2dc]">
                  {threads.length} threads
                </span>
              </div>

              <div className="relative">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tenant, owner, or message…"
                  className="w-full rounded-xl border border-[#dcd9d0] bg-white py-2 pl-9 pr-3 text-xs text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#eeece6] p-1">
                <button
                  type="button"
                  onClick={() => setFilterTab("all")}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                    filterTab === "all" ? "bg-white text-zinc-900 shadow-2xs" : "text-stone-600"
                  }`}
                >
                  All ({threads.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab("unread")}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                    filterTab === "unread" ? "bg-white text-zinc-900 shadow-2xs" : "text-stone-600"
                  }`}
                >
                  Unread ({totalUnread})
                </button>
              </div>
            </div>

            <div className="flex-1 divide-y divide-[#efede7] overflow-y-auto">
              {threadsLoading && threads.length === 0 ? (
                <div className="space-y-3 p-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-16 animate-pulse rounded-xl bg-stone-200/70" />
                  ))}
                </div>
              ) : filteredThreads.length === 0 ? (
                <div className="px-5 py-12 text-center text-xs text-stone-500">
                  {filterTab === "unread"
                    ? "No unread conversations."
                    : "No tenant support threads found."}
                </div>
              ) : (
                filteredThreads.map((th) => {
                  const isSelected = th.tenantId === effectiveTenantId;
                  return (
                    <button
                      key={th.tenantId}
                      type="button"
                      onClick={() => setSelectedTenantId(th.tenantId)}
                      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                        isSelected
                          ? "bg-white ring-1 ring-inset ring-teal-600/30"
                          : "hover:bg-white/75"
                      }`}
                    >
                      <div className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#141716] font-mono text-xs font-semibold text-teal-300">
                        {th.tenantName.slice(0, 2).toUpperCase()}
                        {th.isOnline ? (
                          <span
                            title="Online"
                            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#faf9f6]"
                          />
                        ) : null}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <p className="truncate text-xs font-semibold text-zinc-900">
                              {th.tenantName}
                            </p>
                          </div>
                          {th.unreadCount > 0 ? (
                            <span className="inline-flex min-w-[18px] shrink-0 items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                              {th.unreadCount}
                            </span>
                          ) : th.lastMessageAt ? (
                            <span className="shrink-0 font-mono text-[10px] text-stone-400">
                              {new Date(th.lastMessageAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {th.businessType ? (
                            <Badge tone={verticalTone(th.businessType)}>
                              {getBusinessTypeLabel(th.businessType)}
                            </Badge>
                          ) : null}
                          {th.owner?.name ? (
                            <span className="truncate text-[11px] font-medium text-teal-800">
                              {th.owner.name}
                            </span>
                          ) : null}
                        </div>

                        <p className="mt-1 truncate text-xs text-stone-500">
                          {th.isTyping ? (
                            <span className="font-semibold text-teal-700">Typing...</span>
                          ) : (
                            th.lastMessageText || "No messages yet"
                          )}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Column: Active Chat Panel */}
          <section className="flex min-w-0 flex-1 flex-col bg-white">
            {!activeThread ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4f3ef] text-teal-700">
                  <IconMessageSquare className="h-6 w-6" />
                </div>
                <h2 className="text-base font-semibold text-zinc-900">
                  Select a Tenant Conversation
                </h2>
                <p className="mt-1 max-w-md text-xs text-stone-500">
                  Pick any tenant thread from the left list to view message history and reply in
                  real time.
                </p>
              </div>
            ) : (
              <>
                {/* Active Thread Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceae4] bg-[#faf9f6] px-6 py-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-semibold text-zinc-900">
                        {activeThread.tenantName}
                      </h2>
                      {activeThread.businessType ? (
                        <Badge tone={verticalTone(activeThread.businessType)}>
                          {getBusinessTypeLabel(activeThread.businessType)}
                        </Badge>
                      ) : null}
                      {activeThread.tenantStatus ? (
                        <Badge tone={statusTone(activeThread.tenantStatus)}>
                          {activeThread.tenantStatus}
                        </Badge>
                      ) : null}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          activeThread.isOnline
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-stone-100 text-stone-500"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            activeThread.isOnline ? "bg-emerald-500" : "bg-stone-400"
                          }`}
                        />
                        {activeThread.isOnline ? "Online" : "Offline"}
                      </span>
                    </div>

                    <p className="mt-0.5 truncate text-xs text-stone-500">
                      Owner:{" "}
                      <span className="font-medium text-zinc-800">
                        {activeThread.owner?.name || "Tenant Owner"}
                      </span>
                      {activeThread.owner?.email ? (
                        <span className="font-mono"> ({activeThread.owner.email})</span>
                      ) : null}
                      {activeThread.isTyping ? (
                        <span className="ml-2 font-semibold text-teal-700">• Typing...</span>
                      ) : null}
                    </p>
                  </div>

                  <Link
                    href={`/tenants/${activeThread.tenantId}`}
                    className="rounded-xl border border-[#e4e2dc] bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-stone-100"
                  >
                    View Tenant Details
                  </Link>
                </div>

                {/* Messages Feed */}
                <div className="flex-1 space-y-4 overflow-y-auto bg-[#f9f8f5] px-6 py-5">
                  {hasMore ? (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        disabled={isLoadingMsgs}
                        onClick={() => void handleLoadOlder()}
                        className="rounded-full border border-[#e4e2dc] bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-stone-100 disabled:opacity-50"
                      >
                        {isLoadingMsgs ? "Loading older messages…" : "Load older messages"}
                      </button>
                    </div>
                  ) : null}

                  {isLoadingMsgs && activeMessages.length === 0 ? (
                    <div className="flex items-center justify-center py-12 text-xs text-stone-500">
                      Loading conversation history…
                    </div>
                  ) : activeMessages.length === 0 ? (
                    <div className="mx-auto my-12 max-w-md rounded-2xl border border-dashed border-[#dcd9d0] bg-white p-6 text-center">
                      <p className="text-sm font-semibold text-zinc-900">
                        No messages yet with {activeThread.tenantName}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-stone-500">
                        Send a reply below to start the conversation, or wait for the Tenant Owner /
                        Admin to message support.
                      </p>
                    </div>
                  ) : (
                    activeMessages.map((msg) => {
                      const isSuperAdmin = msg.senderRole === "super_admin";
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isSuperAdmin ? "items-end" : "items-start"
                          }`}
                        >
                          <div className="mb-1 flex items-center gap-2 px-1">
                            <span className="text-[11px] font-semibold text-zinc-700">
                              {isSuperAdmin ? msg.senderName || "Super Admin" : msg.senderName}
                            </span>
                            <span className="rounded bg-stone-200/70 px-1.5 py-0.5 font-mono text-[9px] uppercase text-stone-600">
                              {msg.senderRole}
                            </span>
                            <span className="font-mono text-[10px] text-stone-400">
                              {formatDateTime(msg.createdAt)}
                            </span>
                          </div>

                          <div
                            className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-2xs ${
                              isSuperAdmin
                                ? "rounded-br-sm bg-teal-700 text-white"
                                : "rounded-bl-sm border border-[#e4e2dc] bg-white text-zinc-900"
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                          </div>

                          {isSuperAdmin ? (
                            <div className="mt-1 flex items-center gap-1 px-1 font-mono text-[10px] text-stone-400">
                              <IconCheckCheck
                                className={`h-3.5 w-3.5 ${
                                  msg.readByTenant ? "text-teal-600" : "text-stone-400"
                                }`}
                              />
                              <span>{msg.readByTenant ? "Read by tenant" : "Delivered"}</span>
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Reply Composer */}
                <div className="border-t border-[#eceae4] bg-white px-5 py-3.5">
                  <form onSubmit={(e) => void handleSend(e)} className="flex items-end gap-3">
                    <textarea
                      rows={1}
                      value={replyText}
                      onChange={(e) => handleTypingChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleSend();
                        }
                      }}
                      placeholder={`Reply to ${activeThread.owner?.name || activeThread.tenantName}…`}
                      className="max-h-32 min-h-[42px] flex-1 resize-none rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-zinc-900 placeholder-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim() || sending || socketState !== "connected"}
                      className="inline-flex h-[42px] shrink-0 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <IconSend className="h-4 w-4" />
                      {sending ? "Sending…" : "Send"}
                    </button>
                  </form>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400">
                    <span>
                      Press{" "}
                      <kbd className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-stone-600">
                        Enter
                      </kbd>{" "}
                      to send •{" "}
                      <kbd className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-stone-600">
                        Shift + Enter
                      </kbd>{" "}
                      for newline
                    </span>
                    <span className="font-mono">Socket: {socketUrl}</span>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </ConsoleShell>
  );
}

export default function SupportChatsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f4f3ef] text-sm text-stone-500">
          Loading Support Chat Inbox…
        </div>
      }
    >
      <SupportChatsInbox />
    </Suspense>
  );
}
