# 今朝无量｜独立站技术方案 v1.0

> 状态：**v1.0 已冻结**（2026-12-24 拍板；仓库 `CoderJimt/jinzhaowuliang`，分支 `main`）
> 日期：2026-12-24
> 范围：技术方案与验收口径；不含业务内容。按 M1→M4 里程碑实施，在 Git 上迭代，并作为客户站模板母版。
> 实施情况：M1 完成、M2 的「结构」完成（三集合 schema、全部模板页、草稿示例已入库；真实案例/文章/报价由你填写）。实施中的偏差见文末《附录：实施记录》。

---

## 1. 从 SOP 拆出的硬约束（后面所有决策都对着这张表验收）

| 编号 | 约束（来自 SOP-00/01/02/03/04/05/06/07） | 技术上如何保证 |
|---|---|---|
| R1 | 正文直出：`curl` 任意页面能看到标题与正文，禁纯客户端渲染空壳 | 纯静态构建，HTML 里就是全文；不引入 CSR 框架 |
| R2 | AI 爬虫 200：robots 放行 GPTBot / ClaudeBot / PerplexityBot / Googlebot，带 Sitemap | `src/pages/robots.txt.ts` 按 `site.config` 生成 + 构建后校验脚本 |
| R3 | Schema：首页/关于 `Person + ProfilePage`；案例/钩子 `Article`；服务 `Service`；FAQ `FAQPage`；联系 `ContactPage`。`name / alternateName / description / sameAs` 全站统一 | 单一品牌配置 + `src/lib/schema.ts` 生成器；`verify` 逐页解析 JSON-LD |
| R4 | 每页字段：title、meta description、canonical、作者、发布日期、更新日期、OG 图、内链 | 布局组件强制 props；缺项在构建期报错 |
| R5 | Sitemap 自动生成并提交；draft / noindex 不进 sitemap | `src/pages/sitemap.xml.ts` 自产单文件 sitemap |
| R6 | 每页只有一个主 CTA | `CtaBlock` 只允许一个 primary；`verify` 统计 `data-cta="primary"` 数量必须 = 1 |
| R7 | Tally 收表单、Resend 发邮件，站点本身不存任何客户数据 | 表单 iframe 嵌入；邮件在 Resend 后台配置，代码不碰 |
| R8 | 现金支出 0：无服务器、无数据库、无付费依赖；Pages 构建 ≤500 次/月 | 纯静态托管；依赖白名单（见 §2.3） |
| R9 | 站内不出现未脱敏客户数据；案例页必须有脱敏说明 | 案例 schema 把 `redactionNote` 设为必填；构建期校验 |
| R10 | 可复制为客户站模板：换品牌词/域名/账号/CTA 即可复用（SOP-08） | `src/site.config.ts` 单点配置 + 仓库设为 Template repository（见 §8） |

---

## 2. 技术选型（建议直接定这一套）

### 2.1 框架：Astro 7.x（纯静态输出）

| 候选 | 结论 | 理由 |
|---|---|---|
| **Astro 7.5.3（选定）** | `output: 'static'`，零客户端 JS 默认，Node 22 | ① 内容集合 + zod：把 SOP-03/04 的「固定结构」变成**构建期硬约束**（缺指标/缺失败点/缺边界直接构建失败）；② 纯静态产物丢给 Cloudflare Pages 即完；③ 组件化写 JSON-LD 最顺手；④ 模板复用友好：品牌、schema、导航全部读一份配置 |
| Next.js SSG | 不用 | 为纯内容站引入 React 运行时、更多依赖和升级面；默认会下发 JS，与 R1/R8 的方向相反 |
| Hugo | 不用 | 构建快，但 Go 模板拼 JSON-LD 与字段校验吃力；交付给客户/未来的自己改一页的门槛偏高 |
| 手写 HTML | 不用 | 到 3 案例 + 每周 1 篇时维护成本失控，Schema/canonical 容易漏 |

补充决定：
- **TypeScript 6.x strict**；`.astro` 页面 + `.ts` 逻辑；`astro check` 纳入质量门。
  （`@astrojs/check@0.9.12` 的 peer 是 `typescript@^5 || ^6`，不能升到 TS 7，已锁 `^6.0.3`。）
- **不用 MDX**：结构化字段放 frontmatter，长文放 Markdown 正文；写作者只写 Markdown，不碰 JSX。
- Node 版本锁 22 LTS（`.nvmrc` + Cloudflare Pages 环境变量 `NODE_VERSION=22`）。

### 2.2 样式：原生 CSS + Design Tokens，不上 Tailwind

- `src/styles/tokens.css`（颜色/字号/间距/容器宽度/圆角）+ 组件内 scoped `<style>`。
- 不引入 Tailwind 的理由：这个站要能**原样交给客户、三年后自己还能改**，每少一层构建耦合就少一次升级断链；站点体量小（预计全站 CSS < 15KB），手写完全够。
- 不引第三方字体 CDN、图标库、统计 SDK；字标先用文字（logo 定了再换图片），图标用内联 SVG。
- 默认只做浅色主题（证据站，可读性优先）；暗色列 M4 可选项。

### 2.3 依赖白名单（其余一律不加，评审时以此为准）

| 依赖 | 用途 | 类型 |
|---|---|---|
| `astro` `^7.5.3` | 框架 | 生产 |
| `@astrojs/check` `^0.9.12` + `typescript` `^6.0.3` | 类型/模板检查 | 开发 |

