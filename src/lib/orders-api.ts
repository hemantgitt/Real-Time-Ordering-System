import { createClient } from "@supabase/supabase-js";
import { db } from "@/lib/db";

export type ApiOrder = {
  id: string;
  table: number;
  createdAt: number; // ms since epoch
  items: { menuId: string; qty: number; options?: string[] }[];
  note?: string;
  tableToken?: string; // only sent to the person looking at their own order
  status: "new" | "preparing" | "ready" | "served";
};

type OrderRow = {
  id: string;
  table: number;
  createdAt: Date;
  note: string | null;
  status: ApiOrder["status"];
  items: { menuItemId: string; qty: number; options: string[] }[];
};

/** Pass the table's token only when the person looking is the one who placed the order. */
export function toApi(o: OrderRow, tableToken?: string): ApiOrder {
  return {
    ...(tableToken ? { tableToken } : {}),
    id: o.id,
    table: o.table,
    createdAt: o.createdAt.getTime(),
    items: o.items.map((i) => ({ menuId: i.menuItemId, qty: i.qty, ...(i.options.length ? { options: i.options } : {}) })),
    note: o.note ?? undefined,
    status: o.status,
  };
}

/** Orders from the last 48 hours (today and yesterday, for the dashboard's comparison), oldest first. */
export async function listOrders(): Promise<ApiOrder[]> {
  const rows = await db.order.findMany({
    where: { createdAt: { gte: new Date(Date.now() - 48 * 3600_000) } },
    include: { items: true },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((o) => toApi(o));
}

export const getOrder = async (id: string) => {
  const o = await db.order.findUnique({ where: { id }, include: { items: true, tableRef: true } });
  return o ? toApi(o, o.tableRef.token) : null;
};

/**
 * Tell open pages that something changed so they refresh at once. The channel is
 * public and carries no data; pages re-read from the API. Polling is the fallback.
 */
export async function notifyChange() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  try {
    const sb = createClient(url, key);
    await sb.channel("orders").httpSend("changed", {});
  } catch {
    /* best effort */
  }
}
