import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { listOrders, notifyChange, toApi } from "@/lib/orders-api";
import { getStaff } from "@/lib/supabase/server";

// Limits. A restaurant's guests share one wifi address, so the per-IP cap is generous.
const MAX_LINES = 30;
const MAX_QTY_PER_LINE = 20;
const MAX_QTY_TOTAL = 60;
const WINDOW_MS = 10 * 60_000;
const MAX_PER_TABLE = 6;
const MAX_PER_IP = 30;

const include = { items: true, tableRef: true } as const;

/** Only staff can list every order. Guests read their own order by id. */
export async function GET() {
  if (!(await getStaff())) return NextResponse.json({ error: "Staff only" }, { status: 401 });
  return NextResponse.json(await listOrders());
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const requestId = typeof body?.requestId === "string" && body.requestId.length <= 64 ? body.requestId : null;
  const tableToken = typeof body?.tableToken === "string" && body.tableToken.length <= 64 ? body.tableToken : null;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 200) : "";
  const lines: { menuId: string; qty: number }[] = Array.isArray(body?.items) ? body.items : [];

  if (!requestId || !tableToken || lines.length === 0 || lines.length > MAX_LINES)
    return NextResponse.json({ error: "Invalid order" }, { status: 400 });
  if (lines.some((l) => typeof l?.menuId !== "string" || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY_PER_LINE))
    return NextResponse.json({ error: "Invalid items" }, { status: 400 });
  if (lines.reduce((s, l) => s + l.qty, 0) > MAX_QTY_TOTAL)
    return NextResponse.json({ error: "Too many items in one order" }, { status: 400 });

  // The token decides the table. The browser never tells us a table number.
  const table = await db.table.findUnique({ where: { token: tableToken } });
  if (!table) return NextResponse.json({ error: "This table link is not valid" }, { status: 404 });

  // Same press twice -> same order (checked before the limits so retries always work).
  const existing = await db.order.findUnique({ where: { requestId }, include });
  if (existing) return NextResponse.json(toApi(existing, true));

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const ipHash = createHash("sha256").update(`${process.env.RATE_LIMIT_SALT ?? ""}${ip}`).digest("hex").slice(0, 32);
  const since = new Date(Date.now() - WINDOW_MS);
  const [byTable, byIp] = await Promise.all([
    db.order.count({ where: { table: table.id, createdAt: { gte: since } } }),
    db.order.count({ where: { ipHash, createdAt: { gte: since } } }),
  ]);
  if (byTable >= MAX_PER_TABLE || byIp >= MAX_PER_IP)
    return NextResponse.json(
      { error: "Too many orders right now. Please wait a few minutes or ask a staff member." },
      { status: 429, headers: { "Retry-After": "300" } },
    );

  // Prices always come from the database, never from the browser.
  const ids = [...new Set(lines.map((l) => l.menuId))];
  const menuItems = await db.menuItem.findMany({ where: { id: { in: ids }, available: true } });
  if (menuItems.length !== ids.length)
    return NextResponse.json({ error: "Some items are not available" }, { status: 400 });
  const price = new Map(menuItems.map((m) => [m.id, m.price]));

  const id = `ORD-${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => (b % 36).toString(36)).join("").toUpperCase()}`;
  try {
    // Placing an order seats the party: the table becomes occupied until staff clear it.
    const [created] = await db.$transaction([
      db.order.create({
        data: {
          id,
          requestId,
          table: table.id,
          ipHash,
          note: note || null,
          items: { create: lines.map((l) => ({ menuItemId: l.menuId, qty: l.qty, price: price.get(l.menuId)! })) },
        },
        include,
      }),
      db.table.update({
        where: { id: table.id },
        data: { status: "occupied", ...(table.status === "free" ? { occupiedSince: new Date() } : {}) },
      }),
    ]);
    await notifyChange();
    return NextResponse.json(toApi(created, true), { status: 201 });
  } catch {
    // A parallel request with the same requestId won the race.
    const again = await db.order.findUnique({ where: { requestId }, include });
    if (again) return NextResponse.json(toApi(again, true));
    return NextResponse.json({ error: "Could not place order" }, { status: 500 });
  }
}
