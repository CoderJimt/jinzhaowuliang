<!--
用法：复制本文件到 src/content/cases/<英文小写连字符>.md，填完所有字段后删除 draft: true。

两条硬规则（构建期校验，缺了直接构建失败）：
- 客户自己的项目：origin: client（可省略，默认就是 client），sources 可留空数组。
- 公开报道 / 官方案例页里的第三方案例：origin: public，且 sources 至少 1 条原始链接。
  页面会自动在标题区打「公开案例拆解，不是我们的客户项目」声明，卡片加「公开拆解」标记。
- 无论哪种，正文里不要重复上面的结构化字段：写背景、判断与口径限制。
-->
---
title: "待填：一句能说清对象 + 结果 + 反常识点的标题"
description: "待填：40—90 字，写清谁、在什么约束下、拿到了什么数字（≤160 字）"
publishedAt: 2026-01-01
updatedAt: 2026-01-01
draft: true
category: 短视频 # 三选一：短视频 / 需求实现 / 独立站
sector: "待填：行业 / 品类（脱敏后写，不写客户名）"
origin: client # 客户项目 client；公开报道拆解 public
constraints:
  - label: 品类
    value: 待填
  - label: 预算
    value: 待填
  - label: 团队
    value: 待填
  - label: 平台
    value: 待填
  - label: 周期
    value: 待填
inputs:
  - "待填：素材、账号、产品、目标"
options:
  - chosen: "待填：最终选用的方案"
    rejected: "待填：被否掉的方案"
    why: "待填：为什么选 A 不选 B"
metrics:
  - label: 3 秒留存
    value: 待填
    baseline: "待填：和什么比（没有对照就写 —）"
failures:
  - problem: "待填：至少 1 个失败点（公开拆解可写「拆解判断：……」并标明是推断）"
    fix: "待填：怎么修正的"
boundaries:
  - "待填：什么品类、预算、团队规模不适合照搬"
redactionNote: "待填：写清做了哪些脱敏，例如客户名、账号名、素材来源、金额区间如何替换；公开拆解写清来源与「非本方项目」"
sources: [] # 公开拆解必填：- label: "媒体名《标题》（日期）"  url: "https://..."
relatedService: build # 三选一：diagnosis / build / coaching
---

> 草稿：本页只在预览构建（`npm run verify`）里出现，不进生产构建与 sitemap，也不被索引。删掉 `draft: true` 才发布。

正文写补充说明：背景的来龙去脉、方案细节与复盘判断。结构化字段（约束、输入、方案、指标、失败点、边界、脱敏说明、来源）已经在页面上方渲染，正文不要重复罗列。
