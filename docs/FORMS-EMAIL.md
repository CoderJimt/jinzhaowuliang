# 表单与邮箱接入：Tally + Resend（操作手册）

> 目标：把「诊断问卷」「订阅」两个表单接到站上，并把订阅者的邮件收发跑通。
> 范围：只讲要按什么顺序点什么、改哪个文件、怎么验证。命令与部署见 [`DEPLOY.md`](./DEPLOY.md)，内容字段见 [`technical-plan.md`](./technical-plan.md)。
> 价格口径：Tally 免费版（不限表单/提交数）、Resend 免费版（3,000 封/月、100 封/天、3 个已验证域名）、Cloudflare 免费。**这套组合月度现金支出 = 0。**

## 0. 整体链路（先看这张图再动手）

```
访客 ──▶ /contact/、/resources/ 页面里的 Tally iframe
            │  提交
            ▼
        Tally 表单 ──(Redirect on completion)──▶ /thanks-diagnosis/ 或 /thanks-subscribe/
            │                                       └─ CF Web Analytics 记一次浏览 = 1 次转化
            │
            └─ Email notifications（Self）：通知发到 hello@jinzhaowuliang.com

订阅者邮箱 ──▶ 手动发（A 方案）／Tally webhook → Cloudflare Pages Function → Resend API（B 方案）
                                        │
                                        ▼
                                  Resend（发信，域名已验证）
```

四个关键事实，先记住，后面不会绕：

1. **转化靠感谢页计数**，不靠自定义事件：Cloudflare Web Analytics 不支持自定义事件；Tally 的「提交后跳转」是免费功能，跳转后那一次页面浏览就是一次转化。
2. **纯静态站没有后端**：Tally 的提交不会自动进 Resend；中间要有一只手（手动 / Pages Function / 自动化平台）。
3. **Tally 免费版能做的**：提交后跳转、给自己的通知邮件、Webhook、隐藏字段、逻辑分支、多页。
4. **Tally 免费版做不了的**：给提交者自动回信（Pro）、自定义通知邮件正文/主题（Pro）、去 Tally 品牌与自定义域名（Pro）。

---

## 1. 先决条件（3 分钟）

- [ ] 域名 `jinzhaowuliang.com` 的 DNS 托管在 Cloudflare（DEPLOY §2 已完成）。
- [ ] Tally 账号（用常用邮箱注册即可，免费版）。
- [ ] Resend 账号（免费版）。
- [ ] 决定对外邮箱地址：本手册统一用 **`hello@jinzhaowuliang.com`**。没有企业邮箱也能有：激活 **Cloudflare Email Routing**（免费），把这个地址转发到你平时的个人邮箱即可（第 2 步）。

---

## 2. 收信：Cloudflare Email Routing（免费）

只需做一次，让 `hello@jinzhaowuliang.com` 能收邮件。

1. Cloudflare 控制台 → 选 `jinzhaowuliang.com` → **Email** → **Email Routing** → Enable。
2. 添加目标地址（Destination）：你自己的个人邮箱 → 收一封验证邮件 → 点确认。
3. 建规则（Route）：`hello@jinzhaowuliang.com` → 转发到上面的目标地址。
4. 按 Cloudflare 提示确认自动添加的 MX / TXT 记录。

> 为什么和 Resend 不冲突：Email Routing 加的是**根域名 MX**；Resend 的 MX 记在 **`send` 子域**，互不影响。

---

## 3. 发信：Resend 验证域名

1. Resend 控制台 → **Domains** → **Add Domain**。
2. 输入 `jinzhaowuliang.com`，Region 选离主要收件人最近的（默认 `us-east-1` 即可）。
   - 想隔离发信声誉时可选子域（如 `updates.jinzhaowuliang.com`），但注意：**只验证子域就只能从该子域发信**（`hello@updates.…`，不能用根域 `@jinzhaowuliang.com`）。起步直接用根域，省一次解释。
3. 页面会给出要添加的记录，逐条加到 Cloudflare DNS。类型与命名大致如下（**值一律照抄 Resend 页面，地区不同值不同**）：

| 类型 | Name（Cloudflare 里填） | 用途 | 代理状态 |
|---|---|---|---|
| TXT | `resend._domainkey` | DKIM | 不适用 |
| MX | `send` | SPF（发信回执路径） | 不适用，优先级照抄 |
| TXT | `send` | SPF 策略 | 不适用 |
| CNAME（部分新域名是 CNAME 而非上面两条 TXT+MX） | `resend._domainkey` 等 | DKIM | **必须 DNS Only（灰云）** |

