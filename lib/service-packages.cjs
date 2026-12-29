// lib/service-packages.cjs: three fixed-price packages (Basic, Standard, Premium) for every service and industry page,
// like a Fiverr gig. Used once to fill the packages table (lib/packages.js); after that the CRM Pricing tab is the
// source of truth. The page builders read it too, so the static HTML carries the same prices (fast, and readable by
// search engines). CommonJS so the build scripts can require it and the API can import it.
//
// Each service: slug (the page), code (short, used in package keys), ask (the one question that is specific to the
// service) and three tiers: [name, price USD, delivery days, revisions, description, features].
// Every order asks exactly three questions: the business and goal, the service question, and links to content.

const Q_GOAL = { id: 'goal', text: 'Tell us about your business and what this project needs to achieve.', type: 'text', required: true, options: [] };
const Q_FILES = { id: 'files', text: 'Share your logo, text, photos or files (a Google Drive or Dropbox link is fine), or tell us what you need us to create.', type: 'text', required: false, options: [] };
const ask = (id, text) => ({ id, text, type: 'text', required: true, options: [] });
const SITES = ask('examples', 'Share your current website (if you have one) and 2 or 3 websites you like, with what you like about them.');
const STORES = ask('examples', 'Share your current store or website (if you have one) and 2 or 3 stores you like.');
const APP = ask('features', 'Describe the main features and who will use them. Links to designs, sketches or similar products help a lot.');
const FLOW = ask('flow', 'Which apps and tools should we connect, and what should happen, step by step?');
const SEARCH = ask('search', 'Your website link, your main competitors, and the searches or questions you want to be found for.');

