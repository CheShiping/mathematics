"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ListFilter } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { SubjectData } from "@/lib/types";

export type PointStatus = "correct" | "wrong" | "partial" | "none";

interface KnowledgeSidebarProps {
  subject: SubjectData | null;
  year: number | null;
  selectedPointId: string | null;
  onSelectPoint: (id: string | null) => void;
  activePointIds: Set<string>;
  pointCounts: Map<string, number>;
  pointStatus: Map<string, PointStatus>;
  yearQuestionCount: number;
  className?: string;
}

export function KnowledgeSidebar({
  subject,
  year,
  selectedPointId,
  onSelectPoint,
  activePointIds,
  pointCounts,
  pointStatus,
  yearQuestionCount,
  className,
}: KnowledgeSidebarProps) {
  const [openChapters, setOpenChapters] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (subject) setOpenChapters(new Set(subject.tree.map((c) => c.id)));
  }, [subject]);

  const pointToChapter = useMemo(() => {
    const map = new Map<string, string>();
    subject?.tree.forEach((ch) => {
      ch.sections.forEach((sec) => {
        sec.points.forEach((pt) => map.set(pt.id, ch.id));
      });
    });
    return map;
  }, [subject]);

  // 选中的考点若在折叠章节中，自动展开
  useEffect(() => {
    if (!selectedPointId) return;
    const chId = pointToChapter.get(selectedPointId);
    if (!chId) return;
    setOpenChapters((prev) => {
      if (prev.has(chId)) return prev;
      const next = new Set(prev);
      next.add(chId);
      return next;
    });
  }, [selectedPointId, pointToChapter]);

  const toggleChapter = (id: string, open: boolean) => {
    setOpenChapters((prev) => {
      const next = new Set(prev);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      <div className="border-b border-border px-4 py-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Syllabus · 考纲
        </p>
        <h2 className="mt-1 font-serif text-xl leading-tight">知识点分类</h2>
        <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground">
          {subject ? subject.name : "—"}
          {year ? ` · ${year}` : ""}
        </p>
      </div>

      <div className="px-4 pt-3">
        <button
          type="button"
          onClick={() => onSelectPoint(null)}
          aria-pressed={selectedPointId === null}
          className={cn(
            "flex w-full items-center justify-between gap-2 border px-3 py-2 text-left text-sm transition-colors",
            selectedPointId === null
              ? "border-primary bg-secondary text-secondary-foreground"
              : "border-border hover:bg-secondary/60"
          )}
        >
          <span className="flex items-center gap-2">
            <ListFilter className="size-3.5" />
            全部考点
            {selectedPointId === null ? (
              <span className="font-mono text-[10px] text-primary">· 当前</span>
            ) : null}
          </span>
          <span className="font-mono text-[11px] tabular-nums">{yearQuestionCount}</span>
        </button>
      </div>

      <ScrollArea className="thin-scroll mt-1 min-h-0 flex-1 px-4 pb-4">
        {subject ? (
          <div className="pr-2">
            {subject.tree.map((ch) => {
              const open = openChapters.has(ch.id);
              return (
                <Collapsible
                  key={ch.id}
                  open={open}
                  onOpenChange={(v) => toggleChapter(ch.id, v)}
                  className="border-b border-border/60 last:border-b-0"
                >
                  <CollapsibleTrigger asChild>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 py-2.5 text-left font-serif text-[14px] font-semibold leading-snug hover:text-primary"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        {open ? (
                          <ChevronDown className="size-3.5 shrink-0" />
                        ) : (
                          <ChevronRight className="size-3.5 shrink-0" />
                        )}
                        <span className="min-w-0">{ch.label}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] font-normal text-muted-foreground">
                        {String(ch.index).padStart(2, "0")}
                      </span>
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="pb-2">
                      {ch.sections.map((sec) => (
                        <div key={sec.id} className="mb-2">
                          <div className="mb-1 flex items-center gap-2 pl-4 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                            <span>{String(sec.index).padStart(2, "0")}</span>
                            <span className="min-w-0 truncate">{sec.label}</span>
                            <span className="h-px min-w-2 flex-1 bg-border" />
                          </div>
                          <ul className="space-y-0.5">
                            {sec.points.map((pt) => {
                              const count = pointCounts.get(pt.id) ?? 0;
                              const st = pointStatus.get(pt.id) ?? "none";
                              const selected = selectedPointId === pt.id;
                              const active = activePointIds.has(pt.id);
                              return (
                                <li key={pt.id}>
                                  <button
                                    type="button"
                                    onClick={() => onSelectPoint(selected ? null : pt.id)}
                                    aria-pressed={selected}
                                    title={pt.label}
                                    className={cn(
                                      "flex w-full items-start gap-2 border-l-2 px-2 py-1.5 text-left text-[13px] leading-snug transition-colors",
                                      selected
                                        ? "border-primary bg-secondary text-secondary-foreground"
                                        : active
                                          ? "border-transparent bg-highlight hover:bg-secondary/70"
                                          : "border-transparent hover:bg-secondary/50"
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "mt-[5px] size-1.5 shrink-0 rounded-full",
                                        st === "correct"
                                          ? "bg-correct"
                                          : st === "wrong"
                                            ? "bg-wrong"
                                            : st === "partial"
                                              ? "bg-atlas-wash"
                                              : "border border-muted-foreground/50"
                                      )}
                                      aria-hidden="true"
                                    />
                                    <span className="min-w-0 flex-1">
                                      {pt.label}
                                      {selected ? (
                                        <span className="ml-1 font-mono text-[10px] text-primary">· 当前</span>
                                      ) : null}
                                      {!selected && active ? (
                                        <span className="ml-1 font-mono text-[10px] text-primary">◆ 本题</span>
                                      ) : null}
                                    </span>
                                    <span
                                      className={cn(
                                        "shrink-0 pt-0.5 font-mono text-[10px] tabular-nums",
                                        count > 0 ? "text-muted-foreground" : "text-muted-foreground/40"
                                      )}
                                    >
                                      {count}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2 pt-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-7 w-full animate-pulse bg-muted" />
            ))}
          </div>
        )}
      </ScrollArea>

      <div className="border-t border-border px-4 py-2.5 font-mono text-[10px] leading-relaxed text-muted-foreground">
        <span className="text-foreground/70">当前行</span>：浅青底 + 左蓝线 ·
        <span className="text-foreground/70"> ◆ 本题</span>：当前题目涉及考点 ·
        圆点：答对 / 答错 / 部分作答
      </div>
    </div>
  );
}