不引：Tailwind、图标库、字体 CDN、GA/GTM、jQuery、动画库、CMS SDK、评论系统、任何需要 API Key 的前端脚本。
`@astrojs/sitemap` 试装后移除：它固定产出 `sitemap-index.xml` + 分片，与 SOP 要求的单文件 `/sitemap.xml` 不符，且无法按页面 `noindex` 过滤；改为自产 endpoint 后依赖更少、规则更可控。

### 2.4 外部免费栈的分工边界

| 服务 | 在方案里的角色 | 代码层面 |
|---|---|---|
| Cloudflare Pages | 托管 + 自动构建 + 预览分支 | 配置：`npm run build` → `dist` |
| Cloudflare DNS / SSL | 域名解析与证书 | 无代码 |
| Cloudflare Web Analytics | 页面访问/来源/地区/CWV | Pages 后台一键开启自动注入，无代码 |
| Tally | 诊断问卷、订阅表单 | iframe 嵌入，URL 进配置；**提交后跳转到站内感谢页**（见 §2.5） |
| Resend | 自动回复、7 天邮件序列 | 全部在 Resend 后台配置，站点不含代码 |
| GitHub | 仓库 + CI | `main` = 生产分支，PR = 预览 |

### 2.5 分析口径（重要修正，避免踩坑）

Cloudflare Web Analytics **不支持自定义事件**（官方 FAQ 至今为 "not yet"）。所以 SOP 里的四个事件不能指望它，方案改用两条零成本路径：

1. **转化 = 感谢页浏览**（主力，免费且准确）：Tally 表单设置「提交后跳转到 URL」→ `/thanks-diagnosis/`、`/thanks-subscribe/`（`noindex`、不进 sitemap）。CF WA 直接按页面浏览计数，等于 `form_submit` / `email_subscribe`，不需要任何自定义事件。
2. **轻量事件钩子**（可选）：内置 ~15 行 `src/scripts/track.ts`，暴露 `window.jzwlTrack(name)`，事件名沿用 SOP：`case_view`、`service_cta`、`form_submit`、`email_subscribe`。默认 **no-op**（仅 dev 控制台打印，不发任何请求）；未来要接 Cloudflare Zaraz 或其它工具，只改一处实现，不动页面。
3. 页面级 `case_view` 本来就能从 CF WA 的 path 维度看到，不必重复埋点；真正需要钩子的只有 `service_cta`（按钮点击）。

结论：首页/服务页/资源页的 CTA 一律指向 Tally + 感谢页；首版只有 1 个可选的小脚本，且默认不产生网络请求。

---

## 3. 站点地图（路由 → 页面类型 → Schema → 唯一主 CTA）

| 路由 | 源文件 | JSON-LD | 唯一主 CTA | 来自 SOP |
|---|---|---|---|---|
| `/` | `pages/index.astro` | `Person` + `ProfilePage` | 做诊断（次链：看案例） | SOP-02 首页 |
| `/cases/` | `pages/cases/index.astro` | `CollectionPage`（可选） | 浏览案例（列表页无 CTA 按钮） | SOP-02 |
| `/cases/[slug]/` | `pages/cases/[slug].astro` | `Article` | 看对应服务 | SOP-03 |
| `/notes/`（展示名：今朝有数） | `pages/notes/index.astro` | `CollectionPage`（可选） | 订阅 | SOP-02 / SOP-04 |
| `/notes/[slug]/` | `pages/notes/[slug].astro` | `Article` | 订阅（资源页/诊断表单） | SOP-04 |
| `/services/` | `pages/services/index.astro` | `Service` + `FAQPage` | 提交诊断表单 | SOP-05 |
| `/about/` | `pages/about.astro` | `Person` + `ProfilePage` + `AboutPage` | 看案例 | SOP-02 |
| `/resources/` | `pages/resources.astro` | `WebPage` + `FAQPage` | 订阅（换检查表/模板） | SOP-02 / SOP-06 |
| `/contact/` | `pages/contact.astro` | `ContactPage` | 提交询盘 | SOP-02 |
| `/thanks-diagnosis/` | `pages/thanks-diagnosis.astro` | 无，`noindex` | 无（转化计数页） | §2.5 |
| `/thanks-subscribe/` | `pages/thanks-subscribe.astro` | 无，`noindex` | 无（转化计数页） | §2.5 |
| `/404` | `pages/404.astro` | 无 | 回首页 | — |
| `/robots.txt` | `src/pages/robots.txt.ts` | — | — | SOP-01 |
| `/sitemap.xml` | 构建生成 | — | — | SOP-01 |
| `/llms.txt`（可选，M3） | `public/llms.txt` 或生成 | — | — | 增强 AI 引用 |

路由约定：
- 全部小写英文 slug，**URL 不带中文**；中文标题只进 `<title>` 与 `<h1>`（slug 见决策点 D3）。
- 统一尾斜杠（`trailingSlash: 'always'`），canonical 与 sitemap 口径一致。
- 服务只做**一个页面 + 三个包**（诊断/搭建/陪跑），不为每个包建子页：套餐依赖「适合谁/不适合谁」的并列对比，分页后读者要跳三次；`Service` 用 `hasOfferCatalog` 挂三个 `Offer`，`FAQPage` 单独一段 JSON-LD。
- `/notes/` 对外的栏目名是「今朝有数」，URL 用中性 slug，未来改栏目名不伤链接。

---

