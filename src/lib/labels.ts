import type { MarkStatus, QuestionType } from "./types";

export const TYPE_LABEL: Record<string, string> = {
  choice: "选择题",
  multiple: "多选题",
  judgment: "判断题",
  fill: "填空题",
  calculation: "计算题",
  application: "应用题",
  proof: "证明题",
  cloze: "完形填空",
  reading: "阅读理解",
  error: "句子改错",
  translate: "翻译题",
  composition: "写作题",
};

export const TYPE_ORDER = [
  "choice",
  "multiple",
  "judgment",
  "fill",
  "calculation",
  "application",
  "proof",
  "cloze",
  "reading",
  "error",
  "translate",
  "composition",
];

export const TYPE_MONO: Record<string, string> = {
  choice: "CHOICE",
  multiple: "MULTI",
  judgment: "JUDGE",
  fill: "FILL",
  calculation: "CALC",
  application: "APPLY",
  proof: "PROOF",
  cloze: "CLOZE",
  reading: "READ",
  error: "ERROR",
  translate: "TRANS",
  composition: "WRITE",
};

export function typeLabel(t: QuestionType): string {
  return TYPE_LABEL[t] ?? "题目";
}

export function typeMono(t: QuestionType): string {
  return TYPE_MONO[t] ?? "ITEM";
}

export const STATUS_LABEL: Record<MarkStatus, string> = {
  correct: "答对",
  wrong: "答错",
};

export function padNo(no: string): string {
  const n = Number(no);
  if (Number.isFinite(n) && String(n) === no.trim()) {
    return String(n).padStart(2, "0");
  }
  return no;
}

export function formatTrailTime(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${mm}-${dd} ${hh}:${mi}`;
}
