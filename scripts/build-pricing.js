#!/usr/bin/env node
// scripts/build-pricing.js: builds /pricing from what is already published, so prices never drift:
//   - the six package cards are copied from the #pricing section of services.html
//   - "Starting prices" lists every service, app, industry and translation page from landing-src
//   - FAQ answers are the ones already on /services and the service pages
// Layout (head, header, footer, scripts) comes from services.html. Run before apply-redesign.js.
const fs = require('fs');
const path = require('path');
const { transform: accountNav } = require('./apply-account-nav.js'); // account header, Order now and custom offer buttons

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://cleverstack.dev';
const BOOK = 'https://calendly.com/henryygeorge25/30min';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (n, cur) => (cur === 'EUR' ? '€' : '$') + Number(n).toLocaleString('en-US');
const donor = fs.readFileSync(path.join(ROOT, 'services.html'), 'utf8');
const PAGES = require('../lib/service-packages.cjs').applyTiers(['services', 'apps', 'hire', 'industries', 'locations', 'translation'].flatMap((f) => require('../landing-src/' + f + '.js'))); // prices from the packages

function section(html, id) {
  const m = new RegExp('<section[^>]*\\sid="' + id + '"[^>]*>').exec(html);
  if (!m) throw new Error('services.html: #' + id + ' not found');
  const a = m.index, re = /<(\/)?section\b/g; re.lastIndex = a; let d = 0, x;
  while ((x = re.exec(html))) { d += x[1] ? -1 : 1; if (!d) return html.slice(a, html.indexOf('>', re.lastIndex) + 1); }
  throw new Error('unclosed section');
}
// the custom-package calculator (driven by script.js) and the budget planner come over as they are; the planner's script
// sits after </main> in services.html, so the copied layout already carries it (checked here so it cannot go missing)
const calcSec = section(donor, 'calculator');
const budgetSec = section(donor, 'budget');
const budgetJs = (donor.match(/<script>\(function\(\)\{var f=document\.getElementById\('budgetForm'\)[\s\S]*?<\/script>/) || [])[0];
if (!budgetJs) throw new Error('services.html: budget planner script not found');
const pricingSec = section(donor, 'pricing');
const grid = pricingSec.match(/<div class="pricing-grid[\s\S]*<\/div><\/div><\/section>$/);
if (!grid) throw new Error('services.html: pricing grid not found');
const cards = grid[0].replace(/<\/div><\/div><\/section>$/, '');
const offers = [...cards.matchAll(/<h3>([^<]+)<\/h3><div class="price"><span class="new-price">\$([\d,]+)<\/span>/g)].map((m) => ({ name: m[1], price: m[2].replace(/,/g, '') }));
if (offers.length !== 6) throw new Error('expected 6 packages, found ' + offers.length);

const INCLUDED = [
  ['A fixed quote in writing', 'Scope, timeline and price are agreed before any work starts. No hourly billing and no hidden fees.'],
  ['You own everything', 'Your code, content, domain and accounts belong to you, not to us.'],
  ['Mobile first, search ready', 'Every plan includes responsive design and the SEO basics, so the site works on a phone and can be found.'],
  ['One accountable team', 'The same team plans, designs, builds and launches your project, so nothing gets lost between freelancers.'],
  ['A post-launch check-in', 'Every project includes a check-in window after launch, and ongoing care plans are there if you want them.'],
  ['A free first call', 'Thirty minutes to understand your goals. You leave with a clear plan, whether or not you hire us.']
];
const FAQ = [
  ['How much does a project cost?', 'It depends on scope: a landing page and a multi-role web application are priced very differently. We give a fixed quote after the discovery call, once we understand exactly what you need.'],
  ['Are there hidden fees or hourly charges?', 'No. Every project gets a fixed quote in writing before any work starts, covering the scope and timeline we agreed.'],
  ['How long does a typical project take?', 'A marketing website usually takes 2–4 weeks. Web applications and e-commerce builds typically run 4–10 weeks depending on scope. You\'ll get a specific timeline in your proposal before any work starts.'],
  ['Do you take equity instead of payment?', 'No. We work on fixed quotes, which keeps the relationship simple and leaves your cap table to you.'],
  ['Do you offer support after launch?', 'Yes. Every project includes a post-launch check-in window, and we offer ongoing maintenance plans for clients who want continuous updates, monitoring, and optimization.']
];
const start = PAGES.filter((p) => (p.kind === 'service' || p.kind === 'translation') && (p.price.from || p.kind === 'translation'))
  .map((p) => `<a href="/${p.slug}" class="sp-row"><span>${esc(p.name)}</span><b>${p.kind === 'translation' ? esc(p.price.label) : 'From ' + money(p.price.from, p.price.currency)}</b></a>`).join('');

const main = '<main id="main">' +
  `<section class="page-hero section-light"><div class="container"><div class="eyebrow">Pricing</div><h1>Fixed prices. Real value. No surprises.</h1>` +
  `<p class="hero-sub">Every project gets a written, fixed quote before work starts. Pick a package below, or tell us your budget and we will plan the best build it can buy.</p>` +
  `<div class="hero-ctas"><a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Get a fixed quote</a> <a href="#budget" class="btn btn-ghost">Plan around my budget</a></div></div></section>` +
  `<section class="section-pad section-dark" id="packages"><div class="container"><div class="section-head reveal"><div class="eyebrow">Packages</div><h2>Six packages, one promise: the price you agree is the price you pay.</h2><p>Every plan includes responsive design, SEO basics, and a satisfaction guarantee.</p></div>${cards}</div></section>` +
  `<section class="section-pad section-light" id="included"><div class="container"><div class="section-head reveal"><div class="eyebrow">In every project</div><h2>What you get, whichever package you choose.</h2></div><div class="grid grid-3">${INCLUDED.map(([h, b]) => `<div class="card reveal" style="padding:28px;"><h3 style="margin-bottom:8px;">${esc(h)}</h3><p style="color:var(--text-muted);">${esc(b)}</p></div>`).join('')}</div></div></section>` +
  `<section class="section-pad section-light" id="starting-prices"><div class="container"><div class="section-head reveal"><div class="eyebrow">Specialist work</div><h2>Starting prices for every service.</h2><p>Apps, automation, marketplaces, hiring a team and translation. Each one ends in a fixed quote after a free call.</p></div><div class="sp-list reveal">${start}</div></div></section>` +
  calcSec + budgetSec +
  `<section class="section-pad section-light" id="faq"><div class="container"><div class="section-head reveal"><div class="eyebrow">Common questions</div><h2>Pricing, answered.</h2></div><div class="reveal" style="max-width:820px;">${FAQ.map(([q, a]) => `<div class="faq-item"><div class="faq-q"><span>${esc(q)}</span><span class="plus">+</span></div><div class="faq-a"><p>${esc(a)}</p></div></div>`).join('')}</div></div></section>` +
  `<section class="section-pad section-light"><div class="container"><div class="final-cta reveal"><div class="eyebrow" style="justify-content:center;">Ready when you are</div><h2>Tell us what you're building. We'll tell you what it costs.</h2><p>Book a free 30-minute call and walk away with a clear plan and a fixed quote, whether or not you hire us.</p><div class="ctas"><a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Book a Free Call <span class="btn-arrow">&#8594;</span></a> <a href="/contact?chat=1" data-chat-open class="btn btn-ghost" style="border-color:rgba(255,255,255,.25); color:#fff;">Chat with us</a></div></div></div></section>` +
  '</main>'; // the budget planner script already comes with the services.html layout (it sits after </main>)

const url = SITE + '/pricing';
const title = 'Pricing: Fixed-Price Websites, Stores & Web Apps | CleverStack';
const desc = 'Fixed-price packages from $499: websites, online stores, custom web apps, SEO and redesigns. Written quote before work starts, no hidden fees, you own the code.';
const ld = [
  { '@context': 'https://schema.org', '@type': 'OfferCatalog', '@id': url + '#packages', name: 'CleverStack fixed-price packages', url,
    itemListElement: offers.map((o) => ({ '@type': 'Offer', name: o.name, price: o.price, priceCurrency: 'USD', url: url + '#packages', seller: { '@id': SITE + '/#organization' } })) },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Pricing', item: url }] },
  { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
].map((j) => '<script type="application/ld+json">' + JSON.stringify(j).replace(/</g, '\\u003c') + '</script>').join('');

let h = donor;
const set = (re, val, what) => { if (!re.test(h)) throw new Error('services.html template: ' + what); h = h.replace(re, () => val); };
set(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`, 'title');
set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`, 'description');
h = h.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '');
set(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}"><link rel="alternate" hreflang="en" href="${url}"><link rel="alternate" hreflang="x-default" href="${url}">`, 'canonical');
set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`, 'og:title');
set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`, 'og:description');
set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`, 'og:url');
h = h.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${SITE}/api/og?title=Pricing&amp;type=website">`);
h = h.replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(title)}">`).replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(desc)}">`);
set(/(?:<script type="application\/ld\+json">[\s\S]*?<\/script>)+/, ld, 'json-ld');
h = h.replace(/<a href="services\.html" class="active" data-i18n="nav\.services">/, '<a href="services.html" data-i18n="nav.services">');
h = h.replace(/<a href="pricing\.html" data-i18n="nav\.pricing">/, '<a href="pricing.html" class="active" data-i18n="nav.pricing">');
set(/<main id="main">[\s\S]*<\/main>/, main, 'main');
h = h.replace(/<body([^>]*)class="([^"]*)"/, (m, a, c) => `<body${a}class="${c.replace(/\bservices-page\b/, 'pricing-page')}"`);
fs.writeFileSync(path.join(ROOT, 'pricing.html'), accountNav('pricing.html', h));
console.log('pricing.html:', offers.length, 'packages,', start.split('class="sp-row"').length - 1, 'starting prices');
