"use client";

import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

/** Shown as soon as the app opens: this is the staff panel, guests order through the table QR. */
export function StaffNotice() {
  const [open, setOpen] = useState(true);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[#1B2F2A]/50 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,400px)] -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-white p-6 text-center text-[#1B2F2A] shadow-xl transition-all duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
          <Dialog.Close aria-label="Close" className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full text-[#1B2F2A]/60 transition-colors hover:bg-[#F5EFE2] hover:text-[#1B2F2A]">
            <X className="size-5" />
          </Dialog.Close>
          <BrandLogo className="mx-auto size-14" />
          <Dialog.Title className="mt-4 font-heading text-2xl font-bold">Try the demo</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-[#1B2F2A]/65">Restaurant admin panel. Try it in 4 steps.</Dialog.Description>
          <ol className="mt-5 space-y-2 text-left text-sm">
            {[
              ["Log in", "or create an account."],
              ["Open QR codes", "and pick a table."],
              ["Scan it", "with another phone and order."],
              ["Watch live", "in Live orders."],
            ].map(([title, text], n) => (
              <li key={title} className="flex items-center gap-3 rounded-2xl bg-[#F5EFE2] px-3 py-2.5">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#B5502A] text-xs font-bold text-white">{n + 1}</span>
                <span><b className="font-semibold">{title}</b> <span className="text-[#1B2F2A]/70">{text}</span></span>
              </li>
            ))}
          </ol>
          <Link
            href="/signup"
            className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-[#1B2F2A] text-sm font-semibold text-[#F5EFE2] transition-all duration-200 hover:bg-[#243d36] active:scale-[0.98] motion-reduce:transition-none"
          >
            Create account
          </Link>
          <Dialog.Close className="mt-3 h-12 w-full rounded-full bg-[#B5502A] text-sm font-semibold text-white transition-all duration-200 hover:bg-[#9d4423] active:scale-[0.98] motion-reduce:transition-none">
            Continue to login
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
