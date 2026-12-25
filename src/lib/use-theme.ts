"use client";

import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";

const KEY = "parosa-theme";

/** Light by default. The choice is remembered in this browser and applied as a class on <html>. */
export function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let saved = false;
    try {
      saved = localStorage.getItem(KEY) === "dark";
    } catch {
      /* storage blocked: stay light */
    }
    document.documentElement.classList.toggle("dash-dark", saved);
    const t = setTimeout(() => setDark(saved), 0);
    return () => {
      clearTimeout(t);
      document.documentElement.classList.remove("dash-dark"); // pages that do not offer a theme stay light
    };
  }, []);
  // Switching reveals the new theme as a circle growing from the button. Browsers without view
  // transitions get a soft fade instead; people who prefer less motion get an instant switch.
  const toggle = useCallback((e?: { clientX: number; clientY: number }) => {
    const root = document.documentElement;
    const next = !root.classList.contains("dash-dark");
    const apply = () => {
      root.classList.toggle("dash-dark", next);
      flushSync(() => setDark(next));
    };
    try {
      localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      /* not remembered */
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
    const start = (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }).startViewTransition?.bind(document);
    if (!start) {
      root.classList.add("theme-fade");
      apply();
      setTimeout(() => root.classList.remove("theme-fade"), 450);
      return;
    }
    const x = e?.clientX ?? window.innerWidth / 2;
    const y = e?.clientY ?? window.innerHeight / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    start(apply).ready.then(() =>
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 550, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    ).catch(() => {});
  }, []);
  return { dark, toggle };
}
