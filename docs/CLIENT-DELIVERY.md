# 客户站交付手册（可复用模板）

> 适用：给下一个客户搭同构「证据型独立站」。
> 母版：`CoderJimt/jinzhaowuliang`（由品牌方自有站抽取的模板仓库）。
> 核心原则（SOP-08）：客户站用客户品牌词，不套「今朝无量」；框架、质量门、文档直接复用，内容与事实由客户提供。

---

## 1. 一页流程

```
客户资料清单 → client.json → node scripts/new-client.mjs → 改文案与内容 → npm run verify
→ Cloudflare 部署 + 域名 → Tally 两个表单 → 邮箱转发 → (可选 Resend) → 上线自检 → 培训交接
```

- **框架不用重新写**：`src/components`、`src/layouts`、`src/lib`、`src/pages`（模板）、`src/styles`、`scripts/verify.mjs`、`src/pages/sitemap.xml.ts`、`src/pages/robots.txt.ts` 都是品牌无关的。
- **只改两类东西**：`src/site.config.ts`（品牌/域名/表单/邮箱）和 `src/content/`（案例/文章/服务）+ 4 个页面文案（见 §5）。
- **先拿事实再开工**：客户不给事实的字段留空，不编；审批慢就设截止日，范围变更走变更单。

---

## 2. 客户资料清单（启动会一次拿齐）

复制下面清单发给客户；没有的写「待定」，并约定补齐日期。

| # | 资料 | 用在哪 | 必填 |
|---|---|---|---|
| 1 | 品牌名（全站统一写法） | `brand.name` | 是 |
| 2 | 英文 / 拼音标识 2 个（如 `Youpin`、`YOUPIN`） | `brand.altName`（verify 要求 ≥2） | 是 |
| 3 | 一句话副标（两段式） | `brand.tagline`、首页大标题 | 是 |
| 4 | 一句话解释（你是谁、为谁、凭什么） | `brand.description`、meta、Person schema | 是 |
| 5 | 域名（`https://...`） | `brand.url`、canonical、sitemap、robots | 是 |
| 6 | 英文 slug（小写字母数字连字符） | 目录名、package 名、wrangler/Worker 名 | 是 |
| 7 | 客户确认的对外邮箱 | `contact.email`、页脚、联系页 | 是 |
| 8 | 栏目名（文章栏目叫法） | `brand.columns.notes`、CTA、订阅表单名 | 否（默认「笔记」） |
| 9 | 回复时效承诺 | `contact.responseTime`、感谢页 | 否（默认 1–2 个工作日） |
| 10 | 3 个真实案例（约束/做法/1 个数字/1 个失败点） | `src/content/cases/` | 是（可后补，先写公开拆解） |
| 11 | 三层服务与边界（适合谁 / 不适合谁 / 交付物 / 不承诺） | `src/content/services/` | 是 |
| 12 | 平台账号链接（有几个给几个） | `brand.sameAs` | 否 |
| 13 | 客户账号归属：域名 / Cloudflare / Tally 在谁名下 | 上线与交接 | 是（建议全部客户名下） |

把 1–9 写进 `client.json`（示例见 `docs/templates/client-profile.example.json`）：

```json
{
  "name": "优品出海",
  "slug": "youpin",
  "altName": ["Youpin Chuhai", "YOUPIN"],
  "url": "https://youpin.example.com",
  "tagline": "家居品类出海 · 独立站获客",
  "description": "用真实订单和失败复盘，帮家居工厂把代工能力写成海外买家看得懂的独立站。",
  "notesColumn": "优品笔记",
  "email": "hello@youpin.example.com"
}
```

可选字段：`footerLine`（默认 `品牌名｜副标`）、`responseTime`、`locale`（默认 `zh-CN`）。未填的 `tagline` / `description` 会写入「待填：…」，`verify` 会提醒。

---

## 3. 一条命令起站

在母版仓库目录下执行：

