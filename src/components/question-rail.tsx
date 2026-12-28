"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { padNo } from "@/lib/labels";
import type { MarkStatus } from "@/lib/types";

export interface RailItem {
  id: string;
  year: number;
  no: string;
  status?: MarkStatus;
}

const VISIBLE = 7;
const WINDOW_STORAGE_KEY = "zsfb-rail-window-v1";

function readWindowStart(stateKey?: string): number | null {
  if (!stateKey || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WINDOW_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, number>;
    const v = map[stateKey];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

function writeWindowStart(stateKey: string | undefined, start: number) {
  if (!stateKey || typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(WINDOW_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[stateKey] = start;
    window.localStorage.setItem(WINDOW_STORAGE_KEY, JSON.stringify(map));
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
  const currentIndex = items.findIndex((it) => it.id === currentId);
  const maxStart = Math.max(0, items.length - VISIBLE);

  // 初始定位：优先恢复该考点/章节上次的翻页窗口（若包含当前题），否则把窗口居中到当前题
  const [start, setStart] = useState(() => {
    if (currentIndex < 0) return 0;
    const saved = readWindowStart(stateKey);
    if (saved != null) {
      const s = Math.max(0, Math.min(saved, maxStart));
      if (currentIndex >= s && currentIndex < s + VISIBLE) return s;
    }
    if (currentIndex < VISIBLE) return 0;
    return Math.max(0, Math.min(currentIndex - Math.floor(VISIBLE / 2), maxStart));
  });
  const [dir, setDir] = useState<"up" | "down">("down");
  const startRef = useRef(start);
  const keyRef = useRef(stateKey);

  useEffect(() => {
    startRef.current = start;
  }, [start]);

  // 当前题目 / 上下文 / 题号集合变化时，保证当前题号落在窗口内（必要时带方向滑动）
  useEffect(() => {
    const cur = startRef.current;
    const keyChanged = keyRef.current !== stateKey;
    if (keyChanged) keyRef.current = stateKey;
    if (currentIndex < 0) {
      if (cur !== 0) setStart(0);
      return;
    }
    if (keyChanged) {
      const saved = readWindowStart(stateKey);
      const desired = saved != null ? Math.max(0, Math.min(saved, maxStart)) : Math.min(cur, maxStart);
      if (currentIndex >= desired && currentIndex < desired + VISIBLE) {
        if (desired !== cur) {
          setDir(desired > cur ? "down" : "up");
          setStart(desired);
        }
        return;
      }
      const next = Math.max(0, Math.min(currentIndex - Math.floor(VISIBLE / 2), maxStart));
      if (next !== cur) {
        setDir(next > cur ? "down" : "up");
        setStart(next);
      }
      return;
    }
    if (cur <= maxStart && currentIndex >= cur && currentIndex < cur + VISIBLE) return;
    const next = Math.max(0, Math.min(currentIndex - Math.floor(VISIBLE / 2), maxStart));
    if (next === cur) return;
    setDir(next > cur ? "down" : "up");
    setStart(next);
  }, [currentIndex, maxStart, items.length, stateKey]);

  // 记住该考点/章节的翻页窗口，切题回来时保持位置
  useEffect(() => {
    writeWindowStart(stateKey, start);
  }, [start, stateKey]);

  const pageUp = () => {
    if (startRef.current <= 0) return;
    setDir("up");
    setStart((s) => Math.max(0, s - VISIBLE));
  };

  const pageDown = () => {
    if (startRef.current >= maxStart) return;
    setDir("down");
    setStart((s) => Math.min(maxStart, s + VISIBLE));
  };

  const canUp = start > 0;
  const canDown = start < maxStart;
  const visible = items.slice(start, start + VISIBLE);
  const rangeStart = items.length ? start + 1 : 0;
  const rangeEnd = Math.min(start + VISIBLE, items.length);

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
        key={start}
        className={cn(
          "flex flex-col divide-y divide-border/70",
          visible.length > 0 && (dir === "down" ? "rail-shift-down" : "rail-shift-up")
        )}
      >
        {visible.map((it) => {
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

      <div className="flex items-center justify-between gap-2 border-t border-border px-2 py-2">
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={!canUp}
          onClick={pageUp}
          aria-label="上移一页题号"
          className="rounded-none border-border bg-transparent font-mono text-[11px] transition-transform duration-150 ease-out hover:bg-secondary active:scale-95"
        >
          <ChevronUp className="size-3.5" />
          上移
        </Button>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {rangeStart}–{rangeEnd} / {items.length}
        </span>
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={!canDown}
          onClick={pageDown}
          aria-label="下移一页题号"
          className="rounded-none border-border bg-transparent font-mono text-[11px] transition-transform duration-150 ease-out hover:bg-secondary active:scale-95"
        >
          下移
          <ChevronDown className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
