"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { BackBar } from "@/components/back-bar";
import { QuestionCard } from "@/components/question-card";
import { QuestionRail, type RailItem } from "@/components/question-rail";
import { WrongBookSheet, FavoritesSheet } from "@/components/collection-sheet";
import { ScratchpadSheet } from "@/components/scratchpad-sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { fetchCatalog, fetchSubject } from "@/lib/data";
import { padNo } from "@/lib/labels";
import { useCollections, type CollectionMeta } from "@/lib/collections";
import { withBasePath } from "@/lib/paths";
import type { Catalog, CollectionRecord, MarkStatus, Question, SubjectData } from "@/lib/types";

function QuestionPageInner() {
  const params = useParams<{ slug: string; qid: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const qid = typeof params?.qid === "string" ? params.qid : "";
  const searchParams = useSearchParams();
  const router = useRouter();
  const querySubject = searchParams.get("subject") ?? "";
  const queryPoint = searchParams.get("point") ?? "";
  const queryChapter = searchParams.get("chapter") ?? "";

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [subject, setSubject] = useState<SubjectData | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState<"province" | "question" | null>(null);

  const [revealed, setRevealed] = useState(false);
  const [wrongOpen, setWrongOpen] = useState(false);
  const [favOpen, setFavOpen] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const {
    records,
    wrongItems,
    wrongbook,
    favorites,
    setStatus,
    dismissWrong,
    clearWrong,
    toggleFavorite,
    removeFavorite,
    clearFavorites,
  } = useCollections();

  const loadCatalog = useCallback(() => {
    setCatalogLoading(true);
    fetchCatalog()
      .then((c) => setCatalog(c))
      .catch(() => setCatalog(null))
      .finally(() => setCatalogLoading(false));
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const province = useMemo(
    () => catalog?.provinces.find((p) => p.slug === slug) ?? null,
    [catalog, slug]
  );

  // 记录已加载的科目，同科目内切题时无需重新拉取（避免右侧题号栏被卸载重置）
  const subjectRef = useRef<SubjectData | null>(null);
  useEffect(() => {
    subjectRef.current = subject;
  }, [subject]);

  // 找到 qid 所属的科目（优先 URL 中的 subject）
  useEffect(() => {
    if (!catalog || !slug || !qid) return;
    const prov = catalog.provinces.find((p) => p.slug === slug);
    if (!prov) {
      setNotFound("province");
      setLoading(false);
      return;
    }
    // 同一科目内切换题目：直接用已加载数据切换，保留右侧题号栏的翻页状态
    const cached = subjectRef.current;
    if (cached && (!querySubject || cached.id === querySubject)) {
      const cachedQ = cached.questions.find((x) => x.id === qid);
      if (cachedQ) {
        setNotFound(null);
        setLoading(false);
        setQuestion(cachedQ);
        setRevealed(false);
        return;
      }
    }
    let cancelled = false;
    setLoading(true);
    setNotFound(null);
    setSubject(null);
    setQuestion(null);
    const ordered = [...prov.subjects].sort((a, b) => {
      const av = a.id === querySubject ? 0 : 1;
      const bv = b.id === querySubject ? 0 : 1;
      return av - bv;
    });
    (async () => {
      for (const meta of ordered) {
        try {
          const data = await fetchSubject(meta.id);
          const q = data.questions.find((x) => x.id === qid);
          if (q) {
            if (!cancelled) {
              setSubject(data);
              setQuestion(q);
              setRevealed(false);
            }
            return;
          }
        } catch {
          // try next subject
        }
      }
      if (!cancelled) setNotFound("question");
    })().finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [catalog, slug, qid, querySubject]);

  const subjectId = subject?.id ?? "";

  const pointLabels = useMemo(() => {
    const map = new Map<string, string>();
    subject?.tree.forEach((ch) =>
      ch.sections.forEach((sec) => sec.points.forEach((pt) => map.set(pt.id, pt.label)))
    );
    return map;
  }, [subject]);

  const chapterInfo = useMemo(() => {
    const map = new Map<string, { label: string; pointIds: Set<string> }>();
    subject?.tree.forEach((ch) => {
      const pointIds = new Set<string>();
      ch.sections.forEach((sec) => sec.points.forEach((pt) => pointIds.add(pt.id)));
      map.set(ch.id, { label: ch.label, pointIds });
    });
    return map;
  }, [subject]);

  const questionPoints = question?.points ?? [];
  const queryPointValid =
    queryPoint && questionPoints.includes(queryPoint) ? queryPoint : null;
  // 从题号墙点进来时可能带着整章筛选（&chapter=...）
  const queryChapterValid =
    !queryPointValid && queryChapter && chapterInfo.has(queryChapter) ? queryChapter : null;
  const chapterMode = queryChapterValid !== null;
  const activeChapter = queryChapterValid ? chapterInfo.get(queryChapterValid) ?? null : null;
  const activePointId = chapterMode ? null : queryPointValid ?? questionPoints[0] ?? null;
  const activePointLabel = chapterMode
    ? activeChapter?.label ?? ""
    : activePointId
      ? pointLabels.get(activePointId) ?? ""
      : "";

  const pointOptions = useMemo(
    () =>
      questionPoints.map((pid) => ({
        id: pid,
        label: pointLabels.get(pid) ?? "未命名考点",
      })),
    [questionPoints, pointLabels]
  );

  const railItems: RailItem[] = useMemo(() => {
    if (!subject) return [];
    if (activeChapter) {
      return subject.questions
        .filter((x) => x.points.some((pid) => activeChapter.pointIds.has(pid)))
        .map((x) => ({ id: x.id, year: x.year, no: x.no, status: records[x.id] }));
    }
    if (!activePointId) return [];
    return subject.questions
      .filter((x) => x.points.includes(activePointId))
      .map((x) => ({ id: x.id, year: x.year, no: x.no, status: records[x.id] }));
  }, [subject, activePointId, activeChapter, records]);

  const yearQuestions = useMemo(
    () => (subject && question ? subject.questions.filter((x) => x.year === question.year) : []),
    [subject, question]
  );

  const backHref = `/province/${slug}?subject=${subjectId}${
    queryChapterValid
      ? `&chapter=${queryChapterValid}`
      : queryPointValid
        ? `&point=${queryPointValid}`
        : ""
  }`;

  const railQuery = queryChapterValid
    ? `?subject=${subjectId}&chapter=${queryChapterValid}`
    : `?subject=${subjectId}${activePointId ? `&point=${activePointId}` : ""}`;

  const switchPoint = (pid: string) => {
    if (!qid || !subjectId) return;
    const qs = new URLSearchParams({ subject: subjectId, point: pid });
    router.replace(`/province/${slug}/question/${qid}?${qs.toString()}`, { scroll: false });
  };

  // 右侧题号栏列表中的上一题 / 下一题（按当前筛选上下文）
  const railIndex = question ? railItems.findIndex((x) => x.id === question.id) : -1;
  const prevRail = railIndex > 0 ? railItems[railIndex - 1] : null;
  const nextRail =
    railIndex >= 0 && railIndex < railItems.length - 1 ? railItems[railIndex + 1] : null;

  const metaOf = (
    q: Question,
    subj: SubjectData,
    prov: { name: string }
  ): CollectionMeta => ({
    subjectId: subj.id,
    province: prov.name,
    subjectName: subj.shortName,
    year: q.year,
    questionId: q.id,
    no: q.no,
    type: q.type,
  });

  const markQuestion = (q: Question, status: MarkStatus) => {
    if (!province || !subject) return;
    const prev = records[q.id];
    const meta = metaOf(q, subject, province);
    if (prev === status) {
      setStatus(meta, null);
      toast.info(
        "已取消第 " + q.no + " 题的「" + (status === "correct" ? "答对" : "答错") + "」标记"
      );
      return;
    }
    setStatus(meta, status);
    toast.success(
      status === "correct"
        ? "第 " + q.no + " 题 · 已标记答对"
        : "第 " + q.no + " 题 · 已标记答错 · 已收入错题本"
    );
  };

  // 选项选择后的自动判分：同步写入答题记录 / 错题收集（不做手动标记的「再点取消」切换）
  const gradeQuestion = (q: Question, status: MarkStatus) => {
    if (!province || !subject) return;
    if (records[q.id] === status) return;
    setStatus(metaOf(q, subject, province), status);
  };

  const handleToggleFavorite = () => {
    if (!province || !subject || !question) return;
    const was = favorites.some((x) => x.questionId === question.id);
    toggleFavorite(metaOf(question, subject, province));
    toast.success(
      was ? "已取消收藏第 " + question.no + " 题" : "第 " + question.no + " 题 · 已收藏"
    );
  };

  const jumpToRecord = (rec: CollectionRecord) => {
    const p = catalog?.provinces.find((x) => x.name === rec.province);
    if (!p) {
      toast.error("该省份已不在当前题库中");
      return;
    }
    router.push(
      "/province/" + p.slug + "/question/" + rec.questionId + "?subject=" + rec.subjectId
    );
  };

  // ---------- loading / not found ----------
  if (catalogLoading || loading) {
    return (
      <div className="relative min-h-screen">
        <div className="paper-grain" aria-hidden="true" />
        <SiteHeader
          wrongCount={wrongbook.length}
          favCount={favorites.length}
          onOpenWrong={() => setWrongOpen(true)}
          onOpenFavorites={() => setFavOpen(true)}
          onOpenScratchpad={() => setScratchOpen(true)}
        />
        <main className="relative z-10 mx-auto w-full max-w-[1200px] px-4 pb-24 pt-6 sm:px-6">
          <Skeleton className="h-8 w-44 rounded-none" />
          <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_256px]">
            <div>
              <Skeleton className="h-24 w-full rounded-none" />
              <Skeleton className="mt-4 h-64 w-full rounded-none" />
            </div>
            <Skeleton className="hidden h-[420px] w-full rounded-none lg:block" />
          </div>
        </main>
      </div>
    );
  }

  if (!province || notFound || !question || !subject) {
    const isProvinceMissing = notFound === "province" || !province;
    const backTo = isProvinceMissing
      ? "/"
      : `/province/${slug}${querySubject ? `?subject=${querySubject}` : ""}`;
    return (
      <div className="relative min-h-screen">
        <div className="paper-grain" aria-hidden="true" />
        <SiteHeader
          wrongCount={wrongbook.length}
          favCount={favorites.length}
          onOpenWrong={() => setWrongOpen(true)}
          onOpenFavorites={() => setFavOpen(true)}
          onOpenScratchpad={() => setScratchOpen(true)}
        />
        <main className="relative z-10 mx-auto w-full max-w-[1200px] px-4 pb-24 pt-6 sm:px-6">
          <BackBar href={backTo} label={isProvinceMissing ? "返回省份选择" : "返回题号列表"} />
          <div className="border border-border bg-card px-6 py-16 text-center">
            <p className="font-serif text-xl">
              {isProvinceMissing ? "未找到该省份" : "未找到这道题目"}
            </p>
            <p className="mt-2 text-[13px] text-muted-foreground">
              {isProvinceMissing ? "请从首页重新选择省份。" : "题目可能已调整，请返回题号列表重新选择。"}
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4 rounded-none">
              <Link href={backTo}>返回</Link>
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
        wrongCount={wrongbook.length}
        favCount={favorites.length}
        onOpenWrong={() => setWrongOpen(true)}
        onOpenFavorites={() => setFavOpen(true)}
        onOpenScratchpad={() => setScratchOpen(true)}
      />

      <main className="relative z-10 mx-auto w-full max-w-[1200px] px-4 pb-24 pt-5 sm:px-6">
        <BackBar
          href={backHref}
          label={`返回 ${province.name} 题号列表`}
          crumbs={`首页 / ${province.name} / ${question.year} 年 第 ${padNo(question.no)} 题`}
        />

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_256px]">
          <div className="min-w-0">
            {/* 题目上下文 */}
            <div className="mb-4 border border-border bg-card px-4 py-4 sm:px-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Question · 题目
              </p>
              <h1 className="mt-1 font-serif text-[24px] leading-tight">
                {question.year} 年 · 第 {padNo(question.no)} 题
              </h1>
              <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                {subject.name} · {question.year} 年试卷（共 {yearQuestions.length} 题） · 本题{" "}
                {question.score ?? "—"} 分
              </p>
            </div>

            <div key={question.id} className="question-enter">
              <QuestionCard
                q={question}
                pointLabels={pointLabels}
                status={records[question.id]}
                revealed={revealed}
                active={false}
                onToggleReveal={() => setRevealed((v) => !v)}
                onMark={(s) => markQuestion(question, s)}
                onGrade={(s) => gradeQuestion(question, s)}
                favorite={favorites.some((x) => x.questionId === question.id)}
                onToggleFavorite={handleToggleFavorite}
                onActivate={() => {}}
                onSelectPoint={(pid) => switchPoint(pid)}
                onOpenScratchpad={() => setScratchOpen(true)}
                onPreviewImage={setPreviewUrl}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="rounded-none border-border bg-transparent hover:bg-secondary"
              >
                <Link href={backHref} className="no-underline">
                  <ArrowLeft className="size-3.5" />
                  返回题号列表
                </Link>
              </Button>
              <div className="flex items-center gap-2">
                {prevRail ? (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="rounded-none border-border bg-transparent transition-transform duration-150 ease-out hover:bg-secondary active:scale-95"
                  >
                    <Link
                      href={`/province/${slug}/question/${prevRail.id}${railQuery}`}
                      className="no-underline"
                      aria-label="上一题"
                    >
                      <ChevronUp className="size-3.5" />
                      上一题
                    </Link>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled
                    className="rounded-none border-border bg-transparent"
                  >
                    <ChevronUp className="size-3.5" />
                    上一题
                  </Button>
                )}
                {nextRail ? (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="rounded-none border-border bg-transparent transition-transform duration-150 ease-out hover:bg-secondary active:scale-95"
                  >
                    <Link
                      href={`/province/${slug}/question/${nextRail.id}${railQuery}`}
                      className="no-underline"
                      aria-label="下一题"
                    >
                      下一题
                      <ChevronDown className="size-3.5" />
                    </Link>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled
                    className="rounded-none border-border bg-transparent"
                  >
                    下一题
                    <ChevronDown className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          <aside className="lg:sticky lg:top-20">
            <QuestionRail
              items={railItems}
              currentId={question.id}
              baseHref={`/province/${slug}/question`}
              query={railQuery}
              pointLabel={activePointLabel}
              stateKey={`${subjectId}:${
                queryChapterValid ? `ch-${queryChapterValid}` : `pt-${activePointId ?? ""}`
              }`}
              eyebrow={chapterMode ? "Same Chapter · 同章节" : undefined}
              title={chapterMode ? "同章节题号" : undefined}
              pointOptions={pointOptions}
              activePointId={activePointId}
              onSelectPoint={switchPoint}
            />
          </aside>
        </div>

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-5 font-mono text-[10px] leading-relaxed text-muted-foreground">
          <span>蓝晒图鉴主题 · 原创数字蓝晒装饰 · 真题与解析整理自公开题库</span>
          <span>本地数据 · 做题记录仅保存在本机浏览器</span>
        </footer>
      </main>

      <WrongBookSheet
        open={wrongOpen}
        onOpenChange={setWrongOpen}
        items={wrongItems}
        onJump={(rec) => {
          setWrongOpen(false);
          jumpToRecord(rec);
        }}
        onRemove={(rec) => {
          dismissWrong(rec.questionId);
          toast.success("已移出错题本");
        }}
        onClear={() => {
          clearWrong();
          toast.success("已清空错题本");
        }}
      />

      <FavoritesSheet
        open={favOpen}
        onOpenChange={setFavOpen}
        items={favorites}
        onJump={(rec) => {
          setFavOpen(false);
          jumpToRecord(rec);
        }}
        onRemove={(rec) => {
          removeFavorite(rec.questionId);
          toast.success("已取消收藏");
        }}
        onClear={() => {
          clearFavorites();
          toast.success("已清空收藏");
        }}
      />

      <ScratchpadSheet open={scratchOpen} onOpenChange={setScratchOpen} />

      <Dialog
        open={!!previewUrl}
        onOpenChange={(o) => {
          if (!o) setPreviewUrl(null);
        }}
      >
        <DialogContent className="max-w-3xl rounded-none border-border bg-card p-3 sm:p-4">
          <DialogTitle className="sr-only">题目配图预览</DialogTitle>
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={withBasePath(previewUrl)}
              alt="题目配图预览"
              className="mx-auto max-h-[80vh] w-auto max-w-full object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function QuestionPage() {
  return (
    <Suspense fallback={null}>
      <QuestionPageInner />
    </Suspense>
  );
}
