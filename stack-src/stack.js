// Source for /tech-stack and the "Skills & Tools" summary on /about, built by scripts/build-stack.js.
// groups: [title, [items]]. why: [tool, best for, why we choose it]. Keep claims honest: what each tool is good at, not hype.
module.exports = [
  {
    id: 'web',
    label: 'Websites & web apps',
    short: 'Websites',
    icon: 'layout',
    intro: 'Business websites, online stores, portals, dashboards and SaaS products, from the page a visitor sees to the database behind it.',
    highlights: ['React', 'Next.js', 'Laravel', 'Node.js', 'Django', 'PostgreSQL'],
    groups: [
      ['Languages', ['JavaScript', 'TypeScript', 'HTML & CSS', 'PHP', 'Python', 'Go', 'Rust', 'Java', 'Kotlin', 'C#', 'ASP.NET', 'Ruby', 'C and C++', 'Dart', 'Swift', 'Objective-C', 'Bash', 'PowerShell', 'Perl', 'MATLAB']],
      ['Frontend frameworks', ['React', 'Next.js', 'Vue.js', 'Nuxt.js', 'Angular', 'Preact', 'Tailwind CSS', 'shadcn/ui', 'Bootstrap', 'Semantic UI', 'jQuery', 'Ember.js', 'Three.js', 'Blazor', 'Flutter Web', 'React Native', 'WPF', 'PyQt', 'JavaFX']],
      ['Backend frameworks', ['Node.js', 'Express.js', 'NestJS', 'Fastify', 'Koa', 'AdonisJS', 'Meteor.js', 'Next.js', 'Laravel', 'CakePHP', 'CodeIgniter', 'Django', 'Django REST framework', 'FastAPI', 'Flask', 'Gin', 'Spring', 'Spring Boot', 'ASP.NET Core', '.NET Framework', 'Ruby on Rails', 'Strapi', 'Cloudflare Workers (Wrangler)']],
      ['Databases, CMS & backend services', ['PostgreSQL', 'MySQL', 'MongoDB', 'Supabase', 'Firebase', 'Sanity', 'Contentful', 'Strapi']],
      ['Platforms & commerce', ['WordPress', 'WooCommerce', 'Shopify', 'Wix', 'Squarespace']],
      ['What we are good at', ['Algorithms & data structures', 'Debugging', 'Localization', 'Performance', 'Security', 'Operating systems', 'Design', 'Databases', 'Source control', 'Testing procedures']],
      ['Older frameworks we maintain and migrate from', ['AngularJS', 'Backbone.js']]
    ],
    why: [
      ['React and Next.js', 'Marketing sites, SaaS products, dashboards', 'Pages can be rendered on the server, so they load fast and Google can read them. React has the largest ecosystem of tested components, which keeps builds quicker and easier to hire for later.'],
      ['Laravel and PHP', 'Business systems, portals, bookings, admin panels', 'Mature, secure defaults and very fast to build data-heavy features like logins, roles and forms. Runs on low-cost hosting and fits naturally alongside WordPress.'],
      ['Node.js, NestJS and Express', 'Real-time apps, chat, APIs', 'One language, JavaScript or TypeScript, across the browser and the server. Handles many live connections well, which suits chat, notifications and live dashboards.'],
      ['Python: Django, FastAPI and Flask', 'Data-heavy products and anything with AI', 'Python is where the AI and data tools live. Django gives a complete, secure admin out of the box; FastAPI builds fast, well-documented APIs with built-in validation.'],
      ['Go and Rust', 'High-traffic APIs and background services', 'Compiled, fast and light on memory, so they handle heavy load on smaller servers. We reach for them when performance and running costs really matter.'],
      ['Cloudflare Workers', 'Global apps that must be fast everywhere', 'Code runs close to each visitor around the world with almost no start-up delay and low running costs. We used it for the Killer Pool UK platform.'],
      ['Supabase and Firebase', 'MVPs and apps that need to launch quickly', 'Logins, database, file storage and real-time updates are ready on day one, so the budget goes on your features instead of plumbing.'],
      ['PostgreSQL, MySQL and MongoDB', 'Storing your data safely', 'PostgreSQL and MySQL keep related data consistent (orders, invoices, users). MongoDB suits flexible data that changes shape often. We pick per project, not per habit.'],
      ['WordPress, Shopify, Wix and Squarespace', 'Sites the owner edits, online stores', 'You can update content yourself without a developer. Shopify handles payments, security and hosting for stores, so you can focus on selling.']
    ]
  },
  {
    id: 'mobile',
    label: 'Mobile apps',
    short: 'Mobile apps',
    icon: 'phone',
    intro: 'iPhone and Android apps for customers, staff and partners, built natively or from one shared codebase, then published to the App Store and Google Play.',
    highlights: ['Flutter', 'React Native', 'Swift', 'Kotlin', 'Expo', 'Firebase'],
    groups: [
      ['Languages', ['Dart', 'Swift', 'Kotlin', 'Java', 'Objective-C', 'JavaScript', 'TypeScript', 'C', 'Python', 'PHP', 'Ruby', 'HTML & CSS']],
      ['Frameworks', ['Flutter', 'React Native', 'SwiftUI', 'Jetpack Compose', 'Compose Multiplatform', '.NET MAUI', 'Ionic', 'Cordova', 'NativeScript', 'Kivy', 'BeeWare', 'Angular', 'Laravel', 'Node.js']],
      ['Tools & app builders', ['Xcode', 'Android Studio', 'Expo', 'Firebase', 'FlutterFlow', 'Unity', 'Bubble', 'Adalo', 'Glide', 'AppSheet', 'Power Apps', 'Thunkable', 'Kodular', 'MIT App Inventor', 'GoodBarber', 'BuildFire', 'Bravo Studio', 'Passion.io']],
      ['Apps we build', ['Chat', 'Dating', 'Delivery', 'Taxi', 'Booking', 'Restaurant', 'Shopping & e-commerce', 'Streaming', 'Music', 'Finance', 'Trading', 'Social networking', 'Entertainment', 'Medical', 'Health & fitness', 'Kids', 'Education', 'Maps & navigation', 'Travel', 'Real estate', 'News', 'Lifestyle', 'Productivity tools', 'IoT', 'AR', 'VPN', 'Trivia', 'Games', 'Custom apps']],
      ['What we are good at', ['Cross-browser and cross-device compatibility', 'Localization', 'Performance', 'Security', 'Design', 'Ads & monetization', 'Data storage', 'Firebase', 'Analytics', 'Release management', 'Widgets', 'Instant Apps and App Clips', 'API integration', 'OS version compatibility']],
      ['Older platforms we maintain and migrate from', ['Xamarin', 'PhoneGap', 'Appcelerator Titanium', 'AppGyver']]
    ],
    why: [
      ['Flutter', 'Most apps that need iPhone and Android', 'One codebase for both stores with the same look on every phone and smooth, near-native performance. Usually the best balance of cost, speed and quality.'],
      ['React Native and Expo', 'Products that also have a React website', 'Shares code and skills with your web app. Expo speeds up builds and lets us ship small fixes without waiting for app store review.'],
      ['Swift, SwiftUI, Kotlin and Jetpack Compose', 'Apps that need the very best performance or the newest phone features', 'Fully native code gets new iOS and Android features first: widgets, App Clips and Instant Apps, deep camera, Bluetooth and health integrations.'],
      ['Ionic, Capacitor and Cordova', 'Turning an existing web app into a store app', 'Reuses the web code you already paid for, so a store presence costs far less. Best for content and form-based apps rather than heavy graphics.'],
      ['FlutterFlow, Bubble, Glide, AppSheet and Power Apps', 'Prototypes and internal staff tools', 'Gets a working app in front of users quickly and cheaply. We tell you honestly when an app will outgrow a builder, and plan the move to code before it hurts.'],
      ['Firebase', 'Logins, push notifications, analytics and crash reports', 'Google-backed services that every mobile app needs, ready to use, with a generous free tier for new apps.']
    ]
  },
  {
    id: 'desktop',
    label: 'Desktop apps',
    short: 'Desktop apps',
    icon: 'window',
    intro: 'Windows, macOS and Linux software: business tools, internal systems, hardware and data utilities, trading tools and automation scripts.',
    highlights: ['Electron', 'Tauri', '.NET / WPF', 'Qt', 'Python', 'C#'],
    groups: [
      ['Languages', ['C#', 'C and C++', 'Python', 'Java', 'Kotlin', 'Go', 'Rust', 'JavaScript', 'TypeScript', 'Dart', 'Swift', 'Objective-C', 'Scala', 'Delphi', 'VB', 'VBA', 'Lua', 'PHP', 'Perl', 'Ruby', 'Bash', 'PowerShell', 'AutoHotkey', 'MATLAB', 'Assembly', 'Apex', 'Solidity', 'MQL5', 'Pine Script', 'ASP.NET', 'HTML & CSS']],
      ['Desktop frameworks', ['Electron', 'Tauri', 'NW.js', 'Neutralino.js', 'Qt', 'PyQt', 'GTK', 'GTKSharp', 'WPF', 'WinForms', '.NET MAUI', 'Avalonia', 'Uno Platform', 'JavaFX', 'Flutter for desktop', 'React Native for Windows and Web', 'Kivy', 'Tkinter', 'wxWidgets', 'Ultimate++']],
      ['Interface frameworks', ['React.js', 'Next.js', 'Vue.js', 'Nuxt.js', 'Angular', 'Svelte', 'SvelteKit', 'Preact', 'Alpine.js', 'Quasar', 'Vaadin', 'SAPUI5', 'Blazor', 'Tailwind CSS', 'Material UI', 'shadcn/ui', 'Bootstrap', 'Foundation', 'Semantic UI', 'jQuery', 'Ember.js', 'Flutter', 'React Native', 'WPF', 'WinForms', 'Qt', 'PyQt', 'JavaFX', 'Tkinter']],
      ['Backend frameworks', ['Node.js', 'Express.js', 'NestJS', 'Fastify', 'Koa', 'AdonisJS', 'Meteor.js', 'Next.js', 'Django', 'FastAPI', 'Flask', 'Laravel', 'CakePHP', 'CodeIgniter', 'Yii2', 'Spring', 'Quarkus', 'Ktor', 'Gin', 'Actix Web', 'Strapi', '.NET Framework']],
      ['What we are good at', ['Algorithms & data structures', 'Debugging', 'Localization', 'Performance', 'Security', 'Operating systems', 'Design', 'Databases', 'Source control', 'Testing procedures']],
      ['Older frameworks we maintain and migrate from', ['AngularJS', 'Backbone.js']]
    ],
    why: [
      ['Electron', 'Cross-platform apps built quickly with web technology', 'The same proven approach behind apps like VS Code and Slack. Fast to build and easy to update, ideal when you already have a web app.'],
      ['Tauri', 'Lightweight cross-platform apps', 'A Rust core with a web interface gives much smaller installers and lower memory use than Electron, which matters on older office PCs.'],
      ['.NET: WPF, WinForms, MAUI and Avalonia', 'Windows business software', 'The natural fit for Windows, Microsoft Office and enterprise systems. Avalonia and MAUI take the same skills to macOS and Linux.'],
      ['Qt and PyQt', 'Engineering, hardware and data tools', 'Native speed with C++, or quick development with Python, on Windows, macOS and Linux. Strong for apps that talk to devices or crunch large data.'],
      ['Python, PowerShell, AutoHotkey and VBA', 'Small tools that save hours every week', 'Automates repetitive work in Windows, Excel and other office software without buying new systems.'],
      ['MQL5, Pine Script and Solidity', 'Trading and blockchain tools', 'MQL5 builds MetaTrader expert advisors, Pine Script builds TradingView indicators and Solidity builds smart contracts. We build tools; we never give financial advice.']
    ]
  },
  {
    id: 'ai',
    label: 'AI integration',
    short: 'AI',
    icon: 'spark',
    intro: 'Chat assistants, voice agents, document search, image tools, vision systems and custom models, added to new or existing software.',
    highlights: ['GPT', 'Claude', 'Gemini', 'Llama', 'LangChain', 'PyTorch'],
    groups: [
      ['Language models', ['GPT (OpenAI)', 'Claude (Anthropic)', 'Gemini (Google)', 'Grok (xAI)', 'Llama (Meta)', 'DeepSeek', 'Falcon', 'MPT', 'BLOOM', 'FastChat', 'BERT', 'RoBERTa']],
      ['Image and vision models', ['DALL-E', 'Stable Diffusion', 'YOLO', 'Variational autoencoders (VAEs)', 'Generative adversarial networks (GANs)']],
      ['Frameworks', ['PyTorch', 'TensorFlow', 'LangChain']],
      ['AI agents and automation', ['Retell AI', 'Relevance AI', 'Zapier', 'n8n', 'Make.com']],
      ['AI technology', ['Machine learning (supervised, unsupervised, reinforcement)', 'Deep learning (neural networks, GANs)', 'Natural language processing (NLP)', 'Computer vision (object detection, image recognition)', 'Reinforcement learning (decision-making systems)', 'Algorithm development and optimization', 'Feature engineering and data processing', 'AI ethics and bias mitigation']]
    ],
    why: [
      ['GPT, Claude and Gemini', 'Assistants, writing, summaries and reasoning', 'The strongest hosted models, ready to use through an API. We compare them on your real tasks and costs, and can switch between them so you are never locked to one provider.'],
      ['Llama, DeepSeek and other open models', 'Private data and predictable costs', 'Open models can run on your own servers, so sensitive data never leaves your control and you are not paying per message at high volume.'],
      ['LangChain', 'AI that answers from your own documents and systems', 'Connects models to your files, databases and tools (often called RAG), so answers are based on your information rather than guesses.'],
      ['PyTorch and TensorFlow', 'Custom and fine-tuned models', 'When off-the-shelf AI is not accurate enough for your data, these are the standard tools for training and fine-tuning your own model.'],
      ['YOLO', 'Camera and video analysis', 'Detects and counts objects in real time, even on small devices: stock on shelves, vehicles, safety equipment, defects on a production line.'],
      ['BERT and RoBERTa', 'Sorting and searching large amounts of text', 'Small, fast models that classify, tag and search text cheaply at scale, such as routing support tickets or reading reviews.'],
      ['Retell AI, Relevance AI, Zapier and n8n', 'Voice agents and AI workflows', 'Phone agents that answer and book calls, and AI steps inside your business workflows, without building every part from scratch.']
    ]
  },
  {
    id: 'games',
    label: 'Game development',
    short: 'Games',
    icon: 'rocket',
    isNew: true,
    intro: 'We are expanding into games: browser and mobile games, party and pub games on a TV, educational games and multiplayer experiences.',
    highlights: ['Unity', 'Godot', 'Unreal Engine', 'Phaser', 'Three.js', 'C#'],
    groups: [
      ['Engines', ['Unity', 'Unreal Engine', 'Godot', 'GameMaker', 'Defold', 'Cocos Creator']],
      ['Web game frameworks', ['Phaser', 'Three.js', 'Babylon.js', 'PlayCanvas', 'PixiJS']],
      ['Languages', ['C#', 'C++', 'GDScript', 'Lua', 'JavaScript', 'TypeScript', 'Python']],
      ['Platforms', ['Web browsers', 'iOS', 'Android', 'Windows', 'macOS', 'Linux', 'Steam', 'Smart TV and big-screen displays']],
      ['Games we build', ['Casual and puzzle', 'Arcade', 'Trivia and quiz', 'Party and pub games', 'Card and board', 'Idle and simulation', 'Educational', 'Multiplayer', 'AR games']],
      ['What we are good at', ['Gameplay programming', 'Real-time multiplayer', 'Accounts and leaderboards', 'In-app purchases and ads', 'Performance on low-end devices', 'Analytics', 'Store release']]
    ],
    why: [
      ['Unity', 'Mobile and cross-platform 2D and 3D games', 'Publishes to phones, PCs, consoles and the web from one project, with ready-made ad, purchase and analytics tools for mobile games.'],
      ['Godot', 'Indie, 2D and lightweight 3D games', 'Free and open source with no royalties, small builds and a fast workflow, so more of the budget goes into the game itself.'],
      ['Unreal Engine', 'High-end 3D visuals', 'Top-tier graphics and lighting for games and interactive 3D experiences where looks matter most.'],
      ['Phaser, Three.js and Babylon.js', 'Browser games and interactive campaigns', 'Play instantly from a link with nothing to install, which is ideal for marketing games, quizzes and TV-screen games. Our Killer Pool UK platform already runs a live pub game in the browser on venue TVs.']
    ]
  },
  {
    id: 'cloud',
    label: 'Cloud, code & deployment',
    short: 'Cloud & DevOps',
    icon: 'server',
    intro: 'Where your code lives, how it reaches your customers, and the servers, domains and pipelines that keep it fast, safe and online.',
    highlights: ['GitHub', 'Docker', 'Kubernetes', 'Vercel', 'AWS', 'Azure'],
    groups: [
      ['Code storage & collaboration', ['GitHub', 'GitLab', 'Git']],
      ['Automated testing & release (CI/CD)', ['GitHub Actions', 'GitLab CI/CD']],
      ['Containers & orchestration', ['Docker', 'Docker Compose', 'Kubernetes']],
      ['Hosting & deployment platforms', ['Vercel', 'Netlify', 'Railway', 'Coolify', 'Cloudflare Pages', 'Cloudflare Workers']],
      ['Cloud providers', ['Amazon Web Services (AWS)', 'Microsoft Azure', 'Oracle Cloud']],
      ['Domains, DNS & email', ['Domain registration and transfers', 'DNS setup', 'Cloudflare DNS', 'SSL/TLS certificates', 'CDN and caching', 'Email records (SPF, DKIM, DMARC)', 'Redirects and subdomains']],
      ['What we set up for you', ['Preview links for every change', 'Staging environments', 'Automatic backups', 'Uptime monitoring and alerts', 'Secrets and environment variables', 'One-click rollbacks', 'Zero-downtime releases', 'Access control for your team']]
    ],
    why: [
      ['GitHub and GitLab', 'Keeping your code safe and owned by you', 'Every change is saved with a full history, so nothing is lost and any mistake can be undone. The repository sits in your account, so you own the code, not us.'],
      ['GitHub Actions and GitLab CI/CD', 'Making sure broken code never goes live', 'Tests and checks run automatically on every change before it is released. This website is released the same way: nothing reaches the live site unless the checks pass.'],
      ['Docker', 'Apps that run the same everywhere', 'Packages the app with everything it needs, so it behaves the same on a laptop, a test server and production. That removes a whole class of "it worked on my machine" problems and makes moving hosts easy.'],
      ['Kubernetes', 'Large apps with heavy or changing traffic', 'Runs many containers, restarts anything that fails and adds capacity when traffic rises. It is powerful but complex, so we only recommend it when the scale truly needs it.'],
      ['Vercel and Netlify', 'Fast websites and Next.js apps', 'Global hosting with a private preview link for every change, so you can review updates before they go live. This website runs on Vercel.'],
      ['Railway and Coolify', 'Simple servers, databases and background jobs', 'Railway gets a backend and database online in minutes. Coolify does the same on a server you own, which can cut monthly hosting bills for growing apps.'],
      ['AWS, Microsoft Azure and Oracle Cloud', 'Enterprise scale, compliance and data location', 'The widest choice of services and regions, with the security certifications larger clients ask for. Azure fits companies already on Microsoft 365; Oracle Cloud suits Oracle databases and cost-focused compute.'],
      ['DNS, SSL and email setup', 'Keeping your site and email working', 'Small mistakes here take websites offline or send your emails to spam. We set up domains, certificates, redirects and email records properly and document them for you.']
    ]
  }
];
