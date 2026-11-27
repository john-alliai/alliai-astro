# alliai.com

Astro static site, served by Cloudflare Workers Static Assets.
Every push to `main` deploys through Cloudflare Workers Builds.

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # static output in dist/
npm run preview   # serve dist/ with Wrangler, like production
```

See `CLAUDE.md` for project rules and `MIGRATION.md` for what is left to move from WordPress.
