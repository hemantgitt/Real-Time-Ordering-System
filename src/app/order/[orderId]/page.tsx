import { Suspense } from "react";
import type { Metadata } from "next";
import { OrderSkeleton } from "./order-skeleton";
import { OrderStatusView } from "./order-status";

export const metadata: Metadata = { title: "Parosa — Your order" };

async function Status({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <OrderStatusView orderId={decodeURIComponent(orderId)} />;
}

export default function OrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  return (
    <>
      <Suspense fallback={<OrderSkeleton />}>
        <Status params={params} />
      </Suspense>
    </>
  );
}
