// lib/accounts.js — client accounts and orders (the "buyer" side, modelled on Fiverr).
//
// Accounts
// * Sign up with email + password, or with Google (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET, see api/account.js).
// * Passwords: scrypt (N=16384, r=8, p=1) with a per-user random salt, the same as staff accounts (lib/staff.js).
// * Sessions: 32 random bytes, only their sha256 is stored; 30-day lifetime; revoked on logout and password reset.
//   The browser keeps them in an HttpOnly cookie (api/account.js).
// * One-time links (email check, password reset): random tokens, stored as sha256, single use, short expiry.
// * Past chats and payments with the same email appear in the account only once the email is verified,
//   so nobody can see another person's history by signing up with their address.
//
// Orders
//   offer             a custom offer the team sent (client accepts or declines)
//   awaiting_payment  accepted offer or a package bought from the pricing page; waiting for the gateway
//   requirements      paid; the client tells us what they need
//   in_progress       the team is working (also after a revision request)
//   delivered         the team delivered; the client approves or asks for a revision (auto-completes after 3 days)
//   completed | declined | cancelled
// Every change is written to order_events, which is the order's timeline and the account's activity history.

import crypto from 'node:crypto';
import { getClient, migrateOnce } from './db.js';
import { getPackage, checkAnswers, OFFER_QUESTIONS } from './packages.js';

const SESSION_MS = 30 * 24 * 3600 * 1000;
const VERIFY_MS = 48 * 3600 * 1000;
const RESET_MS = 3600 * 1000;
export const AUTO_COMPLETE_DAYS = 3;
const rowsOf = (r) => (r && r.rows) || [];
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const now = () => Date.now();
export const normEmail = (e) => clip(e, 200).toLowerCase();
export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export function strongEnough(pw) { return typeof pw === 'string' && pw.length >= 10 && pw.length <= 200 && /[A-Za-z]/.test(pw) && /\d/.test(pw); }

// The fixed packages on the pricing page. Prices in US cents; keep in step with pricing.html.
export const PACKAGES = {
  starter: { name: 'Starter Website', amount_minor: 49900, revisions: 1, days: 7 },
  business: { name: 'Business Website', amount_minor: 99900, revisions: 2, days: 14 },
  ecommerce: { name: 'E-Commerce Store', amount_minor: 174900, revisions: 2, days: 18 },
  webapp: { name: 'Custom Web App', amount_minor: 300000, revisions: 3, days: 28 },
  seo: { name: 'SEO & Growth', amount_minor: 54900, revisions: 1, days: 5 },
  redesign: { name: 'Fix & Redesign', amount_minor: 79900, revisions: 2, days: 10 }
};

export const STATUSES = ['offer', 'awaiting_payment', 'requirements', 'in_progress', 'delivered', 'completed', 'declined', 'cancelled'];
export const STATUS_LABELS = { offer: 'Offer', awaiting_payment: 'Awaiting payment', requirements: 'Requirements needed', in_progress: 'In progress',
  delivered: 'Delivered', completed: 'Completed', declined: 'Declined', cancelled: 'Cancelled' };

let ready = null;
export function ensureAccountTables() {
  if (!ready) ready = migrateOnce('accounts', 5, async () => { // raise the version after changing these tables
    const db = getClient();
    await db.execute(`CREATE TABLE IF NOT EXISTS client_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '', company TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '', pass_hash TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL DEFAULT '', email_verified INTEGER NOT NULL DEFAULT 0,
      google_sub TEXT, active INTEGER NOT NULL DEFAULT 1, created_at TEXT DEFAULT (datetime('now')), last_login TEXT)`);
    await db.execute('CREATE UNIQUE INDEX IF NOT EXISTS idx_client_google ON client_users(google_sub) WHERE google_sub IS NOT NULL');
    await db.execute(`CREATE TABLE IF NOT EXISTS client_sessions (
      token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, ua TEXT NOT NULL DEFAULT '')`);
    await db.execute('CREATE INDEX IF NOT EXISTS idx_client_sessions_user ON client_sessions(user_id)');
    await db.execute(`CREATE TABLE IF NOT EXISTS client_tokens (
      token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL, expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)`);
    await db.execute(`CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT, number TEXT NOT NULL DEFAULT '', user_id INTEGER, email TEXT NOT NULL,
      title TEXT NOT NULL, package TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
      amount_minor INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'USD', status TEXT NOT NULL DEFAULT 'offer',
      revisions_allowed INTEGER NOT NULL DEFAULT 1, revisions_used INTEGER NOT NULL DEFAULT 0, delivery_days INTEGER NOT NULL DEFAULT 7,
      requirements TEXT NOT NULL DEFAULT '', payment_reference TEXT NOT NULL DEFAULT '', conversation_id INTEGER,
      created_by TEXT NOT NULL DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')),
      paid_at TEXT, due_at TEXT, delivered_at TEXT, completed_at TEXT)`);
    await db.execute('CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email)');
    await db.execute('CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)');
    await db.execute(`CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER, user_id INTEGER, actor TEXT NOT NULL, kind TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`);
    await db.execute('CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(order_id)');
    await db.execute('CREATE INDEX IF NOT EXISTS idx_order_events_user ON order_events(user_id)');
    await db.execute(`CREATE TABLE IF NOT EXISTS client_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
      link TEXT NOT NULL DEFAULT '', read_at TEXT, created_at TEXT DEFAULT (datetime('now')))`);
    await db.execute('CREATE INDEX IF NOT EXISTS idx_client_notif_user ON client_notifications(user_id, read_at)');
    // columns added after the first version (Resolution Centre and reviews)
    for (const col of ["refund_status TEXT NOT NULL DEFAULT ''", "refund_reason TEXT NOT NULL DEFAULT ''", "review_token TEXT NOT NULL DEFAULT ''"]) {
      try { await db.execute('ALTER TABLE orders ADD COLUMN ' + col); } catch (e) { if (!/duplicate column|already exists/i.test(String(e.message))) throw e; }
    }
    // tips, offers and platform updates by email (order emails always go); the client can switch it off at sign-up or in Settings
    // v4: each order keeps its requirement questions, the client's answers and the latest delivery's files
    for (const col of ["questions TEXT NOT NULL DEFAULT ''", "answers TEXT NOT NULL DEFAULT ''", "delivery TEXT NOT NULL DEFAULT ''"]) {
      try { await db.execute('ALTER TABLE orders ADD COLUMN ' + col); } catch (e) { if (!/duplicate column|already exists/i.test(String(e.message))) throw e; }
    }
    try { await db.execute('ALTER TABLE client_users ADD COLUMN marketing INTEGER NOT NULL DEFAULT 1'); } catch (e) { if (!/duplicate column|already exists/i.test(String(e.message))) throw e; }
    // v5: the team's own reminder on an order (CRM calendar); never shown to the client
    for (const col of ['reminder_at TEXT', "reminder_note TEXT NOT NULL DEFAULT ''"]) {
      try { await db.execute('ALTER TABLE orders ADD COLUMN ' + col); } catch (e) { if (!/duplicate column|already exists/i.test(String(e.message))) throw e; }
    }
    // lifecycle emails already sent (lib/lifecycle.js): each one once per client and order
    await db.execute(`CREATE TABLE IF NOT EXISTS client_emails (user_id INTEGER NOT NULL, kind TEXT NOT NULL, ref INTEGER NOT NULL DEFAULT 0,
      sent_at TEXT DEFAULT (datetime('now')), PRIMARY KEY (user_id, kind, ref))`);
  }).catch((e) => { ready = null; throw e; });
  return ready;
}

