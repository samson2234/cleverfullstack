#!/usr/bin/env node
// scripts/no-em-dash.js: removes long dashes (—) from the site's visible text, by context:
//   "Repeat Client — United States"        -> "Repeat Client · United States"   (role labels)
//   "FitTrack Mobile — Fitness App"         -> "FitTrack Mobile: Fitness App"    (two short labels)
//   "built to convert — on WordPress"       -> "built to convert, on WordPress"  (inside a sentence)
//   "Full-Stack Platform — Find fight..."   -> "Full-Stack Platform. Find fight..." (next part is a new sentence)
// German strings in i18n.js always take a comma (German capitalises nouns mid-sentence).
// Usage: node scripts/no-em-dash.js [--check]   (--check exits 1 if a public page still has one)
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const DASH = /\s*(?:—|&mdash;|&#8212;)\s*/;

const words = (s) => s.replace(/<[^>]*>/g, ' ').trim().split(/\s+/).filter(Boolean);
// two dashes close together share one match window, so repeat until nothing changes
function fix(text, opts) {
  for (let i = 0; i < 6; i++) { const next = fixOnce(text, opts); if (next === text) return text; text = next; }
  return text;
}
function fixOnce(text, { german = false } = {}) {
  return text.replace(/([^<>"\n]{0,160}?)\s*(—|&mdash;|&#8212;)\s*([^<>"\n]{0,160})/g, (m, left, d, right) => {
    if (/(^|\s)(Repeat Client|Client|Founder|Owner|CEO|Director|Manager)$/.test(left.trim())) return left.replace(/\s+$/, '') + ' · ' + right;
    const lw = words(left.split(/[.!?:•|]\s/).pop() || left), rw = words(right.split(/[.!?,;:]/)[0] || right);
    const short = lw.length && lw.length <= 5 && rw.length && rw.length <= 8 && !/[.!?]/.test(right.slice(0, 60)) && !/\b(and|or|with|to|for|the|a|we|you|it|is)\s*$/i.test(left);
    if (german) return left.replace(/\s+$/, '') + ', ' + right;
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    if (/(^|[\s>"])(Yes|No)$/.test(left)) return left.replace(/\s+$/, '') + '. ' + cap(right);
    if (/depends on scope$/.test(left)) return left.replace(/\s+$/, '') + ': ' + right;
    if (/^(we|you|it|they|this|that's|there|everything)\b/i.test(right) && lw.length >= 4) return left.replace(/\s+$/, '') + '. ' + cap(right);
    if (short && /^[A-Z0-9&]/.test(right)) return left.replace(/\s+$/, '') + ': ' + right;
    if (/^[A-Z]/.test(right) && !/^(I|I'm|I've|I'll|WordPress|Shopify|React|Next\.js|Node\.js|Google|Wix|Squarespace|Webflow|Zoho|Laravel|Stripe|PayPal|Henry|Falope|Clevian|Mike|Vicky|Samson)\b/.test(right)) return left.replace(/\s+$/, '') + '. ' + right;
    return left.replace(/\s+$/, '') + ', ' + right;
  });
}

const check = process.argv.includes('--check');
const SRC = [
  ...fs.readdirSync(path.join(ROOT, 'blog-src')).map((f) => 'blog-src/' + f),
  ...fs.readdirSync(path.join(ROOT, 'landing-src')).map((f) => 'landing-src/' + f),
  'work-src/projects.json', 'chat-widget.js', 'scripts/build-work.js', 'scripts/inject-newsletter.js', 'scripts/i18n-newsletter.js'
];
const PUBLIC = [];
for (const d of ['', 'blog', 'work']) for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith('.html') && !['admin.html', 'badge.html'].includes(f)) PUBLIC.push(path.join(d, f).replace(/\\/g, '/'));
PUBLIC.push('llms.txt', 'blog/feed.xml', 'blog/posts.json');

if (check) {
  const bad = PUBLIC.filter((f) => fs.existsSync(path.join(ROOT, f)) && /—|&mdash;|&#8212;/.test(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/<script>[\s\S]*?<\/script>/g, '')));
  if (bad.length) { console.error('long dashes left in:', bad.join(', ')); process.exit(1); }
  console.log('no long dashes on public pages'); process.exit(0);
}

let n = 0;
function apply(rel, opts) {
  const f = path.join(ROOT, rel); if (!fs.existsSync(f)) return;
  const s = fs.readFileSync(f, 'utf8');
  let out;
  if (rel.startsWith('scripts/')) {
    // generators: only the string literals that build visible text
    out = s.replace(/' — '/g, rel.endsWith('build-work.js') ? "': '" : "', '").replace(/updates — no spam/g, 'updates. No spam')
      .replace(/nouveautés du studio — pas de spam/g, 'nouveautés du studio. Pas de spam');
    out = out.replace(/esc\(p\.client\.title\) \+ ': ' \+ esc\(p\.client\.country\)/, "esc(p.client.title) + ' · ' + esc(p.client.country)");
  } else out = fix(s, opts);
  if (out !== s) { fs.writeFileSync(f, out); n++; }
}
for (const rel of SRC) apply(rel);
for (const rel of PUBLIC) apply(rel);
// i18n.js: English and French by the rules, German always with a comma
{
  const f = path.join(ROOT, 'i18n.js'); const s = fs.readFileSync(f, 'utf8');
  const de = s.indexOf('de:{');
  const out = fix(s.slice(0, de)) + fix(s.slice(de), { german: true });
  if (out !== s) { fs.writeFileSync(f, out); n++; }
}
console.log('no-em-dash: updated', n, 'files');
