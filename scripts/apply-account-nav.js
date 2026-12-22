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

let n = 0;
for (const file of walk(ROOT, [])) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (SKIP.has(rel)) continue;
  let h = fs.readFileSync(file, 'utf8');
  const before = h;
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
  // the phone sticky bar does the header's job on small screens: Join instead of the calendar
  h = h.replace(MOBILE, MOBILE_NEW);
  if (rel === 'index.html' && HERO.test(h) && !h.includes('data-i18n="hero.cta_join"')) h = h.replace(HERO, HERO_NEW);
  if (h !== before) { fs.writeFileSync(file, h); n++; }
}
console.log('apply-account-nav: updated ' + n + ' pages');
