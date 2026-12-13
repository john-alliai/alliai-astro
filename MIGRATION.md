# WordPress → Astro migration checklist

## Done
- 497 posts imported to `src/content/posts/*.md` at their original URL paths (`npm run import:wp`).
- 24 category archives at their original paths (from `src/data/categories.json`).
- Images referenced by posts and pages copied to `public/wp-content/uploads/` (same paths as WordPress).
- Sitemap (`/sitemap-index.xml`), canonical, Open Graph, 404 page, RSS feed at `/feed`.
- Site header and footer with the full WordPress menus (`src/layouts/Base.astro`).
- Every WordPress page is rebuilt natively in Astro (phase 2, below). No Elementor markup, CSS, or jQuery is left.
- `noindex` kept on the 4 pages that had it (offer and survey landing pages). They are left out of the sitemap.
- Tracking from the WordPress theme: VWO, Segment, Google Tag Manager (which loads Intercom chat), Reditus,
  the Alli AI widget, the UTM cookie script, and the status badge (`src/components/Tracking*.astro`).
- Redirects for dropped WordPress URLs: `/feed` variants, `/page/N` pagination, `/author/*`, `/support`.

## Not done yet (needs a person)
- [ ] The 3 Elementor forms (`/seo-ai-agent`, `/agency-partners`, `/agency-partner-application`) posted to WordPress.
  Their buttons now go to `/contact`. Create HubSpot forms for them and put the embed code in their files in `src/content/landings/`.
- [ ] Export the full redirect list from WP Engine (Web Rules / redirect rules) into `public/_redirects`.
- [ ] `/niche-links` and `/ai-visibility-check` are 404 on WordPress too. `/ai-visibility-check` has a temporary 302 to the Chrome extension page. Pick real targets.
- [ ] Add the site domain to Intercom's allowed domains if chat does not show on the new host.
- [ ] Point the `www.alliai.com` custom domain at the Worker (Workers → alliai-site → Settings → Domains & Routes). Do this last, after a review of the pages on the workers.dev URL.

## Elementor pages (67)
- [x] `/platform-partner-survey` — Platform Partner Survey
- [x] `/platform-partner-offer` — Platform Partner Offer
- [x] `/autopto-flow-qualification` — Autopto Flow – Qualification
- [x] `/ai-search-platform-new-offer` — AI Search Platform New Offer
- [x] `/demo-reminder` — Demo Reminder
- [x] `/new-autopto-flow-thank-you` — New Autopto Flow — Thank You
- [x] `/thank-you-demo` — Thank You Demo
- [x] `/ai-search-platform-offer` — AI Search Platform Offer
- [x] `/ai-seo-software` — AI SEO Software
- [x] `/` — Home (static rebuild in `src/pages/index.astro`)
- [x] `/alli-ai-vs-writesonic` — Alli AI vs Writesonic
- [x] `/alli-ai-vs-scrunch-ai` — Alli AI vs Scrunch.ai
- [x] `/alli-ai-vs-profound` — Alli AI vs Profound
- [x] `/alli-ai-vs-otterly-ai` — Alli AI vs Otterly.ai
- [x] `/alli-ai-vs-peec-ai` — Alli AI vs Peec.ai
- [x] `/alli-ai-vs-search-atlas` — Alli AI vs Search Atlas
- [x] `/prerender-io-alternatives` — Prerender.io Alternatives
- [x] `/ai-search-visibility-chrome-extension` — AI Search Visibility Chrome Extension
- [x] `/media-kit` — Media Kit
- [x] `/wordpress-plugin` — WordPress Plugin
- [x] `/ai-transparency` — AI transparency
- [x] `/bot-traffic-monitor` — AI Bot Traffic Live Monitor
- [x] `/partnership-call` — Partnership Call
- [x] `/partnership` — Partnership
- [x] `/ai-search-impact-calculator` — AI Search Revenue Impact Calculator
- [x] `/ai-crawler-enablement-platform` — AI Crawler Enablement Platform
- [x] `/small-business-case-study` — Small Business Case Study
- [x] `/alli-ai-alternatives` — Alli AI Alternatives
- [x] `/features/white-label-seo-reporting` — White Label SEO Reporting
- [x] `/crawler` — Crawler
- [x] `/premium-support` — Premium Support
- [x] `/seo-ai-agent` — SEO AI Agent
- [x] `/affiliates` — Affiliates
- [x] `/ai-saas-seo-automation` — SaaS SEO Automation Using AI
- [x] `/ai-real-estate-seo-automation` — Real Estate SEO Automation Using AI
- [x] `/ai-squarespace-seo-automation` — Squarespace SEO Automation Using AI
- [x] `/ai-wix-seo-automation` — Wix SEO Automation Using AI
- [x] `/ai-shopify-seo-automation` — Shopify SEO Automation Using AI
- [x] `/ai-wordpress-seo-automation` — WordPress SEO Automation Using AI
- [x] `/seo-automation-for-dev-agencies` — SEO Automation For Dev Agencies
- [x] `/enterprise-seo-tool` — Enterprise SEO Tool
- [x] `/ecommerce-seo-tool` — Ecommerce SEO Tool
- [x] `/affiliates-assets` — Affiliates Assets
- [x] `/agency-seo-tool` — Agency SEO Tool
- [x] `/features` — Features
- [x] `/features/seo-a-b-testing` — SEO A/B Testing
- [x] `/features/keyword-rank-tracking` — Keyword Rank Tracking
- [x] `/features/ai-internal-linking-automation` — AI Internal Linking Automation
- [x] `/features/ai-schema-markup-generator` — AI Schema Markup Generator
- [x] `/features/visual-seo-editor` — Visual SEO Editor
- [x] `/features/ai-seo-automation-software` — AI SEO Automation Software
- [x] `/features/website-speed-optimizer` — Website Speed Optimizer
- [x] `/thank-you` — Thank You
- [x] `/agency-partners` — Agency Partners
- [x] `/reviews` — Reviews
- [x] `/contact` — Contact
- [x] `/cost-saving-calculator` — Cost Saving Calculator
- [x] `/faq` — FAQ
- [x] `/careers` — Careers
- [x] `/agency-partner-application` — Agency Partner Application
- [x] `/about` — About
- [x] `/demo` — Demo
- [x] `/pricing` — Pricing (same plans table, signup forms, and price IDs)
- [x] `/support` — Support (redirects to help.alliai.com)
- [x] `/blog` — Updates (post list, `src/pages/blog.astro`)
- [x] `/privacy-policy` — Privacy Policy
- [x] `/terms-of-service` — Terms of Service

