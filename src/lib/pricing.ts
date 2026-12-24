import { menuById, optionsDelta } from "@/lib/menu";

export const GST_RATE = 0.05;

/** ₹285, or ₹285.50 when there are paise. */
export const inr = (n: number) =>
  `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })}`;

type Line = { menuId: string; qty: number; options?: string[] };

/** One unit: the dish price plus whatever extras were chosen. */
export const unitPriceOf = (i: Line) => (menuById.get(i.menuId)?.price ?? 0) + optionsDelta(i.menuId, i.options);

export const subtotalOf = (items: Line[]) =>
  items.reduce((s, i) => s + unitPriceOf(i) * i.qty, 0);

/** What the screens show. The server always prices from the database. */
export function billOf(items: Line[]) {
  const subtotal = subtotalOf(items);
  const gst = Math.round(subtotal * GST_RATE * 100) / 100;
  return { subtotal, gst, total: subtotal + gst };
}
