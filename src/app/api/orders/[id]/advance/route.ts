import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { notifyChange, toApi } from "@/lib/orders-api";
import { getStaff } from "@/lib/supabase/server";

const NEXT = { new: "preparing", preparing: "ready", ready: "served", served: "served" } as const;
const STATUSES = Object.keys(NEXT);

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getStaff())) return NextResponse.json({ error: "Staff only" }, { status: 401 });
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const from = STATUSES.includes(body?.from) ? (body.from as keyof typeof NEXT) : null;

  // With `from`, the order only moves if it is still in the status the staff member saw, so a
  // double click (or two staff on two screens) moves it one step, not two.
  const moved = from
    ? await db.order.updateMany({ where: { id, status: from }, data: { status: NEXT[from] } })
    : null;
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!from) {
    const updated = await db.order.update({ where: { id }, data: { status: NEXT[order.status] }, include: { items: true } });
    after(notifyChange);
    return NextResponse.json(toApi(updated));
  }
  if (moved && moved.count > 0) after(notifyChange);
  return NextResponse.json(toApi(order));
}
