// RSS feed at /feed, the same URL as the WordPress feed. public/_headers sets its Content-Type.
import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
  const posts = (await getCollection('posts')).sort((a, b) => +b.data.date - +a.data.date).slice(0, 20);
  return rss({
    title: 'Alli AI',
    description: 'AI Search Visibility Platform & AEO/GEO/SEO Automation',
    site: context.site!,
    items: posts.map((p) => ({ title: p.data.title, link: p.data.path, pubDate: p.data.date, description: p.data.description })),
  });
}