const SERVICES = [
  { slug: 'shopify-development', code: 'shopify', ask: STORES, tiers: [
    ['Shopify Store Setup', 599, 7, 1, 'A clean Shopify store on a proven theme, styled to your brand and ready to sell.', ['Theme set up and styled to your brand', 'Up to 15 products added', 'Payments, shipping and taxes set up', 'Mobile-ready home, collection, product and cart pages', 'Basic SEO and Google Analytics']],
    ['Custom Shopify Store', 1199, 12, 2, 'A store with custom sections, filters and the apps you need to grow.', ['Custom homepage and product page sections', 'Up to 40 products with variants', 'Collection filters and search', 'Reviews, email sign-up and up to 3 apps set up', 'SEO setup and speed tuning']],
    ['Advanced Shopify Store', 1999, 18, 3, 'A fully custom store, or a move to Shopify from another platform.', ['Custom theme sections built in Liquid', 'Up to 100 products, or migration from another platform', 'Bundles, subscriptions or a product builder', 'Klaviyo or email flows connected', 'Speed optimisation and launch checks']]] },
  { slug: 'wordpress-woocommerce-development', code: 'wordpress', ask: SITES, tiers: [
    ['WordPress Starter Site', 449, 7, 1, 'A fast WordPress site you can edit yourself.', ['Up to 5 pages on a fast theme', 'Mobile-responsive design', 'Contact form with email delivery', 'Basic SEO setup', 'Edit text and images yourself']],
    ['WordPress Business Site', 899, 12, 2, 'A custom-designed site with a blog and full SEO setup.', ['Up to 10 pages, custom design', 'Blog set up', 'SEO plugin and Google Analytics 4', 'Speed optimisation', 'Cookie consent and editor training']],
    ['WooCommerce Store', 1599, 18, 3, 'A complete online store on WordPress.', ['Up to 50 products with variants', 'Payments, shipping and tax set up', 'Product search and filters', 'Order and customer emails', 'SEO and speed optimisation']]] },
  { slug: 'react-nextjs-development', code: 'nextjs', ask: APP, tiers: [
    ['Next.js Website', 799, 10, 2, 'A very fast marketing site in Next.js, ready for search engines.', ['Up to 5 pages in Next.js', 'Fast loading and SEO-ready', 'Content you can update (CMS or files)', 'Contact form', 'Deployed on Vercel']],
    ['Web App MVP', 1799, 21, 2, 'A first version of your web app with logins and a database.', ['Sign-up and login', 'Up to 6 app screens', 'Database and API', 'Simple admin view', 'Deployed and handed over']],
    ['Custom Web App', 3000, 28, 3, 'A custom dashboard, portal or product with roles and an admin panel.', ['Logins with roles and permissions', 'Database design', 'Up to 12 screens', '1 API integration', 'Admin panel and data charts']]] },
  { slug: 'saas-mvp-development', code: 'saas', ask: APP, tiers: [
    ['SaaS Prototype', 1499, 14, 2, 'One core feature working end to end, so you can show real users.', ['One core feature, working', 'Sign-up and login', 'Landing page', 'Database', 'Deployed for testers']],
    ['SaaS MVP', 3000, 30, 3, 'A launch-ready MVP with subscriptions and an admin panel.', ['Up to 3 core features', 'Stripe subscriptions', 'User dashboard and admin panel', 'Email notifications', 'Deployed with analytics']],
    ['SaaS MVP Plus', 5500, 50, 3, 'A bigger first release with teams, plans and onboarding.', ['Up to 6 core features', 'Teams, roles and permissions', 'Plans, trials and billing', 'Onboarding flow', 'Product analytics and handover notes']]] },
  { slug: 'zoho-crm-automation', code: 'zoho', ask: FLOW, tiers: [
    ['Zoho CRM Setup', 299, 5, 1, 'Zoho CRM set up around how you sell.', ['Modules, fields and layouts set up', 'One sales pipeline', 'Up to 3 users added', 'Import of up to 1,000 records']],
    ['Zoho CRM and Automation', 699, 10, 2, 'Your CRM connected to your website, with the busywork automated.', ['Everything in Basic', 'Website form to CRM', 'Up to 5 workflow rules', 'Email templates', 'Dashboard with key reports']],
    ['Zoho CRM Full Build', 1299, 18, 2, 'Custom modules, functions and integrations across your Zoho apps.', ['Custom modules', 'Deluge functions', 'Integrations with Zoho apps or other tools', 'Up to 10,000 records moved in', 'Training session for your team']]] },
  { slug: 'website-redesign', code: 'redesign', ask: SITES, tiers: [
    ['Website Refresh', 399, 5, 1, 'A modern look and quick fixes for a small site.', ['New look for up to 3 pages', 'Mobile fixes', 'Speed fixes', 'Broken links fixed']],
    ['Fix and Redesign', 799, 10, 2, 'A full audit and redesign of your key pages.', ['Full site audit', 'Redesign of up to 5 pages', 'Speed work to 80+ on Lighthouse', 'Contact form repair and security check', 'Content moved across']],
    ['Full Redesign', 1499, 18, 3, 'A complete new design that keeps your search rankings safe.', ['New design for up to 12 pages', 'All content moved across', 'Redirects so search rankings are kept', 'Speed optimisation', 'Analytics set up']]] },
  { slug: 'landing-page-design', code: 'landing', ask: SITES, tiers: [
    ['Landing Page', 249, 4, 1, 'One focused page that turns visitors into leads.', ['One page, up to 5 sections', 'Mobile-responsive', 'Sign-up or contact form', 'Basic SEO']],
    ['Conversion Landing Page', 449, 6, 2, 'A longer page with polished copy and your tools connected.', ['Up to 8 sections', 'Copy polish', 'Form connected to your email tool or CRM', 'Analytics and ad pixel set up', 'Speed optimised']],
    ['Launch Page Kit', 749, 9, 3, 'Everything for a launch or an ad campaign.', ['Landing page and thank-you page', 'A second version for A/B testing', 'Scroll animations', 'Email tool or CRM connected', 'Analytics and ad pixel set up']]] },
  { slug: 'seo-speed-optimization', code: 'seo', kind: 'advice', ask: SEARCH, tiers: [
    ['SEO and Speed Audit', 249, 3, 1, 'Know exactly what is holding your site back.', ['Technical SEO audit (50+ checks)', 'Speed report with fixes ranked', '10 keyword ideas', 'Written action plan']],
    ['SEO and Growth', 549, 5, 1, 'The audit, plus the fixes done for you on your key pages.', ['Technical SEO audit (50+ checks)', 'Keyword research (20+ keywords)', 'On-page optimisation of up to 10 pages', 'Meta title and description rewrites', 'Google Analytics 4 and Search Console set up']],
    ['SEO and Speed Pro', 999, 10, 2, 'A bigger SEO and speed project for growing sites.', ['Everything in Standard, for up to 25 pages', 'Core Web Vitals fixes', 'Schema markup', 'Internal linking', '3-month content plan']]] },
  { slug: 'multi-vendor-marketplace-development', code: 'marketplace', ask: APP, tiers: [
    ['Marketplace Starter', 1000, 21, 2, 'A working marketplace where sellers list and buyers check out.', ['Seller sign-up and shop pages', 'Product listings', 'One cart and checkout', 'Commission set up', 'Admin panel']],
    ['Marketplace Pro', 2500, 35, 3, 'Seller dashboards and automatic payouts.', ['Everything in Basic', 'Seller dashboards', 'Payouts to sellers (Stripe Connect)', 'Reviews, search and filters', 'Order emails']],
    ['Marketplace Plus', 4500, 50, 3, 'A full marketplace with refunds, disputes and reports.', ['Everything in Standard', 'Refunds and disputes', 'Ledger for every commission and refund', 'Multiple currencies', 'Reports for you and your sellers']]] },
  { slug: 'lovable-bolt-app-fixes', code: 'appfix', ask: ask('project', 'Share your project link (Lovable, Bolt or GitHub) and list what is broken or missing.'), tiers: [
    ['Quick Fix', 199, 3, 1, 'We fix the bugs that are blocking you.', ['Up to 3 bugs fixed', 'Notes on what changed', 'Tested before handover']],
    ['Fix and Launch', 499, 7, 2, 'Your app fixed, checked and live on your own domain.', ['Up to 10 issues fixed', 'Logins and database rules checked', 'Deployed to your domain', 'Speed check']],
    ['Production Ready', 999, 14, 2, 'A full review so your app is safe for real users and payments.', ['Full code review', 'Security and data rules fixed', 'Payments or emails connected', 'Performance work', 'Handover notes']]] },
  { slug: 'n8n-automation', code: 'n8n', ask: FLOW, tiers: [
    ['One Automation', 249, 4, 1, 'One workflow that saves you hours every week.', ['One workflow, up to 6 steps', 'Up to 3 apps connected', 'Tested with your data', 'Written guide']],
    ['Automation Bundle', 549, 8, 2, 'A set of workflows with alerts when something fails.', ['Up to 3 workflows', 'Up to 15 steps each', 'Error alerts', 'An AI step where it helps', 'Written guide']],
    ['Automation System', 999, 14, 2, 'Your business processes running on their own.', ['Up to 6 workflows', 'n8n set up on your server, or your Make.com account', 'Webhooks and APIs', 'Error handling and logs', 'Written guide']]] },
  { slug: 'ai-seo-aeo-geo-services', code: 'aiseo', kind: 'advice', ask: SEARCH, tiers: [
    ['AI Visibility Check', 299, 5, 1, 'See how AI assistants answer questions about your business.', ['10 key questions checked in ChatGPT, Google AI Overviews, Perplexity, Gemini and Copilot', 'Fix list ranked by impact', 'AI crawler and llms.txt check']],
    ['AI Visibility Fixes', 699, 14, 2, 'The check, plus the fixes on your key pages.', ['Everything in Basic', 'Structured data and entity fixes', 'Answer-ready rewrites of up to 5 pages', 'llms.txt set up', 'Tracking sheet for your key questions']],
    ['AI Visibility Pro', 1299, 28, 2, 'A bigger round of fixes and tracking.', ['Everything in Standard, for up to 12 pages', '25 questions tracked', 'Comparison and FAQ content', 'Results review after 30 days']]] },
  { slug: 'mobile-app-development', code: 'mobile', ask: APP, tiers: [
    ['Simple App', 1500, 21, 2, 'A focused app for iPhone and Android.', ['iOS and Android (React Native)', 'Up to 5 screens', 'Login', 'Connects to your API or a simple backend', 'App Store and Google Play submission']],
    ['Business App', 3000, 35, 3, 'A complete app with its own backend and admin panel.', ['Up to 12 screens', 'Backend and database', 'Push notifications', 'Admin panel', 'App Store and Google Play submission']],
    ['Advanced App', 6000, 60, 3, 'A bigger app with payments and real-time features.', ['Up to 25 screens', 'Payments or subscriptions', 'Real-time features', 'Analytics', 'App Store and Google Play submission']]] },
  { slug: 'desktop-app-development', code: 'desktop', ask: APP, tiers: [
    ['Desktop Utility', 1500, 21, 2, 'A small desktop tool for one platform.', ['Windows or macOS', 'Up to 4 screens', 'Installer', 'Local storage']],
    ['Cross-platform App', 3000, 35, 3, 'One app for Windows, macOS and Linux.', ['Windows, macOS and Linux', 'Up to 10 screens', 'Local database', 'Auto-updates', 'Installers for each platform']],
    ['Desktop App Pro', 5000, 50, 3, 'A full desktop product with code signing and cloud sync.', ['Up to 20 screens', 'Code signing for each platform', 'Sync with a cloud backend', 'Works offline', 'Auto-updates']]] },
  { slug: 'plugin-extension-development', code: 'plugin', ask: APP, tiers: [
    ['Simple Extension', 399, 7, 1, 'A browser extension or WordPress plugin with one main feature.', ['Chrome extension or WordPress plugin', 'One main feature', 'Settings page', 'Tested on current versions']],
    ['Plugin Pro', 999, 14, 2, 'More features, an API connection and store submission.', ['Up to 4 features', 'API integration', 'Chrome Web Store or WordPress.org submission', 'Documentation']],
    ['Advanced Plugin', 1999, 28, 3, 'A product you can sell, with licensing.', ['Chrome, Firefox and Edge, or a WooCommerce plugin', 'Licence keys or payments', 'Up to 8 features', 'Documentation and store submission']]] },
  { slug: 'hire-full-stack-developers', code: 'fullstack', ask: APP, tiers: [
    ['Feature Sprint', 499, 7, 1, 'One feature built end to end by a full-stack developer.', ['One feature: frontend, backend and database', 'Code review', 'Deployed to your app']],
    ['Two-week Sprint', 1499, 14, 2, 'A batch of features or fixes with updates every day.', ['Up to 4 features or a set of fixes', 'Daily written updates', 'Tests for key flows', 'Deployed to your app']],
    ['One-month Build', 2999, 30, 3, 'A month of focused work with weekly demos.', ['Up to 10 features', 'Weekly demos', 'A project lead as your contact', 'Tests and handover notes']]] },
  { slug: 'hire-frontend-developers', code: 'frontend', ask: APP, tiers: [
    ['UI Fixes', 199, 3, 1, 'We fix the layout and styling problems in your app or site.', ['Up to 5 UI issues fixed', 'Checked on mobile and desktop', 'Notes on what changed']],
    ['Page Build', 599, 7, 2, 'Pages built from your designs, pixel for pixel.', ['Up to 3 pages from your Figma', 'Responsive on every screen', 'Animations', 'Accessibility basics']],
    ['Frontend Build', 1499, 18, 3, 'A complete frontend with a reusable component library.', ['Up to 10 screens', 'Component library', 'Connected to your API', 'Accessibility checks']]] },
  { slug: 'hire-backend-developers', code: 'backend', ask: APP, tiers: [
    ['API Endpoint', 299, 4, 1, 'A few endpoints or one integration, done properly.', ['Up to 3 endpoints, or one integration', 'Input checks and error handling', 'Notes for your team']],
    ['Backend Module', 999, 14, 2, 'A complete backend module with logins and documentation.', ['Database design', 'Logins and roles', 'Up to 10 endpoints', 'API documentation']],
    ['Full Backend', 2499, 28, 3, 'The whole backend for your product.', ['Complete API', 'Roles and permissions', 'Payments and webhooks', 'Tests and deployment']]] },
  { slug: 'hire-claude-code-developers', code: 'claudecode', ask: APP, tiers: [
    ['AI Code Review', 199, 3, 1, 'A senior review of code written with AI tools.', ['Review of your AI-written code', 'List of risks and bugs', 'Fix plan in priority order']],
    ['Claude Code Sprint', 799, 10, 2, 'Features built with Claude Code and checked by a senior developer.', ['Up to 4 features', 'Every change reviewed by a developer', 'Tests for key flows', 'Deployed to your app']],
    ['AI-assisted Build', 2499, 28, 3, 'A full build, fast, with human review at every step.', ['Web app built with Claude Code', 'Logins, database and admin panel', 'Every change reviewed by a developer', 'Tests and handover notes']]] },
  { slug: 'dental-clinic-websites', code: 'dental', ask: SITES, tiers: [
    ['Clinic Website', 499, 7, 1, 'A clean clinic website patients can trust.', ['Up to 5 pages', 'Treatment and team pages', 'Map, opening hours and contact form', 'Mobile-friendly and SEO-ready']],
    ['Clinic Website and Booking', 999, 12, 2, 'More pages, online booking and local search.', ['Up to 10 pages', 'Online booking connected', 'Reviews shown on the site', 'Local SEO setup', 'Edit it yourself']],
    ['Multi-location Clinic', 1749, 18, 3, 'For practices with several locations.', ['Up to 20 pages', 'A page for each location', 'Team profiles', 'Online booking', 'Blog and local SEO']]] },
  { slug: 'law-firm-websites', code: 'law', ask: SITES, tiers: [
    ['Law Firm Starter', 499, 7, 1, 'A professional site for a solo lawyer or small firm.', ['Up to 5 pages', 'Practice area and attorney pages', 'Consultation form', 'Mobile-friendly and SEO-ready']],
    ['Law Firm Website', 999, 12, 2, 'A page for every practice area and attorney.', ['Up to 10 pages', 'Practice area pages', 'Attorney profiles', 'Blog', 'Consultation form']],
    ['Law Firm Pro', 1749, 18, 3, 'For firms with several offices and intake forms.', ['Up to 20 pages', 'Several offices', 'Client intake forms', 'Blog and local SEO', 'Edit it yourself']]] },
  { slug: 'real-estate-websites', code: 'realestate', ask: SITES, tiers: [
    ['Agent Website', 499, 7, 1, 'A personal site for an agent that brings in leads.', ['Up to 5 pages', 'About, services and areas pages', 'Lead form', 'Mobile-friendly and SEO-ready']],
    ['Agency Website', 999, 12, 2, 'Listings you manage yourself and lead capture on every page.', ['Up to 10 pages', 'Listings you add and edit', 'Lead forms on every listing', 'Area guides', 'Edit it yourself']],
    ['Listings Search Website', 1999, 21, 3, 'Property search from your listings feed (IDX).', ['Up to 20 pages', 'IDX or listings feed search (provider fees not included)', 'Saved searches and alerts', 'Agent profiles', 'Local SEO']]] },
  { slug: 'restaurant-websites', code: 'restaurant', ask: SITES, tiers: [
    ['Restaurant Website', 349, 5, 1, 'A mouth-watering site with your menu and opening hours.', ['Up to 4 pages', 'Menu page', 'Map, hours and contact', 'Photo gallery', 'Mobile-friendly']],
    ['Restaurant and Bookings', 699, 9, 2, 'A menu you can edit and table bookings online.', ['Up to 8 pages', 'Menu you can edit', 'Table bookings connected', 'Google Business Profile tips', 'Local SEO']],
    ['Online Ordering', 1199, 14, 2, 'Take orders online, for one or more locations.', ['Up to 12 pages', 'Online ordering connected', 'Several locations', 'Bookings', 'Local SEO']]] },
  { slug: 'saas-startup-websites', code: 'saasweb', ask: SITES, tiers: [
    ['Startup Launch Site', 599, 7, 1, 'A sharp launch site with your pricing page.', ['Up to 5 pages', 'Pricing page', 'Sign-up or waitlist form', 'SEO-ready']],
    ['SaaS Marketing Site', 999, 12, 2, 'A full marketing site with a blog.', ['Up to 10 pages', 'Blog', 'Feature and use-case pages', 'Analytics', 'Edit it yourself']],
    ['SaaS Site Pro', 1799, 18, 3, 'A bigger site with docs and a changelog.', ['Up to 20 pages', 'Docs and changelog', 'Integrations page', 'Animations', 'SEO and analytics']]] },
  { slug: 'ecommerce-websites', code: 'ecom', ask: STORES, tiers: [
    ['Store Setup', 599, 7, 1, 'A store on Shopify or WooCommerce, ready to sell.', ['Shopify or WooCommerce', 'Up to 15 products', 'Payments and shipping set up', 'Mobile-ready', 'Basic SEO']],
    ['Growth Store', 1199, 12, 2, 'A custom store with filters and email sign-up.', ['Up to 40 products', 'Custom homepage and product pages', 'Filters and search', 'Email sign-up and reviews', 'SEO and speed']],
    ['Advanced Store', 1999, 18, 3, 'A large catalogue, or a move from another platform.', ['Up to 100 products, or migration', 'Bundles or subscriptions', 'Email flows connected', 'Speed optimisation', 'Launch checks']]] },
  { slug: 'cleaning-company-websites', code: 'cleaning', ask: SITES, tiers: [
    ['Cleaning Website', 349, 5, 1, 'A site that makes it easy to call or ask for a quote.', ['Up to 4 pages', 'Click-to-call', 'Quote request form', 'Mobile-friendly and SEO-ready']],
    ['Cleaning Website Pro', 699, 9, 2, 'Service area pages to show up in local search.', ['Up to 8 pages', 'Service area pages', 'Reviews on the site', 'Quote form on every page', 'Local SEO']],
    ['Online Booking', 1199, 14, 2, 'Customers book and pay online.', ['Up to 15 pages', 'Online booking with payments', 'Service area pages', 'Reviews', 'Local SEO']]] },
  { slug: 'coaching-websites', code: 'coaching', ask: SITES, tiers: [
    ['Coaching Website', 349, 5, 1, 'A personal site that books discovery calls.', ['Up to 4 pages', 'About and services pages', 'Booking link', 'Mobile-friendly and SEO-ready']],
    ['Coaching and Payments', 699, 9, 2, 'Sessions booked and paid for online.', ['Up to 8 pages', 'Booking and payments', 'Blog', 'Email sign-up']],
    ['Coaching Platform', 1299, 18, 3, 'Courses or a members area for your clients.', ['Up to 12 pages', 'Courses or members area', 'Booking and payments', 'Email sign-up', 'Edit it yourself']]] },
  { slug: 'ai-integration-developers', code: 'aiint', ask: APP, tiers: [
    ['AI Feature', 499, 10, 2, 'One AI feature built into your website, app or CRM.', ['One AI feature: summaries, drafting, sorting or questions and answers', 'OpenAI, Claude or Gemini, chosen for your task', 'Usage and cost limits', 'Logging of every request', 'Tested with real examples from your business']],
    ['AI on Your Data', 1299, 18, 2, 'AI that answers from your own documents or database.', ['Answers from your documents, help centre or database', 'Up to 3 AI features', 'Checks and fallbacks when the AI is unsure', 'Admin view of questions and answers', 'Privacy review of what data leaves your systems']],
    ['AI Integration Suite', 2499, 30, 3, 'AI across your website, app and CRM, with a usage dashboard.', ['Up to 6 AI features across your website, app and CRM', 'Answers from your own data', 'Easy switch between AI providers', 'Dashboard of usage and costs', 'Training for your team']]] },
  { slug: 'chatbot-development', code: 'chatbot', ask: ask('content', 'What should the chatbot answer, and where is that information now (website pages, documents, FAQs)?'), tiers: [
    ['Website Chatbot', 349, 6, 2, 'An AI chatbot on your website that answers from your content and captures leads.', ['Chatbot on your website, in your brand', 'Trained on up to 30 pages or documents', 'Lead capture sent to your email', 'Says when it does not know, and offers your contact details', 'Tested with real customer questions']],
    ['Chatbot Pro', 799, 12, 2, 'Website and WhatsApp, connected to your CRM or help desk.', ['Website plus WhatsApp or Messenger', 'Trained on up to 100 pages or documents', 'Leads and chats sent to your CRM or help desk', 'Hand-over to a person with the chat history', 'Weekly report of questions and answers']],
    ['Chatbot Suite', 1499, 21, 3, 'Bookings, order lookups and several languages across your channels.', ['Up to 3 channels', 'Bookings or order lookups connected', 'Several languages', 'Unlimited pages and documents', 'Analytics dashboard']]] },
  { slug: 'machine-learning-engineers', code: 'ml', ask: ask('data', 'What decision or prediction do you want help with, and what data do you have (what kind, how much, where it is)?'), tiers: [
    ['Data Review and Prototype', 799, 10, 1, 'Find out what your data can predict, with a first working model.', ['Review of your data and what it can predict', 'A first working model', 'Honest evaluation on unseen data', 'Written recommendation for next steps']],
    ['Production Model', 2499, 28, 2, 'A tuned model deployed where your team or app uses it.', ['Model trained and tuned on your data', 'Deployed as an API, a scheduled job or an app feature', 'Monitoring and alerts', 'Retraining guide and documentation']],
    ['ML System', 4999, 45, 3, 'Several models or a recommendation system with its own data pipeline.', ['Up to 3 models, or a recommendation system', 'Data pipeline from your systems', 'Automatic retraining schedule', 'Dashboard of model results', 'Handover to your team']]] },
  { slug: 'ai-developers', code: 'aidev', ask: APP, tiers: [
    ['AI Feature Sprint', 599, 7, 1, 'One AI feature built end to end by a full-stack AI developer.', ['One AI feature: interface, backend and AI', 'A test set from your real examples', 'Cost limits', 'Deployed to your app']],
    ['AI App MVP', 2499, 28, 2, 'A web app with an AI assistant on your data, logins and an admin panel.', ['Web app with sign-up and login', 'AI assistant that answers from your data', 'Admin panel', 'Usage and cost tracking', 'Deployed and handed over']],
    ['AI Product', 4999, 45, 3, 'A full AI product with agents, billing and analytics.', ['AI agents that take approved actions in your tools', 'Subscriptions and billing', 'Up to 15 screens', 'Logs of every AI action', 'Analytics and handover']]] },
  { slug: 'ai-consulting', code: 'aiconsult', kind: 'advice', ask: ask('work', 'What does your business do, which tasks take your team the most time, and which tools do you use now?'), tiers: [
    ['AI Opportunity Plan', 199, 3, 1, 'A call and a short written plan: where AI helps your business first.', ['60-minute call about how you work', 'Top 5 AI opportunities, ranked', 'Tool advice with costs', 'Short written plan']],
    ['AI Plan for Your Business', 599, 10, 1, 'A full review with your team and a costed plan.', ['Up to 3 calls with you and your team', 'Review of your main processes', 'Opportunities ranked by value and effort, with costs', 'Recommended tools and what to drop', 'Simple AI rules for your staff']],
    ['AI Roadmap and Workshop', 1199, 18, 2, 'A six-month roadmap, a team workshop and a working prototype of your top idea.', ['Everything in Standard', 'Team workshop (online)', '6-month AI roadmap', 'A working prototype of your top idea', 'AI policy for your staff']]] },
  { slug: 'translation-services', code: 'translation', kind: 'lang', ask: ask('scope', 'Your language pair, the word count or files, and your deadline.'), files: { id: 'files', text: 'Paste a link to your files, and any glossary or style guide you have.', type: 'text', required: false, options: [] }, tiers: [
    ['Translation Basic', 99, 2, 1, 'Up to 1,000 words, translated by a professional.', ['Up to 1,000 words', 'Japanese, English or Thai', 'Delivered in your file format', '1 round of changes']],
    ['Translation Standard', 449, 4, 1, 'Up to 5,000 words with a second-pass review.', ['Up to 5,000 words', 'Second-pass review', 'Glossary', 'Delivered in your file format']],
    ['Translation Premium', 999, 8, 2, 'Up to 12,000 words, with checks in your game or app.', ['Up to 12,000 words', 'Second-pass review', 'Glossary and style guide', 'Language check in your build (LQA)']]] }
];

