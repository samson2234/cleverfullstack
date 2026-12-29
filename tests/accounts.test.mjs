// Client accounts and orders (lib/accounts.js, api/account.js): sign-up, login, email check, password reset,
// packages, custom offers, the order flow, privacy between accounts, and the Vercel function limit.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { call, cleanup } from './helpers.mjs';
import account, { _test } from '../api/account.js';
import * as A from '../lib/accounts.js';
import { getClient } from '../lib/db.js';
import { jobOf } from '../api/cron.js';
import { isHealthCheck } from '../api/pulse.js';

after(cleanup);
const cookieFrom = (r) => { const c = [].concat(r.headers['set-cookie'] || []).join(';'); const m = c.match(/cs_client=([^;]*)/); return m ? 'cs_client=' + m[1] : ''; };
let ipN = 0; // each request from its own address, so the sign-up and login limits do not trip between tests
const ip = () => '10.1.' + Math.floor(++ipN / 250) + '.' + (ipN % 250);
const post = (body, cookie = '', headers = {}) => call(account, { method: 'POST', url: '/api/account', body, ip: ip(), headers: { cookie, ...headers } });
const get = (url, cookie = '') => call(account, { url, ip: ip(), headers: { cookie } });
let n = 0;
const fresh = () => 'client' + (++n) + '@example.com';

test('sign up: validates, creates a session cookie, refuses duplicates and weak passwords', async () => {
  assert.equal((await post({ op: 'signup', email: 'bad', password: 'abcdefghij1', name: 'A' })).code, 400);
  assert.equal((await post({ op: 'signup', email: fresh(), password: 'short1', name: 'A' })).code, 400);
  assert.equal((await post({ op: 'signup', email: fresh(), password: 'abcdefghij1', name: '' })).code, 400);
  const email = fresh();
  const r = await post({ op: 'signup', email, password: 'Correct-horse-1', name: 'Ada Client', company: 'Ada Ltd', country: 'United Kingdom' });
  assert.equal(r.code, 200);
  assert.equal(r.body.user.email, email);
  assert.equal(r.body.user.email_verified, false);
  const sc = [].concat(r.headers['set-cookie']).join(';');
  assert.match(sc, /HttpOnly/); assert.match(sc, /Secure/); assert.match(sc, /SameSite=Lax/);
  const me = await get('/api/account?op=me', cookieFrom(r));
  assert.equal(me.code, 200);
  assert.equal(me.body.user.name, 'Ada Client');
  assert.ok(me.body.activity.some((a) => a.kind === 'signup'));
  const dup = await post({ op: 'signup', email: email.toUpperCase(), password: 'Correct-horse-1', name: 'Again' });
  assert.equal(dup.code, 409);
});

test('login and logout; wrong passwords and unknown emails get the same answer', async () => {
  const email = fresh();
  await post({ op: 'signup', email, password: 'Correct-horse-1', name: 'Bo' });
  const wrong = await post({ op: 'login', email, password: 'Wrong-horse-1' });
  const nobody = await post({ op: 'login', email: 'nobody@example.com', password: 'Wrong-horse-1' });
  assert.equal(wrong.code, 401); assert.equal(nobody.code, 401); assert.equal(wrong.body.error, nobody.body.error);
  const ok = await post({ op: 'login', email, password: 'Correct-horse-1' });
  assert.equal(ok.code, 200);
  const c = cookieFrom(ok);
  assert.equal((await get('/api/account?op=me', c)).code, 200);
  await post({ op: 'logout' }, c);
  assert.equal((await get('/api/account?op=me', c)).code, 401);
  assert.equal((await get('/api/account?op=me')).code, 401);
});

test('sign-ups are limited per address', async () => {
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await call(account, { method: 'POST', url: '/api/account', ip: '10.9.9.9', body: { op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'R' } })).code);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);
});

test('posts from other websites are refused; redirects after sign-in stay on this site', async () => {
  const r = await post({ op: 'login', email: 'x@example.com', password: 'y' }, '', { origin: 'https://evil.example' });
  assert.equal(r.code, 403);
  assert.equal(_test.sameSite({ headers: { origin: 'https://cleverstack.dev' } }), true);
  assert.equal(_test.safeNext('//evil.example/x'), '/account');
  assert.equal(_test.safeNext('https://evil.example'), '/account');
  assert.equal(_test.safeNext('/order?id=3'), '/order?id=3');
});

test('email check: one-time link, past chats and payments appear only after verifying', async () => {
  const email = fresh();
  const db = getClient();
  // a past payment with this email (lib/payments.js table)
  await db.execute(`CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT NOT NULL UNIQUE, invoice TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL, company TEXT NOT NULL DEFAULT '', amount_minor INTEGER NOT NULL, currency TEXT NOT NULL, gateway TEXT NOT NULL, gateway_ref TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', created_at TEXT DEFAULT (datetime('now')), paid_at TEXT)`);
  await db.execute({ sql: "INSERT INTO payments (reference, email, amount_minor, currency, gateway, status) VALUES (?, ?, 50000, 'USD', 'stripe', 'paid')", args: ['CS-PAST' + n, email] });
  const s = await A.signup({ email, password: 'Correct-horse-1', name: 'Cy' });
  const r = await post({ op: 'login', email, password: 'Correct-horse-1' });
  const c = cookieFrom(r);
  assert.equal((await get('/api/account?op=me', c)).body.payments.length, 0, 'hidden until verified');
  assert.equal((await post({ op: 'verify', token: 'not-a-token' })).code, 400);
  const v = await post({ op: 'verify', token: s.verifyToken });
  assert.equal(v.code, 200); assert.equal(v.body.user.email_verified, true);
  assert.equal((await post({ op: 'verify', token: s.verifyToken })).code, 400, 'single use');
  const me = await get('/api/account?op=me', c);
  assert.equal(me.body.payments.length, 1);
  assert.equal(me.body.payments[0].amount, 'USD 500.00');
});

