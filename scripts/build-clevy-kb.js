#!/usr/bin/env node
// scripts/build-clevy-kb.js: writes lib/clevy-kb.cjs, everything Clevy (the website AI assistant) knows about
// CleverStack, built from the same data as the website (services, packages, buyer protection, portfolio), so Clevy
// never says anything the site doesn't. Prices published later in the CRM reach Clevy at run time (lib/clevy.js).
// Run after the page builders; the chain runs it before version-assets.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SPK = require('../lib/service-packages.cjs');
const PAGES = SPK.applyTiers(['services', 'apps', 'hire', 'industries', 'locations', 'translation'].flatMap((f) => require('../landing-src/' + f + '.js')));
const PROJECTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'work-src/projects.json'), 'utf8'));
const usd = (n) => '$' + Number(n).toLocaleString('en-US');

// buyer protection rules, as published on /buyer-protection (scripts/build-account.js)
const acc = fs.readFileSync(path.join(ROOT, 'scripts/build-account.js'), 'utf8');
const bpSrc = acc.slice(acc.indexOf('const BP = ['), acc.indexOf('];', acc.indexOf('const BP = [')) + 2);
const BP = eval(bpSrc.replace('const BP = ', '(').replace(/;\s*$/, ')')); // our own file, not user input

const services = PAGES.filter((p) => p.kind !== 'location').map((p) => {
  const tiers = p.tiers ? ' Packages: ' + p.tiers.map((t) => `${t.tier[0].toUpperCase() + t.tier.slice(1)} "${t.name}" ${usd(t.price)}, about ${t.days} days, ${t.revisions} revision(s): ${t.features.filter((f) => f !== SPK.CONSULT).join('; ')}`).join(' | ') : '';
  return `- ${p.name} (https://cleverstack.dev/${p.slug}): ${p.description}${tiers}`;
}).join('\n');

const work = PROJECTS.map((p) => `- ${p.title} (${p.subtitle})${p.demo ? ' [our own demo build, not a client]' : ''}: https://cleverstack.dev/work/${p.slug}`).join('\n');

const KB = `# About CleverStack
CleverStack (https://cleverstack.dev) is a full-stack development team: websites, online stores, web apps, SaaS products, marketplaces, mobile and desktop apps, plugins, AI chatbots and automation, SEO and translation. Clients are businesses, startups and companies, mainly in the USA, UK, Canada, Germany and the rest of Europe; we work remotely with clients anywhere. The team works in UTC+1, which overlaps with the UK and Europe working day and US mornings. Founder: Henry. Email: hello@cleverstack.dev.

# Why clients choose CleverStack
- One accountable team for design, frontend, backend and SEO, not a single freelancer.
- Fixed prices: the package price is what you pay, with no service fee added at checkout (freelance marketplaces add one).
- Every package starts with a free 30-minute consultation before you order.
- Extras in every package: free fixes after delivery (7 days Basic, 14 days Standard, 30 days Premium for build work), full ownership of the code, designs and files once paid in full, progress updates in the account, priority replies and a handover call on Standard and Premium.
- Clients talk directly to the people building their project: in their account, by email or on a call.
- Every project includes a post-launch check-in; maintenance plans are available.
- Real work and real reviews: https://cleverstack.dev/portfolio and https://cleverstack.dev/reviews. More: https://cleverstack.dev/why-cleverstack

# How ordering works on the website
1. Create a free account (https://cleverstack.dev/signup) or sign in (https://cleverstack.dev/login), with email or Google.
2. Pick a package on any service page and press Order now, or ask for a custom offer in the chat for anything bigger or different. Custom offers come with a fixed price, delivery time and what is included, and are accepted from the account.
3. Pay into the order. Card payments are being switched on; until then the team sends a payment link or bank details in the order chat within one business day and marks the order as paid when the money arrives.
4. Answer 3 short requirement questions (the goal, one question about the job, and links to logos, text and files). Work starts as soon as they are answered.
5. Follow progress on the order page, message the team, get the delivery with files, ask for revisions, then approve. After approval the client is asked for a review.
The account (https://cleverstack.dev/account) shows orders, messages, notifications, payments, activity and settings. Pricing for all packages: https://cleverstack.dev/pricing

# Buyer protection (https://cleverstack.dev/buyer-protection)
${BP.map(([h, b]) => `- ${h}: ${b}`).join('\n')}

# Services and packages (USD; current prices are below this file and win if they differ)
${services}

# Pricing page packages
Starter Website, Business Website, E-Commerce Store, Custom Web App, SEO & Growth, Fix & Redesign: see https://cleverstack.dev/pricing (current prices below).

# Work we have built
${work}

# Contact
Chat on the website (you can hand over to a person at any time), email hello@cleverstack.dev, or book the free consultation from any package.
`;

fs.writeFileSync(path.join(ROOT, 'lib/clevy-kb.cjs'), '// built by scripts/build-clevy-kb.js: do not edit by hand\nmodule.exports = ' + JSON.stringify(KB) + ';\n');
console.log('clevy knowledge: ' + KB.length + ' characters');
