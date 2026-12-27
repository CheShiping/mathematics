import ProvinceClient from "./province-client";
import { getProvinceParams } from "@/lib/static-params";

// 仅在 GitHub Pages 静态导出时预生成所有省份页面；本地动态模式走按需渲染
export async function generateStaticParams() {
  if (process.env.GITHUB_PAGES !== "true") return [];
  return getProvinceParams();
}

export default function Page() {
  return <ProvinceClient />;
}
