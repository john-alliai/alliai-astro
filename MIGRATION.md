# WordPress → Astro migration checklist

## Done
- 497 posts imported to `src/content/posts/*.md` at their original URL paths (`npm run import:wp`).
- 24 category archives at their original paths (from `src/data/categories.json`).
- Images referenced by posts and pages copied to `public/wp-content/uploads/` (same paths as WordPress).
- Sitemap (`/sitemap-index.xml`), canonical, Open Graph, 404 page, RSS feed at `/feed`.
- Site header and footer with the full WordPress menus (`src/layouts/Base.astro`).
- Home and pricing rebuilt by hand (`src/pages/index.astro`, `src/pages/pricing.astro`).
- The other 68 WordPress pages imported to `src/content/pages/*.json` (`node scripts/import-pages.mjs`).
  Custom HTML widgets (landing pages, comparison pages, forms, calculators) are kept as-is, like the homepage
  sections: full width, with their CSS inside `@scope` so it cannot style the header, footer, or other pages.
  The 3 "Elementor Canvas" funnel pages (`/ai-search-platform-offer`, `/agency-platform-book`,
  `/agency-platform-booked`) have no site header or footer, as on WordPress.
  Native Elementor widgets become plain HTML in stacked sections and column grids. Elementor background images are not kept.
- `noindex` kept on the 4 pages that had it (offer and survey landing pages). They are left out of the sitemap.
- Tracking from the WordPress theme: VWO, Segment, Google Tag Manager (which loads Intercom chat), Reditus,
  the Alli AI widget, the UTM cookie script, and the status badge (`src/components/Tracking*.astro`).
- Redirects for dropped WordPress URLs: `/feed` variants, `/page/N` pagination, `/author/*`, `/support`.

## Not done yet (needs a person)
- [ ] The 3 Elementor forms (`/seo-ai-agent`, `/agency-partners`, `/agency-partner-application`) posted to WordPress.
  Their buttons now go to `/contact`. Create HubSpot forms for them and put the embed code in the JSON files.
- [ ] Export the full redirect list from WP Engine (Web Rules / redirect rules) into `public/_redirects`.
- [ ] `/niche-links` and `/ai-visibility-check` are 404 on WordPress too. `/ai-visibility-check` has a temporary 302 to the Chrome extension page. Pick real targets.
- [ ] Add the site domain to Intercom's allowed domains if chat does not show on the new host.
- [ ] On www.alliai.com, 58 of 72 Elementor page stylesheets (`/wp-content/uploads/elementor/css/post-*.css`) return 404,
  so most native Elementor pages (features, solutions, about, FAQ) show no layout on WordPress now. Their design
  cannot be copied from the live site. In WordPress, run Elementor → Tools → "Regenerate Files & Data", purge the
  WP Engine cache, and then the design can be ported the same way as the custom HTML pages.
- [ ] Review the imported pages that need the full design (the import simplifies layout). Rebuild the important ones as `.astro` files. The importer skips any path that has a file in `src/pages`.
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
- [x] `/pricing` — Pricing (`src/pages/pricing.astro`, same signup forms and price IDs)
- [x] `/support` — Support (redirects to help.alliai.com)
- [x] `/blog` — Updates (post list, `src/pages/blog.astro`)
- [x] `/privacy-policy` — Privacy Policy
- [x] `/terms-of-service` — Terms of Service
