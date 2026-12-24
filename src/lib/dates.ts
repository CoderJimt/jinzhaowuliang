const fmt = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

/** 2026年12月24日 */
export const formatDate = (date: Date): string => fmt.format(date);

/** 2026-12-24，用于 <time datetime> 与 JSON-LD */
export const isoDate = (date: Date): string => date.toISOString().slice(0, 10);
