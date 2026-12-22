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
