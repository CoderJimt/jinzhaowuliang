#!/usr/bin/env node
/**
 * 百度搜索资源平台「普通收录 → API 提交」推送 URL。
 *
 * 背景：2026 年百度把 sitemap 提交收紧到 VIP / 符合条件站点，普通站点后台
 * 仍保留普通收录里的「API 提交」和「手动提交」（有每日配额，新站额度小）。
 *
 * 用法：
 *   BAIDU_TOKEN=你的token npm run baidu -- --dry    先看会推哪些 URL
 *   BAIDU_TOKEN=你的token npm run baidu            推线上 sitemap.xml 全部 URL
 *   BAIDU_TOKEN=你的token npm run baidu -- <url>... 只推指定 URL
 *
 * token 在 ziyuan.baidu.com → 资源提交 → 普通收录 → API 提交 页复制（只在本机环境变量里用，不写进仓库）。
 * 配额按日不累计；同一 URL 不要反复推，优先推新文章和核心页。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cfgSrc = readFileSync(join(root, 'src/site.config.ts'), 'utf8');
const siteUrl = (cfgSrc.match(/\burl:\s*'([^']+)'/) ?? [])[1] ?? '';
if (!siteUrl) {
  console.error('✗ 无法从 src/site.config.ts 解析 brand.url');
  process.exit(1);
}
const base = siteUrl.replace(/\/$/, '');
const host = new URL(base).host;

const token = (process.env.BAIDU_TOKEN ?? '').trim();
if (!token) {
  console.error('✗ 缺少 BAIDU_TOKEN 环境变量');
  console.error('  在 ziyuan.baidu.com → 资源提交 → 普通收录 → API 提交 复制 token 后再跑。');
  process.exit(1);
}

const args = process.argv.slice(2);
const given = args.filter((a) => /^https?:\/\//i.test(a));
let urls = given;
if (!urls.length) {
  const res = await fetch(`${base}/sitemap.xml`);
  if (!res.ok) {
    console.error(`✗ 读取 ${base}/sitemap.xml 失败：HTTP ${res.status}`);
    process.exit(1);
  }
  urls = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}
urls = [...new Set(urls)].filter((u) => {
  try {
    return new URL(u).host === host;
  } catch {
    return false;
  }
});
if (!urls.length) {
  console.error(`✗ 没有可提交的 URL（只提交 ${host} 下的地址）`);
  process.exit(1);
}

console.log(`百度 API 提交 · site=${base} · ${urls.length} 个 URL`);
if (args.includes('--dry')) {
  for (const u of urls) console.log('  ' + u);
  process.exit(0);
}

// 百度接口至今仍以 http 为主（https 在本机连不通），按官方文档用 http
const endpoint = `http://data.zz.baidu.com/urls?site=${encodeURIComponent(base)}&token=${encodeURIComponent(token)}`;
const res = await fetch(endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: urls.join('\n'),
});
const text = (await res.text()).trim();
let data = null;
try {
  data = JSON.parse(text);
} catch {
  /* 非 JSON 响应原样打印 */
}

if (res.ok && data && !data.error) {
  console.log(`✓ 成功 ${data.success ?? 0} 条 · 今日剩余配额 ${data.remain ?? '?'}`);
  if (data.not_same_site?.length) console.log(`  不属于本站（未推）：${data.not_same_site.join(', ')}`);
  if (data.not_valid?.length) console.log(`  格式不合法（未推）：${data.not_valid.join(', ')}`);
  console.log('  百度会按自身标准决定是否收录，通常需要几天到几周。');
  process.exit(0);
}
console.error(`✗ 提交失败：HTTP ${res.status} ${text.slice(0, 300)}`);
if (res.status === 401) console.error('  token 无效或与站点不匹配，请重新从普通收录 → API 提交 复制。');
if (res.status === 429) console.error('  今日配额已用完（配额不累计到明天）。');
process.exit(1);
