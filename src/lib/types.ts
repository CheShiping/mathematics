export type QuestionType =
  | "choice"
  | "multiple"
  | "judgment"
  | "fill"
  | "calculation"
  | "application"
  | "proof"
  | string;

export interface QuestionAnalysis {
  solution: string;
  core: string;
  tip: string;
  formula: string;
}

export interface Question {
  id: string;
  year: number;
  no: string;
  type: QuestionType;
  score: number | null;
  content: string;
  options: string[];
  answer: string | null;
  analysis: QuestionAnalysis;
  images: { content: string[]; analysis: string[] };
  optionImages: Record<string, string[]>;
  animationUrl: string | null;
  points: string[];
}

export interface KPPoint {
  id: string;
  label: string;
  order: number;
}

export interface KPSection {
  id: string;
  index: number;
  label: string;
  points: KPPoint[];
}

export interface KPChapter {
  id: string;
  index: number;
  label: string;
  sections: KPSection[];
}

export interface SubjectData {
  id: string;
  province: string;
  name: string;
  shortName: string;
  years: number[];
  tree: KPChapter[];
  questions: Question[];
}

export interface CatalogSubject {
  id: string;
  name: string;
  shortName: string;
  years: number[];
  questionCount: number;
  paperCount: number;
}

export interface CatalogProvince {
  name: string;
  slug: string;
  subjects: CatalogSubject[];
}

export interface Catalog {
  provinces: CatalogProvince[];
  totals: {
    provinces: number;
    subjects: number;
    papers: number;
    questions: number;
    images: number;
  };
}

export type MarkStatus = "correct" | "wrong";

export interface TrailRecord {
  id: string;
  ts: number;
  subjectId: string;
  province: string;
  subjectName: string;
  year: number;
  questionId: string;
  no: string;
  type: string;
  status: MarkStatus;
}

export type StatusFilter = "all" | "todo" | "correct" | "wrong";
