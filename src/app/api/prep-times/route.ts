import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/** Minutes each dish takes to serve, set by staff. Public: guests see it on the menu. */
export async function GET() {
  const rows = await db.menuItem.findMany({ select: { id: true, prepMinutes: true } });
  return NextResponse.json(Object.fromEntries(rows.map((r) => [r.id, r.prepMinutes])), {
    headers: { "Cache-Control": "no-store" },
  });
}
