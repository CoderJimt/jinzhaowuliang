import { site } from '../site.config';

const base = site.brand.url.replace(/\/$/, '');

/** 把站内路径拼成绝对地址；已是 http(s) 的原样返回 */
export function absUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
}

export const defaultOgImage = (): string => absUrl('/og/default.png');

export const homeTitle = (): string => `${site.brand.name}｜${site.brand.tagline}`;

/** 内页标题模板：`页面标题｜品牌名` */
export const pageTitle = (title: string): string => `${title}｜${site.brand.name}`;
