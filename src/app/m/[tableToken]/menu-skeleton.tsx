import { Skeleton } from "@/components/ui/skeleton";

/** Shown while the table is looked up, shaped like the menu so nothing jumps when it loads. */
export function MenuSkeleton() {
  return (
    <div className="min-h-screen bg-(--d-bg)" aria-busy="true" aria-label="Loading the menu">
      <div className="mx-auto w-full max-w-[430px]">
        <div className="h-[180px] rounded-b-[24px] bg-gradient-to-br from-[#1B2F2A] to-[#33564c]" />
        <div className="flex gap-2 px-4 py-3">
          <Skeleton className="h-11 w-28 rounded-full" />
          <Skeleton className="h-11 w-24 rounded-full" />
          <Skeleton className="h-11 w-20 rounded-full" />
          <Skeleton className="h-11 w-20 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-3 px-4 pt-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-60 rounded-3xl bg-(--d-card)" />
          ))}
        </div>
      </div>
    </div>
  );
}
