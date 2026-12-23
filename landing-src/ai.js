// AI service pages (24 Dec 2026): AI integration, chatbots, machine learning, AI developers and AI consulting.
// Built by scripts/build-landing.js like the other service pages; their three packages are in lib/service-packages.cjs.
// Case studies only from work-src/projects.json; no invented results or percentages.
const CASES = ['meloforge-ai-music-web3-app', 'ai-skincare-mobile-app'];

module.exports = [
  {
    slug: 'ai-integration-developers', kind: 'service', name: 'AI Integration Developers',
    title: 'Hire AI Integration Developers: Add AI to Your Website, App or CRM | CleverStack',
    description: 'AI integration developers who connect OpenAI, Claude and Gemini to your website, app, CRM and documents, safely and at a fixed price.',
    eyebrow: 'AI Integration', h1: 'Add AI to the website, app and tools you already use',
    sub: 'We connect models like OpenAI, Claude and Gemini to your product and your data, with the guard rails, logging and cost limits a real business needs.',
    price: { from: 0, label: 'Basic package', delivery: '', includes: '' }, cases: CASES,
    intro: [
      'Most businesses do not need a brand new AI product. They need AI inside the things they already run: a website that answers questions, a CRM that writes the first draft of a reply, an app that sorts, summarises or searches. That is integration work, and it is where most of the value is today.',
      'Calling an AI model is easy. Doing it well is not. The model needs the right context from your data, answers need checking before a customer sees them, costs need a ceiling, and personal data must stay where it belongs. We build all of that around the model, so the feature keeps working after the demo.',
      'We work with the major providers, including OpenAI, Anthropic Claude and Google Gemini, and we pick the one that suits your task and budget rather than the one that is fashionable this month.'
    ],
    forWho: ['Businesses that want AI features in an existing website, app or CRM', 'Teams with documents, FAQs or product data that customers keep asking about', 'Founders adding AI to a product roadmap without hiring an AI team', 'Companies that tried an AI tool and need it connected properly'],
    deliverables: [
      ['AI features in your product', 'Summaries, drafting, classification, search and question answering, built into your own screens.'],
      ['Answers from your own data', 'Retrieval over your documents, help centre or database, so answers are grounded in what is true for your business.'],
      ['Guard rails', 'Checks on what goes in and what comes out, with clear fallbacks when the model is unsure.'],
      ['Cost and usage limits', 'Caching, sensible model choices and spending caps, with a dashboard so there are no surprise bills.'],
      ['Privacy by design', 'Personal data kept out of prompts where it is not needed, and providers chosen with your data rules in mind.'],
      ['Handover', 'Documentation and a walkthrough, so your team knows how it works and how to change it.']
    ],
    sections: [
      ['What we connect AI to', ['Websites built on WordPress, Shopify, Next.js or custom code; web and mobile apps; CRMs such as Zoho and HubSpot; help desks; spreadsheets and internal databases; and automation tools like n8n and Make.com. If it has an API, we can usually connect it.', 'We start with one feature that saves real time or wins real customers, measure it, and then add the next one. That keeps cost low and shows value early.']],
      ['How we keep it reliable', ['Every integration has logging, so you can see what was asked and what was answered. We test with real examples from your business before launch, and we set up alerts when something fails or costs jump. When a provider changes a model, we can switch without rebuilding your product.']]
    ],
    faqs: [
      ['How much does it cost to add AI to my website or app?', ''],
      ['Which AI provider should I use?', 'It depends on the task, your budget and your data rules. We often test two providers on your real examples and recommend the one that gives the best answers for the price.'],
      ['Is my data safe?', 'We send the model only what it needs, keep personal data out of prompts where we can, and use provider settings that do not train on your data where they are available. We explain exactly what leaves your systems.'],
      ['Can AI answer questions from our documents?', 'Yes. We index your documents or help centre so the model can find the right passages and answer from them, with links back to the source.'],
      ['What happens when the AI gets something wrong?', 'We design for it: answers are checked, unsure answers hand over to a person, and everything is logged so mistakes can be found and fixed.'],
      ['Do I get a free consultation first?', 'Yes. Every package starts with a free 30-minute consultation, so we can agree the right AI feature and provider before you order.']
    ],
    related: ['chatbot-development', 'ai-developers', 'n8n-automation']
  },
  {
    slug: 'chatbot-development', kind: 'service', name: 'Chatbot Developers',
    title: 'Chatbot Developers: AI Chatbots for Your Website, WhatsApp and Support | CleverStack',
    description: 'AI chatbot development for your website, WhatsApp and help desk: answers from your own content, lead capture and a hand-over to your team.',
    eyebrow: 'Chatbot Development', h1: 'AI chatbots that answer like your best support person',
    sub: 'Chatbots for your website, WhatsApp and help desk that answer from your own content, capture leads and hand over to a real person when they should.',
    price: { from: 0, label: 'Basic package', delivery: '', includes: '' }, cases: CASES,
    intro: [
      'Customers ask the same questions every day: prices, opening hours, delivery times, how to book, whether you can help with their problem. A good chatbot answers those at any hour, in seconds, and lets your team spend their time on the conversations that need a person.',
      'A bad chatbot does the opposite. It guesses, it loops, and it hides the way to a human. We build chatbots that answer from your own content, say when they do not know, and pass the conversation to your team with everything already written down.',
      'We build on modern AI models, connected to your website, WhatsApp, your CRM or your help desk, so leads and tickets land where your team already works.'
    ],
    forWho: ['Businesses that answer the same customer questions every day', 'Online stores that want help with orders, sizing and delivery questions', 'Service businesses that want leads and bookings out of hours', 'Support teams that want first answers handled before a person steps in'],
    deliverables: [
      ['A chatbot trained on your content', 'Your website, FAQs, policies and documents, so answers match what you actually offer.'],
      ['Lead capture', 'Name, email and what they need, sent to your inbox or CRM while the visitor is still interested.'],
      ['Hand-over to a person', 'A clear way to reach your team, with the chat history passed along.'],
      ['Your brand and tone', 'A chat window that looks like your site and replies in your voice.'],
      ['Channels', 'Website chat first; WhatsApp, Messenger or your help desk where the package includes them.'],
      ['Reports', 'What people ask, what the bot answered and where it handed over, so you can keep improving it.']
    ],
    sections: [
      ['What makes a chatbot worth having', ['It answers correctly, quickly and politely, and it knows its limits. We test every chatbot with real questions from your customers before launch and tune it until the answers are right. Questions it cannot answer become a list for you to fill in, so it gets better every week.']],
      ['Built to grow with you', ['Start with website answers and lead capture. Add bookings, order lookups, WhatsApp or several languages when you are ready, without starting again. You own the setup and the content it learns from.']]
    ],
    faqs: [
      ['How much does a chatbot cost?', ''],
      ['Will it make things up?', 'We limit it to your own content, tell it to say when it does not know, and hand over to your team in those cases. Every chat is logged so you can check.'],
      ['Can it work on WhatsApp?', 'Yes. The Standard and Premium packages can connect WhatsApp through an approved provider; the provider may charge its own messaging fees.'],
      ['Can it book appointments or take orders?', 'Yes, by connecting your booking tool, store or CRM. We scope that with you so it does exactly what you need.'],
      ['Does it speak other languages?', 'Modern models handle many languages well. We test the languages you need before launch.'],
      ['Do I get a free consultation first?', 'Yes. Every package starts with a free 30-minute consultation, where we look at your questions and content and agree what the chatbot should do.']
    ],
    related: ['ai-integration-developers', 'n8n-automation', 'zoho-crm-automation']
  },
  {
    slug: 'machine-learning-engineers', kind: 'service', name: 'Machine Learning Engineers',
    title: 'Hire Machine Learning Engineers: Prediction, Classification and Data Models | CleverStack',
    description: 'Machine learning engineers who turn your data into working models: forecasting, classification, recommendations and image analysis, deployed in your app.',
    eyebrow: 'Machine Learning', h1: 'Machine learning that works on your data, not just in a notebook',
    sub: 'Forecasting, classification, recommendations and image analysis, built on your data, tested honestly and deployed where your team and customers use it.',
    price: { from: 0, label: 'Basic package', delivery: '', includes: '' }, cases: CASES,
    intro: [
      'Machine learning helps when you have data and a decision you make again and again: which leads to call first, how much stock to order, which product to recommend, whether a photo shows a problem. A model that learns from your history can make those calls faster and more consistently.',
      'The hard part is not training a model. It is getting clean data, choosing a fair way to measure success, and putting the model somewhere useful, with a way to watch it over time. We do the full job, from the first look at your data to a model running in your app or dashboard.',
      'We are honest about what your data can support. Sometimes a simple rule or a large language model is the better answer, and we will tell you before you spend money on training.'
    ],
    forWho: ['Businesses with sales, customer or operations data they want to learn from', 'Product teams adding recommendations, search or predictions', 'Companies that need image or document analysis', 'Teams with a model in a notebook that never made it to production'],
    deliverables: [
      ['Data review', 'What you have, what is missing and what it can realistically predict.'],
      ['A working model', 'Forecasting, classification, ranking or image analysis, chosen to fit your data.'],
      ['Honest evaluation', 'Tested on data the model has not seen, with results explained in plain words.'],
      ['Deployment', 'An API, a scheduled job or a feature in your app, so the model is actually used.'],
      ['Monitoring', 'Checks that warn you when the data changes and the model needs retraining.'],
      ['Documentation', 'How the model works, how to retrain it and what its limits are.']
    ],
    sections: [
      ['Typical projects', ['Lead and churn scoring for sales teams; demand and stock forecasting for stores; product recommendations; sorting and tagging documents or support tickets; and image analysis on the web or on a phone, like the on-device skin analysis in an app we built.']],
      ['How we work', ['We start with a short data review and a fixed plan. You see the evaluation before anything goes live, and we deploy with monitoring so the model stays useful. You own the model, the code and the data pipeline.']]
    ],
    faqs: [
      ['How much does a machine learning project cost?', ''],
      ['How much data do I need?', 'It depends on the problem. The data review in the Basic package tells you whether your data is enough, and what to collect if it is not.'],
      ['Do you use our data to train other models?', 'No. Your data is used only for your project, and the trained model is yours.'],
      ['Can you improve a model we already have?', 'Yes. We review it, test it fairly and then improve the data, the features or the deployment.'],
      ['Machine learning or a large language model?', 'For predictions from numbers and history, classic machine learning is often cheaper and more accurate. For text, chat and documents, a large language model is often better. We advise on which fits.'],
      ['Do I get a free consultation first?', 'Yes. Every package starts with a free 30-minute consultation, where we talk through your data and the decision you want help with.']
    ],
    related: ['ai-developers', 'ai-integration-developers', 'react-nextjs-development']
  },
  {
    slug: 'ai-developers', kind: 'service', name: 'AI Developers',
    title: 'Hire AI Developers: AI Apps, Agents and Features Built End to End | CleverStack',
    description: 'Hire AI developers to build AI-powered web apps, assistants and agents end to end, with full-stack engineers, honest testing and fixed prices.',
    eyebrow: 'AI Development', h1: 'AI developers who build the whole product, not just the prompt',
    sub: 'AI-powered web apps, assistants and agents built end to end by full-stack engineers: the interface, the backend, the data and the AI, working together.',
    price: { from: 0, label: 'Basic package', delivery: '', includes: '' }, cases: CASES,
    intro: [
      'An AI product is still a product. It needs a clear interface, user accounts, a database, payments, security and hosting, as well as the AI part that makes it special. Many AI projects stall because the team can do one side and not the other.',
      'Our AI developers are full-stack engineers. We build the screens your users see, the backend that keeps their data safe, and the AI features in the middle, from assistants and content tools to agents that take actions in other systems.',
      'We have shipped AI in real products, such as music recommendations with Google Gemini and on-device skin analysis in a mobile app, and we bring the same care to yours.'
    ],
    forWho: ['Founders building an AI-powered SaaS or app', 'Businesses that want an internal AI assistant for their team', 'Teams that want AI agents to handle repeat work across their tools', 'Companies with an AI prototype that needs to become a real product'],
    deliverables: [
      ['AI features or a full AI app', 'From one smart feature to a complete web app with logins, billing and an admin panel.'],
      ['Assistants and agents', 'Assistants that answer from your data, and agents that take approved actions in your tools.'],
      ['Full-stack build', 'Next.js, Node.js and PostgreSQL, or your existing stack.'],
      ['Testing with real examples', 'A test set from your business, so quality is measured and kept.'],
      ['Cost control', 'Model choices, caching and limits that keep running costs predictable.'],
      ['Launch and handover', 'Deployed, documented and explained to your team.']
    ],
    sections: [
      ['From idea to launch', ['We help you choose the first version: the smallest product that proves the idea to real users. Then we build it in short steps, with a demo you can try at each one. You see costs, quality and progress the whole way.']],
      ['Agents, done safely', ['Agents that send emails, update records or place orders need limits. We give them only the access they need, ask for approval on risky steps and log every action, so you stay in control.']]
    ],
    faqs: [
      ['How much does it cost to hire AI developers?', ''],
      ['Can you build an AI agent for our business?', 'Yes. We start with one job the agent does well, with clear limits and approvals, and expand once it has proved itself.'],
      ['Which models do you use?', 'OpenAI, Anthropic Claude, Google Gemini and open-source models, chosen for the task and budget.'],
      ['Who owns the code?', 'You do, once the project is paid in full, including the prompts, the test set and the setup.'],
      ['Can you take over our AI prototype?', 'Yes. We review it, fix what is risky and turn it into a product real users can rely on.'],
      ['Do I get a free consultation first?', 'Yes. Every package starts with a free 30-minute consultation to agree the first version of your AI product before you order.']
    ],
    related: ['ai-integration-developers', 'saas-mvp-development', 'hire-claude-code-developers']
  },
  {
    slug: 'ai-consulting', kind: 'service', name: 'AI Consultant',
    title: 'AI Consultant for Small and Growing Businesses: Strategy, Tools and a Plan | CleverStack',
    description: 'An AI consultant for your business: find where AI saves time and money, choose the right tools, and get a clear plan your team can act on.',
    eyebrow: 'AI Consulting', h1: 'Know exactly where AI will help your business',
    sub: 'An AI consultant who looks at how your business really works, finds where AI saves time or wins customers, and gives you a clear, costed plan.',
    price: { from: 0, label: 'Basic package', delivery: '', includes: '' }, cases: CASES,
    intro: [
      'Everyone is told to use AI. Few people are told where it will actually pay off in their own business, which tools to trust, or what it will cost to run. That is what an AI consultant is for.',
      'We look at your work the way it really happens: the questions customers ask, the tasks your team repeats, the data you already have. Then we show you where AI fits, where it does not, and what to do first.',
      'Because we also build, our advice is practical. Every recommendation comes with a realistic cost, the tools involved and the effort to set it up, and we can build it for you if you want.'
    ],
    forWho: ['Owners and managers who want to use AI but do not know where to start', 'Teams spending hours on repeat writing, sorting or data entry', 'Businesses paying for AI tools nobody uses well', 'Companies that need an AI policy their staff can follow'],
    deliverables: [
      ['A review of how you work', 'Calls with you and your team about the tasks and tools you use every day.'],
      ['Opportunities, ranked', 'Where AI saves the most time or money, ranked by value and effort.'],
      ['Tool advice', 'Which tools to use, which to drop, and what each one costs.'],
      ['A clear plan', 'What to do first, second and third, with costs and timelines.'],
      ['Team guidance', 'Simple rules for using AI safely with customer and company data.'],
      ['Build option', 'Fixed prices to build the top ideas, if you want us to.']
    ],
    sections: [
      ['What you walk away with', ['A short written plan in plain words, not a slide deck full of jargon. It lists the top opportunities, the tools, the costs and the order to do them in, so you can act on it the same week, with us or with your own team.']],
      ['Independent advice', ['We do not resell AI software, so we recommend what suits you, including free and low-cost tools, and we tell you when AI is not the right answer.']]
    ],
    faqs: [
      ['How much does an AI consultant cost?', ''],
      ['Do I need technical staff?', 'No. The plan is written for business owners and managers, and we can do the technical work for you.'],
      ['How long does it take?', 'The Basic package takes a few days. Larger reviews with workshops take two to three weeks.'],
      ['Can you write an AI policy for our staff?', 'Yes. The Standard and Premium packages include simple, practical rules for using AI with customer and company data.'],
      ['What happens after the plan?', 'You can use it yourself, or order the build from us at a fixed price. Either way, the plan is yours.'],
      ['Is the first call free?', 'Yes. Every package starts with a free 30-minute consultation, so you can see how we work before you order anything.']
    ],
    related: ['ai-integration-developers', 'chatbot-development', 'n8n-automation']
  }
];
