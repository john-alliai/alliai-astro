// One-time import of the WordPress pages into src/content/pages/<slug>.json.
// Usage: node scripts/import-pages.mjs [/path ...]   (no paths: every page)
// Re-runnable: it overwrites the pages it imports and downloads missing files. It keeps
// the JSON of a page it skips, so a page that changes template on WordPress does not vanish.
// It skips pages that have a hand-built .astro file in src/pages, and the paths in SKIP.
//
// How it works: it reads the live HTML (as a browser, because bots get a pre-rendered copy
// without scripts) and keeps the page code as it is, in one of three ways:
// - Embed pages (only "HTML" widgets of custom code): each widget becomes a full-width
//   <div class="embed"> with its CSS in @scope, like the homepage sections.
// - Canvas pages with raw HTML in the body: the same, with no site header or footer.
// - Native Elementor pages: the Elementor markup as it is, in a wrapper with the body's
//   kit classes. Its stylesheets are copied to the same paths, scoped to that wrapper
//   (see portCss), and listed in the JSON `css` field. Elementor's own JavaScript is not
//   copied: the few things it did are done in the HTML here (see native()).
import { mkdir, writeFile, access } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import domino from '@mixmark-io/domino';

const SITE = 'https://www.alliai.com';
const OUT = 'src/content/pages';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
// /blog is the post list. /support redirects to the help center (see public/_redirects).
const SKIP = new Set(['/', '/blog', '/support']);
// Theme and plugin stylesheets for parts of WordPress that the Astro layout replaces.
const SKIP_CSS = /^(hello-elementor-theme-style|hello-elementor-header-footer|ivory-search-styles|widget-nav-menu|elementor-gf-local-inter)-css$/;
// Inline <style> blocks in the WordPress <head> that style page content.
const HEAD_CSS = ['global-styles-inline-css', 'elementor-frontend-inline-css', 'wp-custom-css'];
const JQUERY = '/wp-includes/js/jquery/jquery.min.js';

const localize = (s) => s.replace(/https?:\/\/(?:www\.)?alliai\.com(?=\/|["'])/g, '');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');
const get = (url) => fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60_000) });

