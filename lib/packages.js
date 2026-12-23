// lib/packages.js: the fixed-price packages, edited in the CRM (admin-packages) like a Fiverr gig: name, price,
// revisions, delivery days, description, features and the requirement questions the client answers after paying.
//   live   what the website and new orders use
//   draft  the team's unpublished edits; "Publish" makes them live
// Removing a package hides it (active = 0); orders already placed keep their own copy of the package and its questions.
import { getClient, migrateOnce } from './db.js';
import SEED from './package-seed.js';
import SP from './service-packages.cjs'; // Basic, Standard and Premium for every service page

const rowsOf = (r) => (r && r.rows) || [];
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
export const CURRENCIES = ['USD', 'GBP', 'EUR', 'CAD'];
export const QUESTION_TYPES = ['text', 'choice', 'multi'];
// what a custom offer asks for (offers have no package)
export const OFFER_QUESTIONS = [{ id: 'brief', text: 'Tell us everything we need to start: your goals, content, examples you like and any deadline.', type: 'text', required: true, options: [] }];

let ready = null;
export const TIERS = ['basic', 'standard', 'premium'];
export const SERVICE_SLUGS = SP.SERVICES.map((s) => s.slug);
export const SERVICE_NAMES = SP.NAMES;
export function ensurePackageTables() {
  if (!ready) ready = migrateOnce('packages', 3, async () => { // raise the version after changing these tables or the seed
    const db = getClient();
    await db.execute(`CREATE TABLE IF NOT EXISTS packages (
      key TEXT PRIMARY KEY, live TEXT, draft TEXT, active INTEGER NOT NULL DEFAULT 1, edited INTEGER NOT NULL DEFAULT 0,
      sort INTEGER NOT NULL DEFAULT 0, updated_at TEXT DEFAULT (datetime('now')), published_at TEXT)`);
    // v1: the six pricing-page packages; v2: three packages for every service page (new keys only, never overwrites)
    // one round trip for all of them, so the first visit after a deploy stays fast
    await db.batch(Object.entries({ ...SEED, ...SP.records() }).map(([key, p]) => ({ sql: 'INSERT OR IGNORE INTO packages (key, live, active, sort) VALUES (?, ?, 1, ?)', args: [key, JSON.stringify(strip(p)), p.sort] })), 'write');
    // v2: three requirement questions per package, only on packages the team has never edited in the CRM
    const old = rowsOf(await db.execute({ sql: `SELECT key, live FROM packages WHERE edited = 0 AND key IN (${Object.keys(SEED).map(() => '?').join(',')})`, args: Object.keys(SEED) }));
    const fix = old.map((r) => [r.key, r.live ? JSON.parse(r.live) : null]).filter(([, live]) => live && (live.questions || []).length > 3);
    if (fix.length) await db.batch(fix.map(([key, live]) => ({ sql: 'UPDATE packages SET live = ? WHERE key = ? AND edited = 0', args: [JSON.stringify({ ...live, questions: SEED[key].questions }), key] })), 'write');
    // v3: more in every package (free consultation, fixes after delivery, ownership, priority replies...), again only
    // on packages the team has never edited; edited ones keep the team's own list
    const all = { ...SEED, ...SP.records() };
    const plain = rowsOf(await db.execute('SELECT key, live FROM packages WHERE edited = 0 AND live IS NOT NULL'))
      .map((r) => [r.key, JSON.parse(r.live)]).filter(([key, live]) => all[key] && !(live.features || []).includes(SP.CONSULT));
    if (plain.length) await db.batch(plain.map(([key, live]) => ({ sql: 'UPDATE packages SET live = ? WHERE key = ? AND edited = 0', args: [JSON.stringify({ ...live, features: all[key].features }), key] })), 'write');
  }).catch((e) => { ready = null; throw e; });
  return ready;
}
const strip = (p) => ({ name: p.name, amount_minor: p.amount_minor, currency: p.currency, revisions: p.revisions, days: p.days, description: p.description, features: p.features, questions: p.questions,
  ...(p.service ? { service: p.service, tier: p.tier || '' } : {}) });

