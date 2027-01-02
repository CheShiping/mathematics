"use client";

import { useCallback, useMemo } from "react";
import { STORAGE_KEYS, usePersistentState } from "@/lib/storage";
import type { CollectionItem, CollectionRecord, MarkStatus } from "@/lib/types";

export interface CollectionMeta {
  subjectId: string;
  province: string;
  subjectName: string;
  year: number;
  questionId: string;
  no: string;
  type: string;
}

interface StoredReason {
  text: string;
  updatedAt: number;
}

/**
 * 错题收集 / 收藏题目 / 答题标记的本地状态：
 * - 标记或自动判分为「答错」→ 自动收进错题本
 * - 标记为「答对」或取消标记 → 自动从错题本移出
 * - 收藏与答题状态互相独立
 */
export function useCollections() {
  const [records, setRecords] = usePersistentState<Record<string, MarkStatus>>(
    STORAGE_KEYS.records,
    {}
  );
  const [wrongbook, setWrongbook] = usePersistentState<CollectionRecord[]>(
    STORAGE_KEYS.wrongbook,
    []
  );
  const [favorites, setFavorites] = usePersistentState<CollectionRecord[]>(
    STORAGE_KEYS.favorites,
    []
  );
  const [reasons] = usePersistentState<Record<string, StoredReason>>(
    STORAGE_KEYS.reasons,
    {}
  );

  const wrongItems = useMemo<CollectionItem[]>(
    () =>
      wrongbook.map((w) => ({
        ...w,
        note: reasons[w.questionId]?.text || undefined,
      })),
    [wrongbook, reasons]
  );

  const setStatus = useCallback(
    (meta: CollectionMeta, status: MarkStatus | null) => {
      const rec: CollectionRecord = {
        id: meta.questionId,
        ts: Date.now(),
        subjectId: meta.subjectId,
        province: meta.province,
        subjectName: meta.subjectName,
        year: meta.year,
        questionId: meta.questionId,
        no: meta.no,
        type: meta.type,
      };
      setRecords((prev) => {
        const next = { ...prev };
        if (status) next[meta.questionId] = status;
        else delete next[meta.questionId];
        return next;
      });
      if (status === "wrong") {
        setWrongbook((prev) =>
          [rec, ...prev.filter((x) => x.questionId !== meta.questionId)].slice(0, 500)
        );
      } else {
        setWrongbook((prev) => prev.filter((x) => x.questionId !== meta.questionId));
      }
    },
    [setRecords, setWrongbook]
  );

  /** 移出错题本：同时去掉该题的「答错」标记（答对标记如存在则保留） */
  const dismissWrong = useCallback(
    (questionId: string) => {
      setWrongbook((prev) => prev.filter((x) => x.questionId !== questionId));
      setRecords((prev) => {
        if (prev[questionId] !== "wrong") return prev;
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
    },
    [setWrongbook, setRecords]
  );

  const clearWrong = useCallback(() => {
    const ids = new Set(wrongbook.map((x) => x.questionId));
    setWrongbook([]);
    setRecords((prev) => {
      let changed = false;
      const next = { ...prev };
      ids.forEach((id) => {
        if (next[id] === "wrong") {
          delete next[id];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [wrongbook, setWrongbook, setRecords]);

  const toggleFavorite = useCallback(
    (meta: CollectionMeta) => {
      setFavorites((prev) => {
        if (prev.some((x) => x.questionId === meta.questionId)) {
          return prev.filter((x) => x.questionId !== meta.questionId);
        }
        const rec: CollectionRecord = {
          id: meta.questionId,
          ts: Date.now(),
          subjectId: meta.subjectId,
          province: meta.province,
          subjectName: meta.subjectName,
          year: meta.year,
          questionId: meta.questionId,
          no: meta.no,
          type: meta.type,
        };
        return [rec, ...prev].slice(0, 500);
      });
    },
    [setFavorites]
  );

  const removeFavorite = useCallback(
    (questionId: string) => {
      setFavorites((prev) => prev.filter((x) => x.questionId !== questionId));
    },
    [setFavorites]
  );

  const clearFavorites = useCallback(() => {
    setFavorites([]);
  }, [setFavorites]);

  return {
    records,
    wrongbook,
    wrongItems,
    favorites,
    setStatus,
    dismissWrong,
    clearWrong,
    toggleFavorite,
    removeFavorite,
    clearFavorites,
  };
}
