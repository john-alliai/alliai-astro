// One-time import of the Elementor pages into src/content/pages/<slug>.json.
// Usage: node scripts/import-pages.mjs
// Re-runnable: it overwrites the pages it imports and downloads missing images. It keeps
// the JSON of a page it skips, so a page that changes template on WordPress does not vanish.
// It skips pages that have a hand-built .astro file in src/pages, and the paths in SKIP.
//
// How it works: it reads the live HTML (as a browser, because bots get a pre-rendered copy
// without scripts), takes the Elementor page body, and turns each widget into plain HTML.
// "HTML" widgets (custom code: forms, calculators, embeds) are kept as they are.
// ponytail: layout is simplified to stacked sections and column grids, and Elementor
// background images are dropped. Rebuild a page by hand as .astro if it needs the full design.
import { mkdir, writeFile, access } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import domino from '@mixmark-io/domino';

const SITE = 'https://www.alliai.com';
const OUT = 'src/content/pages';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
// /blog is the post list. /support redirects to the help center (see public/_redirects).
const SKIP = new Set(['/', '/blog', '/support']);
const UPLOADS = /https?:\/\/(?:www\.)?alliai\.com(\/wp-content\/uploads\/[^\s"'()<>?#,]+)/g;

const localize = (s) => s.replace(/https?:\/\/(?:www\.)?alliai\.com(?=\/|["'])/g, '');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');

const res = await fetch(`${SITE}/wp-json/wp/v2/pages?per_page=100&_fields=link`);
if (!res.ok) throw new Error(`pages: HTTP ${res.status}`);
const paths = (await res.json())
  .map((p) => new URL(p.link).pathname.replace(/\/$/, '') || '/')
  .filter((p) => !SKIP.has(p) && !existsSync(`src/pages${p}.astro`));

const HIDE = '.elementor-hidden-desktop, .swiper-slide-duplicate, .elementor-screen-only, script, style, noscript, svg, button, .swiper-pagination, .elementor-swiper-button';
const BLOCK = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'TABLE', 'FIGURE', 'DIV', 'SECTION', 'DETAILS', 'PRE', 'IMG']);
const KEEP = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'BR', 'BLOCKQUOTE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'FIGURE', 'FIGCAPTION', 'CODE', 'PRE', 'SUP', 'SUB', 'MARK', 'S']);

// Serializes an element tree to clean HTML: no classes, no Elementor wrappers.
function clean(node) {
  if (node.nodeType === 3) return esc(node.parentNode?.closest?.('pre') ? node.data : node.data.replace(/\s+/g, ' '));
  if (node.nodeType !== 1 || node.matches(HIDE)) return '';
  const inner = () => Array.from(node.childNodes).map(clean).join('');
  const tag = node.tagName;
  if (tag === 'IMG') {
    const src = node.getAttribute('data-src') || node.getAttribute('data-lazy-src') || node.getAttribute('src') || '';
    if (!src || src.startsWith('data:')) return '';
    const w = node.getAttribute('width'), h = node.getAttribute('height');
    return `<img src="${attr(localize(src))}" alt="${attr(node.getAttribute('alt') || '')}"${w ? ` width="${w}"` : ''}${h ? ` height="${h}"` : ''} loading="lazy">`;
  }
  if (tag === 'A') {
    const body = inner().trim();
    if (!body) return '';
    const href = node.getAttribute('href');
    const cls = node.classList.contains('elementor-button') ? ' class="btn btn-primary"' : '';
    return href && href !== '#' ? `<a href="${attr(localize(href))}"${cls}>${body}</a>` : body;
  }
  if (tag === 'IFRAME') {
    const src = node.getAttribute('src') || node.getAttribute('data-src') || node.getAttribute('data-lazy-load');
    return src ? `<iframe src="${attr(src)}" title="${attr(node.getAttribute('title') || 'Embedded content')}" loading="lazy" allowfullscreen></iframe>` : '';
  }
  if (tag === 'I') return node.textContent.trim() ? `<em>${inner()}</em>` : '';
  if (KEEP.has(tag)) {
    const body = inner();
    return body.trim() || tag === 'BR' ? (tag === 'BR' ? '<br>' : `<${tag.toLowerCase()}>${body}</${tag.toLowerCase()}>`) : '';
  }
  // div, span, and other wrappers: unwrap. A wrapper with only inline content becomes a paragraph.
  const body = inner().trim();
  if (!body) return '';
  const hasBlock = Array.from(node.querySelectorAll('*')).some((e) => BLOCK.has(e.tagName) && !e.matches(HIDE));
  return tag === 'DIV' && !hasBlock && node.textContent.trim() ? `<p>${body}</p>` : body;
}

async function replaceAsync(s, re, fn) {
  const parts = await Promise.all(Array.from(s.matchAll(re), (m) => fn(...m)));
  let i = 0;
  return s.replace(re, () => parts[i++]);
}

const text = (el, sel) => el.querySelector(sel)?.textContent.trim() ?? '';

function widget(w) {
  const type = w.getAttribute('data-widget_type').replace('.default', '');
  const box = w.querySelector('.elementor-widget-container') ?? w;
  switch (type) {
    case 'spacer': case 'divider': case 'icon': return '';
    case 'template': return kids(box).map(render).join('');
    case 'html': return embed(box);
    // Some funnel pages paste raw HTML (CSS and a HubSpot form) into a text editor widget.
    case 'text-editor': return box.querySelector('style, script') ? embed(box) : clean(box);
    case 'heading': {
      const h = box.querySelector('.elementor-heading-title');
      const tag = /^H[1-6]$/.test(h?.tagName) ? h.tagName.toLowerCase() : 'p';
      return h ? `<${tag}>${Array.from(h.childNodes).map(clean).join('').trim()}</${tag}>` : '';
    }
    case 'button': {
      const a = box.querySelector('a');
      const label = text(box, '.elementor-button-text') || a?.textContent.trim();
      const href = a?.getAttribute('href');
      return label && href && href !== '#' ? `<p class="ctas"><a class="btn btn-primary" href="${attr(localize(href))}">${esc(label)}</a></p>` : '';
    }
    case 'testimonial': {
      const img = box.querySelector('img');
      return `<figure class="card quote"><blockquote>${esc(text(box, '.elementor-testimonial-content'))}</blockquote><figcaption>${img ? clean(img).replace('>', ' width="40" height="40">') : ''}<span><b>${esc(text(box, '.elementor-testimonial-name'))}</b><br>${esc(text(box, '.elementor-testimonial-job'))}</span></figcaption></figure>`;
    }
    case 'toggle':
      return Array.from(box.querySelectorAll('.elementor-toggle-item')).map((t) =>
        `<details><summary>${esc(text(t, '.elementor-toggle-title') || text(t, '.elementor-tab-title'))}</summary>${clean(t.querySelector('.elementor-tab-content'))}</details>`).join('');
    case 'image-gallery':
      return `<div class="gallery">${Array.from(box.querySelectorAll('img')).map(clean).join('')}</div>`;
    case 'video': {
      const s = JSON.parse(w.getAttribute('data-settings') || '{}');
      const yt = (s.youtube_url || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
      if (yt) return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="Video" loading="lazy" allowfullscreen></iframe></div>`;
      const url = s.hosted_url?.url || s.vimeo_url || box.querySelector('video')?.getAttribute('src');
      return url ? `<video src="${attr(localize(url))}" controls preload="none"></video>` : '';
    }
    case 'form': {
      // ponytail: Elementor forms posted to WordPress, which is gone. Until marketing picks a
      // HubSpot form for these, the button sends people to /contact (a working HubSpot form).
      const label = text(box, 'button .elementor-button-text') || 'Contact us';
      return `<p class="ctas"><a class="btn btn-primary" href="/contact">${esc(label)}</a></p><!-- FORM -->`;
    }
    default: return clean(box);
  }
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

// "HTML" widgets are custom code from the page editor (landing pages, forms, calculators).
// They are kept as they are, like the homepage sections. Their CSS was written for one page and
// styles html, body, h1, .wrap, and so on. A prelude-less @scope limits it to the .embed div,
// so it cannot style the header, footer, or other pages. @keyframes, @property, @font-face, and
// @import cannot be scoped and stay global. Rules for Elementor wrappers are dropped.
// A canvas page is only its embed, as on WordPress, so its CSS stays unscoped: it styles the
// page body and hides the chat widgets, as it does on the live site.
let canvasPage = false;
function embed(box) {
  // Base.astro already loads Inter. Links for other font families stay.
  for (const el of Array.from(box.querySelectorAll('link[href*="fonts.g"]'))) {
    if (/family=Inter[:&]|^https:\/\/fonts\.g[a-z]+\.com\/?$/.test(el.getAttribute('href'))) el.remove();
  }
  // A second <title> or meta tag in the body would confuse search engines.
  for (const el of Array.from(box.querySelectorAll('meta, title'))) el.remove();
  // The live Cloudflare zone injects its bot-challenge script into some embeds. It is not page code.
  for (const el of Array.from(box.querySelectorAll('script'))) if (el.textContent.includes('__CF$cv$params')) el.remove();
  let css = '';
  for (const st of Array.from(box.querySelectorAll('style'))) { css += st.textContent + '\n'; st.remove(); }
  const global = [], scoped = [];
  for (const [pre, body] of cssBlocks(css.replace(/\/\*[\s\S]*?\*\//g, ''))) {
    if (/^@(keyframes|-webkit-keyframes|property|font-face|import|charset)/.test(pre)) global.push(`${pre} ${body}`);
    else if (/\.elementor|\.e-con|\.wp-|\.entry-content|\.site-main|\.page-content|#content\b/.test(pre)) continue;
    else scoped.push(`${pre} ${body}`);
  }
  // Page-level selectors now mean the embed box.
  const inner = scoped.join('\n').replace(/(^|[{},]\s*)(?:html\s+body|html|body|:root)(?=[\s,{:.\[>~+]|$)/gm, '$1:scope');
  global.sort((a, b) => /^@(import|charset)/.test(b) - /^@(import|charset)/.test(a)); // @import must come first
  const style = !css.trim() ? '' : canvasPage ? `<style>${css.trim()}</style>` : `<style>${global.join('\n')}\n@scope {\n${inner}\n}</style>`;
  // jQuery is gone, so its ready() becomes a load listener.
  const html = localize(box.innerHTML).replace(/jQuery\(document\)\.ready\(/g, "window.addEventListener('load', ").trim();
  return `<div class="embed">${style}${html}</div>`;
}

const isWidget = (el) => el.hasAttribute('data-widget_type');
const isBox = (el) => el.classList.contains('e-con') || el.classList.contains('elementor-column') || el.classList.contains('elementor-section');
// The nearest widgets and layout boxes under an element.
const kids = (el) => Array.from(el.children).flatMap((c) => (c.matches(HIDE) ? [] : isWidget(c) || isBox(c) ? [c] : kids(c)));

// Classes added in the Elementor editor (custom CSS in HTML widgets targets them).
const custom = (el) => Array.from(el.classList).filter((c) => !/^(elementor|e-|e_|ha-|animated|swiper|has-|fadeIn)/.test(c)).join(' ');
const wrapCustom = (el, html) => (html && custom(el) ? `<div class="${attr(custom(el))}">${html}</div>` : html);

function render(el) {
  if (el.matches(HIDE)) return '';
  if (isWidget(el)) return wrapCustom(el, widget(el));
  return wrapCustom(el, layout(el));
}

function layout(el) {
  const parts = kids(el);
  const boxes = parts.filter(isBox);
  const html = parts.map(render).filter((s) => s.trim());
  if (boxes.length >= 2 && boxes.length === parts.length && html.length >= 2) {
    return `<div class="cols">${html.map((h) => `<div>${h}</div>`).join('')}</div>`;
  }
  return html.join('\n');
}

const images = new Set();
await mkdir(OUT, { recursive: true });
const report = [];

for (const path of paths) {
  const r = await fetch(SITE + path, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60_000) });
  if (!r.ok || new URL(r.url).pathname.replace(/\/$/, '') !== path) { report.push(`SKIPPED ${path}: HTTP ${r.status} at ${r.url}`); continue; }
  const doc = domino.createDocument(await r.text());
  const canvas = doc.body.classList.contains('page-template-elementor_canvas');
  canvasPage = canvas;
  let root = doc.querySelector('[data-elementor-type="wp-page"]');
  if (!root && canvas) {
    // A canvas page with no Elementor data is raw HTML in the body: from its first <link> or
    // <style> up to the WordPress footer scripts, which start at the speculation rules.
    const parts = Array.from(doc.body.children);
    const from = parts.findIndex((el) => /^(LINK|STYLE)$/.test(el.tagName));
    const to = parts.findIndex((el) => el.getAttribute('type') === 'speculationrules');
    if (from >= 0 && to > from) {
      root = doc.createElement('div');
      const w = root.appendChild(doc.createElement('div'));
      w.setAttribute('data-widget_type', 'html.default');
      for (const el of parts.slice(from, to)) w.appendChild(el);
    }
  }
  if (!root) { report.push(`SKIPPED ${path}: no Elementor body`); continue; }
  // Read before render(): embed() removes meta tags that some embeds put in the body.
  const meta = (sel) => doc.querySelector(sel)?.getAttribute('content') ?? '';
  const description = meta('meta[name="description"]') || meta('meta[property="og:description"]');
  const noindex = Array.from(doc.querySelectorAll('meta[name="robots"]')).some((m) => /noindex/.test(m.getAttribute('content')));
  // Each top-level box becomes one section. A box that holds only custom-code widgets is
  // full width, as on the live site.
  const onlyEmbeds = (el) => Array.from(el.querySelectorAll('[data-widget_type]')).every((w) => w.matches(HIDE) || /^html\./.test(w.getAttribute('data-widget_type')) || (/^text-editor\./.test(w.getAttribute('data-widget_type')) && w.querySelector('style, script')));
  let html = kids(root).map((el) => { const h = render(el).trim(); return !h ? '' : onlyEmbeds(el) ? h : `<section class="wrap block">${h}</section>`; }).filter(Boolean).join('\n');
  html = html.replace(/<p>\s*<\/p>/g, '');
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
  for (const m of html.matchAll(UPLOADS)) images.add(m[1]);
  for (const m of html.matchAll(/["'(\s](\/wp-content\/uploads\/[^\s"'()<>?#,]+)/g)) images.add(m[1]);
  const image = localize(meta('meta[property="og:image"]'));
  if (image.startsWith('/wp-content/')) images.add(image);
  const data = {
    title: doc.title.trim(),
    description,
    path,
    ...(image && { image }),
    noindex,
    ...(canvas && { canvas }),
    html,
  };
  const slug = path.slice(1).replace(/\//g, '--');
  await writeFile(join(OUT, `${slug}.json`), JSON.stringify(data, null, 1) + '\n');
  report.push(`${path}  ${Math.round(html.length / 1000)}k${data.noindex ? '  noindex' : ''}${html.includes('<!-- FORM -->') ? '  ELEMENTOR FORM' : ''}${data.description ? '' : '  no description'}`);
}
console.log(report.join("\n"));

// Download images that are not on disk yet. 8 at a time.
const queue = [...images].filter((p) => !p.endsWith('/2026/09/IMG_3134.mp4')).map((p) => p.replace(/&amp;/g, '&'));
const failed = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let p; (p = queue.shift()); ) {
    const file = join('public', decodeURIComponent(p));
    try { await access(file); continue; } catch {}
    try {
      const r = await fetch(SITE + p, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30_000) });
      if (!r.ok) { failed.push(`${r.status} ${p}`); continue; }
      const body = Buffer.from(await r.arrayBuffer());
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, body);
    } catch (e) { failed.push(`${e.name} ${p}`); }
  }
}));
console.log(`Images: ${images.size} referenced, ${failed.length} failed.`);
if (failed.length) console.log(failed.join('\n'));
