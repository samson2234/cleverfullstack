export const config = { runtime: 'nodejs' };

// api/pulse.js — receives first-party analytics beacons from analytics.js (page views, clicks, engagement, leads).
// Cookieless and privacy-first: see lib/analytics.js. Named "pulse" rather than "track" because ad blockers
// commonly block URLs containing "track", which would make the numbers inaccurate.
//
// Accepts POST text/plain (navigator.sendBeacon) or application/json: { s: sessionId, w: screenWidth, e: [events] }
// Ignores bots, requests from other websites, and anything malformed. Always answers 204 so it never affects pages.

import { recordEvents, isBot } from '../lib/analytics.js';
import { rateLimit, clientIp } from '../lib/rate-limit.js';
import { siteUrl } from '../lib/email.js';
import { activeTests } from '../lib/ab.js';
import { withMonitor, reportError } from '../lib/monitor.js';
import { getClient } from '../lib/db.js';
import { PIXEL, recordOpen, resolveClick } from '../lib/campaigns.js';

function ownHosts() {
  const hosts = ['cleverstack.dev', 'cleverfullstack.vercel.app'];
  try { hosts.push(new URL(siteUrl()).hostname.replace(/^www\./, '')); } catch (e) {}
  for (const h of String(process.env.ANALYTICS_HOSTS || '').split(',')) if (h.trim()) hosts.push(h.trim().toLowerCase().replace(/^www\./, ''));
  return [...new Set(hosts)];
}
const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; } };
const header = (req, k) => { const v = req.headers[k]; return Array.isArray(v) ? v[0] : v || ''; };
const decode = (v) => { try { return decodeURIComponent(v); } catch (e) { return v; } };

function reportBrowserError(ev, req, ua) {
  const s = (v, n) => String(v == null ? '' : v).slice(0, n);
  const page = s(ev.p, 200) || '/';
  const msg = s(ev.m, 300).replace(/^Uncaught /, '') || 'Unknown error';
  // no stack (older browsers): point at the file/line the browser gave us
  const stack = s(ev.st, 2000) || (ev.f ? '    at ' + s(ev.f, 200) + ':' + (+ev.l || 0) + ':' + (+ev.c || 0) : '');
  let url = page;
  try { url = new URL(page, siteUrl()).href; } catch (e) {}
  return reportError(new Error(msg), {
    source: 'browser', where: 'page ' + page.split('?')[0], stack, url, ua,
    type: ev.k === 'promise' ? 'UnhandledRejection' : (/^(\w*Error):/.exec(msg) || [])[1] || 'Error',
    tags: { page: page.split('?')[0], country: header(req, 'x-vercel-ip-country'), device: /Mobi/i.test(ua) ? 'mobile' : 'desktop' }
  });
}

// Uptime check (UptimeRobot, the GitHub Actions check). It lives here because Vercel's Hobby plan allows 12 functions;
// /api/health is a rewrite to /api/pulse?health=1 (vercel.json).
//   GET /api/health          -> 200 when the serverless runtime is alive (fast, no database)
//   GET /api/health?deep=1   -> also checks the database and that email is configured; 503 when the database is down
// Answers contain no secrets or data, only "ok"/"down"/"not configured".
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timed out after ' + ms + ' ms')), ms))]);
export function isHealthCheck(url) {
  const u = new URL(String(url || '/'), 'http://x');
  return u.searchParams.get('health') === '1' || /\/api\/health\/?$/.test(u.pathname);
}
async function healthCheck(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const deep = new URL(String(req.url || '/'), 'http://x').searchParams.get('deep') === '1';
  const out = { ok: true, status: 'ok', time: new Date().toISOString() };
  if (deep) {
    if (!process.env.TURSO_DATABASE_URL) out.database = 'not configured';
    else {
      const t0 = Date.now();
      try { await withTimeout(getClient().execute('SELECT 1'), 5000); out.database = 'ok'; out.database_ms = Date.now() - t0; }
      catch (e) { out.database = 'down'; out.ok = false; out.status = 'degraded'; console.error('health: database check failed:', e.message); }
    }
    out.email = process.env.RESEND_API_KEY ? 'configured' : 'not configured';
    out.error_alerts = process.env.SENTRY_DSN ? 'configured' : 'not configured';
  }
  return res.status(out.ok ? 200 : 503).json(out);
}

