#!/usr/bin/env node
/**
 * 独立站质量门（SOP-01 / 02 / 03 / 04 的验收自动化）。
 *
 * 用法：
 *   PUBLIC_SHOW_DRAFTS=1 VERIFY_OUT_DIR=dist-verify astro build   # npm run verify 已包含
 *   node scripts/verify.mjs [distDir]
 *
 * 检查项：
 *   R1  正文直出：200、可见正文长度、唯一 h1
 *   R4  元信息：title、description、canonical、og:image、noindex
 *   R3  JSON-LD：可解析、@type 与路由匹配、Person 字段与配置一致、Article 字段完整
 *   R6  每页唯一主 CTA（感谢页 / 404 不得有）
 *   SOP-03 案例页固定结构齐全、至少 1 条量化指标与 1 条失败点
 *   SOP-04 钩子文章结构齐全、结论正好 3 条、自查清单 5—8 项
 *   R2  robots.txt 放行四个 AI 爬虫，Sitemap 行与配置一致
 *   R5  sitemap.xml = 全部已索引页面（无遗漏、无多余、无重复）
 *   R9  站内链接无死链
 *   R10 组件 / 布局 / 页面 / 逻辑 / 样式里不出现品牌字面量（模板化前提）
 *   脚本白名单：页面只能加载同源脚本或配置里列出的外部脚本
 */
import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(root, process.argv[2] ?? 'dist-verify');

if (!existsSync(distDir)) {
  console.error(`✗ 找不到构建目录 ${distDir}，先运行 npm run verify`);
  process.exit(1);
}

/* ---------------- 读取品牌配置（单一来源） ---------------- */
const cfgSrc = readFileSync(join(root, 'src/site.config.ts'), 'utf8');
const pick = (re) => (cfgSrc.match(re) ?? [])[1] ?? '';
const list = (re) => [...pick(re).matchAll(/'([^']+)'/g)].map((m) => m[1]);

const siteUrl = pick(/\burl:\s*'([^']+)'/).replace(/\/$/, '');
const brandName = pick(/\bname:\s*'([^']+)'/);
const brandDesc = pick(/description:\s*'([^']+)'/);
const altNames = list(/altName:\s*\[([^\]]*)\]/);
const noindexPaths = list(/noindexPaths:\s*\[([^\]]*)\]/);
const allowedOrigins = list(/allowedScriptOrigins:\s*\[([\s\S]*?)\]/);
const tallyDiagnosis = pick(/tallyDiagnosisUrl:\s*'([^']*)'/);
const tallySubscribe = pick(/tallySubscribeUrl:\s*'([^']*)'/);
const contactEmail = pick(/contact:\s*\{[\s\S]*?\bemail:\s*'([^']*)'/);
const sameAsConfigured = list(/sameAs:\s*\[([^\]]*)\]/);

if (!siteUrl || !brandName || !brandDesc) {
  console.error('✗ 无法从 src/site.config.ts 解析出 brand.url / name / description');
  process.exit(1);
}

/* ---------------- 收集失败与警告 ---------------- */
const failures = [];
const warnings = [];
const fail = (id, msg) => failures.push({ id, msg });
const warn = (msg) => warnings.push(msg);

/* ---------------- 静态服务 ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

const server = createServer((req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = join(distDir, p);
    if (!file.startsWith(distDir) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

/* ---------------- 页面清单 ---------------- */
function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function routeOf(file) {
  const rel = relative(distDir, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
}

function kindOf(route) {
  if (noindexPaths.includes(route)) return 'thanks';
  if (route === '/404.html') return 'notfound';
  if (route === '/') return 'home';
  if (route === '/about/') return 'about';
  if (route === '/contact/') return 'contact';
  if (route === '/resources/') return 'resources';
  if (route === '/services/') return 'services';
  if (route === '/cases/') return 'cases-index';
  if (route === '/notes/') return 'notes-index';
  if (/^\/cases\/[^/]+\/$/.test(route)) return 'case';
  if (/^\/notes\/[^/]+\/$/.test(route)) return 'note';
  return 'other';
}

const EXPECT_SCHEMA = {
  home: ['Person', 'ProfilePage', 'WebSite'],
  about: ['Person', 'ProfilePage', 'AboutPage'],
  case: ['Article'],
  note: ['Article'],
  services: ['Service', 'FAQPage'],
  contact: ['ContactPage'],
};

const MIN_TEXT = {
  home: 500,
  about: 500,
  services: 800,
  case: 400,
  note: 400,
  contact: 200,
  resources: 300,
  'cases-index': 100,
  'notes-index': 80,
  thanks: 30,
  notfound: 20,
  other: 20,
};

const REQUIRED_ROUTES = [
  '/',
  '/cases/',
  '/notes/',
  '/services/',
  '/about/',
  '/contact/',
  '/resources/',
  '/404.html',
  ...noindexPaths,
];

const pages = [];
for (const file of walk(distDir).filter((f) => f.endsWith('.html'))) {
  const route = routeOf(file);
  pages.push({ route, kind: kindOf(route), html: readFileSync(file, 'utf8') });
}
for (const route of REQUIRED_ROUTES) {
  if (!pages.some((p) => p.route === route)) fail('R0', `缺少必需路由 ${route}`);
}

/* ---------------- 工具函数 ---------------- */
const visibleText = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function ldNodes(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(m[1]);
    if (Array.isArray(data['@graph'])) out.push(...data['@graph']);
    else out.push(data);
  }
  return out;
}

