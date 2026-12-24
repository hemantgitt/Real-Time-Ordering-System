"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Flame, Minus, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { categories, menu, type Category, type MenuItem } from "@/lib/menu";
import { placeOrder } from "@/lib/order-store";

const inr = (n: number) =>
  `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })}`;

const NOTE_MAX = 200;
const GST_RATE = 0.05;
const byId = new Map(menu.map((m) => [m.id, m]));

// Press feedback; turned off by the reduced-motion setting.
const press =
  "transition-transform duration-150 active:scale-90 motion-reduce:transition-none motion-reduce:active:scale-100";

function VegMark({ veg }: { veg: boolean }) {
  const c = veg ? "#2E7D32" : "#B3261E";
  return (
    <span
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
      className="inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px]"
      style={{ borderColor: c }}
    >
      <span className="size-2 rounded-full" style={{ background: c }} />
    </span>
  );
}

/** Photo, or a cream tile with the item's first letter if it is missing. */
function Photo({ item, className }: { item: MenuItem; className: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`shrink-0 overflow-hidden bg-[#E9DFC9] ${className}`}>
      {failed || !item.image ? (
        <div className="flex size-full items-center justify-center bg-[#F5EFE2] text-4xl font-bold text-[#1B2F2A]/45">
          {item.name.charAt(0)}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      )}
    </div>
  );
}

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
    <span aria-label={`Spice level ${level} of 3`} className="flex text-[#B5502A]">
      {Array.from({ length: level }, (_, i) => (
        <Flame key={i} className="size-3.5" />
      ))}
    </span>
  );
}

/** Grid card: photo with prep-time pill and a + button on its corner. */
function ItemCard({ item, qty, onOpen, onAdd, onRemove }: { item: MenuItem; qty: number; onOpen: () => void; onAdd: () => void; onRemove: () => void }) {
  return (
    <div className="flex h-full flex-col rounded-3xl bg-white p-2 shadow-sm">
      <div className="relative">
        <Photo item={item} className="aspect-[4/3] w-full rounded-2xl" />
        <button aria-label={`View ${item.name}`} onClick={onOpen} className="absolute inset-0 rounded-2xl" />
        <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[11px] font-semibold">
          <Clock className="size-3" />
          {item.prepMinutes} min
        </span>
        <div className="absolute bottom-2 right-2">
          <QtyControl name={item.name} qty={qty} onAdd={onAdd} onRemove={onRemove} />
        </div>
      </div>
      <button onClick={onOpen} className="flex flex-1 flex-col px-1.5 pb-1.5 pt-2.5 text-left">
        <span className="flex items-start gap-1.5">
          <span className="mt-0.5"><VegMark veg={item.veg} /></span>
          <span className="text-[15px] font-bold leading-tight">{item.name}</span>
        </span>
        <span className="mt-1 line-clamp-2 min-h-8 text-xs leading-4 text-[#1B2F2A]/65">{item.description}</span>
        <span className="mt-auto flex items-center gap-2 pt-2">
          <span className="text-[15px] font-bold">{inr(item.price)}</span>
          <Spice level={item.spice} />
        </span>
      </button>
    </div>
  );
}