test('password reset: same answer for unknown emails, link works once, signs other devices out', async () => {
  const email = fresh();
  await post({ op: 'signup', email, password: 'Correct-horse-1', name: 'Di' });
  const old = cookieFrom(await post({ op: 'login', email, password: 'Correct-horse-1' }));
  const a = await post({ op: 'forgot', email });
  const b = await post({ op: 'forgot', email: 'nobody@example.com' });
  assert.equal(a.code, 200); assert.deepEqual(a.body, b.body);
  const { token } = await A.requestReset(email);
  assert.equal((await post({ op: 'reset', token, password: 'weak' })).code, 400);
  const r = await post({ op: 'reset', token, password: 'New-horse-22' });
  assert.equal(r.code, 200);
  assert.equal(r.body.user.email_verified, true, 'the link proves the mailbox');
  assert.equal((await post({ op: 'reset', token, password: 'Other-horse-33' })).code, 400, 'single use');
  assert.equal((await get('/api/account?op=me', old)).code, 401, 'old session ended');
  assert.equal((await post({ op: 'login', email, password: 'New-horse-22' })).code, 200);
});

test('package order: priced on the server, then paid, requirements, delivery, revision, approval', async () => {
  const email = fresh();
  const c = cookieFrom(await post({ op: 'signup', email, password: 'Correct-horse-1', name: 'Eve' }));
  assert.equal((await post({ op: 'order_package', package: 'nope' }, c)).code, 400);
  const o = (await post({ op: 'order_package', package: 'business', notes: 'A site for my bakery', amount_minor: 1 }, c)).body.order;
  assert.equal(o.status, 'awaiting_payment');
  assert.equal(o.amount, 'USD 999.00', 'the price comes from the package, not the browser');
  assert.equal(o.revisions_allowed, 2);
  assert.match(o.number, /^ORD-\d+$/);
  // requirements are not possible before payment
  assert.equal((await post({ op: 'order_action', id: o.id, action: 'requirements', note: 'Homepage and menu' }, c)).code, 400);
  // a payment for the wrong amount does not move the order
  assert.equal(await A.markOrderPaid({ invoice: o.number, amount_minor: 100, currency: 'USD', reference: 'CS-WRONG' }), null);
  const paid = await A.markOrderPaid({ invoice: o.number, amount_minor: 99900, currency: 'USD', reference: 'CS-OK' + n });
  assert.equal(paid.status, 'requirements');
  assert.ok(paid.due_at);
  assert.equal(await A.markOrderPaid({ invoice: o.number, amount_minor: 99900, currency: 'USD', reference: 'CS-OK' + n }), null, 'webhooks repeat; counted once');
  const req = await post({ op: 'order_action', id: o.id, action: 'requirements', note: 'Homepage, menu, and an order form.' }, c);
  assert.equal(req.body.order.status, 'in_progress');
  assert.ok(req.body.order.conversation_id, 'the order gets its chat');
  // only the team can deliver
  assert.equal((await post({ op: 'order_action', id: o.id, action: 'deliver' }, c)).code, 400);
  assert.equal((await A.transition(o.id, 'deliver', { who: 'staff', staffName: 'Henry', note: 'Here is the site' })).order.status, 'delivered');
  const rev = await post({ op: 'order_action', id: o.id, action: 'revision', note: 'Bigger logo please' }, c);
  assert.equal(rev.body.order.status, 'in_progress'); assert.equal(rev.body.order.revisions_used, 1);
  await A.transition(o.id, 'deliver', { who: 'staff', staffName: 'Henry' });
  await post({ op: 'order_action', id: o.id, action: 'revision', note: 'Change the colours' }, c);
  await A.transition(o.id, 'deliver', { who: 'staff', staffName: 'Henry' });
  const third = await post({ op: 'order_action', id: o.id, action: 'revision', note: 'One more change' }, c);
  assert.equal(third.code, 400, 'only 2 revisions in this package');
  const done = await post({ op: 'order_action', id: o.id, action: 'approve' }, c);
  assert.equal(done.body.order.status, 'completed');
  const page = await get('/api/account?op=order&id=' + o.id, c);
  assert.deepEqual(page.body.events.map((e) => e.kind), ['ordered', 'payment_mismatch', 'paid', 'requirements', 'deliver', 'revision', 'deliver', 'revision', 'deliver', 'approve']);
  assert.equal(page.body.order.email, undefined, 'no internal fields');
});

