// NFR: technical SEO can never silently break. Every indexable page is checked for the signals Google reads
// (one H1, unique title and description, self-canonical, consistent og:url/hreflang, valid structured data that
// tells the truth), and the sitemap, redirects, IndexNow key and deploy exclusions are checked against the pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://cleverstack.dev';
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const SKIP = ['node_modules', 'vendor', 'scripts', 'tests', 'docs', 'api', 'lib', 'images', 'blog-src', 'work-src', 'landing-src'];
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.') || SKIP.includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) files.push(path.relative(root, p).replace(/\\/g, '/'));
  }
})(root);
const pages = files.map((rel) => {
  const html = read(rel);
  const get = (re) => ((html.match(re) || [])[1] || '').replace(/&amp;/g, '&');
  return { rel, html, robots: get(/<meta name="robots" content="([^"]*)"/), canonical: get(/<link rel="canonical" href="([^"]*)"/),
    title: get(/<title>([^<]*)<\/title>/), desc: get(/<meta name="description" content="([^"]*)"/), ogUrl: get(/<meta property="og:url" content="([^"]*)"/) };
});
const indexable = pages.filter((p) => /\bindex\b/.test(p.robots) && !/noindex/.test(p.robots));
const own = (rel) => SITE + (rel === 'index.html' ? '/' : rel === 'blog/index.html' ? '/blog' : '/' + rel.replace(/\.html$/, ''));
const ld = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const types = (j) => [].concat(j['@type'] || []).concat((j['@graph'] || []).flatMap((g) => [].concat(g['@type'] || [])));

test('enough indexable pages, each pointing at itself: canonical, og:url and hreflang agree', () => {
  assert.ok(indexable.length >= 50, 'only ' + indexable.length + ' indexable pages');
  for (const p of indexable) {
    assert.equal(p.canonical, own(p.rel), p.rel + ': canonical');
    assert.equal(p.ogUrl, p.canonical, p.rel + ': og:url');
    for (const m of p.html.matchAll(/<link rel="alternate" hreflang="(en|x-default)" href="([^"]*)"/g)) {
      if (!/^web-development-/.test(p.rel)) assert.equal(m[2], p.canonical, p.rel + ': hreflang ' + m[1]);
    }
  }
});

test('no French hreflang: the server only sends English HTML (Option A in docs/SEO-PLAN.md)', () => {
  for (const p of pages) assert.ok(!/hreflang="fr"/.test(p.html), p.rel);
});

test('one H1, a unique title and a unique, useful meta description on every indexable page', () => {
  const titles = new Map(), descs = new Map();
  for (const p of indexable) {
    assert.equal((p.html.match(/<h1[ >]/g) || []).length, 1, p.rel + ': H1 count');
    assert.ok(p.title.length >= 15 && p.title.length <= 110, p.rel + ': title length ' + p.title.length);
    assert.ok(p.desc.length >= 70 && p.desc.length <= 175, p.rel + ': description length ' + p.desc.length);
    assert.ok(!titles.has(p.title), p.rel + ': same title as ' + titles.get(p.title)); titles.set(p.title, p.rel);
    assert.ok(!descs.has(p.desc), p.rel + ': same description as ' + descs.get(p.desc)); descs.set(p.desc, p.rel);
  }
});

