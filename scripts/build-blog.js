// scripts/build-blog.js — builds blog posts from blog-src/*.js and keeps every place that lists posts in sync.
//
//   npm run blog          builds/rebuilds all posts in blog-src/ (idempotent)
//
// For each source it writes blog/<id>.html (same layout, header, footer and styles as the existing posts) and then
// updates: blog/posts.json, the post list inside blog/index.html, blog/feed.xml (RSS), sitemap.xml, the
// previous/next navigation inside EVERY post page, and the "Latest Insights" preview on the homepage (script.js).
// After running it, run `npm run assets` (script.js changes) and `npm test`.
//
// To add a post: create blog-src/<id>.js (copy an existing one), add a cover with `node scripts/make-blog-covers.js`,
// run `npm run blog`.

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const BASE = 'https://cleverstack.dev';
const AUTHOR = 'Falope Henry Sam';
const TEMPLATE = path.join(root, 'blog', 'website-mistakes-conversions.html'); // layout donor (head styles, footer, scripts)
const ORDER = [ // tie-break for posts published the same day (first = shown first)
  'shopify-store-cost', 'wordpress-vs-custom-website-law-firm', 'zoho-crm-vs-hubspot', 'wix-vs-custom-website',
  'upwork-fiverr-vs-development-team', 'mobile-app-development-cost', 'cost-to-hire-full-stack-developer', 'how-long-to-build-a-web-app',
  'website-no-enquiries-fix', 'why-is-my-website-slow', 'google-maps-local-seo-checklist',
  'how-to-get-more-client-reviews', 'should-i-fix-or-rebuild-my-website', 'website-security-basics-small-business'
];

// Topics: every post belongs to exactly one, named after the problem it solves for the reader. This is the single
// place that decides a post's topic (card label, post page, filters on /blog, feed, homepage). A new post must be
// added here or the build stops. /blog?topic=<slug> shows one topic (shareable, e.g. as an ad landing page).
const TOPICS = [
  { slug: 'get-more-customers', name: 'Get More Customers', blurb: 'Your website gets visitors but not enough calls, bookings or sales? Start here.',
    posts: ['missed-leads-after-hours-automation', 'ads-clicks-but-no-sales', 'leads-falling-through-the-cracks', 'website-no-enquiries-fix', 'website-mistakes-conversions', 'poor-website-killing-business', 'how-to-get-more-client-reviews', 'optimized-website-advantages', 'why-small-business-needs-website', 'businesses-refuse-to-scale'] },
  { slug: 'get-found-on-google', name: 'Get Found on Google', blurb: 'Show up when customers search for what you do on Google, Google Maps and AI assistants like ChatGPT.',
    posts: ['how-to-get-recommended-by-chatgpt', 'google-ai-overviews-traffic-drop', 'google-maps-local-seo-checklist', 'seo-tips-2026'] },
  { slug: 'costs-and-pricing', name: 'Costs & Pricing', blurb: 'What websites, online stores, apps and developers really cost, and what drives the price.',
    posts: ['how-much-does-business-website-cost', 'website-cost-2026', 'shopify-store-cost', 'mobile-app-development-cost', 'cost-to-hire-full-stack-developer'] },
  { slug: 'compare-platforms', name: 'Compare Platforms', blurb: 'Shopify, WooCommerce, WordPress, Wix, no-code, custom code or a CRM: which one fits your business.',
    posts: ['shopify-vs-woocommerce', 'wordpress-vs-custom-website-law-firm', 'wix-vs-custom-website', 'custom-vs-nocode', 'web-development', 'zoho-crm-vs-hubspot'] },
  { slug: 'plan-and-hire', name: 'Plan & Hire', blurb: 'Who should build your project, how long it takes, and how to choose a partner you can trust.',
    posts: ['upwork-fiverr-vs-development-team', 'best-web-development-company-usa', 'how-long-to-build-a-web-app'] },
  { slug: 'fix-your-website', name: 'Fix Your Website', blurb: 'Slow, hacked or outdated? Find the cause and decide whether to fix or rebuild.',
    posts: ['lovable-bolt-app-production-problems', 'why-is-my-website-slow', 'website-security-basics-small-business', 'should-i-fix-or-rebuild-my-website'] }
];
function topicOf(id) {
  const t = TOPICS.find((x) => x.posts.includes(id));
  if (!t) throw new Error(id + ': no topic. Add it to one of the TOPICS in scripts/build-blog.js');
  return t;
}
const topicHref = (t) => '/blog?topic=' + t.slug;

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(root, f), s);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const url = (id) => BASE + '/blog/' + id;
// cover: a stock photo (scripts/blog-photos.js) when there is one, otherwise the generated illustration
const hasPhoto = (id) => fs.existsSync(path.join(root, 'images', 'blog', id + '-photo-1400.webp'));
const cover = (id, w = 1200) => '/images/blog/' + (hasPhoto(id) ? id + '-photo-' + w : id) + '.webp';

