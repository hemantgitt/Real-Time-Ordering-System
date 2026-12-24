"use client";

import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button onClick={() => window.print()} className="h-11 rounded-full bg-[#B5502A] px-6 text-sm font-semibold text-white hover:bg-[#9d4423]">
      Print
    </Button>
  );
}
