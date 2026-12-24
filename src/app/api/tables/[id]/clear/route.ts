import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { notifyChange } from "@/lib/orders-api";
import { getStaff } from "@/lib/supabase/server";

/** Staff clears a table after the guests have paid and left. */
export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getStaff())) return NextResponse.json({ error: "Staff only" }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid table" }, { status: 400 });

  const table = await db.table.findUnique({ where: { id } });
  if (!table) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Do not free a table whose food is still being made or waiting to be served.
  const open = await db.order.count({ where: { table: id, status: { not: "served" } } });
  if (open > 0) return NextResponse.json({ error: "This table still has orders in progress" }, { status: 409 });

  await db.table.update({ where: { id }, data: { status: "free", occupiedSince: null } });
  after(notifyChange);
  return NextResponse.json({ ok: true });
}
