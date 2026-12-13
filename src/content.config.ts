import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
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

// Landing pages (solutions, platforms, features, alternatives): a list of typed sections.
// Text fields named `title` use the markup in src/lib/markup.ts (*highlight*, _underline_, line breaks).
const landings = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/landings' }),
  schema: ({ image }) => {
    const img = z.object({ src: image(), alt: z.string() });
    const tone = z.enum(['green', 'orange', 'purple', 'blue', 'yellow']);
    const badge = z.object({ text: z.string(), tone });
    const button = z.object({ label: z.string(), href: z.string(), style: z.enum(['primary', 'secondary', 'outline']) });
    const intro = { badge: badge.optional(), title: z.string().optional(), text: z.string().optional() };
    return z.object({
      title: z.string().min(10),
      description: z.string().min(50),
      path: z.string().startsWith('/'),
      image: z.string().optional(),
      noindex: z.boolean().default(false),
      sections: z.array(z.discriminatedUnion('type', [
        z.object({ type: z.literal('hero'), ...intro, title: z.string(), buttons: z.array(button), logos: z.object({ title: z.string(), rating: z.boolean().optional(), images: z.array(img) }).optional() }),
        z.object({ type: z.literal('video'), youtube: z.string().optional(), src: z.string().optional(), poster: image().optional(), title: z.string().default('Alli AI video') }),
        z.object({ type: z.literal('image'), ...img.shape }),
        z.object({ type: z.literal('compare'), before: img, after: img, beforeLabel: z.string(), afterLabel: z.string() }),
        z.object({
          type: z.literal('rows'), ...intro,
          table: z.object({ head: z.array(z.string()), rows: z.array(z.object({ feature: z.string(), detail: z.string(), cells: z.array(z.object({ ok: z.boolean(), text: z.string() })) })) }).optional(),
          rows: z.array(z.object({
            badge: badge.optional(), title: z.string(), text: z.string().optional(), html: z.string().optional(), bullets: z.array(z.string()).default([]), tone,
            image: img.optional(), overlay: img.optional(), youtube: z.string().optional(), button: button.optional(), reverse: z.boolean(),
          })),
        }),
        z.object({ type: z.literal('quote'), image: img, title: z.string(), quote: z.string(), author: z.string().optional(), role: z.string().optional(), link: button.optional() }),
        z.object({ type: z.literal('faq'), ...intro, title: z.string(), items: z.array(z.object({ q: z.string(), a: z.string() })) }),
        z.object({ type: z.literal('testimonials') }),
        z.object({ type: z.literal('asSeenOn') }),
        z.object({ type: z.literal('cta'), ...intro, title: z.string(), buttons: z.array(button) }),
        z.object({ type: z.literal('stats'), title: z.string().optional(), items: z.array(z.object({ value: z.string(), label: z.string() })) }),
        z.object({
          type: z.literal('cards'), id: z.string().optional(), ...intro,
          items: z.array(z.object({ icon: img.optional(), number: z.string().optional(), title: z.string(), text: z.string().optional(), link: z.object({ label: z.string(), href: z.string() }).optional() })),
        }),
        z.object({ type: z.literal('team'), badge: badge.optional(), title: z.string(), people: z.array(z.object({ image: img, name: z.string(), role: z.string() })) }),
        z.object({ type: z.literal('richText'), badge: badge.optional(), title: z.string().optional(), html: z.string() }),
        z.object({ type: z.literal('split'), badge: badge.optional(), title: z.string(), subtitle: z.string().optional(), bullets: z.array(z.string()).default([]), html: z.string().optional(), side: z.string().optional(), images: z.array(img).optional() }),
        z.object({ type: z.literal('embed'), id: z.string().optional(), ...intro, html: z.string(), wide: z.boolean().optional() }),
      ])),
    });
  },
});

// Comparison pages (/alli-ai-vs-*). See src/layouts/Versus.astro.
const versus = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/versus' }),
  schema: () => {
    const html = z.string(); // may hold <b>, <em>, <a>
    const tagged = { tag: z.string(), title: z.string() };
    const link = z.object({ label: z.string(), href: z.string() });
    const cell = z.object({ mark: z.enum(['yes', 'no']).optional(), text: html });
    return z.object({
      title: z.string().min(10),
      description: z.string().min(50),
      path: z.string().startsWith('/alli-ai-vs-'),
      image: z.string().optional(),
      competitor: z.string(),
      variant: z.enum(['searchatlas']).optional(),
      hero: z.object({ eyebrow: z.string(), title: z.string(), text: html, secondary: link, captions: z.object({ them: z.tuple([z.string(), z.string()]), us: z.string() }) }),
      reframe: z.object({ ...tagged, width: z.number().optional(), paragraphs: z.array(html), card: z.object({ label: z.string(), text: html }) }),
      question: z.object(tagged),
      concession: z.object({ ...tagged, paragraphs: z.array(html) }),
      compare: z.object({ ...tagged, width: z.number().optional(), rows: z.array(z.object({ label: z.string(), win: z.boolean(), them: cell, us: cell })) }),
      how: z.object({ title: z.string(), steps: z.array(z.object({ title: z.string(), text: html })) }),
      additive: z.object({ ...tagged, text: html, keepLabel: z.string(), keep: z.array(z.string()) }),
      final: z.object({ secondary: link }),
    });
  },
});

// Customer reviews shown on many pages (src/components/sections/Testimonials.astro).
const testimonials = defineCollection({
  loader: file('src/data/testimonials.json'),
  schema: ({ image }) => z.object({
    title: z.string(), quote: z.string(), name: z.string(), role: z.string(), image: image(), stars: z.number().int().min(1).max(5),
  }),
});

export const collections = { posts, landings, versus, testimonials };