async function handler(req, res) {
  if (req.method === 'GET' && isHealthCheck(req.url)) return healthCheck(req, res);
  // email campaigns: open pixel (?o=token) and link clicks (?c=token&l=link). Always answers, even if the DB is down.
  if (req.method === 'GET' && /[?&]o=/.test(req.url || '')) {
    const q = new URL(req.url, 'http://x').searchParams;
    try { if (process.env.TURSO_DATABASE_URL) { const ua = header(req, 'user-agent'); await recordOpen(q.get('o'), ua, isBot(ua)); } }
    catch (err) { await reportError(err, { where: 'campaign: open not recorded' }); }
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Cache-Control', 'no-store, private');
    return res.status(200).send(PIXEL);
  }
  if (req.method === 'GET' && /[?&]c=/.test(req.url || '')) {
    const q = new URL(req.url, 'http://x').searchParams;
    let target = null;
    try { if (process.env.TURSO_DATABASE_URL) { const ua = header(req, 'user-agent'); target = await resolveClick(q.get('c'), q.get('l'), ua, isBot(ua)); } }
    catch (err) { await reportError(err, { where: 'campaign: click not recorded' }); }
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Location', target || siteUrl());
    return res.status(302).end();
  }
  if (req.method === 'GET' && /[?&]ab=1/.test(req.url || '')) {
    // running A/B tests for the website (no names or results); cached at the edge for a minute
    let tests = [];
    try { if (process.env.TURSO_DATABASE_URL) tests = await activeTests(); } catch (e) { console.error('ab config:', e && e.message); }
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    return res.status(200).json({ tests });
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end(); }
  try {
    if (!process.env.TURSO_DATABASE_URL) return res.status(204).end();
    const ua = header(req, 'user-agent');
    if (isBot(ua)) return res.status(204).end();

    const hosts = ownHosts();
    const from = hostOf(header(req, 'origin')) || hostOf(header(req, 'referer'));
    if (from && !hosts.some((h) => from === h || from.endsWith('.' + h))) return res.status(204).end();

    const rl = await rateLimit(req, { limit: 120, windowMs: 60000, key: 'pulse' });
    if (!rl.allowed) return res.status(204).end();

    let body = req.body;
    if (typeof body === 'string') { if (body.length > 16000) return res.status(204).end(); try { body = JSON.parse(body); } catch (e) { return res.status(204).end(); } }
    if (!body || typeof body !== 'object' || body.wd) return res.status(204).end();

    // JavaScript errors from visitors' browsers -> error alerts (not analytics). Capped per visitor IP.
    const errs = Array.isArray(body.e) ? body.e.filter((ev) => ev && ev.t === 'err') : [];
    if (errs.length) {
      body.e = body.e.filter((ev) => !(ev && ev.t === 'err'));
      const cap = await rateLimit(req, { limit: 20, windowMs: 3600000, key: 'pulse-err' });
      if (cap.allowed) for (const ev of errs.slice(0, 3)) await reportBrowserError(ev, req, ua);
      if (!body.e.length) return res.status(204).end();
    }

    await recordEvents(body, {
      ip: clientIp(req), ua,
      country: header(req, 'x-vercel-ip-country'),
      region: decode(header(req, 'x-vercel-ip-country-region')),
      city: decode(header(req, 'x-vercel-ip-city')),
      ownHosts: hosts
    });
  } catch (err) {
    console.error('pulse error:', err && err.message);
  }
  return res.status(204).end();
}

export default withMonitor('api/pulse', handler);
