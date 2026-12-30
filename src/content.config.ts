import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * 字段契约：SOP-03 / SOP-04 / SOP-05 的「必须包含」「验收」直接写成校验规则。
 * 缺字段、条数不够、日期倒挂，都会让构建失败，不允许「先发再补」。
 */

const baseFields = {
  title: z.string().min(4),
  description: z.string().min(20).max(160),
  publishedAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  draft: z.boolean().default(false),
  ogImage: z.string().optional(),
};

const datesInOrder = {
  refine: (d: { updatedAt: Date; publishedAt: Date }) => d.updatedAt.getTime() >= d.publishedAt.getTime(),
  message: 'updatedAt 不能早于 publishedAt',
};

/** 案例页（SOP-03）：背景、约束、输入、方案、指标、失败、边界、脱敏说明 */
const cases = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/cases' }),
  schema: z
    .object({
      ...baseFields,
      /** 案例类型：三类各一篇，首页才能稳定取到 3 个 */
      category: z.enum(['短视频', '需求实现', '独立站']),
      /** 脱敏后的行业 / 品类描述，不写客户名 */
      sector: z.string().min(2),
      constraints: z
        .array(z.object({ label: z.string().min(1), value: z.string().min(1) }))
        .min(1),
      inputs: z.array(z.string().min(1)).min(1),
      options: z
        .array(z.object({ chosen: z.string().min(1), rejected: z.string().min(1), why: z.string().min(1) }))
        .min(1),
      /** 实测结果：至少 1 条量化指标 */
      metrics: z
        .array(
          z.object({
            label: z.string().min(1),
            value: z.string().min(1),
            baseline: z.string().optional(),
          }),
        )
        .min(1),
      /** 失败与修正：至少 1 条失败点 */
      failures: z.array(z.object({ problem: z.string().min(1), fix: z.string().min(1) })).min(1),
      /** 适用边界 */
      boundaries: z.array(z.string().min(1)).min(1),
      /** 脱敏说明 */
      redactionNote: z.string().min(10),
      /** 案例对应到哪一层服务，详情页据此内链 */
      relatedService: z.enum(['diagnosis', 'build', 'coaching']),
      /**
       * 案例来源：client = 本方承接并获客户确认脱敏的项目；
       * public = 公开报道 / 官方案例页里的第三方案例拆解（不是自己的项目）。
       * 页面会据此在标题区打「公开案例拆解」标记，避免读者误认。
       */
      origin: z.enum(['client', 'public']).default('client'),
      /** 公开拆解必须给出可核验的来源；客户案例留空数组即可 */
      sources: z
        .array(z.object({ label: z.string().min(1), url: z.url() }))
        .default([]),
    })
    .refine(datesInOrder.refine, { message: datesInOrder.message })
    .refine((d) => d.origin !== 'public' || d.sources.length >= 1, {
      message: 'origin: public 的案例至少要提供 1 条 sources（正文要能溯源）',
    }),
});

/** 钩子文章（SOP-04）：结论前置 3 句、数据、失败、边界、5—8 项检查表、更新记录 */
const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z
    .object({
      ...baseFields,
      conclusion: z.array(z.string().min(1)).length(3),
      data: z
        .array(
          z.object({
            label: z.string().min(1),
            value: z.string().min(1),
            note: z.string().optional(),
          }),
        )
        .min(1),
      failures: z.array(z.object({ problem: z.string().min(1), fix: z.string().min(1) })).min(1),
      boundaries: z.array(z.string().min(1)).min(1),
      checklist: z.array(z.string().min(1)).min(5).max(8),
      changelog: z.array(z.object({ date: z.coerce.date(), note: z.string().min(1) })).min(1),
    })
    .refine(datesInOrder.refine, { message: datesInOrder.message }),
});

/** 服务三层包（SOP-05）：诊断 / 搭建 / 陪跑 */
const services = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/services' }),
  schema: z.object({
    name: z.string().min(2),
    tier: z.enum(['diagnosis', 'build', 'coaching']),
    order: z.number(),
    summary: z.string().min(10),
    fitFor: z.array(z.string().min(1)).min(2),
    notFitFor: z.array(z.string().min(1)).min(2),
    deliverables: z.array(z.string().min(1)).min(3),
    duration: z.string().min(2),
    clientInputs: z.array(z.string().min(1)).min(1),
    acceptance: z.array(z.string().min(1)).min(1),
    notPromised: z.array(z.string().min(1)).min(1),
    /** 起价（人民币整数元）与计价单位：次 / 起 / 月，服务页直接展示，并写进 Offer */
    priceFrom: z.number().int().positive(),
    priceUnit: z.string().min(1),
    /** 区间或档位说明，例如「轻诊断 ¥299 / 30 分钟；全诊断 ¥699 / 60 分钟」 */
    priceRange: z.string().min(2),
    /** 报价包含 / 不包含（商业边界，区别于「不承诺」） */
    priceIncludes: z.array(z.string().min(1)).min(1),
    priceExcludes: z.array(z.string().min(1)).min(1),
    /** 计价与抵扣口径（与 docs/PRICING-BOUNDARY.md 一致） */
    priceStructure: z.string().min(5),
    faq: z.array(z.object({ q: z.string().min(2), a: z.string().min(2) })).min(3),
  }),
});

export const collections = { cases, notes, services };