test('custom offer: sent to an email before sign-up, visible only once that email is verified', async () => {
  const email = fresh();
  const off = (await A.createOffer({ email, title: 'Booking app', description: 'Web app with bookings', amount: 2500, revisions: 3, days: 21, staffName: 'Henry' })).order;
  assert.equal(off.status, 'offer'); assert.equal(off.user_id, null);
  const s = await A.signup({ email, password: 'Correct-horse-1', name: 'Fay' });
  const c = cookieFrom(await post({ op: 'login', email, password: 'Correct-horse-1' }));
  assert.equal((await get('/api/account?op=me', c)).body.orders.length, 0, 'not before verifying');
  assert.equal((await get('/api/account?op=order&id=' + off.id, c)).code, 404);
  await A.verifyEmail(s.verifyToken);
  const me = await get('/api/account?op=me', c);
  assert.equal(me.body.orders.length, 1);
  assert.equal(me.body.orders[0].amount, 'USD 2,500.00');
  const acc = await post({ op: 'order_action', id: off.id, action: 'accept' }, c);
  assert.equal(acc.body.order.status, 'awaiting_payment');
  assert.equal((await post({ op: 'order_action', id: off.id, action: 'accept' }, c)).code, 400, 'not twice');
});

test('one client cannot see or change another client\'s order', async () => {
  const a = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Gil' }));
  const b = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Hal' }));
  const o = (await post({ op: 'order_package', package: 'starter' }, a)).body.order;
  assert.equal((await get('/api/account?op=order&id=' + o.id, b)).code, 404);
  assert.equal((await post({ op: 'order_action', id: o.id, action: 'decline' }, b)).code, 400);
  assert.equal((await post({ op: 'order_pay', id: o.id }, b)).code, 404);
  assert.equal((await get('/api/account?op=me', b)).body.orders.length, 0);
});

test('delivered orders complete by themselves after 3 days', async () => {
  const c = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Ivy' }));
  const o = (await post({ op: 'order_package', package: 'seo' }, c)).body.order;
  await A.markOrderPaid({ invoice: o.number, amount_minor: 54900, currency: 'USD', reference: 'CS-AUTO' + n });
  await post({ op: 'order_action', id: o.id, action: 'requirements', note: 'Please audit example.com' }, c);
  await A.transition(o.id, 'deliver', { who: 'staff' });
  assert.equal(await A.autoCompleteOrders(), 0, 'not yet');
  await getClient().execute({ sql: "UPDATE orders SET delivered_at = datetime('now', '-4 days') WHERE id = ?", args: [o.id] });
  assert.equal(await A.autoCompleteOrders(), 1);
  assert.equal((await A.getOrder(o.id)).status, 'completed');
});

test('Google sign-in stays hidden until its keys are set; config lists the packages', async () => {
  const r = await get('/api/account?op=config');
  assert.equal(r.body.google, false);
  assert.equal(r.body.packages.find((p) => p.key === 'starter').amount, 'USD 499.00');
  assert.equal((await get('/api/account?op=google')).code, 404);
  // linking by verified email
  const email = fresh();
  const s = await A.signup({ email, password: 'Correct-horse-1', name: 'Jo' });
  const g = await A.googleSignIn({ sub: 'g-' + n, email, name: 'Jo G' });
  assert.equal(g.id, s.user.id); assert.equal(g.google, true); assert.equal(g.email_verified, true);
  const brandNew = await A.googleSignIn({ sub: 'g-new-' + n, email: fresh(), name: 'New' });
  assert.equal(brandNew.email_verified, true); assert.equal(brandNew.has_password, false);
});

test('the site stays within Vercel Hobby\'s 12 functions; old cron and health addresses still work', () => {
  const fns = fs.readdirSync(new URL('../api/', import.meta.url)).filter((f) => f.endsWith('.js'));
  assert.ok(fns.length <= 12, fns.length + ' functions');
  const v = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  for (const c of v.crons) assert.ok(jobOf(c.path), c.path);
  assert.equal(jobOf('/api/cron-daily'), 'daily'); assert.equal(jobOf('/api/cron-weekly'), 'weekly'); assert.equal(jobOf('/api/cron'), null);
  assert.equal(isHealthCheck('/api/health?deep=1'), true); assert.equal(isHealthCheck('/api/pulse?health=1&deep=1'), true); assert.equal(isHealthCheck('/api/pulse'), false);
  const rw = v.rewrites.map((r) => r.source + ' -> ' + r.destination);
  for (const s of ['/api/health -> /api/pulse?health=1', '/api/cron-daily -> /api/cron?job=daily', '/api/cron-weekly -> /api/cron?job=weekly']) assert.ok(rw.includes(s), s);
});

test('team (CRM): send an offer, deliver, post updates; viewers cannot change orders', async () => {
  const admin = (await import('../api/admin.js')).default;
  const { ADMIN } = await import('./helpers.mjs');
  const adm = (body) => call(admin, { method: 'POST', url: '/api/admin', body, headers: ADMIN });
  const bad = await adm({ action: 'offer_create', email: 'nope', title: 'X', amount: 10 });
  assert.equal(bad.code, 400);
  const email = fresh();
  const r = await adm({ action: 'offer_create', email, title: 'Landing page', description: 'One page', amount: '650', currency: 'GBP', revisions: 1, days: 7 });
  assert.equal(r.code, 200); assert.equal(r.body.order.status, 'offer'); assert.equal(r.body.order.currency, 'GBP'); assert.equal(r.body.emailed, false);
  const list = await call(admin, { url: '/api/admin?view=orders&q=' + encodeURIComponent(email), headers: ADMIN });
  assert.equal(list.body.orders.length, 1);
  const id = r.body.order.id;
  assert.equal((await adm({ action: 'order_deliver', id })).code, 400, 'cannot deliver an offer');
  assert.equal((await adm({ action: 'order_update', id, note: 'Draft ready for review' })).code, 200);
  const one = await call(admin, { url: '/api/admin?view=order&id=' + id, headers: ADMIN });
  assert.deepEqual(one.body.events.map((e) => e.kind), ['offer_sent', 'update']);
  assert.equal((await adm({ action: 'order_cancel', id, note: 'Client chose another option' })).body.order.status, 'cancelled');
  const { can } = await import('../lib/staff.js');
  assert.equal(can('viewer', { kind: 'action', action: 'offer_create' }), false);
  assert.equal(can('sales', { kind: 'action', action: 'offer_create' }), true);
});

