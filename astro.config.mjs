// @ts-check
import { defineConfig } from 'astro/config';
import { site } from './src/site.config.ts';

/**
 * 站点配置。
 * - site.url 来自 src/site.config.ts，全站唯一来源。
 * - sitemap.xml 由 src/pages/sitemap.xml.ts 自己产出（官方集成只给 sitemap-index + 分片，
 *   而 SOP 要求单文件 /sitemap.xml，且需要排除 noindex 与草稿）。
 * - outDir 支持 VERIFY_OUT_DIR：verify 用 dist-verify 做草稿可见的预览构建，不污染生产产物。
 */
export default defineConfig({
  site: site.brand.url.replace(/\/$/, ''),
  trailingSlash: 'always',
  outDir: process.env.VERIFY_OUT_DIR || './dist',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  markdown: {
    shikiConfig: { theme: 'github-light' },
  },
});
