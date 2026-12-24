import { Skeleton } from "@/components/ui/skeleton";

export function OrderSkeleton() {
  return (
    <div className="min-h-screen bg-[#F5EFE2]" aria-busy="true" aria-label="Loading your order">
      <div className="mx-auto w-full max-w-[430px]">
        <div className="h-16 rounded-b-[24px] bg-[#1B2F2A]" />
        <div className="space-y-4 px-4 pt-5">
          <Skeleton className="h-64 rounded-3xl bg-white" />
          <Skeleton className="h-56 rounded-3xl bg-white" />
        </div>
      </div>
    </div>
  );
}
