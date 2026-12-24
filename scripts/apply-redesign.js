#!/usr/bin/env node
// scripts/apply-redesign.js: puts the 2027 redesign on every public page. Safe to run again and again.
//   - fonts: Bricolage Grotesque (headings), Geist (text), Geist Mono (labels)
//   - site.css (built here: style.css inside @layer legacy, then theme.css) instead of style.css; page <style> blocks go
//     into the same layer, so the new design always wins without fighting the old one. site-nav.js in <head>
//   - header: the Services link gets the mega menu (built from landing-src, so new service pages appear by themselves)
//     and a Pricing link after it
//   - homepage blocks between markers: <!--svc-directory-->, <!--pk3--> (3 packages read from services.html)
// Run after the page builders (blog, landing, work, pricing), then npm run assets.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONTS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&amp;family=Geist:wght@400..700&amp;family=Geist+Mono:wght@400..600&amp;family=Playfair+Display:wght@700&amp;family=Inter:wght@500;600;700&amp;display=swap';

// ---------- catalogue ----------
const PAGES = require('../lib/service-packages.cjs').applyTiers(['services', 'apps', 'hire', 'industries', 'locations', 'translation'].flatMap((f) => require('../landing-src/' + f + '.js'))); // prices from the packages
const GROUP = {
  'shopify-development': 'web', 'wordpress-woocommerce-development': 'web', 'website-redesign': 'web', 'landing-page-design': 'web', 'seo-speed-optimization': 'web',
  'react-nextjs-development': 'apps', 'saas-mvp-development': 'apps', 'multi-vendor-marketplace-development': 'apps', 'mobile-app-development': 'apps',
  'desktop-app-development': 'apps', 'plugin-extension-development': 'apps', 'lovable-bolt-app-fixes': 'apps',
  'zoho-crm-automation': 'auto', 'n8n-automation': 'auto', 'ai-seo-aeo-geo-services': 'web',
  'ai-integration-developers': 'auto', 'chatbot-development': 'auto', 'machine-learning-engineers': 'auto', 'ai-developers': 'auto', 'ai-consulting': 'auto'
};
const ICON_OF = {
  'shopify-development': 'bag', 'wordpress-woocommerce-development': 'layout', 'website-redesign': 'brush', 'landing-page-design': 'cursor', 'seo-speed-optimization': 'gauge',
  'react-nextjs-development': 'window', 'saas-mvp-development': 'rocket', 'multi-vendor-marketplace-development': 'store', 'mobile-app-development': 'phone',
  'desktop-app-development': 'monitor', 'plugin-extension-development': 'plug', 'lovable-bolt-app-fixes': 'wrench', 'zoho-crm-automation': 'flow', 'n8n-automation': 'zap',
  'hire-full-stack-developers': 'layers', 'hire-frontend-developers': 'code', 'hire-backend-developers': 'server', 'hire-claude-code-developers': 'spark',
  'dental-clinic-websites': 'heart', 'law-firm-websites': 'scale', 'real-estate-websites': 'home', 'restaurant-websites': 'fork', 'saas-startup-websites': 'rocket',
  'ecommerce-websites': 'cart', 'cleaning-company-websites': 'spark', 'coaching-websites': 'compass', 'translation-services': 'lang', 'ai-seo-aeo-geo-services': 'spark',
  'ai-integration-developers': 'plug', 'chatbot-development': 'chat', 'machine-learning-engineers': 'brain', 'ai-developers': 'spark', 'ai-consulting': 'bulb'
};
const ICONS = {
  bag: '<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  brush: '<path d="M18 3l3 3-9 9-3-3z"/><path d="M9 12c-3 0-4 2-4 4s-1 3-2 4c3 1 8 0 9-5"/>',
  cursor: '<path d="M4 4l7 17 2-7 7-2z"/>',
  gauge: '<path d="M3 16a9 9 0 0 1 18 0"/><path d="M12 16l4-5"/>',
  window: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  rocket: '<path d="M9 15l-3-3c1.5-4 5-8 12-9-1 7-5 10.5-9 12z"/><path d="M6 12l-2 1 1 3M12 18l-1 2-3-1M5 19c0-2 1-3 2-3"/>',
  store: '<path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9M9 20v-6h6v6"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-2.4z"/>',
  flow: '<rect x="3" y="4" width="7" height="5" rx="1"/><rect x="14" y="15" width="7" height="5" rx="1"/><path d="M6.5 9v4a2 2 0 0 0 2 2H14"/>',
  zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
  server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  spark: '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M19 15l.8 1.7 1.7.8-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z"/>',
  heart: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z"/>',
  scale: '<path d="M12 3v18M6 21h12M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
  fork: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.5 12h11L21 7H6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  lang: '<path d="M4 5h8M8 3v2M5 9c1.5 3 4 5 7 6M11 5c-1 4-4 8-7 10M13 21l4-9 4 9M14.5 18h5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h1V4z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-1V4z"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  heartok: '<path d="M20 6L9 17l-5-5"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
};
const sprite = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
  Object.entries(ICONS).map(([k, d]) => `<symbol id="mi-${k}" viewBox="0 0 24 24">${d}</symbol>`).join('') + '</defs></svg>';