function hashPassword(password, salt) {
  return new Promise((resolve, reject) => crypto.scrypt(String(password), salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? reject(e) : resolve(k.toString('hex')))));
}
const publicUser = (u) => u && ({ id: Number(u.id), email: u.email, name: u.name, company: u.company, country: u.country,
  email_verified: !!Number(u.email_verified), google: !!u.google_sub, has_password: !!u.pass_hash, marketing: u.marketing == null ? true : !!Number(u.marketing), created_at: u.created_at });

async function userBy(field, value) {
  await ensureAccountTables();
  return rowsOf(await getClient().execute({ sql: `SELECT * FROM client_users WHERE ${field} = ?`, args: [value] }))[0] || null;
}
export async function getUser(id) { return publicUser(await userBy('id', Number(id) || 0)); }

export async function logEvent({ orderId = null, userId = null, actor, kind, body = '' }) {
  await ensureAccountTables();
  await getClient().execute({ sql: 'INSERT INTO order_events (order_id, user_id, actor, kind, body) VALUES (?, ?, ?, ?, ?)',
    args: [orderId, userId, actor, kind, clip(body, 4000)] });
  // the client hears about everything the team or the system does on their order (bell in the header, account page)
  if (orderId && actor !== 'client' && NOTIFY_TITLES[kind]) {
    const o = rowsOf(await getClient().execute({ sql: 'SELECT user_id, number, title FROM orders WHERE id = ?', args: [orderId] }))[0];
    if (o && o.user_id != null) await notify(Number(o.user_id), { kind, title: NOTIFY_TITLES[kind] + ': ' + o.number, body: o.title, link: '/order?id=' + orderId });
  }
}

// ---------- notifications ----------
const NOTIFY_TITLES = { offer_sent: 'New custom offer', paid: 'Payment received', start: 'Work started', deliver: 'Your delivery is ready', update: 'Update on your order',
  cancel: 'Order cancelled', auto_complete: 'Order completed', refund_approved: 'Refund approved', refund_declined: 'Cancellation request answered', payment_mismatch: 'Payment being checked' };
export async function notify(userId, { kind, title, body = '', link = '' }) {
  await ensureAccountTables();
  await getClient().execute({ sql: 'INSERT INTO client_notifications (user_id, kind, title, body, link) VALUES (?, ?, ?, ?, ?)', args: [userId, clip(kind, 40), clip(title, 160), clip(body, 400), clip(link, 300)] });
}
// a new message in a chat: tells the verified account with that email, if there is one
export async function notifyEmail(email, n) {
  const u = await userBy('email', normEmail(email));
  if (u && Number(u.email_verified)) await notify(Number(u.id), n);
}
export async function notifications(userId, limit = 30) {
  await ensureAccountTables();
  return rowsOf(await getClient().execute({ sql: 'SELECT id, kind, title, body, link, read_at, created_at FROM client_notifications WHERE user_id = ? ORDER BY id DESC LIMIT ?', args: [userId, Math.min(100, Number(limit) || 30)] }))
    .map((n) => ({ id: Number(n.id), kind: n.kind, title: n.title, body: n.body, link: n.link, read: !!n.read_at, at: n.created_at }));
}
export async function unreadCount(userId) {
  await ensureAccountTables();
  return Number(rowsOf(await getClient().execute({ sql: 'SELECT COUNT(*) AS n FROM client_notifications WHERE user_id = ? AND read_at IS NULL', args: [userId] }))[0].n) || 0;
}
export async function markNotificationsRead(userId, ids) {
  await ensureAccountTables();
  const list = Array.isArray(ids) ? ids.map(Number).filter((n) => n > 0).slice(0, 100) : null;
  if (list && !list.length) return;
  await getClient().execute(list
    ? { sql: `UPDATE client_notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL AND id IN (${list.map(() => '?').join(',')})`, args: [userId, ...list] }
    : { sql: "UPDATE client_notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL", args: [userId] });
}

