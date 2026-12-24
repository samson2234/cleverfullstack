#!/usr/bin/env node
// scripts/build-landing.js — builds the service and industry pages (SEO plan Phase 2) as static HTML.
//
//   landing-src/services.js + hire.js + apps.js + industries.js + locations.js  ->  /<slug>.html at the site root
//
// The layout (head, header, footer, critical CSS, scripts) comes from web-development-usa.html, so the pages always
// match the live design. Each page gets its own title, description, canonical, self hreflang, Service + FAQ +
// breadcrumb schema, and links to real case studies (work-src/projects.json) and related pages. It also refreshes
// the "Specialist services" and "Industries" links on services.html, keeps one hreflang set across all country pages
// (including the hand-built USA, UK and Europe pages), adds work and service links to those pages, lists the country
// pages in every footer, and regenerates the sitemap.
// Run: npm run landing   (then npm run assets)

const fs = require('fs');
const path = require('path');
const { transform: accountNav } = require('./apply-account-nav.js'); // account header, Order now and custom offer buttons

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://cleverstack.dev';
const BOOK = 'https://calendly.com/henryygeorge25/30min';
const SPK = require('../lib/service-packages.cjs'); // Basic, Standard and Premium for each page (same data as the CRM seed)
const PAGES = SPK.applyTiers([...require('../landing-src/services.js'), ...require('../landing-src/apps.js'), ...require('../landing-src/hire.js'), ...require('../landing-src/industries.js'), ...require('../landing-src/locations.js'), ...require('../landing-src/translation.js')]);
const PROJECTS = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'work-src/projects.json'), 'utf8')).map((p) => [p.slug, p]));
const BY_SLUG = Object.fromEntries(PAGES.map((p) => [p.slug, p]));

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (n, cur) => (cur === 'EUR' ? '€' : '$') + Number(n).toLocaleString('en-US');

// One hreflang set shared by every country page, so Google shows each market its own page.
const COUNTRY_PAGES = ['web-development-usa', 'web-development-uk', 'web-development-europe', 'web-development-germany', 'web-development-canada'];
const HREFLANG = [['en', 'usa'], ['en-us', 'usa'], ['en-gb', 'uk'], ['en-ca', 'canada'], ['en-de', 'germany'], ['en-ie', 'europe'], ['en-fr', 'europe'], ['en-nl', 'europe'],
  ['en-be', 'europe'], ['en-es', 'europe'], ['en-it', 'europe'], ['en-at', 'europe'], ['en-ch', 'europe'], ['x-default', 'usa']]
  .map(([lang, page]) => `<link rel="alternate" hreflang="${lang}" href="${SITE}/web-development-${page}">`).join('');

// Honest one-line descriptions of the projects we link to (what was built; no unverified results)
const CASE_BLURB = {
  'makers-multi-vendor-marketplace': 'Our own marketplace, live as a demo with sample shops and test payments: one cart across many shops, seller dashboards, and an admin ledger for every commission and refund.',
  'sonic-audio-shopify-store': 'A custom Shopify theme in Liquid for an audio equipment brand, with AJAX collection filtering, product videos, spec comparison tables and a streamlined checkout.',
  'killer-pool-uk-pub-game-platform': 'A live platform for UK pubs: staff run the game from a phone while the TV shows the draw, the lives and the prize pot.',
  'lumea-glow-skin-clinic-website': 'A WordPress site for a nurse-led skin clinic in Sydney: treatment pages, a Find My Treatment path and booking always within reach.',
  'researchhub-academic-web-app': 'A real-time collaborative web app for research teams, built with Next.js, Express and WebSockets, with live document sync and per-project permissions.',
  'meloforge-ai-music-web3-app': 'An AI music platform built with Next.js, Google Gemini recommendations and Solana minting.',
  'ab-cleaning-solution-website': 'A fast React site for a commercial cleaning company in the Portland metro, with click-to-call, estimate requests and local business schema.',
  'dc-carpet-cleaning-website': 'A conversion-focused site for an Australian carpet cleaning business, with service pages, quote requests on every page and local SEO foundations.',
  'pure-energy-smoothie-landing-page': 'A demo launch landing page for a smoothie brand, with scroll-driven product storytelling, a sticky call to action and Mailchimp sign-up.',
  'spice-and-savor-restaurant-web-app': 'A demo React restaurant web app with a dynamic menu, dietary filters and online reservations.',
  'enterprise-analytics-dashboard': 'A Next.js and PostgreSQL analytics dashboard with real-time updates, role-based access and admin tools.',
  'ai-skincare-mobile-app': 'A React Native app for iOS and Android with on-device AI skin analysis, personalised product recommendations and an ingredient checker.',
  'helen-may-coaching-platform': 'A Next.js coaching platform with its own section for each service category and one booking and contact flow.',
  'alexfit-coaching-fitness-website': 'A demo website for a fitness coach, with trainer profiles and a three-click booking flow.',
  'fytr-hub-fight-night-platform': 'A full-stack Next.js platform for finding UK fight nights by distance, with fight cards and dashboards for gyms and promoters.',
  'stringmaster-guitar-learning-platform': 'A demo guitar learning platform in Next.js, with an interactive fretboard, chord diagrams and a play-along song player.',
  'clark-crew-bbq-restaurant-website': 'A bold site for a world champion BBQ team\'s restaurant in Oklahoma City, with menus, reservations, online ordering, catering and BBQ classes one tap away.',
  'bumms-bbq-food-trailer-website': 'A custom site for a family BBQ trailer in Norman, Oklahoma, with a live "where we are today" update, the menu, order-ahead and click-to-call.',
  'sweet-to-the-soul-food-truck-website': 'A colourful site for a food truck in Fayetteville, Tennessee, with a specials ticker, monthly specials, the full menu and one-tap calling.',
  'the-party-people-catering-website': 'An elegant catering site for weddings and events in Alabaster, Alabama, with a sample menu, gallery and an availability booking form.',
  'dmk-party-rentals-event-rental-website': 'An event rental site for a family business in Tulare, California, where customers book tables, chairs and decor by date with an online cart.',
  'fittrack-fitness-tracking-app': 'A React Native fitness app with quick workout logging, progress charts, goals and streaks, on a Node.js backend.'
};