4. 回 Resend 点 **Verify DNS Records**，等状态变成 **Verified**（通常 15 分钟内，最长 72 小时）。
5. 加 DMARC（强烈建议）：Cloudflare DNS 加一条 TXT：

   ```
   类型: TXT     Name: _dmarc     Content: v=DMARC1; p=none; rua=mailto:hello@jinzhaowuliang.com
   ```

   先 `p=none` 观察收信报告；稳定数周后再收紧策略。
6. 创建 API Key（**只在做 B 方案时用到**）：Resend → **API Keys** → Create，权限只给 **Sending access**，先把 `re_xxxxx` 存进密码管理器。

**验证发信是否通**（Resend 控制台 → Emails → Send test）：

- From：`今朝无量 <hello@jinzhaowuliang.com>`
- To：你自己的个人邮箱
- 收到即通。没收到先检查垃圾箱与域名状态。

---

## 4. Tally：建两个表单

> 已用 Tally API 自动建好：诊断问卷 `gb4KMJ`、订阅 `yXDV9d`（嵌入地址已写入 `src/site.config.ts`）。重建或换账号时用 `scripts/tally-provision.mjs`：`TALLY_API_KEY=tly-xxx NOTIFY_EMAIL=you@example.com node scripts/tally-provision.mjs`（同名表单会跳过，`--dry-run` 只打印 payload）。下面手工步骤留作对照。

### 4.1 诊断问卷（`/contact/` 用）

字段在 SOP-01 基础上做了一处调整：**不强制填姓名**，改为「怎么称呼你」选填。冷流量第一次接触就被要求填真实姓名，摩擦大、也容易让人觉得在收集个人信息；诊断只需要「能回信 + 说清场景」两样，名字不影响判断。

| # | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| 1 | 邮箱 | Email | 是 | 唯一身份字段；回复只发这里 |
| 2 | 怎么称呼你 | Text | 否 | 选填；不填就按邮箱称呼或直接「你好」 |
| 3 | 需求类型 | Multiple choice | 是 | 选项：诊断 / 搭建 / 陪跑 / 还不确定（与 `/services/` 三层对齐） |
| 4 | 预算区间 | Multiple choice | 是 | 选项自定（如 < 3 千 / 3 千–1 万 / 1 万+ / 还在看） |
| 5 | 现有站链接 | URL | 否 | 没站可留空 |
| 6 | 想解决的问题 | Long text | 是 | 提示语：现在卡在哪、想拿到什么结果、什么时间点 |
| 7 | 资料链接 | URL | 否 | 后台截图 / 商品页 / 账号链接 |
| 8 | 隐私同意 | Checkbox | 是 | 「同意今朝无量用以上信息联系我，并用于本次诊断」 |

不收集：真实姓名（强制）、手机号、公司名、职位。真进入诊断访谈后再问称呼即可。

给表单起名 `诊断问卷`（会出现在 Tally 的通知邮件与后台）。

### 4.2 订阅表单（`/resources/` 用）

| # | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| 1 | 邮箱 | Email | 是 | |
| 2 | 称呼 | Text | 否 | |

---

## 5. Tally：表单设置（两个表单各做一遍）

进入表单 → **Publish** 后：

### 5.1 提交后跳转到感谢页（这是转化计数点）

**Settings → 提交后（Redirect on completion）** 开关打开 → URL 填**完整地址**：

- 诊断问卷：`https://jinzhaowuliang.com/thanks-diagnosis/`
- 订阅表单：`https://jinzhaowuliang.com/thanks-subscribe/`

注意：

- 开了跳转后，Tally 自己的「Thank you」页就不会显示，属正常。
- **Preview 模式里跳转不生效**，必须用发布后的链接（或直接嵌到站上）测。
- 同样要填绝对 URL，别填 `/thanks-diagnosis/`。

### 5.2 提交后给自己发通知（免费）

**Settings → Email notifications → Self email notifications** 打开。

- 默认会收到含全部答案的邮件；改主题/正文/加收件人属于 Pro。起步用默认够了，真要改再升级。
- 把收件地址确认为 `hello@jinzhaowuliang.com`（或直接用注册邮箱）。
- **回复**：邮件里直接回给提交者即可，不必强求自动回复。

