#!/usr/bin/env node
// scripts/redesign-home.js: one-off move of the homepage sections to the cloned layout (glass plate hero, text pills
// for the stack, card visuals, why panel). Content and data-i18n keys stay. Safe to run again.
const fs = require('fs');
const path = require('path');
const F = path.join(__dirname, '..', 'index.html');
let h = fs.readFileSync(F, 'utf8');
const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const plates = [
  ['Frontend', ['React', 'Next.js', 'Tailwind'], '#6366F1', '#818cf8', '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'],
  ['Backend', ['Node.js', 'PHP', 'Laravel'], '#2AA79F', '#37C4BB', '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>'],
  ['Database', ['MongoDB', 'MySQL', 'Postgres'], '#4F46E5', '#2AA79F', '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'],
  ['Delivery', ['SEO', 'CDN'], '#818cf8', '#4F46E5', '<path d="M9 15l-3-3c1.5-4 5-8 12-9-1 7-5 10.5-9 12z"/><path d="M6 12l-2 1 1 3M12 18l-1 2-3-1"/>']
];
const visual = '<div class="stack3d" aria-hidden="true"><div class="plates">' + plates.map(([k, t, a, b, d], i) => `<div class="sv" style="--i:${i};--a:${a};--b:${b}"><span class="ic">${ic(d)}</span><span><span class="k">${k}</span><span class="v">${t.map((x) => `<em>${x}</em>`).join('')}</span></span><span class="on"></span></div>`).join('') +
  '</div><div class="chip-float a"><small>Client reviews</small><b>60 <i>five-star</i></b></div><div class="chip-float b"><small>Projects delivered</small><b>68+</b></div></div>';
const cut = (from, tagName) => { // [start,end) of the element that starts at index `from`
  const re = new RegExp(`<(/)?${tagName}\\b`, 'g'); re.lastIndex = from; let d = 0, m;
  while ((m = re.exec(h))) { d += m[1] ? -1 : 1; if (!d) return h.indexOf('>', re.lastIndex) + 1; }
  throw new Error('unclosed ' + tagName);
};
// hero visual and the price note
let at = h.indexOf('<div class="hero-visual">');
if (at > -1) { const end = cut(at, 'div'); h = h.slice(0, at) + visual + h.slice(end); }
at = h.indexOf('<div class="stack3d"');
if (at > -1) { const end = cut(at, 'div'); h = h.slice(0, at) + visual + h.slice(end); }
if (!h.includes('class="hero-note"')) h = h.replace('<div class="trust-strip">', '<p class="hero-note" data-i18n="hero.stack_caption">$ from $499 · fixed price · free audit</p><div class="trust-strip">');
// technologies: text pills, no 75 KB of inline logos
const TECH = ['React', 'Next.js', 'Tailwind CSS', 'Node.js', 'PHP', 'Laravel', 'MongoDB', 'MySQL', 'PostgreSQL', 'WordPress', 'Shopify', 'WooCommerce', 'Wix', 'Squarespace', 'Sanity', 'Contentful'];
const pills = TECH.map((t) => `<span class="tech-pill">${t}</span>`).join('');
const dup = TECH.map((t) => `<span class="tech-pill" aria-hidden="true">${t}</span>`).join('');
at = h.indexOf('<div class="logo-scroll-wrap');
if (at > -1) {
  const s = h.lastIndexOf('<section', at), end = cut(s, 'section');
  h = h.slice(0, s) + '<section class="tech" aria-label="Technologies"><div class="container"><div class="section-head"><h2 data-i18n="trust.title">The stack behind every build we ship.</h2></div></div>' +
    `<div class="marq"><div class="marq-t">${pills}${dup}</div></div></section>` + h.slice(end);
}
// visuals on the three service cards
const VIS = [
  '<div class="vis" aria-hidden="true"><div class="dots"><i></i><i></i><i></i></div><div class="img"></div><div class="ln" style="width:78%"></div><div class="cta"></div></div>',
  '<div class="vis api" aria-hidden="true"><div><span><b>POST</b> /api/lead</span><i>201</i></div><div><span><b>SYNC</b> CRM</span><i>ok</i></div><div><span><b>SEND</b> follow-up</span><i>ok</i></div><div><span>deploy</span><i>live</i></div></div>',
  '<div class="vis" aria-hidden="true"><div class="row"><span class="pic"></span><span class="g"><span class="ln" style="display:block;width:62%;margin:0"></span><span class="ln" style="display:block;width:38%"></span></span></div><div class="bar"></div><div class="ok">Checkout complete</div></div>'
];
let n = 0;
const sp = h.indexOf('id="services-preview"'), spEnd = h.indexOf('</section>', sp);
if (!h.slice(sp, spEnd).includes('class="vis')) h = h.slice(0, sp) + h.slice(sp, spEnd).replace(/<span class="layer-tag"/g, (m) => VIS[n++] + m) + h.slice(spEnd);
// growth bars on "Built to scale"
if (!h.includes('class="bars"')) h = h.replace('<div class="metric">Built to scale</div>', '<div class="metric">Built to scale</div><div class="bars" aria-hidden="true">' + [12, 18, 26, 36, 52, 72, 98, 128].map((x) => `<i style="height:${x}px"></i>`).join('') + '</div>');
// why CleverStack becomes one glass panel
h = h.replace('<div class="container hero-grid"><div class="reveal"><div class="eyebrow" data-i18n="about_preview.eyebrow">', '<div class="container"><div class="why-panel reveal"><div><div class="eyebrow" data-i18n="about_preview.eyebrow">');
if (!h.includes('class="why-btns"')) {
  h = h.replace(/(<a href="about\.html" class="btn btn-ghost" data-i18n="about_preview\.cta_1">[\s\S]*?<\/a>) (<a href="portfolio\.html" class="btn btn-ghost" style="margin-left:12px;" data-i18n="about_preview\.cta_2">[\s\S]*?<\/a>)/, '<div class="why-btns">$1 $2</div>');
  h = h.replace('<div class="grid grid-2 reveal"><div class="stat">', '<div class="grid grid-2"><div class="stat">').replace(/(<div class="label">Five-star reviews<\/div><\/div><\/div>)(<\/div><\/section>)/, '$1</div>$2');
}
fs.writeFileSync(F, h);
console.log('index.html', Math.round(h.length / 1024) + ' KB');
