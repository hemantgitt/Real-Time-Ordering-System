import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { notifyChange, toApi } from "@/lib/orders-api";
import { getStaff } from "@/lib/supabase/server";

const NEXT = { new: "preparing", preparing: "ready", ready: "served", served: "served" } as const;

export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getStaff())) return NextResponse.json({ error: "Staff only" }, { status: 401 });
  const { id } = await ctx.params;
  const order = await db.order.findUnique({ where: { id } });
  if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const updated = await db.order.update({
    where: { id },
    data: { status: NEXT[order.status] },
    include: { items: true, tableRef: true },
  });
  await notifyChange();
  return NextResponse.json(toApi(updated));
}