test('notifications: team and system events reach the client; the header gets a hint cookie and unread count', async () => {
  const email = fresh();
  const s = await post({ op: 'signup', email, password: 'Correct-horse-1', name: 'Jo Bell' });
  const sc = [].concat(s.headers['set-cookie']).join(';');
  assert.match(sc, /cs_in=1/, 'hint cookie for account-nav.js');
  assert.doesNotMatch([].concat(s.headers['set-cookie']).find((x) => /^cs_in=/.test(x)), /HttpOnly/, 'the hint is readable by the page (it holds nothing secret)');
  const c = cookieFrom(s);
  assert.equal((await get('/api/account?op=nav', c)).body.unread, 0);
  const o = (await post({ op: 'order_package', package: 'starter' }, c)).body.order;
  await A.markOrderPaid({ invoice: o.number, amount_minor: 49900, currency: 'USD', reference: 'CS-N' + n });
  await post({ op: 'order_action', id: o.id, action: 'requirements', note: 'A simple site for my studio' }, c);
  await A.transition(o.id, 'deliver', { who: 'staff', staffName: 'Henry' });
  const nav = await get('/api/account?op=nav', c);
  assert.equal(nav.body.user.name, 'Jo Bell');
  assert.equal(nav.body.unread, 2, 'paid + delivered; the client\'s own actions do not notify them');
  const list = (await get('/api/account?op=notifications', c)).body.notifications;
  assert.match(list[0].title, /delivery is ready/); assert.equal(list[0].link, '/order?id=' + o.id);
  assert.equal((await post({ op: 'notifications_read', ids: [list[0].id] }, c)).body.unread, 1);
  assert.equal((await post({ op: 'notifications_read', ids: 'all' }, c)).body.unread, 0);
  // a team chat message notifies a verified account with that email, and nobody else
  await A.notifyEmail(email, { kind: 'message', title: 'New message', link: '/account#messages' });
  assert.equal(await A.unreadCount(s.body.user.id), 0, 'not verified yet');
  const out = await post({ op: 'logout' }, c);
  assert.match([].concat(out.headers['set-cookie']).join(';'), /cs_in=;/);
  assert.equal((await get('/api/account?op=nav')).code, 401);
});

test('buyer protection: cancel before paying, ask to cancel after, the team approves or declines', async () => {
  const c = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Kai' }));
  const a = (await post({ op: 'order_package', package: 'starter' }, c)).body.order;
  const w = await post({ op: 'order_action', id: a.id, action: 'withdraw' }, c);
  assert.equal(w.body.order.status, 'cancelled', 'unpaid orders can be cancelled freely');
  const o = (await post({ op: 'order_package', package: 'business' }, c)).body.order;
  assert.equal((await post({ op: 'cancel_request', id: o.id, reason: 'Changed my mind' }, c)).code, 400, 'nothing to refund before payment');
  await A.markOrderPaid({ invoice: o.number, amount_minor: 99900, currency: 'USD', reference: 'CS-R' + n });
  assert.equal((await post({ op: 'order_action', id: o.id, action: 'withdraw' }, c)).code, 400, 'paid orders go through the Resolution Centre');
  assert.equal((await post({ op: 'cancel_request', id: o.id, reason: 'no' }, c)).code, 400, 'needs a reason');
  const r = await post({ op: 'cancel_request', id: o.id, reason: 'My plans changed and I no longer need the site.' }, c);
  assert.equal(r.code, 200); assert.equal(r.body.order.refund_status, 'requested'); assert.equal(r.body.order.status, 'requirements');
  assert.equal((await post({ op: 'cancel_request', id: o.id, reason: 'Asking again for the same order.' }, c)).code, 400, 'one open request at a time');
  const admin = (await import('../api/admin.js')).default;
  const { ADMIN } = await import('./helpers.mjs');
  const adm = (body) => call(admin, { method: 'POST', url: '/api/admin', body, headers: ADMIN });
  assert.equal((await adm({ action: 'refund_decline', id: o.id, note: '' })).code, 400, 'the client gets an explanation');
  const d = await adm({ action: 'refund_decline', id: o.id, note: 'We have already started; let us talk first.' });
  assert.equal(d.body.order.refund_status, 'declined'); assert.equal(d.body.order.status, 'requirements');
  await post({ op: 'cancel_request', id: o.id, reason: 'Still want to cancel, sorry.' }, c);
  const ok = await adm({ action: 'refund_approve', id: o.id, note: 'Refunded in full.' });
  assert.equal(ok.body.order.status, 'cancelled'); assert.equal(ok.body.order.refund_status, 'approved');
  const kinds = (await get('/api/account?op=order&id=' + o.id, c)).body.events.map((e) => e.kind);
  assert.deepEqual(kinds, ['ordered', 'paid', 'cancel_request', 'refund_declined', 'cancel_request', 'refund_approved']);
  const { can } = await import('../lib/staff.js');
  assert.equal(can('sales', { kind: 'action', action: 'refund_approve' }), false, 'refunds: owner and admins only');
  assert.equal(can('sales', { kind: 'action', action: 'refund_decline' }), true);
  assert.equal(can('admin', { kind: 'action', action: 'refund_approve' }), true);
});

