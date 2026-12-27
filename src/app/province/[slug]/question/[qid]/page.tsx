import QuestionClient from "./question-client";
import { getQuestionParams } from "@/lib/static-params";

// 仅在 GitHub Pages 静态导出时预生成全部题目页面；本地动态模式走按需渲染
export async function generateStaticParams() {
  if (process.env.GITHUB_PAGES !== "true") return [];
  return getQuestionParams();
}

export default function Page() {
  return <QuestionClient />;
}
