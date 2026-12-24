"use client";

import { seatedWithoutOrder } from "@/lib/orders";
import { menu } from "@/lib/menu";
import type { StoredOrder } from "@/lib/order-store";

const TABLE_COUNT = 12;
const byId = new Map(menu.map((m) => [m.id, m]));
const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

type State = "free" | "seated" | "new" | "preparing" | "ready";
const look: Record<State, { label: string; tile: string; dot: string }> = {
  free: { label: "Free", tile: "bg-white", dot: "bg-[#1B2F2A]/25" },
  seated: { label: "Seated", tile: "bg-white", dot: "bg-sky-500" },
  new: { label: "New order", tile: "bg-white ring-2 ring-[#B5502A]", dot: "bg-[#B5502A]" },
  preparing: { label: "Preparing", tile: "bg-white ring-2 ring-amber-400", dot: "bg-amber-500" },
  ready: { label: "Ready", tile: "bg-white ring-2 ring-emerald-500", dot: "bg-emerald-600" },
};
const rank: Record<string, number> = { new: 3, preparing: 2, ready: 1 };

export function TablesSection({ orders }: { orders: StoredOrder[] }) {
  const tables = Array.from({ length: TABLE_COUNT }, (_, i) => {
    const n = i + 1;
    const live = orders.filter((o) => o.table === n);
    // Show the stage that needs the most attention first.
    const lead = [...live].sort((a, b) => rank[b.status] - rank[a.status])[0];
    const state: State = lead ? (lead.status as State) : seatedWithoutOrder.includes(n) ? "seated" : "free";
    const total = live.reduce(
      (s, o) => s + o.items.reduce((t, i) => t + (byId.get(i.menuId)?.price ?? 0) * i.qty, 0),
      0,
    );
    return { n, state, live, total };
  });
  const count = (s: State) => tables.filter((t) => t.state === s).length;

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <a href="/dashboard/qr" className="flex h-10 items-center rounded-full bg-white px-5 text-sm font-semibold hover:bg-[#E9DFC9]">
          Print table QR codes
        </a>
      </div>
      <ul className="mb-5 grid grid-cols-5 gap-4">
        {(Object.keys(look) as State[]).map((s) => (
          <li key={s} className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-sm">
            <span className="flex items-center gap-2 text-sm font-medium">
              <span className={`size-2.5 rounded-full ${look[s].dot}`} />
              {look[s].label}
            </span>
            <span className="text-lg font-bold tabular-nums">{count(s)}</span>
          </li>
        ))}
      </ul>

      <ul className="grid grid-cols-4 gap-4">
        {tables.map((t) => (
          <li key={t.n} className={`flex h-40 flex-col justify-between rounded-3xl p-5 shadow-sm ${look[t.state].tile}`}>
            <div className="flex items-start justify-between">
              <span className="font-heading text-3xl font-bold">{t.n}</span>
              <span className="flex items-center gap-2 rounded-full bg-[#F5EFE2] px-3 py-1 text-xs font-semibold">
                <span className={`size-2 rounded-full ${look[t.state].dot}`} />
                {look[t.state].label}
              </span>
            </div>
            <div className="text-sm text-[#1B2F2A]/65">
              {t.live.length > 0 ? (
                <p className="flex items-center justify-between">
                  <span>
                    {t.live.length} {t.live.length === 1 ? "order" : "orders"}
                  </span>
                  <span className="text-base font-bold text-[#1B2F2A]">{inr(t.total)}</span>
                </p>
              ) : (
                <p>{t.state === "seated" ? "Guests seated, no order yet" : "Available"}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
