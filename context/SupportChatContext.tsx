"use client";

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import {
  attemptPlatformTokenRefresh,
  fetchSupportChatMessages,
  fetchSupportChatThreads,
  getSocketBaseUrl,
} from "@/lib/api";
import { getAccessToken } from "@/lib/storage";
import type {
  SocketConnectionState,
  SupportChatMessage,
  SupportChatThread,
} from "@/types/platform";

interface SendAck {
  success?: boolean;
  message?: SupportChatMessage;
  error?: string;
}

interface SupportChatContextValue {
  threads: SupportChatThread[];
  threadsLoading: boolean;
  threadsError: string | null;
  messagesByTenant: Record<string, SupportChatMessage[]>;
  hasMoreByTenant: Record<string, boolean>;
  loadingMessagesFor: string | null;
  selectedTenantId: string | null;
  setSelectedTenantId: (tenantId: string | null) => void;
  totalUnread: number;
  socketState: SocketConnectionState;
  socketUrl: string;
  soundEnabled: boolean;
  toggleSound: () => void;
  desktopNotifyStatus: NotificationPermission | "unsupported";
  requestDesktopNotifications: () => Promise<void>;
  refreshThreads: () => Promise<void>;
  loadMessages: (tenantId: string, before?: string) => Promise<void>;
  sendReply: (tenantId: string, text: string) => Promise<boolean>;
  emitTyping: (tenantId: string, isTyping: boolean) => void;
  markAsRead: (tenantId: string) => void;
}

const SupportChatContext = createContext<SupportChatContextValue | undefined>(undefined);

const SOUND_PREF_KEY = "platformSupportChatSound";

function normalizeMessage(raw: SupportChatMessage): SupportChatMessage {
  const id = raw.id || raw._id || `${raw.tenantId}_${raw.createdAt}_${raw.text}`;
  return {
    ...raw,
    id,
    conversationId: raw.conversationId || `tenant_${raw.tenantId}`,
  };
}

function dedupeAndSortMessages(list: SupportChatMessage[]): SupportChatMessage[] {
  const map = new Map<string, SupportChatMessage>();
  list.forEach((item) => {
    const normalized = normalizeMessage(item);
    const existing = map.get(normalized.id);
    map.set(normalized.id, existing ? { ...existing, ...normalized } : normalized);
  });
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

function playNotificationChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  } catch {
    // Ignore browser autoplay restrictions before user interaction
  }
}

function PathTracker({ onPathChange }: { onPathChange: (path: string) => void }) {
  const pathname = usePathname();
  useEffect(() => {
    onPathChange(pathname);
  }, [pathname, onPathChange]);
  return null;
}

