// lib/package-seed.js: the packages as they were before the CRM package editor (pricing page cards, 23 Dec 2026).
// Used once, to fill the packages table; after that the CRM is the source of truth.
export default {
 "starter": {
  "name": "Starter Website",
  "amount_minor": 49900,
  "currency": "USD",
  "revisions": 1,
  "days": 7,
  "description": "Perfect for freelancers, startups, and small businesses who need a clean, professional web presence.",
  "features": [
   "Up to 5 pages (Home, About, Services, Contact, etc.)",
   "Mobile-responsive design",
   "SEO foundation (meta tags, headings, alt text)",
   "Contact form with email delivery",
   "Social media links integration",
   "Google Maps embed",
   "1 round of revisions",
   "Basic analytics setup",
   "Delivery in 5-7 days"
  ],
  "questions": [
   {
    "id": "business",
    "text": "Tell us about your business: what you do and who your customers are.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "website",
    "text": "Do you have a website now? Paste the link, or write \"none\".",
    "type": "text",
    "required": false,
    "options": []
   },
   {
    "id": "pages",
    "text": "Which pages do you need?",
    "type": "multi",
    "required": true,
    "options": [
     "Home",
     "About",
     "Services",
     "Contact",
     "Blog",
     "Gallery or portfolio",
     "FAQ",
     "Booking"
    ]
   },
   {
    "id": "examples",
    "text": "Share 2 or 3 websites you like, and what you like about them.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "brand",
    "text": "Do you have a logo and brand colours?",
    "type": "choice",
    "required": true,
    "options": [
     "Yes, I have both",
     "I have a logo only",
     "I need help with branding"
    ]
   },
   {
    "id": "content",
    "text": "Are your text and photos ready?",
    "type": "choice",
    "required": true,
    "options": [
     "Ready",
     "Partly ready",
     "I need help writing content"
    ]
   },
   {
    "id": "extra",
    "text": "Any deadline, or anything else we should know?",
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
   "Up to 10 pages with CMS (WordPress, Wix, or Squarespace)",
   "Custom theme tailored to your brand",
   "Blog setup with categories & tags",
   "Advanced on-page SEO (schema + sitemap)",
   "Google Analytics 4 + Google Search Console",
   "Performance optimization (80+ Lighthouse)",
   "Cookie consent banner (GDPR-ready)",
   "2 rounds of revisions",
   "Editor training video",
   "Delivery in 7-14 days"
  ],
  "questions": [
   {
    "id": "business",
    "text": "Tell us about your business: what you do and who your customers are.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "website",
    "text": "Do you have a website now? Paste the link, or write \"none\".",
    "type": "text",
    "required": false,
    "options": []
   },
   {
    "id": "pages",
    "text": "Which pages do you need?",
    "type": "multi",
    "required": true,
    "options": [
     "Home",
     "About",
     "Services",
     "Contact",
     "Blog",
     "Gallery or portfolio",
     "FAQ",
     "Booking"
    ]
   },
   {
    "id": "examples",
    "text": "Share 2 or 3 websites you like, and what you like about them.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "brand",
    "text": "Do you have a logo and brand colours?",
    "type": "choice",
    "required": true,
    "options": [
     "Yes, I have both",
     "I have a logo only",
     "I need help with branding"
    ]
   },
   {
    "id": "content",
    "text": "Are your text and photos ready?",
    "type": "choice",
    "required": true,
    "options": [
     "Ready",
     "Partly ready",
     "I need help writing content"
    ]
   },
   {
    "id": "cms",
    "text": "Which platform would you like?",
    "type": "choice",
    "required": false,
    "options": [
     "WordPress",
     "Wix",
     "Squarespace",
     "Not sure, please advise"
    ]
   },
   {
    "id": "extra",
    "text": "Any deadline, or anything else we should know?",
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
   "Up to 20 products with categories",
   "Shopify or WooCommerce setup",
   "Cart & secure checkout flow",
   "Payment gateway (Stripe / PayPal / Flutterwave)",
   "Shipping & tax configuration",
   "Product search & filtering",
   "Mobile-optimized storefront",
   "Order management dashboard",
   "2 rounds of revisions",
   "Delivery in 10-18 days"
  ],
  "questions": [
   {
    "id": "business",
    "text": "Tell us about your business: what you do and who your customers are.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "platform",
    "text": "Which platform would you like?",
    "type": "choice",
    "required": true,
    "options": [
     "Shopify",
     "WooCommerce",
     "Not sure, please advise"
    ]
   },
   {
    "id": "products",
    "text": "How many products will you sell?",
    "type": "choice",
    "required": true,
    "options": [
     "Up to 20",
     "20 to 100",
     "More than 100"
    ]
   },
   {
    "id": "payments",
    "text": "Which payment methods and countries do you sell to?",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "examples",
    "text": "Share 2 or 3 websites you like, and what you like about them.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "brand",
    "text": "Do you have a logo and brand colours?",
    "type": "choice",
    "required": true,
    "options": [
     "Yes, I have both",
     "I have a logo only",
     "I need help with branding"
    ]
   },
   {
    "id": "content",
    "text": "Are your text and photos ready?",
    "type": "choice",
    "required": true,
    "options": [
     "Ready",
     "Partly ready",
     "I need help writing content"
    ]
   },
   {
    "id": "extra",
    "text": "Any deadline, or anything else we should know?",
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
   "User authentication & roles (login/signup)",
   "Database design & setup (MySQL / PostgreSQL)",
   "1 third-party API integration",
   "Responsive dashboard UI",
   "Basic admin panel",
   "Data visualization (charts/tables)",
   "Form with validation",
   "3 rounds of revisions",
   "Delivery in 14-28 days"
  ],
  "questions": [
   {
    "id": "app",
    "text": "What should the app do? Describe the main users and features.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "similar",
    "text": "Any apps or websites it should work like?",
    "type": "text",
    "required": false,
    "options": []
   },
   {
    "id": "integrations",
    "text": "Which tools or services must it connect to (payments, CRM, email, APIs)?",
    "type": "text",
    "required": false,
    "options": []
   },
   {
    "id": "users",
    "text": "Who will use it?",
    "type": "multi",
    "required": true,
    "options": [
     "My team",
     "My customers",
     "The public",
     "Admins only"
    ]
   },
   {
    "id": "extra",
    "text": "Any deadline, or anything else we should know?",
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
   "Full technical SEO audit (50+ checkpoints)",
   "Keyword research (20+ keywords)",
   "On-page SEO optimization (up to 10 pages)",
   "Meta descriptions & title tags rewrite",
   "Google Analytics 4 setup",
   "Google Search Console setup",
   "XML sitemap generation",
   "Performance recommendations",
   "1 round of revisions",
   "Delivery in 3-5 days"
  ],
  "questions": [
   {
    "id": "url",
    "text": "Your website address",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "targets",
    "text": "Which services, products and locations do you want to rank for?",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "competitors",
    "text": "Name 2 or 3 competitors you see on Google.",
    "type": "text",
    "required": false,
    "options": []
   },
   {
    "id": "access",
    "text": "Can you give us access to Google Search Console and Analytics?",
    "type": "choice",
    "required": true,
    "options": [
     "Yes",
     "I do not have them yet",
     "I am not sure"
    ]
   },
   {
    "id": "extra",
    "text": "Any deadline, or anything else we should know?",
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
   "Full site audit (performance, mobile, SEO)",
   "Redesign up to 5 existing pages",
   "Mobile responsiveness fixes",
   "Speed optimization (target: 80+ Lighthouse)",
   "Broken link & error fixes",
   "Contact form repair or install",
   "Security check & basic hardening",
   "Content migration (if changing platform)",
   "2 rounds of revisions",
   "Delivery in 5-10 days"
  ],
  "questions": [
   {
    "id": "url",
    "text": "Your current website address",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "problems",
    "text": "What is wrong with it now? What should change?",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "keep",
    "text": "What must we keep (content, pages, features)?",
    "type": "text",
    "required": false,
    "options": []
   },
   {
    "id": "examples",
    "text": "Share 2 or 3 websites you like, and what you like about them.",
    "type": "text",
    "required": true,
    "options": []
   },
   {
    "id": "extra",
    "text": "Any deadline, or anything else we should know?",
    "type": "text",
    "required": false,
    "options": []
   }
  ],
  "sort": 5
 }
};
