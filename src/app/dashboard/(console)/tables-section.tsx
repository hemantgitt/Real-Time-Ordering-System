"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Clock, QrCode } from "lucide-react";
import { toast } from "@/components/toast";
import { Skeleton } from "@/components/ui/skeleton";
import { billOf, inr, subtotalOf } from "@/lib/pricing";
import { menuById, optionLabels } from "@/lib/menu";
import { clearTable, type StoredOrder, type TableInfo } from "@/lib/order-store";

// free = nobody seated, progress = seated and food on the way, occupied = seated, waiting for the bill.
type State = "free" | "progress" | "occupied";
const look: Record<State, { label: string; tile: string; dot: string }> = {
  free: { label: "Free", tile: "bg-(--d-card)", dot: "bg-emerald-500" },
  progress: { label: "Occupied", tile: "bg-(--d-card) ring-2 ring-[#B5502A]", dot: "bg-[#B5502A]" },
  occupied: { label: "Needs bill", tile: "bg-(--d-pill) text-[#F5EFE2]", dot: "bg-amber-400" },
};
const stage: Record<string, string> = { new: "New order", preparing: "Preparing", ready: "Ready to serve" };
const stageRank: Record<string, number> = { new: 3, preparing: 2, ready: 1 };

// Sample seating plan until tables have seats and zones in the database.
const SEATS = [2, 4, 4, 6, 2, 4, 4, 2, 6, 4, 4, 8];
const seatsOf = (id: number) => SEATS[(id - 1) % SEATS.length];
type Zone = "Indoor" | "Terrace";
const zoneOf = (id: number): Zone => (id <= 8 ? "Indoor" : "Terrace");
const LONG_STAY_MIN = 45;

// Table numbers use lining figures (Playfair's default numerals sit on different baselines).
const NUM = "[font-variant-numeric:lining-nums_tabular-nums]";

function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/30 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,380px)] -translate-x-1/2 -translate-y-1/2 rounded-[20px] bg-(--d-card) p-6 text-(--d-ink) shadow-xl transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0">
          <Dialog.Title className="font-heading text-xl font-bold">{title}</Dialog.Title>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The table's QR code with Download and Print. */