test('late orders are flagged; completed orders get a one-time review link', async () => {
  const c = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Lee' }));
  const o = (await post({ op: 'order_package', package: 'seo' }, c)).body.order;
  await A.markOrderPaid({ invoice: o.number, amount_minor: 54900, currency: 'USD', reference: 'CS-L' + n });
  assert.equal((await A.getOrder(o.id)).late, false);
  await getClient().execute({ sql: "UPDATE orders SET due_at = datetime('now', '-1 day') WHERE id = ?", args: [o.id] });
  assert.equal((await A.getOrder(o.id)).late, true);
  await post({ op: 'order_action', id: o.id, action: 'requirements', note: 'Audit my site please' }, c);
  await A.transition(o.id, 'deliver', { who: 'staff' });
  assert.equal((await A.getOrder(o.id)).late, false, 'delivered is not late');
  const done = (await post({ op: 'order_action', id: o.id, action: 'approve' }, c)).body.order;
  assert.match(done.review_link, /\/review\?t=/);
  assert.equal(done.review_token, undefined, 'the raw token stays inside the link');
});

test('pricing cards and the header lead to accounts, not the calendar', () => {
  const pricing = fs.readFileSync(new URL('../pricing.html', import.meta.url), 'utf8');
  assert.deepEqual(pricing.match(/account\?order=[a-z]+/g), ['account?order=starter', 'account?order=business', 'account?order=ecommerce', 'account?order=webapp', 'account?order=seo', 'account?order=redesign']);
  for (const p of ['../index.html', '../about.html', '../blog/seo-tips-2026.html']) {
    const h = fs.readFileSync(new URL(p, import.meta.url), 'utf8');
    const header = h.slice(h.indexOf('<header class="site-header"'), h.indexOf('</header>'));
    assert.match(header, /href="\/signup"[^>]*data-acct-join/); assert.match(header, /href="\/login"/);
    assert.doesNotMatch(header, /calendly/); assert.match(h, /account-nav\.js\?v=[0-9a-f]{8}/);
  }
  assert.match(fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /data-i18n="hero\.cta_join"/);
});

test('while card payments are off: the order page knows, and the team can mark a bank transfer as paid', async () => {
  assert.equal((await get('/api/account?op=config')).body.pay_ready, false, 'no gateway keys in tests');
  const c = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Max' }));
  const o = (await post({ op: 'order_package', package: 'starter' }, c)).body.order;
  assert.equal((await post({ op: 'order_pay', id: o.id }, c)).code, 503, 'Pay explains instead of failing');
  const admin = (await import('../api/admin.js')).default;
  const { ADMIN } = await import('./helpers.mjs');
  const r = await call(admin, { method: 'POST', url: '/api/admin', body: { action: 'order_mark_paid', id: o.id, note: 'Bank transfer received' }, headers: ADMIN });
  assert.equal(r.code, 200); assert.equal(r.body.order.status, 'requirements'); assert.ok(r.body.order.due_at);
  assert.equal((await call(admin, { method: 'POST', url: '/api/admin', body: { action: 'order_mark_paid', id: o.id }, headers: ADMIN })).code, 400, 'once only');
  const n = (await get('/api/account?op=notifications', c)).body.notifications;
  assert.match(n[0].title, /Payment received/);
  const { can } = await import('../lib/staff.js');
  assert.equal(can('sales', { kind: 'action', action: 'order_mark_paid' }), false);
});

test('buyer protection is published: no draft note, linked from the Terms and every footer', () => {
  const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  assert.doesNotMatch(read('buyer-protection.html'), /Draft for the owner/);
  assert.doesNotMatch(read('terms.html'), /non-refundable deposit/);
  assert.match(read('terms.html'), /href="\/buyer-protection"/);
  for (const p of ['index.html', 'about.html', 'blog/seo-tips-2026.html']) assert.match(read(p), /<a href="\/buyer-protection" data-i18n="footer\.link_buyer">Buyer Protection<\/a>/, p);
});

test('every sign-up is a CRM lead; tips can be switched off at sign-up or in Settings', async () => {
  const email = fresh();
  const r = await post({ op: 'signup', email, password: 'Correct-horse-1', name: 'Nia Lead', company: 'Nia Co', country: 'Canada', no_marketing: true });
  assert.equal(r.code, 200); assert.equal(r.body.user.marketing, false);
  const db = getClient();
  const sub = (await db.execute({ sql: "SELECT source, company FROM submissions WHERE email = ? ORDER BY id DESC LIMIT 1", args: [email] })).rows[0];
  assert.equal(sub.source, 'account sign-up'); assert.equal(sub.company, 'Nia Co');
  assert.ok((await db.execute({ sql: 'SELECT id FROM contacts WHERE lower(email) = ?', args: [email] })).rows.length, 'in Clients & Contacts');
  const c = cookieFrom(r);
  assert.equal((await post({ op: 'prefs', marketing: true }, c)).body.user.marketing, true);
  const admin = (await import('../api/admin.js')).default;
  const { ADMIN } = await import('./helpers.mjs');
  const list = await call(admin, { url: '/api/admin?view=accounts&q=' + encodeURIComponent(email), headers: ADMIN });
  assert.equal(list.body.accounts.length, 1); assert.equal(list.body.accounts[0].company, 'Nia Co');
});