async function oneTimeToken(userId, kind, ms) {
  const token = crypto.randomBytes(32).toString('base64url');
  await getClient().execute({ sql: 'INSERT INTO client_tokens (token_hash, user_id, kind, expires_at) VALUES (?, ?, ?, ?)', args: [sha(token), userId, kind, now() + ms] });
  return token;
}
async function useToken(token, kind) {
  await ensureAccountTables();
  const h = sha(clip(token, 100));
  const t = rowsOf(await getClient().execute({ sql: 'SELECT * FROM client_tokens WHERE token_hash = ? AND kind = ?', args: [h, kind] }))[0];
  if (!t || Number(t.used) || Number(t.expires_at) < now()) return null;
  const upd = await getClient().execute({ sql: 'UPDATE client_tokens SET used = 1 WHERE token_hash = ? AND used = 0', args: [h] });
  return upd.rowsAffected ? Number(t.user_id) : null;
}

export async function newSession(userId, ua = '') {
  await ensureAccountTables();
  const token = crypto.randomBytes(32).toString('base64url');
  const db = getClient();
  await db.execute({ sql: 'INSERT INTO client_sessions (token_hash, user_id, expires_at, created_at, ua) VALUES (?, ?, ?, ?, ?)', args: [sha(token), userId, now() + SESSION_MS, now(), clip(ua, 200)] });
  await db.execute({ sql: "UPDATE client_users SET last_login = datetime('now') WHERE id = ?", args: [userId] });
  return { token, maxAge: Math.floor(SESSION_MS / 1000) };
}
export async function sessionUser(token) {
  if (!token) return null;
  await ensureAccountTables();
  const s = rowsOf(await getClient().execute({ sql: 'SELECT user_id, expires_at FROM client_sessions WHERE token_hash = ?', args: [sha(clip(token, 100))] }))[0];
  if (!s || Number(s.expires_at) < now()) return null;
  const u = await userBy('id', Number(s.user_id));
  return u && Number(u.active) ? publicUser(u) : null;
}
export async function endSession(token) {
  await ensureAccountTables();
  await getClient().execute({ sql: 'DELETE FROM client_sessions WHERE token_hash = ?', args: [sha(clip(token, 100))] });
}

// returns { user, verifyToken } or { error }
export async function signup({ email, password, name, company, country }) {
  const e = normEmail(email);
  if (!validEmail(e)) return { error: 'Please enter a valid email address.' };
  if (!strongEnough(password)) return { error: 'Use at least 10 characters, with letters and at least one number.' };
  if (!clip(name, 120)) return { error: 'Please tell us your name.' };
  const existing = await userBy('email', e);
  if (existing) return { error: 'An account with this email already exists. Log in, or reset your password.', exists: true };
  const salt = crypto.randomBytes(16).toString('hex');
  const pass_hash = await hashPassword(password, salt);
  const r = await getClient().execute({ sql: 'INSERT INTO client_users (email, name, company, country, pass_hash, salt) VALUES (?, ?, ?, ?, ?, ?)',
    args: [e, clip(name, 120), clip(company, 160), clip(country, 60), pass_hash, salt] });
  const id = Number(r.lastInsertRowid);
  await logEvent({ userId: id, actor: 'client', kind: 'signup', body: 'Account created' });
  return { user: await getUser(id), verifyToken: await oneTimeToken(id, 'verify', VERIFY_MS) };
}

export async function login(email, password) {
  const u = await userBy('email', normEmail(email));
  // always run scrypt so timing does not reveal whether the email exists
  const hash = await hashPassword(String(password || ''), u && u.salt ? u.salt : 'no-such-user-salt');
  if (!u || !Number(u.active) || !u.pass_hash || !crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(u.pass_hash, 'hex'))) return null;
  return publicUser(u);
}

export async function newVerifyToken(userId) { await ensureAccountTables(); return oneTimeToken(userId, 'verify', VERIFY_MS); }
export async function verifyEmail(token) {
  const id = await useToken(token, 'verify');
  if (!id) return null;
  await getClient().execute({ sql: 'UPDATE client_users SET email_verified = 1 WHERE id = ?', args: [id] });
  await logEvent({ userId: id, actor: 'client', kind: 'email_verified', body: 'Email address confirmed' });
  await claimOrders(id);
  return getUser(id);
}

// returns the reset token (or null when there is no such account; the caller answers the same either way)
export async function requestReset(email) {
  const u = await userBy('email', normEmail(email));
  if (!u || !Number(u.active)) return null;
  return { user: publicUser(u), token: await oneTimeToken(Number(u.id), 'reset', RESET_MS) };
}
export async function resetPassword(token, password) {
  if (!strongEnough(password)) return { error: 'Use at least 10 characters, with letters and at least one number.' };
  const id = await useToken(token, 'reset');
  if (!id) return { error: 'This reset link has expired or was already used. Ask for a new one.' };
  const salt = crypto.randomBytes(16).toString('hex');
  const db = getClient();
  // the link proved the person reads this mailbox, so the email counts as verified
  await db.execute({ sql: 'UPDATE client_users SET pass_hash = ?, salt = ?, email_verified = 1 WHERE id = ?', args: [await hashPassword(password, salt), salt, id] });
  await db.execute({ sql: 'DELETE FROM client_sessions WHERE user_id = ?', args: [id] });
  await logEvent({ userId: id, actor: 'client', kind: 'password_reset', body: 'Password changed with a reset link; other devices signed out' });
  await claimOrders(id);
  return { user: await getUser(id) };
}

