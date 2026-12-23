#!/usr/bin/env node
// scripts/apply-account-nav.js: client accounts in the header and the homepage hero, on every page.
// * Header: "Book a Call" becomes "Sign in" + "Join" (Fiverr's pattern). The header's style is unchanged; account-nav.js
//   turns them into a notification bell and an account menu for signed-in clients.
// * Homepage hero: "Join CleverStack" + "Sign in" (the chat stays available from the chat button).
// Run after apply-redesign.js and before version-assets.js. Safe to re-run.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SKIP = new Set(['admin.html']);
function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || ['node_modules', 'vendor', 'scripts', 'tests', 'docs', 'api', 'lib', 'images', 'videos'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const BOOK = /<a href="https:\/\/calendly\.com\/henryygeorge25\/30min" class="btn btn-primary" target="_blank" rel="noopener"(?: data-i18n="nav\.book_call")?>Book a Call<\/a>/;
const NAV = '<a href="/login" class="acct-signin" data-acct-login data-i18n="nav.signin">Sign in</a> <a href="/signup" class="btn btn-primary" data-acct-join data-i18n="nav.join">Join</a>';
const HERO = /<div class="hero-ctas">[\s\S]*?<\/div>/;
const HERO_NEW = '<div class="hero-ctas"><a href="/signup" class="btn btn-primary btn-glow" data-i18n="hero.cta_join">Join CleverStack <span class="btn-arrow">→</span></a> <a href="/login" class="btn btn-ghost" data-i18n="hero.cta_signin">Sign in</a></div>';

// plan names on the cards -> package keys in lib/accounts.js (PACKAGES)
const PLAN_KEYS = [['Starter Website', 'starter'], ['Business Website', 'business'], ['E-Commerce Store', 'ecommerce'], ['Custom Web App', 'webapp'], ['SEO &amp; Growth', 'seo'], ['SEO & Growth', 'seo'], ['Fix &amp; Redesign', 'redesign'], ['Fix & Redesign', 'redesign']];

const MOBILE = /<a href="https:\/\/calendly\.com\/henryygeorge25\/30min" target="_blank" rel="noopener" class="cta-book" data-i18n="mobile\.book">Book a Free Call<\/a>/;
const MOBILE_NEW = '<a href="/signup" class="cta-book" data-acct-mjoin data-i18n="mobile.join">Join free</a>';

const QUOTE = /<a href="https:\/\/calendly\.com\/henryygeorge25\/30min" class="btn (btn-primary|btn-ghost)" target="_blank" rel="noopener">Get a fixed quote(?: <span class="btn-arrow">(&#8594;|&rarr;)<\/span>)?<\/a>/g;
const PRICE_KEYS = [['$499', 'starter'], ['$999', 'business'], ['$1,749', 'ecommerce'], ['$3,000', 'webapp'], ['$549', 'seo'], ['$799', 'redesign']];
const QUOTE_LOG = [], QUOTE_CTX = [];
const SPEC = '<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/api/*"}},{"not":{"href_matches":"/admin*"}},{"not":{"selector_matches":"[target=_blank],[href*=\'chat=1\']"}}]},"eagerness":"moderate"}]}</script>';
const CUSTOM = { 'ai-seo-aeo-geo-services.html': 'AI search optimisation (AEO and GEO)', 'desktop-app-development.html': 'a desktop app', 'lovable-bolt-app-fixes.html': 'fixing my Lovable or Bolt app',
  'multi-vendor-marketplace-development.html': 'a multi-vendor marketplace', 'n8n-automation.html': 'n8n automation', 'plugin-extension-development.html': 'a plugin or browser extension', 'zoho-crm-automation.html': 'Zoho CRM automation' };
const PICKER = /^(pricing|web-development-[a-z]+)\.html$/;

// one page's account changes (header, buttons, hero). build-landing.js and build-pricing.js use it too, so their output
// already matches and "npm run landing" on its own changes nothing.
function transform(rel, h) {
  if (SKIP.has(rel)) return h;
  const hs = h.indexOf('<header class="site-header"'), he = h.indexOf('</header>', hs);
  if (hs >= 0 && he > hs) {
    let head = h.slice(hs, he);
    if (BOOK.test(head)) head = head.replace(BOOK, NAV);
    h = h.slice(0, hs) + head + h.slice(he);
    // the header script, next to site-nav.js (same relative prefix)
    if (!/account-nav\.js/.test(h)) h = h.replace(/(<script src="((?:\.\.\/)*)site-nav\.js(?:\?v=[0-9a-f]+)?" defer><\/script>)/, (m, tag, pre) => tag + '<script src="' + pre + 'account-nav.js" defer></script>');
  }
  // pricing cards (pricing.html and services.html): "Get Started" orders that package online in the client's account
  if (rel === 'pricing.html' || rel === 'services.html') {
    h = h.replace(/<a href="https:\/\/calendly\.com\/henryygeorge25\/30min" class="btn btn-primary btn-block" target="_blank" rel="noopener" data-i18n="services\.pricing\.cta">Get Started<\/a>/g, (m, at) => {
      const before = h.slice(Math.max(0, at - 4000), at);
      let best = null, pos = -1;
      for (const [name, key] of PLAN_KEYS) { const i = before.lastIndexOf('>' + name + '<'); if (i > pos) { pos = i; best = key; } }
      if (!best) throw new Error(rel + ': a Get Started button with no plan name before it');
      return '<a href="/account?order=' + best + '" class="btn btn-primary btn-block" data-i18n="services.pricing.cta">Get Started</a>';
    });
  }
  // more value on every pricing card: the free consultation first, the extras last (same lists as lib/package-seed.js)
  if (rel === 'pricing.html' || rel === 'services.html') {
    const SPK = require('../lib/service-packages.cjs');
    const seedText = fs.readFileSync(path.join(__dirname, '..', 'lib', 'package-seed.js'), 'utf8');
    const SEED = JSON.parse(seedText.slice(seedText.indexOf('{', seedText.indexOf('export default'))).replace(/;\s*$/, ''));
    h = h.replace(/(<div class="pricing-card[^"]*">[\s\S]*?<ul>)([\s\S]*?)(<\/ul><a href="\/account\?order=([a-z0-9-]+)")/g, (m, a, items, b, key) => {
      const p = SEED[key];
      if (!p || items.includes(SPK.CONSULT)) return m;
      const known = new Set(Object.values(SPK.EXTRAS).flatMap((k) => Object.values(k).flat()));
      const extras = p.features.filter((f) => known.has(f));
      const li = (t) => '<li>' + t.replace(/&/g, '&amp;') + '</li>';
      return a + li(SPK.CONSULT) + items + extras.map(li).join('') + b;
    });
  }
  // the phone sticky bar does the header's job on small screens: Join instead of the calendar
  h = h.replace(MOBILE, MOBILE_NEW);
  // "Get a fixed quote" (to the calendar) becomes "Order now": the package whose price appears just before the button,
  // or the package picker when the page shows none. Calls can still be booked from the page's other sections.
  h = h.replace(QUOTE, (m, cls, arrow, at) => {
    const after = (arrow ? ' <span class="btn-arrow">' + arrow + '</span>' : '') + '</a>';
    // services priced per project: the chat opens with the request started, and the team sends an offer to accept and pay
    if (CUSTOM[rel]) { QUOTE_LOG.push(rel + ' -> custom offer'); QUOTE_CTX.push(CUSTOM[rel]);
      return '<a href="/contact?chat=1" class="btn ' + cls + '" data-chat-open data-chat-msg="Hi, I would like a custom offer for ' + CUSTOM[rel] + '. " data-i18n="cta.custom_offer">Get a custom offer' + after; }
    if (PICKER.test(rel)) { QUOTE_LOG.push(rel + ' -> picker'); QUOTE_CTX.push('several packages');
      return '<a href="/account#new" class="btn ' + cls + '" data-i18n="cta.order_now">Order now' + after; }
    const before = h.slice(Math.max(0, at - 2500), at);
    // the headline price ("From $499") decides; a bare price only counts when there is no headline one
    let key = '', pos = -1;
    const froms = [...before.matchAll(/From (\$[\d,]+)/g)];
    if (froms.length) key = (PRICE_KEYS.find(([p]) => p === froms[froms.length - 1][1]) || [])[1] || '';
    else for (const [price, k] of PRICE_KEYS) { const i = before.lastIndexOf(price); if (i > pos) { pos = i; key = k; } }
    QUOTE_CTX.push(rel + ' | ' + (froms.length ? froms[froms.length - 1][0] : 'no From') + ' | ' + before.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(-140));
    QUOTE_LOG.push(rel + ' -> ' + (key || 'picker'));
    return '<a href="/account' + (key ? '?order=' + key : '#new') + '" class="btn ' + cls + '" data-i18n="cta.order_now">Order now' + (arrow ? ' <span class="btn-arrow">' + arrow + '</span>' : '') + '</a>';
  });
  // UK page cards (prices in pounds): websites (two packages) -> picker, stores, web apps, SEO
  if (rel === 'web-development-uk.html') {
    const UK = ['#new', '?order=ecommerce', '?order=webapp', '?order=seo'];
    let k = 0;
    h = h.replace(/<a href="https:\/\/calendly\.com\/henryygeorge25\/30min" class="card-link" target="_blank" rel="noopener">Get Started &#10132;<\/a>/g, () => '<a href="/account' + (UK[k++] || '#new') + '" class="card-link">Get Started &#10132;</a>');
    if (k && k !== 4) throw new Error('web-development-uk.html: expected 4 package cards, found ' + k);
  }
  if (rel === 'index.html' && HERO.test(h) && !h.includes('data-i18n="hero.cta_join"')) h = h.replace(HERO, HERO_NEW);
  // speed: the browser fetches a page as soon as the pointer rests on its link, so the click opens it at once
  // (prefetch only: nothing runs early, so analytics and chats are not touched). Not on the CRM pages.
  if (!/^admin/.test(rel) && h.includes('</head>')) h = h.includes('type="speculationrules"') ? h.replace(/<script type="speculationrules">[\s\S]*?<\/script>/, () => SPEC) : h.replace('</head>', SPEC + '</head>');
  // package cards follow the packages published in the CRM
  if (/class="(?:pricing-card|pk)[ "]/.test(h) && h.includes('/account?order=') && !h.includes('packages-live.js')) {
    const pre = rel.includes('/') ? '../' : '';
    h = h.replace(/(<script src="(?:\.\.\/)*account-nav\.js(?:\?v=[0-9a-f]+)?" defer><\/script>)/, (m) => m + '<script src="' + pre + 'packages-live.js" defer></script>');
  }
  return h;
}
module.exports = { transform };

if (require.main === module) {
  let n = 0;
  for (const file of walk(ROOT, [])) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const before = fs.readFileSync(file, 'utf8');
    const h = transform(rel, before);
    if (h !== before) { fs.writeFileSync(file, h); n++; }
  }
if (process.argv.includes('--show')) console.log(QUOTE_LOG.map((l, i) => l + '\n    ' + QUOTE_CTX[i]).join('\n'));
  console.log('apply-account-nav: updated ' + n + ' pages');
}
