#!/usr/bin/env node
/**
 * 从当前仓库生成一个「新客户站」脚手架（保留全部框架、质量门、文档与脚本）。
 *
 * 用法：
 *   node scripts/new-client.mjs --profile ../client.json [--out ../client-slug] [--install] [--git]
 *   node scripts/new-client.mjs --name "示例品牌" --slug example --url https://example.com \
 *     [--tagline "..."] [--description "..."] [--email hello@example.com] [--notes 示例笔记] \
 *     [--alt "Example Brand, EXAMPLE"] [--out ../example] [--install] [--git]
 *
 * 做的事：
 *   1. 复制框架源码 / 文档 / 脚本（不含 node_modules、构建产物、旧内容与旧 site.config）
 *   2. 按 profile 重写 src/site.config.ts、package.json、wrangler.jsonc
 *   3. 用 docs/templates/starter 重置 src/content/{cases,notes,services}（占位内容，verify 可直接通过）
 *   4. 把仓库文档里出现的旧品牌 / 旧域名 / 旧邮箱统一替换成新客户信息
 *   5. 重出 public/og/default.png；--install 安装依赖；--git 初始化 main 分支
 *
 * 不动的东西：src/pages、src/components、src/lib、scripts、.github（全部是品牌无关的框架代码）。
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, copyFileSync, writeFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);

function flag(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0;
}
function opt(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}

/* ---------------- 读取 profile ---------------- */
let profile = {};
const profilePath = opt('profile');
if (profilePath) {
  const abs = resolve(process.cwd(), profilePath);
  if (!existsSync(abs)) {
    console.error(`✗ 找不到 profile：${abs}`);
    process.exit(1);
  }
  profile = JSON.parse(readFileSync(abs, 'utf8'));
}
for (const key of ['name', 'slug', 'url', 'tagline', 'description', 'footerLine', 'notesColumn', 'email', 'responseTime', 'locale']) {
  const v = opt(key);
  if (v !== undefined) profile[key] = v;
}
if (opt('alt')) profile.altName = opt('alt').split(',').map((s) => s.trim()).filter(Boolean);

const name = (profile.name || '').trim();
const slug = (profile.slug || '').trim().toLowerCase();
const url = (profile.url || '').trim().replace(/\/$/, '');

const missing = [];
if (!name) missing.push('name');
if (!slug) missing.push('slug');
if (!url) missing.push('url');
if (missing.length > 0) {
  console.error(`✗ 缺少必填项：${missing.join(' / ')}（用 --profile client.json 或 --${missing[0]} "..." 传入）`);
  console.error('  必填三项：name（品牌名）、slug（仓库/目录/Worker 名，小写字母数字连字符）、url（https://...）');
  process.exit(1);
}
if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
  console.error(`✗ slug「${slug}」不合法：只能用小写字母、数字、连字符，且以字母或数字开头`);
  process.exit(1);
}
if (!/^https?:\/\/[^/]+/.test(url)) {
  console.error(`✗ url「${url}」不合法：需要 http(s):// 开头`);
  process.exit(1);
}

const altName = Array.isArray(profile.altName) && profile.altName.length > 0 ? profile.altName : [slug, slug.toUpperCase()];
const tagline = profile.tagline || '待填：一句话副标';
const description = profile.description || '待填：一句话解释：你是谁、为谁解决什么问题、凭什么。';
const footerLine = profile.footerLine || `${name}｜${tagline}`;
const notesColumn = profile.notesColumn || '笔记';
const email = profile.email || '';
const responseTime = profile.responseTime || '工作日 1–2 个工作日内回复';
const locale = profile.locale || 'zh-CN';

const out = resolve(process.cwd(), opt('out') || join(dirname(root), slug));
if (out === root || out.startsWith(root + '/')) {
  console.error('✗ 输出目录不能是母版仓库本身或其子目录，请用 --out 指定一个空目录');
  process.exit(1);
}
if (existsSync(out) && readdirSync(out).length > 0) {
  console.error(`✗ 输出目录已存在且非空：${out}（本脚本不覆盖已有目录，请换 --out 或自行清空）`);
  process.exit(1);
}