export async function changePassword(userId, current, next) {
  const u = await userBy('id', userId);
  if (!u) return { error: 'Account not found.' };
  if (u.pass_hash) {
    const h = await hashPassword(String(current || ''), u.salt);
    if (!crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(u.pass_hash, 'hex'))) return { error: 'Your current password is not right.' };
  }
  if (!strongEnough(next)) return { error: 'Use at least 10 characters, with letters and at least one number.' };
  const salt = crypto.randomBytes(16).toString('hex');
  await getClient().execute({ sql: 'UPDATE client_users SET pass_hash = ?, salt = ? WHERE id = ?', args: [await hashPassword(next, salt), salt, userId] });
  await logEvent({ userId, actor: 'client', kind: 'password_changed', body: u.pass_hash ? 'Password changed' : 'Password added' });
  return { ok: true };
}

// team: client accounts with their order count and spend (admin-orders "Accounts")
export async function listAccounts({ q = '', limit = 200 } = {}) {
  await ensureAccountTables();
  const term = '%' + clip(q, 100).toLowerCase() + '%';
  return rowsOf(await getClient().execute({ sql: `SELECT u.id, u.email, u.name, u.company, u.country, u.email_verified, u.google_sub, u.marketing, u.created_at, u.last_login,
      (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders,
      (SELECT COALESCE(SUM(o.amount_minor), 0) FROM orders o WHERE o.user_id = u.id AND o.paid_at IS NOT NULL AND o.currency = 'USD') AS paid_usd_minor
    FROM client_users u WHERE (? = '%%' OR lower(u.email) LIKE ? OR lower(u.name) LIKE ? OR lower(u.company) LIKE ?) ORDER BY u.id DESC LIMIT ?`,
    args: [term, term, term, term, Math.min(500, Number(limit) || 200)] })).map((u) => ({ id: Number(u.id), email: u.email, name: u.name, company: u.company, country: u.country,
    verified: !!Number(u.email_verified), google: !!u.google_sub, marketing: !!Number(u.marketing), created_at: u.created_at, last_login: u.last_login, orders: Number(u.orders), paid_usd_minor: Number(u.paid_usd_minor) }));
}

// team: one client's whole account (CRM "client account" panel): details, orders, chats, activity, notifications, emails
export async function accountDetail(id) {
  await ensureAccountTables();
  const db = getClient();
  const u = await userBy('id', Number(id) || 0);
  if (!u) return null;
  const user = { ...publicUser(u), active: !!Number(u.active), last_login: u.last_login };
  const orders = rowsOf(await db.execute({ sql: 'SELECT * FROM orders WHERE user_id = ? OR lower(email) = ? ORDER BY id DESC LIMIT 100', args: [user.id, user.email] })).map(orderRow);
  let chats = [];
  try { chats = rowsOf(await db.execute({ sql: 'SELECT id, subject, status, last_message_at, last_sender, unread_staff FROM conversations WHERE lower(client_email) = ? ORDER BY last_message_at DESC LIMIT 50', args: [user.email] }))
    .map((c) => ({ id: Number(c.id), subject: c.subject, status: c.status, last_message_at: c.last_message_at, last_sender: c.last_sender, unread: Number(c.unread_staff) || 0 })); } catch (e) { /* no chats yet */ }
  const activity = rowsOf(await db.execute({ sql: `SELECT e.actor, e.kind, e.body, e.created_at, o.number FROM order_events e LEFT JOIN orders o ON o.id = e.order_id
    WHERE e.user_id = ? OR e.order_id IN (SELECT id FROM orders WHERE user_id = ?) ORDER BY e.id DESC LIMIT 100`, args: [user.id, user.id] }))
    .map((a) => ({ actor: a.actor, kind: a.kind, body: a.body, at: a.created_at, order: a.number || '' }));
  const emails = rowsOf(await db.execute({ sql: 'SELECT kind, ref, sent_at FROM client_emails WHERE user_id = ? ORDER BY sent_at DESC LIMIT 50', args: [user.id] })).map((e) => ({ kind: e.kind, ref: Number(e.ref), at: e.sent_at }));
  return { user, orders, chats, activity, notifications: await notifications(user.id, 30), emails };
}

export async function setMarketing(userId, on) {
  await ensureAccountTables();
  await getClient().execute({ sql: 'UPDATE client_users SET marketing = ? WHERE id = ?', args: [on ? 1 : 0, userId] });
  return { user: await getUser(userId) };
}

export async function updateProfile(userId, { name, company, country }) {
  if (!clip(name, 120)) return { error: 'Please tell us your name.' };
  await ensureAccountTables();
  await getClient().execute({ sql: 'UPDATE client_users SET name = ?, company = ?, country = ? WHERE id = ?', args: [clip(name, 120), clip(company, 160), clip(country, 60), userId] });
  return { user: await getUser(userId) };
}

// Google sign-in: the caller has already checked the ID token with Google (audience, expiry, verified email).
// Links by Google account first, then by verified email; otherwise creates the account.
export async function googleSignIn({ sub, email, name }) {
  await ensureAccountTables();
  const e = normEmail(email);
  if (!sub || !validEmail(e)) return null;
  const db = getClient();
  let u = await userBy('google_sub', String(sub)), created = false;
  if (!u) {
    u = await userBy('email', e);
    if (u) {
      await db.execute({ sql: 'UPDATE client_users SET google_sub = ?, email_verified = 1 WHERE id = ?', args: [String(sub), u.id] });
      await logEvent({ userId: Number(u.id), actor: 'client', kind: 'google_linked', body: 'Google sign-in added' });
    } else {
      const r = await db.execute({ sql: 'INSERT INTO client_users (email, name, google_sub, email_verified) VALUES (?, ?, ?, 1)', args: [e, clip(name, 120), String(sub)] });
      created = true;
      await logEvent({ userId: Number(r.lastInsertRowid), actor: 'client', kind: 'signup', body: 'Account created with Google' });
    }
    u = await userBy('google_sub', String(sub));
  }
  if (!u || !Number(u.active)) return null;
  await claimOrders(Number(u.id));
  return { ...publicUser(u), created: !!created };
}

