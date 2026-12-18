#!/usr/bin/env node
// scripts/build-stack.js: builds /tech-stack from stack-src/stack.js and refreshes the "Skills & Tools" summary on /about.
// Layout (head, header, footer, scripts) comes from services.html, like /pricing. Run before apply-redesign.js. Safe to re-run.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://cleverstack.dev';
const BOOK = 'https://calendly.com/henryygeorge25/30min';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STACK = require('../stack-src/stack.js');
const icon = (k) => `<span class="mi-ic"><svg aria-hidden="true"><use href="#mi-${k}"/></svg></span>`;
const count = (t) => new Set(t.groups.flatMap((g) => g[1])).size;
const unique = new Set(STACK.flatMap((t) => t.groups.flatMap((g) => g[1]))).size;
const total = Math.floor(unique / 10) * 10; // shown as 260+, never more than the real count

function section(html, id) {
  const m = new RegExp('<section[^>]*\\sid="' + id + '"[^>]*>').exec(html);
  if (!m) return null;
  const a = m.index, re = /<(\/)?section\b/g; re.lastIndex = a; let d = 0, x;
  while ((x = re.exec(html))) { d += x[1] ? -1 : 1; if (!d) return [a, html.indexOf('>', re.lastIndex) + 1]; }
  throw new Error('unclosed section #' + id);
}

const HOW = [
  ['Start from your goal', 'What the software must do, for whom, and how fast it must grow decides the stack. Not what is fashionable.'],
  ['Prefer proven tools', 'We choose mature technology with a large community, so it is secure, well documented and easy to hire for later.'],
  ['Count the running costs', 'Hosting, licences and maintenance matter as much as the build. We pick tools that keep your monthly bill sensible.'],
  ['No lock-in', 'You own the code and the accounts. We avoid choices that tie you to us or to a single vendor without a good reason.'],
  ['Explained in writing', 'Your fixed quote names the stack we recommend and why, so you can check it with anyone you trust.']
];
const FAQ = [
  ['Why do you work with so many technologies?', 'Because different software has different needs. A marketing site, an iPhone app, a Windows tool and an AI assistant are each built best with different tools. Knowing many means we recommend what suits your project, not the one tool we happen to know.'],
  ['Which tech stack is best for my project?', 'It depends on what you are building, who will use it, your budget and how it needs to grow. We recommend a stack on the free discovery call and explain the reasons in your fixed quote.'],
  ['Can you take over an app another developer built?', 'Yes. We regularly take over existing websites and apps, including older ones built with AngularJS, Xamarin, PhoneGap or similar, then fix, maintain or move them to a modern stack.'],
  ['Will I be locked into a technology or into CleverStack?', 'No. You own your code and accounts, we use widely known tools, and we document the setup so another team could continue the work if you ever wanted.'],
  ['Do you build games?', 'Yes, game development is a newer service for us. We build browser, mobile and big-screen games with Unity, Godot, Unreal Engine, Phaser and Three.js, and our Killer Pool UK platform already runs a live pub game on venue TVs.'],
  ['Can you add AI to my existing software?', 'Yes. We connect models such as GPT, Claude, Gemini or open models like Llama to your existing website, app or internal tools, and can keep sensitive data on your own servers.']
];

const tabs = '<div class="ts-tabs" role="tablist" aria-label="Choose what you want to build">' + STACK.map((t, i) =>
  `<a href="#${t.id}" class="ts-tab${i ? '' : ' on'}" role="tab" aria-selected="${i ? 'false' : 'true'}" data-ts="${t.id}">${icon(t.icon)}<span>${esc(t.short)}</span>${t.isNew ? '<em>New</em>' : ''}</a>`).join('') + '</div>';