## 4. 内容模型（字段级契约，SOP 的验收项直接写进 zod）

`src/content.config.ts` 用 Content Collections（glob loader）+ zod。**字段缺失或条数不达标 = 构建失败**，不允许「先发再补」。

### 4.1 三集合共用字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `title` | string | ✓ | 页面 `<h1>` 与 `<title>` 主体 |
| `description` | string | ✓ | meta description，≤160 字 |
| `publishedAt` | date | ✓ | `datePublished`，展示为「发布日期」 |
| `updatedAt` | date | ✓ | `dateModified`，展示为「更新时间」；约束 `updatedAt >= publishedAt` |
| `author` | string | 默认取配置 | 当前只有一位作者，默认不填 |
| `ogImage` | string | 可空 | 不填用 `/og/default.png` |
| `draft` | boolean | 默认 false | `true` 时生产构建不输出、不进 sitemap，dev 可见 |
| `primaryCta` | —（已取消） | — | 唯一主 CTA 由页面模板固定（`CtaBlock`），不进 frontmatter，避免内容侧改坏转化路径 |

### 4.2 `cases`（案例页，SOP-03 固定结构）

| 字段 | 类型 | 校验 |
|---|---|---|
| `category` | `'短视频' \| '需求实现' \| '独立站'` | 必填，三类各一篇时首页可稳定取 3 个 |
| `sector` | string | 脱敏后的行业/品类描述（不填客户名） |
| `constraints` | `{label, value}[]` | ≥3，背景与约束（品类/预算/团队/平台/周期） |
| `inputs` | string[] | ≥1，输入条件（素材/账号/产品/目标） |
| `options` | `{chosen, rejected, why}[]` | ≥1，为什么选 A 不选 B |
| `metrics` | `{label, value, baseline?}[]` | **≥1 条量化结果**（SOP-03 验收硬项） |
| `failures` | `{problem, fix}[]` | **≥1 条失败点**（硬项） |
| `boundaries` | string[] | ≥1，适用边界（什么品类/预算不适合） |
| `redactionNote` | string | **必填**，脱敏说明 |
| `relatedService` | `'diagnosis' \| 'build' \| 'coaching'` | 必填，内链服务页锚点 |
| `origin` | `'client' \| 'public'` | 默认 `client`；`public` 表示**公开报道拆解的第三方案例**（不是本方项目），页面标题区出「公开案例拆解，不是我们的客户项目」声明、卡片加「公开拆解」标记 |
| `sources` | `{label, url}[]` | `origin: public` 时 **≥1 条**（构建期强制）；渲染为页尾「资料来源」并带 `data-case-sources` |

正文：Markdown，固定小标题（背景 / 方案 / 结果解读 / 失败复盘 / 边界），不强制字数。

### 4.3 `notes`（钩子文章 / 今朝有数，SOP-04 固定模板）

| 字段 | 类型 | 校验 |
|---|---|---|
| `conclusion` | string[3] | **正好 3 条**，结论前置 |
| `data` | `{label, value, note?}[]` | ≥1，实测数据 |
| `failures` | `{problem, fix}[]` | ≥1 |
| `boundaries` | string[] | ≥1 |
| `checklist` | string[] | **5–8 条**（客户可自评） |
| `changelog` | `{date, note}[]` | ≥1，更新记录 |

正文：Markdown；渲染时 `conclusion` 输出为可摘录的结论块（`AnswerBox`），`checklist` 渲染为自评清单。**公开层不写的东西**（参数库、投放组合、交付流程、客户敏感数据）写进 `docs/CONTENT-GUIDE.md` 的红线清单，靠人把关，不靠代码。

### 4.4 `services`（服务三层包，SOP-05）

| 字段 | 类型 | 校验 |
|---|---|---|
| `tier` | `'diagnosis' \| 'build' \| 'coaching'` | 必填，各一篇 = 三包 |
| `order` | number | 排序 |
| `name` | string | 套餐名（诊断包 / 搭建包 / 陪跑包） |
| `summary` | string | 一句话定位 |
| `fitFor` | string[] | ≥2，适合谁 |
| `notFitFor` | string[] | **≥2，不适合谁** |
| `deliverables` | string[] | ≥3 |
| `duration` | string | 周期 |
| `clientInputs` | string[] | 客户需提供什么 |
| `acceptance` | string[] | 验收标准 |
| `notPromised` | string[] | **≥1，不承诺项** |
| `priceStructure` | string | 价格结构（只写结构口径，数字由你定稿） |
| `faq` | `{q, a}[]` | ≥3，同时喂给 `FAQPage` schema |
| `ctaLabel` | —（已取消） | 表单选项文案放在 Tally 里维护，站点不重复一份 |

---

## 5. SEO / Schema / 元信息生成层

```
src/
  site.config.ts          ← 唯一品牌源（见 §8.2）
  lib/
    schema.ts             ← Person / ProfilePage / Article / Service / FAQPage / ContactPage 生成器
    seo.ts                ← title 模板、description 截断、canonical、OG 拼装
    dates.ts              ← 日期格式化（统一 YYYY-MM-DD，展示用中文格式）
  components/
    JsonLd.astro          ← 唯一输出 <script type="application/ld+json"> 的组件
    Seo.astro             ← <head> 里 title/description/canonical/OG/twitter 全套
```

