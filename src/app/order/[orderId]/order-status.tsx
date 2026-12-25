"use client";

import Link from "next/link";
import { ArrowLeft, BellRing, Clock, Check, ClipboardCheck, CookingPot, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { FoodPhoto } from "@/components/food-photo";
import { Skeleton } from "@/components/ui/skeleton";
import { menuById, optionLabels } from "@/lib/menu";
import { ThemeButton } from "@/components/theme-button";
import { useTheme } from "@/lib/use-theme";
import { useOrder, usePrepMinutes, type OrderStatus } from "@/lib/order-store";
import { useSyncExternalStore } from "react";
import { billOf, inr, unitPriceOf } from "@/lib/pricing";

const steps: { status: OrderStatus; label: string; title: string; hint: string; icon: LucideIcon }[] = [
  { status: "new", label: "Confirmed", title: "Order confirmed", hint: "The kitchen has your order", icon: ClipboardCheck },
  { status: "preparing", label: "Cooking", title: "Cooking your food", hint: "Your food is being prepared", icon: CookingPot },
  { status: "ready", label: "Ready", title: "Ready for you", hint: "Coming to your table", icon: BellRing },
  { status: "served", label: "Served", title: "Enjoy your meal", hint: "Enjoy your meal", icon: UtensilsCrossed },
];

export function OrderStatusView({ orderId }: { orderId: string }) {
  const order = useOrder(orderId);
  const minutesOf = usePrepMinutes();
  const { dark, toggle: toggleTheme } = useTheme();
  // Minute-by-minute clock for the "ready in" line. The server snapshot is 0, so nothing is drawn on the server.
  const now = useSyncExternalStore(
    (cb) => {
      const t = setInterval(cb, 20_000);
      return () => clearInterval(t);
    },
    () => Math.floor(Date.now() / 20_000) * 20_000,
    () => 0,
  );
  // The slowest dish decides when the order is ready.
  const prepMinutes = order ? Math.max(0, ...order.items.map((i) => { const m = menuById.get(i.menuId); return m ? minutesOf(m) : 0; })) : 0;
  const minutesLeft = order && now ? Math.ceil(prepMinutes - (now - order.createdAt) / 60_000) : null;
  const qtyTotal = order ? order.items.reduce((n, i) => n + i.qty, 0) : 0;
  const progress = order && now ? Math.min(1, Math.max(0.04, (now - order.createdAt) / 60_000 / Math.max(1, prepMinutes))) : 0.04;
  const showEta = !!order && (order.status === "new" || order.status === "preparing") && minutesLeft !== null;
  const current = order ? steps.findIndex((s) => s.status === order.status) : -1;
  const served = order?.status === "served";
  const menuHref = order?.tableToken ? `/m/${order.tableToken}` : "/";

  const { subtotal, gst, total } = billOf(order?.items ?? []);

  return (
    <div className="min-h-screen bg-(--d-bg) text-(--d-ink)">
      <div className="mx-auto min-h-screen w-full max-w-[430px] pb-10">
        <header className="flex h-16 items-center justify-between rounded-b-[24px] bg-[#1B2F2A] pl-2 pr-5 text-[#F5EFE2]">
          <div className="flex items-center gap-1">
            {order && (
              <Link
                href={menuHref}
                aria-label="Back to menu"
                className="flex size-11 items-center justify-center rounded-full hover:bg-white/10"
              >
                <ArrowLeft className="size-5" />
              </Link>
            )}
            <h1 className={`font-heading text-xl font-bold [font-variant-numeric:lining-nums] ${order ? "" : "pl-3"}`}>
              {order ? `Order #${order.id.slice(-4)}` : "Your order"}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {order && (
              <span className="rounded-full bg-[#B5502A] px-3 py-1 text-xs font-semibold text-white">
                {steps[current]?.label}
              </span>
            )}
            <ThemeButton dark={dark} onToggle={toggleTheme} className="-mr-2 flex size-11 items-center justify-center rounded-full hover:bg-white/10" />
          </div>
        </header>

        {order === undefined ? (
          <div className="space-y-4 px-4 pt-5" aria-busy="true" aria-label="Loading your order">
            <Skeleton className="h-64 rounded-3xl" />
            <Skeleton className="h-56 rounded-3xl" />
          </div>
        ) : order === null ? (
          <p className="px-6 pt-10 text-center text-sm">We couldn&apos;t find this order on this device.</p>
        ) : (
          <div className="space-y-4 px-4 pt-5">
            {/* Status hero */}
            <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1B2F2A] to-[#2B4B42] p-5 text-[#F5EFE2] shadow-[0_8px_24px_rgba(27,47,42,0.22)]">
              <div aria-hidden className="absolute -right-12 -top-12 size-44 rounded-full bg-[#B5502A]/25 blur-3xl" />
              <div className="relative flex items-center justify-between text-xs">
                <span className="rounded-full bg-white/10 px-3 py-1 font-semibold">Table {order.table}</span>
                <span className="text-[#F5EFE2]/70">Placed at {order.time}</span>
              </div>

              <div className="relative mt-5 flex items-center gap-4">
                <span className="relative flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[#B5502A] text-white shadow-lg">
                  {!served && <span aria-hidden className="absolute inset-0 animate-ping rounded-2xl bg-[#B5502A]/40 [animation-duration:2.2s] motion-reduce:animate-none" />}
                  {(() => {
                    const Hero = steps[current]?.icon ?? ClipboardCheck;
                    return <Hero className="relative size-8" />;
                  })()}
                </span>
                <div className="min-w-0">
                  <h2 className="font-heading text-2xl font-bold leading-tight">{steps[current]?.title}</h2>
                  <p className="mt-0.5 text-sm text-[#F5EFE2]/75">{steps[current]?.hint}</p>
                </div>
              </div>

              {showEta && (
                <div className="relative mt-5 rounded-2xl bg-black/20 p-4">
                  <div className="flex items-end justify-between">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[#F5EFE2]/75">
                      <Clock className="size-3.5" />
                      {minutesLeft! > 0 ? "Ready in about" : "Almost ready"}
                    </p>
                    {minutesLeft! > 0 && (
                      <p className="text-3xl font-bold leading-none tabular-nums">
                        {minutesLeft}
                        <span className="ml-1 text-sm font-semibold text-[#F5EFE2]/75">min</span>
                      </p>
                    )}
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#E8845A] to-[#B5502A] transition-[width] duration-700 motion-reduce:transition-none"
                      style={{ width: `${Math.round(progress * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              <ol className="relative mt-6 grid grid-cols-4">
                <span aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[18px] h-0.5 rounded-full bg-white/15" />
                <span
                  aria-hidden
                  className="absolute left-[12.5%] top-[18px] h-0.5 rounded-full bg-[#F5EFE2] transition-[width] duration-500 motion-reduce:transition-none"
                  style={{ width: `${(served ? 3 : current) * (75 / 3)}%` }}
                />
                {steps.map((step, i) => {
                  const done = i < current || served;
                  const active = i === current && !served;
                  const Icon = step.icon;
                  return (
                    <li key={step.status} className="relative flex flex-col items-center text-center">
                      <span
                        className={`flex size-9 items-center justify-center rounded-full transition-colors duration-300 motion-reduce:transition-none ${
                          done ? "bg-[#F5EFE2] text-[#1B2F2A]" : active ? "bg-[#B5502A] text-white ring-4 ring-[#B5502A]/30" : "bg-[#2B4B42] text-[#F5EFE2]/50 ring-1 ring-white/10"
                        }`}
                      >
                        {done ? <Check className="size-4" strokeWidth={3} /> : <Icon className="size-4" />}
                      </span>
                      <span className={`mt-2 text-[11px] font-semibold ${done || active ? "" : "text-[#F5EFE2]/50"}`}>{step.label}</span>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Receipt */}
            <section className="relative rounded-[28px] bg-(--d-card) p-5 shadow-[0_1px_2px_rgba(27,47,42,0.05)]">
              <div className="flex items-baseline justify-between">
                <h2 className="font-heading text-lg font-bold">Your items</h2>
                <span className="text-xs font-medium text-(--d-ink)/60">{qtyTotal} {qtyTotal === 1 ? "item" : "items"}</span>
              </div>
              <ul className="mt-4 space-y-3.5">
                {order.items.map((i, n) => {
                  const item = menuById.get(i.menuId);
                  if (!item) return null;
                  const extras = optionLabels(i.menuId, i.options);
                  return (
                    <li key={`${i.menuId}-${n}`} className="flex items-center gap-3">
                      <FoodPhoto item={item} className="size-14 rounded-2xl" letterClass="text-lg" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{item.name}</p>
                        {extras.length > 0 && <p className="mt-0.5 truncate text-xs text-(--d-ink)/60">{extras.join(" · ")}</p>}
                        <p className="mt-1 inline-block rounded-md bg-(--d-soft) px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-(--d-accent-text)">{i.qty}×</p>
                      </div>
                      <p className="text-sm font-semibold tabular-nums">{inr(unitPriceOf(i) * i.qty)}</p>
                    </li>
                  );
                })}
              </ul>
              {order.note && (
                <p className="mt-4 rounded-2xl bg-(--d-soft) px-3 py-2 text-xs">
                  <span className="font-semibold">Note: </span>
                  {order.note}
                </p>
              )}

              {/* tear-off line with notches */}
              <div aria-hidden className="relative my-5 border-t-2 border-dashed border-(--d-ink)/15">
                <span className="absolute -left-[30px] -top-[11px] size-5 rounded-full bg-(--d-bg)" />
                <span className="absolute -right-[30px] -top-[11px] size-5 rounded-full bg-(--d-bg)" />
              </div>

              <dl className="space-y-1.5 text-sm text-(--d-ink)/75">
                <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{inr(subtotal)}</dd></div>
                <div className="flex justify-between"><dt>GST (5%)</dt><dd className="tabular-nums">{inr(gst)}</dd></div>
              </dl>
              <div className="mt-3 flex items-center justify-between rounded-2xl bg-(--d-soft) px-4 py-3">
                <span className="text-sm font-semibold">Total</span>
                <span className="text-2xl font-bold tabular-nums">{inr(total)}</span>
              </div>
            </section>

            <Link
              href={menuHref}
              className="flex h-14 w-full items-center justify-center rounded-full bg-[#B5502A] text-base font-semibold text-white shadow-md transition-all duration-200 hover:bg-[#9d4423] active:scale-[0.98] motion-reduce:transition-none"
            >
              Order more
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
