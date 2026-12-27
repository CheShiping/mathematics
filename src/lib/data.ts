import { withBasePath } from "./paths";
import type { Catalog, SubjectData } from "./types";

let catalogPromise: Promise<Catalog> | null = null;
const subjectCache = new Map<string, Promise<SubjectData>>();

export function fetchCatalog(): Promise<Catalog> {
  if (!catalogPromise) {
    catalogPromise = fetch(withBasePath("/data/catalog.json"))
      .then((r) => {
        if (!r.ok) throw new Error("无法加载目录数据");
        return r.json() as Promise<Catalog>;
      })
      .catch((err) => {
        catalogPromise = null;
        throw err;
      });
  }
  return catalogPromise;
}

export function fetchSubject(id: string): Promise<SubjectData> {
  const cached = subjectCache.get(id);
  if (cached) return cached;
  const p = fetch(withBasePath(`/data/subjects/${id}.json`))
    .then((r) => {
      if (!r.ok) throw new Error("无法加载科目数据");
      return r.json() as Promise<SubjectData>;
    })
    .catch((err) => {
      subjectCache.delete(id);
      throw err;
    });
  subjectCache.set(id, p);
  return p;
}
