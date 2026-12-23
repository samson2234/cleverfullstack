// lib/lifecycle.js: the emails that keep clients moving, run once a day by api/cron.js (daily job). Like Fiverr's:
//   order reminders (to every client with that order; they are about something they started):
//     offer_waiting   a custom offer not answered after 2 days
//     pay_1 / pay_3   an order not paid after 1 and 3 days (only while card payments are switched on)
//     req_1 / req_3   paid, but the requirements are not in after 1 and 3 days
//     delivered_1     a delivery waiting for the client's review for a day (it completes by itself after 3)
//     review_1        a day after completion: how did we do? (one-time review link)
//   tips and offers (only clients who did not switch them off, and never anyone unsubscribed or bounced):
//     tips_1          a day after joining: how to get the best from CleverStack
//     noorder_3       3 days after joining with no order: the packages
//     noorder_14      14 days after joining with no order: something custom?
//     next_30         30 days after a completed order: the next step
// Each email goes once per client and order (client_emails). Windows stop old accounts from all getting mail on the
// first run. MAX_PER_RUN keeps the daily send inside Resend's free plan (100 a day) with room for everything else.
import { getClient, logEmail } from './db.js';
import { ensureAccountTables } from './accounts.js';
import { livePackages } from './packages.js';
import { sendResendEmail, emailShell, esc, siteUrl } from './email.js';
import { options as payOptions, money } from './payments.js';

export const MAX_PER_RUN = 40;
let PKGS = []; // the live packages, read at the start of each run
const rowsOf = (r) => (r && r.rows) || [];
const first = (name) => esc(String(name || '').trim().split(/\s+/)[0] || 'there');
const button = (href, text) => '<p style="margin:22px 0"><a href="' + href + '" style="background:#4F46E5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">' + esc(text) + '</a></p>';
const orderUrl = (id) => siteUrl() + '/order?id=' + id;

const footOrder = '<p style="color:#6b7280;font-size:12px;margin-top:26px">You get this email because you have an order with CleverStack. Reply to this email if you need anything.</p>';
const footTips = (email) => '<p style="color:#6b7280;font-size:12px;margin-top:26px">You get tips and offers because you have a CleverStack account. ' +
  '<a href="' + siteUrl() + '/account#settings" style="color:#4F46E5">Email settings</a> or <a href="' + siteUrl() + '/api/unsubscribe?email=' + encodeURIComponent(email) + '" style="color:#4F46E5">unsubscribe</a>.</p>';

