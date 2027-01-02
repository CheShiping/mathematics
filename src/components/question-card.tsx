"use client";

import { useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  NotebookPen,
  PenLine,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { MathText } from "@/components/math-text";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { STORAGE_KEYS, usePersistentState } from "@/lib/storage";
import { withBasePath } from "@/lib/paths";
import { cn } from "@/lib/utils";
import { padNo, typeLabel } from "@/lib/labels";
import type { MarkStatus, Question } from "@/lib/types";

interface WrongReason {
  text: string;
  updatedAt: number;
}

const PRESET_REASONS = ["概念不清", "公式遗忘", "审题失误", "计算失误", "思路错误", "步骤遗漏"];

function formatReasonTime(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd} ${hh}:${mi}`;
}

export function formatAnswer(q: Question): string {
  if (q.answer == null || q.answer === "") return "暂无答案";
  const s = String(q.answer).trim();
  if (q.type === "multiple" || s.startsWith("[")) {
    try {
      const arr = JSON.parse(s);
      if (Array.isArray(arr)) return arr.join("、");
    } catch {
      // keep raw string
    }
  }
  return s;
}

/** 解析选择题 / 多选题 / 判断题等客观题的正确答案选项下标（无法解析时返回空数组） */
function getCorrectIndexes(q: Question): number[] {
  if (q.options.length === 0 || q.answer == null) return [];
  const raw = String(q.answer).trim();
  if (!raw) return [];
  const upper = raw.toUpperCase();
  if (q.type === "judgment") {
    const idx = q.options.findIndex((o) => o.trim() === raw);
    if (idx >= 0) return [idx];
    if (/^[A-P]$/.test(upper)) {
      const i = upper.charCodeAt(0) - 65;
      if (i < q.options.length) return [i];
    }
    return [];
  }
  if (q.type === "multiple" || raw.startsWith("[")) {
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        const idxs = arr
          .map((x) => {
            const s = String(x).trim().toUpperCase();
            return s.length === 1 ? s.charCodeAt(0) - 65 : -1;
          })
          .filter((i) => i >= 0 && i < q.options.length);
        return [...new Set(idxs)].sort((a, b) => a - b);
      }
    } catch {
      // fall through
    }
  }
  // 单字母 / 连续字母（choice / cloze / reading / error / translate 等单选类）
  if (/^[A-P]+$/.test(upper)) {
    const idxs = [...new Set(upper.split("").map((c) => c.charCodeAt(0) - 65))].filter(
      (i) => i < q.options.length
    );
    if (idxs.length > 0) return idxs.sort((a, b) => a - b);
  }
  return [];
}

type OptionState = "correct" | "wrong" | "picked" | "idle";

function Figure({
  url,
  alt,
  onPreview,
  maxHeight = "max-h-[260px]",
}: {
  url: string;
  alt: string;
  onPreview: (url: string) => void;
  maxHeight?: string;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onPreview(url);
      }}
      aria-label="查看大图"
      title="点击查看大图"
      className="group block w-fit max-w-full overflow-hidden border border-border bg-paper-2"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={withBasePath(url)}
        alt={alt}
        loading="lazy"
        className={cn("block h-auto w-auto max-w-full object-contain transition-opacity group-hover:opacity-85", maxHeight)}
      />
    </button>
  );
}

interface QuestionCardProps {
  q: Question;
  pointLabels: Map<string, string>;
  status?: MarkStatus;
  revealed: boolean;
  active: boolean;
  onToggleReveal: () => void;
  onMark: (status: MarkStatus) => void;
  onGrade?: (status: MarkStatus) => void;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  onActivate: () => void;
  onSelectPoint: (id: string) => void;
  onOpenScratchpad: () => void;
  onPreviewImage: (url: string) => void;
}

export function QuestionCard({
  q,
  pointLabels,
  status,
  revealed,
  active,
  onToggleReveal,
  onMark,
  onGrade,
  favorite = false,
  onToggleFavorite,
  onActivate,
  onSelectPoint,
  onOpenScratchpad,
  onPreviewImage,
}: QuestionCardProps) {
  const isChoiceLike = q.type === "choice" || q.type === "multiple";
  const missingOptions = isChoiceLike && q.options.length === 0;
  const isJudgment = q.type === "judgment" && q.options.length === 2;
  const hasAnswerBlock =
    Boolean(q.analysis.solution) ||
    Boolean(q.analysis.core) ||
    Boolean(q.analysis.tip) ||
    Boolean(q.analysis.formula) ||
    q.images.analysis.length > 0;

  // 选择题作答：选中即自动判分（解析仍需手动展开）
  const [answers, setAnswers] = usePersistentState<Record<string, number[]>>(
    STORAGE_KEYS.answers,
    {}
  );
  const picked = answers[q.id] ?? [];
  const correctIndexes = getCorrectIndexes(q);
  const isMultiple = q.type === "multiple";
  const interactive = correctIndexes.length > 0;
  const graded =
    interactive &&
    picked.length > 0 &&
    (!isMultiple || picked.length >= correctIndexes.length);
  const isCorrect =
    graded &&
    picked.length === correctIndexes.length &&
    picked.every((i) => correctIndexes.includes(i));

  const choose = (i: number) => {
    if (!interactive || graded) return;
    const next = isMultiple
      ? picked.includes(i)
        ? picked.filter((x) => x !== i)
        : [...picked, i].sort((a, b) => a - b)
      : [i];
    setAnswers((prev) => ({ ...prev, [q.id]: next }));
    const nextGraded =
      next.length > 0 && (!isMultiple || next.length >= correctIndexes.length);
    if (nextGraded) {
      const ok =
        next.length === correctIndexes.length && next.every((x) => correctIndexes.includes(x));
      onGrade?.(ok ? "correct" : "wrong");
    }
  };

  const redo = () => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
  };

  const optionState = (i: number): OptionState => {
    if (!graded) return picked.includes(i) ? "picked" : "idle";
    if (correctIndexes.includes(i)) return "correct";
    if (picked.includes(i)) return "wrong";
    return "idle";
  };

  const optionRowClass = (state: OptionState) =>
    cn(
      "border transition-colors",
      state === "correct"
        ? "border-correct bg-correct/15"
        : state === "wrong"
          ? "border-wrong bg-wrong/15"
          : state === "picked"
            ? "border-primary bg-secondary text-secondary-foreground"
            : graded
              ? "border-border"
              : "border-border hover:border-primary hover:bg-secondary/50"
    );

  const optionBadgeClass = (state: OptionState) =>
    cn(
      "flex size-5 shrink-0 items-center justify-center border font-mono text-[12px] leading-none",
      state === "correct"
        ? "border-correct bg-correct text-background"
        : state === "wrong"
          ? "border-wrong bg-wrong text-background"
          : state === "picked"
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-transparent text-primary"
    );

  const revealLabel = interactive
    ? revealed
      ? "收起解析"
      : "显示解析"
    : revealed
      ? "收起答案"
      : "显示答案";

  const [reasons, setReasons] = usePersistentState<Record<string, WrongReason>>(
    STORAGE_KEYS.reasons,
    {}
  );
  const reason = reasons[q.id];
  const [reasonOpen, setReasonOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const openReason = () => {
    setDraft(reason?.text ?? "");
    setReasonOpen(true);
  };

  const toggleTag = (tag: string) => {
    setDraft((prev) => {
      const parts = prev
        .split("；")
        .map((s) => s.trim())
        .filter(Boolean);
      const next = parts.includes(tag) ? parts.filter((p) => p !== tag) : [...parts, tag];
      return next.join("；");
    });
  };

  const saveReason = () => {
    const text = draft.trim();
    if (!text) return;
    setReasons((prev) => ({ ...prev, [q.id]: { text, updatedAt: Date.now() } }));
    setReasonOpen(false);
    toast.success("错因已保存");
  };

  const clearReason = () => {
    setReasons((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
    setDraft("");
    setReasonOpen(false);
    toast("已清除错因记录");
  };

  return (
    <>
    <article
      id={`q-${q.id}`}
      onClick={onActivate}
      className={cn(
        "scroll-mt-24 border bg-card transition-colors",
        active ? "border-primary ring-1 ring-primary/35" : "border-border hover:border-primary/45"
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[19px] font-bold leading-none tabular-nums text-primary">
            {padNo(q.no)}
          </span>
          <Badge
            variant="outline"
            className="rounded-none border-primary/40 px-1.5 font-mono text-[11px] font-normal text-primary"
          >
            {typeLabel(q.type)}
          </Badge>
          {q.score != null ? (
            <span className="font-mono text-[11px] text-muted-foreground">{q.score} 分</span>
          ) : null}
          {status ? (
            <Badge
              key={status}
              className={cn(
                "badge-pop rounded-none px-1.5 font-mono text-[11px]",
                status === "correct"
                  ? "bg-correct text-background hover:bg-correct"
                  : "bg-wrong text-background hover:bg-wrong"
              )}
            >
              {status === "correct" ? "答对" : "答错"}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {onToggleFavorite ? (
            <Button
              type="button"
              size="xs"
              variant={favorite ? "default" : "outline"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite();
              }}
              aria-pressed={favorite}
              aria-label={favorite ? "取消收藏" : "收藏题目"}
              title={favorite ? "取消收藏" : "收藏题目"}
              className={cn(
                "rounded-none transition-transform duration-150 ease-out active:scale-95",
                favorite
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "border-border bg-transparent hover:border-primary hover:bg-secondary hover:text-secondary-foreground"
              )}
            >
              <Star className={cn("size-3.5", favorite && "fill-current")} />
              {favorite ? "已收藏" : "收藏"}
            </Button>
          ) : null}
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onOpenScratchpad();
            }}
          >
            <PenLine className="size-3.5" />
            草稿
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation();
              onToggleReveal();
            }}
            className="rounded-none border-border bg-transparent hover:bg-secondary"
          >
            {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            {revealLabel}
          </Button>
        </div>
      </header>

      <div className="px-4 py-4 sm:px-5">
        <MathText text={q.content} className="text-[16px] leading-[1.9]" />

        {q.images.content.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-start gap-3">
            {q.images.content.map((url, i) => (
              <Figure
                key={url}
                url={url}
                alt={`第 ${q.no} 题配图 ${i + 1}`}
                onPreview={onPreviewImage}
              />
            ))}
          </div>
        ) : null}

        {isJudgment && interactive ? (
          <div className="mt-3 flex flex-wrap gap-2 text-[15px]">
            {q.options.map((opt, i) => {
              const state = optionState(i);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    choose(i);
                  }}
                  disabled={graded}
                  aria-pressed={picked.includes(i)}
                  className={cn(
                    "inline-flex items-center gap-2 px-3 py-1.5 text-left disabled:cursor-default",
                    optionRowClass(state)
                  )}
                >
                  <span className={optionBadgeClass(state)}>
                    {String.fromCharCode(65 + i)}
                  </span>
                  <MathText inline text={opt} />
                  {state === "correct" ? (
                    <Check className="size-3.5 text-correct" />
                  ) : state === "wrong" ? (
                    <X className="size-3.5 text-wrong" />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : isJudgment ? (
          <div className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-[15px]">
            {q.options.map((opt, i) => (
              <span key={i} className="inline-flex items-baseline gap-1.5">
                <span className="font-mono text-[13px] text-primary">
                  {String.fromCharCode(65 + i)}.
                </span>
                <MathText inline text={opt} />
              </span>
            ))}
          </div>
        ) : null}

        {!isJudgment && q.options.length > 0 ? (
          interactive ? (
            <ul className="mt-3 space-y-1.5">
              {q.options.map((opt, i) => {
                const oi = String(i);
                const oImgs = q.optionImages[oi] ?? [];
                const state = optionState(i);
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        choose(i);
                      }}
                      disabled={graded}
                      aria-pressed={picked.includes(i)}
                      className={cn(
                        "flex w-full items-start gap-2 px-2.5 py-1.5 text-left text-[15px] leading-[1.8] disabled:cursor-default",
                        optionRowClass(state)
                      )}
                    >
                      <span className={cn("mt-[3px]", optionBadgeClass(state))}>
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <MathText inline text={opt} />
                      </span>
                      {state === "correct" ? (
                        <Check className="mt-1 size-4 shrink-0 text-correct" />
                      ) : state === "wrong" ? (
                        <X className="mt-1 size-4 shrink-0 text-wrong" />
                      ) : null}
                    </button>
                    {oImgs.length > 0 ? (
                      <div className="mt-2 flex flex-wrap items-start gap-2 pl-9">
                        {oImgs.map((url) => (
                          <Figure
                            key={url}
                            url={url}
                            alt={`选项 ${String.fromCharCode(65 + i)} 配图`}
                            onPreview={onPreviewImage}
                            maxHeight="max-h-[150px]"
                          />
                        ))}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {q.options.map((opt, i) => {
                const oi = String(i);
                const oImgs = q.optionImages[oi] ?? [];
                return (
                  <li key={i} className="flex items-start gap-2 text-[15px] leading-[1.8]">
                    <span className="mt-[3px] shrink-0 font-mono text-[13px] text-primary">
                      {String.fromCharCode(65 + i)}.
                    </span>
                    <div className="min-w-0 flex-1">
                      <MathText inline text={opt} />
                      {oImgs.length > 0 ? (
                        <div className="mt-2 flex flex-wrap items-start gap-2">
                          {oImgs.map((url) => (
                            <Figure
                              key={url}
                              url={url}
                              alt={`选项 ${String.fromCharCode(65 + i)} 配图`}
                              onPreview={onPreviewImage}
                              maxHeight="max-h-[150px]"
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : null}

        {interactive && graded ? (
          <div
            className={cn(
              "mt-3 flex flex-wrap items-center justify-between gap-2 border px-3 py-2 font-mono text-[12px]",
              isCorrect
                ? "border-correct/50 bg-correct/10 text-correct"
                : "border-wrong/50 bg-wrong/10 text-wrong"
            )}
          >
            <span className="flex flex-wrap items-center gap-1.5">
              {isCorrect ? (
                <Check className="size-3.5 shrink-0" />
              ) : (
                <X className="size-3.5 shrink-0" />
              )}
              {isCorrect ? "回答正确" : "回答错误"}
              <span className="opacity-60">·</span>
              正确答案：{correctIndexes.map((i) => String.fromCharCode(65 + i)).join("、")}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                redo();
              }}
              className="font-mono text-[11px] underline underline-offset-2 opacity-80 transition-opacity hover:opacity-100"
            >
              重做
            </button>
          </div>
        ) : interactive ? (
          <p className="mt-2.5 font-mono text-[11px] text-muted-foreground">
            {isMultiple
              ? `多选题：已选 ${picked.length} 项，选满自动判分`
              : "点击选项即自动判分，解析可手动展开"}
          </p>
        ) : null}

        {missingOptions ? (
          <p className="mt-3 font-mono text-[12px] text-muted-foreground">
            （原站数据缺少选项）
          </p>
        ) : null}

        {q.points.length > 0 ? (
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              考点
            </span>
            {q.points.map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPoint(pid);
                }}
                className="border border-border px-1.5 py-0.5 text-left font-serif text-[12px] leading-snug text-muted-foreground transition-colors hover:border-primary hover:bg-secondary hover:text-secondary-foreground"
              >
                {pointLabels.get(pid) ?? "未命名考点"}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <Collapsible open={revealed}>
        <CollapsibleContent className="overflow-hidden data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1 data-[state=open]:duration-200 data-[state=open]:ease-[cubic-bezier(0.23,1,0.32,1)]">
          <div className="border-t border-border bg-secondary/45 px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Answer · 答案
              </span>
              <span className="font-serif text-[17px] font-semibold text-primary">
                <MathText inline text={formatAnswer(q)} />
              </span>
            </div>

            {q.analysis.solution ? (
              <div className="mt-3">
                <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Analysis · 解析
                </p>
                <MathText
                  text={q.analysis.solution}
                  className="prose-math text-[15px] leading-[1.9]"
                />
              </div>
            ) : null}

            {q.images.analysis.length > 0 ? (
              <div className="mt-3 flex flex-wrap items-start gap-3">
                {q.images.analysis.map((url, i) => (
                  <Figure
                    key={url}
                    url={url}
                    alt={`第 ${q.no} 题解析配图 ${i + 1}`}
                    onPreview={onPreviewImage}
                  />
                ))}
              </div>
            ) : null}

            {q.analysis.core || q.analysis.tip || q.analysis.formula ? (
              <dl className="mt-4 space-y-2 border-t border-border/70 pt-3 text-[13px] leading-relaxed">
                {q.analysis.core ? (
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      考点
                    </dt>
                    <dd className="min-w-0 flex-1">
                      <MathText inline text={q.analysis.core} />
                    </dd>
                  </div>
                ) : null}
                {q.analysis.tip ? (
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      提示
                    </dt>
                    <dd className="min-w-0 flex-1">
                      <MathText inline text={q.analysis.tip} />
                    </dd>
                  </div>
                ) : null}
                {q.analysis.formula ? (
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      公式
                    </dt>
                    <dd className="min-w-0 flex-1">
                      <MathText inline text={q.analysis.formula} />
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {q.animationUrl ? (
              <a
                href={q.animationUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="mt-3 inline-flex items-center gap-1 font-mono text-[12px] text-primary underline underline-offset-4 hover:text-primary/80"
              >
                <ExternalLink className="size-3.5" />
                动态演示
              </a>
            ) : null}

            {!hasAnswerBlock && !q.answer ? (
              <p className="mt-2 font-mono text-[12px] text-muted-foreground">
                （原站暂无解析内容）
              </p>
            ) : null}
          </div>
        </CollapsibleContent>
      </Collapsible>

      {reason ? (
        <div className="border-t border-border px-4 py-3 sm:px-5">
          <div className="border-l-2 border-wrong bg-wrong/8 py-2 pl-3 pr-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-wrong">
                  Why Wrong · 错因记录
                </span>
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {formatReasonTime(reason.updatedAt)}
                </span>
              </div>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  openReason();
                }}
                className="h-auto shrink-0 px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-primary"
              >
                <NotebookPen className="size-3" />
                编辑
              </Button>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words font-serif text-[14px] leading-[1.75] text-foreground">
              {reason.text}
            </p>
          </div>
        </div>
      ) : null}

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 sm:px-5">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Mark · 批改
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={status === "correct" ? "default" : "outline"}
            onClick={(e) => {
              e.stopPropagation();
              onMark("correct");
            }}
            aria-pressed={status === "correct"}
            className={cn(
              "rounded-none transition-transform duration-150 ease-out active:scale-95",
              status === "correct"
                ? "bg-correct text-background hover:bg-correct/90"
                : "border-border bg-transparent hover:border-correct hover:bg-correct/10 hover:text-correct"
            )}
          >
            <Check className="size-3.5" />
            答对
          </Button>
          <Button
            type="button"
            size="xs"
            variant={status === "wrong" ? "default" : "outline"}
            onClick={(e) => {
              e.stopPropagation();
              onMark("wrong");
            }}
            aria-pressed={status === "wrong"}
            className={cn(
              "rounded-none transition-transform duration-150 ease-out active:scale-95",
              status === "wrong"
                ? "bg-wrong text-background hover:bg-wrong/90"
                : "border-border bg-transparent hover:border-wrong hover:bg-wrong/10 hover:text-wrong"
            )}
          >
            <X className="size-3.5" />
            答错
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation();
              openReason();
            }}
            aria-label="记录错因"
            className={cn(
              "rounded-none transition-transform duration-150 ease-out active:scale-95",
              reason
                ? "border-wrong/60 bg-wrong/10 text-wrong hover:border-wrong hover:bg-wrong/15 hover:text-wrong"
                : "border-border bg-transparent hover:border-primary hover:bg-secondary hover:text-secondary-foreground"
            )}
          >
            <NotebookPen className="size-3.5" />
            {reason ? "已记错因" : "错因"}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onToggleReveal();
            }}
            className="sm:hidden"
          >
            <ChevronDown className={cn("size-3.5 transition-transform", revealed && "rotate-180")} />
            {interactive ? "解析" : "答案"}
          </Button>
        </div>
      </footer>
    </article>

    <Dialog open={reasonOpen} onOpenChange={setReasonOpen}>
      <DialogContent
        className="gap-4 rounded-none border-border bg-card sm:max-w-lg"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          textareaRef.current?.focus();
          textareaRef.current?.setSelectionRange(draft.length, draft.length);
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-serif text-[19px] text-primary">记录错因</DialogTitle>
          <DialogDescription className="font-mono text-[11px] leading-relaxed text-muted-foreground">
            {q.year} 年 · 第 {padNo(q.no)} 题 · 写下这道题为什么错，复习时回看。仅保存在本机浏览器。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {PRESET_REASONS.map((tag) => {
              const picked = draft
                .split("；")
                .map((s) => s.trim())
                .includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={picked}
                  className={cn(
                    "border px-2 py-1 font-serif text-[12px] leading-none transition-colors",
                    picked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:border-primary hover:bg-secondary hover:text-secondary-foreground"
                  )}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <Textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={5000}
            rows={5}
            placeholder="例如：忘了验证洛必达法则的使用条件 / 分部积分符号写反 / 漏了定义域 x>0 …"
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                saveReason();
              }
            }}
            className="min-h-[128px] rounded-none border-border bg-paper-2 font-serif text-[14px] leading-relaxed shadow-none"
          />
          <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
            <span>Ctrl / ⌘ + Enter 保存</span>
            <span className="tabular-nums">{draft.length} / 5000</span>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <div>
            {reason ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearReason}
                className="rounded-none text-wrong hover:bg-wrong/10 hover:text-wrong"
              >
                <Trash2 className="size-3.5" />
                清除错因
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-none border-border bg-transparent hover:bg-secondary"
              >
                取消
              </Button>
            </DialogClose>
            <Button
              type="button"
              size="sm"
              onClick={saveReason}
              disabled={!draft.trim()}
              className="rounded-none transition-transform duration-150 ease-out active:scale-95"
            >
              保存错因
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