export function MenuView({ table, tableToken }: { table: number; tableToken: string }) {
  const router = useRouter();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [vegOnly, setVegOnly] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<Category>(categories[0]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailQty, setDetailQty] = useState(1);
  // One id per cart: pressing "Place order" twice resolves to the same order.
  const requestId = useRef<string | null>(null);
  const placing = useRef(false);
  const scrollLock = useRef<ReturnType<typeof setTimeout> | null>(null);

  const change = (id: string, d: number) =>
    setCart((c) => {
      const q = (c[id] ?? 0) + d;
      const next = { ...c };
      if (q <= 0) delete next[id];
      else next[id] = q;
      return next;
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
        const first = categories.find((c) => visible.has(`sec-${c}`));
        if (first) setActive(first);
      },
      { rootMargin: "-90px 0px -60% 0px" },
    );
    categories.forEach((c) => {
      const el = document.getElementById(`sec-${c}`);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [vegOnly, hasPopular, q]);

  const goTo = (c: Category) => {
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
    setDetailOpen(true);
  };

  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const subtotal = menu.reduce((s, i) => s + i.price * (cart[i.id] ?? 0), 0);
  const gst = Math.round(subtotal * GST_RATE * 100) / 100;
  const total = subtotal + gst;
  const cartItems = menu.filter((i) => cart[i.id]);
  const detail = detailId ? byId.get(detailId) : undefined;

  const [error, setError] = useState("");

  const submit = async () => {
    if (placing.current || cartItems.length === 0) return;
    placing.current = true;
    setError("");
    requestId.current ??= crypto.randomUUID();
    try {
      const id = await placeOrder({
        requestId: requestId.current,
        tableToken,
        items: cartItems.map((i) => ({ menuId: i.id, qty: cart[i.id] })),
        note,
      });
      // The menu page can stay mounted behind the order page, so reset it for the next order.
      setCart({});
      setNote("");
      setCartOpen(false);
      requestId.current = null;
      router.push(`/order/${id}`);
      setTimeout(() => (placing.current = false), 1500); // cart is empty by then, so a double press can't repeat
    } catch (e) {
      // Keep the same requestId so a retry can never create a second order.
      placing.current = false;
      setError(e instanceof Error ? e.message : "Could not place order. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EFE2] text-[#1B2F2A]">
      <div className="relative mx-auto min-h-screen w-full max-w-[430px] pb-32">
        <header className="flex h-16 items-center justify-between rounded-b-[24px] bg-[#1B2F2A] pl-5 pr-3 text-[#F5EFE2]">
          <div className="flex items-center gap-3">
            <h1 className="font-heading text-xl font-bold tracking-tight">Saffron Table</h1>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">Table {table}</span>
          </div>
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
        </header>

        {searchOpen && (
          <div className="px-4 pt-3">
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes"
              aria-label="Search dishes"
              className="h-11 w-full rounded-full border border-[#1B2F2A]/15 bg-white px-5 text-sm outline-none focus:border-[#B5502A]"
            />
          </div>
        )}

        <div className="sticky top-0 z-10 bg-[#F5EFE2]/95 px-4 py-3 backdrop-blur">
          <div role="tablist" aria-label="Filters and categories" className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
            <button
              role="switch"
              aria-checked={vegOnly}
              onClick={() => setVegOnly((v) => !v)}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${press} ${
                vegOnly ? "border-[#2E7D32] bg-[#2E7D32] text-white" : "border-[#1B2F2A]/20 bg-white"
              }`}
            >
              <span className={`size-2.5 rounded-full ${vegOnly ? "bg-white" : "bg-[#2E7D32]"}`} />
              Veg only
            </button>
            {categories.map((c) => (
              <button
                key={c}
                role="tab"
                aria-selected={active === c}
                onClick={() => goTo(c)}
                className={`h-11 shrink-0 rounded-full px-5 text-sm font-semibold ${press} ${
                  active === c ? "bg-[#1B2F2A] text-[#F5EFE2]" : "bg-[#E9DFC9] text-[#1B2F2A]/75"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {popular.length > 0 && (
          <section>
            <h2 className="px-4 pb-2 font-heading text-xl font-bold">Popular</h2>
            <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
              {popular.map((item) => (
                <li key={item.id} className="w-[172px] shrink-0 snap-start">
                  <ItemCard item={item} qty={cart[item.id] ?? 0} onOpen={() => openDetail(item.id)} onAdd={() => change(item.id, 1)} onRemove={() => change(item.id, -1)} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {sections.map(({ category, items }) => (
          <section key={category} id={`sec-${category}`} className="scroll-mt-20 pt-4">
            <h2 className="px-4 pb-2 font-heading text-xl font-bold">{category}</h2>
            <ul className="grid grid-cols-2 gap-3 px-4">
              {items.map((item) => (
                <li key={item.id}>
                  <ItemCard item={item} qty={cart[item.id] ?? 0} onOpen={() => openDetail(item.id)} onAdd={() => change(item.id, 1)} onRemove={() => change(item.id, -1)} />
                </li>
              ))}
            </ul>
          </section>
        ))}

        {sections.length === 0 && (
          <p className="px-6 pt-16 text-center text-sm text-[#1B2F2A]/65">
            Nothing matches{q ? ` “${query.trim()}”` : ""}{vegOnly ? " in veg" : ""}. Try another search.
          </p>
        )}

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
            className="mx-auto max-h-[90vh] w-full max-w-[430px] gap-0 overflow-hidden rounded-t-[32px] border-0 bg-[#F5EFE2] p-0 text-[#1B2F2A]"
          >
            {detail && (
              <>
                <Photo item={detail} className="h-56 w-full" />
                <SheetHeader className="px-6 pb-2 pt-5">
                  <div className="flex items-center gap-2">
                    <VegMark veg={detail.veg} />
                    <SheetTitle className="text-xl font-bold">{detail.name}</SheetTitle>
                  </div>
                  <SheetDescription className="text-sm leading-relaxed text-[#1B2F2A]/70">
                    {detail.description}
                  </SheetDescription>
                  <p className="flex items-center gap-3 text-lg font-bold">{inr(detail.price)}<span className="flex items-center gap-1 text-sm font-normal text-[#1B2F2A]/65"><Clock className="size-3.5" />{detail.prepMinutes} min</span></p>
                </SheetHeader>
                <div className="flex items-center gap-3 p-4 pt-3">
                  <div className="flex h-14 items-center rounded-full bg-white shadow-sm">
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
                      change(detail.id, detailQty);
                      setDetailOpen(false);
                    }}
                    className="h-14 flex-1 rounded-full bg-[#B5502A] text-base font-semibold text-white hover:bg-[#9d4423]"
                  >
                    Add to order · {inr(detail.price * detailQty)}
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
            className="mx-auto max-h-[88vh] w-full max-w-[430px] gap-0 rounded-t-[32px] border-0 bg-[#F5EFE2] p-0 text-[#1B2F2A]"
          >
            <SheetHeader className="px-6 pb-3 pt-6">
              <SheetTitle className="font-heading text-2xl font-bold">Your cart</SheetTitle>
              <SheetDescription className="text-[#1B2F2A]/65">Saffron Table · Table {table}</SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-4">
              {cartItems.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <p className="text-lg font-semibold">Your cart is empty</p>
                  <p className="mt-1 text-sm text-[#1B2F2A]/65">Add something tasty from the menu.</p>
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
                    {cartItems.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 rounded-3xl bg-white p-3 pl-4">
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-semibold">{item.name}</p>
                          <p className="text-sm text-[#1B2F2A]/65">{inr(item.price * cart[item.id])}</p>
                        </div>
                        <QtyControl name={item.name} qty={cart[item.id]} onAdd={() => change(item.id, 1)} onRemove={() => change(item.id, -1)} />
                      </li>
                    ))}
                  </ul>

                  <div className="rounded-3xl bg-white p-4">
                    <label htmlFor="kitchen-note" className="text-sm font-semibold">
                      Note for the kitchen
                    </label>
                    <Textarea
                      id="kitchen-note"
                      value={note}
                      maxLength={NOTE_MAX}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Less spicy, no onions…"
                      className="mt-2 min-h-20 resize-none rounded-2xl border-[#1B2F2A]/15 bg-[#F5EFE2]/50"
                    />
                    <p className="mt-1 text-right text-xs text-[#1B2F2A]/55">
                      {note.length}/{NOTE_MAX}
                    </p>
                  </div>

                  <dl className="space-y-1.5 rounded-3xl bg-white p-4 text-sm">
                    <div className="flex justify-between"><dt>Subtotal</dt><dd>{inr(subtotal)}</dd></div>
                    <div className="flex justify-between"><dt>GST (5%)</dt><dd>{inr(gst)}</dd></div>
                    <div className="flex justify-between border-t border-[#1B2F2A]/10 pt-2 text-base font-bold">
                      <dt>Total</dt><dd>{inr(total)}</dd>
                    </div>
                  </dl>
                </>
              )}
            </div>

            <div className="p-4 pt-2">
              {error && <p role="alert" className="mb-2 text-center text-sm font-medium text-red-700">{error}</p>}
              <Button
                onClick={submit}
                disabled={cartItems.length === 0}
                className="h-14 w-full rounded-full bg-[#B5502A] text-lg font-semibold text-white hover:bg-[#9d4423] disabled:opacity-50"
              >
                Place order{cartItems.length > 0 ? ` · ${inr(total)}` : ""}
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
