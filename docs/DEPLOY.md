# 部署与接入（Cloudflare Pages / Workers + Tally + Resend）

照着做一遍，全程 0 元。前置：仓库已推到 GitHub（`main` 分支）。

---

## 1. Cloudflare Pages 接入

1. 登录 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
2. 选仓库 `CoderJimt/jinzhaowuliang`。
3. 构建配置：
   - Framework preset：`Astro`
   - Build command：`npm run build`
   - Build output directory：`dist`
4. 环境变量（**必须加**）：
   - `NODE_VERSION` = `22`
5. 保存并部署。首次构建约 1 分钟，成功后得到 `https://jinzhaowuliang.pages.dev`。
6. PR 会自动得到预览地址；`main` 的每次合并自动上线生产。

> 构建次数：每次 push 1 次构建，每周发 1–3 页远低于 Pages Free 的 500 次/月。

### 1.1 如果连接 Git 时建成了 Worker（Workers Builds）

在 Workers & Pages 里直接「Connect to Git」会建成 **Worker** 项目，构建日志末尾执行的是 `npx wrangler deploy`，而仓库里没有 Worker 入口就会报：

```
✘ [ERROR] Missing entry-point to Worker script or to assets directory
```

不需要删项目重建，仓库根目录的 `wrangler.jsonc` 已声明为「仅静态资源」Worker：

```jsonc
{
  "name": "jinzhaowuliang",
  "compatibility_date": "2026-12-24",
  "assets": {
    "directory": "./dist",
    "html_handling": "auto-trailing-slash",
    "not_found_handling": "404-page"
  }
}
```

项目设置保持：Build command = `npm run build`、Output directory = `dist`，重新部署即可。`not_found_handling: "404-page"` 让不存在的路径返回 `dist/404.html`；`html_handling: "auto-trailing-slash"` 让 `/about` 自动 301 到 `/about/`，与 canonical 一致。

有了 `wrangler.jsonc` 后，`wrangler deploy` 不会再自动跑 `astro add cloudflare`（日志里那几行 `Enabling image processing / sessions` 会消失），构建仍保持纯静态 `dist`。

## 2. 绑定域名

1. 把 `jinzhaowuliang.com` 接入 Cloudflare（Nameserver 改为 Cloudflare 提供的两条）。
2. 绑定自定义域：Pages 项目 → **Custom domains**；Worker 项目 → **Settings → Domains & Routes → Add → Custom Domain**。加 `jinzhaowuliang.com`（需要的话再加 `www`，并在 Redirect Rules 里把 `www` 301 到裸域）。
3. 证书自动签发；DNS 记录由 Cloudflare 自动写入（橙色云朵即为代理状态，后面 Web Analytics 依赖它）。

## 3. 开启 Cloudflare Web Analytics（访问统计）

Pages 项目 → **Metrics** → 开启 **Web Analytics**（免费）。

开启后需要**重新部署一次**才会注入 beacon。验证：浏览器打开站点 → 查看源码搜索 `cloudflareinsights`。

> 注意：CF Web Analytics **不支持自定义事件**，所以转化不靠埋点，而是靠「感谢页浏览」——见下一节。

## 4. Tally 表单（诊断问卷 + 订阅）

> 逐步操作、字段表、验证方法与故障排查见 **[`FORMS-EMAIL.md`](./FORMS-EMAIL.md)**。下面只留最小要点。

在 <https://tally.so> 建两个表单：**诊断问卷**（字段表见 `FORMS-EMAIL.md` §4.1；**不强制填真实姓名**，称呼选填）与**订阅表单**（邮箱 + 称呼，称呼选填）。

1. **Settings → Redirect on completion** 打开，填绝对 URL：
   - 诊断问卷 → `https://jinzhaowuliang.com/thanks-diagnosis/`
   - 订阅表单 → `https://jinzhaowuliang.com/thanks-subscribe/`
2. **Share → Embed → Standard**：勾 `Hide form title` / `Transparent background` / `Align content to the left`，**不要勾 `Dynamic height`**（我们的 `TallyEmbed` 是裸 iframe，没加载 `tally.so/widgets/embed.js`，dynamicHeight 不生效）→ Copy embed link，形如 `https://tally.so/embed/xxxx?alignLeft=1&hideTitle=1&transparentBackground=1`。

把两个 embed URL 填进 `src/site.config.ts`：

