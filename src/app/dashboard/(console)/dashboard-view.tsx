"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { advanceOrder, useOrders, useTables, type StoredOrder } from "@/lib/order-store";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bell, ChefHat, ChevronRight, CircleCheck, Clock, Search, ClipboardList, Flame, IndianRupee, LogOut, QrCode, LayoutDashboard, Table2, UtensilsCrossed, Users, Wallet, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast, Toaster } from "@/components/toast";
import { FoodPhoto } from "@/components/food-photo";
import { VegMark } from "@/components/veg-mark";
import { Skeleton } from "@/components/ui/skeleton";
import { menuById, optionLabels } from "@/lib/menu";
import { inr, subtotalOf } from "@/lib/pricing";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { MenuSection } from "./menu-section";
import { TablesSection } from "./tables-section";
import { QrCentre } from "./qr-centre";

type Order = StoredOrder;
type OrderStatus = "new" | "preparing" | "ready";

const LATE_AFTER_MIN = 10;

// Minute-resolution clock so "Late" badges appear while the page is open.
// Server snapshot is 0, so no badge is rendered on the server.
const subscribeClock = (cb: () => void) => {
  const t = setInterval(cb, 15_000);
  return () => clearInterval(t);
};
const clockNow = () => Math.floor(Date.now() / 60_000) * 60_000;
const clockServer = () => 0;


type Section = "Overview" | "Live orders" | "Menu" | "Tables" | "QR codes";
// Each section has its own address, so a refresh (or a shared link) stays on the same section.
const nav: { name: Section; href: string; icon: LucideIcon }[] = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Live orders", href: "/dashboard/live-orders", icon: Flame },
  { name: "Menu", href: "/dashboard/menu", icon: UtensilsCrossed },
  { name: "Tables", href: "/dashboard/tables", icon: Table2 },
  { name: "QR codes", href: "/dashboard/qr", icon: QrCode },
];

const columns: { status: OrderStatus; title: string; action: string | null; dot: string }[] = [
  { status: "new", title: "New", action: "Start preparing", dot: "bg-[#B5502A]" },
  { status: "preparing", title: "Preparing", action: "Mark ready", dot: "bg-amber-500" },
  { status: "ready", title: "Ready", action: "Mark served", dot: "bg-emerald-600" },
];

const CARD = "rounded-[20px] border border-[rgba(27,47,42,0.06)] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]";

/** "▲ 12% vs yesterday" in green, "▼ 5% vs yesterday" in red. Needs yesterday's figure to compare with. */
function trendOf(now: number, before: number): { up: boolean; text: string } | null {
  if (before <= 0) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return { up: pct >= 0, text: `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct)}% vs yesterday` };
}

function Stat({ label, value, icon: Icon, trend, note, loading }: { label: string; value: string; icon: LucideIcon; trend?: { up: boolean; text: string } | null; note?: string; loading?: boolean }) {
  return (
    <div className={CARD}>
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-[#1B2F2A]/60">{label}</p>
        <span className="flex size-9 items-center justify-center rounded-full bg-[#F5EFE2] text-emerald-700">
          <Icon className="size-4" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-10 w-28" />
      ) : (
        <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums">{value}</p>
      )}
      <p className={`mt-1 text-xs font-medium ${trend ? (trend.up ? "text-emerald-700" : "text-red-600") : "text-[#1B2F2A]/50"}`}>
        {loading ? "\u00a0" : (trend?.text ?? note ?? "No data for yesterday")}
      </p>
    </div>
  );
}

/** Wait-time badge colour: green under 10 min, amber 10 to 20, red over 20. */
const waitTone = (min: number) =>
  min > 20 ? "bg-red-100 text-red-700" : min >= LATE_AFTER_MIN ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700";