function loadSources() {
  const dir = path.join(root, 'blog-src');
  const list = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => require(path.join(dir, f)));
  const seen = new Set();
  for (const p of list) {
    for (const k of ['id', 'title', 'excerpt', 'description', 'date', 'iso', 'body', 'cta', 'related']) if (!p[k]) throw new Error((p.id || '?') + ': missing ' + k);
    // reading time comes from the real word count (about 200 words a minute), never guessed
    const words = p.body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    p.readingTime = Math.max(3, Math.round(words / 200)) + ' min read';
    if (seen.has(p.id)) throw new Error('duplicate id ' + p.id);
    const t = topicOf(p.id); p.category = t.name; p.topic = t.slug;
    seen.add(p.id);
    if (!hasPhoto(p.id) && !fs.existsSync(path.join(root, 'images', 'blog', p.id + '.webp'))) throw new Error(p.id + ': cover missing (run node scripts/make-blog-covers.js)');
  }
  const ord = (id) => { const i = ORDER.indexOf(id); return i < 0 ? 999 : i; };
  return list.sort((a, b) => (b.iso > a.iso ? 1 : b.iso < a.iso ? -1 : ord(a.id) - ord(b.id) || a.id.localeCompare(b.id)));
}

function renderPost(p, tpl) {
  let html = tpl;
  const title = esc(p.title);
  const sub = (re, to) => { if (!re.test(html)) throw new Error('template anchor missing: ' + re); html = html.replace(re, () => to); };

  sub(/<title>[\s\S]*?<\/title>/, '<title>' + title + ' | CleverStack</title>');
  sub(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(p.description) + '">');
  sub(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + title + '">');
  sub(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(p.description) + '">');
  sub(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + url(p.id) + '">');
  sub(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + BASE + cover(p.id) + '">');
  sub(/<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + title + '">');
  sub(/<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + esc(p.description) + '">');
  sub(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + url(p.id) + '">');
  sub(/<link rel="preload" as="image" href="[^"]*">/, '<link rel="preload" as="image" href="' + cover(p.id) + '">');
  sub(/<link rel="alternate" hreflang="en" href="[^"]*">/, '<link rel="alternate" hreflang="en" href="' + url(p.id) + '">');
  sub(/<link rel="alternate" hreflang="x-default" href="[^"]*">/, '<link rel="alternate" hreflang="x-default" href="' + url(p.id) + '">');

  // structured data: replace both JSON-LD blocks (breadcrumbs + article)
  const ld = (o) => '<script type="application/ld+json">' + JSON.stringify(o) + '</script>';
  const crumbs = ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: BASE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Blog', item: BASE + '/blog' },
    { '@type': 'ListItem', position: 3, name: p.title, item: url(p.id) }] });
  const article = ld({ '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.description,
    author: { '@type': 'Person', name: AUTHOR }, publisher: { '@type': 'Organization', '@id': BASE + '/#organization' },
    articleSection: p.category, datePublished: p.iso, dateModified: p.iso, mainEntityOfPage: { '@type': 'WebPage', '@id': url(p.id) }, image: BASE + cover(p.id) });
  let n = 0;
  const faqLd = p.faqs ? ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faqs.map(([q, an]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: an } })) }) : '';
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, () => (n++ === 0 ? crumbs + article + faqLd : ''));
  if (n !== 2) throw new Error('expected 2 JSON-LD blocks in template, found ' + n);

  const related = p.related.map(([href, label]) => '<a href="' + esc(href) + '" style="color:var(--indigo);font-weight:600">' + esc(label) + '</a>').join('');
  const main = '<main id="main"><div class="post-hero" style="background-image:url(\'' + cover(p.id) + '\')"><div class="overlay"></div><div class="content"><div class="meta"><a class="cat" href="' + topicHref(topicOf(p.id)) + '">' + esc(p.category) + '</a><span>' + esc(p.date) + '</span><span>' + esc(p.readingTime) + '</span></div><h1>' + title + '</h1><div class="author-line">By ' + AUTHOR + '</div></div></div>' +
    '<div class="post-body rich"><div class="back-bar"><a href="index.html">&larr; Back to all articles</a></div>' + p.body.trim() + (p.faqs ? '<h2>Frequently asked questions</h2>' + p.faqs.map(([q, an]) => '<h3>' + esc(q) + '</h3><p>' + esc(an) + '</p>').join('') : '') +
    '<div class="keep-reading" style="display:flex;flex-wrap:wrap;gap:8px 20px;margin:32px 0 0;padding-top:24px;border-top:1px solid var(--border);font-size:14px;color:var(--text-muted)"><span style="font-weight:600;color:var(--text-dark)">Keep reading:</span>' + related + '</div>' +
    '<div class="cta-section"><h3>' + esc(p.cta.h3) + '</h3><p>' + esc(p.cta.p) + '</p><a href="' + esc(p.cta.href) + '" class="btn btn-primary btn-glow">' + esc(p.cta.btn) + ' <span class="btn-arrow">&rarr;</span></a></div>' +
    '<div class="post-nav" id="postNav"></div></div></main>';
  html = html.replace(/<main id="main">[\s\S]*?<\/main>/, () => main);
  sub(/var cur="[^"]*"/, 'var cur="' + p.id + '"');
  return html;
}

