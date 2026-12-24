"use client";

import { useState } from "react";
import { confirmToast, toast } from "@/components/toast";
import { Skeleton } from "@/components/ui/skeleton";
import { billOf, inr } from "@/lib/pricing";
import { clearTable, type StoredOrder, type TableInfo } from "@/lib/order-store";


type State = "free" | "progress" | "occupied";
const look: Record<State, { label: string; hint: string; tile: string; dot: string }> = {
  free: { label: "Free", hint: "Nobody is seated", tile: "bg-white", dot: "bg-emerald-500" },
  progress: { label: "In progress", hint: "Food is being made or served", tile: "bg-white ring-2 ring-[#B5502A]", dot: "bg-[#B5502A]" },
  occupied: { label: "Occupied", hint: "Guests are seated, billing not done", tile: "bg-[#1B2F2A] text-[#F5EFE2]", dot: "bg-amber-400" },
};
const stage: Record<string, string> = { new: "New order", preparing: "Preparing", ready: "Ready to serve" };
const stageRank: Record<string, number> = { new: 3, preparing: 2, ready: 1 };

export function TablesSection({ tables, orders, now }: { tables: TableInfo[] | null; orders: StoredOrder[]; now: number }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  const rows = (tables ?? []).map((t) => {
    const live = orders.filter((o) => o.table === t.id && o.status !== "served");
    const lead = [...live].sort((a, b) => stageRank[b.status] - stageRank[a.status])[0];
    const state: State = t.status === "free" ? "free" : live.length > 0 ? "progress" : "occupied";
    // The bill so far: every order this party has placed since they sat down.
    const bill = orders
      .filter((o) => o.table === t.id && t.occupiedSince !== null && o.createdAt >= t.occupiedSince)
      .reduce((s, o) => s + billOf(o.items).total, 0); // with GST, same as the guest sees
    const minutes = t.occupiedSince && now ? Math.max(0, Math.round((now - t.occupiedSince) / 60_000)) : null;
    return { ...t, state, live, lead, bill, minutes };
  });
  const count = (s: State) => rows.filter((r) => r.state === s).length;

  function clear(id: number) {
    confirmToast(`Billing done and guests left? Table ${id} will be marked Free.`, "Clear table", async () => {
      setBusy(id);
      const err = await clearTable(id);
      setError(err ?? "");
      toast(err ?? `Table ${id} is free now`, { tone: err ? "error" : "info" });
      setBusy(null);
    });
  }

  if (tables === null)
    return (
      <div aria-busy="true" aria-label="Loading tables">
        <div className="mb-5 grid grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-44 rounded-3xl bg-white" />
          ))}
        </div>
      </div>
    );

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <ul className="grid flex-1 grid-cols-3 gap-4">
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
        <a href="/dashboard/qr" className="ml-4 flex h-11 items-center rounded-full bg-white px-5 text-sm font-semibold shadow-sm hover:bg-[#E9DFC9]">
          Print table QR codes
        </a>
      </div>
      {error && (
        <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <ul className="grid grid-cols-4 gap-4">
        {rows.map((t) => {
          const dark = t.state === "occupied";
          const muted = dark ? "text-[#F5EFE2]/70" : "text-[#1B2F2A]/65";
          return (
            <li key={t.id} className={`flex min-h-44 flex-col justify-between rounded-3xl p-5 shadow-sm ${look[t.state].tile}`}>
              <div className="flex items-start justify-between">
                <span className="font-heading text-3xl font-bold">{t.id}</span>
                <span className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${dark ? "bg-white/15" : "bg-[#F5EFE2]"}`}>
                  <span className={`size-2 rounded-full ${look[t.state].dot}`} />
                  {look[t.state].label}
                </span>
              </div>

              <div className={`text-sm ${muted}`}>
                {t.state === "free" && <p>Available</p>}
                {t.state === "progress" && (
                  <p className="flex items-center justify-between">
                    <span>
                      {stage[t.lead.status]} · {t.live.length} {t.live.length === 1 ? "order" : "orders"}
                    </span>
                    <span className="text-base font-bold text-[#1B2F2A]">{inr(t.bill)}</span>
                  </p>
                )}
                {t.state === "occupied" && (
                  <>
                    <p className="flex items-center justify-between">
                      <span>{t.minutes !== null ? `Seated ${t.minutes} min` : "Seated"} · billing pending</span>
                      <span className="text-base font-bold text-[#F5EFE2]">{inr(t.bill)}</span>
                    </p>
                    <button
                      onClick={() => clear(t.id)}
                      disabled={busy === t.id}
                      className="mt-3 h-10 w-full rounded-full bg-[#B5502A] text-sm font-semibold text-white hover:bg-[#9d4423] disabled:opacity-60"
                    >
                      {busy === t.id ? "Clearing…" : "Clear table"}
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
