import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// 疾病专题内容集合：后期新增病种只需在 src/content/diseases/ 加一个 md 文件
const diseases = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/diseases' }),
  schema: z.object({
    title: z.string(),
    shortTitle: z.string(),
    icon: z.string().default('🩺'),
    category: z.string(),
    summary: z.string(),
    // 卡片主题色：teal / blue / amber / rose / violet
    tone: z.enum(['teal', 'blue', 'amber', 'rose', 'violet']).default('teal'),
    // 常见程度与典型病程，用于首页卡片
    duration: z.string().default(''),
    order: z.number().default(99),
    updated: z.coerce.date().optional(),
    // 本页参考依据的来源 id 列表（对应 src/data/sources.ts）
    sources: z.array(z.string()).default([]),
  }),
});

export const collections = { diseases };