function main() {
  const sources = loadSources();
  const tpl = read(path.relative(root, TEMPLATE));
  const log = [];

  // 1) pages
  for (const p of sources) { write('blog/' + p.id + '.html', renderPost(p, tpl)); log.push('wrote blog/' + p.id + '.html'); }

  // 2) posts.json (new posts first; existing ones keep their order)
  const altOf = Object.fromEntries(JSON.parse(read('blog/posts.json')).map((p) => [p.id, p.imageAlt])); // keeps photo descriptions
  const entry = (p) => ({ id: p.id, title: p.title, excerpt: p.excerpt, author: AUTHOR, date: p.date, category: p.category, topic: p.topic, image: cover(p.id, 800), imageAlt: p.imageAlt || altOf[p.id] || p.title, readingTime: p.readingTime });
  const ids = new Set(sources.map((p) => p.id));
  const existing = JSON.parse(read('blog/posts.json')).filter((p) => !ids.has(p.id));
  for (const p of existing) { const t = topicOf(p.id); p.category = t.name; p.topic = t.slug; }
  const posts = sources.map(entry).concat(existing).map((p) => { const { topic, ...rest } = p; return { ...rest, category: topicOf(p.id).name, topic: topicOf(p.id).slug }; });
  write('blog/posts.json', JSON.stringify(posts, null, 2) + '\n');
  log.push('posts.json: ' + posts.length + ' posts');

  // 3) blog index cards: real HTML, so search engines and no-JS visitors see every post. Links are root-relative
  // (/blog/<id>): the index is served at /blog, where a relative "<id>.html" would resolve to /<id>.html (404).
  let idx = read('blog/index.html');
  // the first row is on screen at load: no reveal animation, and the first photo (the LCP image) loads first
  const card = (p, i) => '<article class="blog-card' + (i < 3 ? '' : ' reveal') + '" data-id="' + p.id + '" data-topic="' + p.topic + '"><div class="thumb"><a href="/blog/' + p.id + '"><img src="' + p.image + '" alt="' + esc(p.imageAlt || p.title) + '" ' + (i === 0 ? 'fetchpriority="high"' : i < 3 ? 'loading="eager"' : 'loading="lazy"') + ' width="800" height="533"></a></div>' +
    '<div class="body"><div class="meta"><a class="cat" href="/blog?topic=' + p.topic + '">' + esc(p.category) + '</a><span>' + esc(p.date) + '</span></div><h3><a href="/blog/' + p.id + '">' + esc(p.title) + '</a></h3><p>' + esc(p.excerpt) + '</p>' +
    '<div class="foot"><span>' + esc(p.author) + '</span><span>' + esc(p.readingTime) + '</span></div></div></article>';
  const grid = /(<div class="blog-grid" id="blog-list">)[\s\S]*?(<\/div><\/div><\/section><\/main>)/;
  if (!grid.test(idx)) throw new Error('blog-list grid not found in blog/index.html');
  idx = idx.replace(grid, (m, open, close) => open + posts.map(card).join('') + close);
  idx = idx.replace(/<script>var posts = \[[\s\S]*?\n\}\);<\/script>/, ''); // the old in-browser list builder
  // topic filter: real links (work without JS), filtered in place with JS; ?topic=<slug> opens one topic
  const count = (t) => posts.filter((p) => p.topic === t.slug).length;
  const bar = '<nav class="topic-bar" aria-label="Blog topics"><a href="/blog" class="topic-chip active" data-topic="">All topics <span>' + posts.length + '</span></a>' +
    TOPICS.map((t) => '<a href="' + topicHref(t) + '" class="topic-chip" data-topic="' + t.slug + '">' + esc(t.name) + ' <span>' + count(t) + '</span></a>').join('') + '</nav>' +
    '<p class="topic-blurb" id="topicBlurb" aria-live="polite">Pick a topic to see the guides for the problem you want to solve.</p>';
  idx = idx.replace(/<nav class="topic-bar"[\s\S]*?<\/nav><p class="topic-blurb"[^>]*>[\s\S]*?<\/p>/, '');
  idx = idx.replace('<div class="blog-grid" id="blog-list">', () => bar + '<div class="blog-grid" id="blog-list">');
  const topicData = JSON.stringify(TOPICS.map((t) => ({ slug: t.slug, name: t.name, blurb: t.blurb })));
  const filter = '<script id="topic-filter">(function(){var T=' + topicData + ',bar=document.querySelector(".topic-bar"),blurb=document.getElementById("topicBlurb"),def=blurb.textContent,title=document.title;' +
    'function show(slug,push){var t=T.filter(function(x){return x.slug===slug})[0];slug=t?slug:"";' +
    'bar.querySelectorAll(".topic-chip").forEach(function(c){var on=c.getAttribute("data-topic")===slug;c.classList.toggle("active",on);c.setAttribute("aria-current",on?"true":"false")});' +
    'document.querySelectorAll("#blog-list .blog-card").forEach(function(c){var on=!slug||c.getAttribute("data-topic")===slug;c.style.display=on?"":"none";if(on)c.classList.add("in")});' +
    'blurb.textContent=t?t.blurb:def;document.title=t?t.name+" | Blog | CleverStack":title;' +
    'if(push)history.pushState(null,"",slug?"/blog?topic="+slug:"/blog")}' +
    'bar.addEventListener("click",function(e){var a=e.target.closest(".topic-chip");if(!a)return;e.preventDefault();show(a.getAttribute("data-topic"),true)});' +
    'window.addEventListener("popstate",function(){show(new URLSearchParams(location.search).get("topic")||"",false)});' +
    'show(new URLSearchParams(location.search).get("topic")||"",false)})();</script>';
  idx = idx.replace(/<script id="topic-filter">[\s\S]*?<\/script>/, '');
  idx = idx.replace('</main>', () => '</main>' + filter);
  write('blog/index.html', idx);

  // 4) RSS feed (newest first)
  const rfc = (d) => new Date(d + ' 00:00:00 UTC').toUTCString().replace('GMT', '+0000');
  const sorted = posts.slice().sort((a, b) => new Date(b.date + ' 00:00:00 UTC') - new Date(a.date + ' 00:00:00 UTC'));
  const items = sorted.map((p) => '    <item>\n      <title>' + esc(p.title).replace(/&quot;/g, '"') + '</title>\n      <link>' + url(p.id) + '</link>\n      <guid isPermaLink="true">' + url(p.id) + '</guid>\n      <pubDate>' + rfc(p.date) + '</pubDate>\n      <category>' + esc(p.category) + '</category>\n      <author>hello@cleverstack.dev (' + AUTHOR + ')</author>\n      <description><![CDATA[' + p.excerpt + ']]></description>\n    </item>').join('\n');
  let feed = read('blog/feed.xml');
  feed = feed.replace(/<lastBuildDate>[^<]*<\/lastBuildDate>/, () => '<lastBuildDate>' + rfc(sorted[0].date) + '</lastBuildDate>');
  feed = feed.replace(/(<atom:link[^>]*\/>\r?\n)[\s\S]*<\/channel>/, (m, head) => head + items + '\n  </channel>');
  write('blog/feed.xml', feed);

  // 5) sitemap: regenerated from the pages once everything below is written (scripts/build-sitemap.js)

  // 6) previous/next navigation inside every post page
  const nav = '[' + posts.map((p) => '{id:' + JSON.stringify(p.id) + ',title:' + JSON.stringify(p.title) + ',cat:' + JSON.stringify(p.category) + '}').join(',') + ']';
  let navPages = 0;
  for (const f of fs.readdirSync(path.join(root, 'blog')).filter((x) => x.endsWith('.html') && x !== 'index.html')) {
    const s = read('blog/' + f);
    // two layouts exist: minified `var blogPosts=[...];var cur=` and a spaced `var blogPosts = [...]; var cur = `
    const re = /var blogPosts\s*=\s*\[[\s\S]*?\];(?=\s*var cur\s*=)/;
    if (!re.test(s)) continue;
    write('blog/' + f, s.replace(re, () => 'var blogPosts=' + nav + ';'));
    navPages++;
  }
  log.push('prev/next updated in ' + navPages + ' pages');

  // 6b) internal links from every post to proof and to what we sell: one matching case study + the services page
  // (rewritten on every build, so the mapping below is the single place to change them)
  const WORK = {
    'shopify-vs-woocommerce': 'sonic-audio-shopify-store', 'shopify-store-cost': 'sonic-audio-shopify-store',
    'zoho-crm-vs-hubspot': 'enterprise-analytics-dashboard', 'wix-vs-custom-website': 'lumea-glow-skin-clinic-website',
    'upwork-fiverr-vs-development-team': 'researchhub-academic-web-app', 'mobile-app-development-cost': 'ai-skincare-mobile-app',
    'cost-to-hire-full-stack-developer': 'researchhub-academic-web-app', 'how-long-to-build-a-web-app': 'enterprise-analytics-dashboard',
    'custom-vs-nocode': 'enterprise-analytics-dashboard', 'businesses-refuse-to-scale': 'enterprise-analytics-dashboard',
    'why-is-my-website-slow': 'lumea-glow-skin-clinic-website', 'optimized-website-advantages': 'lumea-glow-skin-clinic-website', 'should-i-fix-or-rebuild-my-website': 'lumea-glow-skin-clinic-website',
    'google-maps-local-seo-checklist': 'dc-carpet-cleaning-website', 'seo-tips-2026': 'dc-carpet-cleaning-website', 'how-to-get-more-client-reviews': 'dc-carpet-cleaning-website',
    'website-no-enquiries-fix': 'ab-cleaning-solution-website', 'website-mistakes-conversions': 'ab-cleaning-solution-website', 'why-small-business-needs-website': 'ab-cleaning-solution-website', 'poor-website-killing-business': 'ab-cleaning-solution-website',
    'wordpress-vs-custom-website-law-firm': 'lumea-glow-skin-clinic-website',
  }; // anything else: FYTR HUB (cost, security, choosing a developer, web development)
  const projects = JSON.parse(read('work-src/projects.json'));
  let linked = 0;
  for (const p of posts) {
    const f = 'blog/' + p.id + '.html';
    let s = read(f);
    const w = projects.find((q) => q.slug === (WORK[p.id] || 'fytr-hub-fight-night-platform'));
    if (!w) throw new Error(p.id + ': mapped case study not found');
    const box = '<div class="work-links" style="display:flex;flex-wrap:wrap;gap:8px 20px;margin:14px 0 0;font-size:14px;color:var(--text-muted)"><span style="font-weight:600;color:var(--text-dark)">See it in practice:</span>' +
      '<a href="/work/' + w.slug + '" style="color:var(--indigo);font-weight:600">Case study: ' + esc(w.title) + ' (' + esc(w.subtitle.split('•').pop().trim()) + ')</a>' +
      '<a href="../services.html" style="color:var(--indigo);font-weight:600">Our web development services</a></div>';
    s = s.replace(/<div class="work-links"[\s\S]*?<\/div>/, '');
    if (!s.includes('<div class="cta-section">')) throw new Error(f + ': no CTA section to place the links before');
    s = s.replace('<div class="cta-section">', () => box + '<div class="cta-section">');
    write(f, s); linked++;
  }
  log.push('case-study + services links in ' + linked + ' posts');

  // 6c) every post page shows its topic (legacy pages are not rebuilt from blog-src)
  for (const p of posts) {
    const pf = 'blog/' + p.id + '.html';
    let ps = read(pf);
    const before = ps;
    ps = ps.replace(/(<div class="meta">)(?:<span class="cat">[^<]*<\/span>|<a class="cat"[^>]*>[^<]*<\/a>)/, (m, open) => open + '<a class="cat" href="/blog?topic=' + p.topic + '">' + esc(p.category) + '</a>');
    if (ps === before && !ps.includes('class="cat" href="/blog?topic=' + p.topic + '"')) throw new Error(pf + ': topic label not found');
    if (ps !== before) write(pf, ps);
  }

  // 7) homepage "Latest Insights" (3 newest)
  let sc = read('script.js');
  const picked = [];
  for (const p of sorted) if (picked.length < 3 && !picked.some((q) => q.topic === p.topic)) picked.push(p);
  const prev = picked.map((p) => ({ id: p.id, title: p.title, excerpt: p.excerpt, category: p.category, topic: p.topic, date: p.date, image: p.image }));
  if (!/previewPosts=\[[\s\S]*?\}\](?=,html="")/.test(sc)) throw new Error('previewPosts not found in script.js');
  sc = sc.replace(/previewPosts=\[[\s\S]*?\}\](?=,html="")/, () => 'previewPosts=' + JSON.stringify(prev));
  write('script.js', sc);
  log.push('homepage preview: ' + prev.map((p) => p.id).join(', '));

  console.log(log.join('\n'));
  require('./build-sitemap')();
  console.log('Next: npm run assets && npm test');
}

main();