/* ---------------- 读取母版旧品牌信息，用于文档替换 ---------------- */
const oldCfg = readFileSync(join(root, 'src/site.config.ts'), 'utf8');
const pick = (src, re) => (src.match(re) ?? [])[1] ?? '';
const oldName = pick(oldCfg, /\bname:\s*'([^']+)'/);
const oldUrl = pick(oldCfg, /\burl:\s*'([^']+)'/).replace(/\/$/, '');
const oldHost = oldUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
const oldEmail = pick(oldCfg, /contact:\s*\{[\s\S]*?\bemail:\s*'([^']*)'/);
const oldNotes = pick(oldCfg, /notes:\s*'([^']+)'/);

/* ---------------- 复制框架 ---------------- */
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'dist-verify', '.astro', '.idea', '.vscode']);
const SKIP_REL_DIRS = new Set(['src/content/cases', 'src/content/notes', 'src/content/services', 'docs/templates/starter']);
const SKIP_REL_FILES = new Set([
  'package-lock.json',
  'src/site.config.ts',
  'README.md',
  'docs/technical-plan.md',
  'docs/SOP-REVIEW.md',
  'public/og/default.png',
]);

function walkCopy(srcDir, dstDir, rel = '') {
  mkdirSync(dstDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || entry.name.startsWith('.tmp-mut')) continue;
      if (SKIP_REL_DIRS.has(relPath)) continue;
      walkCopy(join(srcDir, entry.name), join(dstDir, entry.name), relPath);
      continue;
    }
    if (!entry.isFile()) continue;
    if (SKIP_REL_FILES.has(relPath)) continue;
    if (entry.name === '.DS_Store' || entry.name.endsWith('.log')) continue;
    copyFileSync(join(srcDir, entry.name), join(dstDir, entry.name));
  }
}

mkdirSync(out, { recursive: true });
walkCopy(root, out);
console.log(`✓ 已复制框架到 ${out}`);

/* ---------------- 文档换品牌 ---------------- */
const newHost = url.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
const pairs = [
  [oldUrl, url],
  [oldHost, newHost],
  ...(oldEmail && email ? [[oldEmail, email]] : []),
  ...(oldName && oldName !== name ? [[oldName, name]] : []),
  ...(oldNotes && oldNotes !== notesColumn ? [[oldNotes, notesColumn]] : []),
].filter(([a]) => a);
pairs.sort((a, b) => b[0].length - a[0].length);

const TEXT_EXT = new Set(['.md', '.mdx', '.ts', '.astro', '.mjs', '.js', '.json', '.jsonc', '.txt', '.yml', '.yaml', '.html', '.css', '.svg']);
const REPLACE_SKIP = new Set([
  'src/site.config.ts',
  'README.md',
  'docs/templates/client-profile.example.json',
  'public/favicon.svg',
]);
let replacedFiles = 0;
function walkReplace(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    const rel = relative(out, abs);
    if (entry.isDirectory()) {
      walkReplace(abs);
      continue;
    }
    if (REPLACE_SKIP.has(rel)) continue;
    if (!TEXT_EXT.has(extname(entry.name))) continue;
    if (statSync(abs).size > 300_000) continue;
    let text = readFileSync(abs, 'utf8');
    const before = text;
    for (const [from, to] of pairs) text = text.split(from).join(to);
    if (text !== before) {
      writeFileSync(abs, text, 'utf8');
      replacedFiles += 1;
    }
  }
}
walkReplace(out);
console.log(`✓ 文档与模板已替换品牌信息（${replacedFiles} 个文件）`);

