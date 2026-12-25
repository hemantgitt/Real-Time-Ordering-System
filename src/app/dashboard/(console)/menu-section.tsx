"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, Flame, Minus, Plus } from "lucide-react";
import { toast } from "@/components/toast";
import { setPrepMinutes, usePrepMinutes } from "@/lib/order-store";
import { FoodPhoto } from "@/components/food-photo";
import { VegMark } from "@/components/veg-mark";
import { categories, menu, type Category } from "@/lib/menu";
import { inr } from "@/lib/pricing";

/** Staff set how long a dish takes to serve. Guests see this time on the menu and on their order. */
function PrepTime({ id, minutes }: { id: string; minutes: number }) {
  // `draft` holds what staff are typing or tapping until it is saved; otherwise the saved time shows.
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function save(raw: string) {
    const n = Math.round(Number(raw));
    setDraft(null);
    if (!Number.isFinite(n) || n < 1 || n > 180) {
      toast("Enter a time between 1 and 180 minutes", { tone: "error" });
      return;
    }
    if (n === minutes) return;
    void setPrepMinutes(id, n).then((err) => err && toast(err, { tone: "error" }));
  }
  function step(d: number) {
    const n = Math.min(180, Math.max(1, (Number(draft ?? minutes) || minutes) + d));
    setDraft(String(n));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(String(n)), 500); // one save after a burst of taps
  }
  const btn = "flex size-7 items-center justify-center rounded-full bg-(--d-soft) text-(--d-ink) transition-all duration-150 hover:bg-(--d-hover) active:scale-90 motion-reduce:transition-none";
  return (
    <span className="flex items-center gap-1" title="Time to serve">
      <button type="button" aria-label="One minute less" onClick={() => step(-1)} className={btn}><Minus className="size-3.5" /></button>
      <input
        value={draft ?? String(minutes)}
        inputMode="numeric"
        aria-label="Minutes to serve"
        onFocus={() => setDraft(String(minutes))}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 3))}
        onBlur={() => {
          clearTimeout(timer.current);
          if (draft !== null) save(draft);
        }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="h-7 w-9 rounded-lg border border-(--d-border) bg-(--d-card) text-center text-sm font-semibold tabular-nums text-(--d-ink) outline-none focus:border-[#B5502A]"
      />
      <button type="button" aria-label="One minute more" onClick={() => step(1)} className={btn}><Plus className="size-3.5" /></button>
    </span>
  );
}

export function MenuSection() {
  const minutesOf = usePrepMinutes();
  const [filter, setFilter] = useState<Category | "All">("All");
  const items = menu.filter((i) => filter === "All" || i.category === filter);

  return (
    <div>
      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {(["All", ...categories] as const).map((c) => {
          const n = c === "All" ? menu.length : menu.filter((i) => i.category === c).length;
          return (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={`h-10 shrink-0 rounded-full px-5 text-sm font-semibold ${
                filter === c ? "bg-(--d-pill) text-[#F5EFE2]" : "bg-(--d-card) text-(--d-ink)/75 hover:bg-(--d-hover)"
              }`}
            >
              {c} <span className="ml-1 opacity-60">{n}</span>
            </button>
          );
        })}
      </div>

      <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => (
          <li key={item.id} className="rounded-3xl bg-(--d-card) p-3 shadow-sm">
            <FoodPhoto item={item} className="aspect-[4/3] w-full rounded-2xl" />
            <div className="px-1 pb-1 pt-3">
              <div className="flex items-start gap-2">
                <span className="mt-0.5">
                  <VegMark veg={item.veg} />
                </span>
                <h2 className="text-[15px] font-bold leading-tight">{item.name}</h2>
              </div>
              <p className="mt-1 line-clamp-2 min-h-8 text-xs leading-4 text-(--d-ink)/65">{item.description}</p>
              <div className="mt-3 border-t border-(--d-ink)/10 pt-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{inr(item.price)}</span>
                  <span className="flex items-center text-(--d-accent-text)" aria-label={`Spice ${item.spice} of 3`}>
                    {item.spice === 0 ? <span className="text-xs text-(--d-ink)/45">Mild</span> : Array.from({ length: item.spice }, (_, i) => <Flame key={i} className="size-3.5" />)}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-(--d-soft) px-2.5 py-1.5 text-xs text-(--d-ink)/70">
                  <span className="flex items-center gap-1.5 whitespace-nowrap font-medium"><Clock className="size-3.5 shrink-0" />Serve (min)</span>
                  <PrepTime id={item.id} minutes={minutesOf(item)} />
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
