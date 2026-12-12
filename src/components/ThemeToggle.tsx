"use client";
import { useState, useSyncExternalStore } from "react";
export default function ThemeToggle() {
  const initialDark = useSyncExternalStore(
    () => () => {},
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
  const [darkOverride, setDark] = useState<boolean | null>(null);
  const dark = darkOverride ?? initialDark;
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("bb-theme", next ? "dark" : "light");
    } catch {
      /* ignore */
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="border border-slate-300 px-3 py-1.5 dark:border-slate-600"
    >
      {dark ? "☀ Light" : "🌙 Dark"}
    </button>
  );
}
