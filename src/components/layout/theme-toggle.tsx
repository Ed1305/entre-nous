"use client";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      aria-label={theme === "light" ? "Activer le thème bordeaux" : "Activer le thème clair"}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-surface-2"
    >
      {theme === "light" ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
    </button>
  );
}
