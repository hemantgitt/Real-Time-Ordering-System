"use client";

import { useSyncExternalStore } from "react";
import { sampleOrders } from "@/lib/orders";

export type OrderStatus = "new" | "preparing" | "ready" | "served";

export type StoredOrder = {
  id: string;
  requestId?: string; // lets a double-submitted order collapse into one
  table: number;
  time: string; // display time the order was placed
  createdAt: number; // ms since epoch, used for "oldest first" and "Late"
  items: { menuId: string; qty: number }[];
  note?: string;
  status: OrderStatus;
};

const KEY = "saffron-orders";
const NEXT: Record<OrderStatus, OrderStatus> = {
  new: "preparing",
  preparing: "ready",
  ready: "served",
  served: "served",
};

const listeners = new Set<() => void>();
let cacheRaw: string | null | undefined;
let cacheVal: StoredOrder[] = [];

const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();

/** First visit: seed the sample orders so the dashboard isn't empty. */
function seed(): StoredOrder[] {
  const now = Date.now();
  return sampleOrders.map((o) => ({
    id: o.id,
    table: o.table,
    time: o.time,
    createdAt: now - o.minutesAgo * 60_000,
    items: o.items,
    note: o.note,
    status: o.status,
  }));
}

function read(): StoredOrder[] {
  let raw = localStorage.getItem(KEY);
  if (raw === null) {
    raw = JSON.stringify(seed());
    localStorage.setItem(KEY, raw);
  }
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    try {
      cacheVal = JSON.parse(raw) as StoredOrder[];
    } catch {
      cacheVal = [];
    }
  }
  return cacheVal;
}

function write(orders: StoredOrder[]) {
  localStorage.setItem(KEY, JSON.stringify(orders));
  listeners.forEach((l) => l()); // same tab; other tabs get the "storage" event
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** All orders, or null until the browser has loaded them (server render). */
export function useOrders(): StoredOrder[] | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export function useOrder(id: string): StoredOrder | null | undefined {
  const orders = useOrders();
  if (orders === null) return undefined; // still loading
  return orders.find((o) => o.id === id) ?? null; // null = not found
}

export function placeOrder(input: {
  requestId: string;
  table: number;
  items: { menuId: string; qty: number }[];
  note?: string;
}): string {
  const orders = read();
  const existing = orders.find((o) => o.requestId === input.requestId);
  if (existing) return existing.id; // same press twice -> same order
  const now = Date.now();
  const id = `ORD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  write([
    ...orders,
    {
      id,
      requestId: input.requestId,
      table: input.table,
      time: clock(now),
      createdAt: now,
      items: input.items,
      note: input.note?.trim() || undefined,
      status: "new",
    },
  ]);
  return id;
}

export function advanceOrder(id: string) {
  write(read().map((o) => (o.id === id ? { ...o, status: NEXT[o.status] } : o)));
}