export function SupportChatProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  const [threads, setThreads] = useState<SupportChatThread[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(false);
  const [threadsError, setThreadsError] = useState<string | null>(null);
  const [messagesByTenant, setMessagesByTenant] = useState<Record<string, SupportChatMessage[]>>(
    {}
  );
  const [hasMoreByTenant, setHasMoreByTenant] = useState<Record<string, boolean>>({});
  const [loadingMessagesFor, setLoadingMessagesFor] = useState<string | null>(null);
  const [selectedTenantId, setSelectedTenantIdState] = useState<string | null>(null);
  const [socketState, setSocketState] = useState<SocketConnectionState>("disconnected");

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      const saved = window.localStorage.getItem(SOUND_PREF_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const [desktopNotifyStatus, setDesktopNotifyStatus] = useState<
    NotificationPermission | "unsupported"
  >(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  });

  const socketRef = useRef<Socket | null>(null);
  const selectedTenantIdRef = useRef<string | null>(null);
  const currentPathRef = useRef<string>("/");
  const soundEnabledRef = useRef<boolean>(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const socketUrl = useMemo(() => getSocketBaseUrl(), []);

  const markAsRead = useCallback(
    (tenantId: string) => {
      if (!user || !tenantId) return;
      setThreads((prev) =>
        prev.map((th) => (th.tenantId === tenantId ? { ...th, unreadCount: 0 } : th))
      );
      setMessagesByTenant((prev) => {
        const list = prev[tenantId];
        if (!list) return prev;
        return {
          ...prev,
          [tenantId]: list.map((m) =>
            m.senderRole !== "super_admin" ? { ...m, readBySuperAdmin: true } : m
          ),
        };
      });

      if (socketRef.current?.connected) {
        socketRef.current.emit("chat:read", {
          tenantId,
          conversationId: `tenant_${tenantId}`,
          readerRole: "super_admin",
          readerId: user._id,
        });
      }
    },
    [user]
  );

  const setSelectedTenantId = useCallback(
    (tenantId: string | null) => {
      selectedTenantIdRef.current = tenantId;
      setSelectedTenantIdState(tenantId);
      if (tenantId) {
        markAsRead(tenantId);
      }
    },
    [markAsRead]
  );

  const refreshThreads = useCallback(async () => {
    if (!user) return;
    setThreadsLoading(true);
    setThreadsError(null);
    try {
      const res = await fetchSupportChatThreads();
      const incoming = res.threads || [];
      setThreads((prev) => {
        const prevMap = new Map(prev.map((t) => [t.tenantId, t]));
        return incoming.map((th) => {
          const old = prevMap.get(th.tenantId);
          return {
            ...th,
            isOnline: th.isOnline ?? old?.isOnline ?? false,
            isTyping: old?.isTyping ?? false,
          };
        });
      });

      // Hydrate recentMessages if provided and not yet loaded
      setMessagesByTenant((prev) => {
        const next = { ...prev };
        incoming.forEach((th) => {
          if (th.recentMessages && th.recentMessages.length > 0) {
            const existing = next[th.tenantId] || [];
            next[th.tenantId] = dedupeAndSortMessages([...existing, ...th.recentMessages]);
          }
        });
        return next;
      });
    } catch (err) {
      setThreadsError(
        err instanceof Error ? err.message : "Unable to load support chat threads."
      );
    } finally {
      setThreadsLoading(false);
    }
  }, [user]);

  const loadMessages = useCallback(
    async (tenantId: string, before?: string) => {
      if (!user || !tenantId) return;
      setLoadingMessagesFor(tenantId);
      try {
        const res = await fetchSupportChatMessages(tenantId, {
          limit: 50,
          before,
        });
        setMessagesByTenant((prev) => {
          const existing = prev[tenantId] || [];
          const merged = dedupeAndSortMessages([...(res.messages || []), ...existing]);
          return { ...prev, [tenantId]: merged };
        });
        setHasMoreByTenant((prev) => ({
          ...prev,
          [tenantId]: Boolean(res.hasMore),
        }));
      } catch {
        // Keep existing cached messages cleanly if endpoint temporarily fails
      } finally {
        setLoadingMessagesFor((curr) => (curr === tenantId ? null : curr));
      }
    },
    [user]
  );

  const handleIncomingMessage = useCallback(
    (rawMsg: SupportChatMessage) => {
      const msg = normalizeMessage(rawMsg);
      if (!msg.tenantId || !msg.text) return;

      const isThreadOpenOnScreen =
        currentPathRef.current === "/support-chats" &&
        selectedTenantIdRef.current === msg.tenantId;

      // Append & dedupe by msg.id
      let isDuplicate = false;
      setMessagesByTenant((prev) => {
        const existing = prev[msg.tenantId] || [];
        if (existing.some((m) => m.id === msg.id)) {
          isDuplicate = true;
          return prev;
        }
        return {
          ...prev,
          [msg.tenantId]: dedupeAndSortMessages([...existing, msg]),
        };
      });

      // Update & reorder thread list (move active thread to top)
      setThreads((prev) => {
        const idx = prev.findIndex((t) => t.tenantId === msg.tenantId);
        const isIncomingFromTenant = msg.senderRole !== "super_admin";

        if (idx >= 0) {
          const target = prev[idx];
          const nextUnread =
            isIncomingFromTenant && !isThreadOpenOnScreen
              ? target.unreadCount + 1
              : isThreadOpenOnScreen
              ? 0
              : target.unreadCount;

          const updated: SupportChatThread = {
            ...target,
            isTyping: isIncomingFromTenant ? false : target.isTyping,
            isOnline: isIncomingFromTenant ? true : target.isOnline,
            lastMessageText: msg.text,
            lastSenderRole: msg.senderRole,
            lastSenderName: msg.senderName,
            lastMessageAt: msg.createdAt,
            unreadCount: nextUnread,
          };
          return [updated, ...prev.filter((_, i) => i !== idx)];
        }

        // Thread not yet in list (new tenant chat) — create entry at top
        const createdThread: SupportChatThread = {
          conversationId: msg.conversationId || `tenant_${msg.tenantId}`,
          tenantId: msg.tenantId,
          tenantName: msg.tenantName || "Tenant",
          owner: {
            _id: msg.senderId || "",
            name: msg.senderName,
            email: msg.senderEmail || "",
          },
          lastMessageText: msg.text,
          lastSenderRole: msg.senderRole,
          lastSenderName: msg.senderName,
          lastMessageAt: msg.createdAt,
          unreadCount: isIncomingFromTenant && !isThreadOpenOnScreen ? 1 : 0,
          isOnline: isIncomingFromTenant,
          isTyping: false,
        };
        return [createdThread, ...prev];
      });

      if (isDuplicate) return;

      // If currently open on /support-chats, mark read via socket immediately
      if (msg.senderRole !== "super_admin" && isThreadOpenOnScreen) {
        markAsRead(msg.tenantId);
      }

      // ONLY trigger notifications when msg.senderRole !== "super_admin"
      if (msg.senderRole !== "super_admin") {
        const tenantLabel = msg.tenantName || "Tenant";

        if (!isThreadOpenOnScreen) {
          toast({
            title: `${tenantLabel} • ${msg.senderName}`,
            description: msg.text.length > 90 ? `${msg.text.slice(0, 90)}…` : msg.text,
            variant: "info",
            durationMs: 6500,
            actionLabel: "Open chat →",
            onClick: () => {
              setSelectedTenantId(msg.tenantId);
              router.push(`/support-chats?tenantId=${encodeURIComponent(msg.tenantId)}`);
            },
          });
        }

        if (soundEnabledRef.current) {
          playNotificationChime();
        }

        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted" &&
          (document.hidden || !isThreadOpenOnScreen)
        ) {
          try {
            const notif = new Notification(`${tenantLabel} • ${msg.senderName}`, {
              body: msg.text,
              tag: `support_chat_${msg.tenantId}`,
            });
            notif.onclick = () => {
              window.focus();
              setSelectedTenantId(msg.tenantId);
              router.push(`/support-chats?tenantId=${encodeURIComponent(msg.tenantId)}`);
            };
          } catch {
            // Ignore browser Notification API errors
          }
        }
      }
    },
    [markAsRead, router, setSelectedTenantId, toast]
  );

  // Global Socket.IO Connection inside authenticated Platform Console
  useEffect(() => {
    if (!user || authLoading) {
      if (!user) {
        socketRef.current?.disconnect();
        socketRef.current = null;
      }
      return;
    }

    let active = true;
    let refreshingSocketAuth = false;

    const handleTokenRefreshed = () => {
      if (!active || !socketRef.current) return;
      if (!socketRef.current.connected) {
        setSocketState("connecting");
        socketRef.current.connect();
      }
    };

    window.addEventListener("platform-token-refreshed", handleTokenRefreshed);

    Promise.resolve().then(() => {
      if (!active) return;

      void refreshThreads();

      const platformAccessToken = getAccessToken();
      if (!platformAccessToken) return;

      setSocketState("connecting");
      const socket = io(socketUrl, {
        auth: (cb) => {
          cb({ token: getAccessToken(), realm: "platform" });
        },
        transports: ["websocket", "polling"],
      });

      socketRef.current = socket;

      const joinPlatformRoom = () => {
        socket.emit("platform:join", {
          userId: user._id,
          role: user.role,
          email: user.email,
        });
      };

      socket.on("connect", () => {
        refreshingSocketAuth = false;
        if (active) setSocketState("connected");
      });

      socket.on("socket:ready", () => {
        if (!active) return;
        refreshingSocketAuth = false;
        setSocketState("connected");
        joinPlatformRoom();
      });

      socket.on("disconnect", () => {
        if (active) setSocketState("disconnected");
      });

      socket.on("connect_error", async (err: Error) => {
        if (!active) return;
        setSocketState("error");

        const msg = (err?.message || "").toLowerCase();
        const isAuthFailure =
          msg.includes("expired") ||
          msg.includes("token") ||
          msg.includes("jwt") ||
          msg.includes("unauthorized") ||
          msg.includes("auth") ||
          msg.includes("401");

        if (isAuthFailure && !refreshingSocketAuth) {
          refreshingSocketAuth = true;
          const nextToken = await attemptPlatformTokenRefresh();
          if (active && nextToken && socketRef.current === socket) {
            setSocketState("connecting");
            socket.connect();
          } else {
            refreshingSocketAuth = false;
          }
        }
      });

      socket.on("chat:message", (msg: SupportChatMessage) => {
        if (active && msg) handleIncomingMessage(msg);
      });

      socket.on("chat:presence", (payload: { tenantId?: string; isOnline?: boolean }) => {
        if (!active || !payload?.tenantId) return;
        setThreads((prev) =>
          prev.map((th) =>
            th.tenantId === payload.tenantId
              ? { ...th, isOnline: Boolean(payload.isOnline) }
              : th
          )
        );
      });

      socket.on("chat:typing", (payload: { tenantId?: string; isTyping?: boolean }) => {
        if (!active || !payload?.tenantId) return;
        setThreads((prev) =>
          prev.map((th) =>
            th.tenantId === payload.tenantId
              ? { ...th, isTyping: payload.isTyping ?? true }
              : th
          )
        );
      });

      socket.on("chat:stop_typing", (payload: { tenantId?: string }) => {
        if (!active || !payload?.tenantId) return;
        setThreads((prev) =>
          prev.map((th) =>
            th.tenantId === payload.tenantId ? { ...th, isTyping: false } : th
          )
        );
      });

      socket.on(
        "chat:read",
        (payload: { tenantId?: string; readerRole?: string }) => {
          if (!active || !payload?.tenantId || payload.readerRole === "super_admin") return;
          const targetTenantId = payload.tenantId;
          setMessagesByTenant((prev) => {
            const list = prev[targetTenantId];
            if (!list) return prev;
            return {
              ...prev,
              [targetTenantId]: list.map((m) =>
                m.senderRole === "super_admin" ? { ...m, readByTenant: true } : m
              ),
            };
          });
        }
      );
    });

    return () => {
      active = false;
      window.removeEventListener("platform-token-refreshed", handleTokenRefreshed);
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [user, authLoading, socketUrl, refreshThreads, handleIncomingMessage]);

  const sendReply = useCallback(
    (tenantId: string, rawText: string): Promise<boolean> => {
      return new Promise((resolve) => {
        const text = rawText.trim();
        if (!user || !tenantId || !text || !socketRef.current?.connected) {
          if (!socketRef.current?.connected) {
            toast({
              title: "Socket Disconnected",
              description: "Waiting for real-time connection to send reply.",
              variant: "warning",
            });
          }
          resolve(false);
          return;
        }

        socketRef.current.emit(
          "chat:send",
          {
            tenantId,
            senderRole: "super_admin",
            senderName: user.name,
            senderEmail: user.email,
            text,
          },
          (ack?: SendAck) => {
            if (ack?.success) {
              if (ack.message) {
                handleIncomingMessage(ack.message);
              }
              resolve(true);
            } else {
              const errMsg = (ack?.error || "").toLowerCase();
              if (
                errMsg.includes("expired") ||
                errMsg.includes("token") ||
                errMsg.includes("auth")
              ) {
                void attemptPlatformTokenRefresh().then((nextToken) => {
                  if (nextToken && socketRef.current) {
                    socketRef.current.disconnect().connect();
                  }
                });
              }
              toast({
                title: "Message Failed",
                description: ack?.error || "Could not deliver reply.",
                variant: "error",
              });
              resolve(false);
            }
          }
        );
      });
    },
    [user, handleIncomingMessage, toast]
  );

  const emitTyping = useCallback((tenantId: string, isTyping: boolean) => {
    if (!socketRef.current?.connected || !tenantId) return;
    socketRef.current.emit(isTyping ? "chat:typing" : "chat:stop_typing", {
      tenantId,
      isTyping,
    });
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(SOUND_PREF_KEY, String(next));
        } catch {
          // Ignore
        }
      }
      return next;
    });
  }, []);

  const requestDesktopNotifications = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setDesktopNotifyStatus("unsupported");
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setDesktopNotifyStatus(perm);
      if (perm === "granted") {
        toast({
          title: "Desktop Alerts Enabled",
          description: "Browser notifications are active for incoming tenant messages.",
          variant: "success",
        });
      }
    } catch {
      // Ignore
    }
  }, [toast]);

  const totalUnread = useMemo(
    () => threads.reduce((sum, t) => sum + (t.unreadCount || 0), 0),
    [threads]
  );

  const handlePathChange = useCallback((path: string) => {
    currentPathRef.current = path;
  }, []);

  return (
    <SupportChatContext.Provider
      value={{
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
      }}
    >
      <Suspense fallback={null}>
        <PathTracker onPathChange={handlePathChange} />
      </Suspense>
      {children}
    </SupportChatContext.Provider>
  );
}

export function useSupportChat(): SupportChatContextValue {
  const ctx = useContext(SupportChatContext);
  if (!ctx) {
    throw new Error("useSupportChat must be used within a SupportChatProvider");
  }
  return ctx;
}
