// Source for blog/lovable-bolt-app-production-problems.html, built by `npm run blog`
module.exports = {
  id: 'lovable-bolt-app-production-problems',
  title: 'Built Your App with Lovable or Bolt? 8 Problems to Fix Before Real Customers Use It',
  excerpt: 'AI app builders get you to a working demo fast. Getting to a safe, reliable product is a different job. Here are the problems we see most and how to fix them.',
  description: 'Built with Lovable, Bolt, v0 or Cursor? 8 common problems in AI-built apps (database rules, exposed keys, payments, emails) and how to fix them before launch.',
  readingTime: '5 min read',
  date: 'December 15, 2026',
  iso: '2026-12-15',
  imageAlt: 'Application code open on a laptop',
  icon: 'shield',
  related: [
    ['../lovable-bolt-app-fixes.html', 'Our Lovable and Bolt app fixing service'],
    ['website-security-basics-small-business.html', 'Website security basics for small businesses'],
    ['custom-vs-nocode.html', 'Custom code vs no-code']
  ],
  cta: {
    h3: 'Is your AI-built app ready for real users?',
    p: 'Send us your app. We will check the database rules, keys, payments and logins, give you a plain-English list of what must be fixed first, and quote a fixed price to fix it.',
    btn: 'Get my app checked',
    href: '../lovable-bolt-app-fixes.html'
  },
  faqs: [
    ['Are apps built with Lovable or Bolt safe to launch?', 'They can be, but not automatically. Many are launched with database rules switched off, keys exposed in the browser or missing checks on who can see what. A review before launch catches most of these problems.'],
    ['What is row-level security and why does it matter?', 'It is a database setting, common in Supabase, that decides which rows each user may read or change. If it is off or written too loosely, any signed-in user, or sometimes anyone, can read other people\'s data.'],
    ['Do I need to rebuild my app from scratch?', 'Usually not. Most AI-built apps can be fixed and hardened. A rebuild only makes sense when the structure cannot support what the business needs next.'],
    ['Can I keep using Lovable after a developer fixes the app?', 'Often yes, for small changes. Agree a simple process so new AI-generated changes are reviewed before they go live and do not undo security fixes.'],
    ['How long does it take to make an AI-built app production ready?', 'For a typical small app, the urgent security fixes take days, and a full tidy-up of payments, emails, errors and backups takes one to a few weeks depending on size.']
  ],
  body: `
<div class="callout"><p><strong>In short:</strong> Lovable, Bolt, v0 and similar tools are brilliant for getting an idea working quickly. But a working demo is not the same as an app that is safe to hold customer data and take payments. The most common problems are open database rules, exposed secret keys, weak login checks, and payments or emails that fail quietly. Most can be fixed without a rebuild.</p></div>

<p>Founders on Reddit and Indie Hackers tell the same story again and again. The app looked finished. The first users signed up. Then something went wrong: a user could see someone else's data, a payment went through but the account never upgraded, or the AI tool "fixed" one bug and broke three other things.</p>
<p>This is not a reason to avoid AI builders. It is a reason to treat launch as a separate step. In February 2026, The Register reported on an app hosted on Lovable that a security researcher said exposed data belonging to thousands of users through basic flaws. Similar findings keep appearing in security scans of AI-built apps. The problems are predictable, which means they are fixable.</p>

<h2>Why AI builders leave these gaps</h2>
<p>AI app builders are designed to make something work on screen as quickly as possible. Security rules, error handling and payment edge cases are invisible in a demo, so they are easy to skip. The tools do warn about some issues, and Lovable has said users are responsible for fixing security problems flagged before publishing, but a warning only helps if you know what it means. None of this is a criticism of the founders using them. It is simply a different stage of the job.</p>

<h2>The 8 problems we see most</h2>

<h3>1. Database rules are off or too loose</h3>
<p>Most Lovable and Bolt apps use Supabase. Supabase protects data with row-level security (RLS) policies that decide who can read and change each row. If RLS is off, or a policy says "any signed-in user can read everything", your customers' data is not private. This is the first thing to check.</p>

<h3>2. Secret keys are visible in the browser</h3>
<p>Keys for Stripe, OpenAI, email services or the Supabase service role must never be in front-end code. Anyone can open the browser tools and copy them. They belong in server functions or environment settings, and any key that has been exposed should be replaced.</p>

<h3>3. The app trusts the browser</h3>
<p>Prices, user roles and "is this user an admin" checks often live only in the front end. A curious user can change them. Every important decision has to be checked again on the server or in the database.</p>

<h3>4. Payments do not match reality</h3>
<p>A common pattern: the checkout works, but the app never hears back from Stripe properly. Accounts do not upgrade, cancelled subscriptions keep access, or refunds are not reflected. Payments need webhooks handled on the server and tested for every case.</p>

<h3>5. Emails land in spam or never send</h3>
<p>Sign-up confirmations, password resets and receipts often go out from a default address with no domain set up. Setting up SPF, DKIM and DMARC for your domain and using a proper sending service fixes most of it.</p>

<h3>6. Errors are hidden from you and shown to users</h3>
<p>Users see raw error messages, while you see nothing. Add error monitoring so you know when something breaks, and friendly messages so users know what to do.</p>

<h3>7. No backups, no staging</h3>
<p>Many AI-built apps have one database and changes go straight to it. One bad prompt can damage live data. Turn on backups, test restoring one, and keep a separate test version for trying changes.</p>

<h3>8. Each AI fix creates new bugs</h3>
<p>As an app grows, AI tools start to lose track of the whole codebase. Fixes collide, duplicate code appears and performance drops. A developer tidying up the structure, adding a few tests and documenting how things fit together lets you keep building quickly.</p>

<h2>A quick self-check before launch</h2>
<ul>
  <li>Sign in as one test user and try to view another user's data by changing an ID in the address bar or request.</li>
  <li>Search your front-end code for words like "secret", "service_role" and "sk_live".</li>
  <li>Buy, upgrade, cancel and refund with Stripe's test mode and check the app updates each time.</li>
  <li>Send a password reset to Gmail and Outlook and see whether it lands in the inbox.</li>
  <li>Confirm you can restore yesterday's database.</li>
</ul>
<p>If any of these fail, fix them before you invite more users.</p>

<h2>What a production review covers</h2>
<p>A proper review before launch looks at the database rules for every table, where each key and secret lives, how login and roles are checked, every payment flow including cancellations and refunds, email sending and deliverability, error monitoring, backups and the process for releasing changes. You should get a plain list ranked by risk, so the most dangerous problems are fixed first.</p>

<h2>Keep building with AI, safely</h2>
<p>After the fixes, you do not have to stop using AI tools. Make changes in a test copy first, review what the tool changed before publishing, and re-run your self-check after big changes. A developer on call for reviews costs far less than recovering from a data leak.</p>

<h2>Fix or rebuild?</h2>
<p>Most AI-built apps do not need a rebuild. The design and the main screens are usually worth keeping. What needs work is the layer underneath: data rules, server checks, payments and the way changes are made. A rebuild only makes sense when the structure cannot support the next stage of the business, and even then, the AI-built version is a valuable blueprint.</p>

<div class="callout"><p><strong>We fix AI-built apps.</strong> Our <a href="../lovable-bolt-app-fixes.html">Lovable and Bolt app fixing service</a> reviews your database rules, keys, logins, payments and emails, fixes the urgent problems first, and leaves you with an app you can keep building on, at a fixed price. Ready to grow beyond it? We also do <a href="../react-nextjs-development.html">React and Next.js development</a>.</p></div>
`
};