const panels = STACK.map((t, i) => `<div class="ts-panel${i ? '' : ' on'}" id="${t.id}" role="tabpanel" data-ts-panel="${t.id}">` +
  `<div class="ts-head"><h2>${esc(t.label)}${t.isNew ? ' <em class="ts-new">New</em>' : ''}</h2><p>${esc(t.intro)}</p><span class="ts-count">${count(t)} technologies and skills</span></div>` +
  '<div class="ts-groups">' + t.groups.map(([g, items]) => `<div class="card skill-card ts-group${/^Older/.test(g) ? ' ts-legacy' : ''}"><span class="layer-tag">${esc(g)}</span><div class="skill-pill-group">${items.map((x) => `<span class="skill-pill">${esc(x)}</span>`).join(' ')}</div></div>`).join('') + '</div>' +
  `<h3 class="ts-why-h">Why we use them</h3><div class="ts-why">` + t.why.map(([tool, best, why]) => `<div class="card ts-reason"><b>${esc(tool)}</b><span class="ts-best">Best for: ${esc(best)}</span><p>${esc(why)}</p></div>`).join('') + '</div></div>').join('');

// tabs work as links without JavaScript (every panel shows); with it, one panel at a time and the hash opens a tab
const js = '<script>(function(){var tabs=document.querySelectorAll("[data-ts]"),panels=document.querySelectorAll("[data-ts-panel]");if(!tabs.length)return;document.documentElement.classList.add("ts-js");' +
  'function show(id,scroll){var ok=false;panels.forEach(function(p){var on=p.getAttribute("data-ts-panel")===id;p.classList.toggle("on",on);if(on)ok=true});if(!ok)return;tabs.forEach(function(t){var on=t.getAttribute("data-ts")===id;t.classList.toggle("on",on);t.setAttribute("aria-selected",on?"true":"false")});if(scroll){var b=document.getElementById("stack");if(b)b.scrollIntoView({block:"start"})}}' +
  'tabs.forEach(function(t){t.addEventListener("click",function(e){e.preventDefault();var id=t.getAttribute("data-ts");show(id);history.replaceState(null,"","#"+id)})});' +
  'var h=location.hash.slice(1);if(h)show(h,true);window.addEventListener("hashchange",function(){show(location.hash.slice(1),true)})})();</script>';

const main = '<main id="main">' +
  `<section class="page-hero section-light"><div class="container"><div class="eyebrow">Tech stack</div><h1>The right technology for every kind of software.</h1>` +
  `<p class="hero-sub">${total}+ languages, frameworks and tools across websites, mobile apps, desktop software, AI, games and the cloud. We do not force one stack on every project: we choose what your software needs, and tell you why.</p>` +
  `<div class="hero-ctas"><a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Ask which stack fits my project</a> <a href="#stack" class="btn btn-ghost">Explore the stack</a></div></div></section>` +
  `<section class="section-pad section-dark" id="stack"><div class="container">${tabs}${panels}</div></section>` +
  `<section class="section-pad section-light" id="how-we-choose"><div class="container"><div class="section-head reveal"><div class="eyebrow">How we choose</div><h2>Not fashion. Fit.</h2><p>Every recommendation follows the same five rules.</p></div><div class="ts-how reveal">` +
  HOW.map(([h, p], i) => `<div class="card ts-step"><span class="ts-num">0${i + 1}</span><b>${esc(h)}</b><p>${esc(p)}</p></div>`).join('') + '</div></div></section>' +
  `<section class="section-pad section-light" id="faq"><div class="container"><div class="section-head reveal"><div class="eyebrow">Common questions</div><h2>Tech stack, answered.</h2></div><div class="reveal" style="max-width:820px;margin:0 auto">` +
  FAQ.map(([q, a]) => `<div class="faq-item"><div class="faq-q"><span>${esc(q)}</span><span class="plus">+</span></div><div class="faq-a"><p>${esc(a)}</p></div></div>`).join('') + '</div></div></section>' +
  `<section class="section-pad section-light"><div class="container"><div class="final-cta reveal"><div class="eyebrow" style="justify-content:center;">Not sure what you need?</div><h2>Tell us what you are building. We will recommend the stack.</h2><p>A free 30-minute call, then a fixed quote that names the technology and the reasons for it.</p><div class="hero-ctas" style="justify-content:center"><a href="${BOOK}" class="btn btn-primary" target="_blank" rel="noopener">Book a free call</a> <a href="/pricing" class="btn btn-ghost">See pricing</a></div></div></div></section>` +
  '</main>' + js;

