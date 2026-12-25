"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronDown, Copy, Download, Printer } from "lucide-react";
import { QrGuide } from "./qr-guide";
import { toast } from "@/components/toast";
import { Skeleton } from "@/components/ui/skeleton";

type Table = { id: number; token: string };

const RESTAURANT = "Parosa";
const GREEN = "#1B2F2A";
const CREAM = "#F5EFE2";
const NUM = "[font-variant-numeric:lining-nums_tabular-nums]";

// Base address: the live site if it is set, otherwise wherever this page is open.
const noop = () => () => {};
const useBaseUrl = () =>
  useSyncExternalStore(noop, () => (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, ""), () => "");

/** Logo shared by every code: public/logo.png, or a "P" monogram when there is no file. */
let logoPromise: Promise<HTMLImageElement | null> | undefined;
const loadLogo = () =>
  (logoPromise ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/logo.png";
  }));

/** QR (error correction H, 4-module quiet zone, dark green on cream) with a small round logo in the middle. */
async function makeQr(url: string): Promise<string> {
  const { default: QR } = await import("qrcode");
  const canvas = document.createElement("canvas");
  await QR.toCanvas(canvas, url, { errorCorrectionLevel: "H", margin: 4, width: 720, color: { dark: GREEN, light: CREAM } });
  const ctx = canvas.getContext("2d")!;
  const w = canvas.width;
  const d = w * 0.16; // under 18% of the code's width
  const c = w / 2;
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.arc(c, c, d / 2 + 6, 0, Math.PI * 2);
  ctx.fill();
  const logo = await loadLogo();
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, d / 2, 0, Math.PI * 2);
  ctx.clip();
  if (logo) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(c - d / 2, c - d / 2, d, d);
    ctx.drawImage(logo, c - d * 0.4, c - d * 0.4, d * 0.8, d * 0.8);
  } else {
    ctx.fillStyle = GREEN;
    ctx.fillRect(c - d / 2, c - d / 2, d, d);
    ctx.fillStyle = CREAM;
    ctx.font = `bold ${d * 0.62}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(RESTAURANT.charAt(0), c, c + d * 0.03);
  }
  ctx.restore();
  return canvas.toDataURL("image/png");
}

function TentCard({ table, base }: { table: Table; base: string }) {
  const url = `${base}/m/${table.token}`;
  const [made, setMade] = useState<{ url: string; png: string } | null>(null);
  useEffect(() => {
    if (!base) return;
    let live = true;
    makeQr(url).then((png) => live && setMade({ url, png }));
    return () => {
      live = false;
    };
  }, [url, base]);
  const png = made?.url === url ? made.png : "";

  return (
    <li className="qr-wrap group relative" data-table={table.id} style={{ containerType: "inline-size" }}>
      <i className="qr-mark qr-tl" /><i className="qr-mark qr-tr" /><i className="qr-mark qr-bl" /><i className="qr-mark qr-br" />
      <article
        className="qr-card relative flex aspect-[3/4] w-full flex-col items-center justify-between gap-[2cqw] rounded-3xl bg-[#1B2F2A] p-[7cqw] text-center text-[#F5EFE2] shadow-[0_8px_24px_rgba(27,47,42,0.25)]"
        style={{ breakInside: "avoid" }}
      >
        <header className="flex w-full flex-col items-center">
          <span className="flex size-[15cqw] items-center justify-center overflow-hidden rounded-full bg-[#F5EFE2]">
            <Logo />
          </span>
          <p className="mt-[2cqw] font-heading text-[6.5cqw] font-bold leading-tight">{RESTAURANT}</p>
          <span className="mt-[1.6cqw] h-px w-[38cqw] bg-[#B5502A]" />
        </header>

        <div className="w-[72cqw] rounded-[5cqw] bg-[#F5EFE2] p-[4.8cqw]">
          {png ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={png} alt={`QR code for table ${table.id}`} className="block w-full" />
          ) : (
            <div className="aspect-square w-full animate-pulse rounded-[2cqw] bg-[#1B2F2A]/10" />
          )}
        </div>

        <div className="flex flex-col items-center">
          <p className="font-heading text-[9cqw] font-bold leading-none">Scan to order</p>
          <span className={`mt-[2.2cqw] rounded-full bg-[#B5502A] px-[4.8cqw] py-[1.8cqw] text-[4.2cqw] font-semibold leading-none text-white ${NUM}`}>
            Table {table.id}
          </span>
          <p className="mt-[2cqw] text-[3.5cqw] text-[#F5EFE2]/65">No app needed. Opens in your browser.</p>
        </div>

        <footer className="w-full">
          <p className="text-[2.7cqw] text-[#F5EFE2]/45">Powered by Parosa</p>
        </footer>

      </article>
    </li>
  );
}

function Logo() {
  // The image is only drawn once it has loaded, so a missing file never shows a broken-image icon.
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let live = true;
    loadLogo().then((img) => live && setLogo(img));
    return () => {
      live = false;
    };
  }, []);
  return logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo.src} alt="" className="size-full object-cover" />
  ) : (
    <span className="font-heading text-[8cqw] font-bold text-[#1B2F2A]">{RESTAURANT.charAt(0)}</span>
  );
}

