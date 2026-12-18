#!/usr/bin/env node
// scripts/redesign-find.js: the search panel right after the homepage hero (Fiverr style: a search box, "Quick search"
// and "Popular services" tabs, results as you type) with the stack pills under it, where Fiverr shows its
// trust badges, as quiet glass pills. The search data is
// filled in by apply-redesign.js between <!--find-data--> markers. Safe to run again.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const F = path.join(ROOT, 'index.html');
let h = fs.readFileSync(F, 'utf8');
const cut = (start, tag) => { const re = new RegExp(`<(/)?${tag}\\b`, 'g'); re.lastIndex = start; let d = 0, m; while ((m = re.exec(h))) { d += m[1] ? -1 : 1; if (!d) return h.indexOf('>', re.lastIndex) + 1; } throw new Error('unclosed'); };
// drop the text-pill strip and any earlier search block
for (const marker of ['<section class="tech"', '<section class="find"']) { const a = h.indexOf(marker); if (a > -1) h = h.slice(0, a) + h.slice(cut(a, 'section')); }
// the stack as quiet glass pills that scroll (the second copy is only there to make the loop seamless)
const TECH = ['React', 'Next.js', 'Tailwind CSS', 'TypeScript', 'Node.js', 'PHP', 'Laravel', 'MongoDB', 'MySQL', 'PostgreSQL', 'WordPress', 'Shopify', 'WooCommerce', 'Wix', 'Squarespace', 'Sanity', 'Contentful', 'Stripe', 'Vercel', 'n8n', 'Make.com'];
const logos = '<div class="marq"><div class="marq-t">' + TECH.map((t) => '<span class="tech-pill">' + t + '</span>').join('') + TECH.map((t) => '<span class="tech-pill" aria-hidden="true">' + t + '</span>').join('') + '</div></div>';
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
const QUICK = [
  ['WordPress website for a real estate agency', '/real-estate-websites'],
  ['Shopify store for a skincare or fashion brand', '/shopify-development'],
  ['SaaS MVP with logins, billing and a dashboard', '/saas-mvp-development'],
  ['Speed up a slow website that loses visitors', '/seo-speed-optimization'],
  ['Mobile app for iPhone and Android', '/mobile-app-development']
];
const POPULAR = [
  ['Landing Page Design', '/landing-page-design'], ['Website Redesign', '/website-redesign'], ['React & Next.js Web App Development', '/react-nextjs-development'],
  ['n8n & Make.com Automation', '/n8n-automation'], ['Lovable & Bolt App Fixes', '/lovable-bolt-app-fixes']
];
const esc = (s) => s.replace(/&/g, '&amp;');
const list = (id, rows, hidden) => `<ul class="find-list" id="${id}" role="tabpanel" aria-labelledby="${id}-tab"${hidden ? ' hidden' : ''}>${rows.map(([t, href]) => `<li><a href="${href}"><span>${esc(t)}</span>${arrow}</a></li>`).join('')}</ul>`;
const section = '<section class="find" aria-labelledby="find-h"><div class="container">' +
  '<h2 class="find-h" id="find-h">What are you looking to build?</h2>' +
  '<div class="find-box"><form class="find-form" role="search" action="/services" method="get">' +
  '<label class="sr-only" for="find-q">Search our services and guides</label>' +
  '<input id="find-q" name="q" type="search" autocomplete="off" spellcheck="false" placeholder="Try &quot;Shopify store for a skincare brand&quot;">' +
  '<button type="submit" aria-label="Search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></form>' +
  '<div class="find-tabs" role="tablist" aria-label="Search suggestions">' +
  '<button type="button" role="tab" id="find-quick-tab" aria-controls="find-quick" aria-selected="true"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>Quick search</button>' +
  '<button type="button" role="tab" id="find-pop-tab" aria-controls="find-pop" aria-selected="false" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 17 6-6 4 4 8-8M15 7h6v6"/></svg>Popular services</button></div>' +
  list('find-quick', QUICK) + list('find-pop', POPULAR, true) +
  '<ul class="find-list find-results" id="find-results" hidden aria-live="polite"></ul></div>' +
  '<p class="stack-label" data-i18n="trust.title">The stack behind every build we ship.</p>' + logos +
  '<!--find-data--><!--/find-data--></div></section>';
const heroEnd = cut(h.indexOf('<section class="hero'), 'section');
h = h.slice(0, heroEnd) + section + h.slice(heroEnd);
fs.writeFileSync(F, h);
console.log('search section added after the hero');
