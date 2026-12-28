export const config = { runtime: 'nodejs' };

// api/account.js — client accounts (login.html, signup.html, account.html, order.html). See lib/accounts.js.
// Function 11 of 12 on Vercel's Hobby plan (api/cron.js holds both scheduled jobs to make room).
//
//   GET  ?op=config                        -> { google, packages } (which sign-in buttons to show; the pricing packages)
//   GET  ?op=me                            -> the signed-in client: profile, orders, chats, payments, activity
//   GET  ?op=order&id=ID                   -> one order with its timeline (only the client's own)
//   GET  ?op=google[&next=/path]           -> starts Google sign-in;  GET ?op=google_cb -> Google returns here
//   POST { op: 'signup', email, password, name, company?, country? }
//   POST { op: 'login', email, password }  |  { op: 'logout' }
//   POST { op: 'verify', token }           |  { op: 'resend_verify' }
//   POST { op: 'forgot', email }           |  { op: 'reset', token, password }
//   POST { op: 'profile', name, company, country }  |  { op: 'password', current, next }
//   POST { op: 'order_package', package, notes }    -> { order }      (buy a package from the pricing page)
//   POST { op: 'order_pay', id }                    -> { url }        (checkout on the payment gateway)
//   POST { op: 'order_action', id, action, note }   -> { order }      accept | decline | requirements | approve | revision
//
// The session lives in an HttpOnly, Secure, SameSite=Lax cookie (cs_client). POSTs must be JSON from this website.

import crypto from 'node:crypto';
import { getClient, saveSubmission } from '../lib/db.js';
import { linkSubmissionToContact } from '../lib/contacts.js';
import * as A from '../lib/accounts.js';
import { createPayment, money, options as payOptions } from '../lib/payments.js';
import { createConversation, linkFor, addMessage, getFile } from '../lib/messages.js';
import { publicPackages } from '../lib/packages.js';
import { clevyOn, clevyReply, emailIn, firstLead } from '../lib/clevy.js';
import { sendResendEmail, ownerEmail, siteUrl, esc, emailShell } from '../lib/email.js';
import { rateLimit } from '../lib/rate-limit.js';
import { withMonitor, reportError } from '../lib/monitor.js';

