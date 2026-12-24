"use client";

import { useState } from "react";
import { Clock, Flame } from "lucide-react";
import { FoodPhoto } from "@/components/food-photo";
import { VegMark } from "@/components/veg-mark";
import { categories, menu, type Category } from "@/lib/menu";
import { inr } from "@/lib/pricing";

export function MenuSection() {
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
                filter === c ? "bg-[#1B2F2A] text-[#F5EFE2]" : "bg-white text-[#1B2F2A]/75 hover:bg-[#E9DFC9]"
              }`}
            >
              {c} <span className="ml-1 opacity-60">{n}</span>
            </button>
          );
        })}
      </div>

      <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => (
          <li key={item.id} className="rounded-3xl bg-white p-3 shadow-sm">
            <FoodPhoto item={item} className="aspect-[4/3] w-full rounded-2xl" />
            <div className="px-1 pb-1 pt-3">
              <div className="flex items-start gap-2">
                <span className="mt-0.5">
                  <VegMark veg={item.veg} />
                </span>
                <h2 className="text-[15px] font-bold leading-tight">{item.name}</h2>
              </div>
              <p className="mt-1 line-clamp-2 min-h-8 text-xs leading-4 text-[#1B2F2A]/65">{item.description}</p>
              <div className="mt-3 flex items-center justify-between border-t border-[#1B2F2A]/10 pt-3 text-sm">
                <span className="font-bold">{inr(item.price)}</span>
                <span className="flex items-center gap-3 text-xs text-[#1B2F2A]/65">
                  <span className="flex items-center gap-1">
                    <Clock className="size-3.5" />
                    {item.prepMinutes} min
                  </span>
                  <span className="flex items-center text-[#B5502A]" aria-label={`Spice ${item.spice} of 3`}>
                    {item.spice === 0 ? <span className="text-[#1B2F2A]/45">Mild</span> : Array.from({ length: item.spice }, (_, i) => <Flame key={i} className="size-3.5" />)}
                  </span>
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
