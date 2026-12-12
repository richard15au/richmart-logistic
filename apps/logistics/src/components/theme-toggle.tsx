"use client";

import { Button } from "@skateshop/ui/components/button";
import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";

const storageKey = "richlogistics-theme";

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  window.localStorage.setItem(storageKey, isDark ? "dark" : "light");
}

export function ThemeToggle() {
  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "light") {
      document.documentElement.classList.remove("dark");
    } else if (saved === "dark") {
      document.documentElement.classList.add("dark");
    }
  }, []);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={toggleTheme}
      aria-label="Toggle color theme"
      title="Toggle light or dark mode"
    >
      <Sun className="hidden size-4 dark:block" />
      <Moon className="size-4 dark:hidden" />
    </Button>
  );
}