const url = SITE + '/tech-stack';
const title = 'Tech Stack: Web, Mobile, Desktop, AI & Game Development | CleverStack';
const desc = 'The languages, frameworks, cloud and deployment tools we use for websites, apps, desktop software, AI and games, and why we choose each one.';
const ld = [
  { '@context': 'https://schema.org', '@type': 'WebPage', '@id': url, url, name: title, description: desc, about: { '@id': SITE + '/#organization' } },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Tech stack', item: url }] },
  { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
].map((j) => '<script type="application/ld+json">' + JSON.stringify(j).replace(/</g, '\\u003c') + '</script>').join('');

let h = fs.readFileSync(path.join(ROOT, 'services.html'), 'utf8');
const set = (re, val, what) => { if (!re.test(h)) throw new Error('services.html template: ' + what); h = h.replace(re, () => val); };
set(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`, 'title');
set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`, 'description');
h = h.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '');
set(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}"><link rel="alternate" hreflang="en" href="${url}"><link rel="alternate" hreflang="x-default" href="${url}">`, 'canonical');
set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`, 'og:title');
set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`, 'og:description');
set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`, 'og:url');
h = h.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${SITE}/api/og?title=Tech%20stack&amp;type=website">`);
h = h.replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(title)}">`).replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(desc)}">`);
set(/(?:<script type="application\/ld\+json">[\s\S]*?<\/script>)+/, ld, 'json-ld');
h = h.replace(/<a href="services\.html" class="active" data-i18n="nav\.services">/, '<a href="services.html" data-i18n="nav.services">');
// the services page's own scripts after </main> (budget planner) are not needed here
set(/<main id="main">[\s\S]*<\/main>/, main, 'main');
h = h.replace(/<script>\(function\(\)\{var f=document\.getElementById\('budgetForm'\)[\s\S]*?<\/script>/, '');
h = h.replace(/<body([^>]*)class="([^"]*)"/, (m, a, c) => `<body${a}class="${c.replace(/\bservices-page\b/, 'stack-page')}"`);
fs.writeFileSync(path.join(ROOT, 'tech-stack.html'), h);

// /about: the Skills & Tools grid becomes a summary of every area, each linking to its tab
const aboutFile = path.join(ROOT, 'about.html');
let about = fs.readFileSync(aboutFile, 'utf8');
const at = section(about, 'skills');
if (!at) throw new Error('about.html: #skills not found');
const old = about.slice(at[0], at[1]);
const headEnd = old.indexOf('</div>', old.indexOf('data-i18n="about.skills.sub"')) + 6;
if (headEnd < 6) throw new Error('about.html: skills heading not found');
const summary = '<div class="ts-summary reveal">' + STACK.map((t) => `<a href="/tech-stack#${t.id}" class="card skill-card ts-sum">` +
  `<span class="ts-sum-top">${icon(t.icon)}<span class="layer-tag">${esc(t.short)}${t.isNew ? ' · New' : ''}</span></span><b>${count(t)} technologies</b>` +
  `<div class="skill-pill-group">${t.highlights.map((x) => `<span class="skill-pill">${esc(x)}</span>`).join(' ')}</div><span class="card-link">See all and why we use them &#8594;</span></a>`).join('') + '</div>' +
  `<p class="ts-sum-more reveal"><a href="/tech-stack" class="btn btn-ghost">Explore the full tech stack (${total}+) &#8594;</a></p>`;
about = about.slice(0, at[0]) + old.slice(0, headEnd) + summary + '</div></section>' + about.slice(at[1]);
fs.writeFileSync(aboutFile, about);
console.log('tech-stack.html:', STACK.length, 'areas,', unique, 'unique technologies; about.html skills summary updated');