```bash
# 建议放在母版同级目录，默认输出到 ../<slug>
node scripts/new-client.mjs --profile ../youpin.json --out ../youpin --install --git
```

等价于 `npm run new:client -- --profile ...`。也可以不写 JSON，直接传参数：

```bash
node scripts/new-client.mjs \
  --name "优品出海" --slug youpin --url https://youpin.example.com \
  --tagline "家居品类出海 · 独立站获客" \
  --description "用真实订单和失败复盘，帮家居工厂把代工能力写成海外买家看得懂的独立站。" \
  --notes 优品笔记 --email hello@youpin.example.com \
  --alt "Youpin Chuhai,YOUPIN" --out ../youpin --install --git
```

脚本做的事：

1. 复制框架、脚本、GitHub Actions、文档（排除 `node_modules`、构建产物、母版内容与母版 `technical-plan.md`、`SOP-REVIEW.md`）。
2. 重写 `src/site.config.ts`（品牌、域名、CTA、空表单、邮箱）、`package.json` 的 `name`、`wrangler.jsonc` 的 `name` 与 `compatibility_date`。
3. 用 `docs/templates/starter/` 重置 `src/content/{cases,notes,services}`：三份服务包占位、案例草稿 1 篇、文章草稿 1 篇（`draft: true`，`verify` 能直接过，生产不输出）。
4. 把复制过来的文档里出现的旧品牌名 / 旧域名 / 旧邮箱 / 旧栏目名统一替换成新客户信息。
5. 重出 `public/og/default.png`（需要本机 Chrome，脚本读取新站 `site.config`）。
6. `--git` 初始化 `main` 分支；`--install` 安装依赖。

脚本不会覆盖已存在的非空目录；不会修改母版仓库。生成后：

```bash
cd ../youpin
npm run verify     # 应全绿，只剩 sameAs / Tally / 邮箱 等提醒
```

---

## 4. 上线前要替换 / 确认的文件

脚本已处理品牌与域名；下面这些是「母版文案」，必须按客户业务改写：

| 文件 | 改什么 | 是否必须 |
|---|---|---|
| `src/site.config.ts` | 副标、解释句、栏目名、邮箱、sameAs；Tally 地址（§6） | 必须 |
| `src/content/services/{diagnosis,build,coaching}.md` | 三层服务包全部内容：起价 `priceFrom` / 单位 `priceUnit` / 区间 `priceRange` / 包含不包含 / 交付物 / FAQ（当前是占位示例） | 必须 |
| `src/lib/pricing.ts` | 诊断费抵扣、变更单、付款与退出规则（当前是母版示例，按客户实际报价改写） | 必须 |
| `src/content/cases/*.md` | 删掉 `sample-draft.md`（或保留作模板，别发布），按 `docs/templates/case.md` 写 ≥3 篇 | 必须 |
| `src/content/notes/*.md` | 按 `docs/templates/note.md` 写文章；主题按客户行业定 | 必须 |
| `src/pages/about.astro` | 「在做的事」段（现文案是 AI 带货短视频口径）；「怎么判断案例可信」「案例从哪里来」「不承诺什么」是通用方法，可保留微调 | 必须 |
| `src/pages/resources.astro` | 订阅后四封信的内容与节奏（现为通用四封，按客户订阅序列改） | 建议 |
| `src/pages/index.astro` | 首页「这里只有三类内容」「口径」通用；如需改口径措辞在这里 | 可选 |
| `public/favicon.svg` | 换客户标识；当前为母版配色方块 | 建议 |
| `brand.sameAs` | 平台账号建好后填入 | 上线后 |

不用改：`src/pages/contact.astro`、`thanks-*.astro`、`404.astro`、`cases/[slug].astro`、`notes/[slug].astro`、`services/index.astro`、`cases/index.astro`、`notes/index.astro` —— 品牌名、域名、栏目名都读配置，文案通用。

---

## 5. 表单与邮箱（按客户站走一遍）

