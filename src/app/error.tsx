"use client";

import { useEffect } from "react";
import { BrandLogo } from "@/components/brand-logo";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5EFE2] p-6 text-center text-[#1B2F2A]">
      <div className="w-full max-w-sm rounded-[28px] bg-white p-8 shadow-sm">
        <BrandLogo className="mx-auto mb-3 size-16" />
        <h1 className="font-heading text-2xl font-bold">Something went wrong</h1>
        <p className="mt-2 text-sm text-[#1B2F2A]/70">Please try again. If it keeps happening, ask a staff member for help.</p>
        <button
          onClick={() => retry()}
          className="mt-6 h-12 w-full rounded-full bg-[#B5502A] text-sm font-semibold text-white transition-all duration-200 hover:bg-[#9d4423] active:scale-[0.98] motion-reduce:transition-none"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
