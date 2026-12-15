#!/usr/bin/env node
// scripts/redesign-reviews.js: on /reviews the reviews clients leave themselves (from /api/reviews, for example Jess's,
// with our reply) sit at the top right, beside "What our clients say, in their own words.", newest first.
// If the list cannot load, a "Leave a review" card stays there instead of an empty space. Safe to run again.
const fs = require('fs');
const path = require('path');
const F = path.join(__dirname, '..', 'reviews.html');
let h = fs.readFileSync(F, 'utf8').replace(/\r\n/g, '\n');
const once = (a, b, what) => { if (!h.includes(a)) throw new Error('reviews.html: ' + what); h = h.replace(a, () => b); };
const FALLBACK = '<article class="rv-card rv-empty"><h3>Worked with us?</h3><p>Tell other business owners how it went. Every genuine review is published here, good or critical.</p><a class="card-link" href="review.html">Leave a review &#8594;</a></article>';
if (!h.includes('rv-hero')) {
  // the empty list section goes away; the list moves into the hero
  once('<section class="section-pad section-light"><div class="container"><div class="rv-list" id="rvList"></div></div></section>', '', 'review list section');
  const a = h.indexOf('<section class="page-hero section-light"'); if (a < 0) throw new Error('reviews.html: hero');
  const c0 = h.indexOf('<div class="container">', a), c1 = h.indexOf('</div></section>', c0);
  const inner = h.slice(c0 + '<div class="container">'.length, c1);
  h = h.slice(0, c0) + '<div class="container rv-hero"><div class="rv-hero-text">' + inner + '</div>' +
    '<aside class="rv-latest" aria-labelledby="rv-latest-h"><h2 class="rv-latest-h" id="rv-latest-h">Latest reviews</h2><div class="rv-list" id="rvList">' + FALLBACK + '</div></aside></div></section>' +
    h.slice(c1 + '</div></section>'.length);
}
// newest first, and keep the fallback card when there is nothing to show
if (!h.includes('localeCompare')) once("  list.textContent='';\n  if(!d.reviews||!d.reviews.length){return}", "  if(!d.reviews||!d.reviews.length){return}\n  list.textContent='';\n  d.reviews.sort(function(a,b){return String(b.published_at||'').localeCompare(String(a.published_at||''))});", 'loader');
h = h.replace("}).catch(function(){list.textContent=''});", '}).catch(function(){});');
fs.writeFileSync(F, h);
console.log('reviews page updated');
