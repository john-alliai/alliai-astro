import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';

// Pages marked noindex stay out of the sitemap: <Base noindex> in src/pages, "noindex": true in landing data.
const noindex = new Set([
  ...readdirSync('src/pages')
    .filter((f) => f.endsWith('.astro') && !f.startsWith('[') && /<Base[^>]*\snoindex[\s>]/.test(readFileSync(`src/pages/${f}`, 'utf8')))
    .map((f) => '/' + f.replace(/\.astro$/, '')),
  ...readdirSync('src/content/landings')
    .map((f) => JSON.parse(readFileSync(`src/content/landings/${f}`, 'utf8')))
    .filter((p) => p.noindex)
    .map((p) => p.path),
].map((path) => `https://www.alliai.com${path}`));

export default defineConfig({
  site: 'https://www.alliai.com',
  trailingSlash: 'never',
  build: { format: 'file' },
  // Inter, downloaded at build time and served from this site (no Google Fonts request).
  fonts: [
    { provider: fontProviders.google(), name: 'Inter', cssVariable: '--font-inter', weights: ['400 800'], styles: ['normal', 'italic'], subsets: ['latin'], fallbacks: ['sans-serif'] },
    // Design samples (/design/*) only. A page downloads a font only if it renders its <Font> tag.
    { provider: fontProviders.google(), name: 'Instrument Serif', cssVariable: '--font-serif', weights: [400], styles: ['normal', 'italic'], subsets: ['latin'], fallbacks: ['serif'] },
    { provider: fontProviders.google(), name: 'JetBrains Mono', cssVariable: '--font-mono', weights: ['400 600'], styles: ['normal'], subsets: ['latin'], fallbacks: ['monospace'] },
  ],
  // /design/* are internal design samples (noindex).
  integrations: [sitemap({ filter: (page) => !noindex.has(page.replace(/\/$/, '')) && !page.includes('alliai.com/design') })],
});
