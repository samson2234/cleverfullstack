// FR: "Pay an invoice" for clients worldwide (lib/payments.js via api/portal.js ?pay=). The gateways are faked here:
// nothing reaches Paystack, Flutterwave or Stripe and no real keys are used.
import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { call, cleanup } from './helpers.mjs';
import portal from '../api/portal.js';
import { chooseGateway, options, validate } from '../lib/payments.js';
import { getClient } from '../lib/db.js';

after(cleanup);
const realFetch = global.fetch;
after(() => { global.fetch = realFetch; });

// a fake gateway: records calls and answers like the real APIs do
let calls = [];
let verifyAnswer = {};
function fakeGateways() {
  global.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    const u = String(url);
    if (u === 'https://api.paystack.co/transaction/initialize') return ok({ status: true, data: { authorization_url: 'https://checkout.paystack.com/abc', reference: JSON.parse(init.body).reference } });
    if (u.startsWith('https://api.paystack.co/transaction/verify/')) return ok({ data: verifyAnswer.paystack });
    if (u === 'https://api.flutterwave.com/v3/payments') return ok({ status: 'success', data: { link: 'https://checkout.flutterwave.com/pay/xyz' } });
    if (u.startsWith('https://api.flutterwave.com/v3/transactions/verify_by_reference')) return ok({ data: verifyAnswer.flutterwave });
    if (u === 'https://api.stripe.com/v1/checkout/sessions') return ok({ id: 'cs_test_123', url: 'https://checkout.stripe.com/c/pay/cs_test_123' });
    if (u.startsWith('https://api.stripe.com/v1/checkout/sessions/')) return ok(verifyAnswer.stripe);
    return { ok: false, status: 404, json: async () => ({}) };
  };
}
const keys = (k) => { for (const g of ['PAYSTACK', 'FLUTTERWAVE', 'STRIPE']) { delete process.env[g + '_SECRET_KEY']; delete process.env[g + '_CURRENCIES']; } Object.assign(process.env, k); };
let ipN = 0;
const ip = () => '40.0.0.' + (++ipN);
const create = (body) => call(portal, { method: 'POST', url: '/api/portal?pay=create', body, ip: ip() });
const status = (ref) => call(portal, { url: '/api/portal?pay=status&ref=' + encodeURIComponent(ref), ip: ip() });
const webhook = (gw, body) => call(portal, { method: 'POST', url: '/api/portal?pay=webhook&gw=' + gw, body, ip: ip() });
const payment = async (ref) => (await getClient().execute({ sql: 'SELECT * FROM payments WHERE reference = ?', args: [ref] })).rows[0];

beforeEach(() => { calls = []; verifyAnswer = {}; fakeGateways(); });

test('nothing switched on: the page is told to offer bank transfer instead', async () => {
  keys({});
  const r = await call(portal, { url: '/api/portal?pay=options', ip: ip() });
  assert.equal(r.body.ready, false);
  assert.deepEqual(r.body.currencies, []);
  const c = await create({ email: 'a@b.co', amount: '100', currency: 'USD' });
  assert.equal(c.code, 409);
  assert.match(c.body.error, /bank transfer/);
  assert.equal(calls.length, 0);
});

test('routing: African currencies go to Paystack first, everything else to Stripe first, with fallbacks', () => {
  keys({ PAYSTACK_SECRET_KEY: 'sk_test_p', FLUTTERWAVE_SECRET_KEY: 'FLWSECK_TEST-f', STRIPE_SECRET_KEY: 'sk_test_s' });
  assert.equal(chooseGateway('NGN'), 'paystack');
  assert.equal(chooseGateway('KES'), 'paystack');
  assert.equal(chooseGateway('USD'), 'stripe');
  assert.equal(chooseGateway('GBP'), 'stripe');
  keys({ PAYSTACK_SECRET_KEY: 'sk_test_p', FLUTTERWAVE_SECRET_KEY: 'FLWSECK_TEST-f' });
  assert.equal(chooseGateway('USD'), 'flutterwave', 'no Stripe yet: Flutterwave takes international cards');
  assert.equal(chooseGateway('CAD'), null, 'not offered by any switched-on gateway');
  keys({ PAYSTACK_SECRET_KEY: 'sk_test_p', PAYSTACK_CURRENCIES: 'NGN,USD,XYZ' });
  assert.equal(chooseGateway('USD'), 'paystack', 'Paystack USD once enabled on the account');
  assert.deepEqual(options().currencies.map((c) => c.code), ['USD', 'NGN'], 'unknown currencies are ignored');
});