规则：
- **实体统一用 `@id`**：`https://域名/#person` 只在首页与关于页完整定义一次，案例/钩子的 `author` 用 `{"@id": ".../#person"}` 引用。全站搜索引擎与 AI 看到的是同一个人。
- **`Person` 字段来自配置**：`name=今朝无量`、`alternateName=["Jinzhao Wuliang","JZWULIANG"]`、`description=统一解释句`、`sameAs=[...]`（空的平台先不写，填了才进数组，避免无效链接）。
- **一处输出**：只有 `JsonLd.astro` 写 JSON-LD；多段用 `@graph` 合并成一段，减少重复。
- **OG 图**：M1 用静态默认图 `/og/default.png`（1200×630，品牌词 + 副标 + 解释句）；自动生成（satori 类）列为 M4 可选项，不默认加依赖。
- **sitemap**：`src/pages/sitemap.xml.ts` 产出单文件 `/sitemap.xml`；只列「已发布静态页 + 非草稿案例/钩子」，永不包含草稿、感谢页、404。构建期以 `getCollection` 的 `draft` 字段为准，与预览构建无关。
- **robots.txt**：由 `src/pages/robots.txt.ts` 按 `site.config` 生成（四个 AI 爬虫 Allow + Sitemap 行）；域名变更只改 `site.config.ts`，robots 里的 Sitemap 行由构建时的 `verify` 检查是否与配置一致（2026-12-28 由静态文件改生成，见附录三）。
- **llms.txt**（可选，M3）：站点清单 + 解释句 + 三个核心页链接，成本低、对 AI 检索友好；不做也不影响任何验收。
- **内链**：案例正文至少 1 条站内链接、钩子正文至少 1 条站内链接（`verify` 检查）。

---

## 6. 组件与版式系统

| 组件 | 职责 | 对应 SOP 文本 |
|---|---|---|
| `BaseLayout` | `<head>`（Seo + JsonLd）、Header、Footer、主内容槽 | 全站 |
| `Header` | 导航：首页 / 案例 / 钩子文章 / 服务 / 关于 / 联系 / 资源 | SOP-02 |
| `Footer` | 锁定「今朝无量｜AI带货短视频·独立站获客」+ 版权/年度 + 平台账号 | SOP-00 页脚口径 |
| `BrandMark` | 文字字标（视觉锚点，logo 到位后替换为图） | SOP-00 |
| `AnswerBox` | 可摘录结论段：3 句判断，语义化 `<section>` + 首句加粗 | SOP-04「可被 AI 摘录的结论段」 |
| `KeyMetrics` | 指标表（`label / value / baseline`），语义化 `<table>` | SOP-03 实测结果 |
| `FailureList` | 失败点→修正对照 | SOP-03/04 |
| `Checklist` | 客户自评清单（5–8 项） | SOP-04 |
| `CtaBlock` | 唯一主 CTA 按钮；全站样式统一，带 `data-cta="primary"` | SOP-02 每页一个主 CTA |
| `ServiceTierCard` | 三层包对比卡 | SOP-05 |
| `FaqList` | `<details>/<summary>`，直出 HTML，无 JS | SOP-05 / FAQPage |
| `TallyEmbed` | Tally iframe（`loading="lazy"`）+ 不可用时的直链兜底 | SOP-01 表单 |
| `CaseCard` / `NoteCard` | 列表卡片（首页 3 案例、钩子列表） | SOP-02 |

版式约定：系统字体栈；正文容器 ~68ch；其一强调色（默认墨黑 + 一个信号色）；标题层级严格 h1→h2→h3；`<time datetime>` 输出日期；全站无横向滚动、移动端优先（SOP-08 验收含移动端可用）。

---

## 7. 工程规范与质量门

`package.json` 脚本：

| 脚本 | 作用 |
|---|---|
| `dev` | 本地开发（`astro dev`） |
| `build` | `astro check && astro build` |
| `preview` | 起本地静态服务预览 `dist` |
| `verify` | **SOP 验收自动化**：对 `dist` 起服务后逐项检查（见下） |

`scripts/verify.mjs` 检查清单（任一不过 → 退出码非 0）：

1. 每个非 draft 路由 HTTP 200；HTML 含 `<h1>` 且正文字符数 ≥ 阈值（证明正文直出，R1）。
2. 每页 `title`、`meta description`、`canonical` 存在且唯一，canonical 与 `site.url` 一致（R4）。
3. 每页 JSON-LD 可被 `JSON.parse`，`@type` 与路由表的期望一致；`Person` 的 `name/alternateName/description` 与配置一致（R3）。
4. 每页恰有 1 个 `data-cta="primary"`（列表页/感谢页除外，白名单）（R6）。
5. 案例页渲染结果含指标表、失败点、适用边界、脱敏说明四块（R9 / SOP-03 验收）。
6. 钩子页渲染结果含 3 条结论、5–8 项检查表（SOP-04 验收）。
7. `robots.txt` 200 且含四个 UA 的 `Allow: /`；`Sitemap:` 行与配置一致（R2）。
8. `sitemap.xml` 200，条目集合 = 非 draft/非 noindex 路由集合，无遗漏无多余（R5）。
9. 全站站内链接（`href` 以 `/` 开头）无死链（对 dist 现有路由逐一核对）。
10. 组件、布局、样式源码（`src/components/**`、`src/layouts/**`、`src/styles/**`）不出现品牌字面量「今朝无量」及英文标识、域名——品牌只能来自 `site.config.ts` 或内容文件（R10 模板化保障）。
11. 必需路由齐全：`/`、`/cases/`、`/notes/`、`/services/`、`/about/`、`/contact/`、`/resources/`、`/404.html` 与两个感谢页（R0）。
12. 页面只允许加载同源脚本或 `analytics.allowedScriptOrigins` 白名单里的外部脚本（挡住偷偷塞进来的第三方脚本）。