// page names, for the CRM Pricing tab
const NAMES = {"shopify-development":"Shopify Development","wordpress-woocommerce-development":"WordPress & WooCommerce Development","react-nextjs-development":"React & Next.js Web App Development","saas-mvp-development":"SaaS MVP Development","zoho-crm-automation":"Zoho CRM Implementation & Automation","website-redesign":"Website Redesign","landing-page-design":"Landing Page Design","seo-speed-optimization":"SEO & Site Speed Optimization","multi-vendor-marketplace-development":"Multi-Vendor Marketplace Development","lovable-bolt-app-fixes":"Lovable & Bolt App Fixes","n8n-automation":"n8n & Make.com Automation","ai-seo-aeo-geo-services":"AI SEO, AEO & GEO Services","mobile-app-development":"Mobile App Development","desktop-app-development":"Desktop App Development","plugin-extension-development":"Plugin & Extension Development","hire-full-stack-developers":"Hire Full-Stack Developers","hire-frontend-developers":"Hire Frontend Developers","hire-backend-developers":"Hire Backend Developers","hire-claude-code-developers":"Hire Claude Code Developers","dental-clinic-websites":"Websites for Dentists & Clinics","law-firm-websites":"Law Firm Website Design","real-estate-websites":"Real Estate Website Development","restaurant-websites":"Restaurant & Hospitality Websites","saas-startup-websites":"SaaS & Startup Websites","ecommerce-websites":"E-Commerce Websites for Brands","cleaning-company-websites":"Websites for Cleaning Companies","coaching-websites":"Websites for Coaches & Consultants","translation-services":"Translation & Localization Services","ai-integration-developers":"AI Integration Developers","chatbot-development":"Chatbot Developers","machine-learning-engineers":"Machine Learning Engineers","ai-developers":"AI Developers","ai-consulting":"AI Consultant"};

