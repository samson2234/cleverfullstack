export const config = { runtime: 'nodejs' };

// api/portal.js — the CLIENT side of project conversations (messages.html).
// Auth is the private conversation link token (?t= / body.t); lookups use its hash (lib/messages.js).
//
//   GET  /api/portal?t=TOKEN[&after=ID&since=TS] -> conversation, new messages, edited/deleted ones since TS,
//                                                  whether the team has seen them / is typing; marks read
//   GET  /api/portal?t=TOKEN&file=ID[&dl=1]      -> an attached file (images inline, everything else downloads)
//   POST /api/portal { t, body }                 -> client message; emails the owner
//   POST /api/portal { t, op: 'typing' | 'edit' | 'delete', id?, body? }
//   POST /api/portal { t, op: 'push_sub' | 'push_unsub', sub } -> phone notifications for this conversation (lib/push.js)
//   GET  /api/portal?push_key=1                 -> the public Web Push key (null until VAPID keys are set)
//   GET  /api/portal?manifest=1&t=TOKEN         -> the installable chat app's manifest
//   POST /api/portal?t=TOKEN&name=FILE           -> raw file bytes (application/octet-stream, max 4 MB) as a message
//
// "Pay an invoice" (/pay, lib/payments.js) shares this function because of the 12-function limit:
//   GET  /api/portal?pay=options                 -> currencies and gateways switched on
//   POST /api/portal?pay=create { name, email, company, invoice, amount, currency } -> { url } of the gateway checkout
//   GET  /api/portal?pay=status&ref=REF          -> re-checks with the gateway, then { status, amount, currency, invoice }
//   POST /api/portal?pay=webhook&gw=paystack|flutterwave|stripe -> gateway notification (verified with the gateway)
//
// NOTE: this is function 12 of the 12 allowed on Vercel's Hobby plan. New server features must be added to an
// existing function (or the project moved to Pro).

import { conversationForToken, getMessages, changedSince, serverNow, addMessage, editMessage, deleteMessage, setTyping,
  saveFile, getFile, sendFile, markRead, needsRead, CLIENT_EDIT_MINUTES } from '../lib/messages.js';
import { sendResendEmail, ownerEmail, ownerMessageTemplate } from '../lib/email.js';
import { rateLimit } from '../lib/rate-limit.js';
import { isBotPayload } from '../lib/honeypot.js';
import { withMonitor, reportError } from '../lib/monitor.js';
import { pushKey, pushToStaff, subscribe, unsubscribe } from '../lib/push.js';
import { options as payOptions, createPayment, confirmPayment, getPayment, referenceFromWebhook, publicPayment, webhookAllowed } from '../lib/payments.js';

const publicMessage = (m) => ({ id: m.id, from: m.sender === 'client' ? 'you' : m.sender, name: m.sender === 'client' ? '' : (m.staff_name || 'CleverStack'),
  body: m.body, at: m.created_at, edited: m.edited, deleted: m.deleted, file: m.file });
const INVALID = 'This conversation link is not valid. Ask us for a new one.';

