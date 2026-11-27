// One-time import of WordPress posts and categories into Astro content.
// Usage: node scripts/import-wordpress.mjs
// Re-runnable: it overwrites src/content/posts, src/data/categories.json,
// and downloads missing images into public/wp-content/uploads.
// ponytail: Elementor pages are NOT imported. Their markup depends on Elementor CSS/JS.
// Rebuild them by hand as .astro pages (list in MIGRATION.md).
import { mkdir, writeFile, rm, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const SITE = 'https://www.alliai.com';
const API = `${SITE}/wp-json/wp/v2`;
const POSTS_DIR = 'src/content/posts';
const UPLOADS = /https?:\/\/(?:www\.)?alliai\.com(\/wp-content\/uploads\/[^\s"'()<>?#]+)/g;

async function getAll(type, fields) {
  const out = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`${API}/${type}?per_page=100&page=${page}&_fields=${fields}`);
    if (res.status === 400) break; // past the last page
    if (!res.ok) throw new Error(`${type} page ${page}: HTTP ${res.status}`);
    const batch = await res.json();
    out.push(...batch);
    if (page >= Number(res.headers.get('x-wp-totalpages'))) break;
  }
  return out;
}

const decode = (s) =>
  s.replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&hellip;/g, '…')
    .replace(/\s+/g, ' ').trim();

// Internal absolute links become root-relative. External links stay.
const localize = (html) => html.replace(/https?:\/\/(?:www\.)?alliai\.com(?=\/|["'])/g, '');

const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' });
td.use(gfm);
td.keep(['iframe', 'video', 'audio', 'figure']);

const images = new Set();
const collect = (s) => { for (const m of s.matchAll(UPLOADS)) images.add(m[1]); };

console.log('Fetching categories…');
const cats = await getAll('categories', 'id,slug,name,link,parent,description');
const catById = new Map(cats.map((c) => [c.id, c]));
await mkdir('src/data', { recursive: true });
await writeFile('src/data/categories.json', JSON.stringify(cats.map((c) => ({
  slug: c.slug, name: decode(c.name), path: new URL(c.link).pathname.replace(/\/$/, ''),
  description: decode(c.description || ''),
})), null, 2) + '\n');

console.log('Fetching posts…');
const posts = await getAll('posts', 'id,slug,link,date,modified,title,excerpt,content,categories,featured_media,status');

const mediaIds = [...new Set(posts.map((p) => p.featured_media).filter(Boolean))];
const media = new Map();
for (let i = 0; i < mediaIds.length; i += 100) {
  const ids = mediaIds.slice(i, i + 100).join(',');
  const res = await fetch(`${API}/media?per_page=100&include=${ids}&_fields=id,source_url,alt_text`);
  if (!res.ok) throw new Error(`media: HTTP ${res.status}`);
  for (const m of await res.json()) media.set(m.id, m);
}

await rm(POSTS_DIR, { recursive: true, force: true });
await mkdir(POSTS_DIR, { recursive: true });

for (const p of posts) {
  const html = p.content.rendered;
  collect(html);
  const img = media.get(p.featured_media);
  if (img) collect(img.source_url);
  const fm = {
    title: decode(p.title.rendered),
    description: decode(p.excerpt.rendered),
    path: new URL(p.link).pathname.replace(/\/$/, ''),
    date: p.date,
    modified: p.modified,
    categories: p.categories.map((id) => catById.get(id)?.slug).filter(Boolean),
    ...(img && { image: localize(img.source_url), imageAlt: img.alt_text || '' }),
  };
  // JSON strings are valid YAML scalars, so this needs no YAML library.
  const yaml = Object.entries(fm).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n');
  await writeFile(join(POSTS_DIR, `${p.slug}.md`), `---\n${yaml}\n---\n\n${td.turndown(localize(html))}\n`);
}
console.log(`Wrote ${posts.length} posts.`);

// Download images that are not on disk yet. 8 at a time.
const queue = [...images];
let done = 0, failed = [];
async function worker() {
  for (let path; (path = queue.shift()); ) {
    const file = join('public', decodeURIComponent(path));
    try { await access(file); done++; continue; } catch {}
    const res = await fetch(SITE + path);
    if (!res.ok) { failed.push(`${res.status} ${path}`); continue; }
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
    done++;
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`Images: ${done} on disk, ${failed.length} failed.`);
if (failed.length) console.log(failed.join('\n'));