// More than a typical marketplace gig: every package starts with a free consultation and ends with these extras
const CONSULT = 'Free 30-minute consultation before you order';
const EXTRAS = {
  build: {
    basic: ['7 days of free fixes after delivery', 'Full ownership of the code, designs and files', 'Progress updates in your account'],
    standard: ['14 days of free fixes after delivery', 'Full ownership of the code, designs and files', 'Priority replies from the team', 'Handover call to walk you through it'],
    premium: ['30 days of free fixes after delivery', 'Full ownership of the code, designs and files', 'Priority replies from the team', 'Handover call and training for your team', 'A plan for what to build next']
  },
  advice: {
    basic: ['Follow-up call to go through the results', 'Everything in writing, yours to keep'],
    standard: ['Follow-up call to go through the results', '14 days of follow-up questions answered', 'Everything in writing, yours to keep'],
    premium: ['Follow-up call to go through the results', '30 days of follow-up support', 'Priority replies from the team', 'Everything in writing, yours to keep']
  },
  lang: {
    basic: ['Free corrections for 14 days', 'Progress updates in your account'],
    standard: ['Free corrections for 14 days', 'Your glossary kept for your next project', 'Priority replies from the team'],
    premium: ['Free corrections for 30 days', 'Your glossary and style guide kept for next time', 'Priority replies from the team']
  }
};
const withValue = (features, kind, tier) => [CONSULT, ...features, ...((EXTRAS[kind] || EXTRAS.build)[tier] || [])];