const TEMPLATES = {
  offer_waiting: (u, o) => ['Your custom offer is waiting: ' + o.title,
    '<h2 style="margin:0 0 12px">Your custom offer is ready</h2><p>Hi ' + first(u.name) + ', we prepared an offer for <b>' + esc(o.title) + '</b> (' + esc(money(o.amount_minor, o.currency)) + ', ' + o.delivery_days + ' days). Accept it to get started, or reply with any questions.</p>' + button(orderUrl(o.id), 'View the offer') + footOrder],
  pay_1: (u, o) => ['Your order ' + o.number + ' is saved',
    '<h2 style="margin:0 0 12px">Ready when you are</h2><p>Hi ' + first(u.name) + ', your <b>' + esc(o.title) + '</b> order is saved in your account. Pay securely to start, and we begin as soon as your requirements are in.</p>' + button(orderUrl(o.id), 'Pay and start') + '<p style="color:#6b7280;font-size:13px">Changed your mind? You can cancel an unpaid order from the same page, free.</p>' + footOrder],
  pay_3: (u, o) => ['Still thinking about ' + o.title + '?',
    '<h2 style="margin:0 0 12px">Any questions before you start?</h2><p>Hi ' + first(u.name) + ', your <b>' + esc(o.title) + '</b> order is still waiting. If anything is unclear (scope, timing, price), message us from the order page and we will answer quickly.</p>' + button(orderUrl(o.id), 'Open my order') + footOrder],
  req_1: (u, o) => ['Next step for ' + o.number + ': your requirements',
    '<h2 style="margin:0 0 12px">Tell us what you need</h2><p>Hi ' + first(u.name) + ', thank you for your payment. The clock starts when we have your requirements: your goals, pages, examples you like, your logo and content.</p>' + button(orderUrl(o.id), 'Send my requirements') + footOrder],
  req_3: (u, o) => ['We are ready to start ' + o.title,
    '<h2 style="margin:0 0 12px">We are waiting to start</h2><p>Hi ' + first(u.name) + ', your <b>' + esc(o.title) + '</b> order is paid and ready, but we still need your requirements. A few lines is enough to begin; we will ask about the rest in the order chat.</p>' + button(orderUrl(o.id), 'Send my requirements') + footOrder],
  delivered_1: (u, o) => ['Your delivery for ' + o.number + ' is waiting for you',
    '<h2 style="margin:0 0 12px">Have a look at your delivery</h2><p>Hi ' + first(u.name) + ', your <b>' + esc(o.title) + '</b> delivery is ready. Approve it, or ask for a revision if anything should change. If we do not hear from you, the order completes 3 days after delivery.</p>' + button(orderUrl(o.id), 'Review the delivery') + footOrder],
  review_1: (u, o) => ['How did we do on ' + o.title + '?',
    '<h2 style="margin:0 0 12px">Thank you for working with us</h2><p>Hi ' + first(u.name) + ', your <b>' + esc(o.title) + '</b> order is complete. Would you share a short review? It takes a minute and helps other businesses choose with confidence.</p>' + button(siteUrl() + '/review?t=' + encodeURIComponent(o.review_token), 'Leave a review') + footOrder],
  tips_1: (u) => ['3 ways to get the best from CleverStack',
    '<h2 style="margin:0 0 12px">Welcome to CleverStack</h2><p>Hi ' + first(u.name) + ', three things our happiest clients do:</p><ol style="line-height:1.8"><li><b>Share examples.</b> Two or three websites you like say more than a page of description.</li><li><b>Use the order chat.</b> Every order has its own chat, so nothing gets lost in email.</li><li><b>Use your revisions.</b> They are part of every package. Ask for what you want.</li></ol><p>Every order is covered by our <a href="' + siteUrl() + '/buyer-protection" style="color:#4F46E5">Buyer Protection</a>.</p>' + button(siteUrl() + '/account#new', 'Start an order') + footTips(u.email)],
  noorder_3: (u) => ['Fixed-price websites, ready to order',
    '<h2 style="margin:0 0 12px">Pick a package, or ask for something custom</h2><p>Hi ' + first(u.name) + ', our packages have a fixed price, set revisions and a delivery date:</p><ul style="line-height:1.8">' +
    PKGS.map((p) => '<li>' + esc(p.name) + ': ' + esc(money(p.amount_minor, p.currency || 'USD')) + ', about ' + p.days + ' days</li>').join('') + '</ul>' + button(siteUrl() + '/account#new', 'See the packages') + footTips(u.email)],
  noorder_14: (u) => ['Need something custom? We will send you an offer',
    '<h2 style="margin:0 0 12px">Not sure which package fits?</h2><p>Hi ' + first(u.name) + ', tell us what you want to build (a website, a web or mobile app, automation) and we will reply with a custom offer you can accept in your account.</p>' + button(siteUrl() + '/account#messages', 'Message the team') + footTips(u.email)],
  next_30: (u, o) => ['What is next after ' + o.title + '?',
    '<h2 style="margin:0 0 12px">Ready for the next step?</h2><p>Hi ' + first(u.name) + ', it has been a month since we finished <b>' + esc(o.title) + '</b>. Many clients follow up with SEO, speed work or automation that answers enquiries for them. Tell us what you need and we will send an offer.</p>' + button(siteUrl() + '/account#new', 'Start a new order') + footTips(u.email)]
};
const MARKETING = new Set(['tips_1', 'noorder_3', 'noorder_14', 'next_30']);

async function blocked(db, email) {
  for (const sql of ['SELECT 1 FROM email_suppressions WHERE lower(email) = ? LIMIT 1', 'SELECT 1 FROM contacts WHERE lower(email) = ? AND unsubscribed_at IS NOT NULL LIMIT 1']) {
    try { if (rowsOf(await db.execute({ sql, args: [email] })).length) return true; } catch (e) { /* table not created yet */ }
  }
  return false;
}

// what is due right now, most important first
async function due(db) {
  const O = `SELECT o.id, o.number, o.title, o.amount_minor, o.currency, o.delivery_days, o.review_token, u.id AS uid, u.name, u.email, u.marketing
    FROM orders o JOIN client_users u ON u.id = o.user_id WHERE u.active = 1 AND `;
  const list = [];
  const add = async (kind, sql, isOrder = true) => { for (const r of rowsOf(await db.execute(sql))) list.push({ kind, r, ref: isOrder ? Number(r.id) : 0 }); };
  await add('delivered_1', O + "o.status = 'delivered' AND o.delivered_at <= datetime('now', '-1 day')");
  await add('req_3', O + "o.status = 'requirements' AND o.paid_at <= datetime('now', '-3 days') AND o.paid_at >= datetime('now', '-14 days')");
  await add('req_1', O + "o.status = 'requirements' AND o.paid_at <= datetime('now', '-1 day') AND o.paid_at > datetime('now', '-3 days')");
  await add('offer_waiting', O + "o.status = 'offer' AND o.created_at <= datetime('now', '-2 days') AND o.created_at >= datetime('now', '-30 days')");
  if (payOptions().ready) {
    await add('pay_3', O + "o.status = 'awaiting_payment' AND o.created_at <= datetime('now', '-3 days') AND o.created_at >= datetime('now', '-14 days')");
    await add('pay_1', O + "o.status = 'awaiting_payment' AND o.created_at <= datetime('now', '-1 day') AND o.created_at > datetime('now', '-3 days')");
  }
  await add('review_1', O + "o.status = 'completed' AND o.review_token != '' AND o.completed_at <= datetime('now', '-1 day') AND o.completed_at >= datetime('now', '-14 days')");
  await add('next_30', O + "o.status = 'completed' AND o.completed_at <= datetime('now', '-30 days') AND o.completed_at >= datetime('now', '-45 days')");
  const U = "SELECT id AS uid, name, email, marketing FROM client_users u WHERE active = 1 AND ";
  const noOrder = ' AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)';
  await add('tips_1', U + "created_at <= datetime('now', '-1 day') AND created_at >= datetime('now', '-10 days')", false);
  await add('noorder_3', U + "created_at <= datetime('now', '-3 days') AND created_at >= datetime('now', '-12 days')" + noOrder, false);
  await add('noorder_14', U + "created_at <= datetime('now', '-14 days') AND created_at >= datetime('now', '-30 days')" + noOrder, false);
  return list;
}

