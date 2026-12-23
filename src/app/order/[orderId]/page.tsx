import { Suspense } from "react";
import type { Metadata } from "next";
import { OrderStatusView } from "./order-status";

export const metadata: Metadata = { title: "Saffron Table — Your order" };

async function Status({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <OrderStatusView orderId={decodeURIComponent(orderId)} />;
}

export default function OrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5EFE2]" />}>
      <Status params={params} />
    </Suspense>
  );
}
