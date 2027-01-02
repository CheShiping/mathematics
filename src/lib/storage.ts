"use client";

import { useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

export const STORAGE_KEYS = {
  records: "zsfb-records-v1",
  wrongbook: "zsfb-wrongbook-v1",
  favorites: "zsfb-favorites-v1",
  scratchpad: "zsfb-scratchpad-v1",
  selection: "zsfb-selection-v1",
  reasons: "zsfb-reasons-v1",
  answers: "zsfb-answers-v1",
} as const;

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota / privacy mode errors
  }
}

/** State persisted to localStorage; starts from `initial` and hydrates after mount. */
export function usePersistentState<T>(
  key: string,
  initial: T
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [state, setState] = useState<T>(initial);
  const [hydrated, setHydrated] = useState(false);
  const keyRef = useRef(key);
  keyRef.current = key;

  useEffect(() => {
    const loaded = readStorage<T>(keyRef.current, initial);
    setState(loaded);
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!hydrated) return;
    writeStorage(keyRef.current, state);
  }, [state, hydrated]);

  return [state, setState, hydrated];
}
