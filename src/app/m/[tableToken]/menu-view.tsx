"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Flame, Loader2, Minus, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { FoodPhoto } from "@/components/food-photo";
import { VegMark } from "@/components/veg-mark";
import { categories, checkOptions, menu, menuById, optionLabels, type Category, type MenuItem } from "@/lib/menu";
import { ThemeButton } from "@/components/theme-button";
import { useTheme } from "@/lib/use-theme";
import { placeOrder, useLastOrderId, useOrder, usePrepMinutes } from "@/lib/order-store";
import { billOf, inr, unitPriceOf } from "@/lib/pricing";

const NOTE_MAX = 200;

type CartLine = { key: string; menuId: string; qty: number; options: string[] };
const lineKey = (menuId: string, options: string[]) => [menuId, ...options].join("|");
const HERO_H = 180;
const SLIM_H = 64;

// Press feedback; turned off by the reduced-motion setting.
const press =
  "transition-transform duration-150 active:scale-90 motion-reduce:transition-none motion-reduce:active:scale-100";

/** + button; after adding it becomes - 1 +. Every target is 44px. */
function QtyControl({ name, qty, onAdd, onRemove }: { name: string; qty: number; onAdd: () => void; onRemove: () => void }) {
  if (qty === 0) {
    return (
      <button
        aria-label={`Add ${name}`}
        onClick={onAdd}
        className={`flex size-11 items-center justify-center rounded-full bg-[#B5502A] text-white shadow-md ${press}`}
      >
        <Plus className="size-5" />
      </button>
    );
  }
  return (
    <div className="flex h-10 items-center rounded-full bg-[#B5502A] text-white shadow-md">
      <button aria-label={`Remove one ${name}`} onClick={onRemove} className={`flex size-10 items-center justify-center rounded-full ${press}`}>
        <Minus className="size-4" />
      </button>
      <span className="w-5 text-center text-sm font-semibold tabular-nums">{qty}</span>
      <button aria-label={`Add one ${name}`} onClick={onAdd} className={`flex size-10 items-center justify-center rounded-full ${press}`}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function Spice({ level }: { level: number }) {
  if (level <= 0) return null;
  return (
    <span title="Spicy" aria-label={`Spice level ${level} of 3`} className="flex text-(--d-accent-text)">
      {Array.from({ length: level }, (_, i) => (
        <Flame key={i} className="size-3" />
      ))}
    </span>
  );
}

/** Cover photo for the hero; a dark green gradient if the file is missing. */
function HeroCover() {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // If the file failed before the page was interactive, onError never fired: check once on mount.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  return (
    <>
      <div className="absolute inset-0 bg-gradient-to-br from-[#1B2F2A] to-[#33564c]" />
      {!failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={ref} src="/menu/cover.svg" alt="" onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />
    </>
  );
}

/** Restaurant logo (public/logo.png) in a white circle; a "P" monogram until the file exists. */
function Logo({ size }: { size: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-(--d-card) ${size}`}>
      {failed ? (
        <span className="font-heading text-2xl font-bold text-(--d-ink)">P</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/logo.png" alt="Parosa logo" onError={() => setFailed(true)} className="size-full object-cover" />
      )}
    </span>
  );
}

const trackText: Record<string, string> = { new: "Order received", preparing: "Being prepared", ready: "Ready to serve" };

/** "Track your order" pill: how a guest gets back to the progress page after "Order more". */
function TrackPill({ id, lifted }: { id: string; lifted: boolean }) {
  const order = useOrder(id);
  if (!order || order.status === "served") return null;
  return (
    <Link
      href={`/order/${id}`}
      className={`fixed inset-x-0 z-20 mx-auto flex h-12 w-[calc(100%-2rem)] max-w-[398px] items-center justify-between rounded-full border border-(--d-ink)/10 bg-(--d-card) pl-4 pr-3 shadow-lg transition-[bottom] duration-300 motion-reduce:transition-none ${
        lifted ? "bottom-24" : "bottom-4"
      } ${press}`}
    >
      <span className="flex items-center gap-2.5 text-sm">
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#B5502A] opacity-60 motion-reduce:animate-none" />
          <span className="relative inline-flex size-2.5 rounded-full bg-[#B5502A]" />
        </span>
        <span className="font-semibold">Your order</span>
        <span className="text-(--d-ink)/65">· {trackText[order.status]}</span>
      </span>
      <span className="text-sm font-semibold text-(--d-accent-text)">Track →</span>
    </Link>
  );
}

/** Same warm tint on every dish photo. */
const PhotoTint = () => <span aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl bg-[rgba(245,239,226,0.06)]" />;

/** Grid card: photo with prep-time pill and a + button on its corner. */
function ItemCard({ item, qty, minutes, onOpen, onAdd, onRemove }: { item: MenuItem; qty: number; minutes: number; onOpen: () => void; onAdd: () => void; onRemove: () => void }) {
  const customizable = !!item.options?.length; // needs choices first, so + opens the detail sheet
  return (
    <div className="flex h-full flex-col rounded-3xl bg-(--d-card) p-2 shadow-sm">
      <div className="relative shrink-0">
        <FoodPhoto item={item} className="aspect-[4/3] w-full rounded-2xl" />
        <PhotoTint />
        <button aria-label={`View ${item.name}`} onClick={onOpen} className="absolute inset-0 rounded-2xl" />
        <div className="absolute bottom-2 right-2">
          {customizable ? (
            <button
              aria-label={`Choose options for ${item.name}`}
              onClick={onOpen}
              className={`relative flex size-11 items-center justify-center rounded-full bg-[#B5502A] text-white shadow-md ${press}`}
            >
              <Plus className="size-5" />
              {qty > 0 && (
                <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-[#1B2F2A] text-[11px] font-bold tabular-nums">
                  {qty}
                </span>
              )}
            </button>
          ) : (
            <QtyControl name={item.name} qty={qty} onAdd={onAdd} onRemove={onRemove} />
          )}
        </div>
      </div>
      <button onClick={onOpen} className="flex flex-1 flex-col px-1.5 pb-1.5 pt-2.5 text-left">
        <span className="flex items-start gap-1.5">
          <span className="mt-0.5"><VegMark veg={item.veg} /></span>
          <span className="text-[15px] font-bold leading-tight">{item.name}</span>
        </span>
        <span className="mt-1 flex items-center gap-2 text-[11px] font-medium text-(--d-ink)/60">
          <span className="flex items-center gap-1">
            <Clock className="size-3" />
            {minutes} min
          </span>
          <Spice level={item.spice} />
        </span>
        <span className="mt-auto pt-2 text-[15px] font-bold">{inr(item.price)}</span>
      </button>
    </div>
  );
}

export function MenuView({ table, tableToken }: { table: number; tableToken: string }) {
  const router = useRouter();
  const minutesOf = usePrepMinutes();
  const { dark, toggle: toggleTheme } = useTheme();
  // One line per dish + choices: two Butter Chickens with different spice are two lines.
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [note, setNote] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [vegOnly, setVegOnly] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<Category | "Popular">("Popular");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailQty, setDetailQty] = useState(1);
  const [choices, setChoices] = useState<Record<string, string[]>>({}); // group id -> chosen ids
  // One id per cart: pressing "Place order" twice resolves to the same order.
  const requestId = useRef<string | null>(null);
  const placing = useRef(false);
  const scrollLock = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The 180px hero scrolls away; once it has, the slim 64px header takes its place. No layout shift.
  const [slim, setSlim] = useState(false);
  useEffect(() => {
    const onScroll = () => setSlim(window.scrollY >= HERO_H - SLIM_H);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /** Change one cart line by key. */
  const change = (key: string, d: number) =>
    setCart((c) => {
      const line = c[key];
      if (!line) return c;
      const next = { ...c };
      if (line.qty + d <= 0) delete next[key];
      else next[key] = { ...line, qty: line.qty + d };
      return next;
    });

  /** Add a dish with its choices; the same dish + choices joins the existing line. */
  const addLine = (menuId: string, options: string[], qty: number) =>
    setCart((c) => {
      const ids = checkOptions(menuId, options)?.ids ?? [];
      const key = lineKey(menuId, ids);
      return { ...c, [key]: { key, menuId, options: ids, qty: (c[key]?.qty ?? 0) + qty } };
    });

  const q = query.trim().toLowerCase();
  const matches = (i: MenuItem) =>
    (!vegOnly || i.veg) &&
    (!q || `${i.name} ${i.description}`.toLowerCase().includes(q));
  const sections = categories
    .map((c) => ({ category: c, items: menu.filter((i) => i.category === c && matches(i)) }))
    .filter((s) => s.items.length > 0);

  const popular = q ? [] : menu.filter((i) => i.isPopular && matches(i));
  const hasPopular = popular.length > 0;
  // Popular has its own chip; without it (searching) the first visible category takes over.
  const shownActive = active === "Popular" && !hasPopular ? sections[0]?.category : active;

  // Highlight the chip of the section currently on screen.
  useEffect(() => {
    const visible = new Set<string>();
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        if (scrollLock.current) return;
        const first = (["Popular", ...categories] as const).find((c) => visible.has(`sec-${c}`));
        if (first) setActive(first);
      },
      { rootMargin: "-150px 0px -60% 0px" },
    );
    (["Popular", ...categories] as const).forEach((c) => {
      const el = document.getElementById(`sec-${c}`);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [vegOnly, hasPopular, q]);

  const goTo = (c: Category | "Popular") => {
    setActive(c);
    const el = document.getElementById(`sec-${c}`);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (scrollLock.current) clearTimeout(scrollLock.current);
    scrollLock.current = setTimeout(() => (scrollLock.current = null), 800);
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const openDetail = (id: string) => {
    setDetailId(id);
    setDetailQty(1);
    const item = menuById.get(id);
    // Pick-one groups start on their default, add-ons start empty.
    setChoices(Object.fromEntries((item?.options ?? []).map((g) => [g.id, g.multi ? [] : [g.defaultId ?? g.choices[0].id]])));
    setDetailOpen(true);
  };

  const lastOrderId = useLastOrderId(tableToken);
  const cartLines = Object.values(cart);
  const count = cartLines.reduce((a, l) => a + l.qty, 0);
  const qtyOf = (menuId: string) => cartLines.filter((l) => l.menuId === menuId).reduce((a, l) => a + l.qty, 0);
  const { subtotal, gst, total } = billOf(cartLines);
  // Dishes are cooked side by side, so the order is ready when its slowest dish is. "Typical" is the menu's average.
  const cartMinutes = Math.max(0, ...cartLines.map((l) => { const m = menuById.get(l.menuId); return m ? minutesOf(m) : 0; }));
  const typicalWait = Math.max(5, Math.round(menu.reduce((n, m) => n + minutesOf(m), 0) / menu.length / 5) * 5);
  const detail = detailId ? menuById.get(detailId) : undefined;
  const chosenIds = Object.values(choices).flat();
  const detailUnit = detail ? unitPriceOf({ menuId: detail.id, qty: 1, options: chosenIds }) : 0;

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (placing.current || cartLines.length === 0) return;
    placing.current = true;
    setSubmitting(true);
    setError("");
    requestId.current ??= crypto.randomUUID();
    try {
      const id = await placeOrder({
        requestId: requestId.current,
        tableToken,
        items: cartLines.map((l) => ({ menuId: l.menuId, qty: l.qty, options: l.options })),
        note,
      });
      // The menu stays mounted behind the order page, so it must be tidy for "Order more":
      // close the drawer now, and empty the cart once the drawer has finished sliding away
      // (emptying it earlier made the drawer flash "Your cart is empty").
      setCartOpen(false);
      router.push(`/order/${id}`);
      setTimeout(() => {
        setCart({});
        setNote("");
        requestId.current = null;
        placing.current = false;
        setSubmitting(false);
      }, 500);
    } catch (e) {
      // Keep the same requestId so a retry can never create a second order.
      placing.current = false;
      setSubmitting(false);
      setError(e instanceof Error ? e.message : "Could not place order. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-(--d-bg) text-(--d-ink)">
      <div className="relative mx-auto min-h-screen w-full max-w-[430px] pb-32">
        {/* Hero */}
        <header className="relative h-[180px] overflow-hidden rounded-b-[24px] bg-[#1B2F2A] text-white">
          <HeroCover />
          <ThemeButton
            dark={dark}
            onToggle={toggleTheme}
            className={`absolute right-[3.75rem] top-3 flex size-11 items-center justify-center rounded-full bg-black/30 backdrop-blur hover:bg-black/40 ${press}`}
          />
          <button
            aria-label={searchOpen ? "Close search" : "Search menu"}
            onClick={() => {
              setSearchOpen((o) => !o);
              setQuery("");
            }}
            className={`absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-black/30 backdrop-blur hover:bg-black/40 ${press}`}
          >
            {searchOpen ? <X className="size-5" /> : <Search className="size-5" />}
          </button>
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-5 pb-4">
            <Logo size="size-14" />
            <div className="min-w-0">
              <h1 className="font-heading text-[26px] font-bold leading-tight">Parosa</h1>
              <p className="mt-0.5 text-xs text-white/80">Open till 11 PM · about {typicalWait} min · Table {table}</p>
            </div>
          </div>
        </header>

        {/* Slim header: takes over once the hero has scrolled away. */}
        <div
          inert={!slim}
          aria-hidden={!slim}
          className={`fixed inset-x-0 top-0 z-30 mx-auto flex h-16 w-full max-w-[430px] items-center justify-between rounded-b-[24px] bg-[#1B2F2A] pl-5 pr-3 text-[#F5EFE2] shadow-md transition-transform duration-200 motion-reduce:transition-none ${
            slim ? "translate-y-0" : "-translate-y-full"
          }`}
        >
          <div className="flex items-center gap-3">
            <Logo size="size-9" />
            <p className="font-heading text-xl font-bold tracking-tight">Parosa</p>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">Table {table}</span>
          </div>
          <div className="flex items-center">
          <ThemeButton dark={dark} onToggle={toggleTheme} className={`flex size-11 items-center justify-center rounded-full hover:bg-white/10 ${press}`} />
          <button
            aria-label={searchOpen ? "Close search" : "Search menu"}
            onClick={() => {
              setSearchOpen((o) => !o);
              setQuery("");
            }}
            className={`flex size-11 items-center justify-center rounded-full hover:bg-white/10 ${press}`}
          >
            {searchOpen ? <X className="size-5" /> : <Search className="size-5" />}
          </button>
          </div>
        </div>

        <div className="sticky top-16 z-10 bg-(--d-bg)/95 px-4 py-3 backdrop-blur">
          {searchOpen && (
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes"
              aria-label="Search dishes"
              className="mb-3 h-11 w-full rounded-full border border-(--d-ink)/15 bg-(--d-card) px-5 text-sm outline-none focus:border-[#B5502A]"
            />
          )}
          <div role="tablist" aria-label="Filters and categories" className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
            <button
              role="switch"
              aria-checked={vegOnly}
              onClick={() => setVegOnly((v) => !v)}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${press} ${
                vegOnly ? "border-[#2E7D32] bg-[#2E7D32] text-white" : "border-(--d-ink)/20 bg-(--d-card)"
              }`}
            >
              <span className={`size-2.5 rounded-full ${vegOnly ? "bg-(--d-card)" : "bg-[#2E7D32]"}`} />
              Veg only
            </button>
            {(hasPopular ? (["Popular", ...categories] as const) : categories).map((c) => (
              <button
                key={c}
                role="tab"
                aria-selected={shownActive === c}
                onClick={() => goTo(c)}
                className={`h-11 shrink-0 rounded-full px-5 text-sm font-semibold ${press} ${
                  shownActive === c ? "bg-(--d-pill) text-[#F5EFE2]" : "bg-(--d-hover) text-(--d-ink)/75"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {popular.length > 0 && (
          <section id="sec-Popular" className="scroll-mt-36 pt-4">
            <h2 className="px-4 pb-2 font-heading text-xl font-bold">Popular</h2>
            <ul className="flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
              {popular.map((item) => (
                <li key={item.id} className="w-[160px] shrink-0 snap-start">
                  <ItemCard item={item} qty={qtyOf(item.id)} minutes={minutesOf(item)} onOpen={() => openDetail(item.id)} onAdd={() => addLine(item.id, [], 1)} onRemove={() => change(item.id, -1)} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {sections.map(({ category, items }) => (
          <section key={category} id={`sec-${category}`} className="scroll-mt-36 pt-4">
            <h2 className="px-4 pb-2 font-heading text-xl font-bold">{category}</h2>
            <ul className="grid grid-cols-2 gap-3 px-4">
              {items.map((item) => (
                <li key={item.id}>
                  <ItemCard item={item} qty={qtyOf(item.id)} minutes={minutesOf(item)} onOpen={() => openDetail(item.id)} onAdd={() => addLine(item.id, [], 1)} onRemove={() => change(item.id, -1)} />
                </li>
              ))}
            </ul>
          </section>
        ))}

        {sections.length === 0 && (
          <p className="px-6 pt-16 text-center text-sm text-(--d-ink)/65">
            Nothing matches{q ? ` “${query.trim()}”` : ""}{vegOnly ? " in veg" : ""}. Try another search.
          </p>
        )}

        <p className="px-4 pb-2 pt-10 text-center text-xs text-(--d-ink)/45">Powered by Parosa</p>

        {lastOrderId && <TrackPill id={lastOrderId} lifted={count > 0} />}

        {/* Order bar: slides up on the first add. */}
        <div
          inert={count === 0}
          aria-hidden={count === 0}
          className={`fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[430px] p-4 transition-transform duration-300 ease-out motion-reduce:transition-none ${
            count === 0 ? "translate-y-[140%]" : "translate-y-0"
          }`}
        >
          <button
            onClick={() => setCartOpen(true)}
            className={`flex h-16 w-full items-center justify-between rounded-[28px] bg-[#1B2F2A] pl-6 pr-3 text-[#F5EFE2] shadow-xl ${press}`}
          >
            <span className="text-[15px] font-semibold">
              {count} {count === 1 ? "item" : "items"} · {inr(subtotal)}
            </span>
            <span className="flex h-11 items-center rounded-full bg-[#B5502A] px-6 text-sm font-semibold text-white">
              View order
            </span>
          </button>
        </div>

        {/* Item detail */}
        <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
          <SheetContent
            side="bottom"
            className="mx-auto max-h-[90vh] w-full max-w-[430px] gap-0 overflow-hidden rounded-t-[32px] border-0 bg-(--d-bg) p-0 text-(--d-ink)"
          >
            {detail && (
              <>
                <div className="relative shrink-0">
                  <FoodPhoto item={detail} className="aspect-[16/10] w-full" />
                  <span aria-hidden className="pointer-events-none absolute inset-0 bg-[rgba(245,239,226,0.06)]" />
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <SheetHeader className="px-6 pb-2 pt-5">
                    <div className="flex items-center gap-2">
                      <VegMark veg={detail.veg} />
                      <SheetTitle className="text-xl font-bold">{detail.name}</SheetTitle>
                    </div>
                    <SheetDescription className="text-sm leading-relaxed text-(--d-ink)/70">
                      {detail.description}
                    </SheetDescription>
                    <p className="flex items-center gap-3 text-lg font-bold">{inr(detail.price)}<span className="flex items-center gap-1 text-sm font-normal text-(--d-ink)/65"><Clock className="size-3.5" />{minutesOf(detail)} min</span></p>
                  </SheetHeader>

                  {(detail.options ?? []).map((g) => (
                    <fieldset key={g.id} className="mx-4 mb-3 rounded-3xl bg-(--d-card) p-4">
                      <legend className="sr-only">{g.label}</legend>
                      <div className="mb-1 flex items-center justify-between">
                        <p className="text-sm font-bold">{g.label}</p>
                        <span className="text-xs text-(--d-ink)/55">{g.multi ? "Optional" : "Choose 1"}</span>
                      </div>
                      {g.choices.map((c) => {
                        const on = (choices[g.id] ?? []).includes(c.id);
                        return (
                          <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                            <input
                              type={g.multi ? "checkbox" : "radio"}
                              name={`opt-${g.id}`}
                              checked={on}
                              onChange={() =>
                                setChoices((cur) => ({
                                  ...cur,
                                  [g.id]: g.multi ? (on ? cur[g.id].filter((x) => x !== c.id) : [...(cur[g.id] ?? []), c.id]) : [c.id],
                                }))
                              }
                              className="size-5 accent-[#B5502A]"
                            />
                            <span className="flex-1">{c.label}</span>
                            {c.price !== 0 && (
                              <span className="text-(--d-ink)/65">{c.price > 0 ? "+" : "−"}{inr(Math.abs(c.price))}</span>
                            )}
                          </label>
                        );
                      })}
                    </fieldset>
                  ))}
                </div>

                {/* Always visible at the bottom, the price follows the choices. */}
                <div className="flex shrink-0 items-center gap-3 border-t border-(--d-ink)/10 bg-(--d-soft) p-4">
                  <div className="flex h-14 items-center rounded-full bg-(--d-card) shadow-sm">
                    <button
                      aria-label="Decrease quantity"
                      disabled={detailQty <= 1}
                      onClick={() => setDetailQty((n) => Math.max(1, n - 1))}
                      className={`flex size-14 items-center justify-center rounded-full disabled:opacity-35 ${press}`}
                    >
                      <Minus className="size-4" />
                    </button>
                    <span className="w-6 text-center font-semibold tabular-nums">{detailQty}</span>
                    <button
                      aria-label="Increase quantity"
                      onClick={() => setDetailQty((n) => n + 1)}
                      className={`flex size-14 items-center justify-center rounded-full ${press}`}
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <Button
                    onClick={() => {
                      addLine(detail.id, chosenIds, detailQty);
                      setDetailOpen(false);
                    }}
                    className="h-14 flex-1 rounded-full bg-[#B5502A] text-base font-semibold text-white hover:bg-[#9d4423]"
                  >
                    Add to order · {inr(detailUnit * detailQty)}
                  </Button>
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>

        {/* Cart */}
        <Sheet open={cartOpen} onOpenChange={setCartOpen}>
          <SheetContent
            side="bottom"
            className="mx-auto max-h-[88vh] w-full max-w-[430px] gap-0 rounded-t-[32px] border-0 bg-(--d-bg) p-0 text-(--d-ink)"
          >
            <SheetHeader className="px-6 pb-3 pt-6">
              <SheetTitle className="font-heading text-2xl font-bold">Your cart</SheetTitle>
              <SheetDescription className="text-(--d-ink)/65">Parosa · Table {table}</SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-4">
              {cartLines.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <p className="text-lg font-semibold">Your cart is empty</p>
                  <p className="mt-1 text-sm text-(--d-ink)/65">Add something tasty from the menu.</p>
                  <Button
                    onClick={() => setCartOpen(false)}
                    className="mt-5 h-11 rounded-full bg-[#B5502A] px-8 text-sm font-semibold text-white hover:bg-[#9d4423]"
                  >
                    Browse menu
                  </Button>
                </div>
              ) : (
                <>
                  <ul className="space-y-2">
                    {cartLines.map((line) => {
                      const item = menuById.get(line.menuId)!;
                      const extras = optionLabels(line.menuId, line.options);
                      return (
                        <li key={line.key} className="flex items-center justify-between gap-3 rounded-3xl bg-(--d-card) p-3 pl-4">
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold">{item.name}</p>
                            {extras.length > 0 && <p className="text-xs leading-4 text-(--d-ink)/60">{extras.join(" · ")}</p>}
                            <p className="text-sm text-(--d-ink)/65">{inr(unitPriceOf(line) * line.qty)}</p>
                          </div>
                          <QtyControl name={item.name} qty={line.qty} onAdd={() => change(line.key, 1)} onRemove={() => change(line.key, -1)} />
                        </li>
                      );
                    })}
                  </ul>

                  <div className="rounded-3xl bg-(--d-card) p-4">
                    <label htmlFor="kitchen-note" className="text-sm font-semibold">
                      Note for the kitchen
                    </label>
                    <Textarea
                      id="kitchen-note"
                      value={note}
                      maxLength={NOTE_MAX}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Less spicy, no onions…"
                      className="mt-2 min-h-20 resize-none rounded-2xl border-(--d-ink)/15 bg-(--d-soft)/50"
                    />
                    <p className="mt-1 text-right text-xs text-(--d-ink)/55">
                      {note.length}/{NOTE_MAX}
                    </p>
                  </div>

                  <dl className="space-y-1.5 rounded-3xl bg-(--d-card) p-4 text-sm">
                    <div className="flex justify-between"><dt>Subtotal</dt><dd>{inr(subtotal)}</dd></div>
                    <div className="flex justify-between"><dt>GST (5%)</dt><dd>{inr(gst)}</dd></div>
                    <div className="flex justify-between border-t border-(--d-ink)/10 pt-2 text-base font-bold">
                      <dt>Total</dt><dd>{inr(total)}</dd>
                    </div>
                  </dl>
                </>
              )}
            </div>

            <div className="p-4 pt-2">
              {error && <p role="alert" className="mb-2 text-center text-sm font-medium text-red-700 dash-dark:text-red-300">{error}</p>}
              {cartLines.length > 0 && (
                <p className="mb-2 flex items-center justify-center gap-1.5 text-center text-sm text-(--d-ink)/70">
                  <Clock className="size-4" />
                  Ready in about <span className="font-semibold text-(--d-ink)">{cartMinutes} min</span>
                </p>
              )}
              <Button
                onClick={submit}
                disabled={cartLines.length === 0 || submitting}
                className="h-14 w-full rounded-full bg-[#B5502A] text-lg font-semibold text-white hover:bg-[#9d4423] disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-5 animate-spin motion-reduce:animate-none" />
                    Placing order…
                  </>
                ) : (
                  <>Place order{cartLines.length > 0 ? ` · ${inr(total)}` : ""}</>
                )}
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
