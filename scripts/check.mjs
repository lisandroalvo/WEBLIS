// Static checks with no dependencies: internal links & assets, anchors, image alts, headings, secrets.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = ['index.html', 'mediary-case-study.html', ...fs.readdirSync(path.join(root, 'work')).map((f) => `work/${f}`)];
const errors = [];
const warn = [];

const ids = new Map();
for (const page of pages) {
  const src = fs.readFileSync(path.join(root, page), 'utf8');
  ids.set(page, new Set([...src.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
}

for (const page of pages) {
  const src = fs.readFileSync(path.join(root, page), 'utf8');
  const dir = path.dirname(page);

  for (const [, attr, value] of src.matchAll(/\s(href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|tel:|data:|javascript:)/.test(value)) continue;
    const [file, hash] = value.split('#');
    const target = file ? path.normalize(path.join(dir, decodeURI(file))) : page;
    if (file && !fs.existsSync(path.join(root, target))) errors.push(`${page}: missing ${attr} → ${value}`);
    else if (hash && target.endsWith('.html') && !ids.get(target)?.has(hash)) errors.push(`${page}: missing anchor → ${value}`);
  }

  for (const [tag] of src.matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(tag)) errors.push(`${page}: <img> without alt → ${tag.slice(0, 80)}`);
  for (const [tag] of src.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) if (!/rel="[^"]*noopener/.test(tag)) warn.push(`${page}: target=_blank without rel=noopener → ${tag.slice(0, 90)}`);

  const h1 = (src.match(/<h1\b/g) || []).length;
  if (h1 !== 1) errors.push(`${page}: expected exactly one <h1>, found ${h1}`);

  const dupes = [...src.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]).filter((id, i, all) => all.indexOf(id) !== i);
  if (dupes.length) errors.push(`${page}: duplicate ids → ${[...new Set(dupes)].join(', ')}`);
}

// Secret patterns across tracked text sources
const secretPatterns = [/sk-ant-[A-Za-z0-9_-]{10,}/, /sk-[A-Za-z0-9]{32,}/, /eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, /figd_[A-Za-z0-9_-]{20,}/, /ghp_[A-Za-z0-9]{30,}/, /service_role/i, /SUPABASE_SERVICE/];
const scan = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) scan(full);
    else if (/\.(html|css|js|mjs|json|md|toml|txt|xml)$/.test(entry.name) && entry.name !== 'check.mjs') {
      const text = fs.readFileSync(full, 'utf8');
      for (const re of secretPatterns) if (re.test(text)) errors.push(`possible secret (${re}) in ${path.relative(root, full)}`);
    }
  }
};
scan(root);
if (fs.readdirSync(root).some((f) => /^\.env/.test(f) && f !== '.env.example')) errors.push('a .env file exists in the project root');

warn.forEach((w) => console.warn('warn:', w));
if (errors.length) {
  errors.forEach((e) => console.error('error:', e));
  console.error(`\n${errors.length} error(s)`);
  process.exit(1);
}
console.log(`check passed: ${pages.length} pages, links, anchors, alts, headings, ids, secrets`);
