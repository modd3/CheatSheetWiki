import { z } from 'zod';

export const CATEGORIES = [
  'software development',
  'red team',
  'blue team',
  'bug bounty',
  'life',
] as const;

export const categorySchema = z.enum(CATEGORIES);

export const codeBlockSchema = z.object({
  language: z.string().min(1),
  code: z.string().min(1),
});

export const articleCreateSchema = z.object({
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'slug must be lowercase, hyphen-separated'),
  title: z.string().min(1),
  category: categorySchema,
  date: z.coerce.date(),
  readingTime: z.string().min(1),
  description: z.string().min(1),
  content: z.string().min(1),
  tags: z.array(z.string().min(1)).default([]),
  codeBlocks: z.array(codeBlockSchema).default([]),
});

export const articleUpdateSchema = articleCreateSchema.partial();

export const guestbookCreateSchema = z.object({
  author: z.string().min(1).max(80),
  message: z.string().min(1).max(1000),
});

export const photoCreateSchema = z.object({
  caption: z.string().min(1),
  color: z
    .string()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'color must be a hex value like #3f3f46'),
});

export const photoUpdateSchema = photoCreateSchema.partial();

export const tagCreateSchema = z.object({
  name: z.string().min(1),
});
