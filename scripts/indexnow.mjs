#!/usr/bin/env node
/**
 * 通过 IndexNow 把站点 URL 推送给 Bing / Yandex / Seznam / Naver 等参与搜索引擎。
 *
 * 为什么有它：
 * - 国内网络进不去 Google Search Console，Bing 站长后台也可能打不开，但 IndexNow 接口
 *   （api.indexnow.org）国内可直连，且不需要登录任何站长平台；
 * - key 文件托管在站点根目录（public/<key>.txt），接口只接受「文件能访问到」的站点；
 * - 首次提交或新文章上线后跑一次即可，不要反复刷同一批 URL。
 *
 * 用法：
 *   npm run indexnow                提交线上 sitemap.xml 里的全部 URL
 *   npm run indexnow -- <url> ...   只提交指定 URL（可多个）
 *   npm run indexnow -- --dry       只打印将要提交的 URL，不发请求
 *
 * 注意：提交成功只代表搜索引擎「知道有这些 URL」，不保证被抓取或收录。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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

const distDir = join(root, 'dist');
const keyDir = existsSync(join(distDir, 'index.html')) ? distDir : join(root, 'public');
const keyFile = readdirSync(keyDir).find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) {
  console.error(`✗ ${keyDir} 下找不到 IndexNow key 文件（32 位十六进制 .txt）`);
  process.exit(1);
}
const key = keyFile.replace(/\.txt$/, '');
if (readFileSync(join(keyDir, keyFile), 'utf8').trim() !== key) {
  console.error(`✗ ${keyDir}/${keyFile} 内容与文件名不一致`);
  process.exit(1);
}
const keyLocation = `${base}/${keyFile}`;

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

console.log(`IndexNow · host=${host} · key=${key.slice(0, 6)}…${key.slice(-4)} · ${urls.length} 个 URL`);
console.log(`keyLocation: ${keyLocation}`);

if (args.includes('--dry')) {
  for (const u of urls) console.log('  ' + u);
  process.exit(0);
}

// 先确认 key 文件在线上可访问：接口会去抓它，抓不到会返回 403
const keyCheck = await fetch(keyLocation, { redirect: 'follow' });
const keyBody = (await keyCheck.text()).trim();
if (!keyCheck.ok || keyBody !== key) {
  console.error(`✗ key 文件线上校验失败：${keyLocation} → HTTP ${keyCheck.status}，内容${keyBody === key ? '一致' : '不一致'}`);
  console.error('  先把 public/ 里的 key 文件部署上线，再重新运行。');
  process.exit(1);
}
console.log(`✓ key 文件线上可访问（HTTP ${keyCheck.status}）`);

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, keyLocation, urlList: urls }),
});
const text = (await res.text()).trim();
// 200/202 都是成功（202 表示已接受、待异步校验 key）
if (res.ok) {
  console.log(`✓ 已提交 ${urls.length} 个 URL · HTTP ${res.status}${text ? ' · ' + text : ''}`);
  console.log('  Bing 等参与引擎会在随后几天内安排抓取；可用 site:jinzhaowuliang.com 观察收录。');
  process.exit(0);
}
console.error(`✗ 提交失败：HTTP ${res.status} ${text}`);
process.exit(1);
