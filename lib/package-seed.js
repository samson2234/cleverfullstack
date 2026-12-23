// lib/package-seed.js: the packages as they were before the CRM package editor (pricing page cards, 23 Dec 2026).
// Used once, to fill the packages table; after that the CRM is the source of truth.
// 24 Dec 2026: three requirement questions per package (the business and goal, one about the service, files).
// 24 Dec 2026: every package starts with a free 30-minute consultation and ends with the extras in lib/service-packages.cjs.
export default {
 "starter": {
  "name": "Starter Website",
  "amount_minor": 49900,
  "currency": "USD",
  "revisions": 1,
  "days": 7,
  "description": "Perfect for freelancers, startups, and small businesses who need a clean, professional web presence.",
  "features": [
   "Free 30-minute consultation before you order",
   "Up to 5 pages (Home, About, Services, Contact, etc.)",
   "Mobile-responsive design",
   "SEO foundation (meta tags, headings, alt text)",
   "Contact form with email delivery",
   "Social media links integration",
   "Google Maps embed",
   "1 round of revisions",
   "Basic analytics setup",
   "Delivery in 5-7 days",
   "7 days of free fixes after delivery",
   "Full ownership of the code, designs and files",
   "Progress updates in your account"
  ],
  "questions": [
   {
    "id": "goal",
    "text": "Tell us about your business and what this project needs to achieve.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "examples",
    "text": "Share your current website (if you have one) and 2 or 3 websites you like, with what you like about them.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "files",
    "text": "Share your logo, text, photos or files (a Google Drive or Dropbox link is fine), or tell us what you need us to create.",
    "type": "text",
    "required": false,
    "options": []
   }
  ],
  "sort": 0
 },
 "business": {
  "name": "Business Website",
  "amount_minor": 99900,
  "currency": "USD",
  "revisions": 2,
  "days": 14,
  "description": "A full CMS-powered website with a blog, so you can update content yourself and grow your organic traffic.",
  "features": [
   "Free 30-minute consultation before you order",
   "Up to 10 pages with CMS (WordPress, Wix, or Squarespace)",
   "Custom theme tailored to your brand",
   "Blog setup with categories & tags",
   "Advanced on-page SEO (schema + sitemap)",
   "Google Analytics 4 + Google Search Console",
   "Performance optimization (80+ Lighthouse)",
   "Cookie consent banner (GDPR-ready)",
   "2 rounds of revisions",
   "Editor training video",
   "Delivery in 7-14 days",
   "14 days of free fixes after delivery",
   "Full ownership of the code, designs and files",
   "Priority replies from the team",
   "Handover call to walk you through it"
  ],
  "questions": [
   {
    "id": "goal",
    "text": "Tell us about your business and what this project needs to achieve.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "examples",
    "text": "Share your current website (if you have one) and 2 or 3 websites you like, with what you like about them.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "files",
    "text": "Share your logo, text, photos or files (a Google Drive or Dropbox link is fine), or tell us what you need us to create.",
    "type": "text",
    "required": false,
    "options": []
   }
  ],
  "sort": 1
 },
 "ecommerce": {
  "name": "E-Commerce Store",
  "amount_minor": 174900,
  "currency": "USD",
  "revisions": 2,
  "days": 18,
  "description": "A ready-to-sell online store on Shopify or WooCommerce with products, payments, and shipping configured.",
  "features": [
   "Free 30-minute consultation before you order",
   "Up to 20 products with categories",
   "Shopify or WooCommerce setup",
   "Cart & secure checkout flow",
   "Payment gateway (Stripe / PayPal / Flutterwave)",
   "Shipping & tax configuration",
   "Product search & filtering",
   "Mobile-optimized storefront",
   "Order management dashboard",
   "2 rounds of revisions",
   "Delivery in 10-18 days",
   "14 days of free fixes after delivery",
   "Full ownership of the code, designs and files",
   "Priority replies from the team",
   "Handover call to walk you through it"
  ],
  "questions": [
   {
    "id": "goal",
    "text": "Tell us about your business and what this project needs to achieve.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "examples",
    "text": "Share your current store or website (if you have one) and 2 or 3 stores you like.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "files",
    "text": "Share your logo, text, photos or files (a Google Drive or Dropbox link is fine), or tell us what you need us to create.",
    "type": "text",
    "required": false,
    "options": []
   }
  ],
  "sort": 2
 },
 "webapp": {
  "name": "Custom Web App",
  "amount_minor": 300000,
  "currency": "USD",
  "revisions": 3,
  "days": 28,
  "description": "A custom dashboard, client portal, or internal tool built with React, Next.js, or Laravel.",
  "features": [
   "Free 30-minute consultation before you order",
   "User authentication & roles (login/signup)",
   "Database design & setup (MySQL / PostgreSQL)",
   "1 third-party API integration",
   "Responsive dashboard UI",
   "Basic admin panel",
   "Data visualization (charts/tables)",
   "Form with validation",
   "3 rounds of revisions",
   "Delivery in 14-28 days",
   "30 days of free fixes after delivery",
   "Full ownership of the code, designs and files",
   "Priority replies from the team",
   "Handover call and training for your team",
   "A plan for what to build next"
  ],
  "questions": [
   {
    "id": "goal",
    "text": "Tell us about your business and what this project needs to achieve.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "features",
    "text": "Describe the main features and who will use them. Links to designs, sketches or similar products help a lot.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "files",
    "text": "Share your logo, text, photos or files (a Google Drive or Dropbox link is fine), or tell us what you need us to create.",
    "type": "text",
    "required": false,
    "options": []
   }
  ],
  "sort": 3
 },
 "seo": {
  "name": "SEO & Growth",
  "amount_minor": 54900,
  "currency": "USD",
  "revisions": 1,
  "days": 5,
  "description": "Get your site found on Google with a full technical audit, keyword strategy, and analytics setup.",
  "features": [
   "Free 30-minute consultation before you order",
   "Full technical SEO audit (50+ checkpoints)",
   "Keyword research (20+ keywords)",
   "On-page SEO optimization (up to 10 pages)",
   "Meta descriptions & title tags rewrite",
   "Google Analytics 4 setup",
   "Google Search Console setup",
   "XML sitemap generation",
   "Performance recommendations",
   "1 round of revisions",
   "Delivery in 3-5 days",
   "Follow-up call to go through the results",
   "14 days of follow-up questions answered",
   "Everything in writing, yours to keep"
  ],
  "questions": [
   {
    "id": "goal",
    "text": "Tell us about your business and what this project needs to achieve.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "search",
    "text": "Your website link, your main competitors, and the searches or questions you want to be found for.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "files",
    "text": "Share your logo, text, photos or files (a Google Drive or Dropbox link is fine), or tell us what you need us to create.",
    "type": "text",
    "required": false,
    "options": []
   }
  ],
  "sort": 4
 },
 "redesign": {
  "name": "Fix & Redesign",
  "amount_minor": 79900,
  "currency": "USD",
  "revisions": 2,
  "days": 10,
  "description": "Already have a site but it's slow, broken, or outdated? We'll fix it, optimize it, and give it a fresh look.",
  "features": [
   "Free 30-minute consultation before you order",
   "Full site audit (performance, mobile, SEO)",
   "Redesign up to 5 existing pages",
   "Mobile responsiveness fixes",
   "Speed optimization (target: 80+ Lighthouse)",
   "Broken link & error fixes",
   "Contact form repair or install",
   "Security check & basic hardening",
   "Content migration (if changing platform)",
   "2 rounds of revisions",
   "Delivery in 5-10 days",
   "14 days of free fixes after delivery",
   "Full ownership of the code, designs and files",
   "Priority replies from the team",
   "Handover call to walk you through it"
  ],
  "questions": [
   {
    "id": "goal",
    "text": "Tell us about your business and what this project needs to achieve.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "examples",
    "text": "Share your current website (if you have one) and 2 or 3 websites you like, with what you like about them.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "files",
    "text": "Share your logo, text, photos or files (a Google Drive or Dropbox link is fine), or tell us what you need us to create.",
    "type": "text",
    "required": false,
    "options": []
   }
  ],
  "sort": 5
 }
};
