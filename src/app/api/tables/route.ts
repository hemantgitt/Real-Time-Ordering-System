import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getStaff } from "@/lib/supabase/server";

export type ApiTable = { id: number; status: "free" | "occupied"; occupiedSince: number | null };

/** Staff only. Tokens are never sent here. */
export async function GET() {
  if (!(await getStaff())) return NextResponse.json({ error: "Staff only" }, { status: 401 });
  const rows = await db.table.findMany({ orderBy: { id: "asc" } });
  const tables: ApiTable[] = rows.map((t) => ({
    id: t.id,
    status: t.status,
    occupiedSince: t.occupiedSince?.getTime() ?? null,
  }));
  return NextResponse.json(tables);
}
