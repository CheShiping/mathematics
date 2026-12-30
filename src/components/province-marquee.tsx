"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CatalogProvince } from "@/lib/types";
import { cn } from "@/lib/utils";

function yearsRange(years: number[]): string {
  if (!years.length) return "";
  const min = Math.min(...years);
  const max = Math.max(...years);
  return min === max ? `${max}` : `${min}–${max}`;
}

function ProvinceCard({
  p,
  index,
  duplicate,
}: {
  p: CatalogProvince;
  index: number;
  duplicate?: boolean;
}) {
  const papers = p.subjects.reduce((s, x) => s + x.paperCount, 0);
  const questions = p.subjects.reduce((s, x) => s + x.questionCount, 0);
  const years = p.subjects.flatMap((x) => x.years);
  return (
    <Link
      href={`/province/${p.slug}`}
      tabIndex={duplicate ? -1 : undefined}
      className="group flex w-[228px] shrink-0 flex-col justify-between border border-border bg-card px-4 py-3.5 no-underline transition-colors hover:border-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          Province {String(index + 1).padStart(2, "0")}
        </span>
        <Badge
          variant="outline"
          className="rounded-none border-primary/35 px-1.5 font-mono text-[10px] font-normal text-primary"
        >
          {p.subjects.length > 1 ? `${p.subjects.length} 科目` : p.subjects[0]?.shortName ?? "科目"}
        </Badge>
      </div>
      <div className="mt-4 flex items-end justify-between gap-2">
        <span className="font-serif text-[24px] leading-none text-foreground">{p.name}</span>
        <ArrowRight className="size-4 -translate-x-1 text-primary opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
      </div>
      <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
        <span>
          {papers} 套 · {questions} 题
        </span>
        <span>{yearsRange(years)}</span>
      </div>
    </Link>
  );
}

function MarqueeRow({
  items,
  reverse,
}: {
  items: Array<{ p: CatalogProvince; i: number }>;
  reverse?: boolean;
}) {
  return (
    <div className="marquee">
      <div className={cn("marquee-track", reverse && "marquee-track-reverse")}>
        {[0, 1].map((copy) => (
          <div
            key={copy}
            className="marquee-group"
            aria-hidden={copy === 1 ? "true" : undefined}
          >
            {items.map(({ p, i }) => (
              <ProvinceCard key={`${copy}-${p.slug}`} p={p} index={i} duplicate={copy === 1} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProvinceMarquee({ provinces }: { provinces: CatalogProvince[] }) {
  const indexed = provinces.map((p, i) => ({ p, i }));
  const rowA = indexed.filter((x) => x.i % 2 === 0);
  const rowB = indexed.filter((x) => x.i % 2 === 1);
  return (
    <div className="space-y-3" aria-label="省份列表">
      <MarqueeRow items={rowA} />
      <MarqueeRow items={rowB} reverse />
    </div>
  );
}
