"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => unknown;
};

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";

  const toggle = () => {
    const next = isDark ? "light" : "dark";
    const doc = document as ViewTransitionDocument;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!doc.startViewTransition || reduce) {
      setTheme(next);
      return;
    }

    // 主题切换：整页 220ms 交叉淡入（不支持时自动降级为直接切换）
    doc.startViewTransition(() => {
      document.documentElement.classList.toggle("dark", next === "dark");
      setTheme(next);
    });
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={isDark ? "切换到浅色主题" : "切换到深色主题"}
      title={isDark ? "切换到浅色主题" : "切换到深色主题"}
      onClick={toggle}
      className="rounded-none border-border bg-transparent transition-transform duration-150 ease-out active:scale-95 hover:bg-secondary"
    >
      {isDark ? (
        <Sun className="size-4 transition-transform duration-200 ease-out" />
      ) : (
        <Moon className="size-4 transition-transform duration-200 ease-out" />
      )}
    </Button>
  );
}
