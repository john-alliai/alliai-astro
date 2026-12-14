// The content that the design samples render: the live Agency page (/agency-seo-tool) and its reviews.
// `copy` is the short, conversion-first version of that page: every line comes from the page's own claims.
// ponytail: sample pages for a design decision. Delete src/pages/design/ when a direction is chosen.
import { getCollection, getEntry } from 'astro:content';

export async function sample() {
  const page = (await getEntry('landings', 'agency-seo-tool'))!.data;
  const of = <T extends string>(type: T) => page.sections.find((s) => s.type === type) as Extract<(typeof page.sections)[number], { type: T }>;
  const reviews = await getCollection('testimonials');
  const pick = (id: string) => reviews.find((r) => r.id === id)!.data;
  return {
    hero: of('hero'),
    video: of('video'),
    faq: of('faq'),
    cta: of('cta'),
    // Short quotes read at a glance: pick the reviews whose headline is a result.
    reviews: ['peter-a', 'ramon-diaz', 'lauren-mabra'].map(pick),
  };
}

export const copy = {
  sub: 'One rule. 100+ client sites. Live in under 60 seconds, and visible in ChatGPT, Perplexity, and Claude.',
  time: 'Stop making the same fix on every client site',
  stack: ['WordPress, Shopify, React: it all works the same way', 'One code snippet on any client site. Same workflow everywhere.'],
  ai: ['Make every client site readable by AI', 'JavaScript sites look blank to AI crawlers. Alli AI serves them the full page.'],
  proof: 'Agencies run their clients on Alli AI',
};

// Example client sites for the visuals (reserved .example domains).
export const sites = ['northbakery.example', 'lakeside-dental.example', 'urbanloft.example', 'greenleaf-hvac.example', 'mesa-realty.example', 'harbor-yoga.example'];

export const reviewSites = [['capterra', 'Capterra'], ['getapp', 'GetApp'], ['crowd', 'G2']] as const;
