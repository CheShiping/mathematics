import { CyanotypeBranch } from "@/components/botanical-art";
import type { Catalog } from "@/lib/types";

const STAT_LABELS: Array<{ key: keyof Catalog["totals"]; label: string; unit: string }> = [
  { key: "provinces", label: "省份", unit: "PROVINCES" },
  { key: "subjects", label: "科目", unit: "SUBJECTS" },
  { key: "papers", label: "套试卷", unit: "PAPERS" },
  { key: "questions", label: "道真题", unit: "QUESTIONS" },
  { key: "images", label: "幅配图", unit: "FIGURES" },
];

export function Hero({ totals }: { totals: Catalog["totals"] | null }) {
  return (
    <section
      id="top"
      className="relative overflow-hidden border border-primary bg-atlas-blue text-atlas-paper"
    >
      <div className="blueprint-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <CyanotypeBranch className="pointer-events-none absolute -right-10 top-1/2 hidden h-[430px] w-[430px] -translate-y-1/2 opacity-90 md:block" />
      <div className="relative z-10 max-w-[760px] px-6 py-10 sm:px-10 sm:py-14">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-atlas-wash">
          Plate 00 · 专升本数学 · 英语历年真题图鉴
        </p>
        <h1 className="mt-4 font-serif text-[34px] leading-[1.15] tracking-[-0.02em] sm:text-[44px]">
          专升本数学 · 英语 · 历年真题
        </h1>
        <p className="mt-4 max-w-[560px] font-serif text-[17px] leading-[1.7] text-atlas-veil">
          按省份与年份逐卷展开：左侧考纲题型分类高亮，右侧逐题呈现题目、选项、答案与解析；
          答对答错、即时判分、错题收集、收藏题目与草稿纸都收在同一页。
        </p>

        <div className="mt-8 flex flex-wrap items-end gap-x-6 gap-y-4 sm:gap-x-8">
          {STAT_LABELS.map((s) => (
            <div key={s.key} className="min-w-[64px]">
              <div className="font-mono text-[28px] leading-none tabular-nums text-atlas-paper">
                {totals ? totals[s.key] : "—"}
              </div>
              <div className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-atlas-wash">
                {s.label} · {s.unit}
              </div>
            </div>
          ))}
        </div>

        <p className="mt-7 font-mono text-[11px] tracking-[0.08em] text-atlas-wash/80">
          图版说明：枝状标本为原创数字蓝晒习作，与真题内容无关，仅作页面装饰。
        </p>
      </div>
    </section>
  );
}