export function chatManifest(token) {
  const t = String(token).replace(/[^A-Za-z0-9_-]/g, '');
  return {
    id: '/messages', name: 'CleverStack Chat', short_name: 'CleverStack', description: 'Your chat with Henry and the CleverStack team.',
    start_url: '/messages#c=' + t, scope: '/messages', display: 'standalone', orientation: 'portrait',
    background_color: '#0b141a', theme_color: '#0F5F5A',
    icons: [
      { src: '/images/app/chat-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/images/app/chat-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/images/app/chat-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };
}

async function limited(req, res, key, limit, windowMs, message) {
  const rl = await rateLimit(req, { limit, windowMs, key });
  if (rl.allowed) return false;
  if (rl.retryAfter) res.setHeader('Retry-After', String(rl.retryAfter));
  res.status(429).json({ error: message || 'Too many requests, please slow down.' });
  return true;
}

async function emailOwner(conv, text) {
  if (!process.env.RESEND_API_KEY) return;
  try {
    const r = await sendResendEmail({ to: ownerEmail(), subject: 'New message from ' + (conv.client_name || conv.client_email) + ': ' + conv.subject, html: ownerMessageTemplate(conv, text), replyTo: conv.client_email });
    if (!r.ok) console.error('portal owner email failed:', r.error);
  } catch (e) { console.error('portal owner email failed:', e.message); }
}

// "Pay an invoice": see lib/payments.js
async function payRoute(req, res, u, pay) {
  if (pay === 'options' && req.method === 'GET') return res.status(200).json(payOptions());
  if (pay === 'status' && req.method === 'GET') {
    if (await limited(req, res, 'pay-status', 30, 60000)) return;
    const p = await confirmPayment(u.searchParams.get('ref'));
    if (!p) return res.status(404).json({ error: 'We could not find that payment. If you were charged, contact us with your receipt.' });
    return res.status(200).json(publicPayment(p));
  }
  if (pay === 'create' && req.method === 'POST') {
    if (await limited(req, res, 'pay-create', 10, 600000, 'Too many payment attempts. Please wait a few minutes or contact us.')) return;
    const b = req.body || {};
    if (isBotPayload(b)) return res.status(400).json({ error: 'Please try again.' });
    try {
      const r = await createPayment(b);
      if (r.error) return res.status(r.unavailable ? 409 : 400).json({ error: r.error });
      return res.status(200).json({ url: r.url, reference: r.reference, gateway: r.gateway });
    } catch (e) {
      reportError('api/portal pay', e);
      return res.status(502).json({ error: 'The payment provider did not respond. Please try again in a minute, or contact us for bank transfer details.' });
    }
  }
  if (pay === 'webhook' && req.method === 'POST') {
    if (await limited(req, res, 'pay-webhook', 300, 60000)) return;
    if (!webhookAllowed(u.searchParams.get('gw'), req.headers)) return res.status(401).json({ error: 'Invalid signature' });
    const ref = referenceFromWebhook(u.searchParams.get('gw'), req.body);
    // always 200 so gateways do not retry forever; a payment only changes after checking with the gateway
    if (ref && (await getPayment(ref))) { try { await confirmPayment(ref); } catch (e) { reportError('api/portal pay webhook', e); } }
    return res.status(200).json({ received: true });
  }
  return res.status(405).json({ error: 'Method not allowed' });
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (!process.env.TURSO_DATABASE_URL) return res.status(503).json({ error: 'Messaging is temporarily unavailable.' });
  try {
    const u = new URL(req.url || '/', 'http://x');
    const pay = u.searchParams.get('pay');
    if (pay) return await payRoute(req, res, u, pay);

    if (req.method === 'GET') {
      const fileId = parseInt(u.searchParams.get('file'), 10);
      if (fileId) {
        if (await limited(req, res, 'portal-file', 120, 60000)) return;
        const conv = await conversationForToken(u.searchParams.get('t'));
        if (!conv) return res.status(404).json({ error: INVALID });
        const file = await getFile(conv.id, fileId);
        if (!file) return res.status(404).json({ error: 'File not found' });
        return sendFile(res, file, { download: u.searchParams.get('dl') === '1' });
      }
      if (await limited(req, res, 'portal-read', 60, 60000)) return;
      // The installable "CleverStack Chat" app. Built per visitor so the installed app opens THEIR chat: on iPhone a
      // home-screen app does not share storage with Safari, so the private link has to be in the start URL.
      if (u.searchParams.get('push_key') === '1') return res.status(200).json({ key: pushKey() });
      if (u.searchParams.get('manifest') === '1') {
        const mconv = await conversationForToken(u.searchParams.get('t'));
        if (!mconv) return res.status(404).json({ error: INVALID });
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        return res.status(200).send(JSON.stringify(chatManifest(u.searchParams.get('t'))));
      }
      const conv = await conversationForToken(u.searchParams.get('t'));
      if (!conv) return res.status(404).json({ error: INVALID });
      const after = parseInt(u.searchParams.get('after'), 10) || 0;
      const now = await serverNow();
      const messages = (await getMessages(conv.id, after)).map(publicMessage);
      const changed = after ? (await changedSince(conv.id, u.searchParams.get('since'), after)).map(publicMessage) : [];
      const newest = messages.length ? messages[messages.length - 1].id : after;
      // peek=1: the website chat checking for an unread badge while closed, so nothing is marked as seen
      if (u.searchParams.get('peek') !== '1' && await needsRead(conv, 'client', newest)) await markRead(conv.id, 'client');
      return res.status(200).json({ conversation: { subject: conv.subject, status: conv.status, name: conv.client_name },
        messages, changed, now, seen: conv.staff_seen_id, typing: conv.staff_typing, editMinutes: CLIENT_EDIT_MINUTES });
    }

    if (req.method === 'POST') {
      // file upload: raw bytes, token and file name in the query string
      if (Buffer.isBuffer(req.body)) {
        if (await limited(req, res, 'portal-upload', 15, 600000, 'You are sending files very quickly. Please wait a few minutes.')) return;
        const conv = await conversationForToken(u.searchParams.get('t'));
        if (!conv) return res.status(404).json({ error: INVALID });
        const file = await saveFile(conv.id, { name: u.searchParams.get('name'), data: req.body });
        const id = await addMessage(conv.id, { sender: 'client', body: '', fileId: file.id });
        await Promise.all([emailOwner(conv, '📎 Sent a file: ' + file.name), pushToStaff(conv, { text: '📎 ' + file.name })]);
        return res.status(200).json({ success: true, id, file });
      }

      const b = req.body || {};
      if (b.op === 'typing') {
        if (await limited(req, res, 'portal-typing', 40, 60000)) return;
        const conv = await conversationForToken(b.t);
        if (!conv) return res.status(404).json({ error: INVALID });
        await setTyping(conv.id, 'client');
        return res.status(200).json({ success: true });
      }
      // phone notifications for this conversation (chat button, /messages, installed chat app)
      if (b.op === 'push_sub' || b.op === 'push_unsub') {
        if (await limited(req, res, 'portal-push', 20, 600000)) return;
        const conv = await conversationForToken(b.t);
        if (!conv) return res.status(404).json({ error: INVALID });
        if (b.op === 'push_sub') await subscribe({ kind: 'client', conversationId: conv.id, sub: b.sub });
        else await unsubscribe(String((b.sub && b.sub.endpoint) || b.endpoint || ''), { conversationId: conv.id });
        return res.status(200).json({ success: true });
      }
      if (await limited(req, res, 'portal-post', 30, 600000, 'You are sending messages very quickly. Please wait a moment.')) return;
      if (b.op === 'edit' || b.op === 'delete') {
        const conv = await conversationForToken(b.t);
        if (!conv) return res.status(404).json({ error: INVALID });
        if (b.op === 'edit') await editMessage(conv.id, parseInt(b.id, 10), 'client', b.body);
        else await deleteMessage(conv.id, parseInt(b.id, 10), 'client');
        return res.status(200).json({ success: true });
      }
      if (isBotPayload(b)) return res.status(200).json({ success: true });
      const conv = await conversationForToken(b.t);
      if (!conv) return res.status(404).json({ error: INVALID });
      const id = await addMessage(conv.id, { sender: 'client', body: b.body });
      await Promise.all([emailOwner(conv, String(b.body)), pushToStaff(conv, { text: String(b.body) })]);
      return res.status(200).json({ success: true, id });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    await reportError(err, { where: 'api/portal' });
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}

export default withMonitor('api/portal', handler);