// small in-memory cache: packages change rarely, and the public pages ask often
let cache = null, cacheAt = 0;
const TTL = 20000;
export function clearPackageCache() { cache = null; }

async function rows() {
  await ensurePackageTables();
  return rowsOf(await getClient().execute('SELECT key, live, draft, active, edited, sort, updated_at, published_at FROM packages ORDER BY sort, key')).map((r) => ({
    key: r.key, live: r.live ? JSON.parse(r.live) : null, draft: r.draft ? JSON.parse(r.draft) : null,
    active: !!Number(r.active), edited: !!Number(r.edited), sort: Number(r.sort), updated_at: r.updated_at, published_at: r.published_at }));
}

// the packages clients can order now, in order
export async function livePackages() {
  if (cache && Date.now() - cacheAt < TTL) return cache;
  cache = (await rows()).filter((r) => r.active && r.live).map((r) => ({ key: r.key, ...r.live, edited: r.edited }));
  cacheAt = Date.now();
  return cache;
}
// what a public page needs: the pricing-page packages (no service) or one service page's three, plus one package by key
export async function publicPackages({ svc = '', pkg = '' } = {}) {
  return (await livePackages()).filter((p) => (svc ? p.service === svc : !p.service) || (pkg && p.key === pkg));
}
export async function getPackage(key) {
  return (await livePackages()).find((p) => p.key === key) || null;
}
// team: everything, with drafts
export async function adminPackages() { return rows(); }

// checks a package sent by the CRM editor; returns { pkg } or { error }
export function validatePackage(input) {
  const p = input || {};
  const name = clip(p.name, 80);
  if (name.length < 2) return { error: 'Give the package a name.' };
  const price = Number(String(p.price == null ? (p.amount_minor || 0) / 100 : p.price).replace(/[^0-9.]/g, ''));
  if (!(price >= 1 && price <= 1000000)) return { error: 'Enter a price between 1 and 1,000,000.' };
  const currency = CURRENCIES.includes(String(p.currency || 'USD').toUpperCase()) ? String(p.currency || 'USD').toUpperCase() : null;
  if (!currency) return { error: 'Choose a currency: ' + CURRENCIES.join(', ') + '.' };
  const revisions = Math.round(Number(p.revisions)), days = Math.round(Number(p.days));
  if (!(revisions >= 0 && revisions <= 20)) return { error: 'Revisions must be between 0 and 20.' };
  if (!(days >= 1 && days <= 365)) return { error: 'Delivery days must be between 1 and 365.' };
  const features = (Array.isArray(p.features) ? p.features : String(p.features || '').split('\n')).map((f) => clip(f, 140)).filter(Boolean).slice(0, 20);
  const qs = Array.isArray(p.questions) ? p.questions : [];
  if (qs.length > 10) return { error: 'Up to 10 requirement questions per package (3 is best: short and to the point).' };
  const used = new Set();
  const questions = [];
  for (const [i, q] of qs.entries()) {
    const text = clip(q && q.text, 300);
    if (text.length < 3) return { error: 'Question ' + (i + 1) + ' needs some text.' };
    const type = QUESTION_TYPES.includes(q.type) ? q.type : 'text';
    const options = (Array.isArray(q.options) ? q.options : String(q.options || '').split('\n')).map((o) => clip(o, 80)).filter(Boolean).slice(0, 12);
    if (type !== 'text' && options.length < 2) return { error: 'Question ' + (i + 1) + ' needs at least 2 answers to choose from (one per line).' };
    let id = clip(q.id, 30).replace(/[^a-z0-9_]/gi, '') || 'q' + (i + 1);
    while (used.has(id)) id += '_';
    used.add(id);
    questions.push({ id, text, type, required: !!q.required, options: type === 'text' ? [] : options });
  }
  const service = SERVICE_SLUGS.includes(String(p.service || '')) ? String(p.service) : '';
  const tier = service && TIERS.includes(String(p.tier || '')) ? String(p.tier) : '';
  return { pkg: { name, amount_minor: Math.round(price * 100), currency, revisions, days, description: clip(p.description, 500), features, questions, ...(service ? { service, tier } : {}) } };
}