```ts
forms: {
  tallyDiagnosisUrl: 'https://tally.so/embed/xxx...',
  tallySubscribeUrl: 'https://tally.so/embed/yyy...',
  ...
}
```

提交、推送，等 Pages 部署完，`npm run verify` 的两条 Tally 提醒会消失。

## 5. Resend（邮件序列）

逐步操作（域名验证、Cloudflare DNS、DMARC、API Key、webhook 桥、序列内容、套餐边界）见 **[`FORMS-EMAIL.md`](./FORMS-EMAIL.md) 第 3、7 节**。要点：

现状要说清楚：**纯静态站没有后端，Tally 的提交不会自动进 Resend**。Resend 负责「发」，但「谁触发发」需要一个桥。三条路，按顺序选：

| 方案 | 做法 | 成本 | 何时用 |
|---|---|---|---|
| A. 先手动（首月够用） | Tally 开启提交邮件通知 → 你在 Resend 里给新订阅者发第 1 封，后续 4 封手动排 | 0，零代码 | 订阅量 < 20/月，先把内容跑通 |
| B. Pages Function 桥（推荐自动化） | 在 `functions/api/subscribe.ts` 加一个 ~30 行的 Pages Function：接收 Tally webhook → 调 Resend API 发第 1 封（检查表）+ 写入 Resend Contacts；后续 4 封用 Resend Broadcasts / Automations 排期。API Key 放 Cloudflare 环境变量 | 0（Pages Functions 免费额度 10 万次/天） | 订阅稳定后（M3 实施） |
| C. Zapier / Make 免费桥 | Tally → Zapier/Make → Resend，零代码但受免费任务数限制 | 0（限量） | 不想碰代码时 |

Resend 侧要做的（三选一都要做）：
1. 注册 Resend → **Domains** → 添加 `jinzhaowuliang.com` → 按提示加 DNS 记录（SPF / DKIM / DMARC）→ 验证通过。
2. 邮件签名统一：`今朝无量｜AI带货短视频·独立站获客`。
3. 序列内容按 SOP-06：当天检查表 → 第 2 天一个案例页 → 第 5 天服务边界说明 → 第 7 天邀请诊断（CTA：回复「诊断」）。

## 6. 上线前检查清单

本地：

```bash
npm run build        # 0 error，应为 15 页（不含草稿）
npm run verify       # 全部通过，且「提醒」全部消失
```

部署后（把 `https://jinzhaowuliang.com` 换成实际地址）：

```bash
# 1) 正文直出：不执行 JS 也能看到正文
curl -s https://jinzhaowuliang.com/ | grep -o '<h1>[^<]*</h1>'
curl -s https://jinzhaowuliang.com/services/ | grep -c '适合谁'

# 2) AI 爬虫视角：返回 200
for ua in GPTBot ClaudeBot PerplexityBot Googlebot; do
  curl -s -o /dev/null -w "$ua %{http_code}\n" -A "$ua" https://jinzhaowuliang.com/
done

# 3) robots / sitemap
curl -s https://jinzhaowuliang.com/robots.txt
curl -s https://jinzhaowuliang.com/sitemap.xml | head -20
```

浏览器 / 外部工具：

- [ ] Rich Results Test：<https://search.google.com/test/rich-results> 测 `/`、`/about/`、`/services/`
- [ ] 提交 sitemap：Google Search Console、百度搜索资源平台（各提交一次 `sitemap.xml`）
- [ ] 移动端真机打开：导航换行、卡片单列、无横向滚动
- [ ] Tally 表单实际提交一次：确认收到邮件，并被带到感谢页
- [ ] CF Web Analytics 里能看到 `/thanks-diagnosis/` 的访问（= 一次 `form_submit`）
- [ ] 更新 `brand.sameAs`（平台账号链接），`Person` schema 输出 `sameAs`

## 7. 日常发布流程

```bash
git checkout -b content/my-new-case
# 新建 src/content/cases/my-new-case.md，按 docs/templates/case.md 的结构填；写完先保留 draft: true 自检
npm run build && npm run verify
git add -A && git commit -m "content: 新增案例 xxx"
git push -u origin content/my-new-case
# 在 GitHub 看 PR 的预览地址 → 确认后合并 main → Cloudflare Pages 自动上线
```

回滚：Cloudflare Pages → Deployments → 选上一个成功的部署 → **Rollback**。