export async function runLifecycle({ max = MAX_PER_RUN, send = sendResendEmail } = {}) {
  await ensureAccountTables();
  PKGS = await livePackages();
  const db = getClient();
  const sent = [];
  const out = { sent: 0, skipped: 0 };
  for (const { kind, r, ref } of await due(db)) {
    if (out.sent >= max) break;
    const uid = Number(r.uid);
    if (MARKETING.has(kind) && !Number(r.marketing)) { out.skipped++; continue; }
    if (rowsOf(await db.execute({ sql: 'SELECT 1 FROM client_emails WHERE user_id = ? AND kind = ? AND ref = ?', args: [uid, kind, ref] })).length) continue;
    const email = String(r.email || '').toLowerCase();
    if (await blocked(db, email)) { out.skipped++; continue; }
    // claim first, so two runs at once never send twice
    const claim = await db.execute({ sql: 'INSERT OR IGNORE INTO client_emails (user_id, kind, ref) VALUES (?, ?, ?)', args: [uid, kind, ref] });
    if (!claim.rowsAffected) continue;
    const [subject, html] = TEMPLATES[kind]({ name: r.name, email }, r);
    try {
      const res = await send({ to: email, subject, html: emailShell(html) });
      if (res && res.ok === false && process.env.RESEND_API_KEY) { await db.execute({ sql: 'DELETE FROM client_emails WHERE user_id = ? AND kind = ? AND ref = ?', args: [uid, kind, ref] }); out.skipped++; continue; }
    } catch (e) { console.error('lifecycle email failed:', e.message); await db.execute({ sql: 'DELETE FROM client_emails WHERE user_id = ? AND kind = ? AND ref = ?', args: [uid, kind, ref] }); out.skipped++; continue; }
    await logEmail({ to_email: email, type: 'client_' + kind, subject, status: 'sent' });
    sent.push(kind); out.sent++;
  }
  out.kinds = sent;
  return out;
}

// ---------- the team's morning email: what is late, due soon, or has a reminder today (CRM Orders calendar) ----------
export async function sendOrderDigest({ send = sendResendEmail, now = new Date() } = {}) {
  const { orderDigest } = await import('./accounts.js');
  const d = await orderDigest(now);
  const total = d.late.length + d.today.length + d.tomorrow.length + d.reminders.length;
  if (!total) return { sent: false, total: 0 };
  const { ownerEmail } = await import('./email.js');
  const line = (o, extra) => '<li style="margin:6px 0"><b>' + esc(o.number) + '</b> ' + esc(o.title) + ' for ' + esc(o.email) + (extra ? ' <span style="color:#62646a">(' + esc(extra) + ')</span>' : '') + '</li>';
  const part = (h, list, extra) => list.length ? '<h3 style="margin:18px 0 6px">' + esc(h) + ' (' + list.length + ')</h3><ul style="padding-left:18px;margin:0">' + list.map((o) => line(o, extra(o))).join('') + '</ul>' : '';
  const due = (o) => 'due ' + String(o.due_at || '').slice(0, 10);
  const html = '<h2 style="margin:0 0 6px">Orders: today\'s list</h2><p style="color:#62646a;margin:0">From the calendar in the CRM.</p>' +
    part('Late', d.late, due) + part('Due today', d.today, () => '') + part('Due tomorrow', d.tomorrow, () => '') +
    part('Your reminders', d.reminders, (o) => (o.reminder_note || 'reminder') + ', ' + String(o.reminder_at).slice(0, 10)) +
    button(siteUrl() + '/admin#orders', 'Open Orders in the CRM');
  const subject = (d.late.length ? d.late.length + ' late, ' : '') + total + ' order item' + (total === 1 ? '' : 's') + ' for today | CleverStack';
  const to = ownerEmail();
  const res = await send({ to, subject, html: emailShell(html) });
  await logEmail({ to_email: to, type: 'team_order_digest', subject, status: res && res.ok === false ? 'failed' : 'sent', error: res && res.error ? String(res.error) : '' });
  return { sent: !(res && res.ok === false), total };
}
