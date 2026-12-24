import { getCollection, type CollectionEntry } from 'astro:content';

/**
 * 草稿策略：
 * - 生产构建（npm run build）：草稿完全不输出。
 * - 预览构建（PUBLIC_SHOW_DRAFTS=1，npm run verify 使用）：草稿照常渲染，
 *   但模板会给页面加 noindex，sitemap 永远不含草稿。
 */
export const showDrafts: boolean = import.meta.env.PUBLIC_SHOW_DRAFTS === '1';

const byDateDesc = (a: { data: { publishedAt: Date } }, b: { data: { publishedAt: Date } }) =>
  b.data.publishedAt.getTime() - a.data.publishedAt.getTime();

export async function getCases(): Promise<CollectionEntry<'cases'>[]> {
  const all = await getCollection('cases');
  return all.filter((e) => showDrafts || !e.data.draft).sort(byDateDesc);
}

export async function getNotes(): Promise<CollectionEntry<'notes'>[]> {
  const all = await getCollection('notes');
  return all.filter((e) => showDrafts || !e.data.draft).sort(byDateDesc);
}

export async function getServices(): Promise<CollectionEntry<'services'>[]> {
  const all = await getCollection('services');
  return all.sort((a, b) => a.data.order - b.data.order);
}
