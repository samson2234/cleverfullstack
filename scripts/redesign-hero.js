#!/usr/bin/env node
// scripts/redesign-hero.js: the homepage hero as a centred headline over a dotted globe, with four glass service cards
// around it and a glass proof bar under it. Headline, text, buttons and their data-i18n keys are read from the current
// hero, so content never changes here. Safe to run again.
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
const h1 = pick(/<h1[\s\S]*?<\/h1>/, 'h1');
const sub = pick(/<p class="hero-sub"[\s\S]*?<\/p>/, 'sub');
const ctas = pick(/<div class="hero-ctas">[\s\S]*?<\/a> <a[\s\S]*?<\/a><\/div>/, 'buttons');
const note = pick(/<p class="hero-note"[\s\S]*?<\/p>/, 'note');
const faces = pick(/<span class="hero-faces"[\s\S]*?<\/span>/, 'faces');
const label = pick(/<span class="label"[^>]*>[\s\S]*?<\/span>/, 'label');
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
  `<div class="hero-center">${eyebrow}${h1}${sub}${ctas}${note}</div>` +
  '<div class="orb-stage"><div class="orb" aria-hidden="true"><canvas class="orb-canvas" width="600" height="600"></canvas>' +
  '<svg class="orb-rings" viewBox="0 0 600 600"><g class="r1"><ellipse cx="300" cy="300" rx="288" ry="92"/><circle class="sat" r="5"><animateMotion dur="9s" repeatCount="indefinite" path="M12 300a288 92 0 1 0 576 0a288 92 0 1 0 -576 0"/></circle></g>' +
  '<g class="r2"><ellipse cx="300" cy="300" rx="262" ry="70"/><circle class="sat" r="4"><animateMotion dur="13s" repeatCount="indefinite" path="M562 300a262 70 0 1 0 -524 0a262 70 0 1 0 524 0"/></circle></g></svg></div>' +
  `<div class="orb-cards">${CARDS.map(([pos, href, icon, t, p]) => `<a class="orb-card ${pos}" href="${href}">${ic(icon)}<b>${t}</b><span>${p}</span>${arrow}</a>`).join('')}</div></div>` +
  `<div class="proof-bar">${faces}${label}<div class="proof-stats">${STATS.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div></div>` +
  '</div></section>';
h = h.slice(0, a) + hero + h.slice(b);
fs.writeFileSync(F, h);
console.log('hero rebuilt,', Math.round(hero.length / 1024) + ' KB');