const TIERS = ['basic', 'standard', 'premium'];
const LIVE = (() => { try { return require('./live-prices.json'); } catch (e) { return {}; } })();
const TIER_LABEL = { basic: 'Basic', standard: 'Standard', premium: 'Premium' };

// the package records for the database: { key: package }
function records() {
  const out = {};
  SERVICES.forEach((s, i) => s.tiers.forEach(([name, price, days, revisions, description, features], t) => {
    out[s.code + '-' + TIERS[t]] = { name, amount_minor: price * 100, currency: 'USD', revisions, days, description, features: withValue(features, s.kind, TIERS[t]),
      questions: [Q_GOAL, s.ask, s.files || Q_FILES], service: s.slug, tier: TIERS[t], sort: 100 + i * 3 + t };
  }));
  return out;
}
// the three packages of a page, for the builders: [{ key, tier, name, price, days, revisions, description, features }]
function forPage(slug) {
  const s = SERVICES.find((x) => x.slug === slug);
  if (!s) return null;
  return s.tiers.map(([name, price, days, revisions, description, features], t) => {
    const key = s.code + '-' + TIERS[t], base = { key, tier: TIERS[t], name, price, days, revisions, description, features: withValue(features, s.kind, TIERS[t]) };
    const l = LIVE[key]; // what the team published in the CRM (scripts/sync-live-prices.js) wins over the seed
    return l && l.currency === 'USD' ? { ...base, name: l.name || name, price: l.price, days: l.days, revisions: l.revisions, description: l.description || description, features: (l.features && l.features.length ? l.features : base.features) } : base;
  });
}

