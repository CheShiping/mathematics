"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Copy,
  Eraser,
  GripVertical,
  Highlighter,
  LassoSelect,
  Minimize2,
  PenLine,
  Redo2,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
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
import { STORAGE_KEYS, readStorage, writeStorage } from "@/lib/storage";
import { cn } from "@/lib/utils";

const COLORS = [
  { key: "ink", label: "墨蓝", light: "#082b55", dark: "#dbeaf5" },
  { key: "blue", label: "普鲁士蓝", light: "#083e78", dark: "#8ec5ef" },
  { key: "red", label: "批注红", light: "#9c3b2c", dark: "#ff9d87" },
] as const;

const HIGHLIGHT_COLOR = { light: "#f2cf5b", dark: "#ffe08a" } as const;
const SELECT_COLOR = "#3b82f6";

type Tool = "pen" | "highlighter" | "eraser" | "select";

interface Stroke {
  color: string;
  width: number;
  erase: boolean;
  highlight?: boolean;
  points: Array<[number, number]>;
}

interface HistoryEntry {
  kind: "add" | "replace";
  stroke?: Stroke;
  prev?: Stroke[];
  next?: Stroke[];
}

interface SelRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

type SelDrag =
  | { mode: "lasso"; start: [number, number] }
  | { mode: "move"; last: [number, number]; base: Stroke[]; moved: boolean };

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function cloneStrokes(list: Stroke[]): Stroke[] {
  return list.map((s) => ({
    ...s,
    points: s.points.map(([x, y]) => [x, y] as [number, number]),
  }));
}

/** 选中笔迹的包围盒（归一化坐标） */
function computeBBox(strokes: Stroke[], selected: Set<number>): SelRect | null {
  if (selected.size === 0) return null;
  let x0 = 1;
  let y0 = 1;
  let x1 = 0;
  let y1 = 0;
  let any = false;
  selected.forEach((i) => {
    const s = strokes[i];
    if (!s) return;
    for (const [x, y] of s.points) {
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
      any = true;
    }
  });
  return any ? { x0, y0, x1, y1 } : null;
}

