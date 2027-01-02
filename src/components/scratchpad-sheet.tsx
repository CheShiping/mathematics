"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Eraser,
  GripVertical,
  Minimize2,
  PenLine,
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

type Tool = "pen" | "eraser";

interface Stroke {
  color: string;
  width: number;
  erase: boolean;
  points: Array<[number, number]>;
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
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

  // 快捷键：Esc 关闭（确认弹框打开时交给弹框处理），Ctrl/⌘+Z 撤销
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (confirmOpen) return;
        e.preventDefault();
        onOpenChange(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setStrokes((prev) => prev.slice(0, -1));
        setRevision((v) => v + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, confirmOpen, onOpenChange]);

  const redraw = useCallback(() => {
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
    for (const s of strokes) {
      if (!s.points.length) continue;
      ctx.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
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
    }
    ctx.globalCompositeOperation = "source-over";
  }, [strokes]);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(redraw);
    const box = boxRef.current;
    let ro: ResizeObserver | null = null;
    if (box && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => redraw());
      ro.observe(box);
    }
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [open, redraw]);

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
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(from[0] * w, from[1] * h);
    ctx.lineTo(to[0] * w, to[1] * h);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = posOf(e);
    const stroke: Stroke = {
      color: tool === "eraser" ? "#000000" : colorHex(colorKey),
      width: tool === "eraser" ? Math.max(width * 4, 18) : width,
      erase: tool === "eraser",
      points: [p],
    };
    drawingRef.current = stroke;
    lastRef.current = p;
    setStrokes((prev) => [...prev, stroke]);
    drawSegment(stroke, p, [p[0] + 0.0001, p[1] + 0.0001]);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const stroke = drawingRef.current;
    const last = lastRef.current;
    if (!stroke || !last) return;
    const p = posOf(e);
    drawSegment(stroke, last, p);
    stroke.points.push(p);
    lastRef.current = p;
  };

  const endStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = null;
    lastRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setRevision((v) => v + 1);
  };

  const undo = () => {
    setStrokes((prev) => prev.slice(0, -1));
    setRevision((v) => v + 1);
  };

  const clearAll = () => {
    setStrokes([]);
    setRevision((v) => v + 1);
  };

  const close = () => {
    setConfirmOpen(false);
    onOpenChange(false);
  };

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
        className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
        style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        onPointerLeave={(e) => {
          if (drawingRef.current) endStroke(e);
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
            "fixed z-[70] flex max-w-[calc(100vw-16px)] flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-border/80 bg-card/90 px-2.5 py-2 shadow-lg backdrop-blur-md",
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
            onClick={() => setTool("pen")}
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <PenLine className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant={tool === "eraser" ? "default" : "ghost"}
            aria-pressed={tool === "eraser"}
            aria-label="橡皮"
            title="橡皮"
            onClick={() => setTool("eraser")}
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <Eraser className="size-4" />
          </Button>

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
                setTool("pen");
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

          <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={undo}
            disabled={strokes.length === 0}
            aria-label="撤销"
            title="撤销 (Ctrl/⌘+Z)"
            className="rounded-full transition-transform duration-150 ease-out active:scale-90"
          >
            <Undo2 className="size-4" />
          </Button>

          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                disabled={strokes.length === 0}
                aria-label="清空草稿"
                title="清空草稿"
                className="rounded-full transition-transform duration-150 ease-out active:scale-90"
              >
                <Trash2 className="size-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="z-[90] rounded-none border-border bg-card">
              <AlertDialogHeader>
                <AlertDialogTitle className="font-serif">清空草稿纸？</AlertDialogTitle>
                <AlertDialogDescription>
                  将清除当前画布上的全部笔迹，且无法撤销。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-none">取消</AlertDialogCancel>
                <AlertDialogAction className="rounded-none" onClick={clearAll}>
                  确认清空
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={() => setCollapsed(true)}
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
