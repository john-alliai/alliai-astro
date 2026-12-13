// Runs after `npm run build` (postbuild). Fails the build, and so the deploy,
// if any post, category, or page URL from WordPress has no HTML file in dist/.
import { readdir, readFile, access } from 'node:fs/promises';

const cats = JSON.parse(await readFile('src/data/categories.json', 'utf8'));
const paths = cats.map((c) => c.path);
for (const f of await readdir('src/content/posts')) {
  const m = (await readFile(`src/content/posts/${f}`, 'utf8')).match(/^path: "(.+)"$/m);
  if (!m) throw new Error(`${f}: no path in frontmatter`);
  paths.push(m[1]);
}
// Every WordPress page (Elementor) at the time of the migration. Rebuilt pages must keep these paths.
paths.push(...(await readFile('scripts/wordpress-pages.txt', 'utf8')).split('\n').filter(Boolean));
// Hand-built pages. dist/index.html is the home page.
paths.push('/index', '/blog', '/404');
// Categories with zero posts have no page on WordPress either.
const empty = new Set(['/new']);
const missing = [];
for (const p of paths) {
  if (empty.has(p)) continue;
  try { await access(`dist${p}.html`); } catch { missing.push(p); }
}
if (missing.length) {
  console.error(`Missing ${missing.length} URL(s):\n${missing.join('\n')}`);
  process.exit(1);
}
console.log(`URL check: all ${paths.length - empty.size} WordPress URLs built.`);

// Canonical tags must be the public URL: no .html, no trailing slash (except the home page).
{
  const { readFileSync } = await import('node:fs');
  const bad = ['index', 'about', 'pricing', 'blog'].filter((f) => !/<link rel="canonical" href="https:\/\/www\.alliai\.com\/(?:[a-z-]+[a-z])?">/.test(readFileSync(`dist/${f}.html`, 'utf8')));
  if (bad.length) { console.error(`Canonical check failed: ${bad.join(', ')}`); process.exit(1); }
  console.log('Canonical check: OK.');
}

// Every page needs a meta description (SEO).
{
  const { readFileSync } = await import('node:fs');
  const bad = paths.filter((p) => !empty.has(p) && !/<meta name="description" content="[^"]/.test(readFileSync(`dist${p}.html`, 'utf8')));
  if (bad.length) { console.error(`Description check failed:\n${bad.join('\n')}`); process.exit(1); }
  console.log('Description check: OK.');
}
