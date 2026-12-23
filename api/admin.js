export const config = { runtime: 'nodejs' };

// api/admin.js — Admin Dashboard API (Mini-CRM)
//
// Handles: dashboard stats, lead pipeline (list/search/filter/status/notes/
// follow-up/reply-by-email/delete), subscribers (list/delete/broadcast),
// email log, and CSV export.
//
// Auth: Bearer token using ADMIN_PASSWORD env var.
//
// SETUP:
//   1. Vercel Env Var: ADMIN_PASSWORD = choose_a_strong_password
//   2. Access at: cleverstack.dev/admin.html
//   3. Login with your admin password
//
// Email features require RESEND_API_KEY (+ RESEND_FROM for real delivery).

import {
  getSubmissions,
  getSubmissionCount,
  getDashboardStats,
  getFilterOptions,
  markAsRead,
  getSubmission,
  deleteSubmission,
  updateSubmissionStatus,
  addSubmissionNote,
  setSubmissionFollowUp,
  getSubscribers,
  getSubscriberCount,
  deleteSubscriber,
  getEmailLog,
  logEmail,
  createReviewInvite,
  getAdminReviews,
  getAdminInvites,
  setReviewStatus,
  setReviewReply,
  deleteReview,
  getPendingReviewCount,
  tagPitches,
  getClient
} from '../lib/db.js';
import { detectPitch } from '../lib/pitch.js';
import {
  sendResendEmail,
  replyEmailTemplate,
  broadcastEmailTemplate,
  reviewInviteTemplate,
  campaignEmailTemplate,
  siteUrl
} from '../lib/email.js';
import {
  KINDS,
  listContacts,
  getContactStats,
  getContact,
  createContact,
  updateContact,
  addActivity,
  importContacts,
  exportContacts,
  campaignRecipients,
  recordCampaignSent,
  listLists, createList, updateList, deleteList, addToList, removeFromList, audienceOf, setAudience,
  listSuppressions, suppress, unsuppress, removeNewsletterTag, importAudience, importFromSite
} from '../lib/contacts.js';
import {
  getSettings as getCampaignSettings, saveSettings as saveCampaignSettings, audienceSummary, saveCampaign, getCampaign, deleteCampaign,
  duplicateCampaign, startCampaign, runCampaign, runDue, pickWinner, controlCampaign, listCampaigns, campaignReport, campaignRecipientRows,
  campaignsOverview, renderPreview, sendTest
} from '../lib/campaigns.js';
import { rateLimit, clientIp } from '../lib/rate-limit.js';
import { getAnalytics, getRecentJourneys, getJourneySummaries } from '../lib/analytics.js';
import { scoreLead } from '../lib/lead-score.js';
import { pushKey, pushToClient, subscribe as pushSubscribe, unsubscribe as pushUnsubscribe } from '../lib/push.js';
import { createTest, setTestStatus, deleteTest, listTestsWithResults } from '../lib/ab.js';
import { listConversations, getConversation, getMessages, addMessage, createConversation, setStatus as setConvStatus, rotateToken, setFlags as setConvFlags, markUnread as markConvUnread, deleteConversation, markRead as markConvRead, linkFor, conversationsForSubmission,
  changedSince, serverNow, needsRead, editMessage, deleteMessage, setTyping, saveFile, getFile, sendFile } from '../lib/messages.js';
import { clientMessageTemplate, teamInviteTemplate, ownerResetTemplate, ownerEmail } from '../lib/email.js';
import { can, login as staffLogin, ownerLogin, userForToken, logout as staffLogout, listStaff, createStaff, updateStaff, resetStaffPassword, deleteStaff, changeOwnPassword, changeOwnerPassword, createOwnerReset, resetOwnerPassword, ownerPasswordOk } from '../lib/staff.js';
import { sendWeeklyReport, sendMonthlyLeadsReport } from '../lib/analytics-report.js';
import crypto from 'node:crypto';
import { withMonitor, reportError } from '../lib/monitor.js';
import { adminPackages, saveDraft, createPackage, publishPackage, discardDraft, setPackageActive, movePackage, SERVICE_SLUGS, SERVICE_NAMES } from '../lib/packages.js';
import { accountDetail, listAccounts, listOrders, getOrder, orderEvents, createOffer, transition as orderTransition, addStaffNote, declineCancellation, notifyEmail, markPaidManually, scheduleOrder, calendarOrders, STATUSES as ORDER_STATUSES } from '../lib/accounts.js';
import { esc as escHtml, emailShell } from '../lib/email.js';

// the name clients see on messages, offers and updates: the owner login shows as Henry; team members use their own names
const staffLabel = (me) => (!me || !me.name || me.name === 'Owner') ? 'Henry' : me.name;

// Failed-login lockout: after MAX_FAILS wrong passwords from an IP, the IP is
// blocked for LOCKOUT_MS. Stored in-memory (per instance) — same threat model
// as lib/rate-limit.js, and pairing with the 30 req/min limiter keeps a
// distributed brute-force impractical.
const MAX_FAILS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;
const authFailures = new Map();

function getFailureState(ip) {
  const now = Date.now();
  let state = authFailures.get(ip);
  if (!state) {
    state = { count: 0, lockedUntil: 0 };
    authFailures.set(ip, state);
  } else if (state.lockedUntil && state.lockedUntil <= now) {
    state.count = 0;
    state.lockedUntil = 0;
  }
  if (authFailures.size > 1000) {
    for (const [k, s] of authFailures) {
      if (s.lockedUntil <= now && s.count === 0) authFailures.delete(k);
    }
  }
  return state;
}

function isLockedOut(ip) {
  const state = getFailureState(ip);
  return state.lockedUntil > Date.now();
}

function recordFailure(ip) {
  const state = getFailureState(ip);
  state.count += 1;
  if (state.count >= MAX_FAILS) {
    state.lockedUntil = Date.now() + LOCKOUT_MS;
  }
}

function clearFailures(ip) {
  const state = authFailures.get(ip);
  if (state) {
    state.count = 0;
    state.lockedUntil = 0;
  }
}

function bearerOf(req) {
  return String(req.headers.authorization || '').replace(/^Bearer\s*/i, '').trim();
}

