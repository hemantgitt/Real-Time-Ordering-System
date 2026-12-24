import { cn } from "@/lib/utils";

/** A grey pulsing block shown while data is loading. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-2xl bg-[#E9DFC9] motion-reduce:animate-none", className)} />;
}