const AREAS = ['United States', 'United Kingdom', 'Canada', 'Germany', 'Ireland', 'Netherlands', 'France', 'Europe'];
const PROCESS = [
  ['Free discovery call', '30 minutes to understand your goals, your customers and what is not working today.'],
  ['Fixed quote and plan', 'A written scope, timeline and fixed price, so you know the full cost before work starts.'],
  ['Build and review', 'You see progress early and often, and give feedback while it is still cheap to change.'],
  ['Launch and support', 'We test, launch, check tracking and stay on hand during the post-launch window.']
];

function validate() {
  const seen = new Set();
  for (const p of PAGES) {
    for (const k of ['slug', 'kind', 'name', 'title', 'description', 'h1', 'sub', 'price', 'intro', 'forWho', 'deliverables', 'faqs', 'related']) {
      if (!p[k]) throw new Error(p.slug + ': missing ' + k);
    }
    if (!/^[a-z0-9-]+$/.test(p.slug) || seen.has(p.slug)) throw new Error('bad or duplicate slug: ' + p.slug);
    seen.add(p.slug);
    if (fs.existsSync(path.join(ROOT, p.slug + '.html')) && !fs.readFileSync(path.join(ROOT, p.slug + '.html'), 'utf8').includes('data-landing="')) {
      throw new Error(p.slug + '.html already exists and is not a generated page');
    }
    if (p.title.length > 110) throw new Error(p.slug + ': title over 110 characters');
    if (p.description.length < 70 || p.description.length > 175) throw new Error(p.slug + ': description must be 70-175 characters (' + p.description.length + ')');
    for (const c of p.cases || []) if (!PROJECTS[c] || !CASE_BLURB[c]) throw new Error(p.slug + ': unknown case study ' + c);
    for (const r of p.related) if (!BY_SLUG[r]) throw new Error(p.slug + ': unknown related page ' + r);
  }
}

// ---------- page parts ----------
const card = (h, body, extra = '') => `<div class="card reveal" style="padding:28px;${extra}"><h3 style="margin-bottom:8px;">${esc(h)}</h3><p style="color:var(--text-muted);">${esc(body)}</p></div>`;
const head2 = (eyebrow, h2, sub) => `<div class="section-head reveal"><div class="eyebrow">${esc(eyebrow)}</div><h2>${esc(h2)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
const prose = (paras) => paras.map((t) => `<p style="margin-bottom:16px;line-height:1.75;">${esc(t)}</p>`).join('');

function hero(p, wa) {
  const stats = p.heroStats || (p.price.from ? [['From ' + money(p.price.from, p.price.currency), p.price.label], [p.price.delivery, 'Typical delivery']] : [['Fixed quote', 'Agreed before work starts']]);
  const chips = stats.map(([n, l]) => `<div class="q"><b>${esc(n)}</b><span>${esc(l)}</span></div>`).join('');
  return `<section class="hero"><div class="mesh-bg"><div class="orb"></div><div class="orb"></div><div class="orb"></div></div><div class="container hero-grid" style="position:relative; z-index:1;"><div>` +
    `<nav aria-label="Breadcrumb" style="font-size:0.85rem; color:var(--text-muted); margin-bottom:14px;"><a href="/" style="color:inherit;">Home</a> / <a href="/services" style="color:inherit;">Services</a> / <span aria-current="page">${esc(p.name)}</span></nav>` +
    `<div class="eyebrow">${esc(p.eyebrow)}</div><h1>${esc(p.h1)}</h1><p class="hero-sub">${esc(p.sub)}</p>` +
    `<div class="hero-ctas"><a href="${BOOK}" class="btn btn-primary btn-glow" target="_blank" rel="noopener">Book a Free Call <span class="btn-arrow">&#8594;</span></a> ${wa}</div></div>` +
    `<aside class="quote-card">${chips}<ul>${['Fixed quote in writing before any work starts', 'Free 30-minute discovery call', 'Quoted in USD, GBP or EUR'].map((t) => `<li>${t}</li>`).join('')}</ul></aside></div></section>`;
}

