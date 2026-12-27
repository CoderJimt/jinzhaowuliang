#!/usr/bin/env node
/**
 * 生成默认 OG 图 public/og/default.png（1200×630）。
 *
 * 文案全部从 src/site.config.ts 读取（品牌名、副标、解释句、域名、英文标识），
 * 所以换品牌后跑 `npm run og` 即可，不需要改模板里的任何字。
 *
 * 依赖本机 Chrome / Chromium / Edge 之一（可用 CHROME_BIN 指定路径）。
 * 建议在改完 site.config.ts 后运行一次。
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cfgSrc = readFileSync(join(root, 'src/site.config.ts'), 'utf8');
const pick = (re) => (cfgSrc.match(re) ?? [])[1] ?? '';

const name = pick(/\bname:\s*'([^']+)'/);
const tagline = pick(/tagline:\s*'([^']+)'/);
const description = pick(/description:\s*'([^']+)'/);
const url = pick(/\burl:\s*'([^']+)'/);
const alt = (pick(/altName:\s*\[([^\]]*)\]/).match(/'([^']+)'/) ?? [])[1] || name;

if (!name || !tagline || !description || !url) {
  console.error('✗ 无法从 src/site.config.ts 解析 brand.name / tagline / description / url');
  process.exit(1);
}

let host = url.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
if (host.startsWith('www.')) host = host.slice(4);

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; }
  body {
    width: 1200px; height: 630px; overflow: hidden;
    background: #fbf8f3; color: #191512;
    font-family: -apple-system, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", sans-serif;
    display: grid; grid-template-rows: auto 1fr auto;
    padding: 72px 80px 64px;
  }
  .top { display: flex; align-items: center; gap: 14px; font-size: 24px; letter-spacing: .08em; color: #4f4942; }
  .dot { width: 22px; height: 22px; border-radius: 4px; background: #b23a2a; flex: none; }
  .mid { align-self: center; }
  .kicker { font-size: 26px; font-weight: 600; letter-spacing: .14em; color: #b23a2a; margin-bottom: 18px; }
  h1 { font-family: "Songti SC", "Noto Serif SC", "STSong", serif; font-size: 112px; line-height: 1.1; letter-spacing: .04em; font-weight: 700; }
  p { margin-top: 26px; font-size: 30px; line-height: 1.6; color: #4f4942; max-width: 960px; }
  .bottom { display: flex; justify-content: space-between; align-items: flex-end; border-top: 1px solid #e2dacd; padding-top: 26px; font-size: 24px; color: #7b7469; gap: 24px; }
  .bottom strong { color: #191512; font-weight: 600; white-space: nowrap; }
  .bottom span { text-align: right; }
</style>
</head>
<body>
  <div class="top"><span class="dot"></span><span>${esc(alt)} · 独立站</span></div>
  <div class="mid">
    <div class="kicker">${esc(tagline)}</div>
    <h1>${esc(name)}</h1>
    <p>${esc(description)}</p>
  </div>
  <div class="bottom"><strong>${esc(host)}</strong><span>案例复盘 · 钩子文章 · 服务与边界</span></div>
</body>
</html>
`;

const candidates = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const chrome = candidates.find((p) => existsSync(p));

if (!chrome) {
  console.error('✗ 未找到 Chrome / Chromium / Edge；用环境变量 CHROME_BIN 指定可执行文件后重试');
  process.exit(1);
}

const tmpHtml = join(tmpdir(), `og-${process.pid}.html`);
const outDir = join(root, 'public/og');
const outPng = join(outDir, 'default.png');
mkdirSync(outDir, { recursive: true });
writeFileSync(tmpHtml, html, 'utf8');

const res = spawnSync(
  chrome,
  [
    '--headless',
    '--disable-gpu',
    '--in-process-gpu',
    '--hide-scrollbars',
    '--no-sandbox',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    `--screenshot=${outPng}`,
    `file://${tmpHtml}`,
  ],
  { stdio: 'ignore' },
);
rmSync(tmpHtml, { force: true });

if (res.error || !existsSync(outPng)) {
  console.error(`✗ 生成 OG 图失败：${res.error?.message ?? 'Chrome 未输出文件'}`);
  process.exit(1);
}
console.log(`✓ OG 图已生成：public/og/default.png（${name} · ${host}）`);
