# 今朝无量｜AI带货短视频·独立站获客

个人品牌独立站：用 AI 带货短视频沉淀真实经验，用独立站把经验变成可被搜索和引用的获客资产。

- 生产地址：<https://jinzhaowuliang.com>
- 技术方案（冻结版）：[`docs/technical-plan.md`](docs/technical-plan.md)
- SOP 复盘（进度、偏差修正、推广与跟进）：[`docs/SOP-REVIEW.md`](docs/SOP-REVIEW.md)
- 客户站交付手册（可复用模板）：[`docs/CLIENT-DELIVERY.md`](docs/CLIENT-DELIVERY.md)
- 部署手册：[`docs/DEPLOY.md`](docs/DEPLOY.md)
- 表单与邮箱接入（Tally + Resend 操作手册）：[`docs/FORMS-EMAIL.md`](docs/FORMS-EMAIL.md)
- 报价与边界清单（合同附件）：[`docs/PRICING-BOUNDARY.md`](docs/PRICING-BOUNDARY.md)
- 内容模板：[`docs/templates/`](docs/templates/)（案例 / 钩子文章 / 脱敏确认 / starter / client-profile 示例）

## 技术栈（刻意保持最小）

| 层 | 选择 | 说明 |
|---|---|---|
| 框架 | Astro 7（`output: 'static'`） | 纯静态 HTML，默认 0 JS；`curl` 任意页可见正文 |
| 语言 | TypeScript 6（strict） | `@astrojs/check` 的 peer 不支持 TS 7，锁 `^6` |
| 样式 | 原生 CSS + tokens | `src/styles/global.css`，不引 Tailwind / 字体 CDN / 图标库 |
| 内容 | Markdown + Content Collections（zod） | SOP-03/04/05 的固定结构变成构建期校验，缺字段直接构建失败 |
| 托管 | Cloudflare Pages（Free） | `main` 自动构建、PR 预览、免费 SSL/DNS |
| 表单 | Tally（iframe） | 提交后跳转站内感谢页，转化 = 感谢页浏览 |
| 邮件 | Resend（后台配置） | 桥接方案见 `docs/FORMS-EMAIL.md` §7 |
| 分析 | Cloudflare Web Analytics | 页面浏览 + 感谢页计数；不支持自定义事件 |

依赖只有 3 个：`astro`、`@astrojs/check`、`typescript`。不要随意新增。

## 快速开始

```bash
nvm use            # Node 22
npm install
npm run dev        # 本地开发，http://localhost:4321
npm run build      # 类型检查 + 生产构建（不含草稿）→ dist/
npm run verify     # 质量门：用 dist-verify 构建（含草稿预览）并跑 12 类检查
npm run preview    # 预览 dist/
```

## 目录结构

```
src/
  site.config.ts        品牌唯一源：名称 / 副标 / 解释句 / 域名 / sameAs / 导航 / CTA / 表单 / 联系方式
  content.config.ts     三集合 zod 契约（cases / notes / services）
  content/
    cases/              案例页（SOP-03 固定结构）
    notes/              钩子文章 / 今朝有数（SOP-04 固定模板）
    services/           服务三层包（SOP-05）
  layouts/BaseLayout.astro
  components/           Seo / JsonLd / Header / Footer / BrandMark / CtaBlock / TallyEmbed / CaseCard / NoteCard
  lib/                  schema（JSON-LD 生成器）/ seo / dates / content（草稿过滤）/ pricing（报价与抵扣规则）
  pages/                路由，见 docs/technical-plan.md §3
  styles/global.css     设计令牌与全站样式
public/                 favicon.svg / og/default.png / IndexNow key 文件（robots.txt 与 sitemap.xml 由端点按配置生成）
scripts/
  verify.mjs            质量门（SOP 验收自动化）
  og.mjs                按 site.config 重出 OG 图（npm run og）
  indexnow.mjs          把 sitemap 里的 URL 推给 Bing 等（npm run indexnow，无需登录站长平台）
  baidu-push.mjs        百度普通收录 API 提交（BAIDU_TOKEN=… npm run baidu）
  new-client.mjs        一条命令生成新客户站（下方「给客户起一个新站」）
  tally-provision.mjs   用 Tally API 建诊断问卷 + 订阅表单（读 site.config）
docs/                   技术方案 / SOP 复盘 / 客户交付手册 / 部署 / 表单邮箱 / templates
```

## 怎么写内容

**通用规则**