const COOKIE = 'cs_client';
const STATE_COOKIE = 'cs_gstate';
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const cookieOf = (req, name) => { const m = String(req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)')); return m ? decodeURIComponent(m[1]) : ''; };
// cs_in=1 is only a hint for the header script (account-nav.js) that a session may exist, so visitors who never signed in
// cost no request. It carries nothing secret; the real session is the HttpOnly cs_client cookie.
const HINT = 'cs_in';
const sessionCookies = (s) => [COOKIE + '=' + encodeURIComponent(s.token) + '; Path=/; Max-Age=' + s.maxAge + '; HttpOnly; Secure; SameSite=Lax', HINT + '=1; Path=/; Max-Age=' + s.maxAge + '; Secure; SameSite=Lax'];
const setSession = (res, s) => res.setHeader('Set-Cookie', sessionCookies(s));
const clearSession = (res) => res.setHeader('Set-Cookie', [COOKIE + '=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax', HINT + '=; Path=/; Max-Age=0; Secure; SameSite=Lax']);
const googleOn = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const safeNext = (n) => (/^\/[A-Za-z0-9/_\-?=&.#]*$/.test(String(n || '')) && !String(n).startsWith('//') ? String(n) : '/account');

async function limited(req, res, key, limit, windowMs) {
  const rl = await rateLimit(req, { limit, windowMs, key });
  if (rl.allowed) return false;
  if (rl.retryAfter) res.setHeader('Retry-After', String(rl.retryAfter));
  res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
  return true;
}

// POSTs must come from this site (the cookie is SameSite=Lax; this blocks forms posted from other sites too)
function sameSite(req) {
  const origin = String(req.headers.origin || '');
  if (!origin) return true; // same-origin fetches from some browsers, and server-to-server tests
  try {
    const h = new URL(origin).hostname.replace(/^www\./, '');
    const own = new URL(siteUrl()).hostname.replace(/^www\./, '');
    return h === own || h === 'localhost' || h === '127.0.0.1' || h.endsWith('.vercel.app');
  } catch (e) { return false; }
}

// ---------- emails ----------
const button = (href, text) => '<p style="margin:22px 0"><a href="' + href + '" style="background:#4F46E5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">' + text + '</a></p>';
async function mail(to, subject, html) {
  if (!process.env.RESEND_API_KEY) return;
  try { const r = await sendResendEmail({ to, subject, html: emailShell(html) }); if (!r.ok) console.error('account email failed:', r.error); }
  catch (e) { console.error('account email failed:', e.message); }
}
const verifyMail = (u, token) => mail(u.email, 'Confirm your email for CleverStack',
  '<h2 style="margin:0 0 12px">Confirm your email</h2><p>Hi ' + esc(u.name || 'there') + ', please confirm this is your email address. It keeps your account safe and shows any past chats and payments with us in your account.</p>' +
  button(siteUrl() + '/account?verify=' + encodeURIComponent(token), 'Confirm my email') + '<p style="color:#6b7280;font-size:13px">The link works for 48 hours. If you did not create a CleverStack account, ignore this email.</p>');
const resetMail = (u, token) => mail(u.email, 'Reset your CleverStack password',
  '<h2 style="margin:0 0 12px">Reset your password</h2><p>Hi ' + esc(u.name || 'there') + ', use the button below to choose a new password.</p>' +
  button(siteUrl() + '/reset-password?t=' + encodeURIComponent(token), 'Choose a new password') + '<p style="color:#6b7280;font-size:13px">The link works for 1 hour and only once. If you did not ask for this, ignore this email; your password stays the same.</p>');
const orderLink = (o) => siteUrl() + '/order?id=' + o.id;
// every new account is a lead in the CRM (Leads and Clients & Contacts) and an email to the owner
async function newLead(u, how) {
  try {
    const id = await saveSubmission({ name: u.name || u.email, email: u.email, company: u.company || '', country: u.country || '', message: 'Created a CleverStack account (' + how + ').', source: 'account sign-up' });
    await linkSubmissionToContact(id, { name: u.name || u.email, email: u.email, company: u.company || '', country: u.country || '', source: 'account sign-up' });
  } catch (e) { console.error('sign-up lead not saved:', e.message); }
  await mail(ownerEmail(), 'New account: ' + (u.name || u.email), '<h2 style="margin:0 0 12px">New CleverStack account</h2><p><b>' + esc(u.name || '') + '</b> (' + esc(u.email) + ')' +
    (u.company ? ', ' + esc(u.company) : '') + (u.country ? ', ' + esc(u.country) : '') + ' signed up with ' + esc(how) + '.</p><p>They are in the CRM under Leads. Their orders and messages appear there as they start.</p>' +
    button(siteUrl() + '/admin#orders', 'Open Orders in the CRM'));
}

// everything the order page shows, in one answer (actions return it too, so the page never waits for a second request)
async function orderView(o) {
  const [events, chat] = await Promise.all([A.orderEvents(o.id), o.conversation_id ? linkFor(o.conversation_id, siteUrl()) : null]);
  return { order: publicOrder(o), events, chat };
}
// the order's own chat in the CRM Inbox: created with the order, so the team can send a payment link or questions at once
async function orderChat(user, o, firstMessage) {
  if (o.conversation_id) return o.conversation_id;
  try {
    const c = await createConversation({ name: user.name || user.email, email: user.email, subject: o.number + ': ' + o.title, firstMessage, firstSender: 'client' });
    await A.setConversation(o.id, c.conversation.id);
    return c.conversation.id;
  } catch (e) { console.error('order chat not created:', e.message); return null; }
}

async function notifyOwner(o, what) {
  await mail(ownerEmail(), o.number + ': ' + what, '<h2 style="margin:0 0 12px">' + esc(o.number + ': ' + what) + '</h2><p>' + esc(o.title) + ' for ' + esc(o.email) + ' (' + esc(money(o.amount_minor, o.currency)) + ').</p><p>Open the CRM to reply.</p>');
}

// ---------- what the account page shows ----------
async function history(user) {
  if (!user.email_verified) return { chats: [], payments: [] };
  const db = getClient();
  let chats = [], payments = [];
  try {
    const r = await db.execute({ sql: 'SELECT id, subject, status, last_message_at, unread_client FROM conversations WHERE client_email = ? ORDER BY last_message_at DESC LIMIT 50', args: [user.email] });
    for (const c of r.rows) chats.push({ id: Number(c.id), subject: c.subject, status: c.status, last_message_at: c.last_message_at, unread: Number(c.unread_client) || 0, link: await linkFor(Number(c.id), siteUrl()) });
  } catch (e) { if (!/no such table/i.test(e.message)) throw e; }
  try {
    const r = await db.execute({ sql: "SELECT reference, invoice, amount_minor, currency, status, created_at, paid_at FROM payments WHERE email = ? AND status IN ('paid', 'review') ORDER BY id DESC LIMIT 50", args: [user.email] });
    payments = r.rows.map((p) => ({ reference: p.reference, invoice: p.invoice, amount: money(Number(p.amount_minor), p.currency), status: p.status, at: p.paid_at || p.created_at }));
  } catch (e) { if (!/no such table/i.test(e.message)) throw e; }
  return { chats, payments };
}
const publicOrder = (o) => ({ ...o, amount: money(o.amount_minor, o.currency), email: undefined, created_by: undefined, review_token: undefined, reminder_at: undefined, reminder_note: undefined,
  review_link: o.review_token ? siteUrl() + '/review?t=' + encodeURIComponent(o.review_token) : null });

// ---------- Google sign-in (OAuth 2.0 authorization code flow) ----------
const redirectUri = () => siteUrl() + '/api/account?op=google_cb';
function googleStart(req, res, q) {
  if (!googleOn()) return res.status(404).json({ error: 'Google sign-in is not switched on yet.' });
  const state = crypto.randomBytes(24).toString('base64url');
  const next = safeNext(q.get('next'));
  res.setHeader('Set-Cookie', STATE_COOKIE + '=' + encodeURIComponent(state + '|' + next) + '; Path=/api/account; Max-Age=600; HttpOnly; Secure; SameSite=Lax');
  const p = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
  res.setHeader('Location', 'https://accounts.google.com/o/oauth2/v2/auth?' + p.toString());
  return res.status(302).end();
}
async function googleCallback(req, res, q) {
  const back = (msg) => { res.setHeader('Location', '/login?error=' + encodeURIComponent(msg)); return res.status(302).end(); };
  if (!googleOn()) return back('Google sign-in is not switched on yet.');
  const [state, next] = cookieOf(req, STATE_COOKIE).split('|');
  if (!state || state !== q.get('state') || !q.get('code')) return back('Google sign-in did not finish. Please try again.');
  try {
    const t = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({ code: q.get('code'), client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri(), grant_type: 'authorization_code' }) });
    const tj = await t.json().catch(() => ({}));
    if (!t.ok || !tj.id_token) return back('Google sign-in did not finish. Please try again.');
    // Google checks the token's signature and expiry for us; we check it was issued to this website
    const v = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(tj.id_token), { signal: AbortSignal.timeout(8000) });
    const info = await v.json().catch(() => ({}));
    if (!v.ok || info.aud !== process.env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(info.iss)) return back('Google sign-in could not be checked. Please try again.');
    if (String(info.email_verified) !== 'true') return back('Your Google email is not verified.');
    const user = await A.googleSignIn({ sub: info.sub, email: info.email, name: info.name });
    if (!user) return back('This account cannot sign in. Please contact us.');
    if (user.created) await newLead(user, 'Google');
    const s = await A.newSession(user.id, req.headers['user-agent']);
    res.setHeader('Set-Cookie', [...sessionCookies(s), STATE_COOKIE + '=; Path=/api/account; Max-Age=0; HttpOnly; Secure; SameSite=Lax']);
    res.setHeader('Location', safeNext(next));
    return res.status(302).end();
  } catch (err) {
    await reportError(err, { where: 'account: google sign-in' });
    return back('Google sign-in is not available right now. Please use email and password.');
  }
}

