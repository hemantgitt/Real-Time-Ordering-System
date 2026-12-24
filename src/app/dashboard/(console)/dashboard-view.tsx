"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { advanceOrder, useOrders, useTables, type StoredOrder } from "@/lib/order-store";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bell, ChefHat, CircleCheck, Clock, Search, Flame, LogOut, QrCode, LayoutDashboard, Table2, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast, Toaster } from "@/components/toast";
import { FoodPhoto } from "@/components/food-photo";
import { VegMark } from "@/components/veg-mark";
import { Skeleton } from "@/components/ui/skeleton";
import { menuById, optionLabels } from "@/lib/menu";
import { inr, subtotalOf } from "@/lib/pricing";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { SignOutDialog } from "./sign-out-dialog";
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

// One card style and one heading style for the whole Overview.
const CARD = "rounded-[20px] border border-[#E6DCC6] bg-white p-4 shadow-[0_1px_2px_rgba(27,47,42,0.04)] sm:p-5";
const HEADING = "font-heading text-lg font-bold leading-tight sm:text-xl";
const NUM = "tabular-nums [font-variant-numeric:lining-nums_tabular-nums]";
const PRESS = "transition-all duration-200 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";

/** "▲ 12% vs yesterday" in green, "▼ 5% vs yesterday" in red. Needs yesterday's figure to compare with. */
function trendOf(now: number, before: number): { up: boolean; text: string } | null {
  if (before <= 0) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return { up: pct >= 0, text: `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct)}% vs yesterday` };
}

