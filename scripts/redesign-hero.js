#!/usr/bin/env node
// scripts/redesign-hero.js: the homepage hero, sized to fit one screen on a computer: a short headline with a typed
// ending, a glowing dotted earth with orbit rings (drawn by site-nav.js), four glass service cards around it and a glass
// proof bar with real numbers. The eyebrow and buttons are read from the current hero (with their data-i18n keys).
// The headline and sub line match hero.heading / hero.sub in i18n.js. Safe to run again.
const fs = require('fs');
const path = require('path');
const F = path.join(__dirname, '..', 'index.html');
let h = fs.readFileSync(F, 'utf8');
const a = h.indexOf('<section class="hero');
if (a < 0) throw new Error('index.html: hero not found');
const re = /<(\/)?section\b/g; re.lastIndex = a; let d = 0, m, b = -1;
while ((m = re.exec(h))) { d += m[1] ? -1 : 1; if (!d) { b = h.indexOf('>', re.lastIndex) + 1; break; } }
const old = h.slice(a, b);
const pick = (rx, what) => { const x = old.match(rx); if (!x) throw new Error('hero: ' + what + ' not found'); return x[0]; };
const eyebrow = pick(/<div class="eyebrow"[^>]*>[\s\S]*?<\/div>/, 'eyebrow');
const ctas = pick(/<div class="hero-ctas">[\s\S]*?<\/a> <a[\s\S]*?<\/a><\/div>/, 'buttons');
const faces = pick(/<span class="hero-faces"[\s\S]*?<\/span>/, 'faces');
const label = pick(/<span class="label"[^>]*>[\s\S]*?<\/span>/, 'label');
const h1 = '<h1 data-i18n="hero.heading">Websites and apps built to <span class="hl"><span class="rotating-text-wrapper"><span class="tw-sizer" aria-hidden="true" data-text="automate the busywork."></span><span id="rotatingText" aria-live="polite">win you more clients.</span></span></span></h1>';
const sub = '<p class="hero-sub" data-i18n="hero.sub">Frontend, backend, database and SEO from one team, at a fixed price.</p>';
const ic = (k) => `<span class="mi-ic"><svg aria-hidden="true"><use href="#mi-${k}"/></svg></span>`;
const CARDS = [
  ['tl', '/services', 'layout', 'Websites', 'Business sites and landing pages that load fast and convert.'],
  ['bl', '/n8n-automation', 'zap', 'Automation', 'n8n, Make.com and Zoho workflows that save hours every week.'],
  ['tr', '/react-nextjs-development', 'window', 'Web apps', 'Dashboards, portals and SaaS products built to grow.'],
  ['br', '/shopify-development', 'cart', 'E-commerce', 'Shopify and WooCommerce stores with a checkout that sells.']
];
const arrow = '<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const STATS = [['68+', 'Projects delivered'], ['5.0', 'Average rating'], ['60', 'Five-star reviews'], ['5+', 'Years building']];
const hero = '<section class="hero hero-orb"><div class="container">' +
  `<div class="hero-center">${eyebrow}${h1}${sub}${ctas}</div>` +
  '<div class="orb-stage"><div class="orb" aria-hidden="true"><canvas class="orb-canvas" width="900" height="900"></canvas></div>' +
  `<div class="orb-cards">${CARDS.map(([pos, href, icon, t, p]) => `<a class="orb-card ${pos}" href="${href}">${ic(icon)}<b>${t}</b><span>${p}</span>${arrow}</a>`).join('')}</div></div>` +
  `<div class="proof-bar">${faces}${label}<div class="proof-stats">${STATS.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div></div>` +
  '</div></section>';
h = h.slice(0, a) + hero + h.slice(b);
fs.writeFileSync(F, h);
console.log('hero rebuilt,', Math.round(hero.length / 1024) + ' KB');
