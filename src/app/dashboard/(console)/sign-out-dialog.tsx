"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Loader2, LogOut } from "lucide-react";

/** Asks before signing out, so a stray click never throws staff out of the dashboard. */
export function SignOutDialog({ open, busy, onOpenChange, onConfirm }: { open: boolean; busy: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[#1B2F2A]/50 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,380px)] -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-(--d-card) p-6 text-center text-(--d-ink) shadow-xl transition-all duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-(--d-soft) text-(--d-accent-text)">
            <LogOut className="size-6" />
          </span>
          <Dialog.Title className="mt-4 font-heading text-2xl font-bold">Sign out?</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-6 text-(--d-ink)/70">
            You will need to sign in again to see live orders and manage tables.
          </Dialog.Description>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Dialog.Close
              disabled={busy}
              className="h-12 rounded-full border border-(--d-ink)/20 text-sm font-semibold transition-all duration-200 hover:bg-(--d-soft) active:scale-[0.98] disabled:opacity-50 motion-reduce:transition-none"
            >
              Cancel
            </Dialog.Close>
            <button
              onClick={onConfirm}
              disabled={busy}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#B5502A] text-sm font-semibold text-white transition-all duration-200 hover:bg-[#9d4423] active:scale-[0.98] disabled:opacity-80 motion-reduce:transition-none"
            >
              {busy && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />}
              {busy ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
