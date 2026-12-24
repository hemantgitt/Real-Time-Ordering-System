import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { getStaff } from "@/lib/supabase/server";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Saffron Table — Table QR codes" };

async function Sheet() {
  // Per-request page: opt out of prerendering first, because the auth library reads the clock.
  await connection();
  if (!(await getStaff())) redirect("/login");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${host}`;
  const tables = await db.table.findMany({ orderBy: { id: "asc" } });
  const codes = await Promise.all(
    tables.map(async (t) => ({
      table: t,
      url: `${origin}/m/${t.token}`,
      svg: await QRCode.toString(`${origin}/m/${t.token}`, { type: "svg", margin: 1, color: { dark: "#1B2F2A", light: "#FFFFFF" } }),
    })),
  );

  return (
    <main className="min-h-screen bg-[#F5EFE2] p-8 text-[#1B2F2A] print:bg-white print:p-0">
      <div className="mb-6 flex items-end justify-between print:hidden">
        <div>
          <h1 className="font-heading text-3xl font-bold">Table QR codes</h1>
          <p className="mt-1 text-sm text-[#1B2F2A]/65">
            Each code opens the menu for one table. Codes point to <span className="font-semibold">{origin}</span>.
          </p>
        </div>
        <div className="flex gap-3">
          <a href="/dashboard" className="flex h-11 items-center rounded-full bg-white px-5 text-sm font-semibold">
            Back to dashboard
          </a>
          <PrintButton />
        </div>
      </div>
      <ul className="grid grid-cols-4 gap-4 print:grid-cols-3">
        {codes.map(({ table, url, svg }) => (
          <li key={table.id} className="break-inside-avoid rounded-3xl bg-white p-5 text-center shadow-sm print:shadow-none print:ring-1 print:ring-black/20">
            <p className="font-heading text-xl font-bold">Saffron Table</p>
            <div className="mx-auto my-3 size-44" dangerouslySetInnerHTML={{ __html: svg }} />
            <p className="text-2xl font-bold">Table {table.id}</p>
            <p className="mt-1 text-xs text-[#1B2F2A]/55">Scan to see the menu and order</p>
            <p className="mt-2 break-all text-[10px] text-[#1B2F2A]/40 print:hidden">{url}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}

export default function QrPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5EFE2]" />}>
      <Sheet />
    </Suspense>
  );
}