实现细节见 `scripts/verify.mjs`；已做过变异测试（改坏 canonical、摘掉主 CTA、删掉案例指标块、sitemap 漏页），四项均被准确拦下。

GitHub Actions（`.github/workflows/ci.yml`）：`npm ci` → `npm run build` → `npm run verify`，PR 必须绿。Cloudflare Pages 仍独立构建（不依赖 Actions 产物，避免两处产物不一致）。

依赖与升级：提交 `package-lock.json`；不启用自动依赖 PR；**每季度**手动 `npx @astrojs/upgrade` 一次，升完跑 `verify`。构建次数：内容站每周 1–3 次 push，远低于 500 次/月，不需要为配额做任何优化。

---

## 8. 仓库、目录与模板化

### 8.1 目录结构

```
今朝无量-独立站/                    ← 仓库根
├─ public/
│  ├─ robots.txt
│  ├─ og/default.png
│  └─ favicon.svg
├─ src/
│  ├─ site.config.ts               ← 品牌唯一源
│  ├─ content.config.ts            ← 三集合 schema（§4）
│  ├─ content/
│  │  ├─ cases/*.md
│  │  ├─ notes/*.md
│  │  └─ services/*.md
│  ├─ layouts/BaseLayout.astro
│  ├─ components/                  ← §6 组件
│  ├─ lib/                         ← schema.ts / seo.ts / dates.ts
│  ├─ pages/                       ← §3 路由
│  └─ styles/tokens.css
├─ scripts/
│  ├─ verify.mjs                   ← 质量门（12 类检查）
│  ├─ og.mjs                       ← 按 site.config 重出 OG 图
│  └─ new-client.mjs               ← 一条命令生成新客户站（见附录三）
├─ docs/
│  ├─ technical-plan.md            ← 本文档（v1.0）
│  ├─ TEMPLATE.md                  ← 新客户站复制清单
│  ├─ CONTENT-GUIDE.md             ← 写稿规范 + 公开层红线
│  └─ DEPLOY.md                    ← Cloudflare Pages 接入与域名绑定步骤
├─ .github/workflows/ci.yml
├─ astro.config.mjs
├─ package.json / package-lock.json
├─ tsconfig.json
├─ .nvmrc
└─ README.md
```

### 8.2 `src/site.config.ts` 字段（客户站只改这个文件 + 换 content）

| 字段 | 示例 | 被谁用 |
|---|---|---|
| `brand.name` | 今朝无量 | title 模板、Header、Footer、Schema |
| `brand.altName` | `["Jinzhao Wuliang","JZWULIANG"]` | `Person.alternateName` |
| `brand.tagline` | AI带货短视频 · 独立站获客 | 副标、OG 图、Footer |
| `brand.description` | 统一解释句 | `Person.description`、meta 默认值、llms.txt |
| `brand.url` | `https://jinzhaowuliang.com`（已定） | canonical、sitemap、robots 校验、JSON-LD `@id` |
| `brand.sameAs` | 平台账号链接数组（当前为空数组，Schema 自动省略 sameAs） | `Person.sameAs` |
| `brand.footerLine` | 今朝无量｜AI带货短视频·独立站获客 | Footer 整行 |
| `brand.columns.notes` | 今朝有数 | 钩子文章栏目的展示名 |
| `nav` | 7 项导航 | Header |
| `cta.diagnosis` / `cta.subscribe` / `cta.cases` / `cta.services` | 文案 + 站内落点（如 `/contact/#diagnosis`） | `CtaBlock`；落点固定在站内，不直接外链 Tally |
| `forms.tallyDiagnosisUrl` / `tallySubscribeUrl` | Tally 嵌入地址（当前留空 → 页面显示「接入中」） | 联系页、资源页 `TallyEmbed` |
| `forms.thanksDiagnosisPath` / `thanksSubscribePath` | `/thanks-diagnosis/`、`/thanks-subscribe/`（填进 Tally 的提交后跳转设置） | 转化计数 |
| `analytics.allowedScriptOrigins` | `static.cloudflareinsights.com`、`tally.so` | 质量门的脚本白名单 |
| `noindexPaths` | 两个感谢页 | sitemap 排除、`verify` 判定 noindex 页 |
| `contact.email` | `hello@jinzhaowuliang.com`（已通过 Cloudflare Email Routing 转发到个人邮箱） | 联系页、页脚 |
| `contact.responseTime` | 工作日 1–2 个工作日内回复 | 联系页、感谢页、页脚 |

### 8.3 模板化机制（SOP-08 搭客户站 = 7 步）

1. GitHub 上用 Template 建新仓（或 `git clone` 后删 `.git` 重建）。
2. 改 `src/site.config.ts`：品牌词、副标、解释句、域名、sameAs、表单 URL。
3. 清空 `src/content/{cases,notes,services}/*`，按模板写客户自己的内容。
4. 换 `public/og/default.png` 与 `favicon.svg`（字标色即可）。
5. 建客户自己的 Tally 表单与感谢页跳转；填进配置。
6. Cloudflare Pages 连仓库、绑域名。
7. 跑 `npm run build && npm run verify` 全绿 → 交接（`docs/` 三份文档即交接材料）。