/* ---------------- 逐页检查 ---------------- */
for (const page of pages) {
  const { route, kind, html } = page;

  // R1：行为上像 AI 爬虫一样请求，必须 200
  const res = await fetch(base + route, {
    headers: { 'user-agent': 'GPTBot/1.0 (+verify)', accept: 'text/html' },
  });
  page.status = res.status;
  if (res.status !== 200) fail('R1', `${route} 返回 HTTP ${res.status}`);

  const text = visibleText(html);
  const minText = MIN_TEXT[kind] ?? 200;
  if (text.length < minText) fail('R1', `${route} 可见正文只有 ${text.length} 字，低于 ${minText}`);
  page.noindex = /<meta name="robots" content="[^"]*noindex/.test(html);

  const expectNoindex = kind === 'thanks' || kind === 'notfound';
  const h1Count = (html.match(/<h1[\s>]/g) ?? []).length;
  if (!expectNoindex && h1Count !== 1) fail('R1', `${route} 的 <h1> 数量为 ${h1Count}，应为 1`);

  // R4：元信息
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) ?? [])[1]?.trim();
  if (!title) fail('R4', `${route} 缺少 <title>`);
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) ?? [])[1];
  if (!desc) fail('R4', `${route} 缺少 meta description`);
  else if (desc.length > 160) fail('R4', `${route} 的 description 有 ${desc.length} 字，超过 160`);
  const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) ?? [])[1];
  if (!canonical) fail('R4', `${route} 缺少 canonical`);
  if (expectNoindex && !page.noindex) fail('R4', `${route} 应输出 noindex`);
  if (!expectNoindex && !page.noindex && canonical) {
    const want = `${siteUrl}${route === '/' ? '/' : route}`;
    if (canonical !== want) fail('R4', `${route} 的 canonical 是 ${canonical}，应为 ${want}`);
  }
  if (!/<meta property="og:image" content="https?:\/\/[^"]+"/.test(html)) fail('R4', `${route} 缺少 og:image`);

  // R3：JSON-LD
  let nodes = [];
  try {
    nodes = ldNodes(html);
  } catch (err) {
    fail('R3', `${route} 的 JSON-LD 无法解析：${err.message}`);
  }
  const types = nodes.map((n) => n['@type']);
  for (const t of EXPECT_SCHEMA[kind] ?? []) {
    if (!types.includes(t)) fail('R3', `${route} 缺少 ${t} 结构化数据`);
  }

  const personNode = nodes.find((n) => n['@type'] === 'Person');
  if (personNode) {
    if (personNode.name !== brandName) fail('R3', `${route} 的 Person.name 与配置不一致`);
    if (!Array.isArray(personNode.alternateName) || personNode.alternateName.length < 2) {
      fail('R3', `${route} 的 Person.alternateName 缺失`);
    }
    if (personNode.description !== brandDesc) fail('R3', `${route} 的 Person.description 与统一解释句不一致`);
    if (sameAsConfigured.length > 0 && !Array.isArray(personNode.sameAs)) {
      fail('R3', `${route} 的 Person.sameAs 未输出`);
    }
  }

  if (kind === 'case' || kind === 'note') {
    const art = nodes.find((n) => n['@type'] === 'Article');
    if (art) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(art.datePublished ?? '')) fail('R3', `${route} 的 Article.datePublished 缺失或格式不对`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(art.dateModified ?? '')) fail('R3', `${route} 的 Article.dateModified 缺失或格式不对`);
      if (!String(art.author?.['@id'] ?? '').endsWith('/#person')) fail('R3', `${route} 的 Article.author 未指向 Person`);
      if (!art.headline) fail('R3', `${route} 的 Article.headline 缺失`);
      if (!art.image) fail('R3', `${route} 的 Article.image 缺失`);
    }
  }

  if (kind === 'services') {
    const svc = nodes.find((n) => n['@type'] === 'Service');
    const offers = svc?.hasOfferCatalog?.itemListElement ?? [];
    if (offers.length !== 3) fail('R3', `${route} 的 Service 应挂 3 个 Offer，实际 ${offers.length}`);
    for (const offer of offers) {
      const spec = offer?.priceSpecification;
      if (!spec || spec.priceCurrency !== 'CNY' || !(Number(spec.price) > 0)) {
        fail('R3', `${route} 的 Offer「${offer?.itemOffered?.name ?? '?'}」缺少人民币起价（priceSpecification）`);
      }
    }
    const prices = (html.match(/data-service-price=/g) ?? []).length;
    if (prices !== 3) fail('SOP-05', `${route} 应展示 3 个服务起价（data-service-price），实际 ${prices}`);
    if (!html.includes('data-pricing-rules')) fail('SOP-05', `${route} 缺少报价、抵扣与变更单规则区（data-pricing-rules）`);
    const faq = nodes.find((n) => n['@type'] === 'FAQPage');
    if ((faq?.mainEntity?.length ?? 0) < 3) fail('R3', `${route} 的 FAQPage 少于 3 个问题`);
  }

  // R6：唯一主 CTA
  const ctaCount = (html.match(/data-cta="primary"/g) ?? []).length;
  if (expectNoindex) {
    if (ctaCount > 0) fail('R6', `${route} 是 noindex 收尾页，不应出现主 CTA`);
  } else if (ctaCount !== 1) {
    fail('R6', `${route} 的主 CTA 有 ${ctaCount} 个，应为 1`);
  }

  // SOP-03：案例固定结构
  if (kind === 'case') {
    for (const block of ['constraints', 'inputs', 'options', 'metrics', 'failures', 'boundaries', 'redaction']) {
      if (!html.includes(`data-case-block="${block}"`)) fail('SOP-03', `${route} 缺少案例块 ${block}`);
    }
    if ((html.match(/data-metric-row/g) ?? []).length < 1) fail('SOP-03', `${route} 没有量化指标行`);
    if ((html.match(/data-failure-item/g) ?? []).length < 1) fail('SOP-03', `${route} 没有失败点`);
    // 公开案例拆解：必须同时有「非本方项目」声明与可溯源的来源列表
    if (html.includes('data-case-origin="public"') && !html.includes('data-case-sources')) {
      fail('SOP-03', `${route} 是公开案例拆解，但页面上没有来源列表（data-case-sources）`);
    }
  }

  // SOP-04：钩子文章固定结构
  if (kind === 'note') {
    for (const block of ['conclusion', 'data', 'failures', 'boundaries', 'checklist', 'changelog']) {
      if (!html.includes(`data-note-block="${block}"`)) fail('SOP-04', `${route} 缺少钩子文章块 ${block}`);
    }
    const conclusions = (html.match(/data-conclusion-item/g) ?? []).length;
    if (conclusions !== 3) fail('SOP-04', `${route} 的结论应为 3 条，实际 ${conclusions}`);
    const checks = (html.match(/data-checklist-item/g) ?? []).length;
    if (checks < 5 || checks > 8) fail('SOP-04', `${route} 的自查清单应为 5—8 项，实际 ${checks}`);
  }

  // 外部脚本白名单
  for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
    const src = m[1];
    if (src.startsWith('/')) continue;
    try {
      const origin = new URL(src).origin;
      if (!allowedOrigins.includes(origin)) fail('脚本白名单', `${route} 加载了未授权的外部脚本 ${origin}`);
    } catch {
      fail('脚本白名单', `${route} 的脚本地址无法解析：${src}`);
    }
  }

  if (kind === 'other') warn(`发现未分类页面 ${route}（未纳入验收规则，请确认是否预期）`);
}

