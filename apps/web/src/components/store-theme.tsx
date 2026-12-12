"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useSyncExternalStore } from "react";

const darkQuery = "(prefers-color-scheme: dark)";
const storeThemeKey = "store-theme";

function applyStoreTheme(isDark: boolean) {
  const root = document.documentElement;
  const theme = isDark ? "dark" : "light";
  root.classList.remove(isDark ? "light" : "dark");
  root.classList.add(theme);
  root.style.colorScheme = theme;
}

function getPreferredStoreDark() {
  const saved = window.localStorage.getItem(storeThemeKey);
  if (saved === "dark") return true;
  if (saved === "light") return false;
  return window.matchMedia(darkQuery).matches;
}

function toggleStoreTheme() {
  const nextIsDark = !document.documentElement.classList.contains("dark");
  applyStoreTheme(nextIsDark);
  window.localStorage.setItem(storeThemeKey, nextIsDark ? "dark" : "light");
}

const systemThemeScript = `(()=>{const s=localStorage.getItem(${JSON.stringify(storeThemeKey)});const d=s==="dark"?true:s==="light"?false:matchMedia(${JSON.stringify(darkQuery)}).matches;(${applyStoreTheme.toString()})(d)})()`;

function subscribe() {
  return () => {};
}

export function StoreSystemTheme() {
  // React never runs a script it creates on the client, as when Next renders a
  // 404 from its error shell, so the script only goes in server HTML.
  const isServerHtml = useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );

  useLayoutEffect(() => {
    const query = window.matchMedia(darkQuery);
    const onChange = () => applyStoreTheme(getPreferredStoreDark());
    onChange();
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  if (!isServerHtml) return null;
  return <script dangerouslySetInnerHTML={{ __html: systemThemeScript }} />;
}

export function StoreThemeToggle() {
  return (
    <button
      type="button"
      onClick={toggleStoreTheme}
      aria-label="Toggle color theme"
      title="Toggle light or dark mode"
      className="inline-flex size-10 items-center justify-center rounded-(--s-radius-badge) text-(--s-header-fg) transition-colors hover:bg-(--s-header-hover) focus-visible:ring-2 focus-visible:ring-(--s-ring) focus-visible:ring-offset-2 focus-visible:ring-offset-(--s-header-bg) focus-visible:outline-none"
    >
      <Sun className="hidden size-4.5 dark:block" />
      <Moon className="size-4.5 dark:hidden" />
    </button>
  );
}
