#!/usr/bin/env node
// scripts/build-why.js: builds /why-cleverstack, the page that answers "why buy here and not on Fiverr or Upwork?".
// It is in the header (after Pricing), the footer and the homepage, and it is the base for social posts and ads.
// Every claim matches what the site already promises (terms, buyer protection, packages). It names no fee
// percentages for other platforms, because those change; it says what is true today: marketplaces add a buyer
// service fee at checkout. Layout comes from services.html. Run before apply-redesign.js.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://cleverstack.dev';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const donor = fs.readFileSync(path.join(ROOT, 'services.html'), 'utf8');

const TITLE = 'Why CleverStack: One Expert Team, Fixed Prices, No Checkout Fees | CleverStack';
const DESC = 'Why clients choose CleverStack instead of hiring on a freelance marketplace: one accountable team, fixed packages, no service fee at checkout and code you own.';
const CHECK = '<span class="why-ic" aria-hidden="true">&#10003;</span>';

const KEEP = [
  ['Clear packages and prices', 'Every service has Basic, Standard and Premium packages with the price, the delivery time and what is included. No bidding, no proposals to compare.'],
  ['Your order, tracked', 'Your account shows each order step by step: payment, requirements, work, delivery and revisions, with messages and files in one place.'],
  ['Buyer protection', 'You pay into your order. Cancel before work starts and you get a full refund, and if something goes wrong our Resolution Centre helps you fix it.']
];
const MORE = [
  ['A free 30-minute consultation first', 'Every package starts with a free call. Tell us about your project, ask anything, and only order when you are sure it is right for you.'],
  ['More in every package', 'Free fixes after delivery (7, 14 or 30 days depending on the package), priority replies, a handover call and full ownership of the files, on top of what the package lists.'],
  ['One accountable team, not one freelancer', 'Design, frontend, backend and SEO under one roof. If one person is away, your project keeps moving, and you never have to hire and manage four different people.'],
  ['No service fee at checkout', 'The package price is the price you pay. Freelance marketplaces add a buyer service fee on top of the price when you check out.'],
  ['Talk to the people building it', 'Chat in your account, by email or on a video call. Share links, files and your own tools freely, with no platform rules about what you may send.'],
  ['You own everything', 'Once your project is paid in full, the code, designs and assets we made for you are yours. Domains, hosting and accounts stay in your name.'],
  ['Built properly from day one', 'Speed, mobile layouts, SEO foundations and analytics are part of the packages, not extras you discover later.'],
  ['We stay after launch', 'Every project includes a post-launch check-in, and maintenance plans are there if you want them. Next time, the same team already knows your code.']
];
const ROWS = [
  ['Who does the work', 'One team: design, frontend, backend and SEO', 'Usually one freelancer, picked from many profiles'],
  ['What you pay at checkout', 'The package price', 'The price plus a buyer service fee'],
  ['Getting started', 'Pick a package, or ask for a custom offer', 'Post a job or browse, then compare proposals'],
  ['How you talk', 'Account chat, email and video calls', 'The platform\'s messages, under its rules'],
  ['Who owns the result', 'You, once it is paid in full', 'Depends on the seller and the terms you agree'],
  ['After launch', 'A post-launch check-in and the same team next time', 'A new order, often with someone new'],
  ['Buyer protection', 'Yes', 'Yes']
];
const STEPS = [
  ['Talk to us, then pick a package', 'Book your free 30-minute consultation, then choose Basic, Standard or Premium, or ask us for a custom offer.'],
  ['Pay into your order', 'Your money is protected. Cancel before work starts and you get it all back.'],
  ['Answer 3 quick questions', 'Your goal, the details of the job and your files. Then the work starts.'],
  ['Track it to the finish', 'See progress, get your delivery, ask for revisions, then approve.']
];
const FAQ = [
  ['Is CleverStack cheaper than Fiverr or Upwork?', 'Not always: some freelancers on marketplaces charge less. Our packages are fixed and fair, with no service fee added at checkout, and you get a whole team that designs, builds, tests and supports your project, not one person doing everything.'],
  ['Is my money safe?', 'Yes. You pay into your order, and you can cancel for a full refund before work starts. If something goes wrong after that, our Resolution Centre and buyer protection cover you. The full rules are on our Buyer Protection page.'],
  ['Who will work on my project?', 'Our team of full-stack developers and software engineers. You talk to the people doing the work, in your account, by email or on a call.'],
  ['What if my project is not in a package?', 'Ask for a custom offer. Tell us what you need in a message and we send a fixed price, the delivery time and what is included. You accept it from your account.'],
  ['How fast do you reply?', 'Our team works in UTC+1, so we overlap with the UK and Europe during the working day and with US mornings. Messages in your account reach the team straight away.'],
  ['Do I need an account?', 'Yes, it is free. It is where you order, pay, send requirements, chat with the team and download your files, and it keeps everything in one place.']
];

