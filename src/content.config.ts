import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

const achievements = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/achievements' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    label: z.string().optional(), // e.g. "Mar 2025 - Now"
    category: z.enum(['career', 'venture', 'music', 'build', 'education']).default('career'),
    summary: z.string(),
  }),
});

// kind: project = shipped, product = brand/product, idea = in the lab
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    kind: z.enum(['project', 'product', 'idea']),
    status: z.string(),
    summary: z.string(),
    stack: z.array(z.string()).default([]),
    link: z.string().optional(),
    order: z.number().default(50),
  }),
});

export const collections = { blog, achievements, projects };