function caseCards(p) {
  if (!(p.cases || []).length && !p.caseNote) return '';
  const cards = (p.cases || []).map((slug) => {
    const pr = PROJECTS[slug];
    return `<a href="/work/${slug}" class="card reveal" style="display:block; padding:0; overflow:hidden; color:inherit; text-decoration:none;">` +
      `<img src="${esc(pr.img)}" alt="${esc(pr.imgAlt || pr.title)}" width="800" height="533" loading="lazy" decoding="async" style="width:100%; height:auto; aspect-ratio:3/2; object-fit:cover; display:block;">` +
      `<div style="padding:24px;"><div style="font-size:0.8rem; color:var(--text-muted); margin-bottom:6px;">${esc(pr.subtitle)}</div><h3 style="margin-bottom:8px;">${esc(pr.title)}</h3><p style="color:var(--text-muted); margin-bottom:12px;">${esc(CASE_BLURB[slug])}</p><span class="card-link">Read the case study &#8594;</span></div></a>`;
  }).join('');
  return `<section class="section-pad section-light" style="background:var(--paper-3)"><div class="container">${head2('Our work', 'Related projects', p.caseNote)}` +
    (cards ? `<div class="grid grid-2" style="gap:24px;">${cards}</div>` : '') +
    `<p class="reveal" style="margin-top:24px;"><a href="/portfolio" class="card-link">See all projects &#8594;</a></p></div></section>`;
}

// Fiverr-style: three packages side by side, each with its own Order now (the CRM Pricing tab edits them; packages-live.js
// updates the cards when the team publishes a change)
function tierBlock(p) {
  const card = (t, i) => `<div class="pk tier reveal${i === 1 ? ' pop' : ''}"><span class="tag">${SPK.TIER_LABEL[t.tier]}${i === 1 ? ' <b class="tier-pop">Most popular</b>' : ''}</span><h3>${esc(t.name)}</h3>` +
    `<div class="amt">${money(t.price)}<small>fixed price</small></div><p>${esc(t.description)}</p>` +
    `<div class="tier-meta"><span>${t.days}-day delivery</span><span>${t.revisions} revision${t.revisions === 1 ? '' : 's'}</span></div>` +
    `<ul>${t.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` +
    `<a href="/account?order=${t.key}" class="btn ${i === 1 ? 'btn-primary' : 'btn-ghost'}" data-i18n="cta.order_now">Order now</a></div>`;
  return `<section class="section-pad section-light" id="pricing"><div class="container">${head2('Packages', 'Choose your package', 'Fixed prices in US dollars. Pay into your order, send us 3 quick answers, and we start. Covered by our buyer protection.')}` +
    `<div class="pk3 tiers" data-svc="${p.slug}">${p.tiers.map(card).join('')}</div>` +
    `<div class="pk-more reveal"><p>Need something bigger or different? Tell us what you need and we send you a custom offer with a fixed price.</p>` +
    `<a href="/contact?chat=1" class="card-link" data-chat-open data-chat-msg="Hi, I would like a custom offer for ${esc(p.name)}. " data-i18n="cta.custom_offer">Get a custom offer</a> <a href="/buyer-protection" class="card-link">How buyer protection works</a></div></div></section>`;
}

function priceBlock(p) {
  if (p.tiers) return tierBlock(p);
  if (p.packages) {
    const cur = p.price.currency || 'USD';
    return `<section class="section-pad section-light" id="pricing"><div class="container">${head2('Pricing', 'Fixed prices in ' + (cur === 'EUR' ? 'euros' : 'US dollars'), 'Every project gets a fixed quote in writing before any work starts. No hourly billing, no hidden fees.')}` +
      `<div class="grid grid-2" style="gap:24px;">${p.packages.map(([h, from, b]) => `<div class="card reveal" style="padding:28px;"><h3 style="margin-bottom:6px;">${esc(h)}</h3><div style="font-size:1.5rem; font-weight:700; color:var(--indigo); margin-bottom:8px;">From ${money(from, cur)}</div><p style="color:var(--text-muted);">${esc(b)}</p></div>`).join('')}</div>` +
      `<div class="hero-ctas reveal" style="margin-top:24px;"><a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Get a fixed quote <span class="btn-arrow">&#8594;</span></a> <a href="/services#budget" class="btn btn-ghost">Plan around your budget</a></div></div></section>`;
  }
  if (p.kind === 'translation') {
    return `<section class="section-pad section-light" id="pricing"><div class="container">${head2('Pricing', 'How pricing works', 'Every project gets a written quote before any work starts. We quote in USD, GBP or EUR.')}` +
      `<div class="card reveal" style="padding:32px; max-width:760px;"><div style="font-size:1.8rem; font-weight:700; color:var(--indigo); margin-bottom:4px;">${esc(p.price.label)}</div>` +
      `<div style="color:var(--text-muted); margin-bottom:14px;">Speed: ${esc(p.price.delivery)}</div><p style="margin-bottom:18px;">${esc(p.price.includes)}</p>` +
      `<div class="hero-ctas" style="margin:0;"><a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Get a quote <span class="btn-arrow">&#8594;</span></a> <a href="/contact?chat=1" data-chat-open class="btn btn-ghost">Send us your files</a></div></div></div></section>`;
  }
  const big = p.price.from ? `From ${money(p.price.from)} USD` : esc(p.price.label);
  return `<section class="section-pad section-light" id="pricing"><div class="container">${head2('Pricing', p.price.from ? 'What it costs' : 'How pricing works', 'Every project gets a fixed quote in writing before any work starts. We quote in USD, GBP or EUR.')}` +
    `<div class="card reveal" style="padding:32px; max-width:760px;"><div style="font-size:1.8rem; font-weight:700; color:var(--indigo); margin-bottom:4px;">${big}</div>` +
    `<div style="color:var(--text-muted); margin-bottom:14px;">${p.price.from ? esc(p.price.label) + ' &#183; ' : ''}Delivery: ${esc(p.price.delivery)}</div><p style="margin-bottom:18px;">${esc(p.price.includes)}</p>` +
    `<div class="hero-ctas" style="margin:0;"><a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Get a fixed quote <span class="btn-arrow">&#8594;</span></a> <a href="/services#budget" class="btn btn-ghost">Plan around your budget</a></div>` +
    `<p style="font-size:0.85rem; color:var(--text-muted); margin-top:14px;">Not sure what you need? Try the <a href="/services#calculator">package calculator</a>.</p></div></div></section>`;
}

