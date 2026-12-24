"use client";

import { Check, ChevronDown, ExternalLink, Eye, EyeOff, PenLine, X } from "lucide-react";
import { MathText } from "@/components/math-text";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { padNo, typeLabel } from "@/lib/labels";
import type { MarkStatus, Question } from "@/lib/types";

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
        src={url}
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

  return (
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

        <div className="flex items-center gap-1.5">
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
            {revealed ? "收起答案" : "显示答案"}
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

        {isJudgment ? (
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
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onToggleReveal();
            }}
            className="sm:hidden"
          >
            <ChevronDown className={cn("size-3.5 transition-transform", revealed && "rotate-180")} />
            答案
          </Button>
        </div>
      </footer>
    </article>
  );
}
