# SOP 复盘：自有站已完成，接下来是推广与第一单

> 日期：2026-12-28
> 范围：对照《今朝无量｜AI带货短视频·独立站获客》SOP-00 ~ SOP-10 的落地情况，记录与 SOP 不一致、已修正或需要写回 SOP 的地方，以及「推广 + 真实客户跟进」阶段的执行顺序。
> 配套：可复用交付手册见 [`CLIENT-DELIVERY.md`](CLIENT-DELIVERY.md)，脚手架 `scripts/new-client.mjs`。

---

## 1. 当前进度对照

| SOP | 名称 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|---|
| SOP-00 | 品牌、预算、合规准备 | 大部完成 | 品牌唯一源 `src/site.config.ts`；域名 `jinzhaowuliang.com` + Email Routing；仓库 `CoderJimt/jinzhaowuliang`；免费栈 Cloudflare + Tally；脱敏确认模板 | 品牌词查重 / 同名平台检查；全平台账号占位与 `sameAs`；商标（可选） |
| SOP-01 | 站点技术基线 | 完成 | Astro 静态站；正文直出；robots / 单文件 sitemap / JSON-LD；`npm run verify` 12 类检查 + CI | 上线后例行跑 `verify`；可选 `llms.txt` |
| SOP-02 | 信息架构 | 完成 | 首页 / 案例 / 钩子 / 服务 / 关于 / 联系 / 资源 + 感谢页 + 404；每页唯一主 CTA（verify 强制） | — |
| SOP-03 | 案例页 | 结构完成，真实案例 0 | 3 篇「公开案例拆解」（`origin: public` + `sources`，页面明确标注非本方项目）覆盖三个分类 | 拿到客户脱敏确认后写真实案例（`origin: client`），逐步替掉公开拆解 |
| SOP-04 | 钩子文章 | 2 篇已发 | `/notes/ai-short-video-three-constraints/`、`/notes/evidence-before-volume/` | 保持每周 1 篇；先写有素材的，不硬凑 |
| SOP-05 | 服务页与报价 | 完成 | 诊断 / 搭建 / 陪跑三层；适合谁 / 不适合谁 / 交付物 / 周期 / 验收 / 不承诺 / FAQ；价格为口径描述、无数字 | 接下第一个诊断后，按真实咨询校准字段 |
| SOP-06 | 分发与邮件 | 站内闭环完成，站外未开始 | Tally 订阅表单 `yXDV9d` 上线、跳感谢页可计数；接入手册 `FORMS-EMAIL.md` | 平台分发（不发链接、写「搜今朝无量」）；Resend 序列（先手动，量起来再做桥接）；开启 CF Web Analytics |
| SOP-07 | 客户诊断 | 表单上线，真实诊断 0 | Tally 诊断问卷 `gb4KMJ` 上线，字段见 `FORMS-EMAIL.md` §4.1；提交后跳到 `/thanks-diagnosis/` | 接第一个诊断：问卷 → 访谈 → 报告 → 明确下一步 |
| SOP-08 | 客户搭建交付 | 模板化完成（本次） | `scripts/new-client.mjs` + `CLIENT-DELIVERY.md` + `docs/templates/starter/`；已在临时目录实测生成并全过 verify | 接到搭建客户时按手册走 |
| SOP-09 | 陪跑与培训 | 未开始 | — | 首个搭建客户上线后开启 |
| SOP-10 | 数据与费用复盘 | 未开始 | — | 开 CF WA；周报只看：询盘数、案例→服务点击、发布数、下周选题 |

---

## 2. 与 SOP 不一致的地方（应写回 SOP 的经验）

这些都是实际撞上后改掉的，下次搭站或带客户时直接按修正版做：

1. **Cloudflare Web Analytics 不支持自定义事件**。SOP-01 原列的 `case_view / service_cta / form_submit / email_subscribe` 事件埋点做不到。改成：表单提交后跳站内感谢页（`/thanks-diagnosis/`、`/thanks-subscribe/`，noindex、不进 sitemap），转化 = 感谢页浏览；其余点击先不埋，避免为假指标加成本。
2. **`@astrojs/sitemap` 不适合**：输出 `sitemap-index.xml` + 分片，且无法按页面 `noindex` 过滤。改为 `src/pages/sitemap.xml.ts` 自产单文件，规则全在仓库里；robots 同理，改为 `src/pages/robots.txt.ts` 从配置生成。
3. **Cloudflare「连接 Git」容易建出 Worker 而不是 Pages**（Workers Builds，部署命令 `npx wrangler deploy`）。仓库加了 `wrangler.jsonc`（`assets.directory: ./dist`）即可部署；要 Pages 项目就另建。两套路径都写进了 `DEPLOY.md`。
4. **Tally 免费版边界**：提交后跳转、自通知、Webhook 免费；**给提交者自动回信是 Pro**；`dynamicHeight` 依赖 `tally.so/widgets/embed.js`，裸 iframe 不要勾。所以静态站 + Tally 不能自动回信，要自动序列需 Tally Webhook → Cloudflare Function → Resend（`FORMS-EMAIL.md` §7，未实施）。
5. **首次接触不强制真实姓名**：SOP-01 的问卷字段里「姓名」改为「称呼选填」，邮箱为唯一身份字段，不收集手机号 / 公司 / 职位；预算保留「还在看」选项，避免逼访客乱填。
6. **Tally 表单可以自动创建**：官方 API 免费、支持 `POST /forms` 带 blocks 与设置，`scripts/tally-provision.mjs` 从 `site.config.ts` 读品牌、域名、栏目名，一条命令建两个表单。
7. **没有客户案例时，用「公开案例拆解」，不要包装**：第三方项目必须 `origin: public` + 至少一条 `sources`，页面标题区打声明、卡片加标记；推断句以「拆解判断：」开头。真实案例到位后按 `origin: client` 写，页面不带标记。
8. **品牌与代码早解耦**：品牌信息全部收进 `src/site.config.ts`；组件、布局、页面、逻辑、样式里出现品牌字面量会被 `verify` 拦下。这是今天能一条命令起新客户站的前提。

