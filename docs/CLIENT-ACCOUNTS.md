# Client accounts and orders

Clients get their own account on cleverstack.dev, like a buyer account on Fiverr. Everything they do is saved
to their account: orders, offers, payments, messages and a full activity history.

Built on the `accounts` branch. **Not live yet.**

## What clients can do

| Page | What it does |
|---|---|
| `/signup` | Create an account with email and password, or Google |
| `/login` | Log in (Google button appears once Google is set up) |
| `/forgot-password`, `/reset-password` | Reset a forgotten password by email (link works once, for 1 hour) |
| `/account` | Orders, start a new order, messages, payments, activity, settings |
| `/order?id=N` | One order: pay, send requirements, approve the delivery or ask for a revision, timeline, order chat |

Two ways to start an order:

1. **Buy a package** (Starter $499, Business $999, E-Commerce $1,749, Custom Web App $3,000, SEO $549, Fix & Redesign $799).
   The price comes from the server, so nobody can change it in their browser.
2. **Accept a custom offer** the team sends from `/admin-orders`. The client gets an email with a link
   to sign up (email already filled in) or log in, then accepts and pays.

## How an order moves

```
Offer -> Awaiting payment -> Requirements needed -> In progress -> Delivered -> Completed
                                                        ^              |
                                                        +-- revision --+
```

- Payment uses the existing gateways (Paystack, Flutterwave, Stripe). When a payment is confirmed, the order moves on by itself.
  A payment for the wrong amount does not move the order; it is noted on the timeline for the team to check.
- Revisions are counted. When they are used up, the client is asked to message the team.
- A delivered order completes by itself after 3 days without an answer (the daily job), as on Fiverr.
- Each order gets its own chat, using the existing chat page, as soon as the client sends requirements.

## What the team does

Log in to the CRM at `/admin` as usual, then open **`/admin-orders`**:
- see every order, filter by status, search by email, title or ORD number
- send a custom offer
- mark as started, deliver, post an update or cancel. The client is emailed each time.

Viewers can look but not change anything. Sales and admins can send offers and update orders.

## Security

- Passwords are stored with scrypt, the same way as team passwords. Never in plain text.
- Login sessions last 30 days, in a cookie that page scripts cannot read. Logout and password resets end them.
- Requests from other websites are refused. Sign-up, login and reset requests are rate-limited.
- Past chats and payments with the same email only appear after the client confirms that email.
  This stops someone seeing another person's history by signing up with their address.
- One client can never open another client's order.

## Vercel's 12-function limit (no upgrade needed)

The free Hobby plan allows 12 server functions. To make room without Pro:
- the two scheduled jobs are now one function (`api/cron.js`)
- the uptime check now lives inside `api/pulse.js`

The old addresses (`/api/health`, `/api/cron-daily`, `/api/cron-weekly`) still work through rewrites,
so UptimeRobot and the GitHub uptime check need no change. The site now uses 11 of 12, so there is one spare.

## To switch on Google sign-in (about 10 minutes, free)

1. Go to https://console.cloud.google.com and create a project called **CleverStack**.
2. **APIs & Services -> OAuth consent screen**: External, app name CleverStack, support email, logo,
   authorised domain `cleverstack.dev`. Scopes: email, profile, openid. Publish the app.
3. **Credentials -> Create credentials -> OAuth client ID -> Web application**:
   - Authorised JavaScript origin: `https://cleverstack.dev`
   - Authorised redirect URI: `https://cleverstack.dev/api/account?op=google_cb`
