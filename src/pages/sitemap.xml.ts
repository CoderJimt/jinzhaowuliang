import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { site } from '../site.config';
import { isoDate } from '../lib/dates';

/**
 * 自产 /sitemap.xml：
 * - 官方 @astrojs/sitemap 输出的是 sitemap-index.xml + 分片，而 SOP 要求单文件 /sitemap.xml；
 * - 这里直接按「已发布页面」生成，草稿、noindex 页、404 天然不在内；
 * - 无论是否预览构建（PUBLIC_SHOW_DRAFTS），草稿永远不进 sitemap。
 */
export const GET: APIRoute = async () => {
  const base = site.brand.url.replace(/\/$/, '');
  const entries: { loc: string; lastmod?: string }[] = [
    { loc: `${base}/` },
    { loc: `${base}/cases/` },
    { loc: `${base}/notes/` },
    { loc: `${base}/services/` },
    { loc: `${base}/about/` },
    { loc: `${base}/resources/` },
    { loc: `${base}/contact/` },
  ];

  for (const entry of await getCollection('cases')) {
    if (entry.data.draft) continue;
    entries.push({ loc: `${base}/cases/${entry.id}/`, lastmod: isoDate(entry.data.updatedAt) });
  }
  for (const entry of await getCollection('notes')) {
    if (entry.data.draft) continue;
    entries.push({ loc: `${base}/notes/${entry.id}/`, lastmod: isoDate(entry.data.updatedAt) });
  }

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map((e) =>
      e.lastmod
        ? `  <url><loc>${e.loc}</loc><lastmod>${e.lastmod}</lastmod></url>`
        : `  <url><loc>${e.loc}</loc></url>`,
    ),
    '</urlset>',
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