function OrderCard({ order, action, waited, fresh, onAdvance }: { order: Order; action: string; waited: number; fresh: boolean; onAdvance: () => void }) {
  const mins = Math.max(0, Math.round(waited));
  const qty = order.items.reduce((s, i) => s + i.qty, 0);
  return (
    <li
      className={`rounded-3xl bg-white p-4 shadow-sm ${mins > 20 ? "border-l-2 border-l-red-500" : ""} ${
        fresh ? "[animation:order-in_300ms_ease-out,order-ring_2s_ease-out]" : ""
      }`}
    >
      <div className="flex items-start justify-between">
        <span className="rounded-full bg-[#1B2F2A] px-3 py-1 text-sm font-semibold text-[#F5EFE2]">
          Table {order.table}
        </span>
        <div className="flex flex-col items-end gap-0.5">
          <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${waitTone(mins)}`}>
            <Clock className="size-3" />
            {mins} min
          </span>
          <span className="text-[11px] text-[#1B2F2A]/45">{order.time}</span>
        </div>
      </div>
      <ul className="mt-3 space-y-2 text-sm">
        {order.items.map((i, n) => {
          const item = menuById.get(i.menuId);
          const portion = i.options?.includes("half") ? "Half" : i.options?.includes("full") ? "Full" : null;
          const extras = optionLabels(i.menuId, i.options).filter((l) => l !== "Half" && l !== "Full");
          return (
            <li key={`${i.menuId}-${n}`} className="flex gap-2">
              <span className="w-6 shrink-0 font-semibold tabular-nums text-[#B5502A]">{i.qty}×</span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-medium">
                  {item && <VegMark veg={item.veg} />}
                  <span>{item?.name}</span>
                  {portion && <span className="rounded-full bg-[#F5EFE2] px-2 py-0.5 text-[11px] font-semibold">{portion}</span>}
                </p>
                {extras.length > 0 && <p className="mt-0.5 text-xs leading-4 text-[#1B2F2A]/60">{extras.join(" · ")}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {order.note && (
        <p className="mt-3 rounded-2xl bg-[#F5EFE2] px-3 py-2 text-xs leading-snug">
          <span className="font-semibold">Note: </span>
          {order.note}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between text-xs text-[#1B2F2A]/60">
        <span>{qty} {qty === 1 ? "item" : "items"}</span>
        <span className="text-sm font-bold text-[#1B2F2A]">{inr(subtotalOf(order.items))}</span>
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
  const now = useSyncExternalStore(subscribeClock, clockNow, clockServer);
  const waitedMin = (o: Order) => (now ? (now - o.createdAt) / 60_000 : 0);


  // Everything below is calculated from the real orders in the database: today = since midnight.
  const startOfToday = now ? new Date(now).setHours(0, 0, 0, 0) : 0;
  const todayOrders = (all ?? []).filter((o) => o.createdAt >= startOfToday);
  const orderCount = todayOrders.length;
  const sales = todayOrders.reduce((s, o) => s + subtotalOf(o.items), 0);
  const averageOrder = orderCount > 0 ? Math.round(sales / orderCount) : 0;
  const activeTables = (tables ?? []).filter((t) => t.status === "occupied").length;
  // Same stretch of yesterday (midnight until this time of day), for the "vs yesterday" lines.
  const yStart = new Date(startOfToday);
  yStart.setDate(yStart.getDate() - 1);
  const yEnd = yStart.getTime() + (now - startOfToday);
  const yOrders = now ? (all ?? []).filter((o) => o.createdAt >= yStart.getTime() && o.createdAt < yEnd) : [];
  const ySales = yOrders.reduce((s, o) => s + subtotalOf(o.items), 0);
  const yAverage = yOrders.length > 0 ? ySales / yOrders.length : 0;

  // Top 5 and hourly sales come from the very same orders as the cards above.
  const sold = new Map<string, number>();
  for (const o of todayOrders) for (const i of o.items) sold.set(i.menuId, (sold.get(i.menuId) ?? 0) + i.qty);
  const itemsToday = [...sold.values()].reduce((s, n) => s + n, 0);
  const topItems = [...sold]
    .flatMap(([menuId, n]) => {
      const item = menuById.get(menuId);
      return item ? [{ item, sold: n }] : [];
    })
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 5);
  const topTotal = topItems.reduce((s, t) => s + t.sold, 0);
  const maxSold = Math.max(1, ...topItems.map((t) => t.sold));

  const nowHour = now ? new Date(now).getHours() : 0;
  const firstHour = Math.min(10, nowHour);
  const hourly = Array.from({ length: Math.max(nowHour, firstHour + 1) - firstHour + 1 }, (_, k) => {
    const h = firstHour + k;
    const total = todayOrders
      .filter((o) => new Date(o.createdAt).getHours() === h)
      .reduce((s, o) => s + subtotalOf(o.items), 0);
    return { hour: `${h % 12 || 12}${h < 12 ? "a" : "p"}`, sales: total };
  });

  // Orders placed after this page opened slide in (the first load never animates).
  const [openedAt, setOpenedAt] = useState<number | null>(null); // set in the browser only, never during prerender
  useEffect(() => {
    const t = setTimeout(() => setOpenedAt(Date.now()), 0);
    return () => clearTimeout(t);
  }, []);
  const empty: Record<OrderStatus, { icon: LucideIcon; hint: string }> = {
    new: { icon: Flame, hint: "New orders appear here live" },
    preparing: { icon: ChefHat, hint: "Orders you start preparing show up here" },
    ready: { icon: Bell, hint: "Finished dishes wait here to be served" },
  };

  const board = (
    <section className="grid grid-cols-3 gap-5">
      {columns.map((col) => {
        const list = orders
          .filter((o) => o.status === col.status)
          .filter((o) => (!lateOnly || waitedMin(o) > LATE_AFTER_MIN) && (!tableQuery || String(o.table) === tableQuery.trim()))
          .sort((a, b) => a.createdAt - b.createdAt); // oldest first
        const Empty = empty[col.status].icon;
        return (
          <div key={col.status} className="flex h-[calc(100vh-220px)] min-h-[calc(100vh-220px)] flex-col rounded-[28px] border border-[rgba(27,47,42,0.08)] bg-[#EAE2D0] p-3">
            <div className="flex shrink-0 items-center justify-between px-2 pb-3 pt-1">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <span className={`size-2.5 rounded-full ${col.dot}`} />
                {col.title}
              </h2>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold">{list.length}</span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              <ul className="space-y-3">
                {list.map((o) => (
                  <OrderCard
                    key={o.id}
                    order={o}
                    action={col.action!}
                    waited={waitedMin(o)}
                    fresh={col.status === "new" && openedAt !== null && o.createdAt > openedAt && waitedMin(o) <= 1}
                    onAdvance={() => advanceOrder(o.id)}
                  />
                ))}
              </ul>
              {all === null && (
                <div className="space-y-3" aria-busy="true" aria-label="Loading orders">
                  <Skeleton className="h-40 rounded-3xl bg-white" />
                  <Skeleton className="h-32 rounded-3xl bg-white" />
                </div>
              )}
              {all !== null && list.length === 0 && (
                <div className="flex flex-col items-center px-4 py-16 text-center text-[#1B2F2A]/45">
                  <Empty className="size-10" strokeWidth={1.5} />
                  <p className="mt-3 text-sm font-semibold">No orders</p>
                  <p className="mt-1 text-xs">{empty[col.status].hint}</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );

  // Tell staff when a new order arrives. The first load only sets the starting point.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (all === null) return;
    if (seen.current) {
      const fresh = all.filter((o) => !seen.current!.has(o.id));
      if (fresh.length === 1) {
        const o = fresh[0];
        toast(`New order from Table ${o.table} · ${o.items.reduce((n, i) => n + i.qty, 0)} items · ${inr(subtotalOf(o.items))}`);
      } else if (fresh.length > 1) toast(`${fresh.length} new orders arrived`);
    }
    seen.current = new Set(all.map((o) => o.id));
  }, [all]);

  const late = orders.filter((o) => waitedMin(o) > LATE_AFTER_MIN).length;

  return (
    <div className="dash-root flex min-h-screen bg-[#F5EFE2] text-[#1B2F2A]">
      <Toaster />
      <aside className="sticky top-0 flex h-screen w-60 print:hidden shrink-0 flex-col bg-[#1B2F2A] p-5 text-[#F5EFE2]">
        <div className="flex items-center gap-3 px-2 pb-8 pt-2">
          <BrandLogo className="size-11" />
          <div>
            <p className="font-heading text-2xl font-bold leading-tight">Parosa</p>
            <p className="text-xs text-[#F5EFE2]/60">Staff dashboard</p>
          </div>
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
        </nav>
        <p className="mt-auto px-4 pb-3 text-xs text-[#F5EFE2]/45">Powered by Parosa</p>
        <button
          onClick={async () => {
            await supabaseBrowser().auth.signOut();
            window.location.href = "/login";
          }}
          className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-[#F5EFE2]/75 hover:bg-white/10"
        >
          <LogOut className="size-4" />
          Sign out
        </button>
      </aside>

      <main className="min-w-0 flex-1 p-8">
        {section === "Overview" ? (
          <header className="mb-6 flex items-start justify-between">
            <div>
              <h1 className="font-heading text-3xl font-bold">Overview</h1>
              <p className="mt-1 h-5 text-sm text-[#1B2F2A]/60">
                {now ? new Date(now).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : ""}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
                </span>
                Live
              </span>
            </div>
          </header>
        ) : section === "QR codes" ? null : (
          <header className="mb-6 flex items-end justify-between">
            <h1 className="font-heading text-3xl font-bold">{section}</h1>
            {section === "Tables" && (
              <Link
                href="/dashboard/qr"
                className="flex h-11 items-center gap-2 rounded-full bg-[#B5502A] px-5 text-sm font-semibold text-white hover:bg-[#9d4423]"
              >
                <QrCode className="size-4" />
                Print table QR codes
              </Link>
            )}
          </header>
        )}

        {section === "Live orders" ? (
          <>
            <div className="mb-5 flex items-center gap-3">
              <button
                role="switch"
                aria-checked={lateOnly}
                onClick={() => setLateOnly((v) => !v)}
                className={`flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold ${
                  lateOnly ? "bg-[#1B2F2A] text-[#F5EFE2]" : "bg-white text-[#1B2F2A]/75 hover:bg-[#E9DFC9]"
                }`}
              >
                <span className="size-2.5 rounded-full bg-red-500" />
                Late only
                <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${lateOnly ? "bg-white/20" : "bg-[#F5EFE2]"}`}>{all === null ? "–" : late}</span>
              </button>
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#1B2F2A]/55" />
                <input
                  value={tableQuery}
                  onChange={(e) => setTableQuery(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  placeholder="Table no."
                  aria-label="Filter by table number"
                  className="h-11 w-44 rounded-full border border-[#1B2F2A]/15 bg-white pl-10 pr-4 text-sm outline-none placeholder:text-[#1B2F2A]/55 focus:border-[#B5502A]"
                />
              </div>
              <p className="ml-auto flex items-center gap-2 text-sm font-medium text-[#1B2F2A]/70">
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
                </span>
                Live
                <span className="text-[#1B2F2A]/45">·</span>
                {all === null ? <Skeleton className="h-4 w-20" /> : <>{orders.length} active {orders.length === 1 ? "order" : "orders"}</>}
              </p>
            </div>
            {board}
          </>
        ) : section === "Menu" ? (
          <MenuSection />
        ) : section === "QR codes" ? (
          <QrCentre tables={tables} />
        ) : section === "Tables" ? (
          <TablesSection tables={tables} orders={all ?? []} now={now} />
        ) : (
          <>
            <section className="grid grid-cols-4 gap-6">
              <Stat loading={all === null} icon={IndianRupee} label="Today's sales" value={inr(sales)} trend={trendOf(sales, ySales)} />
              <Stat loading={all === null} icon={ClipboardList} label="Orders" value={String(orderCount)} trend={trendOf(orderCount, yOrders.length)} />
              <Stat loading={all === null} icon={Wallet} label="Average order" value={inr(averageOrder)} trend={trendOf(averageOrder, yAverage)} />
              <Stat loading={tables === null} icon={Users} label="Active tables" value={String(activeTables)} note={`of ${tables?.length ?? 0} tables`} />
            </section>

            <div className="mt-6 grid grid-cols-[minmax(0,1fr)_320px] gap-6">
              <div className="space-y-6">
                <section className={`${CARD} flex items-center !p-4`} aria-label="Order pipeline">
                  <p className="w-28 shrink-0 pl-2 text-sm font-semibold text-[#1B2F2A]/60">Order pipeline</p>
                  {columns.map((col, i) => (
                    <div key={col.status} className="flex flex-1 items-center">
                      {i > 0 && <ChevronRight className="mx-1 size-4 shrink-0 text-[#1B2F2A]/25" strokeWidth={1.5} />}
                      <Link
                        href="/dashboard/live-orders"
                        className="flex flex-1 items-center justify-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-[#F5EFE2]"
                      >
                        <span className={`size-2.5 rounded-full ${col.dot}`} />
                        <span className="text-sm font-medium text-[#1B2F2A]/70">{col.title}</span>
                        <span className="text-2xl font-bold tabular-nums">{all === null ? <Skeleton className="h-7 w-6" /> : orders.filter((o) => o.status === col.status).length}</span>
                      </Link>
                    </div>
                  ))}
                </section>

                <section className={CARD}>
                  <div className="flex items-baseline justify-between">
                    <h2 className="font-heading text-xl font-bold">Sales today</h2>
                    {all === null ? <Skeleton className="h-4 w-24" /> : <p className="text-sm text-[#1B2F2A]/55">{inr(sales)} · by hour</p>}
                  </div>
                  <div className="mt-4 h-60">
                    {/* Drawn only in the browser: the chart makes random ids, which must not be baked into the prerender. */}
                    {!now || all === null ? (
                      <Skeleton className="size-full rounded-2xl" />
                    ) : (
                    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
                      <AreaChart data={hourly} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                        <defs>
                          <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#B5502A" stopOpacity={0.28} />
                            <stop offset="100%" stopColor="#B5502A" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} stroke="rgba(27,47,42,0.08)" />
                        <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "rgba(27,47,42,0.5)" }} />
                        <YAxis hide domain={[0, "auto"]} />
                        <Tooltip
                          cursor={{ stroke: "rgba(27,47,42,0.15)" }}
                          formatter={(v) => [inr(Number(v)), "Sales"]}
                          contentStyle={{ borderRadius: 12, border: "1px solid rgba(27,47,42,0.08)", boxShadow: "none", fontSize: 12 }}
                        />
                        <Area type="monotone" dataKey="sales" stroke="#B5502A" strokeWidth={2.5} fill="url(#salesFill)" dot={false} activeDot={{ r: 4, fill: "#B5502A", stroke: "#fff", strokeWidth: 2 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                    )}
                  </div>
                </section>

                <section className={CARD}>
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
                    if (all === null)
                      return (
                        <div className="mt-4 space-y-3" aria-busy="true" aria-label="Loading orders">
                          {[0, 1].map((i) => (
                            <Skeleton key={i} className="h-10 rounded-2xl" />
                          ))}
                        </div>
                      );
                    if (urgent.length === 0)
                      return (
                        <div className="flex flex-col items-center py-8 text-center">
                          <CircleCheck className="size-10 text-emerald-600" strokeWidth={1.5} />
                          <p className="mt-3 font-semibold">All caught up</p>
                          <p className="mt-1 text-sm text-[#1B2F2A]/50">No order has waited more than {LATE_AFTER_MIN} minutes.</p>
                        </div>
                      );
                    return (
                      <ul className="mt-4 divide-y divide-[#1B2F2A]/10">
                        {urgent.map((o) => (
                          <li key={o.id} className="flex items-center gap-4 py-3">
                            <span className="w-20 rounded-full bg-[#1B2F2A] px-3 py-1 text-center text-sm font-semibold text-[#F5EFE2]">
                              Table {o.table}
                            </span>
                            <p className="min-w-0 flex-1 truncate text-sm">
                              {o.items.map((i) => `${i.qty}× ${menuById.get(i.menuId)?.name}`).join(", ")}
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

              <aside className={`${CARD} h-fit`}>
                <h2 className="font-heading text-xl font-bold">Top 5 today</h2>
                {all === null && (
                  <div className="mt-4 space-y-4" aria-busy="true" aria-label="Loading top items">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div key={i} className="flex items-center gap-3">
                        <Skeleton className="size-14 rounded-2xl" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-3/4" />
                          <Skeleton className="h-1.5 w-full" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <ol className="mt-4 space-y-4">
                  {topItems.map(({ item, sold }, idx) => (
                    <li key={item.id} className="flex items-center gap-3">
                      <span className="w-4 text-sm font-bold text-[#B5502A]">{idx + 1}</span>
                      <FoodPhoto item={item} className="size-14 rounded-2xl" letterClass="text-xl" />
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
                {all !== null && (
                  <p className="mt-5 border-t border-[rgba(27,47,42,0.06)] pt-4 text-xs text-[#1B2F2A]/50">
                    {topTotal} of {itemsToday} items sold today
                  </p>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