export async function saveDraft(key, input) {
  const v = validatePackage(input);
  if (v.error) return v;
  await ensurePackageTables();
  const r = await getClient().execute({ sql: "UPDATE packages SET draft = ?, updated_at = datetime('now') WHERE key = ?", args: [JSON.stringify(v.pkg), key] });
  if (!r.rowsAffected) return { error: 'Package not found.' };
  return { ok: true };
}
// a new package starts as a hidden draft; publishing shows it
export async function createPackage(key, input) {
  key = clip(key, 30).toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (key.length < 2) return { error: 'Give the package a short code, like "landing" (letters, numbers, dashes).' };
  const v = validatePackage(input);
  if (v.error) return v;
  await ensurePackageTables();
  const db = getClient();
  if (rowsOf(await db.execute({ sql: 'SELECT 1 FROM packages WHERE key = ?', args: [key] })).length) return { error: 'A package with that code already exists.' };
  const sort = Number(rowsOf(await db.execute('SELECT COALESCE(MAX(sort), 0) + 1 AS s FROM packages'))[0].s);
  await db.execute({ sql: 'INSERT INTO packages (key, live, draft, active, sort) VALUES (?, NULL, ?, 0, ?)', args: [key, JSON.stringify(v.pkg), sort] });
  return { ok: true, key };
}
export async function publishPackage(key) {
  await ensurePackageTables();
  const r = await getClient().execute({ sql: "UPDATE packages SET live = draft, draft = NULL, active = 1, edited = 1, published_at = datetime('now'), updated_at = datetime('now') WHERE key = ? AND draft IS NOT NULL", args: [key] });
  if (!r.rowsAffected) return { error: 'There are no changes to publish.' };
  clearPackageCache();
  return { ok: true };
}
export async function discardDraft(key) {
  await ensurePackageTables();
  await getClient().execute({ sql: 'UPDATE packages SET draft = NULL WHERE key = ? AND live IS NOT NULL', args: [key] });
  return { ok: true };
}
// hide (remove from the site) or show again; a package that was never published cannot be shown
export async function setPackageActive(key, on) {
  await ensurePackageTables();
  const r = await getClient().execute({ sql: "UPDATE packages SET active = ?, edited = 1, updated_at = datetime('now') WHERE key = ? AND (live IS NOT NULL OR ? = 0)", args: [on ? 1 : 0, key, on ? 1 : 0] });
  if (!r.rowsAffected) return { error: on ? 'Publish the package first.' : 'Package not found.' };
  clearPackageCache();
  return { ok: true };
}
export async function movePackage(key, dir) {
  const all = await rows();
  const me = all.find((p) => p.key === key);
  if (!me) return { ok: true };
  const group = (p) => ((p.draft || p.live || {}).service || '');
  const list = all.filter((p) => group(p) === group(me)); // move within the same page's packages
  const i = list.findIndex((p) => p.key === key), j = i + (dir === 'up' ? -1 : 1);
  if (i < 0 || j < 0 || j >= list.length) return { ok: true };
  [list[i], list[j]] = [list[j], list[i]];
  const db = getClient();
  const base = Math.min(...list.map((p) => p.sort));
  await db.batch(list.map((p, n) => ({ sql: 'UPDATE packages SET sort = ?, edited = 1 WHERE key = ?', args: [base + n, p.key] })), 'write');
  clearPackageCache();
  return { ok: true };
}

// the client's answers to an order's questions: { answers, text } or { error }
export function checkAnswers(questions, input) {
  const got = input && typeof input === 'object' ? input : {};
  const answers = {}, lines = [];
  for (const q of questions || []) {
    let a = got[q.id];
    if (q.type === 'multi') a = (Array.isArray(a) ? a : []).map((x) => clip(x, 80)).filter((x) => q.options.includes(x));
    else if (q.type === 'choice') a = q.options.includes(clip(a, 80)) ? clip(a, 80) : '';
    else a = clip(a, 4000);
    const empty = Array.isArray(a) ? !a.length : !a;
    if (q.required && empty) return { error: 'Please answer: ' + q.text };
    answers[q.id] = a;
    if (!empty) lines.push(q.text + '\n' + (Array.isArray(a) ? a.join(', ') : a));
  }
  return { answers, text: lines.join('\n\n') };
}
