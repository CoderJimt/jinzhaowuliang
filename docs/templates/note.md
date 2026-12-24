<!--
用法：复制本文件到 src/content/notes/<英文小写连字符>.md，填完字段后删除 draft: true 即发布。
文件名就是 URL：/notes/<文件名>/。

构建期校验（缺了直接构建失败）：
- conclusion 正好 3 条；checklist 5—8 项；data / failures / boundaries / changelog 至少 1 条。
- updatedAt 不能早于 publishedAt。
正文不要重复这些结构化字段，写：背景、判断逻辑、口径与限制。
真正属于「自己实测」的数字才放 data；引用公开报道时，note 列写清来源与日期。
-->
---
title: "结论式标题，如：AI带货短视频不是所有品类都适合：先看这 3 个约束"
description: "40—90 字，写清判断 + 依据 + 边界（≤160 字）"
publishedAt: 2026-01-01
updatedAt: 2026-01-01
draft: true
conclusion:
  - "第一句：直接给判断，不要铺垫。"
  - "第二句：说清依据是哪个数据、哪次失败。"
  - "第三句：说清这套判断的边界——什么情况下不成立。"
data:
  - label: 指标名
    value: 数值
    note: 来源与口径（自有实测写「本方实测，样本 N」；公开数据写来源 + 日期）
failures:
  - problem: "这次踩的坑（推断要注明『拆解判断：』）"
    fix: "后来怎么改的"
boundaries:
  - "什么情况下这套判断不成立"
checklist:
  - "客户能自己打勾的检查项 1（共 5—8 项）"
  - "检查项 2"
  - "检查项 3"
  - "检查项 4"
  - "检查项 5"
changelog:
  - date: 2026-01-01
    note: 首版
---

> 草稿：本页只在预览构建（`npm run verify`）里出现，不进生产构建与 sitemap。删掉 `draft: true` 才发布。

## 背景与约束

## 判断逻辑（为什么选 A 不选 B）

## 口径与限制

公开层不写：完整脚本库、参数模板、投放组合、交付流程、客户敏感数据。