---

## 3. 推广与真实客户跟进（SOP-06 → SOP-08）

### 3.1 未来两周先做这四件事

| 顺序 | 动作 | 完成标志 |
|---|---|---|
| 1 | 在 Cloudflare 开启 **Web Analytics**（Worker → Analytics 或站点设置），重新部署后确认页面含 `cloudflareinsights` | 能看访问量、来源、感谢页浏览 |
| 2 | 把「公开案例拆解」和两篇钩子文章按 SOP-06 分发到主阵地，正文**不发链接**，写「搜今朝无量」；简介统一副标 | 每个平台主页有统一简介；至少 2 次分发 |
| 3 | 自己真实提交一次诊断问卷与订阅表单，确认：跳感谢页 + QQ 邮箱收到 Tally 通知 + 感谢页可被 CF WA 统计 | 三件事都确认 |
| 4 | 复盘周：周五 30 分钟，记录发布数 / 分发数 / 订阅 / 询盘 / 案例→服务点击 / 下周选题 | 第一份周记录 |

> 分发内容不用新写：三篇案例各改一条平台讲解（约束→做法→一个数字→失败点），两篇钩子各改两条（一条讲结论、一条讲检查表）。发布前对照 `README.md` 的「公开层红线」。

### 3.2 从「公开拆解」过渡到「真实案例」

1. **列 10 个候选**：自己的账号 / 朋友的店 / 以前合作过或愿意免费诊断的同行；不要求成单，只要求一次真实访谈。
2. **先给诊断，再要案例**：按 SOP-07 做一次轻诊断（30 分钟访谈 + 一页问题清单），结束时问一句能否把其中一条经验脱敏公开。
3. **三选一给选择权**：`docs/templates/redaction-confirmation.md` 的 A 匿名 / B 实名 / C 只做背景。对方犹豫时优先 C，保住关系。
4. **拿到授权后**：按 `docs/templates/case.md` 写，`origin: client`、`sources: []`，`redactionNote` 写「已获同意 + 日期」；模型：约束 + 做法 + 一个数字 + 一个失败点即可，不追求漂亮。
5. **第一个真实案例上线后**：把它放到首页第一格，公开拆解往后排；等 3 篇真实案例齐了，再决定是否保留公开拆解。

### 3.3 诊断 / 询盘跟进节奏

- 收到问卷后（1–2 个工作日内）：先回邮件确认 + 约 30 分钟访谈，不走长销售话术。
- 访谈后交付一页清单：现状 → 缺口 → 先做哪三件事（自己改 / 一起做 / 先不动）。
- 诊断报告里直接写清「哪些你自己就能改」——不变成硬推搭建；愿意继续的，再谈搭建包。
- 未成交的也留在订阅序列里（`FORMS-EMAIL.md` 的四封主题），不加私域、不群发。

### 3.4 风险与红线

- **不承诺**：排名、流量、爆款、ROI、被 AI 引用——页面与话术都一致。
- **不编事实**：客户不提供数据就不写；公开拆解的数字必须能点回来源。
- **不碰敏感信息**：问卷不收手机号 / 公司 / 证件；案例脱敏前不上线。
- **付费冲动**：当前全栈免费；只有订阅者明显增长后才考虑 Tally Pro（自动回信）或 Resend 升级，先记账。

---

## 4. 已知待办

- [ ] 开启 CF Web Analytics 并确认感谢页计数
- [ ] 分发 2 篇钩子 + 3 篇案例拆解（SOP-06）
- [ ] 补 `brand.sameAs`（平台账号占位后）
- [ ] Resend 接入：量起来之前先手动回信；要做自动序列按 `FORMS-EMAIL.md` §7 加桥接
- [ ] 拿到第一个真实案例（脱敏确认 → `origin: client`）
- [ ] 第一个搭建客户走 `CLIENT-DELIVERY.md` 全流程
