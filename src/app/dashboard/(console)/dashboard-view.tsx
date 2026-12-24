"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { advanceOrder, useOrders, useTables, type StoredOrder } from "@/lib/order-store";
import { Flame, LogOut, QrCode, LayoutDashboard, Table2, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { menu, type MenuItem } from "@/lib/menu";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { MenuSection } from "./menu-section";
import { TablesSection } from "./tables-section";
import { topItemsToday } from "@/lib/orders";

type Order = StoredOrder;
type OrderStatus = "new" | "preparing" | "ready";

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const LATE_AFTER_MIN = 10;

// Minute-resolution clock so "Late" badges appear while the page is open.
// Server snapshot is 0, so no badge is rendered on the server.
const subscribeClock = (cb: () => void) => {
  const t = setInterval(cb, 15_000);
  return () => clearInterval(t);
};
const clockNow = () => Math.floor(Date.now() / 60_000) * 60_000;
const clockServer = () => 0;

const byId = new Map(menu.map((m) => [m.id, m]));

type Section = "Overview" | "Live orders" | "Menu" | "Tables";
// Each section has its own address, so a refresh (or a shared link) stays on the same section.
const nav: { name: Section; href: string; icon: LucideIcon }[] = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Live orders", href: "/dashboard/live-orders", icon: Flame },
  { name: "Menu", href: "/dashboard/menu", icon: UtensilsCrossed },
  { name: "Tables", href: "/dashboard/tables", icon: Table2 },
];

const columns: { status: OrderStatus; title: string; action: string | null; dot: string }[] = [
  { status: "new", title: "New", action: "Start preparing", dot: "bg-[#B5502A]" },
  { status: "preparing", title: "Preparing", action: "Mark ready", dot: "bg-amber-500" },
  { status: "ready", title: "Ready", action: "Mark served", dot: "bg-emerald-600" },
];

function orderTotal(o: Order) {
  return o.items.reduce((s, i) => s + (byId.get(i.menuId)?.price ?? 0) * i.qty, 0);
}