前置约定：**"今朝无量" 不进任何组件/模板/样式**（由 `verify` 第 10 条兜底），否则模板化无从谈起。

### 8.4 Git 工作流

- 仓库：**私有** `git@github.com:CoderJimt/jinzhaowuliang.git`（已按建议建好，分支 `main`）；Pages 免费版支持私有仓库，后续在仓库设置里勾选 Template repository。
- 分支：`main` = 生产；内容改动用 `content/<slug>`，功能用 `feat/<x>`；PR 合并前看 Cloudflare Pages 的预览 URL + CI 绿。
- Commit 前缀：`content:` / `feat:` / `fix:` / `style:` / `docs:` / `chore:`。
- 禁止入库：`dist/`、`.astro/`、`node_modules/`、任何客户原始资料、任何密钥（Tally/Resend 的 key 都不需要进仓库）。

---

## 9. 里程碑（每个里程碑都有可验收产物）

| 里程碑 | 内容 | 验收 |
|---|---|---|
| **M0 方案确认（✅ 2026-12-24）** | 本文档 + 决策点拍板 | 6 个决策点已确认，见 §10 |
| **M1 骨架 + 技术基线（✅ 2026-12-24）** | 见附录实施记录 | `npm run build && npm run verify` 全绿（12 页预览 / 10 页生产）；全部页面正文直出；robots/sitemap/Schema 全过 |
| **M2 内容体系（结构 ✅，真实内容待你填写）** | 三集合 schema、`/cases/[slug]` `/notes/[slug]` `/services/`、两个列表页、首页 3 案例位与占位卡、三层服务包（内容取自 SOP）、1 篇案例 + 1 篇钩子 **草稿**（全部数值为「待填」，`draft: true` 不进生产） | 结构满足 SOP-02/03/04/05；草稿页 `verify` 通过；换真实内容只改 md |
| **M3 获客闭环** | 已入仓：Tally 嵌入位 + 接入中占位、两个感谢页、资源页、转化口径。待办：填 Tally 地址并配置「提交后跳转」、邮箱、`sameAs`；可选 `track()` 钩子与 `llms.txt` | 表单能跳感谢页；转化能在 CF WA 看到；内链检查通过（SOP-06/07 站内部分） |
| **M4 模板化与交接** | `TEMPLATE.md`、`CONTENT-GUIDE.md`、交接文档、可选：自动 OG 图 / 暗色 / RSS | 按 §8.3 七步能在 1 小时内起一个新客户站 |

**内容边界**：案例数据、钩子文章观点、服务报价数字、脱敏确认、平台账号链接——都由你提供或定稿；我只做结构、校验、示例草稿与工程。M2 的示例页只用明确标注的占位文字。（2026-12-24 补充：在还没有任何客户案例的阶段，先写了 3 篇明标为「公开案例拆解」的第三方内容，数据全部来自公开来源、仍不代编客户数据，见附录二。）

---

## 10. 待拍板的决策点（括号内为建议默认值）

| # | 决策 | 拍板结果（2026-12-24） | 落地位置 |
|---|---|---|---|
| D1 | 框架 | **Astro 7.5.3 纯静态** | `astro.config.mjs`、`package.json` |
| D2 | 样式 | **原生 CSS + tokens** | `src/styles/global.css` |
| D3 | URL 语言 | **英文 slug**：`/cases/<slug>/`、`/notes/<slug>/` | `src/pages/**` |
| D4 | 仓库 | **私有** + 后续勾选 Template repository | GitHub `CoderJimt/jinzhaowuliang` |
| D5 | 域名 | **`https://jinzhaowuliang.com` 已定** | `src/site.config.ts → brand.url` |
| D6 | 首页主 CTA | **做诊断**，「看案例」作次级文本链 | `src/pages/index.astro` |

三项配置已全部落地：`forms.tallyDiagnosisUrl` / `forms.tallySubscribeUrl`（Tally 嵌入地址，已用 API 创建 `gb4KMJ` / `yXDV9d`）、`contact.email`（`hello@jinzhaowuliang.com`）。仅 `brand.sameAs` 留空（平台账号建好后填，`verify` 仍提醒）。

---

## 11. 明确不做（防止范围蔓延）

- 不做服务端渲染/边缘函数/数据库/CMS；不做站内搜索、评论、支付、会员。
- 不做多语言（config 预留字段，不出页面）。
- 不代写业务观点与客户案例数据（公开案例拆解另算：数据取自可溯源公开来源，且页面明确标注非本方项目）。
- 不引入任何需要月度维护的第三方 SDK；不接 GA/GTM；不做 Cookie 同意弹窗（CF WA 无 Cookie，无需同意条幅）。
- 不为「可能有更多页面」提前抽象；三集合 + 两个列表页足够撑到 30 篇以上。


---

## 附录：实施记录（M1 + M2 结构，2026-12-24）

仓库：`/Users/jimt/ideawork/jinzhaowuliang`（`git@github.com:CoderJimt/jinzhaowuliang.git`，分支 `main`）。

### 已落地文件

