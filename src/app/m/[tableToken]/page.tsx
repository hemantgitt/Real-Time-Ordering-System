import { Suspense } from "react";
import type { Metadata } from "next";
import { tableFromToken } from "@/lib/tables";
import { MenuView } from "./menu-view";

export const metadata: Metadata = { title: "Saffron Table — Menu" };

async function Menu({ params }: { params: Promise<{ tableToken: string }> }) {
  const { tableToken } = await params;
  const table = tableFromToken(tableToken);
  if (table === null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5EFE2] p-8 text-center text-[#1B2F2A]">
        <div>
          <h1 className="font-heading text-2xl font-bold">Saffron Table</h1>
          <p className="mt-2 text-sm">This table link isn&apos;t valid. Please scan the QR code on your table again.</p>
        </div>
      </main>
    );
  }
  return <MenuView table={table} />;
}

export default function MenuPage({ params }: { params: Promise<{ tableToken: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5EFE2]" />}>
      <Menu params={params} />
    </Suspense>
  );
}
