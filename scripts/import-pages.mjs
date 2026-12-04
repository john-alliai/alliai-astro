// One-time import of the Elementor pages into src/content/pages/<slug>.json.
// Usage: node scripts/import-pages.mjs
// Re-runnable: it overwrites src/content/pages and downloads missing images.
// It skips pages that have a hand-built .astro file in src/pages, and the paths in SKIP.
//
// How it works: it reads the live HTML (as a browser, because bots get a pre-rendered copy
// without scripts), takes the Elementor page body, and turns each widget into plain HTML.
// "HTML" widgets (custom code: forms, calculators, embeds) are kept as they are.
// ponytail: layout is simplified to stacked sections and column grids, and Elementor
// background images are dropped. Rebuild a page by hand as .astro if it needs the full design.
import { mkdir, writeFile, rm, access } from 'node:fs/promises';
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
    case 'html':
      // Custom code from the page editor. jQuery is gone, so its ready() becomes a load listener.
      return `<div class="raw">${localize(box.innerHTML).replace(/jQuery\(document\)\.ready\(/g, "window.addEventListener('load', ")}</div>`;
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
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const report = [];

for (const path of paths) {
  const r = await fetch(SITE + path, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60_000) });
  if (!r.ok || new URL(r.url).pathname.replace(/\/$/, '') !== path) { report.push(`SKIPPED ${path}: HTTP ${r.status} at ${r.url}`); continue; }
  const doc = domino.createDocument(await r.text());
  const root = doc.querySelector('[data-elementor-type="wp-page"]');
  if (!root) { report.push(`SKIPPED ${path}: no Elementor body`); continue; }
  const meta = (sel) => doc.querySelector(sel)?.getAttribute('content') ?? '';
  // Each top-level box becomes one section.
  let html = kids(root).map((el) => { const h = render(el).trim(); return h ? `<section class="wrap block">${h}</section>` : ''; }).filter(Boolean).join('\n');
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
    description: meta('meta[name="description"]') || meta('meta[property="og:description"]'),
    path,
    ...(image && { image }),
    noindex: Array.from(doc.querySelectorAll('meta[name="robots"]')).some((m) => /noindex/.test(m.getAttribute('content'))),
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
