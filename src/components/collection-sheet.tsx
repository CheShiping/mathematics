"use client";

import type { ReactNode } from "react";
import { BookX, Star, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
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
import { formatStamp, padNo } from "@/lib/labels";
import type { CollectionItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CollectionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle: string;
  items: CollectionItem[];
  tone: "wrong" | "star";
  emptyIcon: ReactNode;
  emptyTitle: string;
  emptyHint: string;
  removeLabel: string;
  clearLabel: string;
  clearTitle: string;
  clearDescription: string;
  onJump: (item: CollectionItem) => void;
  onRemove: (item: CollectionItem) => void;
  onClear: () => void;
}

export function CollectionSheet({
  open,
  onOpenChange,
  title,
  subtitle,
  items,
  tone,
  emptyIcon,
  emptyTitle,
  emptyHint,
  removeLabel,
  clearLabel,
  clearTitle,
  clearDescription,
  onJump,
  onRemove,
  onClear,
}: CollectionSheetProps) {
  const accentText = tone === "wrong" ? "text-wrong" : "text-primary";
  const accentBorder = tone === "wrong" ? "border-wrong/50" : "border-primary/40";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 rounded-none border-l border-border bg-background p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle className="font-serif text-xl">{title}</SheetTitle>
          <SheetDescription className="font-mono text-[11px] tracking-[0.06em] text-muted-foreground">
            {subtitle}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="thin-scroll min-h-0 flex-1">
          {items.length === 0 ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 px-6 text-center">
              <span
                className={cn(
                  "flex size-9 items-center justify-center border",
                  accentBorder,
                  accentText
                )}
              >
                {emptyIcon}
              </span>
              <p className="font-serif text-[15px] text-foreground/80">{emptyTitle}</p>
              <p className="max-w-[250px] text-[13px] leading-relaxed text-muted-foreground">
                {emptyHint}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((rec) => (
                <li key={rec.id} className="flex items-stretch">
                  <button
                    type="button"
                    onClick={() => onJump(rec)}
                    className="flex min-w-0 flex-1 items-start justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-secondary/50"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono text-[12px] text-primary">
                          {rec.year} 年 · 第 {padNo(rec.no)} 题
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {formatStamp(rec.ts)}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[13px] text-foreground/85">
                        {rec.province} · {rec.subjectName}
                      </p>
                      {rec.note ? (
                        <p className={cn("mt-1.5 break-words border-l-2 border-wrong/50 pl-2 font-serif text-[12px] leading-snug", "text-wrong/90")}>
                          错因：{rec.note}
                        </p>
                      ) : null}
                    </div>
                  </button>
                  <div className="flex items-center pr-3">
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      aria-label={removeLabel}
                      title={removeLabel}
                      onClick={() => onRemove(rec)}
                      className="rounded-none text-muted-foreground hover:bg-wrong/10 hover:text-wrong"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>

        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
          <span className="font-mono text-[11px] text-muted-foreground">
            共 {items.length} 条记录 · 仅保存在本机
          </span>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={items.length === 0}
                className="rounded-none border-border bg-transparent hover:bg-secondary"
              >
                <Trash2 className="size-3.5" />
                {clearLabel}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-none border-border bg-card">
              <AlertDialogHeader>
                <AlertDialogTitle className="font-serif">{clearTitle}</AlertDialogTitle>
                <AlertDialogDescription>{clearDescription}</AlertDialogDescription>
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

interface ListSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CollectionItem[];
  onJump: (item: CollectionItem) => void;
  onRemove: (item: CollectionItem) => void;
  onClear: () => void;
}

export function WrongBookSheet({ open, onOpenChange, items, onJump, onRemove, onClear }: ListSheetProps) {
  return (
    <CollectionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="错题收集"
      subtitle="Wrong Book · 自动收集答错 / 判错的题目"
      items={items}
      tone="wrong"
      emptyIcon={<BookX className="size-4" />}
      emptyTitle="还没有错题"
      emptyHint="在题目下方点「答错」，或选择题自动判分错误时，题目会自动收进错题本。"
      removeLabel="移出错题本"
      clearLabel="清空错题本"
      clearTitle="清空错题本？"
      clearDescription="将移除全部错题记录，并清除这些题目的「答错」标记；错因笔记与收藏不受影响。"
      onJump={onJump}
      onRemove={onRemove}
      onClear={onClear}
    />
  );
}

export function FavoritesSheet({ open, onOpenChange, items, onJump, onRemove, onClear }: ListSheetProps) {
  return (
    <CollectionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="收藏题目"
      subtitle="Favorites · 收藏想反复回看的题目"
      items={items}
      tone="star"
      emptyIcon={<Star className="size-4" />}
      emptyTitle="还没有收藏题目"
      emptyHint="在题目页点击「收藏」，想回看的题目会保存到这里。"
      removeLabel="取消收藏"
      clearLabel="清空收藏"
      clearTitle="清空收藏？"
      clearDescription="将取消收藏的全部题目；答题标记与错题本不受影响。"
      onJump={onJump}
      onRemove={onRemove}
      onClear={onClear}
    />
  );
}
