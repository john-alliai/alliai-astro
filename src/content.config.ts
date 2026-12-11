import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    path: z.string().startsWith('/'), // the live URL path, kept from WordPress
    date: z.coerce.date(),
    modified: z.coerce.date(),
    categories: z.array(z.string()),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
  }),
});

// Elementor pages, imported by scripts/import-pages.mjs. `html` is the page body.
const pages = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    path: z.string().startsWith('/'),
    image: z.string().optional(),
    noindex: z.boolean(),
    /** WordPress "Elementor Canvas" template: no site header or footer. */
    canvas: z.boolean().default(false),
    /** Native Elementor page: its stylesheets, copied from WordPress and scoped to the page. */
    css: z.array(z.string()).default([]),
    html: z.string(),
  }),
});

export const collections = { posts, pages };
