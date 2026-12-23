// lib/payments.js: "Pay an invoice" for clients anywhere in the world (served from api/portal.js, see ?pay=).
//
// Gateways switch on when their secret key is set in Vercel (never in code):
//   PAYSTACK_SECRET_KEY     Africa (NGN, GHS, KES, ZAR) and Visa / Mastercard / Verve cards from any country
//   FLUTTERWAVE_SECRET_KEY  Africa plus USD, GBP and EUR, cards from any country
//   STRIPE_SECRET_KEY       USD, GBP, EUR, CAD, AUD with Apple Pay / Google Pay (needs a supported-country company)
// Optional: FLUTTERWAVE_WEBHOOK_HASH = the "Secret hash" set in the Flutterwave dashboard webhook settings; notifications
// without it are refused at once (they are still verified with Flutterwave either way).
// Optional: PAYSTACK_CURRENCIES / FLUTTERWAVE_CURRENCIES / STRIPE_CURRENCIES (comma list) to match what each account
// has enabled, e.g. PAYSTACK_CURRENCIES=NGN,USD once Paystack USD is switched on.
//
// Card details never touch this site: the client pays on the gateway's own hosted checkout. A payment only counts as
// paid after THIS server asks the gateway for the transaction and the amount and currency match what was requested,
// so a forged webhook or a doctored return link cannot mark anything paid.
import crypto from 'node:crypto';
import { getClient, migrateOnce } from './db.js';
import { ensureContactTables, addActivity } from './contacts.js';
import { sendResendEmail, ownerEmail, siteUrl, esc, emailShell } from './email.js';

// two-decimal currencies only (zero-decimal currencies need different maths on each gateway)
export const CURRENCIES = { USD: 'US dollar', GBP: 'British pound', EUR: 'Euro', CAD: 'Canadian dollar', AUD: 'Australian dollar',
  NGN: 'Nigerian naira', GHS: 'Ghanaian cedi', KES: 'Kenyan shilling', ZAR: 'South African rand', EGP: 'Egyptian pound' };
const AFRICAN = ['NGN', 'GHS', 'KES', 'ZAR', 'EGP'];
const DEFAULTS = { paystack: 'NGN,GHS,KES,ZAR', flutterwave: 'USD,GBP,EUR,NGN,GHS,KES,ZAR', stripe: 'USD,GBP,EUR,CAD,AUD' };
const KEY = { paystack: 'PAYSTACK_SECRET_KEY', flutterwave: 'FLUTTERWAVE_SECRET_KEY', stripe: 'STRIPE_SECRET_KEY' };
export const GATEWAY_NAMES = { paystack: 'Paystack', flutterwave: 'Flutterwave', stripe: 'Stripe' };
export const MIN_AMOUNT = 1;
export const MAX_AMOUNT = 100000000; // in major units; large invoices usually go by bank transfer anyway

const secret = (g) => String(process.env[KEY[g]] || '').trim();
export function currenciesFor(g) {
  if (!secret(g)) return [];
  const raw = process.env[g.toUpperCase() + '_CURRENCIES'] || DEFAULTS[g];
  return [...new Set(String(raw).toUpperCase().split(',').map((c) => c.trim()).filter((c) => CURRENCIES[c]))];
}
export function configured() { return Object.keys(KEY).filter((g) => currenciesFor(g).length); }
export function options() {
  const gateways = configured();
  const currencies = Object.keys(CURRENCIES).filter((c) => gateways.some((g) => currenciesFor(g).includes(c)));
  return { ready: gateways.length > 0, gateways: gateways.map((g) => GATEWAY_NAMES[g]), currencies: currencies.map((c) => ({ code: c, name: CURRENCIES[c] })) };
}
// African currencies go to the African gateways first; everything else to Stripe first (best for US, UK and EU cards)
export function chooseGateway(currency) {
  const order = AFRICAN.includes(currency) ? ['paystack', 'flutterwave', 'stripe'] : ['stripe', 'flutterwave', 'paystack'];
  return order.find((g) => currenciesFor(g).includes(currency)) || null;
}

