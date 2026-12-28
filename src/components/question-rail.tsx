"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { padNo } from "@/lib/labels";
import type { MarkStatus } from "@/lib/types";

export interface RailItem {
  id: string;
  year: number;
  no: string;
  status?: MarkStatus;
}

const SCROLL_STORAGE_KEY = "zsfb-rail-scroll-v1";

function readScrollTop(stateKey?: string): number | null {
  if (!stateKey || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SCROLL_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, number>;
    const v = map[stateKey];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

function writeScrollTop(stateKey: string | undefined, top: number) {
  if (!stateKey || typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(SCROLL_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[stateKey] = Math.round(top);
    window.localStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // 忽略本地存储异常
  }
}

interface QuestionRailProps {
  items: RailItem[];
  currentId: string;
  baseHref: string;
  query: string;
  pointLabel: string;
  stateKey?: string;
  eyebrow?: string;
  title?: string;
  pointOptions?: Array<{ id: string; label: string }>;
  activePointId?: string | null;
  onSelectPoint?: (id: string) => void;
}

export function QuestionRail({
  items,
  currentId,
  baseHref,
  query,
  pointLabel,
  stateKey,
  eyebrow = "Same Point · 同考点",
  title = "同考点题号",
  pointOptions = [],
  activePointId,
  onSelectPoint,
}: QuestionRailProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const ctxRef = useRef(stateKey);
  const restoredRef = useRef(false);
  const firstRunRef = useRef(true);

  // 当前题自动滚动到可视区域：先恢复该列表上次的滚动位置，若当前题不在视口内再滚动定位
  useEffect(() => {
    const container = listRef.current;
    if (!container) return;

    const keyChanged = ctxRef.current !== stateKey;
    const firstRun = firstRunRef.current;
    if (keyChanged) {
      ctxRef.current = stateKey;
      restoredRef.current = false;
    }
    firstRunRef.current = false;

    if (!restoredRef.current) {
      restoredRef.current = true;
      const saved = readScrollTop(stateKey);
      if (saved != null) {
        const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
        container.scrollTop = Math.min(Math.max(0, saved), maxScroll);
      } else if (keyChanged) {
        container.scrollTop = 0;
      }
    }

    const currentEl = container.querySelector<HTMLElement>('[aria-current="page"]');
    if (!currentEl) return;
    const cRect = container.getBoundingClientRect();
    const eRect = currentEl.getBoundingClientRect();
    if (eRect.top >= cRect.top && eRect.bottom <= cRect.bottom) {
      writeScrollTop(stateKey, container.scrollTop);
      return;
    }

    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    const target = Math.max(
      0,
      Math.min(
        container.scrollTop + (eRect.top - cRect.top) - (container.clientHeight - eRect.height) / 2,
        maxScroll
      )
    );
    const reduce =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({
      top: target,
      behavior: firstRun || keyChanged || reduce ? "auto" : "smooth",
    });
    writeScrollTop(stateKey, target);
  }, [currentId, stateKey, items.length]);

  // 用户滚动时记住位置，切题回来保持在同一段
  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        writeScrollTop(stateKey, container.scrollTop);
      });
    };
    container.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [stateKey]);

  return (
    <div className="flex flex-col border border-border bg-card">
      <div className="border-b border-border px-4 py-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {eyebrow}
        </p>
        <h3 className="mt-1 font-serif text-[16px] leading-snug">{title}</h3>
        {pointLabel ? (
          <p className="mt-1.5 text-[12px] leading-snug text-muted-foreground">{pointLabel}</p>
        ) : null}
        {pointOptions.length > 1 && onSelectPoint ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {pointOptions.map((pt) => (
              <button
                key={pt.id}
                type="button"
                onClick={() => onSelectPoint(pt.id)}
                className={cn(
                  "border px-1.5 py-0.5 text-left font-serif text-[11px] leading-snug transition-colors",
                  pt.id === activePointId
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-primary hover:bg-secondary hover:text-secondary-foreground"
                )}
              >
                {pt.label}
              </button>
            ))}
          </div>
        ) : null}
        <p className="mt-2 font-mono text-[10px] text-muted-foreground">
          共 {items.length} 题 · 跨年份关联
        </p>
      </div>

      <div
        ref={listRef}
        aria-label="题号列表"
        className="thin-scroll relative max-h-[420px] divide-y divide-border/70 overflow-y-auto overscroll-contain"
      >
        {items.map((it) => {
          const current = it.id === currentId;
          const st = it.status;
          return (
            <Link
              key={it.id}
              href={`${baseHref}/${it.id}${query}`}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex items-center justify-between gap-2 border-l-2 px-3 py-2.5 no-underline transition-colors",
                st === "correct"
                  ? "border-correct bg-correct text-background hover:bg-correct/90"
                  : st === "wrong"
                    ? "border-wrong bg-wrong text-background hover:bg-wrong/90"
                    : current
                      ? "border-primary bg-secondary text-secondary-foreground"
                      : "border-transparent hover:bg-secondary/50",
                st && current && "border-l-background"
              )}
            >
              <span className="flex items-baseline gap-2">
                <span
                  className={cn(
                    "font-mono text-[11px] tabular-nums",
                    st ? "text-background/75" : "text-muted-foreground"
                  )}
                >
                  {it.year}
                </span>
                <span
                  className={cn(
                    "font-mono text-[13px] tabular-nums",
                    st ? "text-background" : current ? "text-primary" : "text-foreground/85"
                  )}
                >
                  第 {padNo(it.no)} 题
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                {current ? (
                  <span
                    className={cn(
                      "font-mono text-[10px]",
                      st ? "text-background/85" : "text-primary"
                    )}
                  >
                    当前
                  </span>
                ) : null}
              </span>
            </Link>
          );
        })}
        {items.length === 0 ? (
          <p className="px-4 py-6 text-center text-[12px] text-muted-foreground">
            暂无同考点题号
          </p>
        ) : null}
      </div>
    </div>
  );
}
