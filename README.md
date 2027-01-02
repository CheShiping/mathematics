# 蓝晒题库 · 专升本数学 · 英语历年真题

在线体验：**https://cheshiping.github.io/mathematics/**

面向专升本数学与英语备考的历年真题刷题站，采用「蓝晒图鉴」纸张质感主题（浅黄白纸底 + 普鲁士蓝墨色 + 衬线体 / 等宽体）。收录 **28 个省份 · 55 个科目 · 337 套试卷 · 9593 道真题**：

- **数学**：24 省 · 27 个科目 · 309 套历年真题 · 7946 题（另附 309 份 Word 真题文档）
- **英语**：28 省 · 28 套 2027 年模拟卷 · 1647 题（题型含词汇语法、完形填空、阅读理解含 7选5 / 15选10、英译汉判断、句子改错、翻译、写作等）

纯前端静态站点，所有做题记录保存在浏览器本地。

## 功能特性

- **省份选择**：首页双排反向横向滚动跑马灯，点击省份进入独立的省份页
- **考纲知识点侧边栏**：按「章（大点）→ 节 → 考点」三级组织，手风琴式一次只展开一个大点
  - 点击章节大点：右侧题号墙整章高亮（该章全部子点的题目都高亮，其余题号淡出）
  - 点击具体考点：跨年份关联同一考点的所有题号并高亮
  - 每个考点带作答状态圆点（全对 / 全错 / 部分作答）与题量统计
- **题号墙**：右侧按年份分组的题号列表；答对 / 答错的题号整格填充绿 / 红，一眼看清掌握情况
- **题目页**：
  - KaTeX 公式渲染，支持数学（选择、多选、判断、填空、计算、证明）与英语（词汇语法、完形填空、阅读理解、英译汉判断、句子改错、翻译、写作）等题型，配图可点击放大
  - **选择题即时判分**：点选选项即自动判分（无需提交），选错标红、正确标绿并直接给出正确答案，支持「重做」；解析仍由「显示解析」手动展开；英文完形/阅读/选词题支持 7~16 个选项的选项池
  - 英语写作、翻译等主观题点击「显示答案」可查看参考范文 / 参考译文
  - 答案与解析折叠展示（答案 / 解析 / 考点 / 提示 / 公式 / 动态演示）
  - 「答对 / 答错」批改标记
  - **错因记录弹框**：写下这道题为什么错，支持预设标签（概念不清 / 公式遗忘 / 审题失误 / 计算失误 / 思路错误 / 步骤遗漏）+ 自由书写，本地持久化，卡片内展示并可随时编辑 / 清除
- **右侧题号栏**：同考点（或从整章筛选进入时的同章节）题号逐行排列，支持滚轮 / 触摸上下滑动浏览；进入题目与切换题目时自动滚动并高亮当前题，滚动位置按考点 / 章节记忆
- **错题收集**：答错或选择题自动判错时自动收入错题本，支持回跳原题、展示错因、单条移出与一键清空
- **收藏题目**：题目页点击「收藏」，收藏夹可回跳原题、取消单条收藏或清空
- **答题标记**：答对/答错标记与错题本联动（改判答对或取消标记时自动移出错题本）
- **草稿纸**：全屏透明叠加在题目上方（题目透过画布可见，深色主题自动切换浅色墨迹），画布铺满整个视口；iPad 笔记风格的浮动工具栏（可拖动、可收起），含画笔 / 荧光笔 / 橡皮 / 三色墨迹 / 粗细 / **自由圈选工具（套索圈选笔迹，拖动移动所选、复制副本、删除所选；选框仅虚线轮廓不遮挡文字）** / 撤销 + 重做（Ctrl/⌘+Z、Ctrl/⌘+Shift+Z）/ 清空（可撤销）；框选后按 Delete/Backspace 删除、Esc 先取消选择再关闭；内容本地保存
- **深浅主题**：一键切换，配合 View Transitions 平滑过渡
- **响应式布局**：移动端知识点分类收进侧边抽屉

## 技术栈