function Thumb({ item, className }: { item: MenuItem; className: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`shrink-0 overflow-hidden bg-[#E9DFC9] ${className}`}>
      {failed || !item.image ? (
        <div className="flex size-full items-center justify-center text-2xl">{item.emoji}</div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image} alt={item.name} onError={() => setFailed(true)} className="size-full object-cover" />
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-[#1B2F2A]/60">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-[#1B2F2A]/50">{hint}</p>
    </div>
  );
}

function OrderCard({ order, action, late, waited, onAdvance }: { order: Order; action: string; late: boolean; waited: number; onAdvance: () => void }) {
  return (
    <li className="rounded-3xl bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-[#1B2F2A] px-3 py-1 text-sm font-semibold text-[#F5EFE2]">
          Table {order.table}
        </span>
        <span className="flex items-center gap-2 text-xs font-medium text-[#1B2F2A]/60">
          {late && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">Late</span>
          )}
          {order.time}
          {waited > 0 && <span className="tabular-nums text-[#1B2F2A]/45">· {Math.round(waited)} min</span>}
        </span>
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {order.items.map((i) => (
          <li key={i.menuId} className="flex gap-2">
            <span className="w-6 font-semibold tabular-nums text-[#B5502A]">{i.qty}×</span>
            <span>{byId.get(i.menuId)?.name}</span>
          </li>
        ))}
      </ul>
      {order.note && (
        <p className="mt-3 rounded-2xl bg-[#F5EFE2] px-3 py-2 text-xs leading-snug">
          <span className="font-semibold">Note: </span>
          {order.note}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between text-xs text-[#1B2F2A]/60">
        <span>{order.items.reduce((s, i) => s + i.qty, 0)} items</span>
        <span className="font-semibold text-[#1B2F2A]">{inr(orderTotal(order))}</span>
      </div>
      <Button
        onClick={onAdvance}
        className="mt-3 h-10 w-full rounded-full bg-[#B5502A] text-sm font-semibold text-white hover:bg-[#9d4423]"
      >
        {action}
      </Button>
    </li>
  );
}

export function DashboardView() {
  const pathname = usePathname().replace(/\/$/, "");
  const section: Section = nav.find((n) => n.href === pathname)?.name ?? "Overview";
  const [lateOnly, setLateOnly] = useState(false);
  const [tableQuery, setTableQuery] = useState("");
  const all = useOrders();
  const tables = useTables();
  const orders = (all ?? []).filter((o) => o.status !== "served");
  const servedOrders = (all ?? []).filter((o) => o.status === "served");
  const now = useSyncExternalStore(subscribeClock, clockNow, clockServer);
  const waitedMin = (o: Order) => (now ? (now - o.createdAt) / 60_000 : 0);


  // Everything below is calculated from the real orders in the database: today = since midnight.
  const startOfToday = now ? new Date(now).setHours(0, 0, 0, 0) : 0;
  const todayOrders = (all ?? []).filter((o) => o.createdAt >= startOfToday);
  const orderCount = todayOrders.length;
  const sales = todayOrders.reduce((s, o) => s + orderTotal(o), 0);
  const averageOrder = orderCount > 0 ? Math.round(sales / orderCount) : 0;
  const activeTables = (tables ?? []).filter((t) => t.status === "occupied").length;
  // Earlier sales plus every order in state (live and served this session).
  const sold = new Map(topItemsToday.map((t) => [t.menuId, t.sold]));
  for (const o of [...servedOrders, ...orders])
    for (const i of o.items) sold.set(i.menuId, (sold.get(i.menuId) ?? 0) + i.qty);
  const topItems = [...sold]
    .flatMap(([menuId, n]) => {
      const item = byId.get(menuId);
      return item ? [{ item, sold: n }] : [];
    })
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 5);
  const maxSold = Math.max(...topItems.map((t) => t.sold));

  const board = (
    <section className="grid grid-cols-3 gap-5">
      {columns.map((col) => {
        const list = orders
                    .filter((o) => o.status === col.status)
                    .filter((o) => section !== "Live orders" || ((!lateOnly || waitedMin(o) > LATE_AFTER_MIN) && (!tableQuery || String(o.table) === tableQuery.trim())))
                    .sort((a, b) => a.createdAt - b.createdAt); // oldest first
        return (
          <div key={col.status} className="rounded-[28px] bg-[#E9DFC9]/60 p-3">
            <div className="flex items-center justify-between px-2 pb-3 pt-1">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <span className={`size-2.5 rounded-full ${col.dot}`} />
                {col.title}
              </h2>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold">{list.length}</span>
            </div>
            <ul className="space-y-3">
              {list.map((o) => (
                <OrderCard key={o.id} order={o} action={col.action!} late={waitedMin(o) > LATE_AFTER_MIN} waited={waitedMin(o)} onAdvance={() => advanceOrder(o.id)} />
              ))}
            </ul>
            {list.length === 0 && (
              <p className="px-2 py-8 text-center text-sm text-[#1B2F2A]/50">No orders</p>
            )}
          </div>
        );
      })}
    </section>
  );

  const late = orders.filter((o) => waitedMin(o) > LATE_AFTER_MIN).length;

  return (
    <div className="flex min-h-screen bg-[#F5EFE2] text-[#1B2F2A]">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col bg-[#1B2F2A] p-5 text-[#F5EFE2]">
        <div className="px-2 pb-8 pt-2">
          <p className="font-heading text-2xl font-bold">Saffron Table</p>
          <p className="text-xs text-[#F5EFE2]/60">Staff dashboard</p>
        </div>
        <nav className="space-y-1">
          {nav.map(({ name, href, icon: Icon }) => (
            <Link
              key={name}
              href={href}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-colors ${
                section === name ? "bg-[#F5EFE2] text-[#1B2F2A]" : "text-[#F5EFE2]/75 hover:bg-white/10"
              }`}
            >
              <Icon className="size-4" />
              {name}
            </Link>
          ))}
          <Link
            href="/dashboard/qr"
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-[#F5EFE2]/75 transition-colors hover:bg-white/10"
          >
            <QrCode className="size-4" />
            QR codes
          </Link>
        </nav>
        <button
          onClick={async () => {
            await supabaseBrowser().auth.signOut();
            window.location.href = "/login";
          }}
          className="mt-auto flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-[#F5EFE2]/75 hover:bg-white/10"
        >
          <LogOut className="size-4" />
          Sign out
        </button>
      </aside>

      <main className="min-w-0 flex-1 p-8">
        <header className="mb-6 flex items-end justify-between">
          <h1 className="font-heading text-3xl font-bold">{section}</h1>
          <p className="text-sm text-[#1B2F2A]/60">Sample data · no database yet</p>
        </header>

        {section === "Live orders" ? (
          <>
            <div className="mb-5 flex items-center gap-3">
              <button
                onClick={() => setLateOnly((v) => !v)}
                className={`h-10 rounded-full px-5 text-sm font-semibold ${
                  lateOnly ? "bg-red-600 text-white" : "bg-white text-[#1B2F2A]/75 hover:bg-[#E9DFC9]"
                }`}
              >
                Late only · {late}
              </button>
              <input
                value={tableQuery}
                onChange={(e) => setTableQuery(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                placeholder="Table no."
                aria-label="Filter by table number"
                className="h-10 w-32 rounded-full border border-[#1B2F2A]/15 bg-white px-4 text-sm outline-none focus:border-[#B5502A]"
              />
              <p className="ml-auto text-sm text-[#1B2F2A]/60">
                {orders.length} live · oldest first · cards show minutes waiting
              </p>
            </div>
            {board}
          </>
        ) : section === "Menu" ? (
          <MenuSection />
        ) : section === "Tables" ? (
          <TablesSection tables={tables} orders={all ?? []} now={now} />
        ) : (
          <>
            <section className="grid grid-cols-4 gap-4">
              <Stat label="Today's sales" value={inr(sales)} hint="Orders placed since midnight" />
              <Stat label="Orders" value={String(orderCount)} hint={`${orders.length} still in progress`} />
              <Stat label="Average order" value={inr(averageOrder)} hint={orderCount > 0 ? "Sales ÷ orders today" : "No orders yet today"} />
              <Stat label="Active tables" value={String(activeTables)} hint="Guests seated, billing not done" />
            </section>

            <div className="mt-6 grid grid-cols-[minmax(0,1fr)_320px] gap-6">
              <div className="space-y-6">
                <section className="grid grid-cols-3 gap-4">
                  {columns.map((col) => {
                    const list = orders.filter((o) => o.status === col.status);
                    return (
                      <div key={col.status} className="rounded-3xl bg-white p-5 shadow-sm">
                        <p className="flex items-center gap-2 text-sm font-medium text-[#1B2F2A]/70">
                          <span className={`size-2.5 rounded-full ${col.dot}`} />
                          {col.title}
                        </p>
                        <p className="mt-2 text-4xl font-bold tabular-nums">{list.length}</p>
                      </div>
                    );
                  })}
                </section>

                <section className="rounded-[28px] bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-xl font-bold">Needs attention</h2>
                    <Link href="/dashboard/live-orders" className="text-sm font-semibold text-[#B5502A] hover:underline">
                      Open live orders →
                    </Link>
                  </div>
                  {(() => {
                    const urgent = orders
                      .filter((o) => waitedMin(o) > LATE_AFTER_MIN)
                      .sort((a, b) => a.createdAt - b.createdAt)
                      .slice(0, 5);
                    if (urgent.length === 0)
                      return <p className="py-8 text-center text-sm text-[#1B2F2A]/55">Nothing is running late.</p>;
                    return (
                      <ul className="mt-4 divide-y divide-[#1B2F2A]/10">
                        {urgent.map((o) => (
                          <li key={o.id} className="flex items-center gap-4 py-3">
                            <span className="w-20 rounded-full bg-[#1B2F2A] px-3 py-1 text-center text-sm font-semibold text-[#F5EFE2]">
                              Table {o.table}
                            </span>
                            <p className="min-w-0 flex-1 truncate text-sm">
                              {o.items.map((i) => `${i.qty}× ${byId.get(i.menuId)?.name}`).join(", ")}
                            </p>
                            <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                              {Math.round(waitedMin(o))} min
                            </span>
                            <span className="w-24 text-right text-xs font-medium capitalize text-[#1B2F2A]/60">{o.status}</span>
                          </li>
                        ))}
                      </ul>
                    );
                  })()}
                </section>
              </div>

              <aside className="h-fit rounded-[28px] bg-white p-5 shadow-sm">
                <h2 className="font-heading text-xl font-bold">Top 5 today</h2>
                <ol className="mt-4 space-y-4">
                  {topItems.map(({ item, sold }, idx) => (
                    <li key={item.id} className="flex items-center gap-3">
                      <span className="w-4 text-sm font-bold text-[#B5502A]">{idx + 1}</span>
                      <Thumb item={item} className="size-14 rounded-2xl" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{item.name}</p>
                        <div className="mt-1.5 h-1.5 rounded-full bg-[#F5EFE2]">
                          <div className="h-full rounded-full bg-[#B5502A]" style={{ width: `${(sold / maxSold) * 100}%` }} />
                        </div>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{sold}</span>
                    </li>
                  ))}
                </ol>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