function faq(p) {
  return `<section class="section-pad section-light"><div class="container">${head2('Common questions', p.name + ': answered')}<div class="reveal" style="max-width:760px;">` +
    p.faqs.map(([q, a]) => `<div class="faq-item"><div class="faq-q"><span>${esc(q)}</span><span class="plus">+</span></div><div class="faq-a"><p>${esc(a)}</p></div></div>`).join('') + '</div></div></section>';
}

function related(p) {
  return `<section class="section-pad section-light" style="background:var(--paper-3)"><div class="container">${head2('Related', 'You might also need')}<div class="grid grid-2" style="gap:24px;">` +
    p.related.map((s) => { const r = BY_SLUG[s]; return `<a href="/${s}" class="card reveal" style="display:block; padding:28px; color:inherit; text-decoration:none;"><h3 style="margin-bottom:8px;">${esc(r.name)}</h3><p style="color:var(--text-muted); margin-bottom:10px;">${esc(r.sub)}</p><span class="card-link">Learn more &#8594;</span></a>`; }).join('') +
    '</div></div></section>';
}

// Translation page only: language pairs, the localization lead (from the CV) and the tools we work in
function translationParts(p) {
  if (!p.pairs) return '';
  const pairs = `<section class="section-pad section-light"><div class="container">${head2('Languages', 'Language pairs we work in', 'Native-level understanding of the source, professional writing in the target.')}<div class="grid grid-2" style="gap:24px;">` +
    p.pairs.map(([pair, level, use]) => `<div class="card reveal" style="padding:28px;"><h3 style="margin-bottom:4px;">${esc(pair)}</h3><div style="font-size:0.9rem; color:var(--teal); font-weight:600; margin-bottom:10px;">${esc(level)}</div><p style="color:var(--text-muted);">${esc(use)}</p></div>`).join('') + '</div></div></section>';
  const l = p.lead;
  const lead = `<section class="section-pad section-light" style="background:var(--paper-3)" id="team"><div class="container">${head2('Who does the work', 'Meet your localization lead')}` +
    `<div class="grid grid-2" style="gap:24px; align-items:start;"><div class="card reveal" style="padding:32px;"><h3 style="margin-bottom:4px;">${esc(l.name)}</h3><div style="font-size:0.9rem; color:var(--teal); font-weight:600; margin-bottom:14px;">${esc(l.role)}</div><p style="color:var(--text-muted); line-height:1.75; margin-bottom:18px;">${esc(l.bio)}</p>` +
    l.education.map(([d, w]) => `<p style="margin-bottom:10px;"><strong>${esc(d)}</strong><br><span style="color:var(--text-muted); font-size:0.92rem;">${esc(w)}</span></p>`).join('') + '</div>' +
    `<div class="card reveal" style="padding:32px;"><h3 style="margin-bottom:16px;">Experience</h3><ul style="list-style:none; padding:0; display:grid; gap:12px;">${l.points.map((w) => `<li style="display:flex; gap:10px;"><span style="color:var(--teal); font-weight:700;">&#10003;</span><span>${esc(w)}</span></li>`).join('')}</ul></div></div></div></section>`;
  const tools = `<section class="section-pad section-light"><div class="container">${head2('Tools', 'We work in your tools and file formats', 'No copy and paste between systems: we translate where your text already lives and deliver files ready to import.')}` +
    `<div class="skill-pill-group reveal">${p.tools.map((t) => `<span class="skill-pill">${esc(t)}</span>`).join(' ')}</div></div></section>`;
  return pairs + lead + tools;
}

