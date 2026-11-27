// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Fully static build. Workers Static Assets serves ./dist (see wrangler.jsonc).
// build.format 'file' + trailingSlash 'never' keep the WordPress URLs (/aeo/my-post, no slash).
export default defineConfig({
  site: 'https://www.alliai.com',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [sitemap()],
});
