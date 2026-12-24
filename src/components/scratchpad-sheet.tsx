"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, PenLine, Trash2, Undo2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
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

const COLORS = [
  { key: "ink", value: "#082b55", label: "墨蓝" },
  { key: "blue", value: "#083e78", label: "普鲁士蓝" },
  { key: "red", value: "#9c3b2c", label: "批注红" },
] as const;

type Tool = "pen" | "eraser";

interface Stroke {
  color: string;
  width: number;
  erase: boolean;
  points: Array<[number, number]>;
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

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef<Stroke | null>(null);
  const lastRef = useRef<[number, number] | null>(null);

  useEffect(() => {
    const saved = readStorage<Stroke[]>(STORAGE_KEYS.scratchpad, []);
    if (Array.isArray(saved)) setStrokes(saved);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    writeStorage(STORAGE_KEYS.scratchpad, strokes.slice(-300));
  }, [strokes, revision, loaded]);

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
    const color = COLORS.find((c) => c.key === colorKey)?.value ?? "#082b55";
    const stroke: Stroke = {
      color: tool === "eraser" ? "#000000" : color,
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

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 rounded-none border-l border-border bg-background p-0 sm:max-w-[560px]"
      >
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle className="font-serif text-xl">草稿纸</SheetTitle>
          <SheetDescription className="font-mono text-[11px] tracking-[0.06em] text-muted-foreground">
            Scratchpad · 随手演算，自动保存在本机浏览器
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
          <ToggleGroup
            type="single"
            value={tool}
            onValueChange={(v) => {
              if (v === "pen" || v === "eraser") setTool(v);
            }}
            variant="outline"
            className="rounded-none"
          >
            <ToggleGroupItem value="pen" aria-label="画笔" className="rounded-none px-2.5">
              <PenLine className="size-3.5" />
              画笔
            </ToggleGroupItem>
            <ToggleGroupItem value="eraser" aria-label="橡皮" className="rounded-none px-2.5">
              <Eraser className="size-3.5" />
              橡皮
            </ToggleGroupItem>
          </ToggleGroup>

          <ToggleGroup
            type="single"
            value={colorKey}
            onValueChange={(v) => {
              if (v) {
                setColorKey(v);
                setTool("pen");
              }
            }}
            variant="outline"
            className="rounded-none"
          >
            {COLORS.map((c) => (
              <ToggleGroupItem
                key={c.key}
                value={c.key}
                aria-label={c.label}
                title={c.label}
                className="rounded-none px-2"
              >
                <span
                  className="size-3.5 border border-border"
                  style={{ backgroundColor: c.value }}
                />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <div className="flex min-w-[130px] flex-1 items-center gap-2">
            <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
              粗细 {width}
            </span>
            <Slider
              value={[width]}
              min={1}
              max={14}
              step={1}
              onValueChange={(v) => setWidth(v[0] ?? 3)}
              className="w-full min-w-[60px]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={undo}
              disabled={strokes.length === 0}
              className="rounded-none border-border bg-transparent hover:bg-secondary"
            >
              <Undo2 className="size-3.5" />
              撤销
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={strokes.length === 0}
                  className="rounded-none border-border bg-transparent hover:bg-secondary"
                >
                  <Trash2 className="size-3.5" />
                  清空
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="rounded-none border-border bg-card">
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
          </div>
        </div>

        <div className="min-h-0 flex-1 p-4">
          <div
            ref={boxRef}
            className="grid-paper relative h-full min-h-[320px] w-full overflow-hidden border border-border"
            style={{ backgroundColor: "#f7f5e6" }}
          >
            <canvas
              ref={canvasRef}
              className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              onPointerLeave={(e) => {
                if (drawingRef.current) endStroke(e);
              }}
            />
          </div>
        </div>

        <div className="border-t border-border px-5 py-2.5 font-mono text-[10px] leading-relaxed text-muted-foreground">
          草稿内容自动保存在本机 · 支持鼠标 / 触屏 / 手写笔 · 纸张始终保持浅色，方便随时演算
        </div>
      </SheetContent>
    </Sheet>
  );
}
