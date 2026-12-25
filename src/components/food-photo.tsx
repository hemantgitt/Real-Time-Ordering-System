"use client";

import { useState } from "react";
import type { MenuItem } from "@/lib/menu";

/** A dish photo, or a cream tile with the dish's first letter when there is none (or it fails to load). */
export function FoodPhoto({
  item,
  className = "",
  letterClass = "text-4xl",
}: {
  item: MenuItem;
  className?: string;
  letterClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`shrink-0 overflow-hidden bg-(--d-hover) ${className}`}>
      {failed || !item.image ? (
        <div className={`flex size-full items-center justify-center bg-(--d-soft) font-bold text-(--d-ink)/45 ${letterClass}`}>
          {item.name.charAt(0)}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      )}
    </div>
  );
}
