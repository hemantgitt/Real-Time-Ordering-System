/** The green / red square-with-dot mark for vegetarian / non-vegetarian. */
export function VegMark({ veg }: { veg: boolean }) {
  const c = veg ? "#2E7D32" : "#B3261E";
  return (
    <span
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
      className="inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px]"
      style={{ borderColor: c }}
    >
      <span className="size-2 rounded-full" style={{ background: c }} />
    </span>
  );
}