/** 射线法判断点是否落在闭合多边形内（自由圈选） */
function pointInPolygon(x: number, y: number, poly: Array<[number, number]>) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number) {
  if (!s.points.length) return;
  ctx.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
  ctx.globalAlpha = s.highlight ? 0.38 : 1;
  ctx.strokeStyle = s.color;
  ctx.lineWidth = s.width;
  ctx.beginPath();
  const [x0, y0] = s.points[0];
  ctx.moveTo(x0 * w, y0 * h);
  if (s.points.length === 1) {
    ctx.lineTo(x0 * w + 0.1, y0 * h + 0.1);
  }
  for (let i = 1; i < s.points.length; i++) {
    const [x, y] = s.points[i];
    ctx.lineTo(x * w, y * h);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

export function ScratchpadSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [tool, setTool] = useState<Tool>("pen");
  const [colorKey, setColorKey] = useState<string>("ink");
  const [width, setWidth] = useState<number>(3);
  const [isDark, setIsDark] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [undoStack, setUndoStack] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);

  // 浮动工具栏：可拖动、可收起
  const [collapsed, setCollapsed] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    left: number;
    top: number;
    w: number;
    h: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef<Stroke | null>(null);
  const lastRef = useRef<[number, number] | null>(null);
  const [portalReady, setPortalReady] = useState(false);

  // 画布与选择状态 ref（供指针事件与重绘读取）
  const strokesRef = useRef<Stroke[]>([]);
  const selectedRef = useRef<Set<number>>(new Set());
  const lassoRef = useRef<Array<[number, number]> | null>(null);
  const toolRef = useRef<Tool>("pen");
  const selDragRef = useRef<SelDrag | null>(null);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  // 跟随深浅主题：透明画布直接叠在页面上，深色主题下换用浅色墨迹
  useEffect(() => {
    const el = document.documentElement;
    const update = () => setIsDark(el.classList.contains("dark"));
    update();
    if (typeof MutationObserver === "undefined") return;
    const mo = new MutationObserver(update);
    mo.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);

  const colorHex = useCallback(
    (key: string) => {
      const def = COLORS.find((c) => c.key === key) ?? COLORS[0];
      return isDark ? def.dark : def.light;
    },
    [isDark]
  );

  useEffect(() => {
    const saved = readStorage<Stroke[]>(STORAGE_KEYS.scratchpad, []);
    if (Array.isArray(saved)) setStrokes(saved);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    writeStorage(STORAGE_KEYS.scratchpad, strokes.slice(-300));
  }, [strokes, revision, loaded]);

  // 打开草稿纸时锁定页面滚动
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // 每次渲染同步 ref
  strokesRef.current = strokes;
  selectedRef.current = selected;
  toolRef.current = tool;

  const updateSelected = useCallback((next: Set<number>) => {
    selectedRef.current = next;
    setSelected(next);
  }, []);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    const targetW = Math.floor(w * dpr);
    const targetH = Math.floor(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of strokesRef.current) {
      drawStroke(ctx, s, w, h);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // 自由圈选的轨迹：只画虚线轮廓，不填充任何区域，避免遮挡题目文字
    const lasso = lassoRef.current;
    if (lasso && lasso.length > 1) {
      ctx.strokeStyle = SELECT_COLOR;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(lasso[0][0] * w, lasso[0][1] * h);
      for (let i = 1; i < lasso.length; i++) {
        ctx.lineTo(lasso[i][0] * w, lasso[i][1] * h);
      }
      ctx.stroke();
      if (lasso.length > 2) {
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.moveTo(lasso[lasso.length - 1][0] * w, lasso[lasso.length - 1][1] * h);
        ctx.lineTo(lasso[0][0] * w, lasso[0][1] * h);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.setLineDash([]);
    }

    // 选中笔迹的包围框：仅虚线轮廓，不填充（透明区域不遮盖题目文字）
    if (selectedRef.current.size > 0) {
      const bbox = computeBBox(strokesRef.current, selectedRef.current);
      if (bbox) {
        const pad = 0.006;
        const x = Math.max(0, bbox.x0 - pad) * w;
        const y = Math.max(0, bbox.y0 - pad) * h;
        const bw = Math.min(1, bbox.x1 + pad) * w - x;
        const bh = Math.min(1, bbox.y1 + pad) * h - y;
        ctx.strokeStyle = SELECT_COLOR;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(x, y, bw, bh);
        ctx.setLineDash([]);
      }
    }
  }, []);

  // 状态变化后重绘
  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => paint());
    return () => cancelAnimationFrame(raf);
  }, [open, paint, strokes, selected, revision]);

  // 视口尺寸变化重绘
  useEffect(() => {
    if (!open) return;
    const box = boxRef.current;
    let ro: ResizeObserver | null = null;
    if (box && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => paint());
      ro.observe(box);
    }
    const onResize = () => paint();
    window.addEventListener("resize", onResize);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [open, paint]);

  const posOf = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    ];
  };

  const drawSegment = (stroke: Stroke, from: [number, number], to: [number, number]) => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = box.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
    ctx.globalAlpha = stroke.highlight ? 0.38 : 1;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(from[0] * w, from[1] * h);
    ctx.lineTo(to[0] * w, to[1] * h);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;

    if (tool === "select") {
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = posOf(e);
      const bbox = computeBBox(strokesRef.current, selectedRef.current);
      if (bbox && selectedRef.current.size > 0) {
        const pad = 0.008;
        if (
          p[0] >= bbox.x0 - pad &&
          p[0] <= bbox.x1 + pad &&
          p[1] >= bbox.y0 - pad &&
          p[1] <= bbox.y1 + pad
        ) {
          selDragRef.current = {
            mode: "move",
            last: p,
            base: cloneStrokes(strokesRef.current),
            moved: false,
          };
          return;
        }
      }
      updateSelected(new Set());
      selDragRef.current = { mode: "lasso", start: p };
      lassoRef.current = [p];
      paint();
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const p = posOf(e);
    if (selectedRef.current.size > 0) updateSelected(new Set());
    let stroke: Stroke;
    if (tool === "eraser") {
      stroke = {
        color: "#000000",
        width: Math.max(width * 4, 18),
        erase: true,
        points: [p],
      };
    } else if (tool === "highlighter") {
      stroke = {
        color: isDark ? HIGHLIGHT_COLOR.dark : HIGHLIGHT_COLOR.light,
        width: Math.max(width * 3.5, 12),
        erase: false,
        highlight: true,
        points: [p],
      };
    } else {
      stroke = {
        color: colorHex(colorKey),
        width,
        erase: false,
        points: [p],
      };
    }
    drawingRef.current = stroke;
    lastRef.current = p;
    setStrokes((prev) => [...prev, stroke]);
    drawSegment(stroke, p, [p[0] + 0.0001, p[1] + 0.0001]);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === "select") {
      const d = selDragRef.current;
      if (!d) return;
      const p = posOf(e);
      if (d.mode === "lasso") {
        let path = lassoRef.current;
        if (!path) {
          path = [d.start];
          lassoRef.current = path;
        }
        const tail = path[path.length - 1];
        // 抽稀采样点，避免轨迹数组过大
        if (Math.abs(p[0] - tail[0]) + Math.abs(p[1] - tail[1]) >= 0.003) {
          path.push(p);
          paint();
        }
      } else {
        const dx = p[0] - d.last[0];
        const dy = p[1] - d.last[1];
        if (dx === 0 && dy === 0) return;
        d.moved = true;
        const list = strokesRef.current;
        selectedRef.current.forEach((i) => {
          const s = list[i];
          if (!s) return;
          for (const pt of s.points) {
            pt[0] = clamp(pt[0] + dx, 0, 1);
            pt[1] = clamp(pt[1] + dy, 0, 1);
          }
        });
        d.last = p;
        paint();
      }
      return;
    }
    const stroke = drawingRef.current;
    const last = lastRef.current;
    if (!stroke || !last) return;
    const p = posOf(e);
    drawSegment(stroke, last, p);
    stroke.points.push(p);
    lastRef.current = p;
  };

  const pushReplaceHistory = (prev: Stroke[], next: Stroke[]) => {
    setUndoStack((s) => [...s, { kind: "replace" as const, prev, next }].slice(-40));
    setRedoStack([]);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === "select") {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      const d = selDragRef.current;
      selDragRef.current = null;
      if (!d) {
        lassoRef.current = null;
        paint();
        return;
      }
      if (d.mode === "lasso") {
        const path = lassoRef.current ?? [];
        lassoRef.current = null;
        const end = posOf(e);
        const tail = path[path.length - 1];
        if (!tail || Math.hypot(end[0] - tail[0], end[1] - tail[1]) >= 0.003) {
          path.push(end);
        }
        const next = new Set<number>();
        if (path.length >= 3) {
          let minX = 1;
          let maxX = 0;
          let minY = 1;
          let maxY = 0;
          for (const [x, y] of path) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
          // 圈选范围过小视为点击，不选中任何笔迹
          if (maxX - minX > 0.01 || maxY - minY > 0.012) {
            strokesRef.current.forEach((s, i) => {
              if (s.points.some(([x, y]) => pointInPolygon(x, y, path))) {
                next.add(i);
              }
            });
          }
        }
        updateSelected(next);
        paint();
      } else {
        if (d.moved) {
          pushReplaceHistory(d.base, cloneStrokes(strokesRef.current));
          setStrokes((prev) => [...prev]);
          setRevision((v) => v + 1);
        }
        paint();
      }
      return;
    }

    if (!drawingRef.current) return;
    drawingRef.current = null;
    lastRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setUndoStack((s) => [...s, { kind: "add" as const }].slice(-60));
    setRedoStack([]);
    setRevision((v) => v + 1);
  };

  const undo = () => {
    if (!undoStack.length) return;
    const entry = undoStack[undoStack.length - 1];
    if (entry.kind === "add") {
      const list = strokesRef.current;
      if (!list.length) return;
      const stroke = list[list.length - 1];
      setStrokes(list.slice(0, -1));
      setRedoStack((r) => [...r, { kind: "add" as const, stroke }].slice(-60));
    } else {
      setStrokes(entry.prev ?? []);
      setRedoStack((r) => [...r, entry].slice(-40));
    }
    setUndoStack((s) => s.slice(0, -1));
    lassoRef.current = null;
    selDragRef.current = null;
    updateSelected(new Set());
    setRevision((v) => v + 1);
  };

  const redo = () => {
    if (!redoStack.length) return;
    const entry = redoStack[redoStack.length - 1];
    if (entry.kind === "add" && entry.stroke) {
      setStrokes((prev) => [...prev, entry.stroke as Stroke]);
      setUndoStack((s) => [...s, { kind: "add" as const }].slice(-60));
    } else {
      setStrokes(entry.next ?? []);
      setUndoStack((s) => [...s, entry].slice(-40));
    }
    setRedoStack((s) => s.slice(0, -1));
    lassoRef.current = null;
    selDragRef.current = null;
    updateSelected(new Set());
    setRevision((v) => v + 1);
  };

  const clearAll = () => {
    const list = strokesRef.current;
    if (!list.length) return;
    pushReplaceHistory(cloneStrokes(list), []);
    setStrokes([]);
    lassoRef.current = null;
    selDragRef.current = null;
    updateSelected(new Set());
    setRevision((v) => v + 1);
  };

  const clearSelection = () => {
    lassoRef.current = null;
    selDragRef.current = null;
    updateSelected(new Set());
    paint();
  };

  const deleteSelection = () => {
    const list = strokesRef.current;
    if (selectedRef.current.size === 0) return;
    const next = list.filter((_, i) => !selectedRef.current.has(i));
    pushReplaceHistory(cloneStrokes(list), cloneStrokes(next));
    setStrokes(next);
    updateSelected(new Set());
    setRevision((v) => v + 1);
  };

  const duplicateSelection = () => {
    const list = strokesRef.current;
    if (selectedRef.current.size === 0) return;
    const offset = 0.028;
    const copies: Stroke[] = [];
    const baseIndex = list.length;
    selectedRef.current.forEach((i) => {
      const s = list[i];
      if (!s) return;
      copies.push({
        ...s,
        points: s.points.map(
          ([x, y]) => [clamp(x + offset, 0, 1), clamp(y + offset, 0, 1)] as [number, number]
        ),
      });
    });
    if (!copies.length) return;
    const next = [...list, ...copies];
    pushReplaceHistory(cloneStrokes(list), cloneStrokes(next));
    setStrokes(next);
    updateSelected(new Set(copies.map((_, k) => baseIndex + k)));
    setRevision((v) => v + 1);
  };

  const activateTool = (next: Tool) => {
    setTool(next);
    toolRef.current = next;
    if (next !== "select") {
      lassoRef.current = null;
      selDragRef.current = null;
      updateSelected(new Set());
      paint();
    }
  };

  const close = () => {
    setConfirmOpen(false);
    onOpenChange(false);
  };

  const collapseBar = () => {
    lassoRef.current = null;
    selDragRef.current = null;
    updateSelected(new Set());
    setCollapsed(true);
    paint();
  };

  // 快捷键（通过 ref 读取最新动作，避免反复绑定监听）
  const actionsRef = useRef({
    undo,
    redo,
    deleteSelection,
    clearSelection,
    paint,
    updateSelected,
  });
  actionsRef.current = { undo, redo, deleteSelection, clearSelection, paint, updateSelected };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (confirmOpen) return;
      const actions = actionsRef.current;
      if (e.key === "Escape") {
        e.preventDefault();
        if (toolRef.current === "select" && selectedRef.current.size > 0) {
          actions.clearSelection();
          return;
        }
        onOpenChange(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) actions.redo();
        else actions.undo();
        return;
      }
      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        toolRef.current === "select" &&
        selectedRef.current.size > 0
      ) {
        e.preventDefault();
        actions.deleteSelection();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, confirmOpen, onOpenChange]);

  // 拖动浮动工具栏
  const onGripDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    const el = barRef.current;
    if (!el) return;
    e.preventDefault();
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      left: rect.left,
      top: rect.top,
      w: rect.width,
      h: rect.height,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const onGripMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const x = clamp(d.left + (e.clientX - d.startX), 8, Math.max(8, window.innerWidth - d.w - 8));
    const y = clamp(d.top + (e.clientY - d.startY), 8, Math.max(8, window.innerHeight - d.h - 8));
    setPos({ x, y });
  };

  const onGripUp = (e: React.PointerEvent<HTMLSpanElement>) => {
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  if (!portalReady || !open) return null;

  return createPortal(
    <div
      ref={boxRef}
      role="dialog"
      aria-modal="true"
      aria-label="草稿纸"
      className="fixed inset-0 z-[60] select-none overflow-hidden"
    >
      {/* 透明画布：直接铺满视口，题目透过画布可见 */}
      <canvas
        ref={canvasRef}
        aria-label="草稿画布"
        className={cn(
          "absolute inset-0 h-full w-full touch-none",
          tool === "select" ? "cursor-default" : "cursor-crosshair"
        )}
        style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={(e) => {
          if (tool !== "select" && drawingRef.current) handlePointerUp(e);
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="展开草稿工具栏"
          title="展开草稿工具栏"
          style={pos ? { left: pos.x, top: pos.y } : undefined}
          className={cn(
            "fixed z-[70] flex size-11 items-center justify-center rounded-full border border-border/80 bg-card/90 text-primary shadow-lg backdrop-blur-md transition-transform duration-150 ease-out active:scale-95",
            !pos && "bottom-4 right-4"
          )}
        >
          <PenLine className="size-4" />
        </button>
      ) : (
        <div
          ref={barRef}
          role="toolbar"
          aria-label="草稿工具栏"
          style={pos ? { left: pos.x, top: pos.y } : undefined}
          className={cn(
            "fixed z-[70] flex w-max max-w-[calc(100vw-16px)] flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-border/80 bg-card/90 px-2.5 py-2 shadow-lg backdrop-blur-md",
            !pos && "bottom-4 left-1/2 -translate-x-1/2"
          )}
        >
          <span
            onPointerDown={onGripDown}
            onPointerMove={onGripMove}
            onPointerUp={onGripUp}
            onPointerCancel={onGripUp}
            role="button"
            aria-label="拖动工具栏"
            title="拖动工具栏"
            className="flex h-8 w-5 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground active:cursor-grabbing"
          >
            <GripVertical className="size-4" />
          </span>

          <Button
            type="button"
            size="icon-sm"
            variant={tool === "pen" ? "default" : "ghost"}
            aria-pressed={tool === "pen"}
            aria-label="画笔"
            title="画笔"
            onClick={() => activateTool("pen")}
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <PenLine className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant={tool === "highlighter" ? "default" : "ghost"}
            aria-pressed={tool === "highlighter"}
            aria-label="荧光笔"
            title="荧光笔（半透明高亮）"
            onClick={() => activateTool("highlighter")}
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <Highlighter className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant={tool === "eraser" ? "default" : "ghost"}
            aria-pressed={tool === "eraser"}
            aria-label="橡皮"
            title="橡皮"
            onClick={() => activateTool("eraser")}
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <Eraser className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant={tool === "select" ? "default" : "ghost"}
            aria-pressed={tool === "select"}
            aria-label="框选"
            title="框选（自由圈选笔迹后拖动移动，可复制 / 删除）"
            onClick={() => activateTool("select")}
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <LassoSelect className="size-4" />
          </Button>

          {tool === "select" ? (
            <>
              <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                disabled={selected.size === 0}
                aria-label="复制所选"
                title="复制所选（复制后自动选中副本，可直接拖动摆放）"
                onClick={duplicateSelection}
                className="rounded-full transition-transform duration-150 ease-out active:scale-90"
              >
                <Copy className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                disabled={selected.size === 0}
                aria-label="删除所选"
                title="删除所选（Delete / Backspace）"
                onClick={deleteSelection}
                className="rounded-full text-wrong hover:bg-wrong/10 hover:text-wrong"
              >
                <Trash2 className="size-4" />
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={selected.size === 0}
                aria-label="取消选择"
                title="取消选择 (Esc)"
                onClick={clearSelection}
                className="rounded-full"
              >
                取消
              </Button>
            </>
          ) : null}

          {tool !== "select" ? (
            <>
              <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />

              {COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-label={c.label}
              title={c.label}
              aria-pressed={colorKey === c.key && tool === "pen"}
              onClick={() => {
                setColorKey(c.key);
                activateTool("pen");
              }}
              className={cn(
                "size-6 rounded-full border-2 transition-transform duration-150 ease-out active:scale-90",
                colorKey === c.key && tool === "pen"
                  ? "border-primary ring-2 ring-primary/35"
                  : "border-border/70"
              )}
              style={{ backgroundColor: colorHex(c.key) }}
            />
          ))}

          <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />

          <div className="flex items-center gap-1.5 px-1">
            <span className="w-5 text-center font-mono text-[10px] tabular-nums text-muted-foreground">
              {width}
            </span>
            <Slider
              value={[width]}
              min={1}
              max={14}
              step={1}
              onValueChange={(v) => setWidth(v[0] ?? 3)}
              aria-label="画笔粗细"
              className="w-16 sm:w-20"
            />
          </div>
            </>
          ) : null}

          <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={undo}
            disabled={undoStack.length === 0}
            aria-label="撤销"
            title="撤销 (Ctrl/⌘+Z)"
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <Undo2 className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={redo}
            disabled={redoStack.length === 0}
            aria-label="重做"
            title="重做 (Ctrl/⌘+Shift+Z)"
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <Redo2 className="size-4" />
          </Button>

          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                disabled={strokes.length === 0}
                aria-label="清空草稿"
                title="清空草稿（可撤销）"
                className="rounded-full transition-transform duration-150 ease-out active:scale-90"
              >
                <Trash2 className="size-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="z-[90] rounded-none border-border bg-card">
              <AlertDialogHeader>
                <AlertDialogTitle className="font-serif">清空草稿纸？</AlertDialogTitle>
                <AlertDialogDescription>
                  将清除当前画布上的全部笔迹；清空后仍可点「撤销」找回。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-none">取消</AlertDialogCancel>
                <AlertDialogAction
                  className="rounded-none"
                  onClick={() => {
                    clearAll();
                    setConfirmOpen(false);
                  }}
                >
                  确认清空
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={collapseBar}
            aria-label="收起画笔栏"
            title="收起画笔栏"
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <Minimize2 className="size-4" />
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={close}
            aria-label="关闭草稿纸"
            title="关闭草稿纸 (Esc)"
            className="h-8 rounded-full border-border bg-transparent px-2.5 transition-transform duration-150 ease-out hover:bg-secondary active:scale-95"
          >
            <X className="size-4" />
            <span className="hidden sm:inline">完成</span>
          </Button>
        </div>
      )}
    </div>,
    document.body
  );
}