test('validation: email, currency and a sensible amount; invoice text is cleaned', () => {
  assert.match(validate({ email: 'nope', amount: 10, currency: 'USD' }).error, /email/);
  assert.match(validate({ email: 'a@b.co', amount: 10, currency: 'XXX' }).error, /currency/);
  assert.match(validate({ email: 'a@b.co', amount: '0', currency: 'USD' }).error, /amount/);
  assert.match(validate({ email: 'a@b.co', amount: '10.555', currency: 'USD' }).error, /amount/);
  const v = validate({ email: ' A@B.co ', amount: '1,500.50', currency: 'usd', invoice: 'INV-42<script>' });
  assert.equal(v.email, 'a@b.co');
  assert.equal(v.amount_minor, 150050);
  assert.equal(v.currency, 'USD');
  assert.equal(v.invoice, 'INV-42script');
});

test('Paystack: checkout in minor units, paid only after the gateway confirms; webhooks repeat safely', async () => {
  keys({ PAYSTACK_SECRET_KEY: 'sk_test_p' });
  const c = await create({ name: 'Ada', email: 'ada@example.com', company: 'Ada Ltd', invoice: 'INV-7', amount: '250000', currency: 'NGN' });
  assert.equal(c.code, 200);
  assert.equal(c.body.url, 'https://checkout.paystack.com/abc');
  const init = JSON.parse(calls[0].init.body);
  assert.equal(init.amount, 25000000);
  assert.equal(init.currency, 'NGN');
  assert.match(init.callback_url, /\/pay\?ref=CS-/);
  assert.equal(calls[0].init.headers.Authorization, 'Bearer sk_test_p');
  const ref = c.body.reference;

  verifyAnswer.paystack = { status: 'ongoing' };
  assert.equal((await status(ref)).body.status, 'pending');

  verifyAnswer.paystack = { status: 'success', amount: 25000000, currency: 'NGN' };
  await webhook('paystack', { event: 'charge.success', data: { reference: ref } });
  await webhook('paystack', { event: 'charge.success', data: { reference: ref } });
  const p = await payment(ref);
  assert.equal(p.status, 'paid');
  assert.ok(p.paid_at);
  const s = await status(ref);
  assert.deepEqual(s.body, { reference: ref, status: 'paid', amount: '250000.00', currency: 'NGN', invoice: 'INV-7', gateway: 'Paystack' });
  assert.ok(!('email' in s.body), 'the public status never shows the email');

  const db = getClient();
  const contact = (await db.execute({ sql: 'SELECT id, kind FROM contacts WHERE email = ?', args: ['ada@example.com'] })).rows[0];
  assert.equal(contact.kind, 'client');
  const acts = (await db.execute({ sql: "SELECT body FROM activities WHERE contact_id = ? AND type = 'payment'", args: [contact.id] })).rows;
  assert.equal(acts.length, 1, 'repeated webhooks record the payment once');
  assert.match(acts[0].body, /NGN 250,000\.00 for invoice INV-7/);
});

test('amount or currency mismatch is held for review, never marked paid', async () => {
  keys({ PAYSTACK_SECRET_KEY: 'sk_test_p' });
  const c = await create({ email: 'b@example.com', amount: '1000', currency: 'NGN' });
  verifyAnswer.paystack = { status: 'success', amount: 100, currency: 'NGN' };
  await webhook('paystack', { data: { reference: c.body.reference } });
  assert.equal((await payment(c.body.reference)).status, 'review');
});