const icon = (k) => `<span class="mi-ic"><svg aria-hidden="true"><use href="#mi-${k}"/></svg></span>`;
const money = (n, cur) => (cur === 'EUR' ? '€' : '$') + Number(n).toLocaleString('en-US');
const priceOf = (p) => (p.kind === 'translation' ? p.price.label : p.price.from ? 'From ' + money(p.price.from, p.price.currency) : 'Fixed quote');
const entry = (p) => ({ href: '/' + p.slug, name: p.name, price: priceOf(p), icon: ICON_OF[p.slug] || (p.kind === 'industry' ? 'spark' : 'layers'), tiers: !!p.tiers });

const svc = PAGES.filter((p) => p.kind === 'service');
for (const p of svc) if (!p.slug.startsWith('hire-') && !GROUP[p.slug]) console.warn('apply-redesign: ' + p.slug + ' has no menu group yet; shown under Apps & Products');
const G = {
  web: svc.filter((p) => GROUP[p.slug] === 'web').map(entry),
  apps: svc.filter((p) => !p.slug.startsWith('hire-') && (GROUP[p.slug] === 'apps' || !GROUP[p.slug])).map(entry),
  auto: svc.filter((p) => GROUP[p.slug] === 'auto').map(entry),
  hire: svc.filter((p) => p.slug.startsWith('hire-')).map(entry),
  lang: PAGES.filter((p) => p.kind === 'translation').map(entry),
  ind: PAGES.filter((p) => p.kind === 'industry').map(entry)
};
const REGIONS = [['/web-development-usa', 'USA'], ['/web-development-uk', 'United Kingdom'], ['/web-development-canada', 'Canada'], ['/web-development-germany', 'Germany'], ['/web-development-europe', 'Europe']]
  .map(([href, name]) => ({ href, name, price: 'Remote, your time zone', icon: 'globe' }));

const item = (e) => `<a class="mi" href="${e.href}">${icon(e.icon)}<span class="mi-t"><span class="mi-n">${esc(e.name)}</span><span class="mi-p">${esc(e.price)}</span></span></a>`;
const col = (title, list) => list.length ? `<div><div class="mega-h">${esc(title)}</div>${list.map(item).join('')}</div>` : '';
const MEGA = '<!--mega--><button type="button" class="mega-toggle" aria-expanded="false" aria-controls="mega" aria-label="Show all services"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>' +
  `<div class="mega" id="mega">${sprite}<div class="mega-cols">` +
  `<div class="mega-col">${col('Websites & Stores', G.web)}${col('Automation', G.auto)}</div>` +
  `<div class="mega-col">${col('Apps & Products', G.apps)}</div>` +
  `<div class="mega-col">${col('Hire a team', G.hire)}${col('Translation', G.lang)}</div>` +
  `<div class="mega-col">${col('By industry', G.ind)}</div></div>` +
  `<div class="mega-foot"><div class="where"><span>Where we work</span>${REGIONS.map((r) => `<a href="${r.href}">${esc(r.name)}</a>`).join('')}</div>` +
  '<div class="where"><a href="/enterprise">Enterprise</a><a href="/tech-stack">Tech stack</a><a href="/pricing">See pricing</a><a class="all" href="/services">All services &#8594;</a></div></div></div><!--/mega-->';