test('structured data is valid JSON, truthful and has breadcrumbs', () => {
  for (const p of pages) {
    let blocks; try { blocks = ld(p.html); } catch (e) { assert.fail(p.rel + ': invalid JSON-LD: ' + e.message); }
    const all = blocks.flatMap(types);
    if (p.rel !== '404.html') assert.ok(!all.includes('ErrorPage'), p.rel + ': marked as an error page');
    for (const b of blocks) {
      assert.ok(!JSON.stringify(b).includes(SITE + '/404"') || p.rel === '404.html', p.rel + ': structured data points at /404');
      // remote, worldwide team: no office address and no phone in search results; email is the contact
      assert.ok(!/"address"\s*:|"telephone"\s*:/.test(JSON.stringify(b)), p.rel + ': structured data has an address or phone');
    }
    if (indexable.includes(p) && p.rel !== 'index.html') assert.ok(all.includes('BreadcrumbList'), p.rel + ': no BreadcrumbList');
  }
  const org = ld(read('index.html')).find((b) => b['@id'] === SITE + '/#organization');
  assert.ok(org && types(org).includes('ProfessionalService') && types(org).includes('Organization'), 'homepage organization');
  for (const c of ['United States', 'United Kingdom', 'Germany', 'Canada']) assert.ok(org.areaServed.some((a) => a.name === c), 'areaServed ' + c);
  assert.ok(!JSON.stringify(org.sameAs || []).includes('wwwclutch') && !JSON.stringify(org.sameAs || []).includes('goodfirms'), 'sameAs only lists profiles that exist');
});

test('no links or schema claim social profiles that are not ours', () => {
  // these handles belong to someone else or do not exist (confirmed by the owner, 27 Oct 2026)
  const notOurs = /linkedin\.com\/company\/cleverstack(?!-dev)|(?:twitter|x)\.com\/cleverstack(?!dev)|goodfirms\.co\/company\/cleverstack|clutch\.co\/profile\/cleverstack/i;
  for (const p of pages) assert.ok(!notOurs.test(p.html), p.rel + ': ' + (p.html.match(notOurs) || [])[0]);
});

test('sitemap.xml lists exactly the indexable pages and is up to date', () => {
  const sm = read('sitemap.xml');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual([...locs].sort(), indexable.map((p) => p.canonical).sort());
  assert.ok(/xmlns:image=/.test(sm) && /<image:loc>/.test(sm), 'image sitemap entries');
  for (const m of sm.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) assert.match(m[1], /^\d{4}-\d{2}-\d{2}$/);
  execFileSync(process.execPath, [path.join(root, 'scripts/build-sitemap.js'), '--check'], { cwd: root, stdio: 'pipe' });
  const robots = read('robots.txt');
  assert.ok(robots.includes('Sitemap: ' + SITE + '/sitemap.xml'));
  for (const line of robots.split('\n').filter((l) => /^Disallow:/.test(l))) {
    const pathRule = line.replace('Disallow:', '').trim();
    for (const p of indexable) assert.ok(!new URL(p.canonical).pathname.startsWith(pathRule) || pathRule === '', p.rel + ' blocked by ' + line);
  }
});

