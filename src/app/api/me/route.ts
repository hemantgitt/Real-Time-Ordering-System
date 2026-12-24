import { NextResponse } from "next/server";
import { getStaff } from "@/lib/supabase/server";

export async function GET() {
  return (await getStaff()) ? NextResponse.json({ staff: true }) : NextResponse.json({ staff: false }, { status: 403 });
}
