import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { notifyChange } from "@/lib/orders-api";
import { getStaff } from "@/lib/supabase/server";

/** Staff sets how many minutes one dish takes to serve. */
export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getStaff())) return NextResponse.json({ error: "Staff only" }, { status: 401 });
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const minutes = body?.minutes;
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180)
    return NextResponse.json({ error: "Enter a time between 1 and 180 minutes" }, { status: 400 });

  const updated = await db.menuItem.updateMany({ where: { id }, data: { prepMinutes: minutes } });
  if (updated.count === 0) return NextResponse.json({ error: "Dish not found" }, { status: 404 });
  after(notifyChange); // open menus pick the new time up at once
  return NextResponse.json({ id, minutes });
}