function Stat({ label, value, trend, note, loading }: { label: string; value: string; trend?: { up: boolean; text: string } | null; note?: string; loading?: boolean }) {
  return (
    <div className={`${CARD} min-w-0 !p-3 sm:!p-4`}>
      <p className="text-xs font-medium leading-4 text-[#1B2F2A]/65">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-16" />
      ) : (
        <p className={`mt-1.5 whitespace-nowrap text-xl font-bold tracking-tight sm:text-2xl ${NUM}`}>{value}</p>
      )}
      {loading ? (
        <Skeleton className="mt-2 h-3 w-full" />
      ) : (
        <p className={`mt-1 text-[11px] font-medium leading-4 ${trend ? (trend.up ? "text-emerald-700" : "text-red-700") : "text-[#1B2F2A]/60"}`}>
          {trend?.text ?? note ?? "No data for yesterday"}
        </p>
      )}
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
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [email, setEmail] = useState("");
  useEffect(() => {
    supabaseBrowser().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);
  async function signOut() {
    setSigningOut(true);
    await supabaseBrowser().auth.signOut();
    window.location.href = "/login";
  }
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

  const maxHourSales = Math.max(0, ...hourly.map((h) => h.sales));
  const yTicks = maxHourSales > 0 ? [0, Math.round(maxHourSales / 2), maxHourSales] : [0];
  const moneyTick = (v: number) => (v >= 1000 ? `₹${+(v / 1000).toFixed(1)}k` : `₹${v}`);
  const urgent = orders
    .filter((o) => waitedMin(o) > LATE_AFTER_MIN)
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(0, 5);
  const salesTrend = trendOf(sales, ySales);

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
    <section className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
      {columns.map((col) => {
        const list = orders
          .filter((o) => o.status === col.status)
          .filter((o) => (!lateOnly || waitedMin(o) > LATE_AFTER_MIN) && (!tableQuery || String(o.table) === tableQuery.trim()))
          .sort((a, b) => a.createdAt - b.createdAt); // oldest first
        const Empty = empty[col.status].icon;
        return (
          <div key={col.status} className="flex max-h-[70vh] min-h-48 flex-col md:h-[calc(100vh-220px)] md:max-h-none md:min-h-[calc(100vh-220px)] flex-col rounded-[28px] border border-[rgba(27,47,42,0.08)] bg-[#EAE2D0] p-3">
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
      <SignOutDialog open={signOutOpen} busy={signingOut} onOpenChange={setSignOutOpen} onConfirm={signOut} />
      {/* Phones: slim top bar here, section tabs in the bottom bar below. */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-[calc(3rem+env(safe-area-inset-top))] items-center justify-between bg-[#1B2F2A] px-4 pt-[env(safe-area-inset-top)] text-[#F5EFE2] md:hidden print:hidden">
        <div className="flex items-center gap-2.5">
          <BrandLogo className="size-7" />
          <p className="font-heading text-lg font-bold">Parosa</p>
        </div>
        <button
          onClick={() => setSignOutOpen(true)}
          aria-label="Sign out"
          className="-mr-2 flex size-11 items-center justify-center rounded-full transition-colors duration-200 hover:bg-white/10 active:bg-white/15"
        >
          <LogOut className="size-5" />
        </button>
      </div>
      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-white/10 bg-[#1B2F2A] pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        {nav.map(({ name, href, icon: Icon }) => (
          <Link
            key={name}
            href={href}
            className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 pt-2 text-[11px] font-medium transition-colors duration-200 ${section === name ? "text-[#F5EFE2]" : "text-[#F5EFE2]/70"}`}
          >
            <span className={`relative flex h-7 w-12 items-center justify-center rounded-full ${section === name ? "bg-[#B5502A]" : ""}`}>
              <Icon className="size-[18px]" />
              {name === "QR codes" && section !== name && (
                <span aria-hidden className="absolute -right-0.5 top-0.5 size-2.5 animate-pulse rounded-full bg-[#B5502A] ring-2 ring-[#1B2F2A] motion-reduce:animate-none" />
              )}
            </span>
            {name === "Live orders" ? "Orders" : name === "QR codes" ? "QR" : name}
          </Link>
        ))}
      </nav>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-gradient-to-b from-[#1B2F2A] to-[#162622] p-4 text-[#F5EFE2] md:flex print:hidden">
        <div className="flex items-center gap-3 px-3 pb-6 pt-3">
          <BrandLogo className="size-11" />
          <div>
            <p className="font-heading text-2xl font-bold leading-tight">Parosa</p>
            <p className="text-xs text-[#F5EFE2]/60">Staff dashboard</p>
          </div>
        </div>
        <p className="px-4 pb-2 text-[11px] font-semibold uppercase tracking-widest text-[#F5EFE2]/40">Menu</p>
        <nav className="space-y-1">
          {nav.map(({ name, href, icon: Icon }) => {
            const active = section === name;
            const count = name === "Live orders" && all !== null ? orders.length : 0;
            const spotlight = name === "QR codes" && !active; // nudges new users to try the QR flow
            return (
              <Link
                key={name}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-200 motion-reduce:transition-none ${
                  active
                    ? "bg-[#F5EFE2] text-[#1B2F2A] shadow-sm"
                    : spotlight
                      ? "bg-[#B5502A]/20 text-[#F5EFE2] ring-1 ring-[#B5502A]/60 hover:bg-[#B5502A]/30"
                      : "text-[#F5EFE2]/70 hover:bg-white/[0.07] hover:text-[#F5EFE2]"
                }`}
              >
                {active && <span aria-hidden className="absolute -left-4 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-[#B5502A]" />}
                <Icon className={`size-[18px] transition-colors ${active ? "text-[#B5502A]" : "text-[#F5EFE2]/55 group-hover:text-[#F5EFE2]"}`} />
                <span className="flex-1">{name}</span>
                {spotlight && (
                  <span className="flex items-center gap-1.5 rounded-full bg-[#B5502A] px-2 py-0.5 text-[11px] font-semibold text-white">
                    <span className="size-1.5 animate-pulse rounded-full bg-white motion-reduce:animate-none" />
                    Try
                  </span>
                )}
                {count > 0 && (
                  <span className={`min-w-6 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums ${active ? "bg-[#B5502A] text-white" : "bg-[#B5502A] text-white"}`}>{count}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-2">
          <div className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#B5502A] text-base font-bold uppercase text-white">
              {email ? email[0] : "S"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{email || "Staff"}</p>
              <p className="text-xs text-[#F5EFE2]/55">Signed in</p>
            </div>
          </div>
          <button
            onClick={() => setSignOutOpen(true)}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-[#F5EFE2]/70 transition-colors duration-200 hover:bg-red-500/15 hover:text-red-200 motion-reduce:transition-none"
          >
            <LogOut className="size-[18px]" />
            Sign out
          </button>
          <p className="px-4 pt-1 text-[11px] text-[#F5EFE2]/35">Powered by Parosa</p>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[calc(4.25rem+env(safe-area-inset-top))] md:p-8 print:p-0">
        {section === "Overview" ? (
          <header className="mb-5 flex items-center justify-between gap-3 md:mb-6">
            <div>
              <h1 className="font-heading text-2xl font-bold leading-tight sm:text-3xl">Overview</h1>
              <p className="mt-0.5 h-5 text-sm text-[#1B2F2A]/65">
                {now ? new Date(now).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : ""}
              </p>
            </div>
            <span className="flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-600" />
              </span>
              Live
            </span>
          </header>
        ) : section === "QR codes" ? null : (
          <header className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-6">
            <h1 className="font-heading text-3xl font-bold">{section}</h1>
            {section === "Tables" && (
              <Link
                href="/dashboard/qr"
                className="flex h-11 items-center gap-2 rounded-full bg-[#B5502A] px-5 text-sm font-semibold text-white hover:bg-[#9d4423]"
              >
                <QrCode className="size-4" />
                <span className="sm:hidden">Print QR codes</span><span className="hidden sm:inline">Print table QR codes</span>
              </Link>
            )}
          </header>
        )}

        {section === "Live orders" ? (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-3">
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
                  className="h-11 w-36 rounded-full sm:w-44 border border-[#1B2F2A]/15 bg-white pl-10 pr-4 text-sm outline-none placeholder:text-[#1B2F2A]/55 focus:border-[#B5502A]"
                />
              </div>
              <p className="flex items-center gap-2 text-sm font-medium text-[#1B2F2A]/70 sm:ml-auto">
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
            <div className="space-y-6">
              {/* Sales hero + three compact stats */}
              <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
                <section aria-label="Today's sales" className="flex flex-col justify-between rounded-[20px] bg-gradient-to-br from-[#1B2F2A] to-[#243d36] p-5 text-[#F5EFE2] shadow-[0_1px_2px_rgba(27,47,42,0.12)]">
                  <p className="text-sm font-medium text-[#F5EFE2]/75">Today&apos;s sales</p>
                  {all === null ? (
                    <Skeleton className="mt-3 h-10 w-44 bg-white/15" />
                  ) : (
                    <p className={`mt-2 text-4xl font-bold tracking-tight sm:text-[40px] sm:leading-[48px] ${NUM}`}>{inr(sales)}</p>
                  )}
                  {all === null ? (
                    <Skeleton className="mt-3 h-6 w-32 rounded-full bg-white/15" />
                  ) : (
                    <p
                      className={`mt-3 w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                        salesTrend ? (salesTrend.up ? "bg-emerald-400/20 text-emerald-200" : "bg-red-400/20 text-red-200") : "bg-white/10 text-[#F5EFE2]/75"
                      }`}
                    >
                      {salesTrend?.text ?? "No data for yesterday"}
                    </p>
                  )}
                </section>
                <section aria-label="Key figures" className="grid grid-cols-3 gap-3 lg:gap-4">
                  <Stat loading={all === null} label="Orders" value={String(orderCount)} trend={trendOf(orderCount, yOrders.length)} />
                  <Stat loading={all === null} label="Average order" value={inr(averageOrder)} trend={trendOf(averageOrder, yAverage)} />
                  <Stat loading={tables === null} label="Active tables" value={String(activeTables)} note={`of ${tables?.length ?? 0} tables`} />
                </section>
              </div>

              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-6 lg:gap-y-6">
                {/* Order pipeline */}
                <section className={`${CARD} min-w-0 lg:col-start-2 lg:row-start-1`} aria-label="Order pipeline">
                  <h2 className={HEADING}>Order pipeline</h2>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {columns.map((col) => {
                      const n = orders.filter((o) => o.status === col.status).length;
                      return (
                        <Link
                          key={col.status}
                          href="/dashboard/live-orders"
                          className={`flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#F5EFE2]/70 px-2 py-3 hover:bg-[#F5EFE2] ${PRESS}`}
                        >
                          <span className="flex items-center gap-1.5">
                            <span className={`size-2 rounded-full ${col.dot} ${n === 0 && all !== null ? "opacity-40" : ""}`} />
                            <span className={`text-2xl font-bold leading-none ${NUM} ${n === 0 && all !== null ? "text-[#1B2F2A]/40" : ""}`}>
                              {all === null ? <Skeleton className="h-6 w-6" /> : n}
                            </span>
                          </span>
                          <span className="text-xs font-medium text-[#1B2F2A]/70">{col.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                </section>

                {/* Needs attention */}
                {all === null ? (
                  <section className={`${CARD} lg:col-start-2 lg:row-start-2`} aria-busy="true" aria-label="Loading orders">
                    <h2 className={HEADING}>Needs attention</h2>
                    <div className="mt-3 space-y-2">
                      {[0, 1].map((i) => (
                        <Skeleton key={i} className="h-10 rounded-2xl" />
                      ))}
                    </div>
                  </section>
                ) : urgent.length === 0 ? (
                  <section className={`${CARD} flex min-h-14 items-center gap-3 !py-3 lg:col-start-2 lg:row-start-2`} aria-label="Needs attention">
                    <CircleCheck className="size-5 shrink-0 text-emerald-600" strokeWidth={1.75} />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-semibold">All caught up</h2>
                      <p className="text-xs text-[#1B2F2A]/65">No order has waited more than {LATE_AFTER_MIN} minutes.</p>
                    </div>
                    <Link href="/dashboard/live-orders" className="flex min-h-11 shrink-0 items-center text-sm font-semibold text-[#B5502A] hover:underline">
                      Open live orders →
                    </Link>
                  </section>
                ) : (
                  <section className={`${CARD} border-l-4 !border-l-amber-500 lg:col-start-2 lg:row-start-2`} aria-label="Needs attention">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className={HEADING}>Needs attention</h2>
                      <Link href="/dashboard/live-orders" className="flex min-h-11 items-center text-sm font-semibold text-[#B5502A] hover:underline">
                        Open live orders →
                      </Link>
                    </div>
                    <ul className="mt-1 divide-y divide-[#1B2F2A]/10">
                      {urgent.map((o) => (
                        <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                          <span className="rounded-full bg-[#1B2F2A] px-3 py-1 text-center text-sm font-semibold text-[#F5EFE2]">Table {o.table}</span>
                          <span className={`rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ${NUM}`}>{Math.round(waitedMin(o))} min</span>
                          <span className="ml-auto text-right text-xs font-medium capitalize text-[#1B2F2A]/65">{o.status}</span>
                          <p className="order-last w-full min-w-0 truncate text-sm">
                            {o.items.map((i) => `${i.qty}× ${menuById.get(i.menuId)?.name}`).join(", ")}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Sales by hour */}
                <section className={`${CARD} min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className={HEADING}>Sales today</h2>
                    {all === null ? <Skeleton className="h-4 w-24" /> : <p className={`text-sm text-[#1B2F2A]/65 ${NUM}`}>{inr(sales)} · by hour</p>}
                  </div>
                  <div className="mt-4 h-56 lg:h-[calc(100%-2.5rem)] lg:min-h-56">
                    {/* Drawn only in the browser: the chart makes random ids, which must not be baked into the prerender. */}
                    {!now || all === null ? (
                      <Skeleton className="size-full rounded-2xl" />
                    ) : (
                      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
                        <BarChart data={hourly} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
                          <CartesianGrid vertical={false} stroke="rgba(27,47,42,0.08)" />
                          <XAxis dataKey="hour" axisLine={false} tickLine={false} tickMargin={8} minTickGap={4} tick={{ fontSize: 11, fill: "rgba(27,47,42,0.65)" }} />
                          <YAxis axisLine={false} tickLine={false} width={44} ticks={yTicks} domain={[0, maxHourSales || 1]} tickFormatter={moneyTick} tick={{ fontSize: 11, fill: "rgba(27,47,42,0.65)" }} />
                          <Tooltip
                            cursor={{ fill: "rgba(27,47,42,0.04)" }}
                            formatter={(v) => [inr(Number(v)), "Sales"]}
                            contentStyle={{ borderRadius: 12, border: "1px solid rgba(27,47,42,0.08)", boxShadow: "none", fontSize: 12 }}
                          />
                          <Bar dataKey="sales" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false}>
                            {hourly.map((h) => (
                              <Cell key={h.hour} fill={maxHourSales > 0 && h.sales === maxHourSales ? "#B5502A" : "rgba(181,80,42,0.22)"} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </section>

                {/* Top 5 */}
                <section className={`${CARD} lg:col-span-2`}>
                  <h2 className={HEADING}>Top 5 today</h2>
                  {all === null && (
                    <div className="mt-4 space-y-4" aria-busy="true" aria-label="Loading top items">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex items-center gap-3">
                          <Skeleton className="size-12 rounded-xl" />
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-1.5 w-full" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <ol className="mt-3 space-y-1 lg:grid lg:grid-cols-2 lg:gap-x-6 lg:gap-y-1 lg:space-y-0">
                    {topItems.map(({ item, sold }, idx) => {
                      const first = idx === 0;
                      return (
                        <li
                          key={item.id}
                          className={`flex items-center gap-3 rounded-2xl p-2.5 transition-colors duration-200 motion-reduce:transition-none ${
                            first ? "bg-gradient-to-r from-[#B5502A]/12 to-[#F5EFE2]/60 lg:col-span-2 lg:p-3.5" : "hover:bg-[#F5EFE2]/60"
                          }`}
                        >
                          <div className="relative shrink-0">
                            <FoodPhoto item={item} className={`rounded-xl ${first ? "size-16" : "size-12"}`} letterClass="text-lg" />
                            <span
                              className={`absolute -left-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full border-2 border-white text-xs font-bold ${NUM} ${
                                first ? "bg-[#B5502A] text-white" : "bg-[#1B2F2A] text-[#F5EFE2]"
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-3">
                              <p className={`truncate font-semibold ${first ? "text-base" : "text-sm"}`}>{item.name}</p>
                              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold ${NUM} ${first ? "bg-[#B5502A] text-white" : "bg-[#F5EFE2] text-[#1B2F2A]"}`}>{sold}</span>
                            </div>
                            <div className={`mt-2 rounded-full bg-[#1B2F2A]/[0.06] ${first ? "h-2" : "h-1.5"}`}>
                              <div
                                className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-200 motion-reduce:transition-none ${first ? "from-[#d9825a] to-[#B5502A]" : "from-[#B5502A]/35 to-[#B5502A]/70"}`}
                                style={{ width: `${(sold / maxSold) * 100}%` }}
                              />
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  {all !== null && (
                    <p className={`mt-2 border-t border-[#1B2F2A]/10 pt-3 text-xs text-[#1B2F2A]/65 ${NUM}`}>
                      {topTotal} of {itemsToday} items sold today
                    </p>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