// ---------- homepage blocks ----------
const WHY = [
  ['One accountable team', 'Design, frontend, backend and SEO under one roof'],
  ['Free 30-minute consultation', 'Talk to us before you pay anything'],
  ['No fee at checkout', 'The package price is what you pay'],
  ['Your money is protected', 'Cancel before work starts for a full refund'],
  ['You own everything', 'Code, designs and files are yours once paid'],
  ['Free fixes after delivery', 'Up to 30 days, depending on the package']
];
// Upwork style: a row of categories with round icons, then a card for every service in that category. Built from
// landing-src, so a new service page appears here by itself as the team grows.
function directory() {
  const isSeo = (e) => /seo/.test(e.href);
  const tabs = [
    ['dir-web', 'Websites & Stores', 'layout', 'Shopify, WordPress, landing pages and redesigns, each with three fixed-price packages.', G.web.filter((e) => !isSeo(e))],
    ['dir-apps', 'Apps & Software', 'window', 'Web apps, SaaS, mobile, desktop and marketplaces, built to grow with you.', G.apps],
    ['dir-auto', 'AI & Automation', 'zap', 'Workflows and CRMs that take the busywork off your team.', G.auto],
    ['dir-mkt', 'SEO & AI Search', 'gauge', 'Be found on Google and in AI answers.', G.web.filter(isSeo)],
    ['dir-hire', 'Hire Developers', 'code', 'A senior developer on your project, at a fixed price per sprint.', G.hire],
    ['dir-ind', 'By Industry', 'compass', 'Websites built around how your industry wins customers.', G.ind],
    ['dir-lang', 'Translation', 'lang', 'Game, software and subtitle translation.', G.lang],
    ['dir-reg', 'Where We Work', 'globe', 'Wherever your business is, we work with you remotely, at times that suit your time zone.',
      [...REGIONS, { href: '/contact?chat=1', name: 'Every other country in the world', price: 'Remote, your time zone', icon: 'globe', chat: true }]],
    // reasons to choose us, short; the full list is on /why-cleverstack
    ['dir-why', 'Why Choose Us', 'heartok', 'The ease of a marketplace with the care of a real team. Read every reason on our Why CleverStack page.', WHY.map(([name, price]) => ({ href: '/why-cleverstack', name, price, icon: 'heartok', why: true }))]
  ].filter((t) => t[4].length);
  const card = (e) => `<a class="dir-card${e.why ? ' why' : ''}" href="${e.href}"${e.chat ? ' data-chat-open data-chat-msg="Hi, we are based in " ' : ''}>${icon(e.icon)}<b>${esc(e.name)}</b>` +
    `<span class="dir-foot"><small>${esc(e.price)}</small>${e.tiers ? '<small class="dir-n">3 packages</small>' : ''}</span></a>`;
  return '<!--svc-directory--><div class="dir dir2 reveal"><div class="dir-tabs" role="tablist" aria-label="Browse services by category">' +
    tabs.map(([id, label, ic, note], i) => `<button type="button" role="tab" id="${id}-tab" aria-controls="${id}" aria-selected="${i ? 'false' : 'true'}" tabindex="${i ? -1 : 0}" data-note="${esc(note)}">${icon(ic)}<span>${esc(label)}</span></button>`).join('') +
    `</div><p class="dir-note">${esc(tabs[0][3])}</p>` +
    tabs.map(([id, , , , list], i) => `<div class="dir-grid" id="${id}" role="tabpanel" aria-labelledby="${id}-tab"${i ? ' hidden' : ''}>${list.map(card).join('')}</div>`).join('') +
    '<p class="dir-more"><a href="/services" class="card-link">See every service &#8594;</a> <a href="/why-cleverstack" class="card-link">Read every reason to choose CleverStack &#8594;</a> <a href="/contact?chat=1" class="card-link" data-chat-open data-chat-msg="Hi, I would like a custom package for ">Not listed? Chat with us for a custom package &#8594;</a></p></div><!--/svc-directory-->';
}

