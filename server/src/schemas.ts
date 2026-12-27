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
  caption: z.string().trim().min(1).max(200),
  color: z
    .string()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'color must be a hex value like #3f3f46')
    .optional(),
  imageId: z.string().cuid().nullable().optional(),
});

export const photoUpdateSchema = photoCreateSchema.partial();

export const tagCreateSchema = z.object({
  name: z.string().min(1),
});

export const slugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'slug must be lowercase, hyphen-separated');

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,29}$/, 'username must be 2–30 lowercase letters, numbers, or hyphens');

export const contributorRoleSchema = z.enum(['contributor', 'reviewer', 'admin']);

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  username: usernameSchema,
  password: z.string().min(8, 'password must be at least 8 characters').max(200),
  github: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(500).optional(),
});

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1),
  password: z.string().min(1),
});

const profileFields = {
  name: z.string().trim().min(1).max(80).optional(),
  github: z.string().trim().max(100).optional(),
  bio: z.string().trim().max(500).optional(),
  avatarUrl: z.string().trim().max(500).url().or(z.literal('')).optional(),
  avatarMediaId: z.string().cuid().nullable().optional(),
  expertise: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
};

export const profileUpdateSchema = z.object(profileFields);

export const contributorAdminUpdateSchema = z.object({
  ...profileFields,
  role: contributorRoleSchema.optional(),
});

export const submissionCreateSchema = z.object({
  kind: z.enum(['new', 'edit']),
  articleSlug: z.string().min(1).optional(),
  slug: slugSchema.optional(),
  title: z.string().trim().min(1).max(160),
  category: categorySchema,
  date: z.coerce.date(),
  readingTime: z.string().trim().min(1).max(40),
  description: z.string().trim().min(1).max(600),
  content: z.string().min(1),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  codeBlocks: z.array(codeBlockSchema).max(50).default([]),
  note: z.string().trim().max(500).default(''),
});

export const submissionReviewSchema = z.object({
  reviewNote: z.string().trim().max(1000).optional(),
});
