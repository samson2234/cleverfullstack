export const config = { runtime: 'nodejs' };

// api/cron.js — the scheduled jobs (Vercel Cron, see "crons" in vercel.json). One function for both jobs because
// Vercel's Hobby plan allows 12 functions; the old addresses /api/cron-daily and /api/cron-weekly are rewrites to here.
//
//   /api/cron?job=daily   every day 00:15 UTC: analytics rollups, due email campaigns, auto-completing delivered orders, and on the 3rd of the month
//                         the SEO and leads report for last month (Search Console data is final ~2 days after month end)
//   /api/cron?job=weekly  every Monday 07:00 UTC (08:00 Lagos): the weekly analytics report email
//
// SETUP: CRON_SECRET in Vercel -> Settings -> Environment Variables. Vercel sends "Authorization: Bearer <CRON_SECRET>"
// on every cron call; anything else is refused. Needs TURSO_DATABASE_URL, and RESEND_API_KEY for the emails.

import crypto from 'node:crypto';
import { buildPendingRollups } from '../lib/analytics.js';
import { sendWeeklyReport, sendMonthlyLeadsReport } from '../lib/analytics-report.js';
import { withMonitor, reportError } from '../lib/monitor.js';
import { runDue } from '../lib/campaigns.js';
import { autoCompleteOrders } from '../lib/accounts.js';
import { runLifecycle, sendOrderDigest } from '../lib/lifecycle.js';

function authorised(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = crypto.createHash('sha256').update(String(req.headers.authorization || '')).digest();
  const b = crypto.createHash('sha256').update('Bearer ' + secret).digest();
  return crypto.timingSafeEqual(a, b);
}

// which job: ?job=, or the old address the request came in on
export function jobOf(url) {
  const u = new URL(String(url || '/'), 'http://x');
  const j = u.searchParams.get('job');
  if (j === 'daily' || j === 'weekly') return j;
  if (/\/cron-daily\/?$/.test(u.pathname)) return 'daily';
  if (/\/cron-weekly\/?$/.test(u.pathname)) return 'weekly';
  return null;
}

async function daily(res) {
  try {
    const checkedDays = await buildPendingRollups();
    let monthly;
    if (new Date().getUTCDate() === 3 && process.env.RESEND_API_KEY) {
      try { monthly = await sendMonthlyLeadsReport(); } catch (err) { await reportError(err, { where: 'cron: monthly leads report' }); monthly = { ok: false }; }
    }
    let campaigns;
    try { campaigns = await runDue(30000); } catch (err) { await reportError(err, { where: 'cron: email campaigns' }); campaigns = { ok: false }; }
    let orders;
    try { orders = { completed: await autoCompleteOrders() }; } catch (err) { await reportError(err, { where: 'cron: auto-complete orders' }); orders = { ok: false }; }
    // client reminders, tips and offers (lib/lifecycle.js), after the auto-complete so today's completions are included
    try { orders.emails = await runLifecycle(); } catch (err) { await reportError(err, { where: 'cron: client lifecycle emails' }); orders.emails = { ok: false }; }
    // one email to the team: late orders, orders due today or tomorrow, and reminders set in the CRM calendar
    try { orders.digest = await sendOrderDigest(); } catch (err) { await reportError(err, { where: 'cron: order digest' }); orders.digest = { ok: false }; }
    return res.status(200).json({ ok: true, checkedDays, monthly, campaigns, orders });
  } catch (err) {
    await reportError(err, { where: 'cron: daily job' });
    return res.status(500).json({ error: 'Rollup failed' });
  }
}

async function weekly(res) {
  try {
    const r = await sendWeeklyReport();
    return res.status(r.ok ? 200 : 502).json(r);
  } catch (err) {
    await reportError(err, { where: 'cron: weekly report' });
    return res.status(500).json({ error: 'Report failed' });
  }
}

async function handler(req, res) {
  if (!process.env.CRON_SECRET) return res.status(503).json({ error: 'CRON_SECRET is not set' });
  if (!authorised(req)) return res.status(401).json({ error: 'Unauthorised' });
  const job = jobOf(req.url);
  if (!job) return res.status(400).json({ error: 'Unknown job' });
  if (!process.env.TURSO_DATABASE_URL) return res.status(503).json({ error: 'Database not configured' });
  return job === 'daily' ? daily(res) : weekly(res);
}

export default withMonitor('api/cron', handler);