// Browser sessions live in an HttpOnly cookie: page scripts (and anything injected into the page) cannot read it,
// SameSite=Strict keeps other sites from using it, and it is only sent to this API.
const COOKIE = 'cs_admin';
function cookieOf(req) {
  const m = String(req.headers.cookie || '').match(/(?:^|;\s*)cs_admin=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}
function setSession(res, token, expiresAt) {
  const age = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
  res.setHeader('Set-Cookie', COOKIE + '=' + encodeURIComponent(token) + '; Path=/api/admin; Max-Age=' + age + '; HttpOnly; Secure; SameSite=Strict');
}
function clearSession(res) {
  res.setHeader('Set-Cookie', COOKIE + '=; Path=/api/admin; Max-Age=0; HttpOnly; Secure; SameSite=Strict');
}
// Cookie-authenticated writes must come from our own pages (defence in depth on top of SameSite).
function crossSite(req) {
  if (String(req.headers['sec-fetch-site'] || '') === 'cross-site') return true;
  const origin = req.headers.origin;
  if (!origin) return false;
  try { return new URL(origin).host !== String(req.headers['x-forwarded-host'] || req.headers.host || ''); } catch (e) { return true; }
}

// Session token ("st_...", from the cookie or a Bearer header) or the owner password as a Bearer (API scripts).
// Returns { ok, user, staff, cookie } or { ok:false, error, none? }.
async function resolveUser(req) {
  const bearer = bearerOf(req);
  const token = bearer || cookieOf(req);
  if (!token) return { ok: false, error: 'Please sign in', none: true };
  if (!bearer) {
    if (!/^st_/.test(token) || !process.env.TURSO_DATABASE_URL) return { ok: false, error: 'Session expired, please sign in again', cookie: true };
    const user = await userForToken(token);
    return user ? { ok: true, user, staff: user.role !== 'owner', cookie: true } : { ok: false, error: 'Session expired, please sign in again', cookie: true };
  }
  if (token.startsWith('st_')) {
    if (!process.env.TURSO_DATABASE_URL) return { ok: false, error: 'Database not configured' };
    const user = await userForToken(token);
    return user ? { ok: true, user, staff: user.role !== 'owner' } : { ok: false, error: 'Session expired, please log in again' };
  }
  const v = await verifyAuth(req);
  return v.ok ? { ok: true, user: { id: 0, name: 'Owner', email: '', role: 'owner' } } : v;
}

async function verifyAuth(req) {
  const token = bearerOf(req);
  // With a database, the owner may have replaced ADMIN_PASSWORD on the Account page (lib/staff.js)
  if (process.env.TURSO_DATABASE_URL) return (await ownerPasswordOk(token)) ? { ok: true } : { ok: false, error: 'Invalid password' };
  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    return { ok: false, error: 'ADMIN_PASSWORD env var not set' };
  }

  // timingSafeEqual requires equal-length inputs, so both sides are hashed
  // to a fixed-length sha256 digest before comparison.
  const a = crypto.createHash('sha256').update(token).digest();
  const b = crypto.createHash('sha256').update(password).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    return { ok: false, error: 'Invalid password' };
  }

  return { ok: true };
}

// Email the client that the team replied (with their private conversation link). Best effort.
// order emails to the client (best effort: a mail failure never fails the action)
async function orderMail(to, subject, inner) {
  if (!process.env.RESEND_API_KEY) return { sent: false, error: 'RESEND_API_KEY not set' };
  try { const r = await sendResendEmail({ to, subject, html: emailShell(inner) }); return { sent: !!r.ok, error: r.ok ? undefined : r.error }; }
  catch (e) { return { sent: false, error: e.message }; }
}
const orderButton = (href, text) => '<p style="margin:22px 0"><a href="' + href + '" style="background:#4F46E5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">' + text + '</a></p>';
function emailOffer(o, staffName) {
  const link = siteUrl() + '/signup?email=' + encodeURIComponent(o.email) + '&next=' + encodeURIComponent('/order?id=' + o.id);
  return orderMail(o.email, 'Your custom offer from CleverStack: ' + o.title, '<h2 style="margin:0 0 12px">You have a custom offer</h2><p>' + escHtml(staffName) + ' sent you an offer for <b>' + escHtml(o.title) + '</b>: ' +
    escHtml(o.currency + ' ' + (o.amount_minor / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })) + ', ' + o.revisions_allowed + ' revisions, delivery in about ' + o.delivery_days + ' days.</p>' +
    orderButton(link, 'View and accept the offer') + '<p style="color:#6b7280;font-size:13px">Already have an account? <a href="' + siteUrl() + '/login?next=' + encodeURIComponent('/order?id=' + o.id) + '">Log in</a> with this email address.</p>');
}
function emailOrderUpdate(o, headline, note) {
  return orderMail(o.email, o.number + ': ' + headline, '<h2 style="margin:0 0 12px">' + escHtml(headline) + '</h2><p>' + escHtml(o.title) + ' (' + escHtml(o.number) + ')</p>' +
    (note ? '<p style="white-space:pre-wrap">' + escHtml(String(note).slice(0, 4000)) + '</p>' : '') + orderButton(siteUrl() + '/order?id=' + o.id, 'Open your order'));
}

async function notifyClient(conv, staffName, body) {
  if (!process.env.RESEND_API_KEY || !conv) return { sent: false };
  try {
    const link = await linkFor(conv.id, siteUrl());
    const r = await sendResendEmail({ to: conv.client_email, subject: 'New message about ' + conv.subject + ' | CleverStack', html: clientMessageTemplate(conv.client_name, staffName, body, link) });
    return { sent: !!r.ok, error: r.ok ? undefined : r.error };
  } catch (e) { return { sent: false, error: e.message }; }
}

// Email a team member their role, temporary password and sign-in steps. Best effort: the owner still sees the password.
async function emailTeamMember(m) {
  if (!process.env.RESEND_API_KEY) return { sent: false, error: 'RESEND_API_KEY not set' };
  try {
    const r = await sendResendEmail({ to: m.email, subject: m.reset ? 'Your new CleverStack CRM password' : 'You have been added to the CleverStack CRM', html: teamInviteTemplate(m), replyTo: 'hello@cleverstack.dev' });
    return { sent: !!r.ok, error: r.ok ? undefined : r.error };
  } catch (e) { return { sent: false, error: e.message }; }
}

// Attach an explainable lead score (incl. the visitor's website journey when known) to CRM rows.
async function withScores(rows) {
  let journeys = new Map();
  try { journeys = await getJourneySummaries(rows.map((r) => r.analytics_session)); } catch (e) { /* analytics not set up yet */ }
  return rows.map((r) => { const s = scoreLead(r, journeys.get(r.analytics_session) || null); return { ...r, score: s.score, tier: s.tier, score_reasons: s.reasons, journey: journeys.get(r.analytics_session) || null }; });
}

function readParams(req) {
  const url = req.url || '';
  return new URLSearchParams(url.split('?')[1] || '');
}

function jsonToCsv(headers, rows) {
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const lines = [headers.map(esc).join(',')];
  for (const r of rows) {
    lines.push(headers.map((h) => esc(r[h])).join(','));
  }
  return '\uFEFF' + lines.join('\r\n');
}