test('portfolio: one indexable page per project, old ?id= links 301 to it, nothing links to the old URL', () => {
  const projects = JSON.parse(read('work-src/projects.json'));
  const cfg = JSON.parse(read('vercel.json'));
  for (const p of projects) {
    assert.ok(fs.existsSync(path.join(root, 'work', p.slug + '.html')), p.slug + ': page missing');
    for (const src of ['/portfolio-detail', '/portfolio-detail.html']) {
      const r = cfg.redirects.find((x) => x.source === src && x.has && x.has[0].key === 'id' && x.has[0].value === p.id);
      assert.ok(r && r.destination === '/work/' + p.slug && r.statusCode === 301, src + '?id=' + p.id + ' redirect');
    }
  }
  assert.equal(fs.readdirSync(path.join(root, 'work')).filter((f) => f.endsWith('.html')).length, projects.length, 'stale pages in /work');
  for (const p of pages) if (p.rel !== 'portfolio-detail.html') assert.ok(!/portfolio-detail(\.html)?\?id=/.test(p.html), p.rel + ': links to portfolio-detail?id=');
  assert.match(read('portfolio-detail.html'), /<meta name="robots" content="noindex/);
});

test('every blog post links to a case study and to the services page', () => {
  for (const p of JSON.parse(read('blog/posts.json'))) {
    const html = read('blog/' + p.id + '.html');
    assert.match(html, /class="work-links"[\s\S]*?href="\/work\/[a-z0-9-]+"/, p.id + ': case study link');
    assert.ok(html.includes('href="../services.html"'), p.id + ': services link');
  }
});

test('IndexNow key file is valid; internal files are not deployed or served', () => {
  const key = fs.readdirSync(root).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  assert.equal(key.length, 1, 'exactly one IndexNow key file');
  assert.equal(read(key[0]).trim(), key[0].slice(0, -4));
  const ignore = read('.vercelignore').split(/\r?\n/);
  for (const d of ['docs/', 'tests/', 'scripts/', 'blog-src/', 'work-src/']) assert.ok(ignore.includes(d), '.vercelignore misses ' + d);
  for (const d of ['api/', 'lib/', 'blog/', 'work/', 'images/', 'vendor/']) assert.ok(!ignore.includes(d), '.vercelignore must not exclude ' + d);
  const cfg = JSON.parse(read('vercel.json'));
  assert.ok(cfg.redirects.some((r) => r.source === '/lib/:path*'), 'lib/ is not blocked from direct requests');
});

test('Core Web Vitals guards: no full-screen preloader, theme set before first paint, on-screen content not hidden', () => {
  for (const p of pages.filter((x) => /script\.js\?v=/.test(x.html))) {
    assert.ok(!p.html.includes('<div class="page-preloader">'), p.rel + ': preloader is back');
    assert.ok(p.html.indexOf('theme before first paint') > -1 && p.html.indexOf('theme before first paint') < p.html.indexOf('</head>'), p.rel + ': theme not set in <head>');
    const hero = (p.html.match(/<main id="main">\s*<section class="(?:hero|page-hero|post-hero|pd-hero)[^"]*"[\s\S]*?<\/section>/) || [''])[0];
    assert.ok(!/class="[^"]*\breveal(-left|-right|-scale)?\b/.test(hero), p.rel + ': hero hidden behind a reveal animation');
  }
  assert.ok(!read('script.js').includes('gsap.fromTo(t,{autoAlpha:0,y:26}'), 'script.js re-hides the hero');
});

test('service and industry pages: substantial, honest prices, real case studies, linked from /services', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const SPK = req('../lib/service-packages.cjs'); // the three packages per page (also the CRM seed)
  const src = SPK.applyTiers([...req('../landing-src/services.js'), ...req('../landing-src/hire.js'), ...req('../landing-src/apps.js'), ...req('../landing-src/industries.js'), ...req('../landing-src/locations.js')]);
  assert.ok(src.filter((p) => p.kind === 'service').length >= 8 && src.filter((p) => p.kind === 'industry').length >= 6);
  assert.ok(src.filter((p) => p.kind === 'location').length >= 2, 'Germany and Canada pages');
  // only the package prices published on /services (USD) and /web-development-europe (EUR), plus starting prices the
  // owner confirmed for app and extension work (27 Oct 2026: plugins/extensions $1,000, desktop apps $5,000)
  // and 3 Nov 2026: marketplaces $1,000, n8n automation $500, Lovable/Bolt fixes $300
  const OWNER_CONFIRMED = [300, 500, 1000, 5000];
  const published = { USD: new Set([...read('services.html').matchAll(/"@type": "Offer", "price": "(\d+)"/g)].map((m) => Number(m[1])).concat(OWNER_CONFIRMED)),
    EUR: new Set([...read('web-development-europe.html').matchAll(/€([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')))) };
  const projects = new Set(JSON.parse(read('work-src/projects.json')).map((p) => p.slug));
  const hub = read('services.html');
  for (const p of src) {
    const html = read(p.slug + '.html');
    const main = html.match(/<main[\s\S]*<\/main>/)[0];
    const words = main.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    assert.ok(words >= 1000, p.slug + ': only ' + words + ' words');
    const cur = p.price.currency || 'USD';
    // 24 Dec 2026: pages with packages show their own three prices (lib/service-packages.cjs), each with an Order now
    if (p.tiers) for (const t of p.tiers) assert.ok(main.includes('href="/account?order=' + t.key + '"') && main.includes('$' + t.price.toLocaleString('en-US')), p.slug + ': package ' + t.key);
    else for (const from of [p.price.from, ...(p.packages || []).map((x) => x[1])].filter(Boolean)) assert.ok(published[cur].has(from), p.slug + ': ' + cur + ' ' + from + ' is not a published package price');
    for (const c of p.cases || []) assert.ok(projects.has(c) && main.includes('href="/work/' + c + '"'), p.slug + ': case study ' + c);
    const j = ld(html);
    const svc = j.find((x) => x['@type'] === 'Service');
    assert.equal(svc.provider['@id'], SITE + '/#organization', p.slug + ': provider');
    assert.equal(svc.url, SITE + '/' + p.slug);
    if (p.tiers) assert.equal(svc.offers.lowPrice, p.tiers[0].price);
    else if (p.packages) assert.equal(svc.offers.lowPrice, p.price.from);
    else if (p.price.from) assert.equal(svc.offers.price, String(p.price.from));
    const faq = j.find((x) => x['@type'] === 'FAQPage');
    assert.equal(faq.mainEntity.length, p.faqs.length, p.slug + ': FAQ schema matches the visible FAQ');
    assert.ok(hub.includes('href="/' + p.slug + '"'), p.slug + ': not linked from /services');
    assert.doesNotMatch(main.replace(/<[^>]+>/g, ' '), /\d+(\.\d+)?%/, p.slug + ': percentage claims need a source; keep them off these pages');
  }
});

test('landing pages are up to date with their source (npm run landing)', () => {
  const before = src2html();
  execFileSync(process.execPath, [path.join(root, 'scripts/build-landing.js')], { cwd: root, stdio: 'pipe' });
  assert.deepEqual(src2html(), before, 'generated pages changed: run npm run landing and npm run assets, then commit');
  function src2html() { return Object.fromEntries(files.filter((f) => /^[a-z0-9-]+\.html$/.test(f)).map((f) => [f, read(f).replace(/\?v=[a-f0-9]+/g, '')])); }
});

test('conversion: every indexable page has the phone sticky bar (website chat + Book a Free Call) exactly once', () => {
  for (const p of indexable) assert.equal((p.html.match(/class="mobile-cta-bar"/g) || []).length, 1, p.rel);
});

test('no half-styled first paint: stylesheets load normally, never deferred with media="print"', () => {
  for (const p of pages) assert.doesNotMatch(p.html, /<link[^>]+rel="stylesheet"[^>]+media="print"/, p.rel + ': deferred stylesheet paints the page unstyled on load');
  assert.doesNotMatch(read('style.css'), /(^|})(main|body){[^}]*animation:(?!none)/, 'style.css: the whole page must not fade in on every load or reload');
});

test('contact is email only: no phone number shown on any page (chat buttons are fine)', () => {
  for (const p of pages) assert.doesNotMatch(p.html, /href="tel:|\+234 \d/, p.rel);
});

test('footer Services column links every service page, on every page with the standard footer', async () => {
  const req = (await import('node:module')).createRequire(import.meta.url);
  const svc = [...req('../landing-src/services.js'), ...req('../landing-src/apps.js'), ...req('../landing-src/hire.js')].filter((p) => p.kind === 'service');
  const withFooter = pages.filter((p) => p.html.includes('data-i18n="footer.services"'));
  assert.ok(withFooter.length >= 50, 'only ' + withFooter.length + ' pages have the footer');
  for (const p of withFooter) for (const s of svc) assert.ok(p.html.includes('<li><a href="/' + s.slug + '">'), p.rel + ': footer lacks ' + s.slug);
});

test('AI search (llms.txt): lists every landing page, the email contact, and no phone number', async () => {
  const req = (await import('node:module')).createRequire(import.meta.url);
  const txt = read('llms.txt');
  const src = [...req('../landing-src/services.js'), ...req('../landing-src/apps.js'), ...req('../landing-src/hire.js'), ...req('../landing-src/industries.js'), ...req('../landing-src/locations.js')];
  for (const p of src) assert.ok(txt.includes(SITE + '/' + p.slug + ')'), 'llms.txt lacks ' + p.slug);
  assert.match(txt, /hello@cleverstack\.dev/);
  assert.doesNotMatch(txt, /\+234|Phone:/);
});

test('the homepage heading reads as one sentence to crawlers, in every language', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)[1];
  assert.equal(h1.replace(/<[^>]+>/g, ''), 'Websites and apps built to win you more clients.'); // shorter headline, owner request Dec 2026
  assert.match(h1, /data-text="[^"]{20,}"/, 'the animation still reserves its space');
  const i18n = fs.readFileSync(path.join(root, 'i18n.js'), 'utf8');
  assert.doesNotMatch(i18n, /visually-hidden[^<]*<\/span>'?,\s*"?hero\.rotate/, 'no hidden list of phrases');
  assert.equal((i18n.match(/data-text=/g) || []).length, 3);
});

test('own seller accounts are never shown as clients', () => {
  for (const f of ['index.html', 'reviews.html']) assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /maxcodedev/i, f);
});

test('AI search: one brand description, team schema that matches the About page, and valid structured data everywhere', () => {
  const STD = "CleverStack (cleverstack.dev) is a full-stack web development studio building fast, scalable websites and web applications for founders and growing businesses.";
  const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html'));
  for (const dir of ['blog', 'work']) for (const f of fs.readdirSync(path.join(root, dir))) if (f.endsWith('.html')) pages.push(dir + '/' + f);
  for (const f of pages) {
    const html = read(f);
    // the short hero label keeps its old wording: the longer one wraps on 360px phones and moves the heading
    assert.doesNotMatch(html, /[Ff]ull-stack development studio/, f + ': use the standard brand wording');
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const j = JSON.parse(m[1]);
      if (j['@id'] === SITE + '/#organization') assert.equal(j.description, STD, f + ': organization description');
    }
  }
  const about = read('about.html');
  const blocks = [...about.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const shown = [...about.matchAll(/<div class="team-card[^"]*">[\s\S]*?<h3>([^<]+)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(blocks.find((b) => b['@graph'])['@graph'].map((p) => p.name), shown, 'team schema lists the people on the page');
  const faq = blocks.find((b) => b['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, (about.match(/class="faq-item"/g) || []).length, 'About FAQ schema matches the visible FAQ');
  const llms = read('llms.txt');
  assert.match(llms, /CleverStack \(cleverstack\.dev\) is a full-stack web development studio/);
  for (const name of shown) assert.ok(llms.includes(name), 'llms.txt names ' + name);
});

test('AI search: every service, industry and country page answers at least 6 questions; every post has dates', async () => {
  const slugs = fs.readdirSync(root).filter((f) => /^(web-development-|hire-)/.test(f) || /-(websites|development|developers|automation|redesign|design|optimization|fixes)\.html$/.test(f)).filter((f) => f.endsWith('.html'));
  assert.ok(slugs.length >= 25, 'found ' + slugs.length);
  for (const f of slugs) {
    const html = read(f);
    const faq = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((b) => b['@type'] === 'FAQPage');
    assert.ok(faq && faq.mainEntity.length >= 6, f + ': needs 6 FAQs, has ' + (faq ? faq.mainEntity.length : 0));
    for (const q of faq.mainEntity) assert.ok(html.replace(/&amp;/g, '&').includes(q.name.replace(/&amp;/g, '&')) , f + ': ' + q.name);
  }
  for (const f of fs.readdirSync(path.join(root, 'blog'))) {
    if (!f.endsWith('.html') || f === 'index.html') continue;
    const html = read('blog/' + f);
    assert.match(html, /"datePublished"/, f);
    assert.match(html, /"dateModified"/, f);
  }
});

test('our own demo projects are labelled as demos and claim no client, rating, price or result', () => {
  const projects = JSON.parse(read('work-src/projects.json'));
  const demos = projects.filter((p) => p.demo);
  for (const p of projects) if (/netlify\.app/.test(p.liveUrl || '')) assert.equal(p.demo, true, p.slug);
  assert.ok(demos.length >= 5);
  for (const p of demos) {
    assert.equal(p.demo, true, p.slug);
    assert.equal(p.client, undefined, p.slug + ': no invented client');
    assert.doesNotMatch(p.goal + p.solutions + p.outcome, /\d+%|tripled|\b\d+x\b|subscribers/i, p.slug + ': no results');
    const html = read('work/' + p.slug + '.html');
    const main = html.match(/<main[\s\S]*<\/main>/)[0];
    assert.match(main, /Demo project/, p.slug);
    assert.doesNotMatch(main, /★|Price Range|Case Study|The Result/, p.slug);
    assert.doesNotMatch(read('portfolio.html'), new RegExp(p.title.replace('&', '(&|&amp;)') + '<\\/h3><p>[^<]*• (Business Site|Web App|Landing Page) —'), p.slug + ': portfolio card');
  }
});

test('AI search prompts from the audit each have a page', () => {
  for (const slug of ['multi-vendor-marketplace-development', 'lovable-bolt-app-fixes', 'hire-claude-code-developers', 'n8n-automation', 'coaching-websites', 'cleaning-company-websites']) {
    assert.ok(read('llms.txt').includes(SITE + '/' + slug + ')'), slug + ' in llms.txt');
    assert.ok(read('sitemap.xml').includes(SITE + '/' + slug + '<'), slug + ' in sitemap');
  }
  assert.match(read('hire-claude-code-developers.html'), /not affiliated with or endorsed by Anthropic/);
});

test('every project has a portfolio card; FYTR HUB shows no rating, price or client details', () => {
  const projects = JSON.parse(read('work-src/projects.json'));
  const pf = read('portfolio.html');
  for (const p of projects) assert.ok(pf.includes('href="/work/' + p.slug + '"'), p.slug + ': portfolio card');
  const main = read('work/fytr-hub-fight-night-platform.html').match(/<main[\s\S]*<\/main>/)[0];
  assert.doesNotMatch(main, /★|Price Range|Project Duration|Noki|Enoch/);
  assert.match(main, /fytrhub\.com/);
  const guitar = read('work/stringmaster-guitar-learning-platform.html').match(/<main[\s\S]*<\/main>/)[0].replace(/<svg[\s\S]*?<\/svg>/g, ''); // icon paths hold numbers like 4.9
  assert.doesNotMatch(guitar, /50K|4\.9|Berklee/, 'placeholder stats on the demo site are not repeated here');
});

test('homepage Recent Work shows the six projects the owner chose', () => {
  const home = read('index.html');
  const found = [...home.matchAll(/<a href="\/work\/([a-z0-9-]+)" class="project-card/g)].map((m) => m[1]);
  assert.deepEqual(found, ["fytr-hub-fight-night-platform","lumea-glow-skin-clinic-website","fittrack-fitness-tracking-app","ai-skincare-mobile-app","stringmaster-guitar-learning-platform","helen-may-coaching-platform"]);
});

test('the company LinkedIn page is in the footer and the organization schema', () => {
  const co = 'https://www.linkedin.com/company/cleverstack-dev';
  for (const f of ['index.html', 'about.html', 'contact.html', 'web-development-usa.html', 'cleaning-company-websites.html', 'blog/custom-vs-nocode.html', 'work/lumea-glow-skin-clinic-website.html']) {
    assert.ok(read(f).includes('<a href="' + co + '"'), f + ': footer link');
    assert.ok(!read(f).includes('<a href="https://www.linkedin.com/in/henrygeorge01" target="_blank" rel="noopener" aria-label="LinkedIn"'), f);
  }
  for (const f of ['index.html', 'about.html']) {
    const org = [...read(f).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((j) => j['@id'] === SITE + '/#organization');
    assert.deepEqual(org.sameAs, [co, 'https://x.com/Cleverstackdev', 'https://www.facebook.com/profile.php?id=61593363610983', 'https://www.youtube.com/@CleverStackdev'], f);
  }
});

test('the footer links the real X account and not the dead Twitter profile', () => {
  for (const f of ['index.html', 'about.html', 'contact.html', 'web-development-usa.html', 'blog/custom-vs-nocode.html', 'work/lumea-glow-skin-clinic-website.html']) {
    assert.ok(read(f).includes('<a href="https://x.com/Cleverstackdev"'), f);
    assert.ok(!read(f).includes('twitter.com/henrygeorge01'), f);
  }
});

test('every footer shows X, LinkedIn, Facebook and YouTube with clean icons and no Instagram', () => {
  const pages = ['.', 'blog', 'work'].flatMap((d) => fs.readdirSync(d === '.' ? root : path.join(root, d)).filter((f) => f.endsWith('.html')).map((f) => (d === '.' ? f : d + '/' + f)));
  const row = '<div class="social-row"><a href="https://x.com/Cleverstackdev" target="_blank" rel="noopener" aria-label="X">&#120143;</a> <a href="https://www.linkedin.com/company/cleverstack-dev" target="_blank" rel="noopener" aria-label="LinkedIn">in</a> <a href="https://www.facebook.com/profile.php?id=61593363610983" target="_blank" rel="noopener" aria-label="Facebook">f</a> <a href="https://www.youtube.com/@CleverStackdev" target="_blank" rel="noopener" aria-label="YouTube">&#9654;</a></div>';
  let withFooter = 0;
  for (const f of pages) {
    const s = read(f);
    for (const m of s.match(/<div class="social-row">[\s\S]*?<\/div>/g) || []) { assert.equal(m, row, f); withFooter++; }
    assert.ok(!/<a href="https:\/\/www\.instagram\.com\/henrygeorge01"/.test(s), f + ': instagram link');
  }
  assert.ok(withFooter >= 90, 'footers checked: ' + withFooter);
  for (const f of pages) assert.ok(!read(f).includes('footer.copyright">Ac 2026'), f + ': garbled copyright');
  assert.ok(read('contact.html').includes('<a href="https://www.facebook.com/profile.php?id=61593363610983"'), 'contact facebook');
});

test('translation page: substantial, linked from /services and llms.txt, honest, no personal contact details', async () => {
  const req = (await import('node:module')).createRequire(import.meta.url);
  const [p] = req('../landing-src/translation.js');
  const html = read(p.slug + '.html');
  const main = html.match(/<main[\s\S]*<\/main>/)[0];
  const text = main.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
  assert.ok(text.split(/\s+/).filter(Boolean).length >= 1000, 'thin page');
  for (const w of ['Game localization', 'IT and software localization', 'Subtitling', 'Manga']) assert.ok(text.includes(w), 'missing niche: ' + w);
  assert.ok(read('services.html').includes('href="/translation-services"'), 'linked from /services');
  assert.ok(read('llms.txt').includes(SITE + '/translation-services'), 'listed in llms.txt');
  assert.ok(read('sitemap.xml').includes('<loc>' + SITE + '/translation-services</loc>'), 'in the sitemap');
  assert.ok(!(read('index.html').match(/<footer[\s\S]*<\/footer>/) || [''])[0].includes('href="/translation-services"'), 'kept out of the site-wide footer (the Services mega menu may link it)');
  const j = ld(html);
  assert.equal(j.find((x) => x['@type'] === 'Service').provider['@id'], SITE + '/#organization');
  assert.equal(j.find((x) => x['@type'] === 'FAQPage').mainEntity.length, p.faqs.length);
  assert.deepEqual(j.find((x) => x['@type'] === 'Person').knowsLanguage, ['ja', 'en', 'th']);
  assert.doesNotMatch(html, /\+1 \(575\)|575\) 336|falopesamson|@gmail\.com|Kemah/i, 'no personal contact details from the CV');
  assert.doesNotMatch(text, /\d+(\.\d+)?%/, 'no unsourced percentages');
  assert.doesNotMatch(html, /Altagram/i, 'no company names from job applications');
});

test('no long dashes (—) in the text of any public page (owner request, Dec 2026)', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts/no-em-dash.js'), '--check'], { cwd: root, stdio: 'pipe' });
});