/* ---------------- 写 site.config.ts ---------------- */
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const config = `/**
 * 品牌唯一源。
 *
 * 这个文件是全站唯一可以写死品牌信息的地方：
 * 组件、布局、Schema、title 模板、页脚、robots 校验都从这里读。
 * 由 scripts/new-client.mjs 生成；改品牌 / 改域名 / 接表单只需要改这一处。
 */
export const site = {
  brand: {
    /** 主品牌，全站统一写法 */
    name: ${q(name)},
    /** 英文 / 拼音标识，进 Person.alternateName（verify 要求至少 2 个） */
    altName: [${altName.map(q).join(', ')}],
    /** 统一副标 */
    tagline: ${q(tagline)},
    /** 统一解释句：进 meta description 默认值、Person.description */
    description: ${q(description)},
    /** 站点根地址，不带结尾斜杠；域名变更只改这一处 */
    url: ${q(url)},
    locale: ${q(locale)},
    /** 页脚整行，锁死口径 */
    footerLine: ${q(footerLine)},
    /** 栏目名：钩子文章归属的栏目 */
    columns: {
      notes: ${q(notesColumn)},
    },
    /** 全平台账号链接，有几个填几个；空数组时 Schema 不输出 sameAs */
    sameAs: [] as string[],
  },

  /** 导航：首页 / 案例 / 钩子文章 / 服务 / 关于 / 联系 / 资源（SOP-02） */
  nav: [
    { href: '/', label: '首页' },
    { href: '/cases/', label: '案例' },
    { href: '/notes/', label: '钩子文章' },
    { href: '/services/', label: '服务' },
    { href: '/about/', label: '关于' },
    { href: '/contact/', label: '联系' },
    { href: '/resources/', label: '资源' },
  ],

  /** 全站 CTA 文案与落点：每页只放一个主 CTA（data-cta="primary"） */
  cta: {
    diagnosis: { label: '做一次诊断', href: '/contact/#diagnosis' },
    subscribe: { label: ${q(`订阅${notesColumn}`)}, href: '/resources/#subscribe' },
    cases: { label: '看案例', href: '/cases/' },
    services: { label: '看服务与边界', href: '/services/' },
  },

  forms: {
    /** Tally 嵌入地址（https://tally.so/embed/xxxx），留空则页面显示待接入说明 */
    tallyDiagnosisUrl: '',
    tallySubscribeUrl: '',
    /** Tally 后台「提交后跳转」到这两个地址，用来把提交计成一次页面浏览（转化） */
    thanksDiagnosisPath: '/thanks-diagnosis/',
    thanksSubscribePath: '/thanks-subscribe/',
  },

  /** 搜索引擎站长平台验证：填平台给的 content 值；留空则不输出对应 meta */
  verification: {
    baidu: '',
  },

  /** 不进 sitemap、输出 noindex 的路径；robots 与 pages 共用 */
  noindexPaths: ['/thanks-diagnosis/', '/thanks-subscribe/'],

  contact: {
    /** 对外邮箱，留空时联系页不渲染邮箱行 */
    email: ${q(email)},
    /** 对外承诺的响应时间 */
    responseTime: ${q(responseTime)},
  },

  analytics: {
    /** 允许出现的外部脚本域名（verify 会检查，除此以外的第三方脚本一律报错） */
    allowedScriptOrigins: [
      'https://static.cloudflareinsights.com',
      'https://tally.so',
    ],
  },
};

export type Site = typeof site;
export type CtaKind = keyof Site['cta'];
`;
writeFileSync(join(out, 'src/site.config.ts'), config, 'utf8');