- [Next.js 15](https://nextjs.org/)（App Router）+ React 19 + TypeScript
- Tailwind CSS v4 + [shadcn/ui](https://ui.shadcn.com/)（new-york 风格，按主题改造成直角无阴影）
- KaTeX（数学公式）、lucide-react（图标）、next-themes（主题）、sonner（提示）
- 无后端、无数据库：题库以静态 JSON + 图片随站点发布，学习记录用 `localStorage` 保存

## 本地运行

```bash
npm install
npm run dev                          # 开发模式 http://localhost:3000
npm run build && npm run start       # 本地生产模式（Node 动态渲染）
```

## 部署到 GitHub Pages

仓库已配置 GitHub Actions 工作流（`.github/workflows/deploy.yml`），推送到 `main` 分支后自动构建并发布到 GitHub Pages。

静态导出由环境变量控制，不影响本地动态模式：

- `GITHUB_PAGES=true`：开启 `output: "export"` 静态导出，产物输出到 `out/`
- `NEXT_PUBLIC_BASE_PATH=/mathematics`：项目页子路径，所有站内资源（数据、配图、路由）自动补齐该前缀

本地手动复现静态导出：

```bash
# Linux / macOS / Git Bash
GITHUB_PAGES=true NEXT_PUBLIC_BASE_PATH=/mathematics npm run build
```

```powershell
# Windows PowerShell
$env:GITHUB_PAGES="true"; $env:NEXT_PUBLIC_BASE_PATH="/mathematics"; npm run build
```

构建时通过 `generateStaticParams` 预生成 28 个省份页与全部 9593 个题目页（加上首页共约 9625 个静态页面），再由 `actions/upload-pages-artifact` + `actions/deploy-pages` 发布。仓库的 Settings → Pages → Build and deployment 需选择 **GitHub Actions**。

## 数据与目录结构

```text
mathematics/
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                              # 首页（Hero + 省份跑马灯）
│  │  ├─ template.tsx                          # 页面进入动效
│  │  └─ province/[slug]/
│  │     ├─ page.tsx                           # 省份页服务端入口（预生成参数）
│  │     ├─ province-client.tsx                # 省份页：侧边栏 + 题号墙
│  │     └─ question/[qid]/
│  │        ├─ page.tsx                        # 题目页服务端入口
│  │        └─ question-client.tsx             # 题目页：题目卡 + 右侧题号栏
│  ├─ components/                              # 业务组件 + shadcn/ui 组件
│  └─ lib/                                     # 类型、数据加载、本地存储、静态参数、路径工具
├─ public/
│  ├─ data/catalog.json                        # 省份 / 科目目录
│  ├─ data/subjects/<subjectId>.json           # 考纲知识点树 + 题目（含解析）
│  └─ images/<questionId>/                     # 题目与解析配图
├─ docx/<省份>/<年份>年<省份>专升本数学真题.docx    # 309 份数学 Word 真题文档
├─ docx/2027年28省专升本英语模拟卷_PDF版/          # 28 份英语模拟卷 PDF 原件
├─ .github/workflows/deploy.yml                # GitHub Pages 自动部署
└─ next.config.ts
```

### 本地存储键

| 键 | 用途 |
| --- | --- |
| `zsfb-records-v1` | 每道题的答对 / 答错标记 |
| `zsfb-wrongbook-v1` | 错题收集（错题本） |
| `zsfb-favorites-v1` | 收藏题目 |
| `zsfb-scratchpad-v1` | 草稿纸内容 |
| `zsfb-reasons-v1` | 每道题的错因记录 |
| `zsfb-answers-v1` | 选择题已选选项（用于回看判分结果） |
| `zsfb-rail-scroll-v1` | 右侧题号栏在各考点/章节的滚动位置 |
| `zsfb-selection-v1` | 上次选择的省份 / 科目 |

## 声明

- 题库、真题与解析整理自公开网络资源，版权归原出处所有，本项目仅供个人学习与交流使用，请勿用于商业用途。
- 做题记录、错因、草稿等仅保存在当前浏览器本地，清除浏览器数据或更换设备后不会同步。