test('lifecycle emails: order reminders once each, tips only when allowed, never to unsubscribed people', async () => {
  const { runLifecycle } = await import('../lib/lifecycle.js');
  const db = getClient();
  const sentTo = [];
  const send = async (m) => { sentTo.push([m.to, m.subject]); return { ok: true }; };
  await runLifecycle({ send, max: 500 }); sentTo.length = 0; // clear what earlier tests left due
  const email = fresh();
  const c = cookieFrom(await post({ op: 'signup', email, password: 'Correct-horse-1', name: 'Oli' }));
  const o = (await post({ op: 'order_package', package: 'starter' }, c)).body.order;
  await A.markOrderPaid({ invoice: o.number, amount_minor: 49900, currency: 'USD', reference: 'CS-LC' + n });
  await db.execute({ sql: "UPDATE orders SET paid_at = datetime('now', '-2 days') WHERE id = ?", args: [o.id] });
  await db.execute({ sql: "UPDATE client_users SET created_at = datetime('now', '-2 days') WHERE email = ?", args: [email] });
  await runLifecycle({ send });
  const mine = sentTo.filter(([to]) => to === email).map(([, s]) => s);
  assert.ok(mine.some((s) => /requirements/.test(s)), 'requirements reminder');
  assert.ok(mine.some((s) => /get the best/.test(s)), 'welcome tips');
  assert.ok(!mine.some((s) => /packages|Fixed-price/.test(s)), 'no "pick a package" for someone who ordered');
  sentTo.length = 0; await runLifecycle({ send });
  assert.equal(sentTo.filter(([to]) => to === email).length, 0, 'each email once');
  // tips off, or unsubscribed: no marketing
  const e2 = fresh(), e3 = fresh();
  await post({ op: 'signup', email: e2, password: 'Correct-horse-1', name: 'Pat', no_marketing: true });
  await post({ op: 'signup', email: e3, password: 'Correct-horse-1', name: 'Quin' });
  await db.execute({ sql: "UPDATE client_users SET created_at = datetime('now', '-4 days') WHERE email IN (?, ?)", args: [e2, e3] });
  await db.execute({ sql: "UPDATE contacts SET unsubscribed_at = datetime('now') WHERE lower(email) = ?", args: [e3] });
  sentTo.length = 0; await runLifecycle({ send });
  assert.equal(sentTo.filter(([to]) => to === e2 || to === e3).length, 0);
  const log = (await db.execute({ sql: "SELECT type FROM email_log WHERE to_email = ? AND type LIKE 'client_%'", args: [email] })).rows.map((r) => r.type);
  assert.ok(log.includes('client_req_1'), 'shown in the CRM Email Log');
});

test('service pages lead to ordering or a custom offer instead of the calendar', () => {
  const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  // every service page: Basic, Standard and Premium, each with its own Order now, plus a custom offer in the chat
  assert.match(read('hire-frontend-developers.html'), /<a href="\/account\?order=frontend-standard" class="btn btn-primary" data-i18n="cta\.order_now">Order now/);
  assert.match(read('n8n-automation.html'), /<a href="\/account\?order=n8n-basic" class="btn btn-ghost" data-i18n="cta\.order_now">Order now/);
  assert.match(read('n8n-automation.html'), /data-chat-open data-chat-msg="Hi, I would like a custom offer for n8n &amp; Make\.com Automation\. " data-i18n="cta\.custom_offer">Get a custom offer/);
  assert.match(read('pricing.html'), /<a href="\/account#new" class="btn btn-primary" data-i18n="cta\.order_now">Order now/);
  for (const p of ['index.html', 'hire-frontend-developers.html', 'shopify-development.html', 'web-development-uk.html']) assert.doesNotMatch(read(p), />Get a fixed quote</, p);
  assert.match(read('account.html'), /data-chat-open>tell us about something custom/);
  assert.match(read('account.html'), /data-chat-msg="Hi, I would like a quote for ">Ask for a quote/);
});