1. **Tally 两个表单**（客户自己的 Tally 账号，API key 在 Settings → API keys）：
   ```bash
   TALLY_API_KEY=tly-xxx NOTIFY_EMAIL=hello@youpin.example.com \
     node scripts/tally-provision.mjs
   ```
   脚本从本仓库 `site.config.ts` 读品牌名、域名、栏目名、感谢页路径，建「诊断问卷」与「订阅<栏目名>」，开启提交后跳转与自通知。为空的表单会跳过同名已存在的。
   - 回读确认后，把两个 embed 地址（`https://tally.so/embed/xxxx?alignLeft=1&hideTitle=1&transparentBackground=1`）填进 `site.config.ts` 的 `forms.tallyDiagnosisUrl` / `tallySubscribeUrl`。
   - **不要勾 `dynamicHeight`**（裸 iframe 不加载 Tally 脚本）。表单太长时改 `contact.astro`（当前 1240）/ `resources.astro`（当前 520）的 `height`。
   - API key 不写进任何文件；建完让客户删除或轮换。
2. **邮箱**：在客户 Cloudflare 开 Email Routing，把 `hello@<域名>` 转发到客户真实邮箱（免费）。`site.config.ts` 的 `contact.email` 写这个对外地址。
3. **Resend（可选）**：只有要做自动回信 / 序列时才接；Tally 给提交者自动回信是 Pro，静态站自动发信需 Webhook → Cloudflare Function → Resend。步骤见 `docs/FORMS-EMAIL.md` §7（当前默认「手动回信」）。
4. 细节与故障排查全部在 `docs/FORMS-EMAIL.md`。

---

## 6. 部署与域名

两条路都行，按客户账号现状选：

**A. Cloudflare Workers Builds（连接 Git 时默认建成的类型）**
- 仓库里已有 `wrangler.jsonc`（`assets.directory: ./dist`、`not_found_handling: 404-page`），Worker 名已改成客户 slug。
- 构建命令 `npm run build`，输出 `dist`；部署命令 `npx wrangler deploy`。
- 域名：Worker → Settings → Domains & Routes → Add → Custom Domain。

**B. Cloudflare Pages**
- Create → Pages → Connect to Git；Framework `Astro`，Build command `npm run build`，Output directory `dist`，环境变量 `NODE_VERSION=22`。
- `wrangler.jsonc` 对 Pages 不生效，保留无妨。

域名接入：Nameserver 指到 Cloudflare → 绑定 `example.com`（需要的话 `www` 301 到裸域）。证书自动签发。

> 常见坑：连接 Git 时建成了 Worker 而不是 Pages，构建末尾报 `Missing entry-point to Worker script or to assets directory` —— 本仓库带 `wrangler.jsonc`，已可正常部署；详见 `docs/DEPLOY.md` §1.1。

---

## 7. 上线自检（SOP-08 验收表）

本地先 `npm run build && npm run verify` 全绿，然后对生产域名跑：

```bash
BASE=https://youpin.example.com
curl -s -o /dev/null -w "%{http_code}\n" $BASE/
curl -s $BASE/robots.txt | grep -E "User-agent|Sitemap"
curl -s $BASE/sitemap.xml | grep -c "<loc>"        # = 已索引页数
curl -s $BASE/ | grep -o '<link rel="canonical"[^>]*>'
curl -sI $BASE/about | head -2                     # 期望 301 → /about/
curl -s -o /dev/null -w "%{http_code}\n" $BASE/no-such-page/   # 期望 404
```