export function QrCentre({ tables: loaded }: { tables: Table[] | null }) {
  const tables = loaded ?? [];
  const base = useBaseUrl();
  const [only, setOnly] = useState<number | null>(null); // printing one card (A6) instead of all (A4, 4 per page)

  const print = (id: number | null) => {
    setOnly(id);
    const reset = () => {
      setOnly(null);
      window.removeEventListener("afterprint", reset);
    };
    window.addEventListener("afterprint", reset);
    setTimeout(() => window.print(), 80); // let the page size rule apply first
  };

  // The toolbar acts on the table picked in the list.
  const [pick, setPick] = useState(tables[0]?.id ?? 1);
  const picked = tables.find((t) => t.id === pick);
  const linkOf = (t: Table) => `${base}/m/${t.token}`;
  const copy = async () => {
    if (!picked) return;
    try {
      await navigator.clipboard.writeText(linkOf(picked));
      toast(`Link for Table ${picked.id} copied`);
    } catch {
      toast("Could not copy the link", { tone: "error" });
    }
  };
  const download = async () => {
    if (!picked) return;
    const a = document.createElement("a");
    a.href = await makeQr(linkOf(picked));
    a.download = `table-${picked.id}-qr.png`;
    a.click();
  };
  const tool = "flex h-10 items-center gap-2 rounded-full border border-(--d-ink)/20 bg-(--d-card) px-4 text-sm font-semibold hover:bg-(--d-hover) disabled:opacity-50";

  const pages = Array.from({ length: Math.ceil(tables.length / 4) }, (_, i) => tables.slice(i * 4, i * 4 + 4));

  return (
    <div className="text-(--d-ink)" data-only={only ?? undefined}>
      <style>{`
        .qr-mark { display: none; }
        @media print {
          @page { size: ${only ? "A6" : "A4"}; margin: ${only ? "0" : "10mm"}; }
          html, body, main, .dash-root { background: #fff !important; }
          * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          main { padding: 0 !important; }
          .qr-hide { display: none !important; }
          .qr-actions { display: none !important; }
          .qr-grid { display: block !important; }
          .qr-sheet { display: grid !important; grid-template-columns: repeat(2, 1fr); gap: 0; break-after: page; justify-items: center; }
          .qr-sheet:last-child { break-after: auto; }
          .qr-wrap { position: relative; width: 90mm; padding: 3mm; break-inside: avoid; }
          .qr-card { box-shadow: none !important; }
          .qr-mark { display: block; position: absolute; width: 3mm; height: 3mm; border: 0 solid #555; }
          .qr-tl { top: 0; left: 0; border-top-width: .2mm; border-left-width: .2mm; }
          .qr-tr { top: 0; right: 0; border-top-width: .2mm; border-right-width: .2mm; }
          .qr-bl { bottom: 0; left: 0; border-bottom-width: .2mm; border-left-width: .2mm; }
          .qr-br { bottom: 0; right: 0; border-bottom-width: .2mm; border-right-width: .2mm; }
          ${only ? `
          .qr-sheet { display: block !important; break-after: auto; }
          .qr-wrap { display: none; }
          .qr-wrap[data-table="${only}"] { display: block; width: 94mm; padding: 0; margin: 0 auto; }
          .qr-wrap[data-table="${only}"] .qr-card { border-radius: 4mm; }
          .qr-wrap[data-table="${only}"] .qr-mark { display: none; }` : ""}
        }
      `}</style>

      <QrGuide />
      <header className="qr-hide mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold">Table QR codes</h1>
          <p className="mt-1 text-sm text-(--d-ink)/65">Each code opens the menu for one table. Print them and place one on every table.</p>
        </div>
        <div className="flex gap-3">
          <button onClick={() => print(null)} className="flex h-11 items-center gap-2 rounded-full bg-[#B5502A] px-6 text-sm font-semibold text-white hover:bg-[#9d4423]">
            <Printer className="size-4" />
            Print all
          </button>
        </div>
      </header>

      <section aria-label="Single table tools" className="qr-hide mb-6 flex flex-wrap items-center gap-3 rounded-[20px] border border-(--d-border) bg-(--d-card) p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <label htmlFor="pick-table" className="text-sm font-semibold">Table</label>
        <div className="relative">
          <select
            id="pick-table"
            value={pick}
            onChange={(e) => setPick(Number(e.target.value))}
            className={`h-10 cursor-pointer appearance-none rounded-full border border-(--d-ink)/20 bg-(--d-soft) pl-4 pr-10 text-sm font-semibold ${NUM}`}
          >
            {tables.map((t) => (
              <option key={t.id} value={t.id}>Table {t.id}</option>
            ))}
          </select>
          <ChevronDown aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-(--d-ink)/70" />
        </div>
        <button onClick={copy} disabled={!picked || !base} className={tool}><Copy className="size-4" />Copy link</button>
        <button onClick={download} disabled={!picked || !base} className={tool}><Download className="size-4" />Download PNG</button>
        <button onClick={() => picked && print(picked.id)} disabled={!picked || !base} className={tool}><Printer className="size-4" />Print this card</button>
      </section>

      {loaded === null && (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading tables">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-[3/4] rounded-3xl bg-(--d-card)" />
          ))}
        </div>
      )}
      <ul className="qr-grid grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {pages.map((page, n) => (
          <li key={n} className="qr-sheet contents list-none">
            <ul className="contents">
              {page.map((t) => (
                <TentCard key={t.id} table={t} base={base} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