async function handler(req, res) {
  // Same-origin only: no CORS headers, so other websites cannot read this API from a visitor's browser.
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const rl = await rateLimit(req, { limit: 120, windowMs: 60000, key: 'admin' }); // inbox polling + typing; failed logins have their own lockout
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return res.status(429).json({ error: 'Too many requests — please wait a moment and try again.' });
  }

  const ip = clientIp(req);
  if (isLockedOut(ip)) {
    res.setHeader('Retry-After', String(Math.ceil((getFailureState(ip).lockedUntil - Date.now()) / 1000)));
    return res.status(429).json({ error: 'Too many failed attempts — please wait a few minutes and try again.' });
  }

  // Sign in (staff: email + password; owner: password only). Sets the session cookie; the token is never given to page scripts.
  if (req.method === 'POST' && req.body && !Buffer.isBuffer(req.body) && req.body.action === 'login') {
    if (crossSite(req)) return res.status(403).json({ error: 'Forbidden' });
    if (!process.env.TURSO_DATABASE_URL) return res.status(503).json({ error: 'Database not configured' });
    const lim = await rateLimit(req, { limit: 10, windowMs: 15 * 60000, key: 'login' }); // shared across instances when Redis is set
    if (!lim.allowed) { res.setHeader('Retry-After', String(lim.retryAfter)); return res.status(429).json({ error: 'Too many sign-in attempts — please wait a few minutes.' }); }
    const email = String(req.body.email || '').trim();
    const s = email ? await staffLogin(email, req.body.password) : await ownerLogin(req.body.password);
    if (!s) { recordFailure(ip); return res.status(401).json({ error: email ? 'Wrong email or password' : 'Wrong password' }); }
    clearFailures(ip);
    setSession(res, s.token, s.expiresAt);
    return res.status(200).json({ user: s.user, expiresAt: s.expiresAt });
  }

  // Owner forgot password: email a one-time link / set a new password with it. Same answer whether or not an
  // email was sent, rate limited, and only from this site.
  if (req.method === 'POST' && req.body && !Buffer.isBuffer(req.body) && (req.body.action === 'owner_reset_request' || req.body.action === 'owner_reset_confirm')) {
    if (crossSite(req)) return res.status(403).json({ error: 'Forbidden' });
    if (!process.env.TURSO_DATABASE_URL) return res.status(503).json({ error: 'Database not configured' });
    const lim = await rateLimit(req, { limit: 5, windowMs: 60 * 60000, key: req.body.action });
    if (!lim.allowed) { res.setHeader('Retry-After', String(lim.retryAfter)); return res.status(429).json({ error: 'Too many attempts — please try again later.' }); }
    if (req.body.action === 'owner_reset_request') {
      if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: 'Email is not set up (RESEND_API_KEY), so a reset link cannot be sent. Change ADMIN_PASSWORD in Vercel instead.' });
      const token = await createOwnerReset();
      const r = await sendResendEmail({ to: ownerEmail(), subject: 'Reset your CleverStack owner password', html: ownerResetTemplate(token) });
      await logEmail({ to_email: ownerEmail(), type: 'owner_reset', subject: 'Reset your CleverStack owner password', status: r.ok ? 'sent' : 'failed', error: r.ok ? '' : r.error });
      if (!r.ok) return res.status(502).json({ error: 'The reset email could not be sent. Try again, or change ADMIN_PASSWORD in Vercel.' });
      const to = ownerEmail().replace(/^(.)[^@]*(@.*)$/, '$1***$2');
      return res.status(200).json({ success: true, message: 'Reset link sent to ' + to + '. It expires in 30 minutes.' });
    }
    try {
      const s = await resetOwnerPassword(String(req.body.token || ''), req.body.next);
      setSession(res, s.token, s.expiresAt);
      return res.status(200).json({ success: true, user: s.user, expiresAt: s.expiresAt });
    } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); throw e; }
  }

  const auth = await resolveUser(req);
  if (!auth.ok) {
    // only guessed credentials count towards the lockout (not "not signed in" or an expired cookie)
    if (!auth.none && !auth.cookie) recordFailure(ip);
    if (auth.cookie) clearSession(res);
    return res.status(401).json({ error: auth.error });
  }
  if (auth.cookie && req.method !== 'GET' && crossSite(req)) return res.status(403).json({ error: 'Forbidden' });
  if (!auth.cookie) clearFailures(ip);
  const me = auth.user;

  // Role check on every request (server-side; the UI only hides what a role cannot use)
  {
    const ps = readParams(req);
    // file uploads are raw bytes, so their action is in the query string
    const op = req.method === 'GET' ? { kind: ps.get('export') ? 'export' : 'read' } : { kind: 'action', action: Buffer.isBuffer(req.body) ? ps.get('action') : (req.body || {}).action };
    if (req.method === 'POST' && (req.body || {}).action === 'send_analytics_report') op.action = 'send_analytics_report';
    if (!can(me.role, op)) return res.status(403).json({ error: 'Your role (' + me.role + ') cannot do this' });
  }

  if (!process.env.TURSO_DATABASE_URL) {
    return res.status(503).json({
      error: 'Database not configured. Set TURSO_DATABASE_URL in Vercel env vars.'
    });
  }

  try {
    // ===================== GET =====================
    if (req.method === 'GET') {
      const params = readParams(req);
      const view = params.get('view') || 'submissions';

      // Dashboard stats
      if (params.get('stats') === 'true') {
        const stats = await getDashboardStats();
        return res.status(200).json(stats);
      }

      // Lightweight filter options (country/industry dropdowns)
      if (params.get('filters') === 'true') {
        const filters = await getFilterOptions();
        return res.status(200).json(filters);
      }

      // CSV export of leads
      if (params.get('export') === 'leads') {
        const all = await getSubmissions({ limit: 10000, offset: 0 });
        const csv = jsonToCsv(
          ['id', 'name', 'email', 'phone', 'country', 'company', 'industry', 'status', 'source', 'utm_source', 'utm_medium', 'utm_campaign', 'is_read', 'created_at', 'message'],
          all.map((r) => ({ ...r }))
        );
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="cleverstack-leads.csv"');
        return res.status(200).send(csv);
      }

      // CSV export of contacts (respects the same filters as the list)
      if (params.get('export') === 'contacts') {
        const all = await exportContacts({
          q: params.get('q') || '', kind: params.get('kind') || '', country: params.get('country') || '',
          industry: params.get('industry') || '', tag: params.get('tag') || '', inactiveDays: params.get('inactive_days')
        });
        const csv = jsonToCsv(
          ['id', 'name', 'email', 'phone', 'company', 'country', 'industry', 'kind', 'source', 'owner', 'tags', 'lifetime_value', 'created_at', 'last_activity_at'],
          all.map((r) => ({ ...r }))
        );
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="cleverstack-contacts.csv"');
        return res.status(200).send(csv);
      }

      // Contacts: stats / single contact / paginated list
      if (view === 'contact_stats') {
        return res.status(200).json(await getContactStats());
      }
      if (view === 'contact') {
        const c = await getContact(parseInt(params.get('id')));
        if (!c) return res.status(404).json({ error: 'Contact not found' });
        return res.status(200).json(c);
      }
      if (view === 'lists') return res.status(200).json({ lists: await listLists() });
      if (view === 'suppressions') return res.status(200).json(await listSuppressions({ q: params.get('q') || '', limit: params.get('limit'), offset: params.get('offset') }));
      if (view === 'audience') return res.status(200).json(await audienceOf(params.get('email') || ''));
      if (view === 'campaigns') return res.status(200).json({ campaigns: await listCampaigns() });
      if (view === 'campaign') {
        const c = await getCampaign(parseInt(params.get('id')));
        return c ? res.status(200).json({ campaign: c }) : res.status(404).json({ error: 'Campaign not found' });
      }
      if (view === 'campaign_report') {
        const r = await campaignReport(parseInt(params.get('id')));
        return r ? res.status(200).json(r) : res.status(404).json({ error: 'Campaign not found' });
      }
      if (view === 'campaign_recipients') return res.status(200).json(await campaignRecipientRows(parseInt(params.get('id')), { filter: params.get('filter') || '', limit: params.get('limit'), offset: params.get('offset') }));
      if (view === 'campaign_settings') return res.status(200).json(await getCampaignSettings());
      if (view === 'campaigns_overview') return res.status(200).json(await campaignsOverview());
      if (view === 'contacts') {
        const data = await listContacts({
          q: params.get('q') || '', kind: params.get('kind') || '', country: params.get('country') || '', list: params.get('list') || '',
          industry: params.get('industry') || '', tag: params.get('tag') || '', sort: params.get('sort') || 'recent',
          inactiveDays: params.get('inactive_days'), limit: params.get('limit'), offset: params.get('offset')
        });
        return res.status(200).json(data);
      }

      // CSV export of subscribers
      if (params.get('export') === 'subscribers') {
        const all = await getSubscribers({ limit: 10000, offset: 0 });
        const csv = jsonToCsv(
          ['id', 'email', 'name', 'source', 'status', 'created_at'],
          all.map((r) => ({ ...r }))
        );
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="cleverstack-subscribers.csv"');
        return res.status(200).send(csv);
      }

      // Subscribers list
      if (view === 'subscribers') {
        const limit = parseInt(params.get('limit')) || 100;
        const offset = parseInt(params.get('offset')) || 0;
        const search = params.get('q') || '';
        const subscribers = await getSubscribers({ limit, offset, search });
        const total = await getSubscriberCount();
        return res.status(200).json({ subscribers, total, limit, offset });
      }

      // Reviews + invites
      if (view === 'reviews') {
        const status = params.get('status') || '';
        const { rows, total } = await getAdminReviews({ status, limit: parseInt(params.get('limit')) || 200, offset: parseInt(params.get('offset')) || 0 });
        const invites = await getAdminInvites(100);
        const pending = await getPendingReviewCount();
        return res.status(200).json({ reviews: rows, total, pending, invites });
      }

      // client-account orders (lib/accounts.js): list and one order with its timeline
      if (view === 'account') {
        const d = await accountDetail(parseInt(params.get('id')));
        if (!d) return res.status(404).json({ error: 'Account not found' });
        return res.status(200).json(d);
      }
      if (view === 'packages') return res.status(200).json({ packages: await adminPackages(), services: SERVICE_SLUGS.map((slug) => ({ slug, name: SERVICE_NAMES[slug] || slug })) });
      if (view === 'accounts') return res.status(200).json({ accounts: await listAccounts({ q: params.get('q') || '' }) });
      if (view === 'orders') return res.status(200).json({ orders: await listOrders({ status: params.get('status') || '', q: params.get('q') || '' }), statuses: ORDER_STATUSES });
      // the Orders calendar: due dates, deliveries and the team's reminders between two days
      if (view === 'calendar') return res.status(200).json({ orders: await calendarOrders(params.get('from') || '', params.get('to') || '') });
      if (view === 'order') {
        const o = await getOrder(parseInt(params.get('id')));
        if (!o) return res.status(404).json({ error: 'Order not found' });
        return res.status(200).json({ order: o, events: await orderEvents(o.id) });
      }
      if (view === 'inbox') {
        return res.status(200).json(await listConversations({ status: params.get('status') || '', q: params.get('q') || '', limit: parseInt(params.get('limit')) || 50, offset: parseInt(params.get('offset')) || 0 }));
      }
      if (view === 'thread') {
        const id = parseInt(params.get('id'));
        const conversation = await getConversation(id);
        if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
        const after = parseInt(params.get('after')) || 0;
        const now = await serverNow();
        const messages = await getMessages(id, after);
        const changed = after ? await changedSince(id, params.get('since'), after) : [];
        const newest = messages.length ? messages[messages.length - 1].id : after;
        if (me.role !== 'viewer' && await needsRead(conversation, 'staff', newest)) { await markConvRead(id, 'staff'); conversation.unread_staff = 0; }
        return res.status(200).json({ conversation, messages, changed, now, seen: conversation.client_seen_id, typing: conversation.client_typing, link: after ? undefined : await linkFor(id, siteUrl()) });
      }
      if (view === 'file') {
        const file = await getFile(parseInt(params.get('conv')), parseInt(params.get('id')));
        if (!file) return res.status(404).json({ error: 'File not found' });
        return sendFile(res, file, { download: params.get('dl') === '1' });
      }
      // Inbox lead panel: the enquiry behind a conversation (score, first page, source, country) and earlier enquiries
      if (view === 'push_key') return res.status(200).json({ key: pushKey() });
      if (view === 'thread_lead') {
        const conversation = await getConversation(parseInt(params.get('id')));
        if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
        const sub = conversation.submission_id ? await getSubmission(conversation.submission_id) : null;
        let lead = null;
        if (sub) {
          const s = (await withScores([{ ...sub }]))[0];
          lead = { id: Number(s.id), name: s.name, email: s.email, phone: s.phone || '', company: s.company || '', country: s.country || '', industry: s.industry || '',
            source: s.source || '', status: s.status || 'new', created_at: s.created_at, utm_source: s.utm_source || '', utm_medium: s.utm_medium || '', utm_campaign: s.utm_campaign || '',
            intent: s.intent || '', score: s.score, tier: s.tier, score_reasons: s.score_reasons || [], journey: s.journey || null };
        }
        const db = getClient();
        const earlier = (await db.execute({ sql: 'SELECT id, source, status, created_at, substr(message, 1, 140) AS message FROM submissions WHERE lower(email) = lower(?) AND id <> ? ORDER BY id DESC LIMIT 10', args: [conversation.client_email, sub ? sub.id : 0] })).rows
          .map((r) => ({ id: Number(r.id), source: r.source || '', status: r.status || '', created_at: r.created_at, message: r.message || '' }));
        return res.status(200).json({ lead, earlier });
      }
      if (view === 'lead_conversations') {
        return res.status(200).json({ conversations: await conversationsForSubmission(parseInt(params.get('id'))) });
      }

      if (view === 'ab_tests') {
        return res.status(200).json({ tests: await listTestsWithResults() });
      }

      // Who is logged in (role drives what the CRM shows)
      if (view === 'me') {
        return res.status(200).json({ user: me });
      }

      // Website analytics (first-party): range = day | week | month | quarter
      if (view === 'analytics') {
        return res.status(200).json(await getAnalytics(params.get('range') || 'week'));
      }
      if (view === 'journeys') {
        return res.status(200).json({ journeys: await getRecentJourneys(parseInt(params.get('limit')) || 15) });
      }

      // Email log
      if (view === 'email_log') {
        const limit = parseInt(params.get('limit')) || 100;
        const log = await getEmailLog(limit);
        return res.status(200).json({ log, limit });
      }

      // Submissions / leads list (default)
      const limit = parseInt(params.get('limit')) || 100;
      const offset = parseInt(params.get('offset')) || 0;
      const unreadOnly = params.get('unread') === 'true';
      const status = params.get('status') || '';
      const search = params.get('q') || '';
      const industry = params.get('industry') || '';
      const country = params.get('country') || '';

      const total = await getSubmissionCount({ unread: unreadOnly, status, search, industry, country });
      const tierFilter = params.get('tier') || '';
      let submissions;
      if (params.get('sort') === 'score' || tierFilter) {
        // rank the whole filtered set by score (newest 3000), then page
        let all = await withScores(await getSubmissions({ limit: 3000, offset: 0, unread: unreadOnly, status, search, industry, country }));
        if (tierFilter) all = all.filter((r) => r.tier === tierFilter);
        if (params.get('sort') === 'score') all.sort((a, b) => b.score - a.score || String(b.created_at).localeCompare(String(a.created_at)));
        return res.status(200).json({ submissions: all.slice(offset, offset + limit), total: tierFilter ? all.length : total, limit, offset });
      }
      submissions = await withScores(await getSubmissions({ limit, offset, unread: unreadOnly, status, search, industry, country }));

      return res.status(200).json({
        submissions,
        total,
        limit,
        offset
      });
    }

    // ===================== POST =====================
    if (req.method === 'POST') {
      const body = Buffer.isBuffer(req.body) ? {} : (req.body || {});
      const action = Buffer.isBuffer(req.body) ? readParams(req).get('action') : body.action;

      if (!action) {
        return res.status(400).json({ error: 'action is required' });
      }

      // ---- Account / team ----
      if (action === 'logout') { await staffLogout(bearerOf(req) || cookieOf(req)); clearSession(res); return res.status(200).json({ success: true }); }
      if (action === 'change_password' && !auth.staff) {
        // owner: replaces ADMIN_PASSWORD; every other owner session is signed out, this browser gets a fresh one
        try { const s = await changeOwnerPassword(body.current, body.next); setSession(res, s.token, s.expiresAt); }
        catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); throw e; }
        return res.status(200).json({ success: true, message: 'Password changed. Other devices have been signed out.' });
      }
      if (action === 'change_password') {
        try { await changeOwnPassword(me.id, body.current, body.next); }
        catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); throw e; }
        return res.status(200).json({ success: true, message: 'Password changed' });
      }
      try {
        if (action === 'team_list') return res.status(200).json({ team: await listStaff() });
        if (action === 'team_create') { const r = await createStaff({ email: body.email, name: body.name, role: body.role }); const mail = await emailTeamMember({ email: String(body.email).trim().toLowerCase(), name: body.name, role: body.role, password: r.password }); return res.status(200).json({ success: true, password: r.password, emailed: mail.sent, emailError: mail.error }); }
        if (action === 'team_update') { await updateStaff(parseInt(body.id), { role: body.role, active: body.active, name: body.name }); return res.status(200).json({ success: true }); }
        if (action === 'team_reset_password') { const r = await resetStaffPassword(parseInt(body.id)); const mail = r.user ? await emailTeamMember({ ...r.user, password: r.password, reset: true }) : { sent: false }; return res.status(200).json({ success: true, password: r.password, emailed: mail.sent, emailError: mail.error }); }
        if (action === 'team_delete') { await deleteStaff(parseInt(body.id)); return res.status(200).json({ success: true }); }
        // ---- client-account orders ----
        if (action === 'offer_create') {
          const r = await createOffer({ email: body.email, title: body.title, description: body.description, amount: body.amount, currency: body.currency, revisions: body.revisions, days: body.days, staffName: staffLabel(me) });
          if (r.error) return res.status(400).json({ error: r.error });
          const mail = await emailOffer(r.order, staffLabel(me));
          return res.status(200).json({ order: r.order, emailed: mail.sent, emailError: mail.error });
        }
        if (['order_deliver', 'order_start', 'order_cancel'].includes(action)) {
          const r = await orderTransition(parseInt(body.id), action.slice(6), { who: 'staff', staffName: staffLabel(me), note: body.note, files: Array.isArray(body.files) ? body.files : [] });
          if (r.error) return res.status(400).json({ error: r.error });
          const files = action === 'order_deliver' && r.order.delivery.length ? '\n\nFiles: ' + r.order.delivery.map((x) => x.name).join(', ') + ' (download them on your order page)' : '';
          const mail = await emailOrderUpdate(r.order, { deliver: 'Your delivery is ready', start: 'Work on your order has started', cancel: 'Your order was cancelled' }[action.slice(6)], (body.note || '') + files);
          return res.status(200).json({ order: r.order, emailed: mail.sent });
        }
        // a message to the client in the order's chat (payment link or invoice, questions, updates); emailed too
        if (action === 'order_message') {
          const o = await getOrder(parseInt(body.id));
          if (!o) return res.status(404).json({ error: 'Order not found' });
          const text = String(body.body || '').trim().slice(0, 5000);
          if (!text) return res.status(400).json({ error: 'Write the message first.' });
          let convId = o.conversation_id;
          if (!convId) {
            const { conversation } = await createConversation({ name: o.email, email: o.email, subject: o.number + ': ' + o.title, firstMessage: text, firstSender: 'staff', staffName: staffLabel(me) });
            convId = conversation.id;
            await getClient().execute({ sql: 'UPDATE orders SET conversation_id = ? WHERE id = ?', args: [convId, o.id] });
          } else await addMessage(convId, { sender: 'staff', body: text, staffName: staffLabel(me) });
          const conv = await getConversation(convId);
          try { await notifyEmail(o.email, { kind: 'message', title: 'New message from ' + staffLabel(me) + ' at CleverStack', body: text.slice(0, 160), link: '/order?id=' + o.id }); } catch (e) { console.error('message notification failed:', e.message); }
          const mail = await notifyClient(conv, staffLabel(me), text);
          return res.status(200).json({ ok: true, conversation_id: convId, emailed: mail.sent });
        }
        if (action === 'pkg_save' || action === 'pkg_create') {
          const r = action === 'pkg_create' ? await createPackage(body.key, body.package) : await saveDraft(String(body.key || ''), body.package);
          if (r.error) return res.status(400).json({ error: r.error });
          return res.status(200).json({ ok: true, packages: await adminPackages() });
        }
        if (['pkg_publish', 'pkg_discard', 'pkg_hide', 'pkg_show', 'pkg_up', 'pkg_down'].includes(action)) {
          const k = String(body.key || '');
          const r = action === 'pkg_publish' ? await publishPackage(k) : action === 'pkg_discard' ? await discardDraft(k)
            : action === 'pkg_hide' || action === 'pkg_show' ? await setPackageActive(k, action === 'pkg_show') : await movePackage(k, action === 'pkg_up' ? 'up' : 'down');
          if (r.error) return res.status(400).json({ error: r.error });
          return res.status(200).json({ ok: true, packages: await adminPackages() });
        }
        if (action === 'order_mark_paid') {
          const r = await markPaidManually(parseInt(body.id), staffLabel(me), body.note);
          if (r.error) return res.status(400).json({ error: r.error });
          const mail = await emailOrderUpdate(r.order, 'Payment received, thank you', (body.note ? body.note + '\n\n' : '') + 'Next: open your order and tell us what you need, so we can start.');
          return res.status(200).json({ order: r.order, emailed: mail.sent });
        }
        if (action === 'refund_approve') {
          const r = await orderTransition(parseInt(body.id), 'refund_approved', { who: 'staff', staffName: staffLabel(me), note: body.note });
          if (r.error) return res.status(400).json({ error: r.error });
          const mail = await emailOrderUpdate(r.order, 'Your cancellation is approved', (body.note ? body.note + '\n\n' : '') + 'Your refund goes back to the card or account you paid with. Banks usually show it within 5 to 10 business days.');
          return res.status(200).json({ order: r.order, emailed: mail.sent });
        }
        if (action === 'refund_decline') {
          const r = await declineCancellation(parseInt(body.id), staffLabel(me), body.note);
          if (r.error) return res.status(400).json({ error: r.error });
          const mail = await emailOrderUpdate(r.order, 'An answer to your cancellation request', body.note);
          return res.status(200).json({ order: r.order, emailed: mail.sent });
        }
        // delivery date (the client sees it in the activity) and the team's private reminder
        if (action === 'order_schedule') {
          const r = await scheduleOrder(parseInt(body.id), { due: body.due, reminder: body.reminder === undefined ? undefined : String(body.reminder || ''), note: body.note, staffName: staffLabel(me) });
          if (r.error) return res.status(400).json({ error: r.error });
          return res.status(200).json({ order: r.order });
        }
        if (action === 'order_update') {
          const r = await addStaffNote(parseInt(body.id), staffLabel(me), body.note);
          if (r.error) return res.status(400).json({ error: r.error });
          const mail = await emailOrderUpdate(r.order, 'An update on your order', body.note);
          return res.status(200).json({ order: r.order, emailed: mail.sent });
        }
        if (action === 'msg_send') {
          const id = parseInt(body.id);
          await addMessage(id, { sender: 'staff', body: body.body, staffName: staffLabel(me) });
          const conv = await getConversation(id);
          // the client's account bell (if they have a verified account with this email)
          try { await notifyEmail(conv.client_email, { kind: 'message', title: 'New message from ' + staffLabel(me) + ' at CleverStack', body: String(body.body).slice(0, 160), link: '/account#messages' }); } catch (e) { console.error('message notification failed:', e.message); }
          const [mail] = await Promise.all([body.email === false ? { sent: false } : notifyClient(conv, staffLabel(me), String(body.body)),
            pushToClient(conv, { staffName: staffLabel(me), text: String(body.body) })]);
          return res.status(200).json({ success: true, emailed: mail.sent, emailError: mail.error });
        }
        if (action === 'conv_create') {
          const { conversation } = await createConversation({ name: body.name, email: body.email, subject: body.subject, submissionId: parseInt(body.submission_id) || null,
            firstMessage: body.body, firstSender: 'staff', staffName: staffLabel(me) });
          const mail = await notifyClient(conversation, staffLabel(me), String(body.body || ''));
          return res.status(200).json({ success: true, id: conversation.id, emailed: mail.sent, emailError: mail.error });
        }
        if (action === 'msg_upload') {
          if (!Buffer.isBuffer(req.body)) return res.status(400).json({ error: 'Send the file as raw bytes' });
          const ps = readParams(req), id = parseInt(ps.get('id'));
          const conv = await getConversation(id);
          if (!conv) return res.status(404).json({ error: 'Conversation not found' });
          const file = await saveFile(id, { name: ps.get('name'), data: req.body });
          const msgId = await addMessage(id, { sender: 'staff', body: '', fileId: file.id, staffName: staffLabel(me) });
          const push = pushToClient(conv, { staffName: staffLabel(me), text: '📎 ' + file.name });
          const mail = ps.get('email') === '1' ? await notifyClient(conv, staffLabel(me), '📎 Sent you a file: ' + file.name + '\n\nOpen the conversation to view or download it.') : { sent: false };
          await push;
          return res.status(200).json({ success: true, id: msgId, file, emailed: mail.sent, emailError: mail.error });
        }
        // this device gets a notification for every client message (CRM Inbox bell / installed CRM app)
        if (action === 'push_sub') { await pushSubscribe({ kind: 'staff', staffId: Number(me.id) || 0, sub: body.sub }); return res.status(200).json({ success: true }); }
        if (action === 'push_unsub') { await pushUnsubscribe(String((body.sub && body.sub.endpoint) || body.endpoint || '')); return res.status(200).json({ success: true }); }
        if (action === 'msg_edit') { await editMessage(parseInt(body.id), parseInt(body.message_id), 'staff', body.body); return res.status(200).json({ success: true }); }
        if (action === 'msg_delete') { await deleteMessage(parseInt(body.id), parseInt(body.message_id), 'staff'); return res.status(200).json({ success: true }); }
        if (action === 'msg_typing') { await setTyping(parseInt(body.id), 'staff'); return res.status(200).json({ success: true }); }
        if (action === 'conv_status') { await setConvStatus(parseInt(body.id), body.status); return res.status(200).json({ success: true }); }
        if (action === 'conv_archive') { await setConvFlags(parseInt(body.id), { archived: !!body.archived }); return res.status(200).json({ success: true }); }
        if (action === 'conv_pin') { await setConvFlags(parseInt(body.id), { pinned: !!body.pinned }); return res.status(200).json({ success: true }); }
        if (action === 'conv_unread') { await markConvUnread(parseInt(body.id)); return res.status(200).json({ success: true }); }
        if (action === 'conv_read') { await markConvRead(parseInt(body.id), 'staff'); return res.status(200).json({ success: true }); }
        if (action === 'conv_delete') { await deleteConversation(parseInt(body.id)); return res.status(200).json({ success: true }); }
        if (action === 'conv_rotate') { await rotateToken(parseInt(body.id)); return res.status(200).json({ success: true, link: await linkFor(parseInt(body.id), siteUrl()) }); }
        if (action === 'ab_create') { const id = await createTest(body); return res.status(200).json({ success: true, id }); }
        if (action === 'ab_status') { await setTestStatus(parseInt(body.id), body.status); return res.status(200).json({ success: true }); }
        if (action === 'ab_delete') { await deleteTest(parseInt(body.id)); return res.status(200).json({ success: true }); }
      } catch (e) {
        if (e.status) return res.status(e.status).json({ error: e.message });
        throw e;
      }

      // ---- Analytics: email the weekly report now (same email the Monday cron sends) ----
      if (action === 'send_analytics_report') {
        if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: 'RESEND_API_KEY is not set, so emails cannot be sent' });
        const r = await sendWeeklyReport();
        return res.status(r.ok ? 200 : 502).json(r.ok ? { success: true, message: 'Report sent to your inbox', subject: r.subject } : { error: r.error || 'Email failed' });
      }

      // ---- SEO and leads report for last month (same email the cron sends on the 3rd) ----
      if (action === 'send_leads_report') {
        if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: 'RESEND_API_KEY is not set, so emails cannot be sent' });
        const r = await sendMonthlyLeadsReport();
        return res.status(r.ok ? 200 : 502).json(r.ok ? { success: true, message: 'Report sent to your inbox', subject: r.subject } : { error: r.error || 'Email failed' });
      }

      // ---- Lead actions ----
      if (action === 'mark_read') {
        if (!body.id) return res.status(400).json({ error: 'id required' });
        await markAsRead(body.id);
        return res.status(200).json({ success: true, message: 'Marked as read' });
      }

      if (action === 'get') {
        if (!body.id) return res.status(400).json({ error: 'id required' });
        const found = await getSubmission(body.id);
        if (!found) return res.status(404).json({ error: 'Submission not found' });
        await markAsRead(body.id);
        const [submission] = await withScores([found]);
        return res.status(200).json({ submission });
      }

      if (action === 'delete') {
        if (!body.id) return res.status(400).json({ error: 'id required' });
        await deleteSubmission(body.id);
        return res.status(200).json({ success: true, message: 'Deleted' });
      }

      if (action === 'set_status') {
        if (!body.id || !body.status) return res.status(400).json({ error: 'id and status required' });
        await updateSubmissionStatus(body.id, body.status);
        return res.status(200).json({ success: true, message: 'Status updated to ' + body.status });
      }

      if (action === 'scan_pitches') {
        const r = await tagPitches(detectPitch);
        return res.status(200).json({ success: true, ...r, message: r.tagged.length + ' vendor pitch' + (r.tagged.length === 1 ? '' : 'es') + ' found in ' + r.scanned + ' new leads' });
      }

      if (action === 'add_note') {
        if (!body.id || !body.note) return res.status(400).json({ error: 'id and note required' });
        await addSubmissionNote(body.id, String(body.note).slice(0, 2000));
        return res.status(200).json({ success: true, message: 'Note added' });
      }

      if (action === 'set_follow_up') {
        if (!body.id) return res.status(400).json({ error: 'id required' });
        const date = body.follow_up_date || '';
        if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          return res.status(400).json({ error: 'follow_up_date must be YYYY-MM-DD' });
        }
        await setSubmissionFollowUp(body.id, date || null);
        return res.status(200).json({ success: true, message: date ? 'Follow-up set for ' + date : 'Follow-up cleared' });
      }

      if (action === 'reply') {
        if (!body.id || !body.body) return res.status(400).json({ error: 'id and body required' });
        const submission = await getSubmission(body.id);
        if (!submission) return res.status(404).json({ error: 'Submission not found' });

        const subject = body.subject || 'Re: Your message to CleverStack';
        const result = await sendResendEmail({
          to: submission.email,
          subject,
          html: replyEmailTemplate(submission, String(body.body).slice(0, 10000)),
          replyTo: 'hello@cleverstack.dev'
        });
        await logEmail({
          to_email: submission.email,
          type: 'reply',
          subject,
          status: result.ok ? 'sent' : 'failed',
          error: result.ok ? '' : result.error
        });
        if (result.ok) {
          await markAsRead(body.id);
          return res.status(200).json({ success: true, message: 'Reply sent to ' + submission.email });
        }
        return res.status(500).json({ error: 'Email failed: ' + result.error });
      }

      // ---- Contact (CRM) actions ----
      if (action === 'contact_create') {
        const name = String(body.name || '').trim();
        const email = String(body.email || '').trim();
        if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'A name and a valid email are required' });
        try {
          const id = await createContact(body);
          await addActivity(id, 'note', 'Contact added manually');
          return res.status(200).json({ success: true, id });
        } catch (e) {
          if (/UNIQUE/i.test(String(e.message))) return res.status(409).json({ error: 'A contact with that email already exists' });
          throw e;
        }
      }

      if (action === 'contact_update') {
        if (!body.id) return res.status(400).json({ error: 'id required' });
        const before = await getContact(body.id);
        if (!before) return res.status(404).json({ error: 'Contact not found' });
        await updateContact(body.id, body);
        if (body.kind && body.kind !== before.contact.kind && KINDS.includes(body.kind)) {
          await addActivity(body.id, 'status', 'Changed from ' + before.contact.kind + ' to ' + body.kind);
        }
        return res.status(200).json({ success: true });
      }

      if (action === 'contact_note') {
        const text = String(body.note || '').trim();
        if (!body.id || !text) return res.status(400).json({ error: 'id and note required' });
        await addActivity(body.id, 'note', text.slice(0, 2000));
        return res.status(200).json({ success: true });
      }

      if (action === 'contact_import') {
        if (!Array.isArray(body.rows) || !body.rows.length) return res.status(400).json({ error: 'rows required' });
        const result = await importContacts(body.rows, { kind: body.kind, source: body.source, tags: body.tags });
        return res.status(200).json({ success: true, ...result });
      }

      // ---- Win-back / check-in campaigns to a CRM segment ----
      // Sent in small batches (max 100 per call) so a serverless function never runs long; the
      // screen calls again until nothing remains. Anyone who unsubscribed or already received this
      // campaign name is skipped automatically, so re-running is always safe.
      // ---- Audience: lists, tags, suppression, import ----
      const listResult = (r) => (r && r.error ? res.status(400).json({ error: r.error }) : res.status(200).json({ success: true, ...r }));
      if (action === 'list_create') return listResult(await createList(body.name, body.description));
      if (action === 'list_update') return listResult(await updateList(parseInt(body.id), body));
      if (action === 'list_delete') { await deleteList(parseInt(body.id)); return res.status(200).json({ success: true }); }
      if (action === 'list_add') return listResult(await addToList(parseInt(body.list_id), { contactIds: body.contact_ids, emails: body.emails, filters: body.filters }));
      if (action === 'list_remove') { await removeFromList(parseInt(body.list_id), body.contact_ids); return res.status(200).json({ success: true }); }
      if (action === 'audience_set') return listResult(await setAudience(body.email, { name: body.name, listId: body.list_id, add: !!body.add, addTag: body.add_tag, removeTag: body.remove_tag }));
      if (action === 'suppression_add') {
        const emails = String(body.emails || '').split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)).slice(0, 1000);
        for (const e of emails) await suppress(e, 'manual');
        return res.status(200).json({ success: true, added: emails.length });
      }
      if (action === 'suppression_remove') {
        const r = await unsuppress(body.email);
        return r.removed ? res.status(200).json({ success: true }) : res.status(400).json({ error: r.error });
      }
      if (action === 'audience_import') return res.status(200).json({ success: true, ...(await importAudience(body.rows, { listId: body.list_id, tags: body.tags, source: body.source, consent: body.consent })) });
      if (action === 'audience_import_site') return listResult(await importFromSite({ source: body.source, status: body.status, since: body.since, listId: body.list_id, tags: body.tags }));

      // ---- Email campaigns (lib/campaigns.js) ----
      if (action === 'camp_settings') return res.status(200).json({ success: true, settings: await saveCampaignSettings(body) });
      if (action === 'camp_audience') return res.status(200).json({ success: true, ...(await audienceSummary(body.audience)) });
      if (action === 'camp_save') return listResult(await saveCampaign(body));
      if (action === 'camp_delete') return listResult(await deleteCampaign(parseInt(body.id)));
      if (action === 'camp_duplicate') return listResult(await duplicateCampaign(parseInt(body.id)));
      if (action === 'camp_preview') return res.status(200).json({ success: true, ...(await renderPreview(body, body.variant)) });
      if (action === 'camp_test') return listResult(await sendTest(body, body.emails));
      if (action === 'camp_start') {
        const r = await startCampaign(parseInt(body.id), { schedule_at: body.schedule_at, confirm_permission: !!body.confirm_permission });
        if (r.needs_confirmation) return res.status(409).json(r);
        return listResult(r);
      }
      if (action === 'camp_tick') {
        await runDue(0); // scheduled campaigns and A/B winners that are now due
        if (!parseInt(body.id)) return res.status(200).json({ success: true });
        return res.status(200).json({ success: true, ...(await runCampaign(parseInt(body.id), 35000)) });
      }
      if (action === 'camp_control') return listResult(await controlCampaign(parseInt(body.id), String(body.op || '')));
      if (action === 'camp_winner') return listResult(await pickWinner(parseInt(body.id), body.winner));

      if (action === 'campaign_preview' || action === 'campaign_send') {
        const campaign = String(body.campaign || '').replace(/[^A-Za-z0-9 \-]/g, '').trim().slice(0, 60);
        if (campaign.length < 3) return res.status(400).json({ error: 'Give the campaign a name (letters, numbers, spaces, hyphens)' });
        const fl = body.filters || {};
        const filters = {
          kind: String(fl.kind || ''), country: String(fl.country || ''), industry: String(fl.industry || ''),
          tag: String(fl.tag || ''), inactiveDays: fl.inactive_days
        };

        if (action === 'campaign_preview') {
          const { total } = await campaignRecipients(filters, campaign, 0);
          return res.status(200).json({ success: true, total });
        }

        const subject = String(body.subject || '').trim().slice(0, 200);
        const text = String(body.body || '').trim().slice(0, 10000);
        if (!subject || !text) return res.status(400).json({ error: 'subject and body required' });
        if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: 'RESEND_API_KEY is not set, so emails cannot be sent' });

        const { total, rows } = await campaignRecipients(filters, campaign, 100);
        let sent = 0, failed = 0;
        for (let i = 0; i < rows.length; i += 10) {
          const chunk = rows.slice(i, i + 10);
          const results = await Promise.allSettled(chunk.map(async (c) => {
            const result = await sendResendEmail({
              to: c.email,
              subject,
              html: campaignEmailTemplate(c.name, text, c.email),
              replyTo: 'hello@cleverstack.dev'
            });
            await logEmail({ to_email: c.email, type: 'campaign', subject, status: result.ok ? 'sent' : 'failed', error: result.ok ? '' : result.error });
            // Only mark as received when it actually went out, so failures are retried next call.
            if (result.ok) await recordCampaignSent(c.id, campaign, subject);
            return result.ok;
          }));
          for (const r of results) { if (r.status === 'fulfilled' && r.value) sent++; else failed++; }
        }
        // 'remaining' excludes the ones we just handled successfully; failed ones stay in the queue
        return res.status(200).json({ success: true, sent, failed, remaining: Math.max(0, total - sent), total });
      }

      // ---- Review actions ----
      if (action === 'create_invite') {
        const name = String(body.client_name || '').trim().slice(0, 120);
        const email = String(body.client_email || '').trim().slice(0, 200);
        if (name.length < 2) return res.status(400).json({ error: 'client_name required' });
        if (email && !/^[^s@]+@[^s@]+.[^s@]+$/.test(email)) return res.status(400).json({ error: 'Invalid client_email' });
        const project = String(body.project || '').trim().slice(0, 160);
        const invite = await createReviewInvite({ client_name: name, client_email: email, project, days: 30 });
        const link = siteUrl() + '/review.html?t=' + invite.token;
        let emailed = false;
        if (body.send_email && email) {
          const subject = 'How did we do? A quick review request from CleverStack';
          const result = await sendResendEmail({
            to: email,
            subject,
            html: reviewInviteTemplate(name, link, project),
            replyTo: 'hello@cleverstack.dev'
          });
          await logEmail({ to_email: email, type: 'review_invite', subject, status: result.ok ? 'sent' : 'failed', error: result.ok ? '' : result.error });
          emailed = result.ok;
        }
        // The raw link is only ever shown now — copy it if you did not email it.
        return res.status(200).json({ success: true, link, emailed, expires_at: invite.expires_at });
      }

      if (action === 'review_status') {
        if (!body.id || !['approved', 'rejected', 'pending'].includes(body.status)) return res.status(400).json({ error: 'id and valid status required' });
        await setReviewStatus(body.id, body.status, typeof body.verified === 'boolean' ? body.verified : undefined);
        return res.status(200).json({ success: true, message: 'Review ' + body.status });
      }

      if (action === 'review_reply') {
        if (!body.id) return res.status(400).json({ error: 'id required' });
        await setReviewReply(body.id, String(body.reply || '').trim().slice(0, 1500));
        return res.status(200).json({ success: true, message: 'Reply saved' });
      }

      if (action === 'review_delete') {
        if (!body.id) return res.status(400).json({ error: 'id required' });
        await deleteReview(body.id);
        return res.status(200).json({ success: true, message: 'Review deleted' });
      }

      // ---- Subscriber actions ----
      if (action === 'delete_subscriber') {
        if (!body.id) return res.status(400).json({ error: 'id required' });
        const gone = (await getClient().execute({ sql: 'SELECT email FROM subscribers WHERE id = ?', args: [body.id] })).rows[0];
        await deleteSubscriber(body.id);
        if (gone) await removeNewsletterTag(gone.email); // no longer a newsletter subscriber, still a contact
        return res.status(200).json({ success: true, message: 'Subscriber deleted' });
      }

      if (action === 'broadcast') {
        if (!body.subject || !body.body) return res.status(400).json({ error: 'subject and body required' });
        const all = await getSubscribers({ limit: 10000, offset: 0 });
        const blocked = new Set((await getClient().execute('SELECT lower(email) AS e FROM email_suppressions')).rows.map((r) => r.e));
        const active = all.filter((s) => (s.status === 'active' || !s.status) && !blocked.has(String(s.email).toLowerCase()));
        const target = active.map((s) => s.email);

        if (target.length === 0) {
          return res.status(200).json({ success: true, message: 'No active subscribers to send to', sent: 0 });
        }

        let sent = 0;
        let failed = 0;
        const BATCH = 50;
        for (let i = 0; i < target.length; i += BATCH) {
          const batch = target.slice(i, i + BATCH);
          const htmlBatch = batch.map((email) =>
            broadcastEmailTemplate(String(body.body).slice(0, 10000)).replace('__EMAIL__', encodeURIComponent(email))
          );
          // Send all emails in batch in parallel
          const results = await Promise.allSettled(
            batch.map((email, j) =>
              sendResendEmail({
                to: email,
                subject: String(body.subject),
                html: htmlBatch[j]
              }).then(async (result) => {
                await logEmail({
                  to_email: email,
                  type: 'broadcast',
                  subject: String(body.subject),
                  status: result.ok ? 'sent' : 'failed',
                  error: result.ok ? '' : result.error
                });
                return result;
              })
            )
          );
          for (const r of results) {
            if (r.status === 'fulfilled' && r.value && r.value.ok) sent++;
            else failed++;
          }
        }

        return res.status(200).json({
          success: true,
          message: 'Broadcast complete: ' + sent + ' sent, ' + failed + ' failed',
          sent,
          failed,
          total: target.length
        });
      }

      return res.status(400).json({ error: 'Unknown action: ' + action });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    await reportError(err, { where: 'api/admin' });
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export default withMonitor('api/admin', handler);