// three packages for the homepage, read from the cards on /services so prices never drift
function packages3() {
  const s = read('services.html');
  const cards = [...s.matchAll(/<div class="pricing-card[^"]*"><h3>([^<]+)<\/h3><div class="price"><span class="new-price">([^<]+)<\/span><\/div>[\s\S]*?<div class="desc">([^<]+)<\/div><ul>([\s\S]*?)<\/ul>/g)]
    .map((m) => ({ name: m[1], price: m[2], desc: m[3], items: [...m[4].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => x[1]) }));
  const pick = ['Business Website', 'E-Commerce Store', 'Custom Web App'].map((n) => cards.find((c) => c.name === n));
  if (pick.some((c) => !c)) throw new Error('services.html: package cards not found');
  const BOOK = 'https://calendly.com/henryygeorge25/30min';
  return '<!--pk3--><div class="pk3">' + pick.map((c, i) => `<div class="pk reveal${i === 1 ? ' pop' : ''}"><span class="tag">${['For growing businesses', 'Ready to sell', 'Custom software'][i]}</span><h3>${c.name}</h3>` +
    `<div class="amt">${c.price}<small>fixed price</small></div><p>${c.desc}</p><ul>${c.items.slice(0, 5).map((li) => `<li>${li}</li>`).join('')}</ul>` +
    `<a href="${BOOK}" class="btn ${i === 1 ? 'btn-primary' : 'btn-ghost'}" target="_blank" rel="noopener">Get a fixed quote</a></div>`).join('') +
    '</div><div class="pk-more reveal"><p>Starter sites from $499, SEO, redesigns, mobile apps and more, all at fixed prices.</p><a href="/pricing" class="card-link">See all packages and pricing &#8594;</a></div><!--/pk3-->';
}

// ---------- site.css ----------
{
  const legacy = read('style.css').replace(/\r\n/g, '\n').replace(/!important/g, (m, i, all) => (/display:\s*none\s*$/.test(all.slice(Math.max(0, i - 16), i)) ? m : ''));
  fs.writeFileSync(path.join(ROOT, 'site.css'), '/* built by scripts/apply-redesign.js from style.css and theme.css: edit those */\n@layer legacy{' + legacy + '}\n' + read('theme.css').replace(/\r\n/g, '\n'));
}

// ---------- every page ----------
function files() {
  const out = [];
  for (const d of ['', 'blog', 'work']) for (const n of fs.readdirSync(path.join(ROOT, d))) if (n.endsWith('.html')) out.push(path.join(d, n));
  return out;
}

// ---------- page heroes: text on the left, a visual that fits the page on the right, a line under the hero ----------
const ART_ICON = (k) => `<span class="mi-ic"><svg aria-hidden="true"><use href="#mi-${k}"/></svg></span>`;
function latestPosts(n) {
  try { const j = JSON.parse(read('blog/posts.json')); return (Array.isArray(j) ? j : j.posts || []).slice(0, n); } catch (e) { return []; }
}
function heroArt(rel) {
  const up = rel.includes(path.sep) || rel.includes('/') ? '../' : '';
  const shots = (list) => '<div class="ph-shots">' + list.map(([img, t, c], i) => `<figure class="ph-shot s${i}"><img src="/images/portfolio/${img}" alt="" width="800" height="500" loading="eager" decoding="async"><figcaption><b>${esc(t)}</b><span>${esc(c)}</span></figcaption></figure>`).join('') + '</div>';
  const A = {
    'about.html': () => '<div class="ph-card ph-team"><div class="hero-faces">' + ['henry-avatar.webp', 'team-cleverweb.webp', 'team-mike-v2.webp', 'team-clevian.webp', 'team-vicky.webp'].map((f) => `<img src="${up}images/${f}" alt="" width="48" height="48">`).join('') +
      '</div><b>One team, every layer</b><span>Design, frontend, backend, database and SEO under one roof.</span><div class="ph-nums"><div><b>68+</b><span>Projects delivered</span></div><div><b>5+</b><span>Years building</span></div><div><b>5.0</b><span>Average rating</span></div></div></div>',
    'services.html': () => '<div class="ph-tiles">' + [['layout', 'Websites'], ['window', 'Web apps'], ['cart', 'E-commerce'], ['phone', 'Mobile apps'], ['zap', 'Automation'], ['spark', 'AI SEO']].map(([k, t]) => `<div class="ph-tile">${ART_ICON(k)}<b>${t}</b></div>`).join('') + '</div>',
    'pricing.html': () => '<div class="ph-card ph-ticket"><span class="ph-tag">Fixed price</span><b>Business Website</b><div class="ph-amt">$999</div><ul><li>Price agreed in writing first</li><li>No hourly billing</li><li>Delivery in 7–14 days</li><li>You own the code</li></ul></div>',
    'portfolio.html': () => shots([['killerpool-800.webp', 'Killer Pool UK', 'Pub game platform'], ['fytrhub-800.webp', 'FYTR HUB', 'Fight night platform'], ['lumea-glow-800.webp', 'Lumea Glow', 'Skin clinic website']]),
    'case-studies.html': () => shots([['lumea-glow-800.webp', 'Lumea Glow', 'Skin clinic website'], ['ab-clean-800.webp', 'A&B Cleaning Solution', 'Cleaning company website'], ['fytrhub-800.webp', 'FYTR HUB', 'Fight night platform']]),
    'blog/index.html': () => '<div class="ph-posts">' + latestPosts(3).map((p, i) => `<div class="ph-post p${i}"><span>${esc(p.category || 'Guide')}</span><b>${esc(p.title)}</b></div>`).join('') + '</div>',
    'contact.html': () => '<div class="ph-card ph-chat"><div class="ph-chat-h"><img src="' + up + 'images/henry-avatar.webp" alt="" width="40" height="40"><span><b>Falope Henry Sam</b><small>Typically replies within an hour</small></span></div><p class="in">Hi, I need a new website for my clinic. Can you help?</p><p class="out">Yes. Tell me a little about the clinic and I will send a plan and a fixed quote.</p><span class="ph-note">Example conversation</span></div>',
    'privacy.html': () => '<div class="ph-card ph-shield">' + ART_ICON('lock') + '<b>Your data stays yours</b><span>We only collect what we need to reply to you and run the site, and we never sell it.</span></div>',
    'terms.html': () => '<div class="ph-card ph-shield">' + ART_ICON('scale') + '<b>Clear terms, no surprises</b><span>Fixed quotes, agreed scope and you own what we build for you.</span></div>',
    'press.html': () => '<div class="ph-card ph-logo"><span class="logo"><span class="stackmark"></span>Clever<span class="dot">Stack</span></span><span>Full-stack web development studio</span></div>',
    'review.html': () => '<div class="ph-card ph-stars"><div class="stars">★★★★★</div><b>Your words help the next client</b><span>Every genuine review is published, good or critical.</span></div>',
    'tech-stack.html': () => '<div class="ph-tiles">' + [['layout', 'Websites'], ['phone', 'Mobile'], ['window', 'Desktop'], ['spark', 'AI'], ['rocket', 'Games'], ['code', Math.floor(new Set(require('../stack-src/stack.js').flatMap((t) => t.groups.flatMap((g) => g[1]))).size / 10) * 10 + '+ tools']].map(([k, t]) => '<div class="ph-tile">' + ART_ICON(k) + '<b>' + t + '</b></div>').join('') + '</div>',
    'enterprise.html': () => '<div class="ph-card ph-ticket"><span class="ph-tag">Enterprise</span><b>One accountable team</b><ul><li>A named project lead</li><li>MSA, SOW, NDA and DPA</li><li>Support with response times</li><li>Everything in your name</li></ul></div>',
    'security.html': () => '<div class="ph-card ph-shield">' + ART_ICON('lock') + '<b>Protected by default</b><span>Client-owned accounts, least-privilege access, secrets kept out of code and checks before every release.</span></div>',
    'pay.html': () => '<div class="ph-card ph-shield">' + ART_ICON('lock') + '<b>Secure card payment</b><span>Visa, Mastercard and other major cards from any country, on PCI DSS certified checkouts.</span></div>',
    'welcome-back.html': () => '<div class="ph-card ph-stars"><div class="stars">★★★★★</div><b>Good to see you again</b><span>Tell us what you need next and we will pick up where we left off.</span></div>'
  };
  return A[rel.replace(/\\/g, '/')];
}
function withHeroArt(h, rel) {
  const art = heroArt(rel); if (!art) return h;
  const a = h.indexOf('<section class="page-hero'); if (a < 0) return h;
  const c = h.indexOf('<div class="container', a); if (c < 0) return h;
  const re = /<(\/)?div\b/g; re.lastIndex = c; let d = 0, m, e = -1;
  while ((m = re.exec(h))) { d += m[1] ? -1 : 1; if (!d) { e = h.indexOf('>', re.lastIndex) + 1; break; } }
  if (e < 0) return h;
  const open = h.slice(c, h.indexOf('>', c) + 1);
  let inner = h.slice(c + open.length, e - '</div>'.length);
  const prev = inner.match(/^<div class="ph-text">([\s\S]*)<\/div><aside class="ph-art"[\s\S]*<\/aside>$/);
  if (prev) inner = prev[1];
  const opened = open.includes('ph-grid') ? open : open.replace('class="container', 'class="container ph-grid');
  return h.slice(0, c) + opened + '<div class="ph-text">' + inner + '</div><aside class="ph-art" aria-hidden="true">' + art() + '</aside></div>' + h.slice(e);
}

// search data for the homepage search panel: every service page and every guide, with words to match on
function findData() {
  const words = (p) => [p.eyebrow, p.sub, p.description, ...(p.forWho || [])].filter(Boolean).join(' ').toLowerCase().replace(/[^a-z0-9&+.\s-]/g, ' ').replace(/\s+/g, ' ').slice(0, 420);
  const rows = PAGES.filter((p) => p.kind !== 'location').map((p) => [p.name, '/' + p.slug, words(p), priceOf(p)]);
  for (const r of REGIONS) rows.push(['Web development ' + r.name, r.href, 'country remote time zone ' + r.name.toLowerCase(), 'Where we work']);
  rows.push(['Tech stack: languages, frameworks and tools', '/tech-stack', 'tech stack technology language framework react flutter python laravel unity ai desktop game', 'Technology']);
  rows.push(['Enterprise projects: contracts, SLAs and security', '/enterprise', 'enterprise company corporate procurement contract sla support nda msa', 'Enterprise']);
  rows.push(['Security and compliance', '/security', 'security gdpr data protection privacy compliance ndpa pci', 'Trust']);
  rows.push(['Pay an invoice', '/pay', 'pay invoice payment card visa mastercard checkout', 'Payments']);
  rows.push(['Pricing and packages', '/pricing', 'price cost budget package quote fixed how much', 'All prices']);
  let posts = []; try { const j = JSON.parse(read('blog/posts.json')); posts = Array.isArray(j) ? j : (j.posts || []); } catch (e) {}
  for (const p of posts) rows.push([p.title, '/blog/' + p.id, ((p.excerpt || '') + ' ' + (p.category || '')).toLowerCase().slice(0, 300), 'Guide']);
  return '<!--find-data--><script type="application/json" id="find-data">' + JSON.stringify(rows).replace(/</g, '\\u003c') + '</script><!--/find-data-->';
}

let changed = 0;
for (const rel of files()) {
  const f = path.join(ROOT, rel);
  const s = fs.readFileSync(f, 'utf8');
  if (!s.includes('class="site-header"')) continue;
  const up = rel.includes(path.sep) ? '../' : '';
  let h = s;
  h = h.replace(/https:\/\/fonts\.googleapis\.com\/css2\?family=[^"]*/, FONTS);
  h = h.replace(/<link rel="stylesheet" href="(?:\.\.\/)?theme\.css(?:\?v=[0-9a-f]+)?">/g, '');
  h = h.replace(/<link rel="stylesheet" href="(?:\.\.\/)?style\.css(?:\?v=[0-9a-f]+)?">/, `<link rel="stylesheet" href="${up}site.css">`);
  h = h.replace(/<style>(?!@layer)([\s\S]*?)<\/style>/g, (m, css) => `<style>@layer legacy{${css}}</style>`);
  // every header has the booking button and the phone menu button (the country pages had neither)
  h = h.replace(/(<div class="header-actions">)([\s\S]*?)(<\/div>)/, (m, o, d, c) => {
    if (!d.includes('btn-primary')) d = d.replace(/( ?<button class="nav-toggle"|$)/, (x) => ' <a href="https://calendly.com/henryygeorge25/30min" class="btn btn-primary" target="_blank" rel="noopener" data-i18n="nav.book_call">Book a Call</a>' + x);
    if (!d.includes('nav-toggle')) d += ' <button class="nav-toggle" aria-label="Menu"><span></span></button>';
    return o + d + c;
  });
  // project cards: "Sector / Type" on its own line, as in the design
  h = h.replace(/<h3>([^<]*)<\/h3><p>([^•<]{2,40}?) • ([^:.<]{2,44})[:.] /g, '<div class="pc-cat">$2 <i>/ $3</i></div><h3>$1</h3><p>');
  // header nav: wrap Services with the mega menu, then a Pricing link
  h = h.replace(/<nav class="main-nav">[\s\S]*?<\/nav>/, (nav) => {
    let n = nav.replace(/<div class="nav-svc">(<a [^>]*data-i18n="nav\.services">[^<]*<\/a>)<!--mega-->[\s\S]*?<!--\/mega--><\/div>/, '$1');
    n = n.replace(/<a href="[^"]*services\.html"[^>]*data-i18n="nav\.services">[^<]*<\/a>/, (a) => `<div class="nav-svc">${a}${MEGA}</div>`);
    if (!n.includes('data-i18n="nav.pricing"')) n = n.replace(/<!--\/mega--><\/div>/, `<!--/mega--></div> <a href="${up}pricing.html"${rel === 'pricing.html' ? ' class="active"' : ''} data-i18n="nav.pricing">Pricing</a>`);
    // Why CleverStack sits under About (a small dropdown), so the header stays on one line
    n = n.replace(/ ?<a href="[^"]*why-cleverstack\.html"[^>]*data-i18n="nav\.why">[^<]*<\/a>/g, '');
    n = n.replace(/<div class="nav-about">(<a [^>]*data-i18n="nav\.about">[^<]*<\/a>)[\s\S]*?<\/div><\/div>/, '$1');
    const whyOn = rel === 'why-cleverstack.html';
    n = n.replace(/<a href="([^"]*)about\.html"([^>]*) data-i18n="nav\.about">([^<]*)<\/a>/, (m, pre, attrs, label) =>
      `<div class="nav-about"><a href="${pre}about.html"${whyOn ? attrs.replace(/ class="active"/, '') : attrs} data-i18n="nav.about">${label}</a>` +
      `<div class="nav-sub"><a href="${pre}about.html" data-i18n="nav.about_us">About us</a><a href="${pre}why-cleverstack.html"${whyOn ? ' class="active"' : ''} data-i18n="nav.why">Why CleverStack</a></div></div>`);
    return n;
  });
  // in <head> (it is deferred): keeps clear of the tags other scripts manage before </body>
  h = h.replace(/\n?<script src="(?:\.\.\/)?site-nav\.js[^"]*" defer><\/script>/g, '');
  h = h.replace(/<\/head>/, `<script src="${up}site-nav.js" defer></script></head>`);
  // the back-to-top button on every page (most service pages and guides had none)
  // the tech stack page in every footer, next to Case Studies
  if (!h.includes('tech-stack.html">Tech Stack')) h = h.replace(/(<li><a href="(?:\.\.\/)?case-studies\.html">Case Studies<\/a><\/li>)/, (m) => m + '<li><a href="' + (m.includes('../') ? '../' : '') + 'tech-stack.html">Tech Stack</a></li>');
  // older guides list footer links without <li>
  if (!h.includes('tech-stack.html">Tech Stack')) h = h.replace(/(<a href="(?:\.\.\/)?case-studies\.html">Case Studies<\/a>)(?!<\/li>)/, (m) => m + ' <a href="' + (m.includes('../') ? '../' : '') + 'tech-stack.html">Tech Stack</a>');
  for (const [href, label] of [['pay.html', 'Pay an Invoice'], ['security.html', 'Security'], ['enterprise.html', 'Enterprise']]) {
    if (h.includes(href + '">' + label)) continue;
    h = h.replace(/<li><a href="((?:\.\.\/)?)tech-stack\.html">Tech Stack<\/a><\/li>/, (m, up) => m + '<li><a href="' + up + href + '">' + label + '</a></li>')
      .replace(/<a href="((?:\.\.\/)?)tech-stack\.html">Tech Stack<\/a>(?!<\/li>)/, (m, up) => m + ' <a href="' + up + href + '">' + label + '</a>');
  }
  if (!h.includes('class="back-to-top"')) h = h.replace(/<\/footer>/, '</footer><button class="back-to-top" aria-label="Back to top">&#8593;</button>');
  h = withHeroArt(h, rel);
  if (rel === 'index.html') {
    h = h.replace(/<!--svc-directory-->[\s\S]*?<!--\/svc-directory-->/, directory());
    h = h.replace(/<!--pk3-->[\s\S]*?<!--\/pk3-->/, packages3());
    h = h.replace(/<!--find-data-->[\s\S]*?<!--\/find-data-->/, findData);
  }
  if (h !== s) { fs.writeFileSync(f, h); changed++; }
}
console.log('apply-redesign: updated', changed, 'pages');
