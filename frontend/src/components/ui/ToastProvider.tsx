'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

type ToastItem = {
  id: string;
  message: string;
  tone: ToastTone;
};

const TOAST_EVENT = 'techstore:toast';

export function showToast(message: string, tone: ToastTone = 'info') {
  if (typeof window === 'undefined' || !message.trim()) return;
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message, tone } }));
}

const toneStyles: Record<ToastTone, { box: string; icon: typeof Info }> = {
  success: {
    box: 'border-emerald-200 bg-white text-store-ink',
    icon: CheckCircle2,
  },
  error: {
    box: 'border-red-200 bg-white text-store-ink',
    icon: AlertCircle,
  },
  info: {
    box: 'border-store-border-strong bg-white text-store-ink',
    icon: Info,
  },
};

const iconColor: Record<ToastTone, string> = {
  success: 'text-store-success',
  error: 'text-store-error',
  info: 'text-store-primary',
};

export default function ToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    function onToast(event: Event) {
      const detail = (event as CustomEvent<{ message?: string; tone?: ToastTone }>).detail;
      if (!detail?.message) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const item: ToastItem = { id, message: detail.message, tone: detail.tone ?? 'info' };
      setToasts((prev) => [...prev.slice(-2), item]);
      const timer = setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        timers.delete(id);
      }, 3600);
      timers.set(id, timer);
    }

    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 sm:bottom-6 sm:right-6"
    >
      {toasts.map((toast) => {
        const Icon = toneStyles[toast.tone].icon;
        return (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg transition-all duration-150 ${toneStyles[toast.tone].box}`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor[toast.tone]}`} aria-hidden="true" />
            <p className="flex-1 text-sm font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-store-muted hover:bg-store-subtle hover:text-store-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