// orders sent to this email before the account existed (or before it was verified) become this account's
export async function claimOrders(userId) {
  const u = await userBy('id', userId);
  if (!u || !Number(u.email_verified)) return 0;
  const waiting = rowsOf(await getClient().execute({ sql: 'SELECT id, number, title FROM orders WHERE email = ? AND user_id IS NULL', args: [u.email] }));
  if (!waiting.length) return 0;
  const r = await getClient().execute({ sql: 'UPDATE orders SET user_id = ? WHERE email = ? AND user_id IS NULL', args: [userId, u.email] });
  for (const o of waiting) await notify(userId, { kind: 'offer_sent', title: 'New custom offer: ' + o.number, body: o.title, link: '/order?id=' + Number(o.id) });
  return r.rowsAffected || 0;
}

// ---------- orders ----------
const json = (v, d) => { try { return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const orderRow = (o) => o && ({ id: Number(o.id), number: o.number, user_id: o.user_id == null ? null : Number(o.user_id), email: o.email,
  title: o.title, package: o.package, description: o.description, amount_minor: Number(o.amount_minor), currency: o.currency,
  status: o.status, status_label: STATUS_LABELS[o.status] || o.status, revisions_allowed: Number(o.revisions_allowed), revisions_used: Number(o.revisions_used),
  delivery_days: Number(o.delivery_days), requirements: o.requirements, payment_reference: o.payment_reference, conversation_id: o.conversation_id == null ? null : Number(o.conversation_id),
  created_by: o.created_by, created_at: o.created_at, updated_at: o.updated_at, paid_at: o.paid_at, due_at: o.due_at, delivered_at: o.delivered_at, completed_at: o.completed_at,
  refund_status: o.refund_status || '', refund_reason: o.refund_reason || '', review_token: o.review_token || '',
  questions: json(o.questions, []), answers: json(o.answers, {}), delivery: json(o.delivery, []),
  reminder_at: o.reminder_at || null, reminder_note: o.reminder_note || '',
  // past the expected date and not delivered yet (Fiverr's "Late")
  late: !!(o.due_at && ['requirements', 'in_progress'].includes(o.status) && Date.parse(String(o.due_at).replace(' ', 'T') + 'Z') < Date.now()) });

async function insertOrder(d) {
  await ensureAccountTables();
  const db = getClient();
  const r = await db.execute({ sql: `INSERT INTO orders (user_id, email, title, package, description, amount_minor, currency, status, revisions_allowed, delivery_days, created_by, questions)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, args: [d.user_id ?? null, d.email, d.title, d.package || '', d.description || '', d.amount_minor, d.currency || 'USD', d.status,
    d.revisions_allowed, d.delivery_days, d.created_by || '', JSON.stringify(d.questions || [])] });
  const id = Number(r.lastInsertRowid);
  await db.execute({ sql: 'UPDATE orders SET number = ? WHERE id = ?', args: ['ORD-' + (1000 + id), id] });
  return id;
}
export async function getOrder(id) {
  await ensureAccountTables();
  return orderRow(rowsOf(await getClient().execute({ sql: 'SELECT * FROM orders WHERE id = ?', args: [Number(id) || 0] }))[0]);
}
export async function orderByNumber(number) {
  await ensureAccountTables();
  return orderRow(rowsOf(await getClient().execute({ sql: 'SELECT * FROM orders WHERE number = ?', args: [clip(number, 20)] }))[0]);
}
export async function ordersFor(user) {
  await ensureAccountTables();
  // a verified email also sees offers sent to that address; an unverified one only its own orders
  const r = user.email_verified
    ? await getClient().execute({ sql: 'SELECT * FROM orders WHERE user_id = ? OR (user_id IS NULL AND email = ?) ORDER BY id DESC', args: [user.id, user.email] })
    : await getClient().execute({ sql: 'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', args: [user.id] });
  return rowsOf(r).map(orderRow);
}
export function canSee(user, o) {
  return !!(user && o && (o.user_id === user.id || (o.user_id == null && user.email_verified && o.email === user.email)));
}
export async function orderEvents(orderId) {
  await ensureAccountTables();
  return rowsOf(await getClient().execute({ sql: 'SELECT id, actor, kind, body, created_at FROM order_events WHERE order_id = ? ORDER BY id', args: [orderId] }))
    .map((e) => ({ id: Number(e.id), actor: e.actor, kind: e.kind, body: e.body, at: e.created_at }));
}
export async function activityFor(userId, limit = 50) {
  await ensureAccountTables();
  return rowsOf(await getClient().execute({ sql: `SELECT e.id, e.actor, e.kind, e.body, e.created_at, o.number FROM order_events e LEFT JOIN orders o ON o.id = e.order_id
    WHERE e.user_id = ? OR o.user_id = ? ORDER BY e.id DESC LIMIT ?`, args: [userId, userId, Math.min(200, Number(limit) || 50)] }))
    .map((e) => ({ id: Number(e.id), actor: e.actor, kind: e.kind, body: e.body, at: e.created_at, order: e.number || null }));
}

// a client buys a package from the pricing page
export async function orderPackage(user, key, notes) {
  const p = await getPackage(key); // the live package from the CRM editor (lib/packages.js)
  if (!p) return { error: 'Please choose a package.' };
  const id = await insertOrder({ user_id: user.id, email: user.email, title: p.name, package: key, description: clip(notes, 2000), amount_minor: p.amount_minor, currency: p.currency,
    status: 'awaiting_payment', revisions_allowed: p.revisions, delivery_days: p.days, created_by: 'client', questions: p.questions });
  await logEvent({ orderId: id, userId: user.id, actor: 'client', kind: 'ordered', body: 'Ordered the ' + p.name + ' package' });
  return { order: await getOrder(id) };
}

// the team sends a custom offer to an email address (the client may not have an account yet)
export async function createOffer({ email, title, description, amount, currency = 'USD', revisions = 2, days = 14, staffName = 'CleverStack' }) {
  const e = normEmail(email);
  if (!validEmail(e)) return { error: 'Enter the client\'s email address.' };
  if (!clip(title, 160)) return { error: 'Give the offer a title.' };
  const amount_minor = Math.round(Number(amount) * 100);
  if (!isFinite(amount_minor) || amount_minor < 100) return { error: 'Enter the price.' };
  const cur = clip(currency, 3).toUpperCase() || 'USD';
  const u = await userBy('email', e);
  const id = await insertOrder({ user_id: u && Number(u.email_verified) ? Number(u.id) : null, email: e, title: clip(title, 160), description: clip(description, 6000),
    amount_minor, currency: cur, status: 'offer', revisions_allowed: Math.max(0, Math.min(20, Number(revisions) || 0)),
    delivery_days: Math.max(1, Math.min(365, Number(days) || 14)), created_by: clip(staffName, 80), questions: OFFER_QUESTIONS });
  await logEvent({ orderId: id, actor: 'staff', kind: 'offer_sent', body: clip(staffName, 80) + ' sent a custom offer' });
  return { order: await getOrder(id) };
}

// status changes. who: 'client' | 'staff' | 'system'. Returns { order } or { error }.
const ALLOWED = {
  accept: { from: ['offer'], to: 'awaiting_payment', who: ['client'], text: 'Accepted the offer' },
  decline: { from: ['offer'], to: 'declined', who: ['client'], text: 'Declined the offer' },
  requirements: { from: ['requirements'], to: 'in_progress', who: ['client'], text: 'Sent the project requirements' },
  deliver: { from: ['in_progress'], to: 'delivered', who: ['staff'], text: 'Delivered the work' },
  approve: { from: ['delivered'], to: 'completed', who: ['client'], text: 'Approved the delivery. Order complete' },
  revision: { from: ['delivered'], to: 'in_progress', who: ['client'], text: 'Asked for a revision' },
  start: { from: ['requirements'], to: 'in_progress', who: ['staff'], text: 'Started work' },
  cancel: { from: ['offer', 'awaiting_payment', 'requirements', 'in_progress', 'delivered'], to: 'cancelled', who: ['staff'], text: 'Cancelled the order' },
  withdraw: { from: ['awaiting_payment'], to: 'cancelled', who: ['client'], text: 'Cancelled the order before paying' },
  refund_approved: { from: ['requirements', 'in_progress', 'delivered'], to: 'cancelled', who: ['staff'], text: 'Approved the cancellation. The refund is on its way to your original payment method' },
  auto_complete: { from: ['delivered'], to: 'completed', who: ['system'], text: 'Completed automatically ' + AUTO_COMPLETE_DAYS + ' days after delivery' }
};
export async function transition(orderId, action, { who, user = null, note = '', staffName = '', answers = null, files = [] } = {}) {
  const rule = ALLOWED[action];
  const o = await getOrder(orderId);
  if (!rule || !o) return { error: 'Order not found.' };
  if (!rule.who.includes(who)) return { error: 'Not allowed.' };
  if (who === 'client' && !canSee(user, o)) return { error: 'Order not found.' };
  if (!rule.from.includes(o.status)) return { error: 'This order is ' + STATUS_LABELS[o.status].toLowerCase() + ', so that is not possible now.' };
  const text = clip(note, 6000);
  // requirements: the answers to the order's questions (Fiverr-style), or one written note (e.g. already agreed in the chat)
  let reqText = text, reqAnswers = null;
  if (action === 'requirements') {
    if (answers && o.questions.length) {
      const c = checkAnswers(o.questions, answers);
      if (c.error) return c;
      reqText = c.text; reqAnswers = c.answers;
      if (!reqText) return { error: 'Please answer the questions so we can start.' };
    } else if (text.length < 10) return { error: 'Please describe what you need (at least a sentence).' };
  }
  const deliveryFiles = action === 'deliver' ? (Array.isArray(files) ? files : []).slice(0, 10).map((f) => ({ id: Number(f.id), name: clip(f.name, 200), size: Number(f.size) || 0 })).filter((f) => f.id > 0) : [];
  if (action === 'revision') {
    if (o.revisions_used >= o.revisions_allowed) return { error: 'All ' + o.revisions_allowed + ' revisions in this order are used. Message us to arrange more.' };
    if (text.length < 5) return { error: 'Please say what you would like changed.' };
  }
  const db = getClient();
  const sets = ["status = ?", "updated_at = datetime('now')"];
  const args = [rule.to];
  if (who === 'client' && o.user_id == null) { sets.push('user_id = ?'); args.push(user.id); }
  if (action === 'requirements') { sets.push('requirements = ?', 'answers = ?'); args.push(reqText, reqAnswers ? JSON.stringify(reqAnswers) : ''); }
  if (action === 'deliver') { sets.push("delivered_at = datetime('now')", 'delivery = ?'); args.push(JSON.stringify(deliveryFiles)); }
  if (action === 'revision') sets.push('revisions_used = revisions_used + 1');
  if (rule.to === 'completed') sets.push("completed_at = datetime('now')");
  if (action === 'refund_approved') sets.push("refund_status = 'approved'");
  args.push(o.id, o.status);
  const upd = await db.execute({ sql: `UPDATE orders SET ${sets.join(', ')} WHERE id = ? AND status = ?`, args });
  if (!upd.rowsAffected) return { error: 'The order changed in the meantime. Refresh the page.' };
  const by = who === 'staff' ? (clip(staffName, 80) || 'CleverStack') + ': ' : '';
  await logEvent({ orderId: o.id, userId: who === 'client' ? user.id : null, actor: who, kind: action, body: by + rule.text + (text && action !== 'requirements' ? '\n\n' + text : '') + (deliveryFiles.length ? '\n\nFiles: ' + deliveryFiles.map((x) => x.name).join(', ') : '') });
  if (rule.to === 'completed') await addReviewLink(o.id);
  return { order: await getOrder(o.id) };
}

// payment started for an order (awaiting_payment); remembers the gateway reference
export async function setOrderPayment(orderId, reference) {
  await ensureAccountTables();
  await getClient().execute({ sql: "UPDATE orders SET payment_reference = ?, updated_at = datetime('now') WHERE id = ? AND status = 'awaiting_payment'", args: [clip(reference, 40), orderId] });
}

// called by lib/payments.js once a payment is confirmed with the gateway. The invoice field carries the order number.
export async function markOrderPaid(p) {
  if (!p || !/^ORD-\d+$/.test(String(p.invoice || ''))) return null;
  const o = await orderByNumber(p.invoice);
  if (!o || o.status !== 'awaiting_payment') return null;
  if (p.amount_minor !== o.amount_minor || p.currency !== o.currency) {
    await logEvent({ orderId: o.id, actor: 'system', kind: 'payment_mismatch', body: 'A payment arrived with a different amount; the team will check it (ref ' + p.reference + ')' });
    return null;
  }
  const upd = await getClient().execute({ sql: `UPDATE orders SET status = 'requirements', paid_at = datetime('now'), payment_reference = ?,
    due_at = datetime('now', '+' || delivery_days || ' days'), updated_at = datetime('now') WHERE id = ? AND status = 'awaiting_payment'`, args: [p.reference, o.id] });
  if (!upd.rowsAffected) return null;
  await logEvent({ orderId: o.id, userId: o.user_id, actor: 'system', kind: 'paid', body: 'Payment received (ref ' + p.reference + '). Next: tell us what you need' });
  return getOrder(o.id);
}

// bank transfer or invoice paid outside the site (while card payments are off, or by the client's choice): the team marks it paid
export async function markPaidManually(orderId, staffName, note) {
  const o = await getOrder(orderId);
  if (!o || o.status !== 'awaiting_payment') return { error: 'Only orders waiting for payment can be marked as paid.' };
  const ref = 'MANUAL-' + o.number;
  const upd = await getClient().execute({ sql: `UPDATE orders SET status = 'requirements', paid_at = datetime('now'), payment_reference = ?,
    due_at = datetime('now', '+' || delivery_days || ' days'), updated_at = datetime('now') WHERE id = ? AND status = 'awaiting_payment'`, args: [ref, o.id] });
  if (!upd.rowsAffected) return { error: 'Only orders waiting for payment can be marked as paid.' };
  await logEvent({ orderId: o.id, actor: 'staff', kind: 'paid', body: (clip(staffName, 80) || 'CleverStack') + ': payment received. Next: tell us what you need' + (clip(note, 2000) ? '\n\n' + clip(note, 2000) : '') });
  return { order: await getOrder(o.id) };
}

// daily job: delivered orders the client did not answer for AUTO_COMPLETE_DAYS are completed (as on Fiverr)
export async function autoCompleteOrders() {
  await ensureAccountTables();
  const due = rowsOf(await getClient().execute({ sql: `SELECT id FROM orders WHERE status = 'delivered' AND delivered_at <= datetime('now', ?)`, args: ['-' + AUTO_COMPLETE_DAYS + ' days'] }));
  let n = 0;
  for (const r of due) if ((await transition(Number(r.id), 'auto_complete', { who: 'system' })).order) n++;
  return n;
}

export async function setConversation(orderId, conversationId) {
  await ensureAccountTables();
  await getClient().execute({ sql: 'UPDATE orders SET conversation_id = ? WHERE id = ?', args: [conversationId, orderId] });
}

// staff view
export async function listOrders({ status = '', q = '', limit = 100 } = {}) {
  await ensureAccountTables();
  const where = []; const args = [];
  if (STATUSES.includes(status)) { where.push('status = ?'); args.push(status); }
  if (clip(q, 100)) { where.push('(email LIKE ? OR title LIKE ? OR number LIKE ?)'); const like = '%' + clip(q, 100) + '%'; args.push(like, like, like); }
  args.push(Math.min(500, Number(limit) || 100));
  return rowsOf(await getClient().execute({ sql: `SELECT * FROM orders ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ?`, args })).map(orderRow);
}
// ---------- CRM calendar: due dates and the team's reminders ----------
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ACTIVE = ['awaiting_payment', 'requirements', 'in_progress', 'delivered'];
// the team moves the delivery date (the client sees it, with a line in the activity) and/or sets a private reminder
export async function scheduleOrder(orderId, { due, reminder, note, staffName } = {}) {
  const o = await getOrder(orderId);
  if (!o) return { error: 'Order not found.' };
  const db = getClient();
  if (due !== undefined && due !== null && due !== '') {
    if (!DAY.test(String(due))) return { error: 'Choose a delivery date.' };
    if (!ACTIVE.includes(o.status)) return { error: 'This order is ' + o.status_label.toLowerCase() + ': there is no delivery date to change.' };
    if (String(o.due_at || '').slice(0, 10) !== due) {
      await db.execute({ sql: "UPDATE orders SET due_at = ?, updated_at = datetime('now') WHERE id = ?", args: [due + ' 17:00:00', o.id] });
      await logEvent({ orderId: o.id, actor: 'staff', kind: 'due', body: (clip(staffName, 80) || 'CleverStack') + ' set the expected delivery date to ' + due + '.' });
    }
  }
  if (reminder !== undefined) {
    if (reminder && !DAY.test(String(reminder))) return { error: 'Choose a reminder date, or clear it.' };
    await db.execute({ sql: 'UPDATE orders SET reminder_at = ?, reminder_note = ? WHERE id = ?', args: [reminder || null, reminder ? clip(note, 300) : '', o.id] });
  }
  return { order: await getOrder(o.id) };
}
// everything with a date between two days (YYYY-MM-DD, inclusive): due dates of open orders, deliveries, reminders
export async function calendarOrders(from, to) {
  await ensureAccountTables();
  if (!DAY.test(String(from)) || !DAY.test(String(to))) return [];
  const r = await getClient().execute({ sql: `SELECT * FROM orders WHERE status NOT IN ('declined', 'cancelled') AND (
      (substr(due_at, 1, 10) BETWEEN ? AND ?) OR (substr(reminder_at, 1, 10) BETWEEN ? AND ?) OR (substr(delivered_at, 1, 10) BETWEEN ? AND ?)) ORDER BY due_at LIMIT 400`,
    args: [from, to, from, to, from, to] });
  return rowsOf(r).map(orderRow);
}
// for the team's morning email: late orders, orders due today or tomorrow, and reminders for today or earlier
export async function orderDigest(now = new Date()) {
  await ensureAccountTables();
  const today = now.toISOString().slice(0, 10), tomorrow = new Date(now.getTime() + 86400000).toISOString().slice(0, 10);
  const r = await getClient().execute({ sql: `SELECT * FROM orders WHERE status NOT IN ('declined', 'cancelled', 'completed') AND (
      (status IN ('requirements', 'in_progress') AND substr(due_at, 1, 10) <= ?) OR (reminder_at IS NOT NULL AND substr(reminder_at, 1, 10) <= ?)) ORDER BY due_at LIMIT 100`, args: [tomorrow, today] });
  const rows = rowsOf(r).map(orderRow);
  const due = (o) => String(o.due_at || '').slice(0, 10);
  return {
    late: rows.filter((o) => ['requirements', 'in_progress'].includes(o.status) && due(o) && due(o) < today),
    today: rows.filter((o) => ['requirements', 'in_progress'].includes(o.status) && due(o) === today),
    tomorrow: rows.filter((o) => ['requirements', 'in_progress'].includes(o.status) && due(o) === tomorrow),
    reminders: rows.filter((o) => o.reminder_at && String(o.reminder_at).slice(0, 10) <= today)
  };
}

export async function addStaffNote(orderId, staffName, body) {
  const o = await getOrder(orderId);
  if (!o) return { error: 'Order not found.' };
  if (clip(body, 4000).length < 2) return { error: 'Write the update first.' };
  await logEvent({ orderId: o.id, actor: 'staff', kind: 'update', body: (clip(staffName, 80) || 'CleverStack') + ': ' + clip(body, 4000) });
  return { order: o };
}

// ---------- Resolution Centre (buyer protection) ----------
// The client asks to cancel a paid order (with a reason); the team approves (refund) or declines with an answer.
export async function requestCancellation(user, orderId, reason) {
  const o = await getOrder(orderId);
  if (!canSee(user, o)) return { error: 'Order not found.' };
  if (!['requirements', 'in_progress', 'delivered'].includes(o.status)) return { error: 'This order cannot be cancelled now.' };
  if (o.refund_status === 'requested') return { error: 'You already asked to cancel this order. We will answer within 2 business days.' };
  if (clip(reason, 4000).length < 10) return { error: 'Please tell us why (at least a sentence), so we can help.' };
  await getClient().execute({ sql: "UPDATE orders SET refund_status = 'requested', refund_reason = ?, updated_at = datetime('now') WHERE id = ?", args: [clip(reason, 4000), o.id] });
  await logEvent({ orderId: o.id, userId: user.id, actor: 'client', kind: 'cancel_request', body: 'Asked to cancel the order\n\n' + clip(reason, 4000) });
  return { order: await getOrder(o.id) };
}
export async function declineCancellation(orderId, staffName, note) {
  const o = await getOrder(orderId);
  if (!o || o.refund_status !== 'requested') return { error: 'There is no open cancellation request on this order.' };
  if (clip(note, 4000).length < 5) return { error: 'Explain the answer to the client.' };
  await getClient().execute({ sql: "UPDATE orders SET refund_status = 'declined', updated_at = datetime('now') WHERE id = ?", args: [o.id] });
  await logEvent({ orderId: o.id, actor: 'staff', kind: 'refund_declined', body: (clip(staffName, 80) || 'CleverStack') + ': answered the cancellation request\n\n' + clip(note, 4000) });
  return { order: await getOrder(o.id) };
}

// ---------- reviews ----------
// when an order completes, the client gets a one-time link to the existing review form (verified review, lib/db.js)
async function addReviewLink(orderId) {
  try {
    const o = await getOrder(orderId);
    if (!o || o.review_token) return;
    const u = o.user_id ? await getUser(o.user_id) : null;
    const { createReviewInvite } = await import('./db.js');
    const inv = await createReviewInvite({ client_name: (u && u.name) || '', client_email: o.email, project: o.title, days: 60 });
    await getClient().execute({ sql: 'UPDATE orders SET review_token = ? WHERE id = ?', args: [inv.token, o.id] });
  } catch (e) { console.error('review link not created:', e.message); }
}
