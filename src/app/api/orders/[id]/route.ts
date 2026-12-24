import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders-api";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const order = await getOrder(id);
  return order ? NextResponse.json(order) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
