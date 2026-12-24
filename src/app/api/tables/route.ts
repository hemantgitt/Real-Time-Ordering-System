import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getStaff } from "@/lib/supabase/server";

export type ApiTable = { id: number; token: string; status: "free" | "occupied"; occupiedSince: number | null };

/** Staff only. The token is sent so staff can show a table's QR code. */
export async function GET() {
  if (!(await getStaff())) return NextResponse.json({ error: "Staff only" }, { status: 401 });
  const rows = await db.table.findMany({ orderBy: { id: "asc" } });
  const tables: ApiTable[] = rows.map((t) => ({
    id: t.id,
    token: t.token,
    status: t.status,
    occupiedSince: t.occupiedSince?.getTime() ?? null,
  }));
  return NextResponse.json(tables);
}
