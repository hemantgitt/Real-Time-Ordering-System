"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BellRing, Check, ClipboardCheck, CookingPot, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { menu, type MenuItem } from "@/lib/menu";
import { useOrder, type OrderStatus } from "@/lib/order-store";

const byId = new Map(menu.map((m) => [m.id, m]));
const GST_RATE = 0.05;
const inr = (n: number) =>
  `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })}`;

const steps: { status: OrderStatus; label: string; hint: string; icon: LucideIcon }[] = [
  { status: "new", label: "Confirmed", hint: "The kitchen has your order", icon: ClipboardCheck },
  { status: "preparing", label: "Cooking", hint: "Your food is being prepared", icon: CookingPot },
  { status: "ready", label: "Ready", hint: "Coming to your table", icon: BellRing },
  { status: "served", label: "Served", hint: "Enjoy your meal", icon: UtensilsCrossed },
];

function Thumb({ item }: { item: MenuItem }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-[#E9DFC9]">
      {failed || !item.image ? (
        <div className="flex size-full items-center justify-center bg-[#F5EFE2] text-lg font-bold text-[#1B2F2A]/45">
          {item.name.charAt(0)}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image} alt="" onError={() => setFailed(true)} className="size-full object-cover" />
      )}
    </div>
  );
}

export function OrderStatusView({ orderId }: { orderId: string }) {
  const order = useOrder(orderId);
  const current = order ? steps.findIndex((s) => s.status === order.status) : -1;
  const served = order?.status === "served";
  const menuHref = order?.tableToken ? `/m/${order.tableToken}` : "/";

  const subtotal = order
    ? order.items.reduce((s, i) => s + (byId.get(i.menuId)?.price ?? 0) * i.qty, 0)
    : 0;
  const gst = Math.round(subtotal * GST_RATE * 100) / 100;

  return (
    <div className="min-h-screen bg-[#F5EFE2] text-[#1B2F2A]">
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
            <h1 className={`font-heading text-xl font-bold ${order ? "" : "pl-3"}`}>
              {order ? `Order #${order.id.slice(-4)}` : "Your order"}
            </h1>
          </div>
          {order && (
            <span className="rounded-full bg-[#B5502A] px-3 py-1 text-xs font-semibold text-white">
              {steps[current]?.label}
            </span>
          )}
        </header>

        {order === undefined ? null : order === null ? (
          <p className="px-6 pt-10 text-center text-sm">We couldn&apos;t find this order on this device.</p>
        ) : (
          <div className="space-y-4 px-4 pt-5">
            <section className="rounded-3xl bg-white p-5 shadow-sm">
              <div className="flex items-baseline justify-between">
                <p className="text-sm text-[#1B2F2A]/65">
                  Placed at <span className="font-semibold text-[#1B2F2A]">{order.time}</span>
                </p>
                <p className="text-sm text-[#1B2F2A]/65">Table {order.table}</p>
              </div>

              <ol className="relative mt-6 grid grid-cols-4">
                {/* connecting line: grey track, green progress */}
                <span aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[22px] h-0.5 bg-[#E9DFC9]" />
                <span
                  aria-hidden
                  className="absolute left-[12.5%] top-[22px] h-0.5 bg-[#1B2F2A] transition-[width] duration-500 motion-reduce:transition-none"
                  style={{ width: `${(served ? 3 : current) * (75 / 3)}%` }}
                />
                {steps.map((step, i) => {
                  const done = i < current || served;
                  const active = i === current && !served;
                  const Icon = step.icon;
                  return (
                    <li key={step.status} className="relative flex flex-col items-center text-center">
                      <span
                        className={`relative flex size-11 items-center justify-center rounded-full ${
                          done
                            ? "bg-[#1B2F2A] text-[#F5EFE2]"
                            : active
                              ? "bg-[#B5502A] text-white ring-4 ring-[#B5502A]/20"
                              : "bg-[#E9DFC9] text-[#1B2F2A]/45"
                        }`}
                      >
                        <Icon className="size-5" />
                        {done && (
                          <span className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-white text-[#1B2F2A] ring-2 ring-[#1B2F2A]">
                            <Check className="size-2.5" strokeWidth={3} />
                          </span>
                        )}
                      </span>
                      <span className={`mt-2 text-xs font-semibold ${!done && !active ? "text-[#1B2F2A]/45" : ""}`}>
                        {step.label}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-5 rounded-2xl bg-[#F5EFE2] px-4 py-3 text-center text-sm">{steps[current]?.hint}</p>
            </section>

            <section className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="font-heading text-lg font-bold">Your items</h2>
              <ul className="mt-3 space-y-3">
                {order.items.map((i) => {
                  const item = byId.get(i.menuId);
                  if (!item) return null;
                  return (
                    <li key={i.menuId} className="flex items-center gap-3">
                      <Thumb item={item} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{item.name}</p>
                        <p className="text-xs text-[#1B2F2A]/65">Qty {i.qty}</p>
                      </div>
                      <p className="text-sm font-semibold">{inr(item.price * i.qty)}</p>
                    </li>
                  );
                })}
              </ul>
              {order.note && (
                <p className="mt-4 rounded-2xl bg-[#F5EFE2] px-3 py-2 text-xs">
                  <span className="font-semibold">Note: </span>
                  {order.note}
                </p>
              )}
              <dl className="mt-4 space-y-1.5 border-t border-[#1B2F2A]/10 pt-4 text-sm">
                <div className="flex justify-between"><dt>Subtotal</dt><dd>{inr(subtotal)}</dd></div>
                <div className="flex justify-between"><dt>GST (5%)</dt><dd>{inr(gst)}</dd></div>
                <div className="flex justify-between pt-1 text-base font-bold"><dt>Total</dt><dd>{inr(subtotal + gst)}</dd></div>
              </dl>
            </section>

            <Link
              href={menuHref}
              className="flex h-14 w-full items-center justify-center rounded-full bg-[#B5502A] text-base font-semibold text-white hover:bg-[#9d4423]"
            >
              Order more
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
