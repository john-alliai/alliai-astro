# CLAUDE.md

The Alli AI marketing site (www.alliai.com). It moved from WordPress (Elementor) to Astro.
The output is fully static. Cloudflare Workers Static Assets serves it. There is no Worker script.

## Commands

```bash
npm run dev        # Astro dev server, http://localhost:4321
npm run build      # static build to dist/
npm run preview    # build, then serve dist/ with wrangler dev (same routing as production)
npm run import:wp  # re-import posts and images from the live WordPress REST API (overwrites src/content/posts)
```

## Deploy

- Cloudflare Workers Builds deploys on every push to `main`. Build command: `npm run build`. Deploy command: `npx wrangler deploy`.
- Pull requests get preview URLs from Workers Builds. Do not deploy by hand from a laptop.
- Do not switch to Cloudflare Pages. Cloudflare recommends Workers Static Assets for new projects.
- Do not add `@astrojs/cloudflare` or a `main` entry to `wrangler.jsonc` unless a page truly needs on-demand rendering.

## Layout

- `src/content/posts/*.md` — the blog. Frontmatter `path` is the public URL. Never change a `path` without a redirect in `public/_redirects`.
- `src/data/categories.json` — category names and paths, from WordPress.
- `src/pages/[...path].astro` — renders every post, category archive, landing page, and comparison page at its WordPress path.
- `src/layouts/Base.astro` — the outer layout: `<head>` SEO tags, header, footer, design tokens, global CSS. `wide` for full-width pages, `bare` for no header or footer, `noindex` to hide a page (also from the sitemap).
- `src/layouts/Landing.astro` — marketing pages. Data in `src/content/landings/*.json`: a list of typed sections (schema in `src/content.config.ts`), one component each in `src/components/sections/`. `.astro` pages can also put section components in its slot.
- `src/layouts/Versus.astro` — the `/alli-ai-vs-*` pages, data in `src/content/versus/*.json`.
- `src/layouts/Prose.astro` — Markdown pages in `src/pages/*.md` (legal pages, `/crawler`).
- `src/pages/<path>.astro` — one-off pages: pricing, calculators, and funnel pages with a custom HTML design (their CSS in `@scope (.p-<slug>)`).
- `src/pages/index.astro` — the homepage. Its animated sections are `src/components/home/*.astro`, styled by `src/styles/home.css` (wrapped in `@scope (.alli-homepage)`).
- Title markup in data: `*word*` is the yellow highlight, `_word_` is the underline, `\n` is a line break (`src/lib/markup.ts`).
- `src/assets/uploads/` — page images, used through `astro:assets`. `public/wp-content/uploads/` keeps every WordPress upload at its old URL (indexed by Google Images). Do not prune it.
- `src/components/Tracking.astro`, `TrackingFooter.astro` — VWO, Segment, GTM, Reditus, Alli AI widget, UTM cookie. Copied as-is from WordPress.
- `scripts/import-wordpress.mjs` — the one-time post import. `scripts/wordpress-pages.txt` — every WordPress page path, checked after each build.
- `MIGRATION.md` — what is left to migrate.

## URL rules (SEO: this is an SEO company, rankings must not drop)

- URLs have no trailing slash. `trailingSlash: 'never'` and `build.format: 'file'` in `astro.config.mjs` enforce this. Keep both.
- A rebuilt WordPress page keeps its exact path. Check the path in `MIGRATION.md`.
- Every page passes `title` and `description` to `Base.astro`.

## Ponytail principles: lazy senior dev mode

Source: [Ponytail](https://github.com/DietrichGebert/ponytail) (MIT). Write the least code that works, after you understand the problem.

### First understand the problem
Read the task and the code it touches. Trace the real flow end to end. Then go down the ladder.

### The ladder. Stop at the first rung that holds.
1. Does this need to exist at all? (YAGNI.) If not, do not build it.
2. Does this codebase already have it? Reuse the existing component, helper, or pattern.
3. Does the standard library do it? Use it.
4. Does the platform do it? Use it. Examples: Astro built-ins, HTML and CSS, Workers Static Assets (`_redirects`, `_headers`, 404 handling).
5. Does an installed dependency do it? Use it.
6. Can it be one line? Make it one line.
7. Only then write the minimum code that works.

### Rules
- No abstractions that nobody asked for. No boilerplate that nobody asked for.
- No new dependency if you can avoid it.
- Delete before you add. Boring before clever. Fewest files possible.
- The shortest working diff wins, but only after you understand the problem. A small change in the wrong place is a second bug.
- Question complex requests: "Do you need X, or does Y cover it?"
- If two standard approaches are the same size, pick the one that handles edge cases correctly. Lazy means less code, not a weaker algorithm.
- Bug fixes: fix the root cause, not the symptom. Find every caller of the code you change and fix the shared code once.
- Non-trivial logic leaves ONE runnable check: the smallest thing that fails when the logic breaks. Trivial one-liners need no test. Lazy code without its check is unfinished.

### Mark deliberate shortcuts
When you cut a real corner on purpose, add a `ponytail:` comment. Name the limit and the upgrade path.

```js
// ponytail: one page with every post. Add pagination if the list gets slow to scan.
```

### Never lazy about
- Understanding the problem before you change code.
- Input validation at trust boundaries (forms, query strings, anything a visitor sends).
- Error handling that prevents data loss.
- Security.
- Accessibility (alt text, labels, focus styles, color contrast, heading order).
- SEO on this site: paths, titles, descriptions, canonicals, redirects.
- Anything the user asks for explicitly.

## Astro docs

Read the matching guide before you change routing, content collections, or styling: https://docs.astro.build