function main(p, wa) {
  const forWho = `<ul style="list-style:none; padding:0; display:grid; gap:12px;">${p.forWho.map((w) => `<li style="display:flex; gap:10px;"><span style="color:var(--teal); font-weight:700;">&#10003;</span><span>${esc(w)}</span></li>`).join('')}</ul>`;
  return `<main id="main" data-landing="${p.slug}">` + hero(p, wa) +
    `<section class="section-pad section-light"><div class="container"><div class="grid grid-2" style="gap:40px; align-items:start;"><div class="reveal">${head2(p.kind === 'industry' ? 'The challenge' : 'The problem', p.introH2 || (p.kind === 'industry' ? 'What your website has to do' : 'Why this is worth doing properly')).replace('reveal', '')}${prose(p.intro)}</div>` +
    `<div class="card reveal" style="padding:32px;"><h3 style="margin-bottom:16px;">Who this is for</h3>${forWho}</div></div></div></section>` +
    `<section class="section-pad section-light" style="background:var(--paper-3)"><div class="container">${head2('What you get', "What's included")}<div class="grid grid-2" style="gap:24px;">${p.deliverables.map(([h, b]) => card(h, b)).join('')}</div></div></section>` +
    translationParts(p) +
    (p.sections || []).map(([h, paras], i) => `<section class="section-pad section-light"${i % 2 ? ' style="background:var(--paper-3)"' : ''}><div class="container"><div class="reveal" style="max-width:820px;"><h2 style="margin-bottom:18px;">${esc(h)}</h2>${prose(paras)}</div></div></section>`).join('') +
    priceBlock(p) +
    `<section class="section-pad section-dark"><div class="container">${head2('How we work', p.process ? 'From first file to final build, in four steps' : 'From first call to launch, in four steps')}<div class="grid grid-2" style="gap:24px;">${(p.process || PROCESS).map(([h, b], i) => card((i + 1) + '. ' + h, b)).join('')}</div></div></section>` +
    caseCards(p) + faq(p) + related(p) +
    `<section class="section-pad section-light"><div class="container"><div class="final-cta reveal"><div class="eyebrow" style="color:var(--teal); justify-content:center;">Ready to start?</div><h2>${esc(p.ctaHeading || "Tell us what you need. We'll tell you what it takes.")}</h2><p>Book a free 30-minute call. You'll get honest advice and a fixed quote, with no obligation.</p>` +
    `<div class="ctas"><a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Book a Free Call <span class="btn-arrow">&#8594;</span></a> <a href="/contact" class="btn btn-ghost" style="border-color:rgba(255,255,255,.25); color:#fff;">Send us a message</a></div></div></div></section></main>`;
}

function schema(p) {
  const url = SITE + '/' + p.slug;
  const area = p.kind === 'location' ? [p.name.replace('Web Development ', '')] : (p.areas || AREAS);
  const service = {
    '@context': 'https://schema.org', '@type': 'Service', '@id': url + '#service', name: p.name, serviceType: p.kind === 'location' ? 'Web development' : (p.serviceType || p.name), description: p.description, url,
    provider: { '@id': SITE + '/#organization' }, areaServed: area.map((n) => (n === 'Europe' ? { '@type': 'Place', name: n } : { '@type': 'Country', name: n }))
  };
  if (p.tiers) service.offers = { '@type': 'AggregateOffer', priceCurrency: 'USD', lowPrice: p.tiers[0].price, highPrice: Math.max(...p.tiers.map((t) => t.price)), offerCount: p.tiers.length, url: url + '#pricing',
    offers: p.tiers.map((t) => ({ '@type': 'Offer', name: t.name, price: String(t.price), priceCurrency: 'USD', url: SITE + '/account?order=' + t.key })) };
  else if (p.packages) service.offers = { '@type': 'AggregateOffer', priceCurrency: p.price.currency || 'USD', lowPrice: Math.min(...p.packages.map((x) => x[1])), highPrice: Math.max(...p.packages.map((x) => x[1])), url: url + '#pricing' };
  else if (p.price.from) service.offers = { '@type': 'Offer', price: String(p.price.from), priceCurrency: 'USD', description: p.price.label + ' (from)', url: url + '#pricing' };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Services', item: SITE + '/services' },
    { '@type': 'ListItem', position: 3, name: p.name, item: url }] };
  const faqs = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const extra = [];
  if (p.lead) {
    // the person behind the service (E-E-A-T): from the CV, no contact details
    const person = { '@context': 'https://schema.org', '@type': 'Person', '@id': url + '#' + p.lead.name.toLowerCase(), name: p.lead.name, jobTitle: p.lead.role.split(',')[0], description: p.lead.bio,
      knowsLanguage: p.lead.languages, knowsAbout: ['Game localization', 'Translation', 'Linguistic quality assurance', 'Subtitling', 'Manga translation', 'Software localization'],
      alumniOf: p.lead.education.map(([, w]) => ({ '@type': 'CollegeOrUniversity', name: w.split(',')[0] })), worksFor: { '@id': SITE + '/#organization' } };
    extra.push(person);
  }
  return [service, crumbs, faqs, ...extra].map((j) => '<script type="application/ld+json">' + JSON.stringify(j).replace(/</g, '\\u003c') + '</script>').join('');
}