const card = ([h, b]) => `<div class="card why-card reveal">${CHECK}<h3>${esc(h)}</h3><p>${esc(b)}</p></div>`;
const head2 = (eyebrow, h2, sub) => `<div class="section-head reveal"><div class="eyebrow">${esc(eyebrow)}</div><h2>${esc(h2)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;

const MAIN = '<main id="main" data-why="1">' +
  '<section class="hero"><div class="mesh-bg"><div class="orb"></div><div class="orb"></div><div class="orb"></div></div><div class="container" style="position:relative; z-index:1; max-width:900px;">' +
  '<nav aria-label="Breadcrumb" style="font-size:0.85rem; color:var(--text-muted); margin-bottom:14px;"><a href="/" style="color:inherit;">Home</a> / <span aria-current="page">Why CleverStack</span></nav>' +
  '<div class="eyebrow">Why CleverStack</div><h1>The ease of a marketplace. The care of a real team.</h1>' +
  '<p class="hero-sub">Fiverr and Upwork made it easy to buy work online. We kept what clients like about them: clear packages, order tracking and buyer protection. Then we added what a marketplace cannot give you: one accountable team that knows your project from the first message to long after launch.</p>' +
  '<div class="hero-ctas"><a href="/services" class="btn btn-primary btn-glow">See services and packages <span class="btn-arrow">&#8594;</span></a> <a href="/signup" class="btn btn-ghost" data-i18n="hero.cta_join">Join CleverStack</a></div></div></section>' +
  `<section class="section-pad section-light"><div class="container">${head2('What you keep', 'Everything you like about buying on a marketplace', 'The same easy way to buy, with your money protected.')}<div class="grid why-3">${KEEP.map(card).join('')}</div></div></section>` +
  `<section class="section-pad section-light" style="background:var(--paper-3)"><div class="container">${head2('What you get here', 'What a marketplace cannot give you', 'When your website or app is part of how you make money, it pays to have one team that owns the result.')}<div class="grid why-3">${MORE.map(card).join('')}</div></div></section>` +
  `<section class="section-pad section-light"><div class="container">${head2('Side by side', 'CleverStack and a freelance marketplace', 'Marketplaces are a good place for many small tasks. Here is how buying from us is different.')}` +
  '<div class="why-table reveal" role="region" aria-label="Comparison" tabindex="0"><table><thead><tr><th scope="col"><span class="sr-only">Question</span></th><th scope="col">CleverStack</th><th scope="col">A freelance marketplace</th></tr></thead><tbody>' +
  ROWS.map(([q, a, b]) => `<tr><th scope="row">${esc(q)}</th><td class="us">${esc(a)}</td><td>${esc(b)}</td></tr>`).join('') + '</tbody></table></div></div></section>' +
  `<section class="section-pad section-dark"><div class="container">${head2('How it works', 'From package to delivery in four steps')}<div class="grid grid-2" style="gap:24px;">${STEPS.map(([h, b], i) => `<div class="card reveal" style="padding:28px;"><h3 style="margin-bottom:8px;">${i + 1}. ${esc(h)}</h3><p style="color:var(--text-muted);">${esc(b)}</p></div>`).join('')}</div></div></section>` +
  `<section class="section-pad section-light"><div class="container">${head2('Proof', 'Work and reviews you can check')}<div class="grid why-3">` +
  '<a href="/portfolio" class="card why-card reveal" style="color:inherit;text-decoration:none;"><h3>Our portfolio</h3><p>Live websites, stores and apps we built, with what we did on each one.</p><span class="card-link">See the work &#8594;</span></a>' +
  '<a href="/reviews" class="card why-card reveal" style="color:inherit;text-decoration:none;"><h3>Client reviews</h3><p>What clients say after working with our team.</p><span class="card-link">Read reviews &#8594;</span></a>' +
  '<a href="/buyer-protection" class="card why-card reveal" style="color:inherit;text-decoration:none;"><h3>Buyer protection</h3><p>The rules for payments, cancellations, refunds and revisions, in plain words.</p><span class="card-link">How it works &#8594;</span></a></div></div></section>' +
  `<section class="section-pad section-light" style="background:var(--paper-3)"><div class="container">${head2('Questions', 'Why CleverStack: answered')}<div class="reveal" style="max-width:760px;">` +
  FAQ.map(([q, a]) => `<div class="faq-item"><div class="faq-q"><span>${esc(q)}</span><span class="plus">+</span></div><div class="faq-a"><p>${esc(a)}</p></div></div>`).join('') + '</div></div></section>' +
  '<section class="section-pad section-light"><div class="container"><div class="final-cta reveal"><div class="eyebrow" style="color:var(--teal); justify-content:center;">Ready when you are</div><h2>Pick a package, or tell us what you need.</h2><p>Join free, order in minutes, and talk to the team doing the work.</p>' +
  '<div class="ctas"><a href="/services" class="btn btn-primary">See services <span class="btn-arrow">&#8594;</span></a> <a href="/contact?chat=1" class="btn btn-ghost" data-chat-open data-chat-msg="Hi, I have a question before I order. " style="border-color:rgba(255,255,255,.25); color:#fff;">Ask us anything</a></div></div></div></section></main>';

const url = SITE + '/why-cleverstack';
const LD = [
  { '@context': 'https://schema.org', '@type': 'WebPage', '@id': url, url, name: TITLE, description: DESC, about: { '@id': SITE + '/#organization' } },
  { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Why CleverStack', item: url }] }
].map((j) => '<script type="application/ld+json">' + JSON.stringify(j).replace(/</g, '\\u003c') + '</script>').join('');

let h = donor;
const set = (re, val, what) => { if (!re.test(h)) throw new Error('services.html template: ' + what); h = h.replace(re, () => val); };
set(/<title>[\s\S]*?<\/title>/, `<title>${esc(TITLE)}</title>`, 'title');
set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(DESC)}">`, 'description');
h = h.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '');
set(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`, 'canonical');
set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(TITLE)}">`, 'og:title');
set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(DESC)}">`, 'og:description');
set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`, 'og:url');
h = h.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${SITE}/api/og?title=${encodeURIComponent('Why CleverStack')}&amp;type=website">`);
h = h.replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(TITLE)}">`).replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(DESC)}">`);
set(/(?:<script type="application\/ld\+json">[\s\S]*?<\/script>)+/, LD, 'json-ld');
h = h.replace(/(<a href="services\.html") class="active"( data-i18n="nav\.services">)/, '$1$2');
set(/<main id="main">[\s\S]*<\/main>/, MAIN, 'main');
h = h.replace(/<script>\(function\(\)\{var f=document\.getElementById\('budgetForm'\)[\s\S]*?<\/script>/, '');
fs.writeFileSync(path.join(ROOT, 'why-cleverstack.html'), h);
console.log('built why-cleverstack.html');
