"use client";

import React, { createContext, useCallback, useContext, useState } from "react";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  onClick?: () => void;
  actionLabel?: string;
}

interface ToastContextValue {
  toast: (opts: {
    title: string;
    description?: string;
    variant?: ToastVariant;
    durationMs?: number;
    onClick?: () => void;
    actionLabel?: string;
  }) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const VARIANT_STYLES: Record<ToastVariant, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  error: "border-rose-200 bg-rose-50 text-rose-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-teal-200 bg-teal-50 text-teal-900",
};

const VARIANT_DOT: Record<ToastVariant, string> = {
  success: "bg-emerald-500",
  error: "bg-rose-500",
  warning: "bg-amber-500",
  info: "bg-teal-600",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      variant = "info",
      durationMs = 4500,
      onClick,
      actionLabel,
    }: {
      title: string;
      description?: string;
      variant?: ToastVariant;
      durationMs?: number;
      onClick?: () => void;
      actionLabel?: string;
    }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [
        ...prev.slice(-4),
        { id, title, description, variant, onClick, actionLabel },
      ]);
      if (durationMs > 0) {
        setTimeout(() => {
          dismiss(id);
        }, durationMs);
      }
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role="status"
            onClick={() => {
              if (item.onClick) {
                item.onClick();
                dismiss(item.id);
              }
            }}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur-sm transition-all ${VARIANT_STYLES[item.variant]} ${
              item.onClick ? "cursor-pointer hover:brightness-95" : ""
            }`}
          >
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${VARIANT_DOT[item.variant]}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-5">{item.title}</p>
              {item.description ? (
                <p className="mt-0.5 text-xs leading-4 opacity-90">{item.description}</p>
              ) : null}
              {item.actionLabel ? (
                <p className="mt-1 text-[11px] font-semibold underline underline-offset-2">
                  {item.actionLabel}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismiss(item.id);
              }}
              className="rounded-md p-1 text-current/60 hover:bg-black/5 hover:text-current"
              aria-label="Dismiss notification"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
