import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';

// Imported pages that WordPress marked noindex stay out of the sitemap.
const noindex = new Set(
  readdirSync('src/content/pages')
    .map((f) => JSON.parse(readFileSync(`src/content/pages/${f}`, 'utf8')))
    .filter((p) => p.noindex)
    .map((p) => `https://www.alliai.com${p.path}`),
);

export default defineConfig({
  site: 'https://www.alliai.com',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [sitemap({ filter: (page) => !noindex.has(page.replace(/\/$/, '')) })],
});
