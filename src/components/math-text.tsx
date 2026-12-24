"use client";

import katex from "katex";
import { useMemo } from "react";
import { cn } from "@/lib/utils";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function texToHtml(tex: string, display: boolean): string {
  const source = tex.trim();
  if (!source) return "";
  try {
    return katex.renderToString(source, {
      displayMode: display,
      throwOnError: false,
      strict: false,
      trust: false,
      output: "html",
    });
  } catch {
    return `<code class="math-fallback">${escapeHtml(
      display ? `$$${source}$$` : `$${source}$`
    )}</code>`;
  }
}

function renderInline(text: string): string {
  let out = "";
  let buf = "";
  let i = 0;
  const n = text.length;

  const flush = () => {
    if (buf) {
      out += escapeHtml(buf).replace(/\n/g, "<br/>");
      buf = "";
    }
  };

  while (i < n) {
    if (text.startsWith("$$", i)) {
      const j = text.indexOf("$$", i + 2);
      if (j !== -1) {
        flush();
        out += texToHtml(text.slice(i + 2, j), true);
        i = j + 2;
        continue;
      }
    }
    if (text[i] === "$" && (i === 0 || text[i - 1] !== "\\")) {
      const j = text.indexOf("$", i + 1);
      if (j !== -1 && !text.slice(i, j).includes("\n\n")) {
        flush();
        out += texToHtml(text.slice(i + 1, j), false);
        i = j + 1;
        continue;
      }
    }
    buf += text[i];
    i += 1;
  }
  flush();
  return out;
}

export function renderRich(text: string, inline = false): string {
  const src = (text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!src) return "";
  if (inline) return renderInline(src);
  return src
    .split(/\n{2,}/)
    .map((p) => `<p>${renderInline(p)}</p>`)
    .join("");
}

export function MathText({
  text,
  inline = false,
  className,
}: {
  text: string;
  inline?: boolean;
  className?: string;
}) {
  const html = useMemo(() => renderRich(text, inline), [text, inline]);
  if (inline) {
    return (
      <span
        className={cn("math-text math-inline", className)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
  return (
    <div
      className={cn("math-text", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
