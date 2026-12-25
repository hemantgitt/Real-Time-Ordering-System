"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";

export type OrderStatus = "new" | "preparing" | "ready" | "served";

export type StoredOrder = {
  id: string;
  table: number;
  tableToken?: string; // present on a single order, so "Order more" can go back to the right menu
  time: string; // display time the order was placed
  createdAt: number; // ms since epoch, used for "oldest first" and "Late"
  items: { menuId: string; qty: number; options?: string[] }[];
  note?: string;
  status: OrderStatus;
};

type ApiOrder = Omit<StoredOrder, "time">;

const NEXT: Record<OrderStatus, OrderStatus> = {
  new: "preparing",
  preparing: "ready",
  ready: "served",
  served: "served",
};
const POLL_MS = 8000; // fallback; Supabase broadcasts make updates instant

const clock = (ms: number) =>
  new Date(ms)
    .toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
    .toUpperCase();
const fromApi = (o: ApiOrder): StoredOrder => ({ ...o, time: clock(o.createdAt) });

// ---- refresh scheduling: poll + Supabase broadcast while anything is watching ----

const refreshers = new Set<() => Promise<void>>();
let timer: ReturnType<typeof setInterval> | undefined;
let sb: SupabaseClient | undefined;
let channel: RealtimeChannel | undefined;
let removeVisibility = () => {};

const refreshAll = () => void Promise.all([...refreshers].map((r) => r()));

function startWatching() {
  timer = setInterval(refreshAll, POLL_MS);
  const onVisible = () => document.visibilityState === "visible" && refreshAll();
  document.addEventListener("visibilitychange", onVisible);
  removeVisibility = () => document.removeEventListener("visibilitychange", onVisible);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    sb = createClient(url, key);
    channel = sb
      .channel("orders")
      .on("broadcast", { event: "changed" }, refreshAll)
      .subscribe();
  }
}

function stopWatching() {
  clearInterval(timer);
  removeVisibility();
  if (channel) void sb?.removeChannel(channel);
  channel = undefined;
  sb = undefined;
}

function watch(refresh: () => Promise<void>) {
  refreshers.add(refresh);
  if (refreshers.size === 1) startWatching();
  void refresh();
  return () => {
    refreshers.delete(refresh);
    if (refreshers.size === 0) stopWatching();
  };
}

// ---- all orders (staff dashboard) ----

let listCache: StoredOrder[] | null = null; // null until the first load
const listListeners = new Set<() => void>();
const emitList = () => listListeners.forEach((l) => l());

// While staff are moving orders along, a refresh that was already on its way may carry the
// old status. Applying it would flip the card back for a moment, so such results are dropped.
let mutationVersion = 0;
let mutationsInFlight = 0;

let listFetching = false;
async function refreshList() {
  if (listFetching) return;
  listFetching = true;
  const startedAt = mutationVersion;
  let stale = false;
  try {
    const res = await fetch("/api/orders", { cache: "no-store" });
    if (res.status === 401) {
      window.location.href = "/login"; // session ended
      return;
    }
    if (res.ok) {
      const fresh = ((await res.json()) as ApiOrder[]).map(fromApi);
      stale = mutationsInFlight > 0 || startedAt !== mutationVersion;
      if (!stale) {
        listCache = fresh;
        emitList();
      }
    }
  } catch {
    /* offline: keep what we have, try again on the next tick */
  } finally {
    listFetching = false;
  }
  if (stale) setTimeout(refreshList, 250); // read again once the change has settled
}

function subscribeList(cb: () => void) {
  listListeners.add(cb);
  const unwatch = watch(refreshList);
  return () => {
    listListeners.delete(cb);
    unwatch();
  };
}

/** All of the last 48 hours' orders, or null until they have loaded. Staff only. */
export function useOrders(): StoredOrder[] | null {
  return useSyncExternalStore(subscribeList, () => listCache, () => null);
}

// ---- one order (guest order page) ----

const oneCache = new Map<string, StoredOrder | null>(); // null = not found
const oneListeners = new Map<string, Set<() => void>>();
const emitOne = (id: string) => oneListeners.get(id)?.forEach((l) => l());

async function refreshOne(id: string) {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (res.ok) oneCache.set(id, fromApi((await res.json()) as ApiOrder));
    else if (res.status === 404) oneCache.set(id, null);
    else return;
    emitOne(id);
  } catch {
    /* offline: keep what we have */
  }
}

/** One order by id: undefined while loading, null if it does not exist. */
export function useOrder(id: string): StoredOrder | null | undefined {
  const subscribe = useCallback(
    (cb: () => void) => {
      let set = oneListeners.get(id);
      if (!set) oneListeners.set(id, (set = new Set()));
      set.add(cb);
      const unwatch = watch(() => refreshOne(id));
      return () => {
        set.delete(cb);
        unwatch();
      };
    },
    [id],
  );
  return useSyncExternalStore(subscribe, () => oneCache.get(id), () => undefined);
}

// ---- tables (staff dashboard) ----

export type TableInfo = { id: number; token: string; status: "free" | "occupied"; occupiedSince: number | null };

let tablesCache: TableInfo[] | null = null;
const tableListeners = new Set<() => void>();
const emitTables = () => tableListeners.forEach((l) => l());