test('packages: edited as drafts in the CRM, live only after publishing; removed ones cannot be ordered; sales cannot edit', async () => {
  const admin = (await import('../api/admin.js')).default;
  const { ADMIN } = await import('./helpers.mjs');
  const adm = (body) => call(admin, { method: 'POST', url: '/api/admin', body, headers: ADMIN });
  const list = (await call(admin, { url: '/api/admin?view=packages', headers: ADMIN })).body.packages;
  assert.ok(list.length >= 6); const starter = list.find((p) => p.key === 'starter');
  assert.ok(starter.live.questions.length >= 3, 'starter has requirement questions');
  const edit = { ...starter.live, price: '549', features: ['Up to 5 pages', 'Contact form'], questions: [...starter.live.questions, { text: 'Preferred colours?', type: 'text' }] };
  assert.equal((await adm({ action: 'pkg_save', key: 'starter', package: edit })).code, 200);
  const { clearPackageCache } = await import('../lib/packages.js'); clearPackageCache();
  assert.equal((await get('/api/account?op=config')).body.packages.find((p) => p.key === 'starter').amount_minor, 49900, 'drafts are not live');
  assert.equal((await adm({ action: 'pkg_publish', key: 'starter' })).code, 200);
  const live = (await get('/api/account?op=config')).body.packages.find((p) => p.key === 'starter');
  assert.equal(live.amount_minor, 54900); assert.equal(live.edited, true); assert.deepEqual(live.features, ['Up to 5 pages', 'Contact form']);
  const c = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Pia' }));
  const o = (await post({ op: 'order_package', package: 'starter' }, c)).body.order;
  assert.equal(o.amount, 'USD 549.00', 'new orders use the published price');
  assert.ok(o.questions.some((q) => q.text === 'Preferred colours?'), 'the order keeps its own questions');
  // a new package, then removing it
  assert.equal((await adm({ action: 'pkg_create', key: 'Landing Page!', package: { name: 'Landing Page', price: 299, currency: 'USD', revisions: 1, days: 5, features: 'One page', questions: [] } })).code, 200);
  assert.equal((await adm({ action: 'pkg_publish', key: 'landingpage' })).code, 200);
  assert.ok((await get('/api/account?op=config')).body.packages.some((p) => p.key === 'landingpage'));
  assert.equal((await adm({ action: 'pkg_hide', key: 'landingpage' })).code, 200);
  assert.ok(!(await get('/api/account?op=config')).body.packages.some((p) => p.key === 'landingpage'));
  assert.equal((await post({ op: 'order_package', package: 'landingpage' }, c)).code, 400);
  assert.equal((await adm({ action: 'pkg_save', key: 'starter', package: { ...edit, questions: [{ text: 'Pick', type: 'choice', options: 'only one' }] } })).code, 400, 'choice questions need 2 answers');
  const { can } = await import('../lib/staff.js');
  assert.equal(can('sales', { kind: 'action', action: 'pkg_publish' }), false);
  // put the starter price back for the other tests
  await adm({ action: 'pkg_save', key: 'starter', package: { ...starter.live, price: 499 } }); await adm({ action: 'pkg_publish', key: 'starter' });
});

