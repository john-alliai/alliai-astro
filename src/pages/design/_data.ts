// The content that all three design samples render: the live Agency page (/agency-seo-tool),
// 6 reviews, and the 3 newest posts. Same words everywhere, so only the design differs.
// ponytail: sample pages for a design decision. Delete src/pages/design/ when a direction is chosen.
import { getCollection, getEntry } from 'astro:content';

export async function sample() {
  const page = (await getEntry('landings', 'agency-seo-tool'))!.data;
  const of = <T extends string>(type: T) => page.sections.find((s) => s.type === type) as Extract<(typeof page.sections)[number], { type: T }>;
  const rows = page.sections.filter((s) => s.type === 'rows');
  const reviews = (await getCollection('testimonials')).slice(0, 6).map((r) => r.data);
  const posts = (await getCollection('posts')).sort((a, b) => +b.data.date - +a.data.date).slice(0, 3).map((p) => p.data);
  return {
    hero: of('hero'),
    video: of('video'),
    problems: rows[0],
    solutions: rows[1],
    faq: of('faq'),
    cta: of('cta'),
    reviews,
    posts,
  };
}

export const fmt = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