4. Copy the **Client ID** and **Client secret** into Vercel -> Settings -> Environment Variables as
   `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then redeploy. The Google button appears by itself.

## Apple sign-in

Apple requires a paid **Apple Developer Program** membership (USD 99 a year) and a few extra keys.
Not built yet. When you are ready, sign up at https://developer.apple.com/programs and I will add it the same way.

## Across the website (added 22 Dec)

- **Header:** "Book a Call" is now "Sign in" and "Join" on every page (`scripts/apply-account-nav.js`, run after apply-redesign.js). Signed-in clients see a notification bell and an account menu instead (`account-nav.js`). The phone sticky bar says "Join free", or "Your account" when signed in. Calls can still be booked from the page sections.
- **Homepage hero:** "Join CleverStack" and "Sign in".
- **Pricing and services cards:** "Get Started" opens `/account?order=<package>`; visitors who are not signed in are sent to sign up first and brought back to the order.
- **Notifications:** the bell, the Notifications tab and email. Clients hear about every team or system event on their orders, new offers, and team chat messages (verified accounts only). A phone app is "coming soon".
- **Buyer protection:** clients cancel unpaid orders themselves; paid orders have a Resolution Centre (ask to cancel, with a reason). The team approves (cancels the order, client told a refund is coming; issue the refund in the payment provider) or declines with an answer on /admin-orders. Approving refunds: owner and admin accounts only.
- **Late badge** when the expected date passes before delivery; **review link** (the existing /review form) once an order completes.
- **/buyer-protection:** DRAFT policy. It must be approved and checked against the Terms (50% non-refundable deposit) before going live.
- **How the header knows:** a `cs_in=1` cookie (readable, holds nothing secret) is set at sign-in and cleared at sign-out, so visitors who never sign in cost no request. The real session stays in the HttpOnly `cs_client` cookie.

## Chat, leads and client emails (added 23 Dec)

- **Chat needs an account.** Signed-in clients chat straight away (no name or email to type). Visitors type their message, join (or sign in), and the message is sent the moment they are in. The contact form stays for anyone who cannot use chat.
- **Order now / Get a custom offer:** "Get a fixed quote" buttons on service pages order the matching package (by the "From $..." price), open the package picker (pricing and country pages), or, for services priced per project, open the chat with "I would like a custom offer for ..." started.
- **Every sign-up is a lead:** saved in CRM Leads and Clients & Contacts (source "account sign-up") and emailed to the owner. The CRM has an Orders tab (the team Orders page), which now also lists client accounts with an "Offer" shortcut.
- **Lifecycle emails** (`lib/lifecycle.js`, daily job): order reminders (offer waiting, unpaid when card payments are on, requirements, delivery to review, review request) and tips (welcome tips, two no-order nudges, a 30-day check-in). Each goes once; at most 40 a day (Resend free plan is 100 a day). Tips respect the sign-up opt-out, the Settings switch, unsubscribes and bounces. Every email is in the CRM Email Log as `client_...`.
- **Platform updates:** send them as a CRM email campaign; account holders are CRM contacts.

## Packages, requirements, team workflow and speed (added 23 Dec)

- **Packages are edited in the CRM** (/admin-packages, owner and admins): name, price, currency, revisions, delivery days, description, features and the requirement questions (free text, choose one, choose several; required or not). Edits are drafts until **Publish**. Removing hides a package; orders already placed keep their own copy. The pricing, services and homepage cards follow published changes (`packages-live.js`); untouched cards keep their translated text. New packages appear on the pricing grids and in the account's New order tab.
- **Order flow:** ordering creates the order chat at once (for payment links). The team: Message the client (chat, notification and email), Mark as paid, Skip requirements and start, Deliver with files (up to 10, 4 MB each, downloaded from the order page), Post an update, Cancel. Requirements answered on the order page start the work and land in the order chat. Completion shows a 5-star prompt that opens the review form.
- **Client panel:** click a client in the Orders page's account list: details, orders, chats, activity, notifications and reminder emails. The Orders page refreshes itself every 15 s; the client's order page every 20 s, the account page every 30 s.
- **Names:** the owner login shows to clients as "Henry"; team members show their own names ("... at CleverStack" in notifications).
- **Speed:** pages open from the last copy at once and refresh in the background; actions answer with the whole order (no second request); links are fetched when the pointer rests on them (speculation rules, not on CRM pages); database setup runs once per schema version (`migrateOnce` in lib/db.js; raise a module's version after changing its tables); `op=config` is cached at the edge for 30 s.

## Before going live

- [ ] Look through every page on the preview link.
- [ ] Decide where the pricing page "Get Started" buttons go (today: contact; could be `/account?order=starter` and so on).
- [ ] Decide whether to add a **Log in** link to the header.
- [ ] Optional: set up Google sign-in (above).
- [ ] Payments need the gateway keys in Vercel, the same as for `/pay`.