test('requirements: answered question by question, required ones enforced; the work starts and the order chat gets them', async () => {
  const c = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Rae' }));
  const o = (await post({ op: 'order_package', package: 'starter' }, c)).body.order;
  assert.ok(o.conversation_id, 'the order chat exists from the start (for payment links)');
  await A.markOrderPaid({ invoice: o.number, amount_minor: o.amount_minor, currency: 'USD', reference: 'CS-RQ' + n });
  const qs = (await get('/api/account?op=order&id=' + o.id, c)).body.order.questions;
  const answers = {};
  for (const q of qs) answers[q.id] = q.type === 'text' ? 'Answer for ' + q.id : q.type === 'multi' ? [q.options[0], q.options[1]] : q.options[0];
  const missing = { ...answers }; delete missing[qs.find((q) => q.required).id];
  assert.equal((await post({ op: 'order_action', id: o.id, action: 'requirements', answers: missing }, c)).code, 400);
  const r = await post({ op: 'order_action', id: o.id, action: 'requirements', answers }, c);
  assert.equal(r.code, 200); assert.equal(r.body.order.status, 'in_progress');
  assert.ok(Array.isArray(r.body.events) && r.body.events.length >= 3, 'actions answer with the whole order view (no second request)');
  assert.match(r.body.order.requirements, new RegExp(qs[0].text.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const { getMessages } = await import('../lib/messages.js');
  const msgs = await getMessages(r.body.order.conversation_id);
  assert.ok((msgs.messages || msgs).some((m) => /My requirements/.test(m.body)), 'requirements land in the order chat');
});

test('team: message the client from the order (as Henry at CleverStack), deliver with files the client can download, client panel', async () => {
  const admin = (await import('../api/admin.js')).default;
  const { ADMIN } = await import('./helpers.mjs');
  const adm = (body) => call(admin, { method: 'POST', url: '/api/admin', body, headers: ADMIN });
  const email = fresh();
  const s = await post({ op: 'signup', email, password: 'Correct-horse-1', name: 'Sol' });
  const c = cookieFrom(s);
  await getClient().execute({ sql: 'UPDATE client_users SET email_verified = 1 WHERE email = ?', args: [email] });
  const o = (await post({ op: 'order_package', package: 'seo' }, c)).body.order;
  const m = await adm({ action: 'order_message', id: o.id, body: 'Here is your payment link: https://pay.example/123' });
  assert.equal(m.code, 200);
  const notes = (await get('/api/account?op=notifications', c)).body.notifications;
  assert.equal(notes[0].title, 'New message from Henry at CleverStack');
  assert.equal((await adm({ action: 'order_mark_paid', id: o.id })).code, 200);
  assert.equal((await adm({ action: 'order_start', id: o.id, note: 'Requirements received in the chat' })).body.order.status, 'in_progress', 'skip requirements');
  const { saveFile } = await import('../lib/messages.js');
  const f = await saveFile(o.conversation_id, { name: 'audit-report.txt', data: Buffer.from('SEO audit for example.com') });
  const d = await adm({ action: 'order_deliver', id: o.id, note: 'Your audit is attached', files: [f] });
  assert.equal(d.body.order.status, 'delivered'); assert.equal(d.body.order.delivery[0].name, 'audit-report.txt');
  const dl = await get('/api/account?op=order_file&id=' + o.id + '&file=' + f.id, c);
  assert.equal(dl.code, 200); assert.equal(String(dl.body), 'SEO audit for example.com');
  const other = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Tam' }));
  assert.equal((await get('/api/account?op=order_file&id=' + o.id + '&file=' + f.id, other)).code, 404, 'only the order\'s client');
  const panel = await call(admin, { url: '/api/admin?view=account&id=' + s.body.user.id, headers: ADMIN });
  assert.equal(panel.code, 200); assert.equal(panel.body.orders[0].number, o.number);
  assert.ok(panel.body.chats.length >= 1); assert.ok(panel.body.activity.some((a) => a.kind === 'deliver'));
});

test('service pages: three packages each, three questions each, ordered online; CRM calendar and private reminders', async () => {
  const SPK = (await import('../lib/service-packages.cjs')).default;
  assert.ok(SPK.SERVICES.length >= 28);
  for (const s of SPK.SERVICES) assert.equal(s.tiers.length, 3, s.slug);
  for (const p of Object.values(SPK.records())) assert.equal(p.questions.length, 3, p.name + ': 3 questions');
  // the public config: a service page gets its own three, the pricing page keeps its six
  const svc = (await get('/api/account?op=config&svc=n8n-automation')).body.packages;
  assert.deepEqual(svc.map((p) => p.key), ['n8n-basic', 'n8n-standard', 'n8n-premium']);
  const general = (await get('/api/account?op=config')).body.packages;
  assert.ok(general.length >= 6 && general.every((p) => !p.service), 'pricing page: no service packages');
  assert.ok((await get('/api/account?op=config&pkg=n8n-basic')).body.packages.some((p) => p.key === 'n8n-basic'), 'order= link finds its package');
  // order a Standard package: its three questions come with it
  const c = cookieFrom(await post({ op: 'signup', email: fresh(), password: 'Correct-horse-1', name: 'Tia' }));
  const o = (await post({ op: 'order_package', package: 'marketplace-standard' }, c)).body.order;
  assert.equal(o.amount_minor, 250000); assert.equal(o.questions.length, 3);
  // the team sets a delivery date and a private reminder; both show on the calendar, the reminder never reaches the client
  const admin = (await import('../api/admin.js')).default;
  const { ADMIN } = await import('./helpers.mjs');
  const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const r = await call(admin, { method: 'POST', url: '/api/admin', headers: ADMIN, body: { action: 'order_schedule', id: o.id, reminder: day, note: 'Chase the logo' } });
  assert.equal(r.code, 200); assert.equal(r.body.order.reminder_note, 'Chase the logo');
  assert.equal((await call(admin, { method: 'POST', url: '/api/admin', headers: ADMIN, body: { action: 'order_schedule', id: o.id, reminder: 'soon' } })).code, 400);
  const cal = (await call(admin, { url: '/api/admin?view=calendar&from=' + day + '&to=' + day, headers: ADMIN })).body.orders;
  assert.ok(cal.some((x) => x.id === o.id), 'reminder on the calendar');
  const mine = (await get('/api/account?op=order&id=' + o.id, c)).body.order;
  assert.equal(mine.reminder_note, undefined, 'reminders are for the team only');
  const digest = await A.orderDigest(new Date(Date.now() + 3 * 86400000));
  assert.ok(digest.reminders.some((x) => x.id === o.id), 'in the morning email on the day');
});

test('Clevy AI assistant: off without a key, cleans the conversation, saves an email as a lead once', async () => {
  const C = await import('../lib/clevy.js');
  const had = process.env.ANTHROPIC_API_KEY, hadG = process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.GEMINI_API_KEY;
  assert.equal(C.clevyOn(), false);
  assert.equal((await get('/api/account?op=config')).body.clevy, false, 'config tells the site Clevy is off');
  // the conversation: starts and ends with the visitor, alternates, and is trimmed
  assert.equal(C.cleanHistory([{ role: 'assistant', content: 'Hi' }]), null);
  const h = C.cleanHistory([{ role: 'assistant', content: 'Hi' }, { role: 'user', content: 'a' }, { role: 'user', content: 'b' }, { role: 'system', content: 'x' }]);
  assert.deepEqual(h, [{ role: 'user', content: 'a\nb' }]);
  assert.ok(C.cleanHistory(Array.from({ length: 41 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x'.repeat(1400) }))).length <= 9);
  assert.equal(C.emailIn([{ role: 'user', content: 'I am Ann, ann@Example.com, need a site' }]), 'ann@example.com');
  // with Clevy off the reply hands over to the team, and an email still becomes a CRM lead, once per chat
  const sid = 'test' + Date.now(), msgs = [{ role: 'user', content: 'Quote please, my email is lead' + Date.now() + '@example.com' }];
  const r1 = await post({ op: 'clevy', sid, messages: msgs });
  assert.equal(r1.code, 200); assert.equal(r1.body.off, true); assert.equal(r1.body.lead, true);
  const r2 = await post({ op: 'clevy', sid, messages: msgs });
  assert.equal(r2.body.lead, undefined, 'one lead per chat');
  if (had) process.env.ANTHROPIC_API_KEY = had; if (hadG) process.env.GEMINI_API_KEY = hadG;
});