/* ---------------- R2：robots.txt ---------------- */
{
  const res = await fetch(`${base}/robots.txt`);
  if (res.status !== 200) fail('R2', `robots.txt 返回 HTTP ${res.status}`);
  const robots = await res.text();
  for (const ua of ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Googlebot']) {
    if (!new RegExp(`User-agent:\\s*${ua}[\\s\\S]*?Allow:\\s*/`, 'i').test(robots)) {
      fail('R2', `robots.txt 未放行 ${ua}`);
    }
  }
  if (!robots.includes(`Sitemap: ${siteUrl}/sitemap.xml`)) {
    fail('R2', `robots.txt 的 Sitemap 行应为 Sitemap: ${siteUrl}/sitemap.xml`);
  }
}

/* ---------------- R5：sitemap.xml ---------------- */
{
  const res = await fetch(`${base}/sitemap.xml`);
  if (res.status !== 200) fail('R5', `sitemap.xml 返回 HTTP ${res.status}`);
  const xml = await res.text();
  if (!xml.includes('<urlset')) fail('R5', 'sitemap.xml 不是 urlset 文档');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const published = pages
    .filter((p) => p.noindex === false && p.kind !== 'notfound' && p.kind !== 'other')
    .map((p) => `${siteUrl}${p.route === '/' ? '/' : p.route}`);
  const missing = published.filter((u) => !locs.includes(u));
  const extra = locs.filter((u) => !published.includes(u));
  if (missing.length > 0) fail('R5', `sitemap 缺少：${missing.join(', ')}`);
  if (extra.length > 0) fail('R5', `sitemap 多出：${extra.join(', ')}`);
  if (new Set(locs).size !== locs.length) fail('R5', 'sitemap 有重复 URL');
  if (locs.some((u) => noindexPaths.some((p) => u.endsWith(p)))) fail('R5', 'sitemap 不应包含 noindexPaths');
}

