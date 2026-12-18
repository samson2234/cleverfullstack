#!/usr/bin/env node
// scripts/build-business.js: builds /enterprise, /security and /pay (Pay an invoice).
// Layout (head, header, footer, scripts) comes from services.html, like /pricing and /tech-stack. Run before
// apply-redesign.js. Safe to re-run. Keep every claim here true: no certificates we do not hold, response times
// are targets confirmed in each client's support agreement.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://cleverstack.dev';
const BOOK = 'https://calendly.com/henryygeorge25/30min';
const MAIL = 'hello@cleverstack.dev';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icon = (k) => `<span class="mi-ic"><svg aria-hidden="true"><use href="#mi-${k}"/></svg></span>`;
const donor = fs.readFileSync(path.join(ROOT, 'services.html'), 'utf8');

const head = (eyebrow, h, id) => `<div class="section-head reveal"><div class="eyebrow">${esc(eyebrow)}</div><h2${id ? ` id="${id}"` : ''}>${esc(h)}</h2></div>`;
const cards = (items, cls = 'biz-grid') => `<div class="${cls} reveal">` + items.map(([ic, t, p]) => `<div class="card biz-card">${icon(ic)}<b>${esc(t)}</b><p>${esc(p)}</p></div>`).join('') + '</div>';
const faq = (list) => list.map(([q, a]) => `<div class="faq-item"><div class="faq-q"><span>${esc(q)}</span><span class="plus">+</span></div><div class="faq-a"><p>${esc(a)}</p></div></div>`).join('');
const faqSection = (title, list) => `<section class="section-pad section-light" id="faq"><div class="container">${head('Common questions', title)}<div class="reveal" style="max-width:820px;margin:0 auto">${faq(list)}</div></div></section>`;
const cta = (eyebrow, h, p) => `<section class="section-pad section-light"><div class="container"><div class="final-cta reveal"><div class="eyebrow" style="justify-content:center;">${esc(eyebrow)}</div><h2>${esc(h)}</h2><p>${esc(p)}</p><div class="hero-ctas" style="justify-content:center"><a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Book a call</a> <a href="/contact" class="btn btn-ghost">Send a brief</a></div></div></div></section>`;
const hero = (eyebrow, h1, sub, ctas) => `<section class="page-hero section-light"><div class="container"><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(h1)}</h1><p class="hero-sub">${esc(sub)}</p>${ctas ? `<div class="hero-ctas">${ctas}</div>` : ''}</div></section>`;

