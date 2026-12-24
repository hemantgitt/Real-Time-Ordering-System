import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5EFE2] p-6 text-[#1B2F2A]">
      <div className="w-full max-w-sm rounded-[32px] bg-white p-8 text-center shadow-sm">
        <h1 className="font-heading text-4xl font-bold">Saffron Table</h1>
        <p className="mt-3 text-sm text-[#1B2F2A]/70">
          Dining here? Scan the QR code on your table to see the menu and order.
        </p>
        <Link
          href="/login"
          className="mt-8 flex h-12 items-center justify-center rounded-full border border-[#1B2F2A]/20 text-sm font-semibold hover:bg-[#F5EFE2]"
        >
          Staff login
        </Link>
      </div>
    </main>
  );
}
