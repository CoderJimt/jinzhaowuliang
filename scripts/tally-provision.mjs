#!/usr/bin/env node
/**
 * 用 Tally API 创建「诊断问卷」与「订阅<栏目名>」两个表单（含字段、提交后跳转、自通知）。
 *
 * 用法：
 *   TALLY_API_KEY=tly-xxx NOTIFY_EMAIL=you@example.com node scripts/tally-provision.mjs [--dry-run] [--force]
 *
 * 品牌名、站点地址、栏目名、感谢页路径全部从 src/site.config.ts 读取，换品牌站点不用改本脚本。
 * 也可用环境变量临时覆盖：SITE_URL / BRAND_NAME / NOTES_COLUMN。
 *
 * 说明：
 * - API key 只在环境变量里读取，不写入任何文件；Tally 设置位置：Settings → API keys。
 * - 已存在同名表单会跳过（避免重复创建）；想强制重建加 --force。
 * - 字段结构与 Tally 官方 API 文档一致：题目 = TITLE 块 + 输入块，选项各自一条 block。
 */
import { readFileSync } from 'node:fs';

const API = 'https://api.tally.so';
const KEY = process.env.TALLY_API_KEY;
const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL;
const DRY = process.argv.includes('--dry-run');
const FORCE = process.argv.includes('--force');

const cfgSrc = readFileSync(new URL('../src/site.config.ts', import.meta.url), 'utf8');
const pick = (re) => (cfgSrc.match(re) ?? [])[1] ?? '';
const BRAND_NAME = process.env.BRAND_NAME || pick(/\bname:\s*'([^']+)'/);
const NOTES_COLUMN = process.env.NOTES_COLUMN || pick(/notes:\s*'([^']+)'/);
const SITE_URL = (process.env.SITE_URL || pick(/\burl:\s*'([^']+)'/)).replace(/\/$/, '');
const THANKS_DIAGNOSIS = pick(/thanksDiagnosisPath:\s*'([^']+)'/) || '/thanks-diagnosis/';
const THANKS_SUBSCRIBE = pick(/thanksSubscribePath:\s*'([^']+)'/) || '/thanks-subscribe/';

if (!BRAND_NAME || !NOTES_COLUMN || !SITE_URL) {
  console.error('✗ 无法从 src/site.config.ts 解析品牌名 / 栏目名 / 站点地址');
  process.exit(1);
}

if (!KEY) {
  console.error('缺少 TALLY_API_KEY；请以环境变量传入');
  process.exit(1);
}
if (!NOTIFY_EMAIL) {
  console.error('缺少 NOTIFY_EMAIL（表单收到提交时通知的邮箱）');
  process.exit(1);
}

const uid = () => crypto.randomUUID();

/** 题目标题块 */
function title(text) {
  return {
    uuid: uid(),
    type: 'TITLE',
    groupUuid: uid(),
    groupType: 'QUESTION',
    payload: { html: text },
  };
}

/** 短文本 / 邮箱 / 链接 */
function input(type, { required = false, placeholder = '' } = {}) {
  return {
    uuid: uid(),
    type,
    groupUuid: uid(),
    groupType: type,
    payload: { isRequired: required, placeholder },
  };
}

/** 长文本 */
function textarea({ required = false, placeholder = '' } = {}) {
  return {
    uuid: uid(),
    type: 'TEXTAREA',
    groupUuid: uid(),
    groupType: 'TEXTAREA',
    payload: { isRequired: required, placeholder },
  };
}

/** 单选（multiple choice）：选项共享 groupUuid，index 从 0 递增，首尾标 isFirst/isLast */
function choices(options, { required = false } = {}) {
  const groupUuid = uid();
  return options.map((text, index) => ({
    uuid: uid(),
    type: 'MULTIPLE_CHOICE_OPTION',
    groupUuid,
    groupType: 'MULTIPLE_CHOICE',
    payload: {
      index,
      isFirst: index === 0,
      isLast: index === options.length - 1,
      text,
      ...(required ? { isRequired: true } : {}),
    },
  }));
}

/** 勾选组（只有一个同意项时也走 CHECKBOXES 组） */
function checkbox(text, { required = false } = {}) {
  return {
    uuid: uid(),
    type: 'CHECKBOX',
    groupUuid: uid(),
    groupType: 'CHECKBOXES',
    payload: {
      index: 0,
      isFirst: true,
      isLast: true,
      text,
      isRequired: required,
    },
  };
}

/** 表单标题块（表单名取 title） */
function formTitle(name) {
  return {
    uuid: uid(),
    type: 'FORM_TITLE',
    groupUuid: uid(),
    groupType: 'TEXT',
    payload: { title: name, html: name },
  };
}

function settings(thanksPath) {
  return {
    redirectOnCompletion: { html: `${SITE_URL}${thanksPath}`, mentions: [] },
    hasSelfEmailNotifications: true,
    selfEmailTo: { html: NOTIFY_EMAIL, mentions: [] },
  };
}

function diagnosisForm() {
  return {
    status: 'PUBLISHED',
    blocks: [
      formTitle('诊断问卷'),
      title('邮箱'), input('INPUT_EMAIL', { required: true, placeholder: '用来回你诊断结果' }),
      title('怎么称呼你'), input('INPUT_TEXT', { required: false, placeholder: '选填；不填就按邮箱称呼' }),
      title('需求类型'), ...choices(['诊断', '搭建', '陪跑', '还不确定'], { required: true }),
      title('预算区间'), ...choices(['< 3 千', '3 千–1 万', '1 万+', '还在看'], { required: true }),
      title('现有站链接'), input('INPUT_LINK', { required: false, placeholder: '没有可留空' }),
      title('想解决的问题'), textarea({ required: true, placeholder: '现在卡在哪、想拿到什么结果、什么时间点' }),
      title('资料链接'), input('INPUT_LINK', { required: false, placeholder: '后台截图 / 商品页 / 账号链接，选填' }),
      title('隐私同意'), checkbox(`同意${BRAND_NAME}用以上信息联系我，并仅用于本次诊断`, { required: true }),
    ],
    settings: settings(THANKS_DIAGNOSIS),
  };
}

function subscribeForm() {
  return {
    status: 'PUBLISHED',
    blocks: [
      formTitle(`订阅${NOTES_COLUMN}`),
      title('邮箱'), input('INPUT_EMAIL', { required: true, placeholder: '只用来发检查表与更新' }),
      title('怎么称呼你'), input('INPUT_TEXT', { required: false, placeholder: '选填' }),
    ],
    settings: settings(THANKS_SUBSCRIBE),
  };
}

async function api(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) {
    throw new Error(`${method} ${path} -> HTTP ${res.status}: ${JSON.stringify(data).slice(0, 500)}`);
  }
  return data;
}

async function main() {
  const forms = [diagnosisForm(), subscribeForm()];

  if (DRY) {
    console.log(JSON.stringify(forms, null, 2));
    return;
  }

  const list = await api('GET', '/forms?limit=100');
  const existing = new Map((list.items || []).map((f) => [f.name, f]));

  for (const payload of forms) {
    const name = payload.blocks[0].payload.title;
    if (existing.has(name) && !FORCE) {
      const f = existing.get(name);
      console.log(`跳过已存在：${name} → id=${f.id}  embed=https://tally.so/embed/${f.id}`);
      continue;
    }
    const created = await api('POST', '/forms', payload);
    console.log(`已创建：${name} → id=${created.id}  embed=https://tally.so/embed/${created.id}`);
  }
}

main().catch((err) => {
  console.error('失败：', err.message);
  process.exit(1);
});
