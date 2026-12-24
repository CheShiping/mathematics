"use client";

import { useMemo } from "react";
import { Check, History, Trash2, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatTrailTime, padNo } from "@/lib/labels";
import type { TrailRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PracticeTrailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trail: TrailRecord[];
  onClear: () => void;
  onJump: (rec: TrailRecord) => void;
}

export function PracticeTrailSheet({
  open,
  onOpenChange,
  trail,
  onClear,
  onJump,
}: PracticeTrailSheetProps) {
  const stats = useMemo(() => {
    const total = trail.length;
    const correct = trail.filter((t) => t.status === "correct").length;
    const wrong = total - correct;
    const rate = total ? Math.round((correct / total) * 100) : 0;
    return { total, correct, wrong, rate };
  }, [trail]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 rounded-none border-l border-border bg-background p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle className="font-serif text-xl">做题轨迹</SheetTitle>
          <SheetDescription className="font-mono text-[11px] tracking-[0.06em] text-muted-foreground">
            History · 按时间倒序记录每一次答对 / 答错
          </SheetDescription>
        </SheetHeader>

        <div className="grid grid-cols-4 border-b border-border">
          {[
            { label: "累计", value: stats.total },
            { label: "答对", value: stats.correct },
            { label: "答错", value: stats.wrong },
            { label: "正确率", value: `${stats.rate}%` },
          ].map((s, i) => (
            <div
              key={s.label}
              className={cn(
                "px-4 py-3",
                i > 0 && "border-l border-border"
              )}
            >
              <div className="font-mono text-[20px] leading-none tabular-nums text-primary">
                {s.value}
              </div>
              <div className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                {s.label}
              </div>
            </div>
          ))}
        </div>

        <ScrollArea className="thin-scroll min-h-0 flex-1">
          {trail.length === 0 ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 px-6 text-center">
              <History className="size-6 text-muted-foreground/60" />
              <p className="font-serif text-[15px] text-foreground/80">还没有做题记录</p>
              <p className="max-w-[240px] text-[13px] leading-relaxed text-muted-foreground">
                在题目下方点击「答对」或「答错」，这里会按时间留下轨迹。
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {trail.map((rec) => (
                <li key={rec.id}>
                  <button
                    type="button"
                    onClick={() => onJump(rec)}
                    className="flex w-full items-start justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-secondary/50"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {formatTrailTime(rec.ts)}
                        </span>
                        <span className="font-mono text-[11px] text-primary">
                          {rec.year} 年 · 第 {padNo(rec.no)} 题
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[13px] text-foreground/85">
                        {rec.province} · {rec.subjectName}
                      </p>
                    </div>
                    <Badge
                      className={cn(
                        "mt-0.5 shrink-0 rounded-none px-1.5 font-mono text-[11px]",
                        rec.status === "correct"
                          ? "bg-correct text-background hover:bg-correct"
                          : "bg-wrong text-background hover:bg-wrong"
                      )}
                    >
                      {rec.status === "correct" ? (
                        <Check className="size-3" />
                      ) : (
                        <X className="size-3" />
                      )}
                      {rec.status === "correct" ? "答对" : "答错"}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>

        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
          <span className="font-mono text-[11px] text-muted-foreground">
            共 {trail.length} 条记录 · 仅保存在本机
          </span>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={trail.length === 0}
                className="rounded-none border-border bg-transparent hover:bg-secondary"
              >
                <Trash2 className="size-3.5" />
                清空轨迹
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-none border-border bg-card">
              <AlertDialogHeader>
                <AlertDialogTitle className="font-serif">清空做题轨迹？</AlertDialogTitle>
                <AlertDialogDescription>
                  将删除本机保存的全部轨迹记录；题目上的答对 / 答错标记仍会保留。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-none">取消</AlertDialogCancel>
                <AlertDialogAction className="rounded-none" onClick={onClear}>
                  确认清空
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </SheetContent>
    </Sheet>
  );
}