let ready = null;
export function ensurePaymentTables() {
  if (!ready) ready = migrateOnce('payments', 1, async () => { // raise the version after changing these tables
    await getClient().execute(`CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT NOT NULL UNIQUE, invoice TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL, company TEXT NOT NULL DEFAULT '',
      amount_minor INTEGER NOT NULL, currency TEXT NOT NULL, gateway TEXT NOT NULL, gateway_ref TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending', created_at TEXT DEFAULT (datetime('now')), paid_at TEXT)`);
    await getClient().execute('CREATE INDEX IF NOT EXISTS idx_pay_email ON payments(email)');
  }).catch((e) => { ready = null; throw e; });
  return ready;
}

const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const toMinor = (amount) => Math.round(Number(amount) * 100);
const major = (minor) => (Number(minor) / 100).toFixed(2);
export const money = (minor, cur) => cur + ' ' + Number(major(minor)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const row = (r) => r && ({ id: Number(r.id), reference: r.reference, invoice: r.invoice, name: r.name, email: r.email, company: r.company,
  amount_minor: Number(r.amount_minor), currency: r.currency, gateway: r.gateway, gateway_ref: r.gateway_ref, status: r.status, created_at: r.created_at, paid_at: r.paid_at });

// validation of what the client typed; returns { error } or a clean request
export function validate(b) {
  const email = clip(b.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Please enter a valid email address.' };
  const currency = clip(b.currency, 3).toUpperCase();
  if (!CURRENCIES[currency]) return { error: 'Please choose a currency.' };
  const amount = Number(String(b.amount == null ? '' : b.amount).replace(/[, ]/g, ''));
  if (!isFinite(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) return { error: 'Please enter the amount on your invoice, for example 1500 or 1500.50.' };
  return { email, currency, amount_minor: toMinor(amount), name: clip(b.name, 120), company: clip(b.company, 160), invoice: clip(b.invoice, 60).replace(/[^\w\- /#.]/g, '') };
}

async function api(url, init, what) {
  let r, j;
  try {
    r = await fetch(url, { ...init, signal: AbortSignal.timeout(10000) });
    j = await r.json().catch(() => ({}));
  } catch (e) { throw new Error(what + ': ' + e.message); }
  if (!r.ok) throw new Error(what + ': HTTP ' + r.status + ' ' + clip(j.message || (j.error && j.error.message) || '', 200));
  return j;
}
const bearer = (g) => ({ Authorization: 'Bearer ' + secret(g) });

// starts a checkout on the chosen gateway; returns { url, reference }
export async function createPayment(input) {
  const v = validate(input);
  if (v.error) return { error: v.error };
  const gateway = chooseGateway(v.currency);
  if (!gateway) return { error: 'Online payment in ' + v.currency + ' is not available yet. Please contact us for bank transfer details.', unavailable: true };
  await ensurePaymentTables();
  const reference = 'CS-' + crypto.randomBytes(9).toString('base64url').toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  // client-account orders come back to their order page (api/account.js passes back: '/order?id=N')
  const back = (/^\/order\?id=\d+$/.test(String(input.back || '')) ? siteUrl() + input.back + '&ref=' : siteUrl() + '/pay?ref=') + encodeURIComponent(reference);
  const title = 'CleverStack' + (v.invoice ? ' invoice ' + v.invoice : ' payment');
  await getClient().execute({ sql: 'INSERT INTO payments (reference, invoice, name, email, company, amount_minor, currency, gateway) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    args: [reference, v.invoice, v.name, v.email, v.company, v.amount_minor, v.currency, gateway] });
  let url, gref = '';
  if (gateway === 'paystack') {
    const j = await api('https://api.paystack.co/transaction/initialize', { method: 'POST', headers: { ...bearer(gateway), 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: v.email, amount: v.amount_minor, currency: v.currency, reference, callback_url: back, metadata: { invoice: v.invoice, name: v.name, company: v.company } }) }, 'paystack init');
    url = j.data && j.data.authorization_url;
  } else if (gateway === 'flutterwave') {
    const j = await api('https://api.flutterwave.com/v3/payments', { method: 'POST', headers: { ...bearer(gateway), 'Content-Type': 'application/json' },
      body: JSON.stringify({ tx_ref: reference, amount: Number(major(v.amount_minor)), currency: v.currency, redirect_url: back, customer: { email: v.email, name: v.name || v.email },
        customizations: { title }, meta: { invoice: v.invoice, company: v.company },
        // the link expires after an hour and closes after 5 failed card attempts (stops card-testing fraud)
        configurations: { session_duration: 60, max_retry_attempt: 5 } }) }, 'flutterwave init');
    url = j.data && j.data.link;
  } else {
    const f = new URLSearchParams({ mode: 'payment', customer_email: v.email, client_reference_id: reference, success_url: back, cancel_url: back + '&cancelled=1',
      'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': v.currency.toLowerCase(), 'line_items[0][price_data][unit_amount]': String(v.amount_minor),
      'line_items[0][price_data][product_data][name]': title, 'metadata[reference]': reference, 'metadata[invoice]': v.invoice, 'payment_intent_data[metadata][reference]': reference });
    const j = await api('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { ...bearer(gateway), 'Content-Type': 'application/x-www-form-urlencoded' }, body: f.toString() }, 'stripe session');
    url = j.url; gref = j.id || '';
  }
  if (!url || !/^https:\/\//.test(url)) throw new Error(gateway + ': no checkout link returned');
  if (gref) await getClient().execute({ sql: 'UPDATE payments SET gateway_ref = ? WHERE reference = ?', args: [gref, reference] });
  return { url, reference, gateway: GATEWAY_NAMES[gateway] };
}

export async function getPayment(reference) {
  await ensurePaymentTables();
  return row((await getClient().execute({ sql: 'SELECT * FROM payments WHERE reference = ?', args: [clip(reference, 40)] })).rows[0]);
}

// asks the gateway what really happened: { state: 'paid' | 'failed' | 'pending', amount_minor, currency }
async function lookup(p) {
  if (p.gateway === 'paystack') {
    const d = (await api('https://api.paystack.co/transaction/verify/' + encodeURIComponent(p.reference), { headers: bearer('paystack') }, 'paystack verify')).data || {};
    return { state: d.status === 'success' ? 'paid' : ['failed', 'abandoned', 'reversed'].includes(d.status) ? 'failed' : 'pending', amount_minor: Number(d.amount), currency: String(d.currency || '').toUpperCase() };
  }
  if (p.gateway === 'flutterwave') {
    const d = (await api('https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=' + encodeURIComponent(p.reference), { headers: bearer('flutterwave') }, 'flutterwave verify')).data || {};
    return { state: d.status === 'successful' ? 'paid' : d.status === 'failed' ? 'failed' : 'pending', amount_minor: toMinor(d.amount), currency: String(d.currency || '').toUpperCase() };
  }
  if (!p.gateway_ref) return { state: 'pending' };
  const s = await api('https://api.stripe.com/v1/checkout/sessions/' + encodeURIComponent(p.gateway_ref), { headers: bearer('stripe') }, 'stripe verify');
  return { state: s.payment_status === 'paid' ? 'paid' : s.status === 'expired' ? 'failed' : 'pending', amount_minor: Number(s.amount_total), currency: String(s.currency || '').toUpperCase() };
}

// re-checks a payment with its gateway and records the result once; safe to call many times (webhooks repeat)
export async function confirmPayment(reference) {
  const p = await getPayment(reference);
  if (!p) return null;
  if (p.status === 'paid' || !secret(p.gateway)) return p;
  const r = await lookup(p);
  if (r.state === 'paid' && (r.amount_minor !== p.amount_minor || r.currency !== p.currency)) {
    console.error('payment ' + p.reference + ': gateway reports ' + r.currency + ' ' + r.amount_minor + ', expected ' + p.currency + ' ' + p.amount_minor);
    await getClient().execute({ sql: "UPDATE payments SET status = 'review' WHERE id = ? AND status = 'pending'", args: [p.id] });
    return { ...p, status: 'review' };
  }
  if (r.state === 'pending') return p;
  const status = r.state === 'paid' ? 'paid' : 'failed';
  const upd = await getClient().execute({ sql: "UPDATE payments SET status = ?, paid_at = CASE WHEN ? = 'paid' THEN datetime('now') ELSE NULL END WHERE id = ? AND status IN ('pending', 'failed')", args: [status, status, p.id] });
  const done = { ...p, status };
  if (status === 'paid' && upd.rowsAffected) await afterPaid(done);
  return done;
}

// which payment a gateway notification is about (it is only a hint: confirmPayment checks with the gateway)
export function referenceFromWebhook(gw, body) {
  const b = body || {};
  if (gw === 'paystack') return b.data && b.data.reference;
  if (gw === 'flutterwave') return (b.data && b.data.tx_ref) || b.txRef || b.tx_ref;
  if (gw === 'stripe') { const o = (b.data && b.data.object) || {}; return o.client_reference_id || (o.metadata && o.metadata.reference); }
  return null;
}

async function afterPaid(p) {
  // a client-account order (lib/accounts.js): the invoice field carries its number, e.g. ORD-1001
  if (/^ORD-\d+$/.test(String(p.invoice || ''))) {
    try { const { markOrderPaid } = await import('./accounts.js'); await markOrderPaid(p); } catch (e) { console.error('order not marked paid:', e.message); }
  }
  const what = money(p.amount_minor, p.currency) + (p.invoice ? ' for invoice ' + p.invoice : '');
  try {
    await ensureContactTables();
    const db = getClient();
    await db.execute({ sql: `INSERT INTO contacts (name, email, company, kind, source, last_activity_at) VALUES (?, ?, ?, 'client', 'payment', datetime('now'))
      ON CONFLICT(email) DO UPDATE SET kind = 'client', archived = 0, updated_at = datetime('now')`, args: [p.name, p.email, p.company] });
    const c = (await db.execute({ sql: 'SELECT id FROM contacts WHERE email = ?', args: [p.email] })).rows[0];
    if (c) await addActivity(Number(c.id), 'payment', 'Paid ' + what + ' by ' + GATEWAY_NAMES[p.gateway] + ' (ref ' + p.reference + ')');
  } catch (e) { console.error('payment CRM update failed:', e.message); }
  if (!process.env.RESEND_API_KEY) return;
  const line = (k, v) => '<tr><td style="padding:6px 12px 6px 0;color:#6b7280">' + k + '</td><td style="padding:6px 0"><b>' + esc(v) + '</b></td></tr>';
  const table = '<table style="border-collapse:collapse;font-size:15px">' + line('Amount', money(p.amount_minor, p.currency)) + (p.invoice ? line('Invoice', p.invoice) : '') +
    line('Reference', p.reference) + line('Paid with', GATEWAY_NAMES[p.gateway]) + '</table>';
  try {
    await Promise.all([
      sendResendEmail({ to: ownerEmail(), subject: 'Payment received: ' + what, replyTo: p.email,
        html: emailShell('<h2 style="margin:0 0 12px">Payment received</h2><p>' + esc(p.name || p.email) + (p.company ? ' (' + esc(p.company) + ')' : '') + ' &lt;' + esc(p.email) + '&gt; has paid.</p>' + table) }),
      sendResendEmail({ to: p.email, subject: 'Your payment to CleverStack: ' + money(p.amount_minor, p.currency),
        html: emailShell('<h2 style="margin:0 0 12px">Thank you, payment received</h2><p>Hi ' + esc(p.name || 'there') + ', we have received your payment. Keep this email as your receipt.</p>' + table +
          '<p style="margin-top:18px">Questions about this payment? Just reply to this email or visit <a href="' + siteUrl() + '/contact">' + siteUrl().replace(/^https?:\/\//, '') + '/contact</a>.</p>') })
    ]);
  } catch (e) { console.error('payment emails failed:', e.message); }
}

// what the /pay page may show about a payment (never the email or the gateway's own ids)
export const publicPayment = (p) => p && ({ reference: p.reference, status: p.status, amount: major(p.amount_minor), currency: p.currency, invoice: p.invoice, gateway: GATEWAY_NAMES[p.gateway] });

// Flutterwave sends the dashboard's secret hash in the verif-hash header; when we know it, anything else is refused
export function webhookAllowed(gw, headers) {
  const want = String(process.env.FLUTTERWAVE_WEBHOOK_HASH || '');
  if (gw !== 'flutterwave' || !want) return true;
  const got = String((headers || {})['verif-hash'] || '');
  return got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}
