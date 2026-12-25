"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ScanLine, X } from "lucide-react";

const SEEN = "parosa-qr-guide-seen";

const steps = [
  ["Pick a table", "Choose one below."],
  ["Scan it", "Use another phone's camera."],
  ["Order", "Pick dishes and place it."],
  ["Watch live", "It shows up in Live orders."],
];

/** How to try the QR flow. Opens when the QR codes section is first visited in a browser session. */
export function QrGuide() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (sessionStorage.getItem(SEEN)) return;
      } catch {
        // storage blocked: just show the guide
      }
      setOpen(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const change = (o: boolean) => {
    setOpen(o);
    if (!o) {
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {
        // storage blocked: the guide will simply show again next time
      }
    }
  };
  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[#1B2F2A]/50 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] bg-(--d-card) p-6 text-center text-(--d-ink) shadow-xl transition-all duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
          <Dialog.Close aria-label="Close" className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full text-(--d-ink)/60 transition-colors hover:bg-(--d-soft) hover:text-(--d-ink)">
            <X className="size-5" />
          </Dialog.Close>
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#B5502A]/10 text-(--d-accent-text)">
            <ScanLine className="size-7" />
          </span>
          <Dialog.Title className="mt-4 font-heading text-2xl font-bold">Try QR ordering</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-(--d-ink)/65">See how guests order, in 4 steps.</Dialog.Description>
          <ol className="mt-5 space-y-2 text-left text-sm">
            {steps.map(([title, text], n) => (
              <li key={title} className="flex items-center gap-3 rounded-2xl bg-(--d-soft) px-3 py-2.5">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#B5502A] text-xs font-bold text-white">{n + 1}</span>
                <span><b className="font-semibold">{title}</b> <span className="text-(--d-ink)/70">· {text}</span></span>
              </li>
            ))}
          </ol>
          <Dialog.Close className="mt-5 h-12 w-full rounded-full bg-[#B5502A] text-sm font-semibold text-white transition-all duration-200 hover:bg-[#9d4423] active:scale-[0.98] motion-reduce:transition-none">
            Got it
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