// Pages with no meta description on WordPress. Every page must have one (SEO).
const DESCRIPTIONS = {
  '/about':
    "Alli AI automates SEO at scale for agencies and in-house teams. Learn who we are and why we built software that deploys optimizations on 13K sites.",
  '/aeo-playbook':
    "Get the free 6-step AEO playbook that took our AI search visits from 24,805 to 65,700 a month in 4 months. Sent to your inbox.",
  '/aeo-playbook-thank-you':
    "Your free 6-step AEO playbook is on its way. Want us to do all 6 steps for you? Book a free 20-minute call with Alli AI.",
  '/affiliates':
    "Join the Alli AI affiliate program. Earn 30% recurring commission for 24 months on every customer you refer to AI search visibility and SEO automation.",
  '/affiliates-assets':
    "Alli AI affiliate assets: tutorial videos and pre-approved graphics for ads, banners, and blog posts to share Alli AI with your audience.",
  '/agency-partner-application':
    "Alli AI Agency and Enterprise subscribers can apply to the Agency Partner Program and get listed as an agency partner on our website.",
  '/agency-partners':
    "Find an Alli AI agency partner. These agencies use Alli AI to automate SEO and AI search visibility for their clients.",
  '/agency-platform-book':
    "Pick a time for a 30-minute walk-through of your own branded AEO/SEO platform with the Alli AI team.",
  '/agency-platform-booked':
    "Your Alli AI platform call is booked. Check your email for the invite, and help us prepare your platform before the call.",
  '/ai-search-platform-offer':
    "Launch your agency's own branded AEO/SEO platform this week. See how on a free 30-minute call with Alli AI.",
  '/ai-seo-software':
    "Alli AI is AI SEO software that deploys fixes, not only recommendations. Ship optimizations live across thousands of pages in under 60 seconds.",
  '/ai-transparency':
    "How Alli AI uses third-party AI services such as OpenAI, Anthropic, and Google, and how we protect your data when we generate or optimize content.",
  '/autopto-flow-qualification':
    "Answer four quick questions about how your agency sells and keeps clients, and Alli AI shapes your white-label AEO/SEO platform around it.",
  '/careers':
    "Work at Alli AI. Join a driven team that changes how agencies and teams do SEO. See our benefits and current job openings.",
  '/contact':
    "Contact Alli AI about sales, support, or anything else. Use the form or the chat, and we reply within one business day.",
  '/cost-saving-calculator':
    "Estimate how much time and money your company can save on SEO with Alli AI automation. Based on SEO industry averages and our usage data.",
  '/crawler':
    "Information about the Alli AI web crawler: what it is, why it crawls websites, and its user-agent details.",
  '/demo':
    "Book a demo of Alli AI and see how it automates SEO and AI search visibility for your website or agency.",
  '/demo-reminder':
    "Add your phone number and Alli AI sends you a text reminder before your demo call.",
  '/faq':
    "Answers to frequently asked questions about Alli AI: setup, recommendations, SEO automation, billing, and support.",
  '/media-kit':
    "The Alli AI media kit: boilerplate copy, brand assets, original research, headshots, and direct access to founder Kyle Duck.",
  '/new-autopto-flow-thank-you':
    "Check your inbox for the link to launch your branded AEO/SEO platform. The link is valid for 24 hours, or book a 15-minute launch session.",
  '/partnership':
    "Launch your own white-label SEO platform with Alli AI. Your branding, fully managed infrastructure, no development, live in 2 to 4 weeks.",
  '/partnership-call':
    "Schedule a call with Alli AI about a white-label SEO platform partnership.",
  '/premium-support':
    "Book a one-on-one Alli AI premium support session, or call us at +1-888-900-9638.",
  '/pricing':
    "Alli AI pricing: Business, Agency, and Enterprise plans for AI search visibility and SEO automation. All plans include a 10 day free trial.",
  '/privacy-policy':
    "Read the Alli AI privacy policy: the information we collect, how we collect it, and how we use, hold, and disclose it.",
  '/reviews':
    "Read what customers say about Alli AI and how it helped their SEO. Reviews from agencies, businesses, and SEO teams.",
  '/terms-of-service':
    "The Alli AI terms of use, including the terms for our text message programs.",
  '/thank-you':
    "You are in. Check your inbox for the one-click link to set up your Alli AI preview platform, or book a 15-minute launch session.",
  '/thank-you-demo':
    "Thank you for your interest in Alli AI. Pick a time for your demo call, and see how Alli AI automates SEO and AI search visibility.",
  '/wordpress-plugin':
    "The Alli AI Visibility Engine plugin for WordPress serves pre-rendered HTML to GPTBot, ClaudeBot, PerplexityBot, and 50+ AI crawlers.",
};

const res = await fetch(`${SITE}/wp-json/wp/v2/pages?per_page=100&_fields=link`);
if (!res.ok) throw new Error(`pages: HTTP ${res.status}`);
const paths = (await res.json())
  .map((p) => new URL(p.link).pathname.replace(/\/$/, '') || '/')
  .filter((p) => !SKIP.has(p) && !existsSync(`src/pages${p}.astro`))
  .filter((p) => process.argv.length < 3 || process.argv.includes(p));

async function replaceAsync(s, re, fn) {
  const parts = await Promise.all(Array.from(s.matchAll(re), (m) => fn(...m)));
  let i = 0;
  return s.replace(re, () => parts[i++]);
}

// Splits top-level CSS into [prelude, {body}] pairs, with brace matching.
function cssBlocks(css) {
  const out = [];
  for (let i = 0, j; (j = css.indexOf('{', i)) >= 0; ) {
    let depth = 1, k = j + 1;
    for (; depth && k < css.length; k++) depth += css[k] === '{' ? 1 : css[k] === '}' ? -1 : 0;
    out.push([css.slice(i, j).trim(), css.slice(j, k)]);
    i = k;
  }
  return out;
}