/* ---------------- package.json / wrangler.jsonc ---------------- */
const pkgPath = join(out, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
pkg.name = slug;
pkg.version = '0.1.0';
pkg.private = true;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

const wranglerPath = join(out, 'wrangler.jsonc');
const wrangler = readFileSync(wranglerPath, 'utf8')
  .replace(/"name":\s*"[^"]+"/, `"name": "${slug}"`)
  .replace(/"compatibility_date":\s*"[^"]+"/, `"compatibility_date": "${new Date().toISOString().slice(0, 10)}"`);
writeFileSync(wranglerPath, wrangler, 'utf8');

/* ---------------- starter 内容 ---------------- */
const starterDir = join(root, 'docs/templates/starter');
for (const kind of ['cases', 'notes', 'services']) {
  const dst = join(out, 'src/content', kind);
  mkdirSync(dst, { recursive: true });
  const src = join(starterDir, kind);
  for (const f of readdirSync(src)) {
    if (f.endsWith('.md')) copyFileSync(join(src, f), join(dst, f));
  }
}
console.log('✓ 已写入 starter 内容（services ×3、案例草稿 ×1、文章草稿 ×1）');

/* ---------------- README ---------------- */
const readme = `# ${name}｜${tagline}

${description}

- 站点地址：<${url}>
- 交付与维护手册：[\`docs/CLIENT-DELIVERY.md\`](docs/CLIENT-DELIVERY.md)
- 部署手册：[\`docs/DEPLOY.md\`](docs/DEPLOY.md)
- 表单与邮箱接入（Tally + Resend）：[\`docs/FORMS-EMAIL.md\`](docs/FORMS-EMAIL.md)
- 内容模板：[\`docs/templates/\`](docs/templates/)（案例 / 钩子文章 / 脱敏确认）

## 快速开始

\`\`\`bash
nvm use            # Node 22
npm install
npm run dev        # 本地开发 http://localhost:4321
npm run build      # 类型检查 + 生产构建（不含草稿）→ dist/
npm run verify     # 质量门（含草稿预览），必须全绿再提交
npm run og         # 改完 site.config 后重出 public/og/default.png
\`\`\`

## 上线前必须替换的内容

框架、Schema、质量门已经就绪，但以下文案是按母版继承的通用写法，要按 ${name} 的真实业务改写后再发布：

| 位置 | 改什么 |
|---|---|
| \`src/site.config.ts\` | 副标、解释句、栏目名、邮箱、sameAs；表单地址等 Tally 建好后填 |
| \`src/content/services/{diagnosis,build,coaching}.md\` | 三层服务包：适合谁 / 不适合谁 / 起价与区间 / 报价包含不包含 / 报价口径 / FAQ（当前是占位示例） |
| \`src/lib/pricing.ts\` | 诊断费抵扣、变更单、付款与退出规则（当前是母版示例，按客户报价改写） |
| \`src/content/cases/\` | 写客户真实案例（复制 \`docs/templates/case.md\`，删掉 \`sample-draft.md\` 前先确认 verify 覆盖） |
| \`src/content/notes/\` | 写钩子文章（复制 \`docs/templates/note.md\`） |
| \`src/pages/about.astro\` | 「在做的事」段按 ${name} 的真实定位改写 |
| \`src/pages/resources.astro\` | 订阅后四封信的内容，按实际订阅序列改写 |
| \`public/favicon.svg\` | 换成客户标识（当前是母版配色） |

其余页面（首页、服务页、联系页、感谢页、404、案例/文章详情模板）品牌名与域名都从配置读取，不用逐页改。

## 规则

- 内容只写在 \`src/content/\` 下；改品牌只改 \`src/site.config.ts\`。
- 草稿加 \`draft: true\`：生产不输出、不进 sitemap；\`npm run verify\` 会用预览构建检查模板。
- 组件、布局、页面、逻辑、样式里不要写死品牌名或域名（verify 会报错）。
- 公开展示客户案例前先拿脱敏同意：\`docs/templates/redaction-confirmation.md\`。
`;
writeFileSync(join(out, 'README.md'), readme, 'utf8');

/* ---------------- OG 图 ---------------- */
const og = spawnSync(process.execPath, ['scripts/og.mjs'], { cwd: out, encoding: 'utf8' });
if (og.status === 0) {
  console.log('✓ 已重出 public/og/default.png');
} else {
  console.warn(`⚠ OG 图没生成（不影响构建，稍后手动运行 npm run og）：${(og.stderr || og.stdout || '').trim().split('\n')[0]}`);
}

/* ---------------- 可选：git / install ---------------- */
if (flag('git')) {
  const g = spawnSync('git', ['init', '-b', 'main'], { cwd: out, encoding: 'utf8' });
  console.log(g.status === 0 ? '✓ git 仓库已初始化（分支 main）' : `⚠ git init 失败：${g.stderr}`);
}
if (flag('install')) {
  console.log('→ npm install ...');
  const npm = spawnSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: out, stdio: 'inherit' });
  if (npm.status !== 0) {
    console.error('✗ npm install 失败，请进入目录手动执行');
    process.exit(1);
  }
}

/* ---------------- 下一步提示 ---------------- */
console.log(`
完成：${out}

下一步：
  1. cd ${out}${flag('install') ? '' : ' && npm install'}
  2. npm run verify                      # 先跑一遍，应全绿（只剩配置提醒）
  3. 改 site.config 与 starter 内容 → npm run verify
  4. 按 docs/CLIENT-DELIVERY.md 建 Tally 表单、接邮箱、部署 Cloudflare
  5. 上线后核对 docs/CLIENT-DELIVERY.md 的验收表

${email ? '' : '注意：email 为空，上线前请填 contact.email（或重新运行脚手架时传 --email）。'}
`);