## Native rebuild (phase 2): done

Every page now comes from Astro components and typed content. Paths, titles, descriptions, canonicals, and headings did not change.
`scripts/check-urls.mjs` fails the build if one of the WordPress URLs (`scripts/wordpress-pages.txt`, posts, categories) has no page.

| Pages | Source | Layout |
|---|---|---|
| Industry, platform, feature, alternatives, and one-off pages (about, contact, demo, careers, ...) | `src/content/landings/*.json` (typed sections) | `src/layouts/Landing.astro` |
| `/alli-ai-vs-*` (6) | `src/content/versus/*.json` | `src/layouts/Versus.astro` |
| Legal pages and `/crawler` | `src/pages/*.md` | `src/layouts/Prose.astro` |
| Pricing and the 2 calculators | `src/pages/*.astro` with the shared sections | `Landing.astro` |
| Funnel and tool pages with a custom HTML design (20) | `src/pages/*.astro`, their CSS in `@scope (.p-<slug>)` | `Base.astro` |
| Home | `src/pages/index.astro` + `src/components/home/` | `Base.astro` |

What changed:
- One design system: tokens in `Base.astro`, Inter self-hosted with the Astro Fonts API, shared components in `src/components/` and `src/components/sections/`.
- Testimonials, "As Seen On", FAQ, CTA, crawler wall, and YouTube facade are components. Testimonials data is in `src/data/testimonials.json`.
- Page images go through `astro:assets` (`src/assets/uploads/`).
- Deleted: the Elementor stylesheets and plugins, WordPress jQuery, `src/templates/`, `src/content/pages/`, and the page importer.
- The pricing table and calculators are the WordPress widgets with jQuery replaced by plain DOM code.

Decisions:
- `public/wp-content/uploads/` stays complete. Google Images and other sites link to those URLs. Pages use the `src/assets` copies.
- Tracking scripts are not delayed. They are already async. VWO must run before the first paint to show its test variant, and GTM, Segment, and Reditus must see the first page view.
- The 20 custom HTML pages keep their own markup and CSS. They are funnel and tool pages with one-off designs. Rebuild one with the shared sections when its design changes.

### Open decision: who edits content after the rebuild?

- **Files in git (recommended to start):** Markdown and JSON in content collections. Edits are pull requests with a preview URL. No new service.
- **Git-based CMS on top (later, if marketing needs a UI):** for example Keystatic or Decap. They edit the same files, so phase 2 does not change.
- **Headless WordPress:** keeps the WordPress editor, but keeps WordPress as a service to run and secure. Not recommended.