| 位置 | 作用 |
|---|---|
| `src/site.config.ts` | 品牌唯一源：name / altName / tagline / description / url / sameAs / footerLine / 栏目名 / 导航 / 四个 CTA / 表单 / noindexPaths / 联系 / 脚本白名单 |
| `src/content.config.ts` | 三集合（cases / notes / services）zod 契约：SOP-03/04/05 的验收项写死成校验 |
| `src/lib/{schema,seo,dates,content}.ts` | JSON-LD 生成器（`@id` 实体复用）、canonical 与标题模板、日期格式化、草稿过滤 |
| `src/components/` | `Seo`、`JsonLd`、`Header`、`Footer`、`BrandMark`、`CtaBlock`、`TallyEmbed`、`CaseCard`、`NoteCard` |
| `src/layouts/BaseLayout.astro` | 唯一布局：head、跳转链接、Header、main、Footer |
| `src/pages/` | 首页、`/cases/`、`/cases/[slug]/`、`/notes/`、`/notes/[slug]/`、`/services/`、`/about/`、`/resources/`、`/contact/`、两个感谢页、404、`sitemap.xml` |
| `public/` | `favicon.svg`、`og/default.png`（1200×630，由 `scripts/og.mjs` 生成） |
| `src/content/services/` | 三层服务包（诊断 / 搭建 / 陪跑）：内容取自 SOP 服务边界表与三层产品包，价格为口径描述、不含数字 |
| `docs/templates/case.md`、`src/content/notes/sample-draft.md` | 写作模板：数值全部「待填」。案例模板已移出 content（见下「2026-12-24 补充」）；钩子模板仍以 `draft: true` 留在 content，供 `verify` 校验模板 |
| `scripts/verify.mjs` | 质量门 12 类检查（见 §7） |
| `scripts/og.mjs` | 按 `site.config` 重出 OG 图（`npm run og`） |
| `.github/workflows/ci.yml` | PR / main：`npm ci` → `npm run build` → `npm run verify` |
| `docs/DEPLOY.md` | Cloudflare Pages 接入、Tally、CF Web Analytics、上线前检查清单 |

### 相对 v0.1 的偏差（均有理由）

1. **不用 `@astrojs/sitemap`**：它输出 `sitemap-index.xml` + 分片且无法按 `noindex` 过滤；改为 `src/pages/sitemap.xml.ts` 自产单文件。
2. **TypeScript 锁 6.x**：`@astrojs/check@0.9.12` peer 不支持 TS 7。
3. **`primaryCta` 不进 frontmatter、`services.ctaLabel` 取消**：主 CTA 由模板固定（每页只放一个 `CtaBlock`），表单选项文案在 Tally 后台维护。
4. **`services` 增加 `name` 字段**（诊断包 / 搭建包 / 陪跑包）；案例详情页的主 CTA 按 `relatedService` 指向 `/services/#tier`。
5. **表单落点固定在站内**（`/contact/#diagnosis`、`/resources/#subscribe`），不直接外链 Tally：转化路径始终留在站内，CF WA 能看到中间页。
6. **预览构建隔离**：`npm run verify` 用 `dist-verify` + `PUBLIC_SHOW_DRAFTS=1` 同时校验草稿页模板，生产 `dist` 不含草稿、sitemap 不含草稿。
7. **`verify` 增加两项**：必需路由齐全（R0）、外部脚本白名单。

### 当前状态

- `npm run build`：0 error / 0 warning / 0 hint，13 页（3 篇案例已发布，草稿不进生产）。
- `npm run verify`：14 页（含 1 页钩子草稿预览），全部通过；4 条上线前提醒（Tally 地址 ×2、邮箱、sameAs）。
- 视觉：桌面 1280 与 390 宽移动端均已截图核对，无横向溢出。
- 待你完成：`git push`；填 Tally / 邮箱 / sameAs；把 3 篇「公开拆解」逐步替换成客户确认过的真实案例（复制 `docs/templates/case.md`，`origin` 留 `client`）。

---

## 附录二：三篇公开案例拆解（2026-12-24 补充）

刚起步时没有可公开的客户案例。为避免拿编造的案例充数，先上三篇**公开信息拆解**：用同一套 SOP-03 结构写，但把「不是自己的项目」写在最显眼处，全部数字可溯源。

| slug | 分类 | 拆的是什么 | 来源 |
|---|---|---|---|
| `nuptio-candle-warmer-tiktok` | 短视频 | 福州跨境卖家 NUPTIO 的融蜡灯：TikTok 美区近 30 天 102.1 万美元，成交前 20 视频中位 8 秒、18 条由 AI 生成 | 经济观察网《福州商家融蜡灯月销超百万美元》（2026-12-23） |
| `rosetta-stone-heygen-localization` | 需求实现 | Rosetta Stone 用 AI 视频翻译做四语本地化：时间与成本 −75%、CTR +13%、非英语转化 +9%、西法德 ROAS 5 倍 | HeyGen 官方案例页（**厂商口径**，未独立审计） |
| `hubspot-blog-topic-clusters` | 独立站 | HubSpot Website Blog 主题集群 + 历史优化：一年月流量翻倍、首页关键词三倍 | HubSpot 官方博客（2025-05 更新） |

**为防止读者误认，做了四处改动：**

1. **schema 增加 `origin` / `sources`**：`origin: 'client' | 'public'`（默认 `client`）；`public` 时 `sources` 至少 1 条，构建期强制；`sources[].url` 用 `z.url()` 校验。
2. **详情页**：`public` 时 eyebrow 改为「公开案例拆解」、标题下出声明块（`data-case-origin="public"`）、脱敏块标题改为「来源与说明」并渲染资料来源列表（`data-case-sources`）。
3. **卡片 / 列表 / 首页**：卡片加「公开拆解」chip；案例列表页与首页「精选案例」下各一句说明——不是我们的客户项目，首批客户案例脱敏确认后替换。
4. **verify 增加一条**：带 `data-case-origin="public"` 的页面必须同时有 `data-case-sources`，否则判「SOP-03 不合格」。