// Wraps CSS in @scope. `scope` is the scope root selector ('' = the <style> element's parent).
// Selectors for the page (html, body, :root, and `root`, such as the kit class) now mean the
// scope root. @keyframes, @property, @font-face, and @import cannot be scoped and stay global.
// Rules that match `drop` are left out, or with `hoist`, kept unscoped.
function scopeCss(css, { scope = '', root = '', drop, hoist = false } = {}) {
  const global = [], scoped = [];
  for (const [pre, body] of cssBlocks(css.replace(/\/\*[\s\S]*?\*\//g, ''))) {
    if (/^@(-webkit-)?(keyframes|property|font-face|import|charset)/.test(pre)) global.push(`${pre} ${body}`);
    else if (drop?.test(pre)) { if (hoist) global.push(`${pre} ${body}`); }
    else scoped.push(`${pre} ${body}`);
  }
  global.sort((a, b) => /^@(import|charset)/.test(b) - /^@(import|charset)/.test(a)); // @import must come first
  const page = new RegExp(`(^|[{},]\\s*)(?:html\\s+body|html|body|:root${root ? `|${root}` : ''})(?=[\\s,{:.\\[>~+)]|$)`, 'gm');
  return `${global.join('\n')}\n@scope${scope ? ` (${scope})` : ''} {\n${scoped.join('\n').replace(page, '$1:scope')}\n}`;
}

// Strips what must not be copied from custom code: font links that Base.astro already loads,
// body <meta> and <title> tags (they would confuse search engines), and the bot-challenge
// script that the live Cloudflare zone injects into some embeds.
function tidy(box) {
  for (const el of Array.from(box.querySelectorAll('link[href*="fonts.g"]'))) {
    if (/family=Inter[:&]|^https:\/\/fonts\.g[a-z]+\.com\/?$/.test(el.getAttribute('href'))) el.remove();
  }
  for (const el of Array.from(box.querySelectorAll('meta, title'))) el.remove();
  for (const el of Array.from(box.querySelectorAll('script'))) if (el.textContent.includes('__CF$cv$params')) el.remove();
  // The HubSpot loader is deferred, but the inline hbspt.forms.create() after it runs at once
  // and fails. Load it in order instead.
  for (const el of Array.from(box.querySelectorAll('script[src*="hsforms.net"]'))) { el.removeAttribute('defer'); el.removeAttribute('async'); }
}
const takeCss = (box) => Array.from(box.querySelectorAll('style')).map((st) => { st.remove(); return st.textContent; }).join('\n');

// An embed page's widget: custom code written as a whole page. Its CSS styles html, body, h1,
// .wrap, and so on, so a prelude-less @scope limits it to the .embed div. Rules for the
// Elementor wrappers are dropped (there are none here). A canvas page is only its embed, as
// on WordPress, so its CSS stays unscoped: it styles the body and hides the chat widgets.
function embed(box, canvas) {
  tidy(box);
  const css = takeCss(box);
  const style = !css.trim() ? '' : canvas ? `<style>${css.trim()}</style>`
    : `<style>${scopeCss(css, { drop: /\.elementor|\.e-con|\.wp-|\.entry-content|\.site-main|\.page-content|#content\b/ })}</style>`;
  // jQuery is not loaded on embed pages, so its ready() becomes a load listener.
  const html = localize(box.innerHTML).replace(/jQuery\(document\)\.ready\(/g, "window.addEventListener('load', ").trim();
  return `<div class="embed">${style}${html}</div>`;
}

// Copies a WordPress stylesheet to the same path under public/, scoped to the kit wrapper.
// Files it points to with url() (fonts, icons, backgrounds) are downloaded too.
const files = new Set();
const cssDone = new Set();
async function portCss(href, kit) {
  const url = new URL(href, SITE);
  if (cssDone.has(url.pathname)) return url.pathname;
  cssDone.add(url.pathname);
  const r = await get(url);
  if (!r.ok) throw new Error(`${url.pathname}: HTTP ${r.status}`);
  const css = await r.text();
  await saveCss(url.pathname, css, kit, url);
  return url.pathname;
}
async function saveCss(path, css, kit, base = new URL(path, SITE)) {
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+?)['"]?\s*\)/g)) {
    if (m[1].startsWith('data:') || m[1].startsWith('#')) continue;
    const a = new URL(m[1].replace(/&amp;/g, '&'), base);
    if (/(^|\.)alliai\.com$/.test(a.hostname)) files.add(a.pathname);
  }
  const out = `/* Copied from ${SITE}${path} by scripts/import-pages.mjs, scoped to the Elementor kit wrapper. */\n`
    + scopeCss(localize(css), { scope: `.${kit}`, root: `\\.${kit}` });
  await mkdir(dirname(join('public', path)), { recursive: true });
  await writeFile(join('public', path), out);
}

// A native Elementor page: its markup as it is, plus its stylesheets.
async function native(doc, root) {
  const kit = Array.from(doc.body.classList).find((c) => /^elementor-kit-\d+$/.test(c));
  const css = [];
  // The site header and footer are Elementor templates on WordPress. Astro has its own.
  const chrome = new Set(Array.from(doc.querySelectorAll('[data-elementor-type="header"], [data-elementor-type="footer"]'))
    .map((el) => `elementor-post-${el.getAttribute('data-elementor-id')}-css`));
  for (const link of Array.from(doc.querySelectorAll('link[rel="stylesheet"][id]'))) {
    if (SKIP_CSS.test(link.id) || chrome.has(link.id)) continue;
    const href = link.getAttribute('href');
    if (new URL(href, SITE).hostname.endsWith('alliai.com')) css.push(await portCss(href, kit));
  }
  // The head's inline styles are the same on every page: one shared file, named by its content.
  const head = HEAD_CSS.map((id) => doc.getElementById(id)?.textContent ?? '').join('\n');
  const file = `/wp-content/uploads/elementor/css/inline-${createHash('sha1').update(head).digest('hex').slice(0, 8)}.css`;
  if (!cssDone.has(file)) { cssDone.add(file); await saveCss(file, head, kit); }
  css.push(file);
  css.push('/elementor-static.css');

  // Custom code inside the page (HTML widgets, raw HTML in a text editor) keeps its scripts.
  // Its CSS targets the Elementor elements around it, so it is scoped to the kit wrapper.
  let jquery = false;
  for (const w of Array.from(root.querySelectorAll('[data-widget_type^="html."], [data-widget_type^="text-editor."]'))) {
    const box = w.querySelector('.elementor-widget-container') ?? w;
    if (!box.querySelector('style, script')) continue;
    tidy(box);
    const own = takeCss(box);
    if (own.trim()) box.insertAdjacentHTML('afterbegin', `<style>${scopeCss(own, { scope: `.${kit}`, root: `\\.${kit}` })}</style>`);
    if (Array.from(box.querySelectorAll('script')).some((s) => /jQuery|\$\(/.test(s.textContent))) jquery = true;
  }
  // Elementor's JavaScript is not loaded. What it did, done once here:
  // Entrance animations start hidden and never play. Show the elements.
  for (const el of Array.from(root.querySelectorAll('.elementor-invisible'))) el.classList.remove('elementor-invisible');
  // Toggles (FAQ) open with <details>. The heading stays a heading inside <summary>.
  for (const item of Array.from(root.querySelectorAll('.elementor-toggle-item'))) {
    const d = doc.createElement('details');
    d.className = item.className;
    for (const el of Array.from(item.childNodes)) d.appendChild(el);
    const title = d.querySelector('.elementor-tab-title');
    if (title) { const s = doc.createElement('summary'); title.replaceWith(s); s.appendChild(title); }
    item.replaceWith(d);
  }
  // Videos: Elementor builds the player from data-settings. Build it here.
  for (const w of Array.from(root.querySelectorAll('.elementor-widget-video'))) {
    const s = JSON.parse(w.getAttribute('data-settings') || '{}');
    const yt = (s.youtube_url || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
    const slot = w.querySelector('.elementor-video');
    w.querySelector('.elementor-custom-embed-image-overlay')?.remove();
    if (yt && slot) slot.outerHTML = `<iframe class="elementor-video" src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="${attr(w.querySelector('.elementor-screen-only')?.textContent.trim() || 'Video')}" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  }
  // Happy Addons before/after image slider: the plugin's own jQuery twentytwenty files, started
  // with the widget's settings, as the plugin's script did.
  let compare = '';
  if (root.querySelector('.hajs-image-comparison')) {
    const dir = '/wp-content/plugins/happy-elementor-addons/assets/vendor/twentytwenty/js';
    for (const f of ['jquery.event.move.js', 'jquery.twentytwenty.js']) { files.add(`${dir}/${f}`); compare += `<script src="${dir}/${f}"></script>`; }
    compare += `<script>jQuery(function ($) { $('.hajs-image-comparison').each(function () { var s = $(this).data('happy-settings') || {};
  $(this).twentytwenty({ default_offset_pct: s.default_offset_pct, orientation: s.orientation, before_label: s.before_label, after_label: s.after_label,
    no_overlay: s.no_overlay === 'yes' || s.no_overlay === true, move_slider_on_hover: s.move_handle === 'on_hover', click_to_move: s.move_handle === 'on_click' }); }); });</script>`;
    jquery = true;
  }
  // ponytail: Elementor forms posted to WordPress, which is gone. Until marketing picks a
  // HubSpot form for these, the button sends people to /contact (a working HubSpot form).
  for (const w of Array.from(root.querySelectorAll('.elementor-widget-form'))) {
    const box = w.querySelector('.elementor-widget-container') ?? w;
    const label = box.querySelector('button .elementor-button-text')?.textContent.trim() || 'Contact us';
    box.innerHTML = `<div class="elementor-button-wrapper"><a class="elementor-button" href="/contact"><span class="elementor-button-text">${esc(label)}</span></a></div><!-- FORM -->`;
  }
  // Saved Elementor templates (testimonials, "As Seen On", ...) are shared by many pages on
  // WordPress. Each is written once to src/templates/<id>.html. The page keeps a marker that
  // src/pages/[...path].astro replaces. WordPress sets loading="lazy" by position on the page,
  // so it is set on every image here to keep one copy.
  for (const t of Array.from(root.querySelectorAll('.elementor-widget-template [data-elementor-post-type="elementor_library"]'))) {
    for (const img of Array.from(t.querySelectorAll('img'))) img.setAttribute('loading', 'lazy');
    templates.set(t.getAttribute('data-elementor-id'), localize(t.outerHTML));
    t.replaceWith(doc.createComment(`template:${t.getAttribute('data-elementor-id')}`));
  }
  // The body classes that Elementor CSS depends on (kit, page id) go on the wrapper.
  const classes = Array.from(doc.body.classList).filter((c) => /^elementor-/.test(c)).join(' ');
  const html = `${jquery ? `<script src="${JQUERY}"></script>` : ''}<div class="${classes}">${localize(root.outerHTML)}</div>${compare}`;
  if (jquery) files.add(JQUERY);
  return { html, css };
}

const isEmbed = (w) => /^html\./.test(w.getAttribute('data-widget_type')) || (/^text-editor\./.test(w.getAttribute('data-widget_type')) && w.querySelector('style, script'));
await mkdir(OUT, { recursive: true });
const report = [];
const templates = new Map();
const UPLOAD = /["'(\s,](\/wp-content\/uploads\/[^\s"'()<>?#,]+)/g;

for (const path of paths) {
  const r = await get(SITE + path);
  if (!r.ok || new URL(r.url).pathname.replace(/\/$/, '') !== path) { report.push(`SKIPPED ${path}: HTTP ${r.status} at ${r.url}`); continue; }
  const doc = domino.createDocument(await r.text());
  const canvas = doc.body.classList.contains('page-template-elementor_canvas');
  // Read before the page code is changed: some embeds put meta tags in the body.
  const meta = (sel) => doc.querySelector(sel)?.getAttribute('content') ?? '';
  const description = meta('meta[name="description"]') || meta('meta[property="og:description"]')
    || DESCRIPTIONS[path] || '';
  const noindex = Array.from(doc.querySelectorAll('meta[name="robots"]')).some((m) => /noindex/.test(m.getAttribute('content')));
  let root = doc.querySelector('[data-elementor-type="wp-page"]');
  let html, css;
  if (!root && canvas) {
    // A canvas page with no Elementor data is raw HTML in the body: from its first <link> or
    // <style> up to the WordPress footer scripts, which start at the speculation rules.
    const parts = Array.from(doc.body.children);
    const from = parts.findIndex((el) => /^(LINK|STYLE)$/.test(el.tagName));
    const to = parts.findIndex((el) => el.getAttribute('type') === 'speculationrules');
    if (from >= 0 && to > from) {
      const box = doc.createElement('div');
      for (const el of parts.slice(from, to)) box.appendChild(el);
      html = embed(box, true);
    }
  } else if (root) {
    const widgets = Array.from(root.querySelectorAll('[data-widget_type]')).filter((w) => !w.closest('.elementor-hidden-desktop'));
    if (widgets.length && widgets.every(isEmbed)) {
      html = widgets.map((w) => embed(w.querySelector('.elementor-widget-container') ?? w, canvas)).join('\n');
    } else {
      ({ html, css } = await native(doc, root));
    }
  }
  if (!html) { report.push(`SKIPPED ${path}: no Elementor body`); continue; }
  // The 35 MB original is over the 25 MiB Workers asset limit. The 2026/10 upload is the same video, smaller.
  html = html.replaceAll('/2026/09/IMG_3134.mp4', '/2026/10/IMG_3134-1.mp4');
  // Large inline base64 images become files, so the HTML stays small.
  let n = 0;
  html = await replaceAsync(html, /data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]{20000,})/g, async (_, ext, b64) => {
    const url = `/images/pages/${path.slice(1).replace(/\//g, '--')}-${++n}.${ext === 'jpeg' ? 'jpg' : ext}`;
    await mkdir('public/images/pages', { recursive: true });
    await writeFile(`public${url}`, Buffer.from(b64, 'base64'));
    return url;
  });
  for (const m of html.matchAll(UPLOAD)) files.add(m[1]);
  const image = localize(meta('meta[property="og:image"]'));
  if (image.startsWith('/wp-content/')) files.add(image);
  const data = {
    title: doc.title.trim(),
    description,
    path,
    ...(image && { image }),
    noindex,
    ...(canvas && { canvas }),
    ...(css && { css }),
    html,
  };
  const slug = path.slice(1).replace(/\//g, '--');
  await writeFile(join(OUT, `${slug}.json`), JSON.stringify(data, null, 1) + '\n');
  report.push(`${path}  ${css ? 'native' : 'embed'}  ${Math.round(html.length / 1000)}k${noindex ? '  noindex' : ''}${html.includes('<!-- FORM -->') ? '  ELEMENTOR FORM' : ''}${description ? '' : '  no description'}`);
}
console.log(report.join('\n'));
await mkdir('src/templates', { recursive: true });
for (const [id, html] of templates) {
  await writeFile(`src/templates/${id}.html`, html + '\n');
  for (const m of html.matchAll(UPLOAD)) files.add(m[1]);
}
console.log(`Templates: ${[...templates.keys()].join(', ')}`);

// Download files that are not on disk yet. 8 at a time.
const queue = [...files].filter((p) => !p.endsWith('/2026/09/IMG_3134.mp4')).map((p) => p.replace(/&amp;/g, '&'));
const failed = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let p; (p = queue.shift()); ) {
    const file = join('public', decodeURIComponent(p));
    try { await access(file); continue; } catch {}
    try {
      const r = await get(SITE + p);
      if (!r.ok) { failed.push(`${r.status} ${p}`); continue; }
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, Buffer.from(await r.arrayBuffer()));
    } catch (e) { failed.push(`${e.name} ${p}`); }
  }
}));
console.log(`Files: ${files.size} referenced, ${failed.length} failed.`);
if (failed.length) console.log(failed.join('\n'));