/* ---------------- R9：站内死链 ---------------- */
{
  const dead = [];
  for (const p of pages) {
    for (const m of p.html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
      const href = m[1];
      if (!href.startsWith('/') || href.startsWith('//')) continue;
      const clean = href.split('#')[0].split('?')[0];
      if (!clean) continue;
      const target = clean.endsWith('/') ? join(distDir, clean, 'index.html') : join(distDir, clean);
      if (!existsSync(target)) dead.push(`${p.route} → ${href}`);
    }
  }
  if (dead.length > 0) fail('R9', `站内死链 ${dead.length} 处：${dead.join('；')}`);
}

/* ---------------- R10：组件 / 布局 / 页面 / 逻辑 / 样式不出现品牌字面量 ---------------- */
{
  const scanDirs = ['src/components', 'src/layouts', 'src/pages', 'src/lib', 'src/styles'];
  const forbidden = [brandName, ...altNames, new URL(siteUrl).hostname].filter(Boolean);
  for (const dir of scanDirs) {
    const abs = join(root, dir);
    if (!existsSync(abs)) continue;
    for (const file of walk(abs)) {
      const src = readFileSync(file, 'utf8').toLowerCase();
      for (const word of forbidden) {
        if (src.includes(word.toLowerCase())) {
          fail('R10', `${relative(root, file)} 出现品牌字面量「${word}」——品牌只能来自 src/site.config.ts 或内容文件`);
        }
      }
    }
  }
}

/* ---------------- 配置提醒（不阻断） ---------------- */
if (!tallyDiagnosis) warn('forms.tallyDiagnosisUrl 为空：联系页的诊断表单目前显示「接入中」，上线前填入 Tally 嵌入地址');
if (!tallySubscribe) warn('forms.tallySubscribeUrl 为空：资源页的订阅表单目前显示「接入中」，上线前填入 Tally 嵌入地址');
if (!contactEmail) warn('contact.email 为空：联系页与页脚不渲染邮箱，上线前填写');
if (sameAsConfigured.length === 0) warn('brand.sameAs 为空：Person schema 暂不输出 sameAs，平台账号占位后填进配置');
if (/待填|TODO|占位/.test(cfgSrc)) warn('src/site.config.ts 里仍有「待填 / 占位」字样：品牌文案还没换成客户真实内容');

/* ---------------- 输出 ---------------- */
server.close();

const drafts = pages.filter((p) => p.noindex && (p.kind === 'case' || p.kind === 'note')).length;
console.log('');
console.log(`质量门 · ${siteUrl}`);
console.log(`构建目录 ${relative(root, distDir) || distDir} · HTML ${pages.length} 页（草稿预览 ${drafts} 页）`);

if (failures.length > 0) {
  console.log('');
  console.log(`✗ ${failures.length} 项未通过：`);
  for (const f of failures) console.log(`  [${f.id}] ${f.msg}`);
}
if (warnings.length > 0) {
  console.log('');
  console.log('⚠ 提醒（不阻断）：');
  for (const w of warnings) console.log(`  - ${w}`);
}
if (failures.length > 0) {
  console.log('');
  process.exit(1);
}
console.log('');
console.log('✓ 全部通过：正文直出 / 元信息 / JSON-LD / 唯一主 CTA / 案例与钩子固定结构 / robots / sitemap / 内链 / 模板化');
console.log('');