// The page builders call this on the landing-src pages: a page with packages gets its "From" price, its delivery range
// and its cost question from the three packages, so the title, hero, schema, menus and FAQ always match the prices.
const usd = (n) => '$' + Number(n).toLocaleString('en-US');
function applyTiers(pages) {
  for (const p of pages) {
    const t = forPage(p.slug);
    if (!t || (p.price && p.price.currency && p.price.currency !== 'USD')) continue;
    const old = p.price && p.price.from;
    p.tiers = t;
    p.price = { ...p.price, from: t[0].price, label: 'Basic package', delivery: t[0].days + ' to ' + t[2].days + ' days', includes: '' };
    if (old && old !== t[0].price) {
      const re = new RegExp('([Ff]rom )\\$' + Number(old).toLocaleString('en-US').replace(/,/g, ',') + '\\b', 'g');
      for (const k of ['title', 'description', 'sub', 'h1']) if (typeof p[k] === 'string') p[k] = p[k].replace(re, (m, f) => f + usd(t[0].price));
    }
    const answer = 'There are three fixed-price packages: ' + t.map((x) => x.name + ' (' + TIER_LABEL[x.tier] + ') at ' + usd(x.price) + ', delivered in about ' + x.days + ' days').join('; ') +
      '. You see the full price before you order. If you need something bigger or different, ask for a custom offer and we send a fixed quote after a free call.';
    p.faqs = (p.faqs || []).map(([q, a]) => (/^how much (does|do|is)\b/i.test(q) ? [q, answer] : [q, a]));
  }
  return pages;
}

module.exports = { SERVICES, NAMES, CONSULT, EXTRAS, withValue, TIERS, TIER_LABEL, Q_GOAL, Q_FILES, SITES, records, forPage, applyTiers };