- 内容只写在 `src/content/` 下；改品牌只改 `src/site.config.ts`。
- 草稿加 `draft: true`：生产构建不输出、不进 sitemap；`npm run verify` 会用预览构建检查草稿页模板。
- 每个文件顶部 frontmatter 是结构化字段，正文是 Markdown；校验不通过时构建会报错，报错信息里字段名与 SOP 一一对应。
- 常见字段：`title`、`description`（≤160 字）、`publishedAt`、`updatedAt`（不能早于发布日）、`ogImage`。

**新案例**：复制 `docs/templates/case.md` 到 `src/content/cases/` → 改名（文件名即 URL slug，用英文小写连字符）→ 填 `category`（短视频 / 需求实现 / 独立站）、`constraints`（≥1）、`inputs`、`options`、`metrics`（≥1 条量化）、`failures`（≥1）、`boundaries`、`redactionNote`、`relatedService`（diagnosis / build / coaching）→ 删掉 `draft: true`。
- 自己的客户案例：`origin` 留默认 `client`，`sources` 留空数组。
- 公开报道里的第三方拆解：`origin: public` 且 `sources` 至少 1 条原始链接；页面会自动打「公开案例拆解，不是我们的客户项目」声明与「公开拆解」标记，正文推断一律以「拆解判断：」开头。

**新钩子文章**：复制 `docs/templates/note.md` 到 `src/content/notes/`（`sample-draft.md` 是留给 `verify` 校验模板用的草稿，别删）→ 文件名即 URL `/notes/<slug>/` → `conclusion` 必须正好 3 条；`checklist` 必须 5–8 条；`data` / `failures` / `boundaries` / `changelog` 各至少 1 条 → 删掉 `draft: true`。
- `data` 的 `note` 列写清口径：自有实测写「本方实测，样本 N」；引用公开报道写来源 + 日期，正文另加一段口径说明。
- 判断是推断时，正文以「拆解判断：」开头，别写成结论。

**改服务包**：直接编辑 `src/content/services/{diagnosis,build,coaching}.md`。除原有字段外，必须填 `priceFrom`（人民币整数起价）、`priceUnit`（次 / 起 / 月）、`priceRange`（档位或区间说明）、`priceIncludes` 与 `priceExcludes`（报价包含 / 不包含）；服务页会展示起价，并把 `Offer.priceSpecification` 写进 JSON-LD。抵扣、变更单、付款与退出规则统一在 `src/lib/pricing.ts`，合同边界清单在 `docs/PRICING-BOUNDARY.md`；改数字时三处同步，再跑 `npm run verify`。每个包至少 3 条 FAQ（同时喂给 `FAQPage`）。

**公开层红线**（SOP-04）：不写完整脚本库、参数模板、投放组合、交付流程、客户敏感数据；客户名、账号名、金额一律脱敏，并在案例页的「脱敏说明」里写清脱敏方式。

**写客户案例之前先拿同意**：`docs/templates/redaction-confirmation.md` 是内部用的脱敏确认模板（三选一：匿名脱敏 / 实名 / 只做背景 + 可删改项 + 回执话术）。它是给客户签的文件，`docs/` 不参与构建、不上站；同意记录存本地，只在 `redactionNote` 里写「已获同意 + 日期」。

## 质量门

`npm run verify` 检查：正文直出（200 + 可见正文长度 + 唯一 h1）、title/description/canonical/og:image、JSON-LD 可解析且类型与路由匹配（含三个服务 Offer 的人民币起价）、每页唯一主 CTA、案例七块结构与指标/失败点、钩子结论 3 条与自查 5–8 项、服务页 3 个起价与报价规则区、robots 四个 AI 爬虫、sitemap 与页面集合一致、站内无死链、组件/布局/样式不出现品牌字面量、外部脚本白名单。CI（`.github/workflows/ci.yml`）在 PR 与 `main` 上强制跑。

## 给客户起一个新站（模板化）

```bash
# profile 示例见 docs/templates/client-profile.example.json
node scripts/new-client.mjs --profile ../client.json --out ../youpin --install --git
```

脚本会复制框架与文档、重写 `src/site.config.ts` 与包名/Wrangler 名、把 `docs/templates/starter/` 写进 `src/content/`（占位的三层服务 + 案例/文章草稿）、重出 OG 图、替换掉文档里的旧品牌。生成后 `npm run verify` 即可通过，再按 `docs/CLIENT-DELIVERY.md` 改客户文案、接 Tally 与邮箱、部署上线。完整步骤、必须替换的文件清单与验收表都在 [`docs/CLIENT-DELIVERY.md`](docs/CLIENT-DELIVERY.md)。

> 手动方式也保留了：GitHub 上把本仓库设为 Template repository，新建仓库后按旧流程改 `src/site.config.ts`、清空 `src/content/`、重出 OG。但推荐用脚本，能避免漏改 `robots` / `wrangler` / 包名 / OG 图。