**写法约定**：公开拆解里凡属推断的条目，一律以「拆解判断：」开头；`redactionNote` 写明来源、非本方项目、是否为厂商口径。客户自己的案例 `origin` 留默认 `client`、`sources` 留空，页面不会出现任何声明块。

**模板迁移**：`src/content/cases/sample-draft.md` 已移出内容目录，改写为 `docs/templates/case.md`（补了 `origin` / `sources` 用法与两条硬规则）；钩子草稿 `src/content/notes/sample-draft.md` 仍以 `draft: true` 留在 content，让 `verify` 继续校验钩子模板。

**替换节奏建议**：第 1 个客户案例确认脱敏后，替换同分类的那篇「公开拆解」，而不是直接删除——保留公开拆解作为对照，读者能看到你自己项目的数字长什么样。


---

## 附录三：模板化收尾（2026-12-28）

自有站上线后，为「下一个客户能一条命令起站」做了最后一轮去品牌化与模板化，以下是相对前文的变更（前文保留作历史记录）：

- **robots** 由静态 `public/robots.txt` 改为 `src/pages/robots.txt.ts`，从 `site.config` 生成；换域名不再需要改文件。
- **OG 图** 由静态 `scripts/og.html` 改为 `scripts/og.mjs`：读取 `site.config` 的品牌名 / 副标 / 解释句 / 域名后调无头 Chrome 输出 `public/og/default.png`（`npm run og`）。
- **`src/pages/contact.astro`** 的 h1 改为 `联系${site.brand.name}`；`verify` 的品牌字面量扫描从 components / layouts / styles 扩到 **pages / lib**（`src/content/**` 与 `site.config.ts` 除外）。
- **`scripts/tally-provision.mjs`** 不再写死品牌、域名、栏目名与感谢路径，全部读 `site.config.ts`，换客户站可直接复用。
- **新增 `scripts/new-client.mjs`**：`node scripts/new-client.mjs --profile client.json --out ../slug [--install] [--git]` 生成新客户站（框架 + 文档 + 配置 + starter 内容 + OG + 包名 / wrangler 名）；starter 在 `docs/templates/starter/`，profile 示例在 `docs/templates/client-profile.example.json`。已用演示 profile 在临时目录实测：`npm install` → `npm run verify` 全绿（12 页，含 2 页草稿预览），robots / sitemap / canonical 均为新域名，OG 图为新品牌，且无旧品牌残留。
- **新增文档**：`docs/SOP-REVIEW.md`（SOP 对照复盘 + 推广跟进待办）、`docs/CLIENT-DELIVERY.md`（客户站交付手册：资料清单 → 起站 → 改写清单 → 表单邮箱 → 部署 → 验收 → 交接 → 母版同步）。
- 说明：目录树中早期列出的 `docs/TEMPLATE.md` / `docs/CONTENT-GUIDE.md` 实际未单独成文，内容并入 `README.md`、`docs/FORMS-EMAIL.md` 与本次两份新文档。


---

## 附录三：模板化收尾（2026-12-28）

自有站上线后，为「下一个客户能一条命令起站」做了最后一轮去品牌化与模板化，以下是相对前文的变更（前文保留作历史记录）：

- **robots** 由静态 `public/robots.txt` 改为 `src/pages/robots.txt.ts`，从 `site.config` 生成；换域名不再需要改文件。
- **OG 图** 由静态 `scripts/og.html` 改为 `scripts/og.mjs`：读取 `site.config` 的品牌名 / 副标 / 解释句 / 域名后调无头 Chrome 输出 `public/og/default.png`（`npm run og`）。
- **`src/pages/contact.astro`** 的 h1 改为 `联系${site.brand.name}`；`verify` 的品牌字面量扫描从 components / layouts / styles 扩到 **pages / lib**（`src/content/**` 与 `site.config.ts` 除外）。
- **`scripts/tally-provision.mjs`** 不再写死品牌、域名、栏目名与感谢路径，全部读 `site.config.ts`，换客户站可直接复用。
- **新增 `scripts/new-client.mjs`**：`node scripts/new-client.mjs --profile client.json --out ../slug [--install] [--git]` 生成新客户站（框架 + 文档 + 配置 + starter 内容 + OG + 包名 / wrangler 名）；starter 在 `docs/templates/starter/`，profile 示例在 `docs/templates/client-profile.example.json`。已用演示 profile 在临时目录实测：`npm install` → `npm run verify` 全绿（12 页，含 2 页草稿预览），robots / sitemap / canonical 均为新域名，OG 图为新品牌，且无旧品牌残留。
- **新增文档**：`docs/SOP-REVIEW.md`（SOP 对照复盘 + 推广跟进待办）、`docs/CLIENT-DELIVERY.md`（客户站交付手册：资料清单 → 起站 → 改写清单 → 表单邮箱 → 部署 → 验收 → 交接 → 母版同步）。
- 说明：目录树中早期列出的 `docs/TEMPLATE.md` / `docs/CONTENT-GUIDE.md` 实际未单独成文，内容并入 `README.md`、`docs/FORMS-EMAIL.md` 与本次两份新文档。