| SOP-08 验收项 | 怎么验 |
|---|---|
| AI 爬虫返回 200 | `curl -A GPTBot -s -o /dev/null -w "%{http_code}" $BASE/`；robots 含四个 UA 的 `Allow: /` |
| 正文直出 | `curl -s $BASE/ | grep -o "<h1>[^<]*"` 有内容；`npm run verify` R1 |
| Person / Service / Article schema | `npm run verify` R3（含 Person.alternateName ≥2、Service 3 个 Offer、FAQ ≥3） |
| sitemap 可访问 | `curl -s $BASE/sitemap.xml`，条目 = 非草稿非 noindex 页面 |
| 表单测试通过 | 线上真实提交诊断问卷与订阅：跳感谢页 + 客户邮箱收到通知 |
| 移动端可用 | 390px 宽截图或真机打开首页 / 案例详情 / 联系页，无横向滚动 |
| 品牌词搜索第一页有客户站与平台账号 | 上线 1–2 周后在 Google / 百度 / Perplexity / ChatGPT 搜「客户品牌名」并记录（`docs/SOP-REVIEW.md` 的监测表） |
| 客户能自己发一页 | 录屏演示：复制模板 → 改 frontmatter → 删 `draft: true` → `npm run verify` → push |
| 交接文档与录屏交付 | 仓库权限 + 本文档 + 录屏链接，逐项打勾 |
| 托管 / 邮件 / 表单免费栈或客户指定栈已交接 | 域名、Cloudflare、Tally、邮箱转发全部在客户名下或已转移；列出登录入口 |

---

## 8. 交接清单

- [ ] 仓库转到客户组织 / 或给客户 admin 权限；`main` 分支保护 + CI 绿
- [ ] 域名注册商、Cloudflare、Tally、Email Routing 账号归属客户（或书面交付凭据）
- [ ] `docs/DEPLOY.md` + `docs/FORMS-EMAIL.md` + 本文档 + `README.md` 在仓库里
- [ ] 一次 30 分钟培训录屏：`npm run dev` → 改 md → `verify` → push 上线；改 `site.config.ts`；看 CF WA
- [ ] 客户内容负责人知道：案例页要有数字与失败点，否则构建失败
- [ ] 脱敏同意流程说明（`docs/templates/redaction-confirmation.md`）
- [ ] 遗留项清单与截止日期

---

## 9. 母版升级如何同步到客户站

客户站内容独立，但框架改进可以挑着同步：

```bash
# 在客户站仓库
git remote add template git@github.com:CoderJimt/jinzhaowuliang.git
git fetch template
git checkout template/main -- \
  src/components src/layouts src/lib src/styles \
  src/pages/sitemap.xml.ts src/pages/robots.txt.ts \
  scripts/verify.mjs scripts/og.mjs scripts/tally-provision.mjs \
  .github/workflows/ci.yml
npm run verify
```

**不要**覆盖同步：`src/site.config.ts`、`src/content/**`、`src/pages/about.astro`、`src/pages/resources.astro`、`src/pages/index.astro`（客户文案）、`public/og/default.png`、`wrangler.jsonc`、`package.json`。合并后跑 `npm run verify`，冲突按 `verify` 报错逐项修。

---

## 10. 常见问题

| 现象 | 处理 |
|---|---|
| 生成目录时提示已存在 | 换 `--out`，或确认目录为空；脚本不会覆盖 |
| 建站后 `verify` 失败在 `Person.alternateName` | profile 的 `altName` 少于 2 个；补英文 / 拼音 / 大写变体 |
| OG 图没生成 | 本机未找到 Chrome；设 `CHROME_BIN` 或手动在浏览器按 1200×630 截图到 `public/og/default.png` |
| 换品牌后 `verify` 报 R10 | 组件 / 页面 / 逻辑里写死了品牌名或域名；只放在 `site.config.ts` |
| 表单不渲染 | embed 地址为空或末尾参数不对；`site.config.ts` 要填 `https://tally.so/embed/xxxx?alignLeft=1&hideTitle=1&transparentBackground=1` |
| 客户站想先有几篇案例但还没真实案例 | 用公开案例拆解（`origin: public` + `sources`），页面会自作声明，不冒充客户项目 |
| Cloudflare 部署报 Worker 入口缺失 | 确认 `wrangler.jsonc` 存在且 `assets.directory` 为 `./dist`；或改用 Pages |