function QrDialog({ table, onClose }: { table: { id: number; token: string } | null; onClose: () => void }) {
  const [made, setMade] = useState<{ token: string; url: string } | null>(null);
  const png = made && made.token === table?.token ? made.url : ""; // never show another table's code
  useEffect(() => {
    if (!table) return;
    let live = true;
    import("qrcode").then(({ default: QR }) =>
      QR.toDataURL(`${window.location.origin}/m/${table.token}`, { margin: 1, width: 480, color: { dark: "#1B2F2A", light: "#FFFFFF" } }).then((u) => live && setMade({ token: table.token, url: u })),
    );
    return () => {
      live = false;
    };
  }, [table]);
  const id = table?.id;
  const print = () => {
    const w = window.open("", "_blank", "width=420,height=560");
    if (!w) return toast("Allow pop-ups to print", { tone: "error" });
    w.document.write(`<!doctype html><title>Table ${id} QR</title><body style="font-family:sans-serif;text-align:center;margin:24px"><h2 style="margin:0">Parosa</h2><img src="${png}" style="width:300px;margin:12px 0"/><h1 style="margin:0">Table ${id}</h1><p>Scan to see the menu and order</p></body>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 150);
  };
  return (
    <Modal open={!!table} onClose={onClose} title={`Table ${id ?? ""} QR code`}>
      <div className="mt-4 flex aspect-square items-center justify-center rounded-2xl bg-(--d-soft)">
        {png ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={png} alt={`QR code for table ${id}`} className="size-full rounded-2xl p-3" />
        ) : (
          <Skeleton className="size-full rounded-2xl" />
        )}
      </div>
      <div className="mt-5 flex gap-2">
        <a
          href={png}
          download={`table-${id}-qr.png`}
          aria-disabled={!png}
          className={`flex h-11 flex-1 items-center justify-center rounded-full border border-(--d-ink)/20 text-sm font-semibold hover:bg-(--d-soft) ${png ? "" : "pointer-events-none opacity-50"}`}
        >
          Download
        </a>
        <button onClick={print} disabled={!png} className="h-11 flex-1 rounded-full bg-[#B5502A] text-sm font-semibold text-white hover:bg-[#9d4423] disabled:opacity-50">
          Print
        </button>
      </div>
    </Modal>
  );
}

/** Opens a plain receipt for the table's current party and the browser's print dialog. */
function printBill(tableId: number, parties: StoredOrder[]) {
  // Same dish with the same choices is one line on the bill.
  const lines = new Map<string, { menuId: string; options: string[]; qty: number }>();
  for (const o of parties)
    for (const i of o.items) {
      const key = [i.menuId, ...(i.options ?? [])].join("|");
      const cur = lines.get(key);
      lines.set(key, { menuId: i.menuId, options: i.options ?? [], qty: (cur?.qty ?? 0) + i.qty });
    }
  const items = [...lines.values()].map((l) => {
    const extras = optionLabels(l.menuId, l.options);
    return {
      name: `${menuById.get(l.menuId)?.name ?? l.menuId}${extras.length ? ` (${extras.join(", ")})` : ""}`,
      qty: l.qty,
      amount: subtotalOf([l]),
    };
  });
  const { subtotal, gst, total } = billOf([...lines.values()]);
  const w = window.open("", "_blank", "width=380,height=600");
  if (!w) return toast("Allow pop-ups to print the bill", { tone: "error" });
  const row = (a: string, b: string, bold = false) =>
    `<tr${bold ? ' style="font-weight:bold;border-top:1px dashed #000"' : ""}><td>${a}</td><td style="text-align:right">${b}</td></tr>`;
  w.document.write(`<!doctype html><title>Bill · Table ${tableId}</title>
<body style="font:14px monospace;width:300px;margin:12px auto">
<img src="${window.location.origin}/logo.png" style="display:block;width:56px;margin:0 auto 6px"/><h2 style="text-align:center;margin:0">Parosa</h2>
<p style="text-align:center;margin:4px 0 12px">Table ${tableId} · ${new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
<table style="width:100%;border-collapse:collapse">
${items.map((i) => row(`${i.qty} × ${i.name}`, inr(i.amount))).join("")}
${row("Subtotal", inr(subtotal))}${row("GST (5%)", inr(gst))}${row("Total", inr(total), true)}
</table><p style="text-align:center;margin-top:16px">Thank you! Visit again.</p></body>`);
  w.document.close();
  w.focus();
  w.print();
}

export function TablesSection({ tables, orders, now }: { tables: TableInfo[] | null; orders: StoredOrder[]; now: number }) {
  const [busy, setBusy] = useState<number | null>(null);
  const [zone, setZone] = useState<"All" | Zone>("All");
  const [qrFor, setQrFor] = useState<{ id: number; token: string } | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const rows = (tables ?? []).map((t) => {
    const live = orders.filter((o) => o.table === t.id && o.status !== "served");
    const lead = [...live].sort((a, b) => stageRank[b.status] - stageRank[a.status])[0];
    const state: State = t.status === "free" ? "free" : live.length > 0 ? "progress" : "occupied";
    // The party's orders: everything placed since they sat down. The bill includes GST, like the guest sees.
    const party = orders.filter((o) => o.table === t.id && t.occupiedSince !== null && o.createdAt >= t.occupiedSince);
    const bill = party.reduce((s, o) => s + billOf(o.items).total, 0);
    const minutes = t.occupiedSince && now ? Math.max(0, Math.round((now - t.occupiedSince) / 60_000)) : null;
    return { ...t, state, live, lead, bill, minutes, party };
  });
  const count = (s: State) => rows.filter((r) => r.state === s).length;
  const shown = rows.filter((r) => zone === "All" || zoneOf(r.id) === zone);

  async function clear(id: number) {
    setBusy(id);
    const err = await clearTable(id);
    toast(err ?? `Table ${id} is free now`, { tone: err ? "error" : "info" });
    setBusy(null);
    setConfirmId(null);
  }

  if (tables === null)
    return (
      <div aria-busy="true" aria-label="Loading tables">
        <div className="mb-5 flex gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-9 w-28 rounded-full bg-(--d-card)" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[120px] rounded-3xl bg-(--d-card)" />
          ))}
        </div>
      </div>
    );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 md:gap-4">
        <ul className="flex flex-wrap gap-2">
          {(["free", "progress", "occupied"] as State[]).map((s) => (
            <li key={s} className="flex items-center gap-2 rounded-full bg-(--d-card) px-3.5 py-1.5 text-sm font-medium shadow-sm">
              <span className={`size-2.5 rounded-full ${look[s].dot}`} />
              {look[s].label}
              <span className="font-bold tabular-nums">{count(s)}</span>
            </li>
          ))}
        </ul>
        <div role="tablist" aria-label="Zone" className="flex gap-1 rounded-full bg-(--d-hover)/70 p-1">
          {(["All", "Indoor", "Terrace"] as const).map((z) => (
            <button
              key={z}
              role="tab"
              aria-selected={zone === z}
              onClick={() => setZone(z)}
              className={`h-8 rounded-full px-4 text-sm font-semibold ${zone === z ? "bg-(--d-pill) text-[#F5EFE2]" : "text-(--d-ink)/70 hover:bg-white/60"}`}
            >
              {z}
            </button>
          ))}
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
        {shown.map((t) => {
          if (t.state === "free")
            return (
              <li key={t.id} className="group relative flex h-[120px] flex-col justify-between rounded-3xl bg-(--d-card) p-4 shadow-sm">
                <div className="flex items-start justify-between">
                  <span className={`font-heading text-3xl font-bold ${NUM}`}>{t.id}</span>
                  <span aria-label="Free" title="Free" className="mt-2 size-2.5 rounded-full bg-emerald-500" />
                </div>
                <div className="text-xs leading-5 text-(--d-ink)/60">
                  <p>{seatsOf(t.id)} seats</p>
                  <p>{zoneOf(t.id)}</p>
                </div>
                <button
                  aria-label={`Show QR code for table ${t.id}`}
                  onClick={() => setQrFor({ id: t.id, token: t.token })}
                  className="absolute bottom-3 right-3 flex size-8 items-center justify-center rounded-full bg-(--d-soft) text-(--d-ink)/70 transition-opacity hover:bg-(--d-hover) focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                >
                  <QrCode className="size-4" />
                </button>
              </li>
            );

          const dark = t.state === "occupied";
          const long = (t.minutes ?? 0) > LONG_STAY_MIN;
          return (
            <li key={t.id} className={`flex min-h-44 flex-col justify-between rounded-3xl p-4 sm:p-5 shadow-sm ${look[t.state].tile}`}>
              <div className="flex items-start justify-between">
                <span className={`font-heading text-3xl font-bold ${NUM}`}>{t.id}</span>
                <span className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${dark ? "bg-white/15" : "bg-(--d-soft)"}`}>
                  <span className={`size-2 rounded-full ${look[t.state].dot}`} />
                  {look[t.state].label}
                </span>
              </div>

              {t.state === "progress" && (
                <div className="text-sm text-(--d-ink)/65">
                  <p className="flex items-center justify-between">
                    <span>
                      {stage[t.lead.status]} · {t.live.length} {t.live.length === 1 ? "order" : "orders"}
                    </span>
                    <span className="text-base font-bold text-(--d-ink)">{inr(t.bill)}</span>
                  </p>
                  {t.party.length > 0 && (
                    <button
                      onClick={() => printBill(t.id, t.party)}
                      className="mt-3 h-10 w-full rounded-full border border-(--d-ink)/20 text-sm font-semibold hover:bg-(--d-soft)"
                    >
                      Print bill
                    </button>
                  )}
                </div>
              )}

              {t.state === "occupied" && (
                <div className="text-sm text-[#F5EFE2]/70">
                  <p className={`flex items-center gap-1.5 ${long ? "font-semibold text-amber-400" : ""}`}>
                    {long && <Clock className="size-3.5" />}
                    {t.minutes !== null ? `Seated ${t.minutes} min` : "Seated"}
                  </p>
                  <p className="mt-0.5 flex items-center justify-between">
                    <span>Bill pending</span>
                    <span className="text-base font-bold text-[#F5EFE2]">{inr(t.bill)}</span>
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => printBill(t.id, t.party)}
                      disabled={t.party.length === 0}
                      className="h-10 flex-1 rounded-full border border-white/30 text-sm font-semibold text-[#F5EFE2] hover:bg-white/10 disabled:opacity-40"
                    >
                      Print bill
                    </button>
                    <button
                      onClick={() => setConfirmId(t.id)}
                      disabled={busy === t.id}
                      className="h-10 flex-1 rounded-full bg-[#B5502A] text-sm font-semibold text-white hover:bg-[#9d4423] disabled:opacity-60"
                    >
                      {busy === t.id ? "Clearing…" : "Clear table"}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <QrDialog table={qrFor} onClose={() => setQrFor(null)} />

      <Modal open={confirmId !== null} onClose={() => busy === null && setConfirmId(null)} title={`Clear Table ${confirmId ?? ""}?`}>
        <p className="mt-2 text-sm text-(--d-ink)/70">The bill will be marked as paid.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => setConfirmId(null)} disabled={busy !== null} className="h-11 rounded-full px-5 text-sm font-semibold text-(--d-ink)/70 hover:bg-(--d-soft)">
            Cancel
          </button>
          <button
            onClick={() => confirmId !== null && clear(confirmId)}
            disabled={busy !== null}
            className="h-11 rounded-full bg-[#B5502A] px-6 text-sm font-semibold text-white hover:bg-[#9d4423] disabled:opacity-60"
          >
            {busy !== null ? "Clearing…" : "Clear"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
