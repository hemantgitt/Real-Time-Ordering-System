import { Suspense } from "react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { db } from "@/lib/db";
import { BrandLogo } from "@/components/brand-logo";
import { MenuSkeleton } from "./menu-skeleton";
import { MenuView } from "./menu-view";

export const metadata: Metadata = { title: "Parosa — Menu" };

// A table's number and token do not change, so repeat visits (and "Order more") skip the database.
async function getTable(token: string) {
  "use cache";
  cacheLife("hours");
  return db.table.findUnique({ where: { token }, select: { id: true, token: true } });
}

async function Menu({ params }: { params: Promise<{ tableToken: string }> }) {
  const { tableToken } = await params;
  // The token decides the table; unknown tokens get the invalid screen.
  const table = await getTable(decodeURIComponent(tableToken));
  if (!table) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-(--d-bg) p-8 text-center text-(--d-ink)">
        <div>
          <BrandLogo className="mx-auto mb-3 size-16" />
          <h1 className="font-heading text-2xl font-bold">Parosa</h1>
          <p className="mt-2 text-sm">This table link isn&apos;t valid. Please scan the QR code on your table again.</p>
        </div>
      </main>
    );
  }
  return <MenuView table={table.id} tableToken={table.token} />;
}

export default function MenuPage({ params }: { params: Promise<{ tableToken: string }> }) {
  return (
    <>
      <Suspense fallback={<MenuSkeleton />}>
        <Menu params={params} />
      </Suspense>
    </>
  );
}
