"use client";

import { History, PenLine } from "lucide-react";
import { BrandMark } from "@/components/botanical-art";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function SiteHeader({
  trailCount,
  onOpenTrail,
  onOpenScratchpad,
}: {
  trailCount: number;
  onOpenTrail: () => void;
  onOpenScratchpad: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-sm">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
        <a href="#top" className="flex min-w-0 items-center gap-3 no-underline">
          <span className="flex size-9 shrink-0 items-center justify-center border border-primary bg-primary text-primary-foreground">
            <BrandMark className="size-6" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-serif text-lg leading-tight text-foreground">
              蓝晒题库
            </span>
            <span className="hidden font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground sm:block">
              Zhuanshengben Math · Past Papers
            </span>
          </span>
        </a>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenTrail}
            className="rounded-none border-border bg-transparent hover:bg-secondary"
          >
            <History className="size-4" />
            <span className="hidden sm:inline">做题轨迹</span>
            {trailCount > 0 ? (
              <Badge
                variant="secondary"
                className="rounded-none px-1.5 font-mono text-[11px] leading-none"
              >
                {trailCount}
              </Badge>
            ) : null}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenScratchpad}
            className="rounded-none border-border bg-transparent hover:bg-secondary"
          >
            <PenLine className="size-4" />
            <span className="hidden sm:inline">草稿纸</span>
          </Button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
