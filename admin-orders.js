/* admin-orders.js: the Orders tab inside the CRM (admin.html). Everything about client orders in one place:
   - a list with filters, and a month calendar of delivery dates, deliveries and the team's own reminders
   - one order: answers, files, chat, message the client (payment links), mark as paid, skip requirements,
     deliver with files, cancel, refunds, delivery date and a private reminder (with Google Calendar and .ics)
   - client accounts by ID: their orders, chats, activity, notifications and emails; custom offers
   Uses the CRM session; every action is checked again on the server (api/admin.js, lib/staff.js).
   Refreshes by itself every 15 s while the tab is open, so client actions show up straight away. */
(function () {
  'use strict';
  var root, booted = false, openId = null, openAcct = null, mode = 'list', month = null, timer = null, statusF = '';
  var L = { offer: 'Offer', awaiting_payment: 'Awaiting payment', requirements: 'Requirements needed', in_progress: 'In progress', delivered: 'Delivered', completed: 'Completed', declined: 'Declined', cancelled: 'Cancelled' };
  var $ = function (id) { return root.querySelector('#' + id); };
  var all = function (sel, el) { return [].slice.call((el || root).querySelectorAll(sel)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var adm = function (q, body) {
    return fetch('/api/admin' + (body ? '' : '?' + q), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) } : { credentials: 'same-origin' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  };
  var msg = function (el, text, ok) { if (!el) return; el.textContent = text || ''; el.className = 'ax-msg ' + (ok ? 'ok' : 'err'); el.hidden = !text; };
  var busy = function (b, on, label) { if (!b) return; if (on) { b.dataset.l = b.textContent; b.textContent = label || 'Please wait...'; b.disabled = true; } else { b.textContent = b.dataset.l || b.textContent; b.disabled = false; } };
  var when = function (s, dateOnly) { if (!s) return ''; var d = new Date(String(s).replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(s) || String(s).length === 10 ? '' : 'Z')); return isNaN(d) ? s : d.toLocaleString(undefined, dateOnly ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  var money = function (o) { return o.currency + ' ' + (o.amount_minor / 100).toLocaleString('en-US', { minimumFractionDigits: 2 }); };
  var pill = function (o) { var cls = o.late ? 'late' : o.status; return '<span class="ax-pill ' + esc(cls) + '">' + esc(o.late ? 'Late' : (L[o.status] || o.status)) + '</span>' + (o.refund_status === 'requested' ? ' <span class="ax-pill requested">Cancellation asked</span>' : ''); };
  var day = function (s) { return String(s || '').slice(0, 10); };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var typing = function () { var a = document.activeElement; return (a && root.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) || all('#oDetail textarea, #oOffer input, #oOffer textarea').some(function (t) { return t.value.trim(); }); };

  // ---------- layout ----------
  function boot() {
    root = document.getElementById('view-orders');
    root.innerHTML = '<div class="ax crm"><div class="ax-head"><div><div class="ax-eyebrow">Clients</div><h1>Orders</h1><p class="sub" style="margin:6px 0 0">Every order, client and custom offer. Updates by itself while this tab is open.</p></div>' +
      '<div class="ax-seg" role="tablist" aria-label="Orders view"><button type="button" data-mode="list" aria-selected="true">List</button><button type="button" data-mode="calendar" aria-selected="false">Calendar</button><button type="button" data-mode="clients" aria-selected="false">Clients</button><button type="button" data-mode="offer" aria-selected="false">New offer</button></div></div>' +
      '<div id="oAuth" class="ax-banner" hidden><span>Your session ended. Sign in again to see orders.</span></div>' +
      '<div class="ax-stats" id="oStats"></div>' +
      '<div class="ax-split2"><div>' +
      '<section data-pane="list"><div class="ax-form" style="display:flex;gap:10px;margin-bottom:12px"><input id="oQ" placeholder="Search ORD number, email or title" aria-label="Search orders"></div><div class="ax-list" id="oList"></div></section>' +
      '<section data-pane="calendar" hidden><div class="ax-cal-top"><button type="button" class="ax-btn ghost sm" id="calPrev" aria-label="Previous month">&#8592;</button><b id="calTitle"></b><button type="button" class="ax-btn ghost sm" id="calNext" aria-label="Next month">&#8594;</button><button type="button" class="ax-btn ghost sm" id="calToday">Today</button></div>' +
      '<div class="ax-cal-key"><span class="k due">Due</span><span class="k late">Late</span><span class="k rem">Reminder</span><span class="k done">Delivered</span></div><div id="oCal"></div></section>' +
      '<section data-pane="clients" hidden><div class="ax-form" style="margin-bottom:12px"><input id="aQ" placeholder="Search name, email, company or client ID" aria-label="Search clients"></div><p class="hint" style="margin:0 0 10px">Every sign-up is also a lead in the CRM. Click a client to see everything they did.</p><div id="aList"></div></section>' +
      '<section data-pane="offer" hidden><form class="ax-card ax-form" id="oOffer"><h3>Send a custom offer</h3><p class="hint" style="margin:0 0 6px">The client gets an email with a link to sign up or sign in and accept it.</p>' +
      '<label for="ofEmail">Client email</label><input id="ofEmail" type="email" required><label for="ofTitle">Title</label><input id="ofTitle" required placeholder="e.g. Booking web app">' +
      '<label for="ofDesc">What is included</label><textarea id="ofDesc" placeholder="Pages, features, what you will deliver"></textarea>' +
      '<div class="ax-two"><div><label for="ofAmount">Price</label><input id="ofAmount" type="number" min="1" step="0.01" required></div><div><label for="ofCur">Currency</label><select id="ofCur"><option>USD</option><option>GBP</option><option>EUR</option><option>CAD</option><option>AUD</option><option>NGN</option></select></div></div>' +
      '<div class="ax-two"><div><label for="ofRev">Revisions</label><input id="ofRev" type="number" min="0" max="20" value="2"></div><div><label for="ofDays">Delivery days</label><input id="ofDays" type="number" min="1" max="365" value="14"></div></div>' +
      '<div id="ofMsg" class="ax-msg" hidden></div><button class="ax-btn block" type="submit">Send offer</button></form></section>' +
      '</div><aside class="ax-side" id="oSide"><div class="ax-empty" id="oHint">Pick an order or a client to see everything about it here.</div><div class="ax-card" id="oDetail" hidden></div><div class="ax-card" id="oAcct" hidden></div></aside></div></div>';
    all('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.mode); }); });
    var t1, t2;
    $('oQ').addEventListener('input', function () { clearTimeout(t1); t1 = setTimeout(list, 300); });
    $('aQ').addEventListener('input', function () { clearTimeout(t2); t2 = setTimeout(accounts, 300); });
    $('calPrev').addEventListener('click', function () { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); calendar(); });
    $('calNext').addEventListener('click', function () { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); calendar(); });
    $('calToday').addEventListener('click', function () { var n = new Date(); month = new Date(n.getFullYear(), n.getMonth(), 1); calendar(); });
    $('oOffer').addEventListener('submit', sendOffer);
    var n = new Date(); month = new Date(n.getFullYear(), n.getMonth(), 1);
    booted = true;
  }
  function setMode(m) {
    mode = m;
    all('[data-mode]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.mode === m)); });
    all('[data-pane]').forEach(function (p) { p.hidden = p.dataset.pane !== m; });
    if (m === 'list') list(); if (m === 'calendar') calendar(); if (m === 'clients') accounts();
  }
  function authFail(r) { if (r._status === 401 || r._status === 403) { $('oAuth').hidden = false; return true; } $('oAuth').hidden = true; return false; }

  // ---------- list and the counters on top ----------
  var GROUPS = [['', 'All open', ['awaiting_payment', 'requirements', 'in_progress', 'delivered', 'offer']], ['awaiting_payment', 'Awaiting payment'], ['requirements', 'Requirements needed'], ['in_progress', 'In progress'], ['late', 'Late'], ['delivered', 'Delivered'], ['completed', 'Completed'], ['all', 'Everything']];
  function list() {
    var server = ['late', '', 'all'].indexOf(statusF) >= 0 ? '' : statusF;
    return adm('view=orders&status=' + encodeURIComponent(server) + '&q=' + encodeURIComponent($('oQ').value)).then(function (r) {
      if (authFail(r)) return;
      var rows = r.orders || [];
      if (!server) stats(rows);
      var shown = rows.filter(function (o) { if (statusF === 'late') return o.late; if (statusF === '') return GROUPS[0][2].indexOf(o.status) >= 0 || o.refund_status === 'requested'; return true; });
      $('oList').innerHTML = shown.length ? shown.map(function (o) {
        return '<a class="ax-row' + (o.id === openId ? ' pick' : '') + (o.refund_status === 'requested' || o.late ? ' unread' : '') + '" href="#orders-' + o.id + '" data-id="' + o.id + '"><div><b>' + esc(o.number + ' \u00b7 ' + o.title) + '</b><small>' +
          esc((o.user_id ? 'Client #' + o.user_id + ' \u00b7 ' : '') + o.email + ' \u00b7 ' + money(o) + (o.due_at && ['requirements', 'in_progress'].indexOf(o.status) >= 0 ? ' \u00b7 due ' + when(o.due_at, 1) : ' \u00b7 ' + when(o.created_at, 1)) + (o.reminder_at ? ' \u00b7 reminder ' + when(o.reminder_at, 1) : '')) + '</small></div><div>' + pill(o) + '</div></a>';
      }).join('') : '<div class="ax-empty">No orders here.</div>';
      all('#oList [data-id]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); show(+a.dataset.id); }); });
    });
  }
  function stats(rows) {
    var count = function (g) { return rows.filter(function (o) { return g === 'late' ? o.late : g === '' ? (GROUPS[0][2].indexOf(o.status) >= 0 || o.refund_status === 'requested') : g === 'all' ? true : o.status === g; }).length; };
    $('oStats').innerHTML = GROUPS.map(function (g) { return '<button type="button" class="ax-stat' + (statusF === g[0] ? ' on' : '') + (g[0] === 'late' && count('late') ? ' warn' : '') + '" data-f="' + g[0] + '"><b>' + count(g[0]) + '</b><span>' + esc(g[1]) + '</span></button>'; }).join('');
    all('#oStats [data-f]').forEach(function (b) { b.addEventListener('click', function () { statusF = b.dataset.f; if (mode !== 'list') setMode('list'); else list(); }); });
  }

  // ---------- calendar ----------
  function calendar() {
    var first = new Date(month.getFullYear(), month.getMonth(), 1), start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7)); // weeks start on Monday
    var end = new Date(start); end.setDate(start.getDate() + 41);
    $('calTitle').textContent = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    return adm('view=calendar&from=' + iso(start) + '&to=' + iso(end)).then(function (r) {
      if (authFail(r)) return;
      var items = {};
      var add = function (d, it) { if (!d) return; (items[d] = items[d] || []).push(it); };
      (r.orders || []).forEach(function (o) {
        if (o.due_at && ['requirements', 'in_progress', 'awaiting_payment'].indexOf(o.status) >= 0) add(day(o.due_at), { o: o, k: o.late ? 'late' : 'due', t: o.number + ' due' });
        if (o.reminder_at) add(day(o.reminder_at), { o: o, k: 'rem', t: (o.reminder_note || 'Reminder') + ' \u00b7 ' + o.number });
        if (o.delivered_at) add(day(o.delivered_at), { o: o, k: 'done', t: o.number + ' delivered' });
      });
      var today = iso(new Date()), html = '<div class="ax-cal" role="grid">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d) { return '<div class="h" role="columnheader">' + d + '</div>'; }).join('');
      var agenda = '';
      for (var i = 0; i < 42; i++) {
        var d = new Date(start); d.setDate(start.getDate() + i);
        var k = iso(d), list = items[k] || [], other = d.getMonth() !== month.getMonth();
        var chips = list.map(function (it) { return '<button type="button" class="c ' + it.k + '" data-id="' + it.o.id + '" title="' + esc(it.o.title + ' for ' + it.o.email) + '">' + esc(it.t) + '</button>'; }).join('');
        html += '<div class="d' + (other ? ' o' : '') + (k === today ? ' t' : '') + '" role="gridcell"><span class="n">' + d.getDate() + '</span>' + chips + '</div>';
        if (list.length && !other) agenda += '<div class="ag"><b>' + esc(d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })) + '</b>' + chips + '</div>';
      }
      $('oCal').innerHTML = html + '</div><div class="ax-agenda">' + (agenda || '<div class="ax-empty">Nothing this month.</div>') + '</div>';
      all('#oCal [data-id]').forEach(function (b) { b.addEventListener('click', function () { show(+b.dataset.id); }); });
    });
  }

  // ---------- one order ----------
  function gcal(o) {
    var d = day(o.due_at).replace(/-/g, ''), next = new Date(day(o.due_at) + 'T00:00:00'); next.setDate(next.getDate() + 1);
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(o.number + ' due: ' + o.title) + '&dates=' + d + '/' + iso(next).replace(/-/g, '') + '&details=' + encodeURIComponent('CleverStack order ' + o.number + '\n' + location.origin + '/admin#orders-' + o.id);
  }
  function ics(o) {
    var d = day(o.due_at).replace(/-/g, ''), s = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CleverStack//CRM//EN', 'BEGIN:VEVENT', 'UID:order-' + o.id + '@cleverstack.dev', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART;VALUE=DATE:' + d,
      'SUMMARY:' + (o.number + ' due: ' + o.title).replace(/[,;\n]/g, ' '), 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:Order due tomorrow', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/calendar' })); a.download = o.number + '.ics'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function show(id, quiet) {
    openId = id;
    if (!quiet && location.hash !== '#orders-' + id) history.replaceState(null, '', '#orders-' + id);
    return adm('view=order&id=' + id).then(function (r) {
      if (authFail(r)) return;
      var o = r.order, d = $('oDetail'); if (!o) return;
      var b = function (a, t, cls) { return '<button class="ax-btn ' + (cls || '') + '" type="button" data-act="' + a + '">' + t + '</button>'; };
      var open = ['completed', 'declined', 'cancelled'].indexOf(o.status) < 0;
      var acts = (o.refund_status === 'requested' ? b('refund_approve', 'Approve cancellation and refund', 'green') + b('refund_decline', 'Decline with an answer', 'ghost') : '') +
        (o.status === 'awaiting_payment' ? b('order_mark_paid', 'Mark as paid', 'green') : '') + (o.status === 'requirements' ? b('order_start', 'Skip requirements and start', 'ghost') : '') +
        (o.status === 'in_progress' ? b('order_deliver', 'Deliver') : '') + b('order_update', 'Post an update', 'ghost') + (open ? b('order_cancel', 'Cancel order', 'danger') : '');
      var answers = (o.questions || []).filter(function (q) { var a = (o.answers || {})[q.id]; return a && (a.length || a === 0); });
      var canDate = ['awaiting_payment', 'requirements', 'in_progress', 'delivered'].indexOf(o.status) >= 0;
      d.innerHTML = '<div class="ax-dhead"><div><div class="ax-eyebrow">Order ' + esc(o.number) + '</div><h2 style="margin:2px 0 0">' + esc(o.title) + '</h2><p class="hint" style="margin:6px 0 0">' +
        (o.user_id ? '<a href="#" data-acct="' + o.user_id + '">Client #' + o.user_id + ' \u00b7 ' + esc(o.email) + '</a>' : esc(o.email)) + esc(' \u00b7 ' + money(o) + ' \u00b7 revisions ' + o.revisions_used + '/' + o.revisions_allowed) + '</p></div><div>' + pill(o) + '</div></div>' +
        '<div class="ax-facts" style="margin-top:14px"><div><span>Ordered</span><b>' + esc(when(o.created_at)) + '</b></div>' + (o.paid_at ? '<div><span>Paid</span><b>' + esc(when(o.paid_at)) + '</b></div>' : '') +
        (o.due_at ? '<div><span>Due</span><b>' + esc(when(o.due_at, 1)) + '</b></div>' : '') + (o.delivered_at ? '<div><span>Delivered</span><b>' + esc(when(o.delivered_at)) + '</b></div>' : '') + '</div>' +
        (o.conversation_id ? '<p style="margin:14px 0 0"><a class="ax-btn ghost sm" href="#inbox-' + o.conversation_id + '" data-inbox="' + o.conversation_id + '">Open the order chat</a></p>' : '') +
        (o.refund_status === 'requested' ? '<div class="ax-note" style="margin-top:14px"><b>The client asked to cancel:</b> ' + esc(o.refund_reason) + '<br>Approving cancels the order and tells the client the refund is on its way. Issue the refund in the payment provider\'s dashboard (reference ' + esc(o.payment_reference || 'none') + ').</div>' : '') +
        (answers.length ? '<div class="ax-card in"><b>Requirements</b>' + answers.map(function (q) { var a = o.answers[q.id]; return '<p class="qa"><span>' + esc(q.text) + '</span>' + esc(Array.isArray(a) ? a.join(', ') : a) + '</p>'; }).join('') + '</div>' : o.requirements ? '<div class="ax-card in"><b>Requirements</b><p style="white-space:pre-wrap;margin:8px 0 0">' + esc(o.requirements) + '</p></div>' : '') +
        ((o.delivery || []).length ? '<p class="hint">Delivered files: ' + o.delivery.map(function (f) { return esc(f.name); }).join(', ') + '</p>' : '') +
        // schedule: delivery date (client sees it) and a private reminder
        '<div class="ax-card in ax-form"><b>Dates and reminder</b><div class="ax-two">' +
        '<div><label for="sDue">Expected delivery</label><input type="date" id="sDue" value="' + esc(day(o.due_at)) + '"' + (canDate ? '' : ' disabled') + '></div>' +
        '<div><label for="sRem">Remind me on</label><input type="date" id="sRem" value="' + esc(o.reminder_at || '') + '"></div></div>' +
        '<label for="sNote">Reminder note (only the team sees it)</label><input id="sNote" maxlength="300" value="' + esc(o.reminder_note || '') + '" placeholder="e.g. Check the client sent the logo">' +
        '<div class="ax-btns"><button class="ax-btn ghost sm" type="button" id="sSave">Save dates</button>' + (o.reminder_at ? '<button class="ax-btn ghost sm" type="button" id="sClear">Clear reminder</button>' : '') +
        (o.due_at ? '<a class="ax-btn ghost sm" href="' + esc(gcal(o)) + '" target="_blank" rel="noopener">Add to Google Calendar</a><button class="ax-btn ghost sm" type="button" id="sIcs">Download .ics</button>' : '') + '</div>' +
        '<p class="hint" style="margin:8px 0 0">Changing the delivery date adds a line to the client\'s order activity. Reminders also arrive in the team\'s morning email.</p><div id="sMsg" class="ax-msg" hidden></div></div>' +
        '<form class="ax-form" onsubmit="return false" style="margin-top:18px"><h3 style="margin:0">Message the client</h3><p class="hint" style="margin:4px 0 0">A payment link or invoice, a question, anything. It goes to their order chat, their notifications and their email.</p>' +
        '<textarea id="cm" placeholder="Hi, here is your secure payment link: ..."></textarea><div class="ax-btns">' + (o.status === 'awaiting_payment' ? '<button class="ax-btn ghost sm" type="button" id="cmTpl">Insert payment details text</button>' : '') + '<button class="ax-btn sm" type="button" id="cmGo">Send message</button></div><div id="cmMsg" class="ax-msg" hidden></div></form>' +
        '<form class="ax-form" onsubmit="return false" style="margin-top:18px"><h3 style="margin:0">Order actions</h3><label for="dn">Note to the client (in the email and the activity)</label><textarea id="dn" placeholder="e.g. Your site is live on the staging link below"></textarea>' +
        (o.status === 'in_progress' ? '<label for="df">Delivery files (up to 10, 4 MB each)</label><input id="df" type="file" multiple' + (o.conversation_id ? '' : ' disabled') + '>' + (o.conversation_id ? '' : '<p class="hint">Files need the order chat: send the client a message first.</p>') : '') +
        '<div id="dm" class="ax-msg" hidden></div><div class="ax-btns">' + acts + '</div></form><h3 style="margin-top:22px">Activity</h3><ul class="ax-time">' +
        (r.events || []).slice().reverse().map(function (e) { return '<li class="' + esc(e.actor) + '"><time>' + esc(when(e.at)) + '</time><p>' + esc(e.body) + '</p></li>'; }).join('') + '</ul>';
      $('oHint').hidden = true; $('oAcct').hidden = true; d.hidden = false;
      if (!quiet && window.innerWidth < 1000) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
      all('#oList .ax-row').forEach(function (a) { a.classList.toggle('pick', +a.dataset.id === id); });
      wire(o, d);
    });
  }
  function wire(o, d) {
    all('[data-acct]', d).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); showAccount(+a.dataset.acct); }); });
    all('[data-inbox]', d).forEach(function (a) { a.addEventListener('click', function () { var t = document.querySelector('.tab[data-view="inbox"]'); if (t) setTimeout(function () { t.click(); }, 0); }); });
    var save = function (body, btn, done) {
      busy(btn, true, 'Saving...');
      adm('', Object.assign({ action: 'order_schedule', id: o.id }, body)).then(function (r) { busy(btn, false); if (r._status === 200) { show(o.id, true).then(function () { msg($('sMsg'), done, true); }); if (mode === 'calendar') calendar(); else list(); } else msg($('sMsg'), r.error || 'Please try again.'); });
    };
    $('sSave').addEventListener('click', function () { var body = { reminder: $('sRem').value, note: $('sNote').value }; if (!$('sDue').disabled && $('sDue').value && $('sDue').value !== day(o.due_at)) body.due = $('sDue').value; save(body, this, 'Saved.'); });
    if ($('sClear')) $('sClear').addEventListener('click', function () { save({ reminder: '' }, this, 'Reminder cleared.'); });
    if ($('sIcs')) $('sIcs').addEventListener('click', function () { ics(o); });
    if ($('cmTpl')) $('cmTpl').addEventListener('click', function () { $('cm').value = 'Hi, thank you for your order ' + o.number + ' (' + money(o) + ').\n\nHere is how to pay:\n[payment link, or bank name, account name and account number]\n\nAs soon as the payment arrives we will confirm it here, and you can send us your requirements.'; $('cm').focus(); });
    $('cmGo').addEventListener('click', function () {
      var x = this; if (!$('cm').value.trim()) return msg($('cmMsg'), 'Write the message first.');
      busy(x, true, 'Sending...');
      adm('', { action: 'order_message', id: o.id, body: $('cm').value }).then(function (r) { busy(x, false); if (r._status === 200) { msg($('cmMsg'), 'Sent' + (r.emailed ? ' and emailed.' : '. (Email is not set up here, but it is in their chat and notifications.)'), true); $('cm').value = ''; show(o.id, true); } else msg($('cmMsg'), r.error || 'Please try again.'); });
    });
    all('[data-act]', d).forEach(function (x) {
      x.addEventListener('click', function () {
        var a = x.dataset.act;
        if (a === 'order_cancel' && !confirm('Cancel ' + o.number + '? The client is emailed and notified.')) return;
        if (a === 'order_mark_paid' && !confirm('Mark ' + o.number + ' as paid? Only do this once the money is in the account.')) return;
        if (a === 'refund_approve' && !confirm('Approve the cancellation of ' + o.number + '? Remember to issue the refund in the payment provider.')) return;
        busy(x, true);
        var fin = function (files) { adm('', { action: a, id: o.id, note: $('dn').value, files: files || [] }).then(function (r) { busy(x, false); if (r._status === 200) { show(o.id, true); list(); if (openAcct) showAccount(openAcct, true, true); } else msg($('dm'), r.error || 'Please try again.'); }); };
        var picked = a === 'order_deliver' && $('df') ? [].slice.call($('df').files || []).slice(0, 10) : [];
        if (!picked.length) return fin([]);
        var up = []; msg($('dm'), 'Uploading ' + picked.length + ' file' + (picked.length > 1 ? 's' : '') + '...', true);
        picked.reduce(function (p, f) {
          return p.then(function () {
            return fetch('/api/admin?action=msg_upload&id=' + o.conversation_id + '&name=' + encodeURIComponent(f.name) + '&email=0', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream' }, body: f })
              .then(function (rr) { return rr.json().then(function (j) { if (!rr.ok) throw new Error(f.name + ': ' + (j.error || 'upload failed')); up.push(j.file); }); });
          });
        }, Promise.resolve()).then(function () { fin(up); }).catch(function (err) { busy(x, false); msg($('dm'), err.message); });
      });
    });
  }

  // ---------- clients (by ID) ----------
  function accounts() {
    return adm('view=accounts&q=' + encodeURIComponent($('aQ').value.replace(/^#/, ''))).then(function (r) {
      if (authFail(r)) return;
      var a = r.accounts || [];
      $('aList').innerHTML = a.length ? '<table class="ax-table"><thead><tr><th>Client</th><th>Joined</th><th>Orders</th><th>Status</th></tr></thead><tbody>' + a.map(function (u) {
        return '<tr data-acct="' + u.id + '"><td><b>#' + u.id + ' ' + esc(u.name || u.email) + '</b><small>' + esc(u.email + (u.company ? ' \u00b7 ' + u.company : '') + (u.country ? ' \u00b7 ' + u.country : '')) + '</small></td><td data-l="Joined">' + esc(when(u.created_at, 1)) + '</td><td data-l="Orders">' + u.orders + (u.paid_usd_minor ? ' \u00b7 USD ' + (u.paid_usd_minor / 100).toLocaleString('en-US') : '') + '</td><td>' +
          (u.verified ? '<span class="ax-pill completed">Verified</span>' : '<span class="ax-pill requirements">Email not confirmed</span>') + (u.marketing ? '' : ' <span class="ax-pill">No tips</span>') + ' <button class="ax-btn ghost sm" type="button" data-offer="' + esc(u.email) + '">Offer</button></td></tr>';
      }).join('') + '</tbody></table>' : '<div class="ax-empty">No client accounts found.</div>';
      all('#aList [data-offer]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); offerTo(b.dataset.offer); }); });
      all('#aList tr[data-acct]').forEach(function (t) { t.addEventListener('click', function () { showAccount(+t.dataset.acct); }); });
    });
  }
  function offerTo(email) { setMode('offer'); $('ofEmail').value = email; $('ofTitle').focus(); }
  function showAccount(id, quiet, keep) {
    openAcct = id;
    return adm('view=account&id=' + id).then(function (r) {
      if (authFail(r) || !r.user) return;
      var u = r.user, p = $('oAcct');
      p.innerHTML = '<div class="ax-dhead"><div><div class="ax-eyebrow">Client #' + u.id + '</div><h2 style="margin:2px 0 0">' + esc(u.name || u.email) + '</h2><p class="hint" style="margin:6px 0 0">' + esc(u.email + (u.company ? ' \u00b7 ' + u.company : '') + (u.country ? ' \u00b7 ' + u.country : '') + ' \u00b7 joined ' + when(u.created_at, 1) + (u.last_login ? ' \u00b7 last seen ' + when(u.last_login) : '')) + '</p></div><div>' +
        (u.email_verified ? '<span class="ax-pill completed">Verified</span>' : '<span class="ax-pill requirements">Email not confirmed</span>') + (u.marketing ? '' : ' <span class="ax-pill">No tips</span>') + '</div></div>' +
        '<div class="ax-btns"><button class="ax-btn ghost sm" type="button" data-offer="' + esc(u.email) + '">Send a custom offer</button><button class="ax-btn ghost sm" type="button" id="acClose">Close</button></div>' +
        '<h3 style="margin-top:20px">Orders (' + r.orders.length + ')</h3>' + (r.orders.length ? '<div class="ax-list">' + r.orders.map(function (o) { return '<a class="ax-row" href="#orders-' + o.id + '" data-id="' + o.id + '"><div><b>' + esc(o.number + ' \u00b7 ' + o.title) + '</b><small>' + esc(money(o) + ' \u00b7 ' + when(o.created_at, 1)) + '</small></div><div>' + pill(o) + '</div></a>'; }).join('') + '</div>' : '<p class="muted">No orders yet.</p>') +
        '<h3 style="margin-top:20px">Chats (' + r.chats.length + ')</h3>' + (r.chats.length ? '<div class="ax-list">' + r.chats.map(function (c) { return '<a class="ax-row' + (c.unread ? ' unread' : '') + '" href="#inbox-' + c.id + '" data-inbox="' + c.id + '"><div><b>' + esc(c.subject) + '</b><small>' + esc('Last message ' + when(c.last_message_at) + (c.last_sender ? ' from ' + c.last_sender : '')) + '</small></div><div>' + (c.unread ? '<span class="ax-pill late">' + c.unread + ' new</span>' : '<span class="muted small">Open</span>') + '</div></a>'; }).join('') + '</div>' : '<p class="muted">No chats yet.</p>') +
        '<h3 style="margin-top:20px">Activity</h3><ul class="ax-time">' + (r.activity.length ? r.activity.slice(0, 30).map(function (a) { return '<li class="' + esc(a.actor) + '"><time>' + esc(when(a.at) + (a.order ? ' \u00b7 ' + a.order : '')) + '</time><p>' + esc(a.body) + '</p></li>'; }).join('') : '<li class="system"><p>Nothing yet.</p></li>') + '</ul>' +
        '<h3 style="margin-top:16px">Notifications sent</h3>' + (r.notifications.length ? '<div class="ax-list">' + r.notifications.slice(0, 12).map(function (n) { return '<div class="ax-row"><div><b>' + esc(n.title) + '</b><small>' + esc(when(n.at) + (n.read ? ' \u00b7 read' : ' \u00b7 unread')) + '</small></div></div>'; }).join('') + '</div>' : '<p class="muted">None yet.</p>') +
        '<h3 style="margin-top:16px">Reminder emails</h3>' + (r.emails.length ? '<p class="hint">' + r.emails.map(function (e) { return esc(e.kind.replace(/_/g, ' ') + ' (' + when(e.at, 1) + ')'); }).join(', ') + '</p>' : '<p class="muted">None yet.</p>');
      $('oHint').hidden = true; if (!keep) $('oDetail').hidden = true; p.hidden = keep ? p.hidden : false;
      if (!keep && !quiet && window.innerWidth < 1000) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('acClose').addEventListener('click', function () { p.hidden = true; openAcct = null; if ($('oDetail').hidden) $('oHint').hidden = false; });
      all('[data-id]', p).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); show(+a.dataset.id); }); });
      all('[data-offer]', p).forEach(function (b) { b.addEventListener('click', function () { offerTo(b.dataset.offer); }); });
      all('[data-inbox]', p).forEach(function (a) { a.addEventListener('click', function () { var t = document.querySelector('.tab[data-view="inbox"]'); if (t) setTimeout(function () { t.click(); }, 0); }); });
    });
  }
  function sendOffer(e) {
    e.preventDefault();
    var b = e.target.querySelector('button[type=submit]'); busy(b, true, 'Sending...');
    adm('', { action: 'offer_create', email: $('ofEmail').value, title: $('ofTitle').value, description: $('ofDesc').value, amount: $('ofAmount').value, currency: $('ofCur').value, revisions: $('ofRev').value, days: $('ofDays').value }).then(function (r) {
      busy(b, false);
      if (r._status === 200) { msg($('ofMsg'), 'Offer ' + r.order.number + ' sent' + (r.emailed ? ' and emailed to the client.' : '. The email could not be sent (' + (r.emailError || 'email not set up') + '): share the link /order?id=' + r.order.id + ' with the client.'), true); e.target.reset(); show(r.order.id, true); }
      else msg($('ofMsg'), r.error || 'Please try again.');
    });
  }

  // ---------- the CRM calls this when the Orders tab opens ----------
  function load() {
    if (!booted) boot();
    var m = /^#orders-(\d+)$/.exec(location.hash);
    list(); if (mode === 'calendar') calendar(); if (mode === 'clients') accounts();
    if (m) show(+m[1], true); else if (openId) show(openId, true);
    clearInterval(timer);
    timer = setInterval(function () {
      if (document.visibilityState !== 'visible' || !root.classList.contains('active')) return;
      list(); if (mode === 'calendar') calendar();
      if (!typing()) { if (openId && !$('oDetail').hidden) show(openId, true); if (openAcct && !$('oAcct').hidden) showAccount(openAcct, true, true); }
    }, 15000);
  }
  window.CSOrders = { load: load };
  // opened from a link (/admin#orders) before this script loaded
  var view = document.getElementById('view-orders'); if (view && view.classList.contains('active')) load();
})();
