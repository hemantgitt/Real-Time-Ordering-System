/**
 * No database yet: the table number is the first number in the QR token,
 * e.g. /m/table-5 or /m/t5-x9k2 -> Table 5. Tokens without a number are invalid.
 */
export function tableFromToken(token: string): number | null {
  const m = decodeURIComponent(token).match(/\d+/);
  const n = m ? Number(m[0]) : NaN;
  return Number.isInteger(n) && n > 0 && n < 1000 ? n : null;
}
