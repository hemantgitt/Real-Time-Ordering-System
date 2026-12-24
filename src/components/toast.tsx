"use client";

import { useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";

type Tone = "info" | "error";
type Item = { id: number; message: string; tone: Tone; ms: number; confirm?: { label: string; onConfirm: () => void } };

// A tiny toast store: call toast("...") from anywhere, <Toaster /> shows them top-centre.
let items: Item[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const dismiss = (id: number) => {
  items = items.filter((t) => t.id !== id);
  emit();
};

export function toast(message: string, opts: { tone?: Tone; ms?: number } = {}) {
  const item: Item = { id: nextId++, message, tone: opts.tone ?? "info", ms: opts.ms ?? 5000 };
  items = [...items, item].slice(-4);
  emit();
  setTimeout(() => dismiss(item.id), item.ms);
}

/** A toast that asks a yes/no question. It goes away by itself (as "no") when the bar runs out. */
export function confirmToast(message: string, confirmLabel: string, onConfirm: () => void) {
  const item: Item = { id: nextId++, message, tone: "info", ms: 10_000, confirm: { label: confirmLabel, onConfirm } };
  items = [...items, item].slice(-4);
  emit();
  setTimeout(() => dismiss(item.id), item.ms);
}

export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    () => items,
    () => items,
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2" aria-live="polite">
      {list.map((t) => (
        <div
          key={t.id}
          role="alert"
          className="pointer-events-auto relative w-[min(92vw,420px)] overflow-hidden rounded-2xl border border-[rgba(27,47,42,0.08)] bg-white shadow-lg [animation:toast-in_200ms_ease-out]"
        >
          <div className="flex items-start gap-3 p-4 pr-3">
            {t.tone === "error" ? (
              <CircleAlert className="mt-0.5 size-5 shrink-0 text-red-600" />
            ) : (
              <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            )}
            <p className="flex-1 text-sm font-medium text-[#1B2F2A]">{t.message}</p>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="rounded-full p-1 text-[#1B2F2A]/50 hover:bg-[#F5EFE2]">
              <X className="size-4" />
            </button>
          </div>
          {t.confirm && (
            <div className="flex justify-end gap-2 px-4 pb-3">
              <button onClick={() => dismiss(t.id)} className="h-8 rounded-full px-4 text-sm font-medium text-[#1B2F2A]/70 hover:bg-[#F5EFE2]">
                Cancel
              </button>
              <button
                onClick={() => {
                  dismiss(t.id);
                  t.confirm!.onConfirm();
                }}
                className="h-8 rounded-full bg-[#B5502A] px-4 text-sm font-semibold text-white hover:bg-[#9d4423]"
              >
                {t.confirm.label}
              </button>
            </div>
          )}
          <div
            className={`h-1 origin-left ${t.tone === "error" ? "bg-red-500" : "bg-[#B5502A]"}`}
            style={{ animation: `toast-progress ${t.ms}ms linear forwards` }}
          />
        </div>
      ))}
    </div>
  );
}
