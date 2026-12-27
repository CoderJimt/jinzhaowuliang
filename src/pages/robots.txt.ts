import type { APIRoute } from 'astro';
import { site } from '../site.config';

/**
 * 自产 /robots.txt：Sitemap 行取自 site.brand.url，换域名不用改任何文件。
 * 放行四个 AI 爬虫（SOP-01），verify 会核对这四行与 Sitemap 地址。
 */
export const GET: APIRoute = () => {
  const base = site.brand.url.replace(/\/$/, '');
  const body = [
    'User-agent: GPTBot',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: Googlebot',
    'Allow: /',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
