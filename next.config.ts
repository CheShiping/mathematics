import type { NextConfig } from "next";

// GitHub Pages 部署（项目页在 /mathematics 子路径）：GITHUB_PAGES=true 时改为静态导出
const isPages = process.env.GITHUB_PAGES === "true";
const basePath = isPages ? process.env.NEXT_PUBLIC_BASE_PATH || "/mathematics" : "";

const nextConfig: NextConfig = {
  // 关闭 Next.js 开发模式左下角的 "N" 指示器
  devIndicators: false,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  ...(isPages
    ? {
        output: "export" as const,
        basePath,
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
