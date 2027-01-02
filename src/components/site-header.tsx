"use client";

import { BookX, PenLine, Star } from "lucide-react";
import { BrandMark } from "@/components/botanical-art";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const REPO_URL = "https://github.com/CheShiping/mathematics";

function GithubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function SiteHeader({
  wrongCount,
  favCount,
  onOpenWrong,
  onOpenFavorites,
  onOpenScratchpad,
}: {
  wrongCount: number;
  favCount: number;
  onOpenWrong: () => void;
  onOpenFavorites: () => void;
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
              Zhuanshengben · Math & English
            </span>
          </span>
        </a>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenWrong}
            aria-label="错题收集"
            className="rounded-none border-border bg-transparent hover:bg-secondary"
          >
            <BookX className="size-4" />
            <span className="hidden sm:inline">错题收集</span>
            {wrongCount > 0 ? (
              <Badge className="rounded-none bg-wrong px-1.5 font-mono text-[11px] leading-none text-background hover:bg-wrong">
                {wrongCount}
              </Badge>
            ) : null}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenFavorites}
            aria-label="收藏题目"
            className="rounded-none border-border bg-transparent hover:bg-secondary"
          >
            <Star className="size-4" />
            <span className="hidden sm:inline">收藏</span>
            {favCount > 0 ? (
              <Badge className="rounded-none bg-primary px-1.5 font-mono text-[11px] leading-none text-primary-foreground hover:bg-primary">
                {favCount}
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
          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-none border-border bg-transparent hover:bg-secondary"
          >
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub 仓库"
              title="GitHub 仓库 · CheShiping/mathematics"
              className="no-underline"
            >
              <GithubMark className="size-4" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </Button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
