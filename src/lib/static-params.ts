import fs from "node:fs";
import path from "node:path";
import type { Catalog, SubjectData } from "./types";

let catalogCache: Catalog | null = null;

function readCatalog(): Catalog {
  if (!catalogCache) {
    const file = path.join(process.cwd(), "public", "data", "catalog.json");
    catalogCache = JSON.parse(fs.readFileSync(file, "utf8")) as Catalog;
  }
  return catalogCache;
}

function readSubject(id: string): SubjectData {
  const file = path.join(process.cwd(), "public", "data", "subjects", `${id}.json`);
  return JSON.parse(fs.readFileSync(file, "utf8")) as SubjectData;
}

export function getProvinceParams(): Array<{ slug: string }> {
  return readCatalog().provinces.map((p) => ({ slug: p.slug }));
}

export function getQuestionParams(): Array<{ slug: string; qid: string }> {
  const params: Array<{ slug: string; qid: string }> = [];
  for (const province of readCatalog().provinces) {
    for (const subject of province.subjects) {
      for (const q of readSubject(subject.id).questions) {
        params.push({ slug: province.slug, qid: q.id });
      }
    }
  }
  return params;
}