function render(tpl, p) {
  const url = SITE + '/' + p.slug, t = esc(p.title), d = esc(p.description);
  let h = tpl;
  const set = (re, val, what) => { if (!re.test(h)) throw new Error('template: ' + what); h = h.replace(re, () => val); };
  set(/<title>[\s\S]*?<\/title>/, `<title>${t}</title>`, 'title');
  set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${d}">`, 'description');
  h = h.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '');
  set(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">` + (p.kind === 'location' ? HREFLANG : `<link rel="alternate" hreflang="en" href="${url}"><link rel="alternate" hreflang="x-default" href="${url}">`), 'canonical');
  set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${t}">`, 'og:title');
  set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${d}">`, 'og:description');
  set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`, 'og:url');
  set(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${SITE}/api/og?title=${encodeURIComponent(p.name).replace(/%20/g, '+')}&amp;type=website">`, 'og:image');
  set(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${t}">`, 'twitter:title');
  set(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${d}">`, 'twitter:description');
  set(/(?:<script type="application\/ld\+json">[\s\S]*?<\/script>)+/, schema(p), 'json-ld');
  set(/<a href="services.html" data-i18n="nav.services">/, '<a href="services.html" class="active" data-i18n="nav.services">', 'nav');
  const wa = (tpl.match(/<a href="\/contact\?chat=1" data-chat-open class="btn-chat"[\s\S]*?<\/a>/) || [])[0];
  if (!wa) throw new Error('template: chat button');
  set(/<main id="main">[\s\S]*<\/main>/, main(p, wa), 'main');
  return h;
}

// services.html: links to every service and industry page (between markers, rebuilt each run)
function linkHub() {
  const f = path.join(ROOT, 'services.html');
  let s = fs.readFileSync(f, 'utf8');
  s = s.replace(/<!--landing-links-->[\s\S]*?<!--\/landing-links-->/, '');
  const at = s.lastIndexOf('<section', s.indexOf('data-i18n="services.process.heading"'));
  if (at < 0) throw new Error('services.html: process section not found');
  const group = (kind) => PAGES.filter((p) => p.kind === kind).map((p) => `<a href="/${p.slug}" class="card" style="display:block; padding:22px; color:inherit; text-decoration:none;"><h3 style="font-size:1.05rem; margin-bottom:6px;">${esc(p.name)}</h3><span class="card-link">${p.price.from ? 'From ' + money(p.price.from) : 'Fixed quote'} &#8594;</span></a>`).join('');
  const where = PAGES.filter((p) => p.kind === 'location').map((p) => `<a href="/${p.slug}" class="card-link">${esc(p.name.replace('Web Development ', ''))}</a>`)
    .concat([['usa', 'USA'], ['uk', 'UK'], ['europe', 'Europe']].map(([s, n]) => `<a href="/web-development-${s}" class="card-link">${n}</a>`)).join(' &#183; ');
  const block = '<!--landing-links--><section class="section-pad section-light" style="background:var(--paper-3)"><div class="container">' +
    head2('Specialist services', 'Find the right service for your project', 'Detailed pages with what is included, pricing, timelines and related projects.') +
    `<div class="grid grid-2" style="gap:16px;">${group('service')}</div>` +
    `<div class="section-head reveal" style="margin-top:56px;"><div class="eyebrow">Industries</div><h2>Websites built for your industry</h2></div><div class="grid grid-2" style="gap:16px;">${group('industry')}</div>` +
    PAGES.filter((p) => p.kind === 'translation').map((p) => `<div class="section-head reveal" style="margin-top:56px;"><div class="eyebrow">Translation &amp; localization</div><h2>Game, software, subtitle and manga translation</h2><p>Japanese, English and Thai translation and in-build LQA from our localization team.</p></div>` +
      `<div class="grid grid-2" style="gap:16px;"><a href="/${p.slug}" class="card" style="display:block; padding:22px; color:inherit; text-decoration:none;"><h3 style="font-size:1.05rem; margin-bottom:6px;">${esc(p.name)}</h3><span class="card-link">${esc(p.price.label)} &#8594;</span></a></div>`).join('') +
    `<p class="reveal" style="margin-top:32px;">Where we work: ${where} &#183; and worldwide. Wherever your business is, we work with you remotely, at times that suit your time zone.</p>` +
    '</div></section><!--/landing-links-->';
  fs.writeFileSync(f, s.slice(0, at) + block + s.slice(at));
}

// The hand-built USA, UK and Europe pages: shared hreflang set, plus a block with real projects and service links
const COUNTRY_EXTRA = {
  'web-development-usa': { h: 'Recent work', cases: ['fytr-hub-fight-night-platform', 'ab-cleaning-solution-website'], note: 'Our team works in UTC+1. Calls are arranged in your morning, and written updates arrive before your day starts.' },
  'web-development-uk': { h: 'Work you can check', cases: ['fytr-hub-fight-night-platform', 'killer-pool-uk-pub-game-platform'], note: 'Our team works in UTC+1: the same time as the UK in summer and one hour ahead in winter, so we work your hours.' },
  'web-development-europe': { h: 'Work you can check', cases: ['fytr-hub-fight-night-platform', 'researchhub-academic-web-app'], note: 'Our team works in UTC+1, the same as Central European Time for most of the year. Running a business in Germany? See our page for German businesses.', link: ['/web-development-germany', 'Web development for German businesses'] }
};
function handCountryPages() {
  for (const [slug, x] of Object.entries(COUNTRY_EXTRA)) {
    const f = path.join(ROOT, slug + '.html');
    let s = fs.readFileSync(f, 'utf8');
    s = s.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '');
    if (!s.includes('<link rel="canonical"')) throw new Error(slug + ': no canonical');
    s = s.replace(/(<link rel="canonical" href="[^"]*">)/, (m) => m + HREFLANG);
    s = s.replace(/<!--country-extra-->[\s\S]*?<!--\/country-extra-->/, '');
    const cards = x.cases.map((c) => { const pr = PROJECTS[c]; return `<a href="/work/${c}" class="card reveal" style="display:block; padding:28px; color:inherit; text-decoration:none;"><div style="font-size:0.8rem; color:var(--text-muted); margin-bottom:6px;">${esc(pr.subtitle)}</div><h3 style="margin-bottom:8px;">${esc(pr.title)}</h3><p style="color:var(--text-muted); margin-bottom:10px;">${esc(CASE_BLURB[c])}</p><span class="card-link">Read the case study &#8594;</span></a>`; }).join('');
    const svc = PAGES.filter((p) => p.kind === 'service').map((p) => `<a href="/${p.slug}" class="card-link">${esc(p.name)}</a>`).join(' &#183; ');
    const block = `<!--country-extra--><section class="section-pad section-light" style="background:var(--paper-3)"><div class="container">${head2('Our work', x.h, x.note)}` +
      (x.link ? `<p class="reveal" style="margin:-12px 0 24px;"><a href="${x.link[0]}" class="card-link">${esc(x.link[1])} &#8594;</a></p>` : '') +
      `<div class="grid grid-2" style="gap:24px;">${cards}</div><p class="reveal" style="margin-top:28px; line-height:1.9;">Specialist services: ${svc}</p></div></section><!--/country-extra-->`;
    const at = s.lastIndexOf('<section', s.indexOf('<div class="final-cta'));
    if (at < 0) throw new Error(slug + ': final CTA not found');
    fs.writeFileSync(f, s.slice(0, at) + block + s.slice(at));
  }
}

// Footer: list the Germany and Canada pages after Europe on every page (relative links, like the rest of the footer),
// and every service page under Services (root-relative clean URLs, so they work from /blog and /work too)
const FOOTER_SERVICES = '<li><a href="/services" data-i18n="footer.svc_web">Web Development</a></li>' +
  PAGES.filter((p) => p.kind === 'service').map((p) => `<li><a href="/${p.slug}">${esc(p.name)}</a></li>`).join('');
function footerLinks() {
  let n = 0;
  for (const d of ['', 'blog', 'work']) for (const name of fs.readdirSync(path.join(ROOT, d))) {
    if (!name.endsWith('.html')) continue;
    const f = path.join(ROOT, d, name);
    const s = fs.readFileSync(f, 'utf8');
    let out = s.replace(/<li><a href="((?:\.\.\/)?)web-development-europe\.html">Web Development Europe<\/a><\/li>(?!<li><a href="(?:\.\.\/)?web-development-germany)/, (m, up) => m + `<li><a href="${up}web-development-germany.html">Web Development Germany</a></li><li><a href="${up}web-development-canada.html">Web Development Canada</a></li>`);
    // Services column: every service page, rebuilt each run
    out = out.replace(/(<h4 data-i18n="footer\.services">Services<\/h4>)<ul( class="footer-svc")?>[\s\S]*?<\/ul>/, (m, h4) => `${h4}<ul class="footer-svc">${FOOTER_SERVICES}</ul>`);
    if (out !== s) { fs.writeFileSync(f, out); n++; }
  }
  if (n) console.log('footer: country links added on', n, 'pages');
}

// llms.txt: the plain-text summary AI assistants read (ChatGPT, Perplexity, Google AI). Rebuilt from the same sources
// as the pages, so prices and pages never drift.
function llmsTxt() {
  const line = (p) => `- [${p.name}](${SITE}/${p.slug})${p.price.from ? ': from ' + money(p.price.from, p.price.currency) : ''}. ${p.description}`;
  const kind = (k) => PAGES.filter((p) => p.kind === k);
  const svc = kind('service').filter((p) => !p.slug.startsWith('hire-'));
  const faqs = PAGES.filter((p) => ['hire-full-stack-developers', 'mobile-app-development', 'saas-mvp-development', 'shopify-development'].includes(p.slug))
    .flatMap((p) => p.faqs.slice(0, 2)).map(([q, a]) => `### ${q}\n${a}`);
  const out = [
    '# CleverStack: Full-Stack Web, App & Software Development',
    '',
    '> CleverStack (cleverstack.dev) is a full-stack web development studio: a remote team of developers and software engineers building websites, online stores, web apps, SaaS products, mobile apps, desktop apps and plugins for businesses worldwide, mainly in the USA, UK, Canada, Germany and the rest of Europe. Fixed quotes before work starts; the client owns the code.',
    '',
    '## Packages (USD, fixed price)',
    '- Starter Website ($499): up to 5 pages, mobile-responsive, SEO foundation, 5–7 days',
    '- Business Website ($999): up to 10 pages with CMS, custom theme, advanced SEO',
    '- E-Commerce Store ($1,749): Shopify or WooCommerce store, up to 20 products',
    '- Custom Web App ($3,000): logins and roles, database, one API integration, admin panel, 14–28 days',
    '- SEO & Growth ($549): technical SEO audit, keyword research, on-page optimisation',
    '- Fix & Redesign ($799): site audit, redesign, speed optimisation',
    '- Every service page also has three fixed-price packages (Basic, Standard, Premium) that can be ordered online; the "from" prices below are the Basic package',
    '- Bigger or different projects get a custom offer with a fixed price after a free call',
    '- Prices in pounds and euros: ' + SITE + '/web-development-uk, ' + SITE + '/web-development-europe',
    '',
    '## Services', ...svc.map(line),
    '',
    '## Hire developers', ...kind('service').filter((p) => p.slug.startsWith('hire-')).map(line),
    '',
    '## Industries', ...kind('industry').map(line),
    '',
    '## Translation & localization', ...kind('translation').map(line),
    '- Japanese, English and Thai, including direct Japanese to Thai. Game localization, IT and software localization, subtitling, manga translation and in-build LQA. Quotes per word or per project; NDAs signed.',
    '',
    '## Countries',
    `- [Web development USA](${SITE}/web-development-usa)`, `- [Web development UK](${SITE}/web-development-uk)`, `- [Web development Europe](${SITE}/web-development-europe)`,
    ...kind('location').map((p) => `- [${p.name}](${SITE}/${p.slug})`),
    '- Clients worldwide, remote; team works in UTC+1 and schedules calls in the client\'s time zone.',
    '',
    '## Common questions', ...faqs,
    '',
    '## Key pages',
    `- Services and pricing: ${SITE}/services`, `- Pricing: ${SITE}/pricing`, `- Tech stack (languages, frameworks and tools for web, mobile, desktop, AI and games): ${SITE}/tech-stack`, `- Enterprise projects (contracts, support plans, procurement): ${SITE}/enterprise`, `- Security and compliance: ${SITE}/security`, `- Portfolio and case studies: ${SITE}/portfolio`, `- Client reviews: ${SITE}/reviews`,
    `- Blog: ${SITE}/blog`, `- About: ${SITE}/about`, `- Contact: ${SITE}/contact`,
    '',
    '## Contact',
    '- Email: hello@cleverstack.dev',
    `- Free 30-minute call: ${SITE}/contact`,
    '- Location: remote, worldwide',
    '',
    '## Founder',
    'Falope Henry Sam, full-stack developer and founder of CleverStack.',
    '',
    '## Team',
    '- Clever Web, Full Stack Developer & Zoho CRM Expert. Builds web apps, dashboards and SaaS MVPs with React, Next.js and Node, plus Wix and WordPress business sites and Zoho CRM automation.',
    '- Mike, Full Stack & WordPress Developer. Designs and builds fast, mobile-responsive WordPress and custom websites with Elementor and WooCommerce, structured to turn visitors into clients.',
    '- Clevian, Frontend & CMS Web Developer. Builds clean, fast websites in WordPress, Webflow and Wix, with a focus on clarity, performance and conversion.',
    '- Vicky, AI Automation & CRM Expert. Connects AI to everyday business workflows with n8n, Make.com and Zoho, and builds custom React and Node tools, chatbots and integrations.',
    ...kind('translation').filter((p) => p.lead).map((p) => `- ${p.lead.name}, ${p.lead.role}. Game localization since 2020, about 450,000 words localized for Japanese mobile RPGs and visual novels, in-build LQA. ${SITE}/${p.slug}`),
    '',
    '## Not to be confused with',
    'CleverStack at cleverstack.dev is a web development studio. It has no connection to the open-source software framework with a similar name.',
    ''
  ];
  fs.writeFileSync(path.join(ROOT, 'llms.txt'), out.join('\n'));
}

function words(html) { return html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length; }

validate();
const tpl = fs.readFileSync(path.join(ROOT, 'web-development-usa.html'), 'utf8');
for (const p of PAGES) {
  const html = render(tpl, p);
  fs.writeFileSync(path.join(ROOT, p.slug + '.html'), accountNav(p.slug + '.html', html));
  const m = html.match(/<main[\s\S]*<\/main>/)[0];
  console.log(p.slug + '.html', words(m), 'words');
}
// remove pages whose source was deleted
for (const f of fs.readdirSync(ROOT)) {
  if (!f.endsWith('.html') || BY_SLUG[f.slice(0, -5)]) continue;
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
  if (/<main id="main" data-landing="/.test(s)) { fs.unlinkSync(path.join(ROOT, f)); console.log('removed stale', f); }
}
linkHub();
llmsTxt();
console.log('services.html: links to', PAGES.length, 'pages');
handCountryPages();
footerLinks();
require('./build-sitemap')();
console.log('Next: npm run assets');