// ---------- handler ----------
async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, private');
  if (!process.env.TURSO_DATABASE_URL) return res.status(503).json({ error: 'Accounts are not available right now.' });
  const q = new URL(req.url || '/', 'http://x').searchParams;
  const token = cookieOf(req, COOKIE);

  if (req.method === 'GET') {
    const op = q.get('op');
    if (op === 'config') {
      // the same for everyone, so the CDN keeps it for 30 s: the pricing pages and the account page load it instantly
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=300');
      // ?svc=<page> gives that service page's three packages; ?pkg=<key> adds one package (the account page's "order=")
      const clean = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
      const pk = await publicPackages({ svc: clean(q.get('svc')), pkg: clean(q.get('pkg')) });
      return res.status(200).json({ google: googleOn(), pay_ready: payOptions().ready, clevy: clevyOn(), packages: pk.map((p) => ({ key: p.key, name: p.name, amount: money(p.amount_minor, p.currency), amount_minor: p.amount_minor,
        currency: p.currency, revisions: p.revisions, days: p.days, description: p.description, features: p.features, edited: p.edited, service: p.service || '', tier: p.tier || '' })) });
    }
    if (op === 'google') return googleStart(req, res, q);
    if (op === 'google_cb') return googleCallback(req, res, q);
    const user = await A.sessionUser(token);
    if (!user) { if (op === 'nav') clearSession(res); return res.status(401).json({ error: 'Please log in.' }); }
    // the header (account-nav.js): who is signed in and how many unread notifications
    if (op === 'nav') return res.status(200).json({ user: { name: user.name, email: user.email }, unread: await A.unreadCount(user.id) });
    if (op === 'notifications') return res.status(200).json({ notifications: await A.notifications(user.id, q.get('limit')), unread: await A.unreadCount(user.id) });
    if (op === 'me') {
      const [orders, activity, h, notes, unread] = await Promise.all([A.ordersFor(user), A.activityFor(user.id), history(user), A.notifications(user.id), A.unreadCount(user.id)]);
      // sessions from before the header hint existed get it here, so the bell shows on every page
      if (!/(?:^|;\s*)cs_in=1/.test(String(req.headers.cookie || ''))) res.setHeader('Set-Cookie', HINT + '=1; Path=/; Max-Age=2592000; Secure; SameSite=Lax');
      return res.status(200).json({ user, orders: orders.map(publicOrder), activity, notifications: notes, unread, ...h });
    }
    if (op === 'order') {
      const o = await A.getOrder(q.get('id'));
      if (!A.canSee(user, o)) return res.status(404).json({ error: 'Order not found.' });
      return res.status(200).json(await orderView(o));
    }
    // a delivery file (only the order's own client, only files in the order's chat)
    if (op === 'order_file') {
      const o = await A.getOrder(q.get('id'));
      if (!A.canSee(user, o) || !o.conversation_id) return res.status(404).json({ error: 'File not found.' });
      const f = await getFile(o.conversation_id, parseInt(q.get('file')));
      if (!f) return res.status(404).json({ error: 'File not found.' });
      res.setHeader('Content-Type', f.mime || 'application/octet-stream');
      res.setHeader('Content-Disposition', (f.image ? 'inline' : 'attachment') + '; filename="' + String(f.name).replace(/["\\\r\n]/g, '') + '"');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(f.data);
    }
    return res.status(400).json({ error: 'Unknown request.' });
  }

  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).end(); }
  if (!sameSite(req)) return res.status(403).json({ error: 'Not allowed.' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const op = String(b.op || '');

  // Clevy, the AI assistant (lib/clevy.js): public, rate limited, capped per day; an email given in the chat becomes a lead
  if (op === 'clevy') {
    if (await limited(req, res, 'clevy-min', 8, 60000) || await limited(req, res, 'clevy-day', 120, 86400000)) return;
    const history = Array.isArray(b.messages) ? b.messages : [];
    const out = await clevyReply(history, { page: b.page });
    const email = emailIn(history), sid = String(b.sid || '').replace(/[^a-z0-9-]/gi, '').slice(0, 64);
    if (email && sid) {
      try {
        if (await firstLead(sid, email)) {
          const transcript = history.slice(-12).map((m) => (m.role === 'user' ? 'Visitor: ' : 'Clevy: ') + String(m.content || '').slice(0, 800)).join('\n\n');
          const id = await saveSubmission({ name: email, email, company: '', country: '', message: 'Chat with Clevy (AI assistant):\n\n' + transcript, source: 'clevy chat' });
          await linkSubmissionToContact(id, { name: email, email, company: '', country: '', source: 'clevy chat' });
          await mail(ownerEmail(), 'New lead from Clevy: ' + email, '<h2 style="margin:0 0 12px">New lead from the Clevy chat</h2><p><b>' + esc(email) + '</b> left their email while chatting with Clevy.</p><pre style="white-space:pre-wrap;font:14px/1.5 sans-serif;background:#f5f5f7;padding:14px;border-radius:8px">' + esc(transcript) + '</pre>' + button(siteUrl() + '/admin', 'Open the CRM'));
          out.lead = true;
        }
      } catch (e) { console.error('clevy lead not saved:', e.message); }
    }
    return res.status(200).json(out);
  }

  if (op === 'signup') {
    if (await limited(req, res, 'acct-signup', 5, 3600000)) return;
    const r = await A.signup(b);
    if (r.error) return res.status(r.exists ? 409 : 400).json({ error: r.error });
    if (b.no_marketing) r.user = (await A.setMarketing(r.user.id, false)).user;
    await verifyMail(r.user, r.verifyToken);
    await newLead(r.user, 'email and password');
    setSession(res, await A.newSession(r.user.id, req.headers['user-agent']));
    return res.status(200).json({ user: r.user });
  }
  if (op === 'login') {
    if (await limited(req, res, 'acct-login', 10, 900000)) return;
    const user = await A.login(b.email, b.password);
    if (!user) return res.status(401).json({ error: 'That email and password do not match. Try again, or reset your password.' });
    setSession(res, await A.newSession(user.id, req.headers['user-agent']));
    return res.status(200).json({ user });
  }
  if (op === 'logout') { if (token) await A.endSession(token); clearSession(res); return res.status(200).json({ ok: true }); }
  if (op === 'verify') {
    if (await limited(req, res, 'acct-verify', 20, 900000)) return;
    const user = await A.verifyEmail(b.token);
    return user ? res.status(200).json({ user }) : res.status(400).json({ error: 'This confirmation link has expired or was already used.' });
  }
  if (op === 'forgot') {
    if (await limited(req, res, 'acct-forgot', 5, 3600000)) return;
    const r = A.validEmail(A.normEmail(b.email)) ? await A.requestReset(b.email) : null;
    if (r) await resetMail(r.user, r.token);
    // same answer whether or not the account exists
    return res.status(200).json({ ok: true, message: 'If there is an account for that email, a reset link is on its way.' });
  }
  if (op === 'reset') {
    if (await limited(req, res, 'acct-reset', 10, 900000)) return;
    const r = await A.resetPassword(b.token, b.password);
    if (r.error) return res.status(400).json({ error: r.error });
    setSession(res, await A.newSession(r.user.id, req.headers['user-agent']));
    return res.status(200).json({ user: r.user });
  }

  // everything below needs a signed-in client
  const user = await A.sessionUser(token);
  if (!user) return res.status(401).json({ error: 'Please log in.' });

  if (op === 'resend_verify') {
    if (await limited(req, res, 'acct-resend', 3, 3600000)) return;
    if (!user.email_verified) await verifyMail(user, await A.newVerifyToken(user.id));
    return res.status(200).json({ ok: true });
  }
  if (op === 'notifications_read') { await A.markNotificationsRead(user.id, b.ids === 'all' ? null : b.ids); return res.status(200).json({ unread: await A.unreadCount(user.id) }); }
  if (op === 'cancel_request') {
    if (await limited(req, res, 'acct-cancel', 5, 3600000)) return;
    const r = await A.requestCancellation(user, b.id, b.reason);
    if (r.error) return res.status(400).json(r);
    await notifyOwner(r.order, 'cancellation requested');
    return res.status(200).json({ order: publicOrder(r.order) });
  }
  if (op === 'prefs') {
    const r = await A.setMarketing(user.id, !!b.marketing);
    if (b.marketing) { try { await getClient().execute({ sql: 'UPDATE contacts SET unsubscribed_at = NULL WHERE lower(email) = ?', args: [user.email] }); } catch (e) { /* no CRM table yet */ } }
    return res.status(200).json({ user: r.user });
  }
  if (op === 'profile') { const r = await A.updateProfile(user.id, b); return r.error ? res.status(400).json(r) : res.status(200).json(r); }
  if (op === 'password') {
    if (await limited(req, res, 'acct-password', 10, 900000)) return;
    const r = await A.changePassword(user.id, b.current, b.next);
    return r.error ? res.status(400).json(r) : res.status(200).json(r);
  }
  if (op === 'order_package') {
    if (await limited(req, res, 'acct-order', 10, 3600000)) return;
    const r = await A.orderPackage(user, clip(b.package, 40), b.notes);
    if (r.error) return res.status(400).json(r);
    await orderChat(user, r.order, 'I ordered the ' + r.order.title + ' package (' + r.order.number + ', ' + money(r.order.amount_minor, r.order.currency) + ').' + (r.order.description ? '\n\n' + r.order.description : ''));
    await notifyOwner(r.order, 'new package order');
    return res.status(200).json({ order: publicOrder(await A.getOrder(r.order.id)) });
  }
  if (op === 'order_pay') {
    if (await limited(req, res, 'acct-pay', 10, 900000)) return;
    const o = await A.getOrder(b.id);
    if (!A.canSee(user, o)) return res.status(404).json({ error: 'Order not found.' });
    if (o.status !== 'awaiting_payment') return res.status(400).json({ error: 'This order does not need a payment now.' });
    try {
      const p = await createPayment({ email: user.email, name: user.name, company: user.company, invoice: o.number, amount: (o.amount_minor / 100).toFixed(2), currency: o.currency, back: '/order?id=' + o.id });
      if (p.error) return res.status(p.unavailable ? 503 : 400).json({ error: p.error });
      await A.setOrderPayment(o.id, p.reference);
      return res.status(200).json({ url: p.url });
    } catch (err) {
      await reportError(err, { where: 'account: order payment' });
      return res.status(502).json({ error: 'The payment page could not be opened. Please try again in a minute.' });
    }
  }
  if (op === 'order_action') {
    const action = clip(b.action, 20);
    if (!['accept', 'decline', 'requirements', 'approve', 'revision', 'withdraw'].includes(action)) return res.status(400).json({ error: 'Unknown action.' });
    const r = await A.transition(b.id, action, { who: 'client', user, note: b.note, answers: b.answers && typeof b.answers === 'object' ? b.answers : null });
    if (r.error) return res.status(400).json(r);
    const o = r.order;
    // the order's chat: created with the order (or when an offer is accepted); requirements and revision requests also land there
    const convId = ['requirements', 'accept', 'revision'].includes(action) ? await orderChat(user, o) : o.conversation_id;
    if (convId && ['requirements', 'revision'].includes(action)) {
      const body = action === 'requirements' ? 'My requirements for ' + o.number + ':\n\n' + (o.requirements || '') : 'Revision request for ' + o.number + ':\n\n' + clip(b.note, 4000);
      try { await addMessage(convId, { sender: 'client', body: body.slice(0, 5000) }); } catch (e) { console.error('order chat message failed:', e.message); }
    }
    const what = { accept: 'offer accepted', decline: 'offer declined', requirements: 'requirements received', approve: 'delivery approved', revision: 'revision requested', withdraw: 'cancelled before payment' }[action];
    await notifyOwner(o, what);
    return res.status(200).json(await orderView(await A.getOrder(o.id)));
  }
  return res.status(400).json({ error: 'Unknown request.' });
}

export default withMonitor('api/account', handler);
export const _test = { sameSite, safeNext };