let tablesFetching = false;
async function refreshTables() {
  if (tablesFetching) return;
  tablesFetching = true;
  try {
    const res = await fetch("/api/tables", { cache: "no-store" });
    if (res.status === 401) {
      window.location.href = "/login";
      return;
    }
    if (res.ok) {
      tablesCache = (await res.json()) as TableInfo[];
      emitTables();
    }
  } catch {
    /* offline: keep what we have */
  } finally {
    tablesFetching = false;
  }
}

function subscribeTables(cb: () => void) {
  tableListeners.add(cb);
  const unwatch = watch(refreshTables);
  return () => {
    tableListeners.delete(cb);
    unwatch();
  };
}

/** Every table with its status, or null until loaded. Staff only. */
export function useTables(): TableInfo[] | null {
  return useSyncExternalStore(subscribeTables, () => tablesCache, () => null);
}

/** Staff: the guests have paid and left. Returns an error message, or null on success. */
export async function clearTable(id: number): Promise<string | null> {
  const res = await fetch(`/api/tables/${id}/clear`, { method: "POST" });
  if (res.status === 401) window.location.href = "/login";
  void refreshTables();
  if (res.ok) return null;
  return (await res.json().catch(() => null))?.error ?? "Could not clear the table";
}

// ---- the guest's latest order, so the menu can link back to its progress ----

const lastKey = (tableToken: string) => `parosa:last-order:${tableToken}`;
const LAST_EVENT = "parosa:last-order";

function rememberOrder(tableToken: string, id: string) {
  try {
    localStorage.setItem(lastKey(tableToken), id);
    window.dispatchEvent(new Event(LAST_EVENT));
  } catch {
    /* storage blocked: the pill just will not show */
  }
}

/** Id of the order this phone placed most recently at this table, or null. */
export function useLastOrderId(tableToken: string): string | null {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(LAST_EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(LAST_EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => {
      try {
        return localStorage.getItem(lastKey(tableToken));
      } catch {
        return null;
      }
    },
    () => null,
  );
}

// ---- actions ----

export async function placeOrder(input: {
  requestId: string;
  tableToken: string;
  items: { menuId: string; qty: number; options?: string[] }[];
  note?: string;
}): Promise<string> {
  const res = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).catch(() => {
    // No signal. The same requestId is kept, so trying again can never create two orders.
    throw new Error("No internet connection. Please check your network and try again.");
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Could not place order");
  const order = fromApi((await res.json()) as ApiOrder);
  oneCache.set(order.id, order); // the order page can show it right away
  rememberOrder(input.tableToken, order.id);
  return order.id;
}

// Clicks on the same order are sent one after another, so two quick clicks can never overtake each other.
const advanceQueue = new Map<string, Promise<unknown>>();

export function advanceOrder(id: string) {
  const current = listCache?.find((o) => o.id === id);
  if (!current || current.status === "served") return;
  const from = current.status;

  mutationVersion++;
  mutationsInFlight++;
  listCache = listCache!.map((o) => (o.id === id ? { ...o, status: NEXT[from] } : o));
  emitList(); // the card moves at once

  const send = async () => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}/advance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from }),
      });
      if (res.status === 401) window.location.href = "/login";
    } catch {
      /* the refresh below shows the real status */
    } finally {
      mutationsInFlight--;
      if (mutationsInFlight === 0) void refreshList();
    }
  };
  advanceQueue.set(id, (advanceQueue.get(id) ?? Promise.resolve()).then(send));
}


// ---- prep times (minutes per dish, set by staff) ----

let prepCache: Record<string, number> | null = null; // null until loaded; menu.ts values are used until then
const prepListeners = new Set<() => void>();
const emitPrep = () => prepListeners.forEach((l) => l());

async function refreshPrep() {
  try {
    const res = await fetch("/api/prep-times", { cache: "no-store" });
    if (res.ok) {
      prepCache = (await res.json()) as Record<string, number>;
      emitPrep();
    }
  } catch {
    /* offline: keep what we have */
  }
}

function subscribePrep(cb: () => void) {
  prepListeners.add(cb);
  const unwatch = watch(refreshPrep);
  return () => {
    prepListeners.delete(cb);
    unwatch();
  };
}

/** A function that gives the minutes a dish takes: staff's time when loaded, the menu's default before that. */
export function usePrepMinutes(): (item: { id: string; prepMinutes: number }) => number {
  const times = useSyncExternalStore(subscribePrep, () => prepCache, () => null);
  return useCallback((item) => times?.[item.id] ?? item.prepMinutes, [times]);
}

/** Save one dish's time. The screen updates at once; returns an error message, or null when saved. */
export async function setPrepMinutes(id: string, minutes: number): Promise<string | null> {
  const before = prepCache;
  prepCache = { ...(prepCache ?? {}), [id]: minutes };
  emitPrep();
  try {
    const res = await fetch(`/api/prep-times/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ minutes }),
    });
    if (res.status === 401) {
      window.location.href = "/login";
      return null;
    }
    if (res.ok) return null;
    prepCache = before;
    emitPrep();
    return (await res.json().catch(() => null))?.error ?? "Could not save the time";
  } catch {
    prepCache = before;
    emitPrep();
    return "No internet connection. The time was not saved.";
  }
}
