"use client";

import { Moon, Sun } from "lucide-react";

/** Round icon button that switches between light and dark. Style it through className. */
export function ThemeButton({ dark, onToggle, className = "" }: { dark: boolean; onToggle: (e: React.MouseEvent) => void; className?: string }) {
  return (
    <button onClick={(e) => onToggle(e)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} className={className}>
      {dark ? <Sun key="sun" className="size-5 [animation:theme-icon_350ms_ease-out]" /> : <Moon key="moon" className="size-5 [animation:theme-icon_350ms_ease-out]" />}
    </button>
  );
}