// ---------------------------------------------------------------- /enterprise
const ENT_FAQ = [
  ['Do you work with large companies?', 'Yes. We build for start-ups, growing businesses and larger organisations. For bigger projects we assign a named lead, agree the scope in a statement of work and follow your procurement and security process.'],
  ['Can you sign our contracts, NDA and data processing agreement?', 'Yes. We can work on your paper or ours: master services agreement, statement of work, NDA and a data processing agreement for UK and EU personal data.'],
  ['How do you invoice?', 'In US dollars, British pounds or euros (and local African currencies), against an agreed milestone schedule. Purchase orders and payment terms are agreed in the contract. Invoices can be paid by card online or by bank transfer.'],
  ['Who owns the code?', 'You do. Code, designs, content, domains and accounts are yours, and we hand over documentation so any team can continue the work.'],
  ['Can you work alongside our in-house team?', 'Yes. We can lead a project end to end, or join your team, work in your repositories and follow your coding standards, reviews and release process.'],
  ['What happens after launch?', 'You choose a support plan with agreed response times, or we hand over fully with documentation. Either way, nothing is left in our personal accounts.']
];
const SUPPORT = [
  ['Essential', 'Monitoring, security updates and backups', ['Response on the next business day', 'Monthly updates and checks', 'Small fixes and content changes']],
  ['Business', 'For revenue-critical websites and apps', ['Response within 8 business hours', 'Priority fixes and improvements', 'Monthly report and review call']],
  ['Critical', 'For platforms that must not go down', ['Response within 4 hours, 7 days a week, for outages', 'Named engineer who knows your system', 'Incident reports after every outage']]
];
const entMain = '<main id="main">' +
  hero('Enterprise', 'Enterprise software, built by one accountable team.',
    'Websites, platforms, apps and integrations for organisations that need more than a freelancer: a named lead, written scope, security by default, support with response times, and everything handed over in your name.',
    `<a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Talk to us about a project</a> <a href="/security" class="btn btn-ghost">Security &amp; compliance</a>`) +
  `<section class="section-pad section-dark"><div class="container">${head('What you get', 'Built for how larger organisations buy.')}` +
  cards([
    ['compass', 'A named lead', 'One senior person owns your project from the first call to launch and stays your point of contact.'],
    ['scale', 'Contracts that fit your process', 'Master services agreement, statement of work, NDA and data processing agreement, on your paper or ours.'],
    ['lock', 'Security by default', 'Client-owned accounts, least-privilege access, secrets kept out of code and automated checks before every release.'],
    ['gauge', 'Support with response times', 'Support plans with response-time targets agreed in writing, plus monitoring, backups and updates.'],
    ['layers', 'Documentation and handover', 'Architecture notes, setup guides and admin training, so your team or any other can take over.'],
    ['globe', 'Global invoicing', 'Invoices in USD, GBP, EUR or local African currencies, paid by card online or by bank transfer.']
  ]) + '</div></section>' +
  `<section class="section-pad section-light"><div class="container">${head('How we deliver', 'A process you can plan around.')}<div class="biz-steps reveal">` +
  [['Discovery', 'Workshops with your stakeholders to agree goals, users, systems and risks.'],
    ['Proposal and statement of work', 'Fixed scope, milestones, price and the recommended stack, in writing.'],
    ['Build in short cycles', 'Weekly progress, a private staging link for every change, and demos you can share internally.'],
    ['Quality and security checks', 'Testing on real devices, accessibility checks to WCAG 2.2 AA, performance and security review.'],
    ['Launch and handover', 'Planned release, monitoring from day one, documentation and training.'],
    ['Support', 'A support plan with agreed response times, or a full handover to your team.']]
    .map(([t, p], i) => `<div class="card biz-step"><span class="ts-num">0${i + 1}</span><b>${esc(t)}</b><p>${esc(p)}</p></div>`).join('') + '</div></div></section>' +
  `<section class="section-pad section-dark" id="support"><div class="container">${head('Support plans', 'Help when it matters, with response times in writing.')}<div class="biz-plans reveal">` +
  SUPPORT.map(([n, s, l]) => `<div class="card biz-plan"><span class="layer-tag">${esc(n)}</span><b>${esc(s)}</b><ul>${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('') +
  '</div><p class="biz-note reveal">Response times are targets confirmed in your support agreement. Plans are priced per project.</p></div></section>' +
  `<section class="section-pad section-light" id="procurement"><div class="container">${head('Procurement pack', 'Everything your vendor onboarding asks for.')}` +
  cards([
    ['bag', 'Company and tax details', 'Registered company details, bank details for transfers and tax forms such as W-8BEN-E for US clients.'],
    ['scale', 'Contract templates', 'Master services agreement, statement of work and NDA, or we review and sign yours.'],
    ['lock', 'Security questionnaire', 'We complete security and vendor questionnaires and explain how your data is handled.'],
    ['heart', 'Data processing agreement', 'For UK and EU personal data under GDPR, and Nigeria\'s Data Protection Act where it applies.']
  ]) + '<p class="biz-more reveal"><a href="/contact" class="btn btn-ghost">Request the procurement pack &#8594;</a></p></div></section>' +
  `<section class="section-pad section-dark"><div class="container">${head('Proof and range', 'See the work and the tools behind it.')}<div class="biz-links reveal">` +
  [['/portfolio', 'Portfolio', 'Websites, platforms and apps we have built.'], ['/case-studies', 'Case studies', 'The problem, what we built and the result.'],
    ['/tech-stack', 'Tech stack', '260+ technologies across web, mobile, desktop, AI, games and cloud.'], ['/reviews', 'Client reviews', 'What clients say, in their own words.']]
    .map(([h, t, p]) => `<a class="card biz-link" href="${h}"><b>${esc(t)}</b><p>${esc(p)}</p><span class="card-link">Open &#8594;</span></a>`).join('') + '</div></div></section>' +
  faqSection('Enterprise, answered.', ENT_FAQ) +
  cta('Planning a larger project?', 'Tell us what you need. We will reply with a plan.', 'A free 30-minute call with the person who would lead your project, then a written proposal and statement of work.') + '</main>';

// ---------------------------------------------------------------- /security
const SEC_FAQ = [
  ['Will you sign an NDA before we share details?', 'Yes, before any confidential information is shared.'],
  ['Do you store our customers\' card details?', 'No. Payments on the websites and apps we build, and on our own invoices, are taken on PCI DSS certified payment providers such as Paystack, Flutterwave and Stripe. Card numbers never reach our servers or yours.'],
  ['Where is our data hosted?', 'In the hosting and cloud accounts you own, in the region you choose (for example the EU, UK or US) where the provider offers it.'],
  ['What happens to our data when the project ends?', 'We remove our access to your accounts and delete project data we hold, unless you ask us to keep it or the law requires us to.'],
  ['Do you hold ISO 27001 or SOC 2?', 'Not at this time. We follow the practices on this page and answer your security questionnaire in detail, so you can judge for yourself.'],
  ['How do I report a security issue?', 'Email ' + MAIL + ' with "Security" in the subject. We acknowledge reports quickly and fix confirmed issues as a priority.']
];
const secMain = '<main id="main">' +
  hero('Security & compliance', 'Your data, your accounts, protected by default.',
    'How we protect the websites, apps and data we work on: who can access what, where data lives, how code is checked before release, how payments are handled and what happens if something goes wrong.',
    `<a href="/contact" class="btn btn-primary">Ask a security question</a> <a href="/enterprise" class="btn btn-ghost">Working with enterprises</a>`) +
  `<section class="section-pad section-dark"><div class="container">${head('How we protect your project', 'Security practices on every build.')}` +
  cards([
    ['lock', 'You own every account', 'Hosting, domains, code repositories and third-party services are set up in your name. We work through access you grant and can remove at any time.'],
    ['scale', 'Least-privilege access', 'Each person gets only the access their work needs, protected with two-factor authentication where the service supports it.'],
    ['code', 'Secrets stay out of code', 'Passwords and API keys live in the hosting provider\'s encrypted environment settings, never in the code or in chat.'],
    ['gauge', 'Checked before every release', 'Automated tests and checks run on every change before anything reaches the live site.'],
    ['server', 'Encrypted and backed up', 'HTTPS everywhere, encryption at rest on the hosting and database providers we use, and regular backups.'],
    ['spark', 'Common attacks covered', 'We build against the OWASP Top 10: input validation, safe database queries, security headers, rate limiting and spam protection.']
  ]) + '</div></section>' +
  `<section class="section-pad section-light" id="payments"><div class="container">${head('Payments', 'Card details never touch your servers.')}` +
  '<div class="biz-split reveal"><p>Payments, on the sites we build and on our own invoices, are taken on the payment provider\'s own secure checkout: <b>Paystack</b>, <b>Flutterwave</b> or <b>Stripe</b>, all PCI DSS certified. A payment only counts as paid after our server checks it directly with the provider and the amount matches, so a forged confirmation cannot mark an order as paid.</p></div></div></section>' +
  `<section class="section-pad section-dark" id="privacy"><div class="container">${head('Data protection', 'Built to meet the privacy laws your customers live under.')}` +
  cards([
    ['globe', 'GDPR and UK GDPR', 'Data processing agreements for UK and EU personal data, privacy by design, and data kept to what the project needs.'],
    ['heart', 'Nigeria Data Protection Act', 'For projects that handle personal data of people in Nigeria, we follow the NDPA alongside GDPR.'],
    ['compass', 'Cookie consent', 'Consent banners that block non-essential tracking until people agree, as on this website.'],
    ['layers', 'Data you can find and delete', 'We design systems so personal data can be exported or deleted on request.']
  ]) + '</div></section>' +
  `<section class="section-pad section-light" id="incidents"><div class="container">${head('If something goes wrong', 'Clear steps, told to you straight away.')}<div class="biz-steps reveal">` +
  [['Contain', 'Stop the problem spreading: revoke keys, block access, take affected parts offline if needed.'],
    ['Tell you', 'We inform you without undue delay, so you can meet your own duties, such as GDPR\'s 72-hour deadline for notifying regulators.'],
    ['Fix and recover', 'Remove the cause, restore from backups and confirm everything is working.'],
    ['Learn', 'A written report of what happened, why, and what we changed so it does not happen again.']]
    .map(([t, p], i) => `<div class="card biz-step"><span class="ts-num">0${i + 1}</span><b>${esc(t)}</b><p>${esc(p)}</p></div>`).join('') +
  `</div><p class="biz-note reveal">Found a security issue on this website or a site we built? Email <a href="mailto:${MAIL}?subject=Security">${MAIL}</a> with "Security" in the subject.</p></div></section>` +
  faqSection('Security, answered.', SEC_FAQ) +
  cta('Security review', 'Have a security questionnaire for us?', 'Send it over. We answer every question in writing, and can sign your NDA and data processing agreement first.') + '</main>';

// ---------------------------------------------------------------- /pay
const payMain = '<main id="main">' +
  hero('Pay an invoice', 'Pay your CleverStack invoice securely.',
    'Pay by card from anywhere in the world. You will be taken to our payment provider\'s secure checkout: we never see or store your card details.', '') +
  `<section class="section-pad section-dark" id="pay"><div class="container"><div class="pay-wrap"><div class="pay-main">` +
  `<div class="card pay-card" id="payResult" hidden aria-live="polite"></div>` +
  `<form class="card pay-card" id="payForm" novalidate>` +
  `<div class="pay-row"><label>Invoice number <span class="opt">optional</span><input name="invoice" maxlength="60" autocomplete="off" placeholder="e.g. INV-1042"></label></div>` +
  `<div class="pay-row two"><label>Amount<input name="amount" inputmode="decimal" required placeholder="1500.00"></label><label>Currency<select name="currency" required><option value="">Loading…</option></select></label></div>` +
  `<div class="pay-row two"><label>Full name<input name="name" maxlength="120" autocomplete="name" required></label><label>Email for your receipt<input name="email" type="email" maxlength="200" autocomplete="email" required></label></div>` +
  `<div class="pay-row"><label>Company <span class="opt">optional</span><input name="company" maxlength="160" autocomplete="organization"></label></div>` +
  `<input type="text" name="company_website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">` +
  `<p class="pay-err" id="payErr" role="alert" hidden></p>` +
  `<button class="btn btn-primary pay-btn" type="submit">Continue to secure payment &#8594;</button>` +
  `<p class="pay-fine">Visa, Mastercard and other major cards accepted. You will review the amount again on the secure checkout page before paying.</p>` +
  `<noscript><p class="pay-err">Online payment needs JavaScript. Please <a href="/contact">contact us</a> for bank transfer details.</p></noscript></form></div>` +
  `<aside class="pay-side">` +
  `<div class="card pay-info">${icon('lock')}<b>Secure by design</b><p>Payments are processed by PCI DSS certified providers (Paystack, Flutterwave or Stripe). Your card details go straight to them, never to us.</p></div>` +
  `<div class="card pay-info">${icon('globe')}<b>Paying from anywhere</b><p>Cards issued in any country are accepted. We pick the provider that suits your currency, so local cards and international cards both work.</p></div>` +
  `<div class="card pay-info">${icon('bag')}<b>Prefer bank transfer?</b><p>For larger invoices, or if your company pays by transfer, <a href="/contact">contact us</a> for bank details in USD, GBP or EUR.</p></div>` +
  `</aside></div></div></section></main>`;

const payJs = '<script>(function(){var f=document.getElementById("payForm"),out=document.getElementById("payResult"),err=document.getElementById("payErr");if(!f)return;' +
  'var q=new URLSearchParams(location.search),sel=f.currency,btn=f.querySelector("button");' +
  'function showErr(t){err.textContent=t;err.hidden=!t}' +
  'function money(a,c){return c+" "+Number(a).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}' +
  'function result(h){out.innerHTML=h;out.hidden=false}' +
  // ---- returned from a checkout: show the confirmed status (asks the gateway via our server, a few times while pending)
  'var ref=q.get("ref");if(ref){f.hidden=true;var tries=0;result("<b>Checking your payment…</b><p>This usually takes a few seconds.</p>");' +
  '(function check(){fetch("/api/portal?pay=status&ref="+encodeURIComponent(ref)).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){var j=x.j;' +
  'if(!x.ok){result("<b>We could not find that payment</b><p>"+(j.error||"")+"</p><p><a href=\\"/contact\\">Contact us</a></p>");return}' +
  'var e=function(s){return String(s||"").replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]})};' +
  'var line="<p class=\\"pay-sum\\">"+e(money(j.amount,j.currency))+(j.invoice?" for invoice "+e(j.invoice):"")+"<br><small>Reference "+e(j.reference)+" · "+e(j.gateway)+"</small></p>";' +
  'if(j.status==="paid")result("<span class=\\"pay-ok\\">&#10003;</span><b>Payment received. Thank you!</b>"+line+"<p>A receipt is on its way to your email.</p>");' +
  'else if(j.status==="failed")result("<b>The payment did not go through</b>"+line+"<p>No money was taken. <a href=\\"/pay\\">Try again</a> or <a href=\\"/contact\\">contact us</a>.</p>");' +
  'else if(j.status==="review")result("<b>We are checking this payment</b>"+line+"<p>Something did not match, so we will confirm it by email shortly.</p>");' +
  'else if(q.get("cancelled")&&tries===0)result("<b>Payment cancelled</b><p>No money was taken. <a href=\\"/pay\\">Start again</a> when you are ready.</p>");' +
  'else if(++tries<10){result("<b>Waiting for confirmation…</b>"+line+"<p>Please keep this page open.</p>");setTimeout(check,3000)}' +
  'else result("<b>Still waiting for the payment provider</b>"+line+"<p>If you completed payment, you will get a receipt by email shortly.</p>")})' +
  '.catch(function(){result("<b>We could not check your payment right now</b><p>Please refresh in a minute.</p>")})})();return}' +
  // ---- the form: currencies from the server; fields can be prefilled from an invoice link (/pay?invoice=&amount=&currency=&email=)
  '["invoice","amount","name","email","company"].forEach(function(k){if(q.get(k))f[k].value=q.get(k)});' +
  'fetch("/api/portal?pay=options").then(function(r){return r.json()}).then(function(o){if(!o.ready){f.hidden=true;result("<b>Online card payment is being set up</b><p>Please <a href=\\"/contact\\">contact us</a> for bank transfer details, or check back soon.</p>");return}' +
  'sel.innerHTML="<option value=\\"\\">Choose…</option>"+o.currencies.map(function(c){return"<option value=\\""+c.code+"\\">"+c.code+" · "+c.name+"</option>"}).join("");var want=(q.get("currency")||"").toUpperCase();if(want)sel.value=want})' +
  '.catch(function(){showErr("Payments are temporarily unavailable. Please try again shortly.")});' +
  'f.addEventListener("submit",function(ev){ev.preventDefault();showErr("");var d={};new FormData(f).forEach(function(v,k){d[k]=v});' +
  'if(!d.amount||!d.currency||!d.email||!d.name){showErr("Please fill in the amount, currency, your name and email.");return}' +
  'btn.disabled=true;btn.textContent="Opening secure checkout…";' +
  'fetch("/api/portal?pay=create",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})' +
  '.then(function(x){if(x.ok&&x.j.url&&/^https:\\/\\//.test(x.j.url)){location.href=x.j.url;return}showErr(x.j.error||"Something went wrong. Please try again.");btn.disabled=false;btn.textContent="Continue to secure payment →"})' +
  '.catch(function(){showErr("Could not reach the payment service. Check your connection and try again.");btn.disabled=false;btn.textContent="Continue to secure payment →"})})})();</script>';

function build(file, { title, desc, crumb, main, ld = [], js = '', noindex = false }) {
  const url = SITE + '/' + file.replace(/\.html$/, '');
  const LD = [{ '@context': 'https://schema.org', '@type': 'WebPage', '@id': url, url, name: title, description: desc, about: { '@id': SITE + '/#organization' } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: crumb, item: url }] }, ...ld]
    .map((j) => '<script type="application/ld+json">' + JSON.stringify(j).replace(/</g, '\\u003c') + '</script>').join('');
  let h = donor;
  const set = (re, val, what) => { if (!re.test(h)) throw new Error('services.html template: ' + what); h = h.replace(re, () => val); };
  set(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`, 'title');
  set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`, 'description');
  h = h.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '');
  set(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}"><link rel="alternate" hreflang="en" href="${url}"><link rel="alternate" hreflang="x-default" href="${url}">`, 'canonical');
  set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`, 'og:title');
  set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`, 'og:description');
  set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`, 'og:url');
  h = h.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${SITE}/api/og?title=${encodeURIComponent(crumb)}&amp;type=website">`);
  h = h.replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(title)}">`).replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(desc)}">`);
  if (noindex) h = h.replace(/<meta name="robots" content="[^"]*">/, '').replace('<meta charset="UTF-8">', '<meta charset="UTF-8"><meta name="robots" content="noindex, follow">');
  set(/(?:<script type="application\/ld\+json">[\s\S]*?<\/script>)+/, LD, 'json-ld');
  h = h.replace(/<a href="services\.html" class="active" data-i18n="nav\.services">/, '<a href="services.html" data-i18n="nav.services">');
  set(/<main id="main">[\s\S]*<\/main>/, main + js, 'main');
  h = h.replace(/<script>\(function\(\)\{var f=document\.getElementById\('budgetForm'\)[\s\S]*?<\/script>/, '');
  h = h.replace(/<body([^>]*)class="([^"]*)"/, (m, a, c) => `<body${a}class="${c.replace(/\bservices-page\b/, 'biz-page')}"`);
  fs.writeFileSync(path.join(ROOT, file), h);
}
const faqLd = (list) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: list.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

build('enterprise.html', { title: 'Enterprise Web & App Development: Contracts, Security, SLAs | CleverStack', crumb: 'Enterprise', main: entMain, ld: [faqLd(ENT_FAQ)],
  desc: 'Enterprise websites, platforms and apps with a named lead, written scope, security by default, support plans with response times and global invoicing.' });
build('security.html', { title: 'Security & Compliance: How We Protect Your Data | CleverStack', crumb: 'Security', main: secMain, ld: [faqLd(SEC_FAQ)],
  desc: 'How CleverStack protects your project: client-owned accounts, least-privilege access, secure payments, GDPR and NDPA data protection and incident response.' });
build('pay.html', { title: 'Pay an Invoice | CleverStack', crumb: 'Pay an invoice', main: payMain, js: payJs, noindex: true,
  desc: 'Pay your CleverStack invoice securely by card from anywhere in the world, on a PCI DSS certified payment provider.' });
console.log('built enterprise.html, security.html, pay.html');