### 5.3 订阅者的「自动回信」怎么办

Tally 的 **Respondent email notifications 是 Pro 功能**（约 $29/月）。免费方案里两条路：

- **A（起步）**：不发自动回信。Self 通知到你邮箱，你手动回一封「检查表 + 一句话」。订阅量 < 20/月时最省事，也最容易改口吻。
- **B（自动）**：Tally Webhook（**免费**）→ Cloudflare Pages Function → Resend API 发第一封。见第 7 节。

### 5.4 拿嵌入地址（embed URL）

**Share → Embed → Standard**，勾选项只要这三个：

- [x] Hide form title
- [x] Transparent background
- [x] Align content to the left
- [ ] ~~Dynamic height~~ —— **不要勾**（我们的 `TallyEmbed` 是最朴素的 `<iframe>`，没有加载 `tally.so/widgets/embed.js`，dynamicHeight 靠那个脚本里发的消息才能生效；勾了也不会自动撑高）

点 **Copy embed link**，形如：

```
https://tally.so/embed/AbCdEf?alignLeft=1&hideTitle=1&transparentBackground=1
```

### 5.5 填进配置

`src/site.config.ts`：

```ts
forms: {
  tallyDiagnosisUrl: 'https://tally.so/embed/xxxxxx?alignLeft=1&hideTitle=1&transparentBackground=1',
  tallySubscribeUrl: 'https://tally.so/embed/yyyyyy?alignLeft=1&hideTitle=1&transparentBackground=1',
  ...
},
contact: {
  email: 'hello@jinzhaowuliang.com',
  responseTime: '工作日 1–2 个工作日内回复',
},
```

若表单比默认高度长（出现框内滚动条），改两处 `height`：`src/pages/contact.astro`（当前 1240，诊断问卷全部字段与提交按钮一屏可见）、`src/pages/resources.astro`（当前 520）。

---

## 6. 上线并验证（缺一项就重来）

```bash
npm run build && npm run verify
git add -A && git commit -m "feat: 接入 Tally 表单与联系邮箱" && git push
```

等 Cloudflare Pages 部署完成后，按顺序验：

- [ ] `npm run verify` 的 4 条提醒消失（Tally ×2、email、sameAs 以外的两条先消）。
- [ ] 打开 `https://jinzhaowuliang.com/contact/`，表单能显示（不是「接入中」占位）。
- [ ] 真提交一次诊断问卷：收到 Self 通知邮件 → 浏览器落到 `/thanks-diagnosis/`。
- [ ] 打开 `https://jinzhaowuliang.com/resources/`，提交一次订阅：落到 `/thanks-subscribe/`。
- [ ] Cloudflare 控制台 → Analytics → Web Analytics：能看到 `/thanks-diagnosis/` 的页面浏览（= 一次 `form_submit`）。
- [ ] 用 Resend 控制台 Send test 给 `hello@jinzhaowuliang.com` 发一封，Cloudflare Email Routing 转发到个人邮箱且收到。
- [ ] 手机真机打开 `/contact/`，表单不横向溢出。

---

## 7. 进阶：自动回信桥（B 方案，量起来再做）

订阅量稳定后，把「Tally 提交 → Resend 发第一封」接起来。**目前仓库里还没有这段代码**，下面是骨架，等要做时按此实施并入库：

1. 表单 → **Integrations → Webhooks → Connect**，Endpoint 填 `https://jinzhaowuliang.com/api/tally-subscribe`，建议开 Signing secret 并把密钥存为 Cloudflare 环境变量 `TALLY_SIGNING_SECRET`。
2. 项目新建 `functions/api/tally-subscribe.ts`（Cloudflare Pages 会自动识别 `functions/` 目录）：

```ts
// 最小实现草案：验签 → 取邮箱 → 调 Resend 发第一封
export const onRequestPost: PagesFunction<{ RESEND_API_KEY: string; TALLY_SIGNING_SECRET: string }> = async ({ request, env }) => {
  const raw = await request.text();
  // 1) 验签：base64(HMAC-SHA256(secret, rawBody)) === Tally-Signature
  // 2) 只处理订阅表单的提交（按 formId 白名单过滤）
  // 3) 取 Email 字段 → 调 POST https://api.resend.com/emails
  //    { from: '今朝无量 <hello@jinzhaowuliang.com>', to: email, subject, html }
  // 4) 立即返回 200（Tally webhook 超时 10 秒，失败会重试 5min→30min→1h→6h→1d）
  return new Response('ok');
};
```

