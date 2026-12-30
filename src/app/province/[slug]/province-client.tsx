"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ListTree } from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { BackBar } from "@/components/back-bar";
import { KnowledgeSidebar, type PointStatus } from "@/components/knowledge-sidebar";
import { PracticeTrailSheet } from "@/components/practice-trail-sheet";
import { ScratchpadSheet } from "@/components/scratchpad-sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { fetchCatalog, fetchSubject } from "@/lib/data";
import { padNo } from "@/lib/labels";
import { STORAGE_KEYS, usePersistentState } from "@/lib/storage";
import type { Catalog, MarkStatus, SubjectData, TrailRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

function yearsRange(years: number[]): string {
  if (!years.length) return "—";
  const min = Math.min(...years);
  const max = Math.max(...years);
  return min === max ? `${max}` : `${min}–${max}`;
}

function ProvincePageInner() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const searchParams = useSearchParams();
  const router = useRouter();
  const querySubject = searchParams.get("subject") ?? "";
  const queryPoint = searchParams.get("point") ?? "";
  const queryChapter = searchParams.get("chapter") ?? "";

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [subject, setSubject] = useState<SubjectData | null>(null);
  const [subjectLoading, setSubjectLoading] = useState(false);
  const [subjectError, setSubjectError] = useState<string | null>(null);

  const [mobileTreeOpen, setMobileTreeOpen] = useState(false);
  const [trailOpen, setTrailOpen] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);

  const [trail, setTrail] = usePersistentState<TrailRecord[]>(STORAGE_KEYS.trail, []);
  const [records, setRecords] = usePersistentState<Record<string, MarkStatus>>(
    STORAGE_KEYS.records,
    {}
  );

  const loadCatalog = useCallback(() => {
    setCatalogLoading(true);
    setCatalogError(null);
    fetchCatalog()
      .then((c) => setCatalog(c))
      .catch((e: unknown) => setCatalogError(e instanceof Error ? e.message : "目录加载失败"))
      .finally(() => setCatalogLoading(false));
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const province = useMemo(
    () => catalog?.provinces.find((p) => p.slug === slug) ?? null,
    [catalog, slug]
  );

  const subjectMeta = useMemo(() => {
    if (!province) return null;
    return province.subjects.find((s) => s.id === querySubject) ?? province.subjects[0] ?? null;
  }, [province, querySubject]);

  const subjectId = subjectMeta?.id ?? "";

  useEffect(() => {
    if (!subjectId) return;
    let cancelled = false;
    setSubjectLoading(true);
    setSubjectError(null);
    fetchSubject(subjectId)
      .then((data) => {
        if (!cancelled) setSubject(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setSubject(null);
          setSubjectError(e instanceof Error ? e.message : "题库加载失败");
        }
      })
      .finally(() => {
        if (!cancelled) setSubjectLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [subjectId]);

  const activeSubject = subject && subject.id === subjectId ? subject : null;

  const pointLabels = useMemo(() => {
    const map = new Map<string, string>();
    activeSubject?.tree.forEach((ch) =>
      ch.sections.forEach((sec) => sec.points.forEach((pt) => map.set(pt.id, pt.label)))
    );
    return map;
  }, [activeSubject]);

  const chapterMeta = useMemo(() => {
    const map = new Map<string, { label: string; pointIds: Set<string> }>();
    activeSubject?.tree.forEach((ch) => {
      const pointIds = new Set<string>();
      ch.sections.forEach((sec) => sec.points.forEach((pt) => pointIds.add(pt.id)));
      map.set(ch.id, { label: ch.label, pointIds });
    });
    return map;
  }, [activeSubject]);

  const selectedPointId =
    queryPoint && pointLabels.has(queryPoint) ? queryPoint : null;
  const selectedChapterId =
    !selectedPointId && queryChapter && chapterMeta.has(queryChapter)
      ? queryChapter
      : null;
  const selectedChapterLabel = selectedChapterId
    ? chapterMeta.get(selectedChapterId)?.label ?? ""
    : "";

  // 选中章节时，该章下所有子点都参与高亮
  const matchPointIds = useMemo<Set<string> | null>(() => {
    if (selectedPointId) return new Set([selectedPointId]);
    if (selectedChapterId) return chapterMeta.get(selectedChapterId)?.pointIds ?? null;
    return null;
  }, [selectedPointId, selectedChapterId, chapterMeta]);

  const setQuery = (
    nextSubject: string,
    nextPoint: string | null,
    nextChapter: string | null = null
  ) => {
    const qs = new URLSearchParams();
    qs.set("subject", nextSubject);
    if (nextPoint) qs.set("point", nextPoint);
    if (nextChapter) qs.set("chapter", nextChapter);
    router.replace(`/province/${slug}?${qs.toString()}`, { scroll: false });
  };

  const handleSelectPoint = (id: string | null) => {
    setMobileTreeOpen(false);
    setQuery(subjectId, id, null);
  };

  const handleSelectChapter = (id: string | null) => {
    setMobileTreeOpen(false);
    setQuery(subjectId, null, id && chapterMeta.has(id) ? id : null);
  };

  const handleSubjectChange = (id: string) => {
    setQuery(id, null);
  };

  const allQuestions = useMemo(() => activeSubject?.questions ?? [], [activeSubject]);

  const pointCounts = useMemo(() => {
    const m = new Map<string, number>();
    allQuestions.forEach((q) => q.points.forEach((pid) => m.set(pid, (m.get(pid) ?? 0) + 1)));
    return m;
  }, [allQuestions]);

  const pointStatus = useMemo(() => {
    const m = new Map<string, PointStatus>();
    const acc = new Map<string, { correct: number; wrong: number; total: number }>();
    allQuestions.forEach((q) => {
      const st = records[q.id];
      q.points.forEach((pid) => {
        const a = acc.get(pid) ?? { correct: 0, wrong: 0, total: 0 };
        a.total += 1;
        if (st === "correct") a.correct += 1;
        else if (st === "wrong") a.wrong += 1;
        acc.set(pid, a);
      });
    });
    acc.forEach((a, pid) => {
      if (a.wrong > 0) m.set(pid, "wrong");
      else if (a.correct > 0 && a.correct === a.total) m.set(pid, "correct");
      else if (a.correct > 0) m.set(pid, "partial");
    });
    return m;
  }, [allQuestions, records]);

  const questionsByYear = useMemo(() => {
    const map = new Map<number, SubjectData["questions"]>();
    if (!activeSubject) return map;
    activeSubject.years.forEach((y) => {
      map.set(
        y,
        activeSubject.questions.filter((q) => q.year === y)
      );
    });
    return map;
  }, [activeSubject]);

  const filterStats = useMemo(() => {
    if (!matchPointIds) return null;
    let total = 0;
    let years = 0;
    questionsByYear.forEach((qs) => {
      const n = qs.filter((q) => q.points.some((pid) => matchPointIds.has(pid))).length;
      if (n > 0) {
        total += n;
        years += 1;
      }
    });
    return { total, years };
  }, [matchPointIds, questionsByYear]);

  const handleMark = (q: { id: string; no: string; year: number; type: string }, status: MarkStatus) => {
    if (!province || !activeSubject) return;
    const prev = records[q.id];
    if (prev === status) {
      setRecords((prevRec) => {
        const next = { ...prevRec };
        delete next[q.id];
        return next;
      });
      setTrail((prevTrail) => prevTrail.filter((t) => t.questionId !== q.id));
      return;
    }
    setRecords((prevRec) => ({ ...prevRec, [q.id]: status }));
    const rec: TrailRecord = {
      id: `${q.id}-${Date.now()}`,
      ts: Date.now(),
      subjectId: activeSubject.id,
      province: province.name,
      subjectName: activeSubject.shortName,
      year: q.year,
      questionId: q.id,
      no: q.no,
      type: q.type,
      status,
    };
    setTrail((prevTrail) => [rec, ...prevTrail.filter((t) => t.questionId !== q.id)].slice(0, 300));
    toast.success(
      status === "correct" ? `第 ${q.no} 题 · 已标记答对` : `第 ${q.no} 题 · 已标记答错`
    );
  };

  const sidebarProps = {
    subject: activeSubject,
    year: null,
    selectedPointId,
    selectedChapterId,
    onSelectPoint: handleSelectPoint,
    onSelectChapter: handleSelectChapter,
    activePointIds: new Set<string>(),
    pointCounts,
    pointStatus,
    yearQuestionCount: allQuestions.length,
  };

  const selectedPointLabel = selectedPointId ? pointLabels.get(selectedPointId) ?? "" : "";

  // ---------- loading / not found ----------
  if (catalogLoading && !catalog) {
    return (
      <div className="relative min-h-screen">
        <div className="paper-grain" aria-hidden="true" />
        <SiteHeader trailCount={trail.length} onOpenTrail={() => setTrailOpen(true)} onOpenScratchpad={() => setScratchOpen(true)} />
        <main className="relative z-10 mx-auto w-full max-w-[1200px] px-4 pb-24 pt-6 sm:px-6">
          <Skeleton className="h-8 w-40 rounded-none" />
          <Skeleton className="mt-4 h-32 w-full rounded-none" />
          <div className="mt-6 grid gap-6 lg:grid-cols-[272px_minmax(0,1fr)]">
            <Skeleton className="hidden h-[420px] w-full rounded-none lg:block" />
            <div className="space-y-4">
              <Skeleton className="h-20 w-full rounded-none" />
              <Skeleton className="h-20 w-full rounded-none" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!province) {
    return (
      <div className="relative min-h-screen">
        <div className="paper-grain" aria-hidden="true" />
        <SiteHeader trailCount={trail.length} onOpenTrail={() => setTrailOpen(true)} onOpenScratchpad={() => setScratchOpen(true)} />
        <main className="relative z-10 mx-auto w-full max-w-[1200px] px-4 pb-24 pt-6 sm:px-6">
          <BackBar href="/" label="返回省份选择" />
          <div className="border border-border bg-card px-6 py-16 text-center">
            <p className="font-serif text-xl">未找到该省份</p>
            <p className="mt-2 text-[13px] text-muted-foreground">
              {catalogError ? `目录加载失败：${catalogError}` : "请从首页重新选择省份。"}
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4 rounded-none">
              <Link href="/">回到首页</Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <div className="paper-grain" aria-hidden="true" />

      <SiteHeader
        trailCount={trail.length}
        onOpenTrail={() => setTrailOpen(true)}
        onOpenScratchpad={() => setScratchOpen(true)}
      />

      <main className="relative z-10 mx-auto w-full max-w-[1200px] px-4 pb-24 pt-5 sm:px-6">
        <BackBar
          href="/"
          label="返回省份选择"
          crumbs={`首页 / ${province.name}${subjectMeta ? ` / ${subjectMeta.shortName}` : ""}`}
        />

        {/* 省份标题 */}
        <section className="border border-border bg-card px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Province · {province.name}
              </p>
              <h1 className="mt-1.5 font-serif text-[28px] leading-tight sm:text-[32px]">
                {province.name} · {subjectMeta?.shortName === "英语" ? "英语模拟卷" : "历年数学真题"}
              </h1>
              <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                {subjectMeta?.name ?? "—"} · {subjectMeta?.paperCount ?? 0} 套试卷 ·{" "}
                {subjectMeta?.questionCount ?? 0} 题 · 覆盖{" "}
                {subjectMeta ? yearsRange(subjectMeta.years) : "—"} 年
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-none border-border bg-transparent hover:bg-secondary lg:hidden"
                onClick={() => setMobileTreeOpen(true)}
              >
                <ListTree className="size-4" />
                考点分类
              </Button>
            </div>
          </div>

          {province.subjects.length > 1 ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                科目
              </span>
              <ToggleGroup
                type="single"
                value={subjectId}
                onValueChange={(v) => {
                  if (v) handleSubjectChange(v);
                }}
                variant="outline"
                className="rounded-none"
              >
                {province.subjects.map((s) => (
                  <ToggleGroupItem
                    key={s.id}
                    value={s.id}
                    className="rounded-none px-3 font-serif text-sm"
                  >
                    {s.shortName}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          ) : null}

          <p className="mt-4 border-t border-border/70 pt-3 font-mono text-[10px] leading-relaxed text-muted-foreground">
            左侧按考纲选择：点击章节标题（大点）整章题号高亮，点击具体考点跨年份按考点高亮；右侧显示历年题号，点击题号进入题目。
            答对 / 答错的题号整格显示绿 / 红。
          </p>
        </section>

        {/* 侧边栏 + 题号墙 */}
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[272px_minmax(0,1fr)]">
          <aside className="hidden border border-border bg-card lg:sticky lg:top-20 lg:block lg:h-[calc(100vh-6rem)]">
            <KnowledgeSidebar {...sidebarProps} />
          </aside>

          <div className="min-w-0">
            {/* 当前筛选提示 */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border border-border bg-card px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Filter · 知识点筛选
                </span>
                {selectedPointId || selectedChapterId ? (
                  <Badge
                    variant="secondary"
                    className="gap-1 rounded-none px-2 py-0.5 font-serif text-[12px] font-normal"
                  >
                    {selectedPointId ? "当前考点" : "当前章节"}：
                    {selectedPointId ? selectedPointLabel : selectedChapterLabel}
                    <button
                      type="button"
                      onClick={() => handleSelectPoint(null)}
                      aria-label="清除考点筛选"
                      className="ml-0.5 font-mono text-[11px] hover:text-primary"
                    >
                      ×
                    </button>
                  </Badge>
                ) : (
                  <span className="text-[12px] text-muted-foreground">全部考点（未筛选）</span>
                )}
              </div>
              <span className="font-mono text-[11px] text-muted-foreground">
                {filterStats
                  ? `该${selectedPointId ? "考点" : "章节"}共 ${filterStats.total} 题 · 分布 ${filterStats.years} 个年份`
                  : `共 ${allQuestions.length} 题 · ${activeSubject?.years.length ?? 0} 个年份`}
              </span>
            </div>

            {subjectError ? (
              <div className="flex flex-col items-start gap-3 border border-destructive/40 bg-card p-5">
                <p className="text-sm">题库加载失败：{subjectError}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-none"
                  onClick={() => {
                    setSubject(null);
                    setSubjectLoading(true);
                    fetchSubject(subjectId)
                      .then(setSubject)
                      .catch((e: unknown) =>
                        setSubjectError(e instanceof Error ? e.message : "题库加载失败")
                      )
                      .finally(() => setSubjectLoading(false));
                  }}
                >
                  重新加载
                </Button>
              </div>
            ) : subjectLoading || !activeSubject ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="border border-border bg-card p-4">
                    <Skeleton className="h-5 w-20 rounded-none" />
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {Array.from({ length: 12 }).map((__, j) => (
                        <Skeleton key={j} className="h-10 w-10 rounded-none" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {(activeSubject.years ?? []).map((y) => {
                  const qs = questionsByYear.get(y) ?? [];
                  const matchCount = matchPointIds
                    ? qs.filter((q) => q.points.some((pid) => matchPointIds.has(pid))).length
                    : null;
                  return (
                    <section key={y} className="border border-border bg-card">
                      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                        <div className="flex items-baseline gap-3">
                          <span className="font-mono text-[20px] font-bold leading-none tabular-nums text-primary">
                            {y}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {qs.length} 题
                            {matchPointIds
                              ? ` · 该${selectedPointId ? "考点" : "章节"} ${matchCount} 题`
                              : ""}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                          {y} · Paper
                        </span>
                      </header>
                      <div className="flex flex-wrap gap-1.5 px-4 py-3">
                        {qs.map((q) => {
                          const matched = matchPointIds
                            ? q.points.some((pid) => matchPointIds.has(pid))
                            : false;
                          const dimmed = Boolean(matchPointIds) && !matched;
                          const st = records[q.id];
                          const href = `/province/${slug}/question/${q.id}?subject=${subjectId}${
                            selectedPointId
                              ? `&point=${selectedPointId}`
                              : selectedChapterId
                                ? `&chapter=${selectedChapterId}`
                                : ""
                          }`;
                          return (
                            <Link
                              key={q.id}
                              href={href}
                              title={`${y} 年第 ${q.no} 题${st ? (st === "correct" ? " · 答对" : " · 答错") : ""}`}
                              className={cn(
                                "flex h-10 min-w-10 items-center justify-center border px-2 font-mono text-[13px] tabular-nums no-underline transition-colors",
                                st === "correct"
                                  ? "border-correct bg-correct text-background hover:bg-correct/90"
                                  : st === "wrong"
                                    ? "border-wrong bg-wrong text-background hover:bg-wrong/90"
                                    : matched
                                      ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                                      : dimmed
                                        ? "border-border text-muted-foreground/45 hover:border-primary hover:text-primary"
                                        : "border-border text-foreground/85 hover:border-primary hover:bg-secondary hover:text-secondary-foreground",
                                st && dimmed && "opacity-45 hover:opacity-100",
                                st && matched && "ring-2 ring-primary ring-inset"
                              )}
                            >
                              {padNo(q.no)}
                            </Link>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-5 font-mono text-[10px] leading-relaxed text-muted-foreground">
          <span>蓝晒图鉴主题 · 原创数字蓝晒装饰 · 真题与解析整理自公开题库</span>
          <span>本地数据 · 做题记录仅保存在本机浏览器</span>
        </footer>
      </main>

      <PracticeTrailSheet
        open={trailOpen}
        onOpenChange={setTrailOpen}
        trail={trail}
        onClear={() => {
          setTrail([]);
          toast.success("已清空做题轨迹");
        }}
        onJump={(rec) => {
          setTrailOpen(false);
          const p = catalog?.provinces.find((x) => x.name === rec.province);
          if (!p) {
            toast.error("该省份已不在当前题库中");
            return;
          }
          router.push(
            `/province/${p.slug}/question/${rec.questionId}?subject=${rec.subjectId}`
          );
        }}
      />

      <ScratchpadSheet open={scratchOpen} onOpenChange={setScratchOpen} />

      <Sheet open={mobileTreeOpen} onOpenChange={setMobileTreeOpen}>
        <SheetContent
          side="left"
          className="flex w-[88vw] max-w-[330px] flex-col gap-0 rounded-none border-r border-border bg-background p-0"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>知识点分类</SheetTitle>
            <SheetDescription>按考纲章节与考点筛选题号</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1">
            <KnowledgeSidebar {...sidebarProps} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default function ProvincePage() {
  return (
    <Suspense fallback={null}>
      <ProvincePageInner />
    </Suspense>
  );
}
