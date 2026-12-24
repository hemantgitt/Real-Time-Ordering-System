import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getStaff } from "@/lib/supabase/server";
import { QrCentre } from "./qr-centre";

export const metadata: Metadata = { title: "Parosa — Table QR codes" };

async function Centre() {
  // Per-request page: opt out of prerendering first, because the auth library reads the clock.
  await connection();
  if (!(await getStaff())) redirect("/login");
  const tables = await db.table.findMany({ orderBy: { id: "asc" }, select: { id: true, token: true } });
  return <QrCentre tables={tables} />;
}

export default function QrPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5EFE2]" />}>
      <Centre />
    </Suspense>
  );
}