test('forged or unknown webhooks change nothing', async () => {
  keys({ PAYSTACK_SECRET_KEY: 'sk_test_p' });
  const c = await create({ email: 'c@example.com', amount: '500', currency: 'NGN' });
  verifyAnswer.paystack = { status: 'abandoned' };
  const r = await webhook('paystack', { event: 'charge.success', data: { reference: c.body.reference, amount: 50000 } });
  assert.equal(r.code, 200);
  assert.equal((await payment(c.body.reference)).status, 'failed', 'the gateway says it was not paid, whatever the webhook claims');
  const before = calls.length;
  assert.equal((await webhook('paystack', { data: { reference: 'CS-DOESNOTEXIST' } })).code, 200);
  assert.equal(calls.length, before, 'unknown references are not even looked up');
  assert.equal((await status('CS-DOESNOTEXIST')).code, 404);
});

test('Flutterwave and Stripe: international cards, verified the same way', async () => {
  keys({ FLUTTERWAVE_SECRET_KEY: 'FLWSECK_TEST-f' });
  const f = await create({ email: 'd@example.com', amount: '1200.50', currency: 'GBP' });
  assert.equal(f.body.url, 'https://checkout.flutterwave.com/pay/xyz');
  assert.equal(JSON.parse(calls[0].init.body).amount, 1200.5);
  verifyAnswer.flutterwave = { status: 'successful', amount: 1200.5, currency: 'GBP' };
  await webhook('flutterwave', { event: 'charge.completed', data: { tx_ref: f.body.reference } });
  assert.equal((await payment(f.body.reference)).status, 'paid');

  keys({ STRIPE_SECRET_KEY: 'sk_test_s' });
  calls = [];
  const s = await create({ email: 'e@example.com', amount: '999', currency: 'USD', invoice: 'A-1' });
  assert.equal(s.body.url, 'https://checkout.stripe.com/c/pay/cs_test_123');
  const form = new URLSearchParams(calls[0].init.body);
  assert.equal(form.get('line_items[0][price_data][unit_amount]'), '99900');
  assert.equal(form.get('line_items[0][price_data][currency]'), 'usd');
  assert.equal((await payment(s.body.reference)).gateway_ref, 'cs_test_123');
  verifyAnswer.stripe = { payment_status: 'paid', amount_total: 99900, currency: 'usd' };
  await webhook('stripe', { type: 'checkout.session.completed', data: { object: { client_reference_id: s.body.reference } } });
  assert.equal((await payment(s.body.reference)).status, 'paid');
});

test('Flutterwave: checkout expires and limits retries; webhooks without the secret hash are refused', async () => {
  keys({ FLUTTERWAVE_SECRET_KEY: 'FLWSECK_TEST-f', FLUTTERWAVE_WEBHOOK_HASH: 'my-secret-hash' });
  const f = await create({ email: 'g@example.com', amount: '50', currency: 'USD' });
  assert.deepEqual(JSON.parse(calls[0].init.body).configurations, { session_duration: 60, max_retry_attempt: 5 });
  verifyAnswer.flutterwave = { status: 'successful', amount: 50, currency: 'USD' };
  const bad = await call(portal, { method: 'POST', url: '/api/portal?pay=webhook&gw=flutterwave', body: { data: { tx_ref: f.body.reference } }, headers: { 'verif-hash': 'wrong' }, ip: ip() });
  assert.equal(bad.code, 401);
  assert.equal((await payment(f.body.reference)).status, 'pending');
  const good = await call(portal, { method: 'POST', url: '/api/portal?pay=webhook&gw=flutterwave', body: { data: { tx_ref: f.body.reference } }, headers: { 'verif-hash': 'my-secret-hash' }, ip: ip() });
  assert.equal(good.code, 200);
  assert.equal((await payment(f.body.reference)).status, 'paid');
  delete process.env.FLUTTERWAVE_WEBHOOK_HASH;
});

test('gateway outage: the client gets a clear message, not a crash', async () => {
  keys({ PAYSTACK_SECRET_KEY: 'sk_test_p' });
  global.fetch = async () => { throw new Error('network down'); };
  const c = await create({ email: 'f@example.com', amount: '100', currency: 'NGN' });
  assert.equal(c.code, 502);
  assert.match(c.body.error, /bank transfer/);
});