3. Cloudflare Pages → Settings → Environment variables：加 `RESEND_API_KEY`、`TALLY_SIGNING_SECRET`（**不要写进仓库**）。
4. 给 webhook 做一次重试策略说明：返回非 2xx 或超过 10 秒会重试，所以处理逻辑要么快，要么先回 200 再异步做；重试可能带来重复发信 → 用 `submissionId` 去重。

**序列内容**（SOP-06，4 封，主题行先用占位，自己改成口语）：

| 时机 | 主题（可改） | 内容要点 |
|---|---|---|
| 当天 | 你的检查表 + 一句话 | 检查表（资源页那份）+ 一句「第 2 天我发一篇案例给你」 |
| 第 2 天 | 一个案例的数字 | 挑一篇 `/cases/` 的链接 + 里面最关键的一个数字 |
| 第 5 天 | 我们能做的 / 不做的 | 服务边界表要点 + `/services/` 链接 + 不承诺事项 |
| 第 7 天 | 要不要做一次诊断 | 一段 4 行的问题清单 + `/contact/#diagnosis` 链接 |

---

## 8. 免费 / 付费边界（别指望免费版全有）

| 能力 | Tally 免费 | 备注 |
|---|---|---|
| 表单与提交数 | 不限 | 公平使用原则 |
| 提交后跳到指定 URL | ✅ 免费 | 转化的关键，放心用 |
| Self email notifications | ✅ 免费 | 主题/正文自定义要 Pro |
| Webhooks | ✅ 免费 | 官方定价页列为免费项；10 秒超时 |
| 条件逻辑 / 计算 / 隐藏字段 | ✅ 免费 | |
| 给提交者自动回信 | ❌ Pro | 约 $29/月 |
| 自定义通知邮件正文/主题 | ❌ Pro | |
| 去掉 Tally 品牌 / 自定义域名 | ❌ Pro | 嵌入页脚会有 Tally 小标 |

| 能力 | Resend 免费 |
|---|---|
| 发送配额 | 3,000 封/月，100 封/天 |
| 已验证域名 | 3 个 |
| 发信域名 | 必须验证；From 地址必须属于已验证域名 |

---

## 9. 常见故障排查

| 现象 | 原因 | 处理 |
|---|---|---|
| 提交后没跳到感谢页 | 仍在 Preview 模式 / URL 写成相对路径 / 开关没开 | 用发布链接测；改绝对 URL；确认 Redirect on completion 已开 |
| iframe 里出现双滚动条 | 表单比容器高 | 调 `contact.astro` / `resources.astro` 的 `height` |
| 勾了 dynamicHeight 没效果 | 没加载 `tally.so/widgets/embed.js` | 别勾；用固定高度 |
| Resend 域名一直 pending | Cloudflare 里记录开了橙云 / 值复制错 | 所有 Resend 记录设为 **DNS Only**；`resend._domainkey` 别带域名后缀重复拼 |
| Resend 报 domain mismatch（403） | From 地址不属于已验证域名 | 用 `@jinzhaowuliang.com`（或该子域）的地址发 |
| Tally 通知邮件进垃圾箱 | 用 Tally 默认发件域 | 先加发件人为白名单；要长期解决得 Pro 自定义发件域 |
| CF WA 里没有 `/thanks-diagnosis/` | 广告拦截器 / 统计脚本被挡 | 以 Tally 后台的提交数为主，CF WA 作为参考口径 |
| Webhook 重复发信 | Tally 重试机制 | 用 `submissionId` 幂等去重 |

---

## 10. 一页速查（做完打勾就下线）

- [ ] Email Routing：`hello@jinzhaowuliang.com` 能转到个人邮箱
- [ ] Resend：域名 Verified，DMARC 已加，测试信能收到
- [ ] Tally：诊断 + 订阅两个表单字段齐
- [ ] Tally：两个表单都开了 Redirect on completion，指向两个感谢页的绝对 URL
- [ ] Tally：Self email notifications 打开
- [ ] `site.config.ts`：两个 Tally embed URL + `contact.email` 已填
- [ ] 生产环境真提交各一次，落到感谢页、收到通知、CF WA 能看到
- [ ] `npm run verify` 全绿、提醒减少
