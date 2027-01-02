"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { Hero } from "@/components/hero";
import { ProvinceMarquee } from "@/components/province-marquee";
import { WrongBookSheet, FavoritesSheet } from "@/components/collection-sheet";
import { ScratchpadSheet } from "@/components/scratchpad-sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchCatalog } from "@/lib/data";
import { useCollections } from "@/lib/collections";
import type { Catalog, CollectionRecord } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wrongOpen, setWrongOpen] = useState(false);
  const [favOpen, setFavOpen] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);
  const {
    wrongItems,
    wrongbook,
    favorites,
    dismissWrong,
    clearWrong,
    removeFavorite,
    clearFavorites,
  } = useCollections();

  const loadCatalog = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchCatalog()
      .then((c) => setCatalog(c))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "目录加载失败"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const handleJump = (rec: CollectionRecord) => {
    const prov = catalog?.provinces.find((p) => p.name === rec.province);
    if (!prov) {
      toast.error("该省份已不在当前题库中");
      return;
    }
    const params = new URLSearchParams({ subject: rec.subjectId });
    router.push("/province/" + prov.slug + "/question/" + rec.questionId + "?" + params.toString());
  };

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
        <Hero totals={catalog?.totals ?? null} />

        {error ? (
          <div className="mt-6 flex items-center justify-between gap-3 border border-destructive/40 bg-card px-4 py-3 text-sm">
            <span>目录加载失败：{error}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-none"
              onClick={loadCatalog}
            >
              重试
            </Button>
          </div>
        ) : null}

        <section className="mt-10" aria-label="选择省份">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Province · 省份
              </p>
              <h2 className="mt-1 font-serif text-2xl leading-tight sm:text-[28px]">
                选择省份，进入历年真题
              </h2>
            </div>
            <p className="font-mono text-[11px] text-muted-foreground">
              横向滚动 · 悬停暂停 · 点击卡片进入
            </p>
          </div>

          <div className="mt-5">
            {loading && !catalog ? (
              <div className="space-y-3">
                {[0, 1].map((row) => (
                  <div key={row} className="flex gap-3 overflow-hidden">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <Skeleton key={i} className="h-[112px] w-[228px] shrink-0 rounded-none" />
                    ))}
                  </div>
                ))}
              </div>
            ) : catalog ? (
              <ProvinceMarquee provinces={catalog.provinces} />
            ) : null}
          </div>

          <p className="mt-4 font-mono text-[10px] leading-relaxed text-muted-foreground">
            进入省份后：左侧按考纲知识点分类（跨年份关联），右侧以题号分布呈现；点击题号进入题目，题目页右侧提供同考点题号上下翻动。
          </p>
        </section>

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
          handleJump(rec);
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
          handleJump(rec);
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
    </div>
  );
}
