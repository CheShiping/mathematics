// 站点部署子路径（GitHub Pages 项目页为 /mathematics，本地为 ""）
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** 站内静态资源（/images、/data 等）在子路径部署时补齐 basePath */
export function withBasePath(path: string): string {
  if (!path.startsWith("/")) return path;
  if (!BASE_PATH) return path;
  return path.startsWith(`${BASE_PATH}/`) ? path : `${BASE_PATH}${path}`;
}
