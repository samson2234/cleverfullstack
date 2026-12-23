/* admin-pricing.js: the Pricing tab inside the CRM (admin.html). Edit the packages like a Fiverr gig:
   the pricing page's packages, and Basic, Standard and Premium for every service page. Each package has a name,
   price, delivery days, revisions, what is included and its requirement questions (3 is best).
   Edits are drafts until "Publish"; then the website and new orders use them (orders already placed keep theirs).
   Owner and admins only (checked on the server). */
(function () {
  'use strict';
  var root, booted = false, P = [], S = [], group = '', cur = null, isNew = false;
  var TIER = { basic: 'Basic', standard: 'Standard', premium: 'Premium' };
  var $ = function (id) { return root.querySelector('#' + id); };
  var all = function (sel, el) { return [].slice.call((el || root).querySelectorAll(sel)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var adm = function (q, body) {
    return fetch('/api/admin' + (body ? '' : '?' + q), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) } : { credentials: 'same-origin' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  };
  var msg = function (el, text, ok) { el.textContent = text || ''; el.className = 'ax-msg ' + (ok ? 'ok' : 'err'); el.hidden = !text; };
  var busy = function (b, on, label) { if (on) { b.dataset.l = b.textContent; b.textContent = label || 'Please wait...'; b.disabled = true; } else { b.textContent = b.dataset.l || b.textContent; b.disabled = false; } };
  var money = function (p) { return p.currency + ' ' + (p.amount_minor / 100).toLocaleString('en-US', { minimumFractionDigits: 0 }); };
  var v = function (p) { return p.draft || p.live || {}; };
  var svcOf = function (p) { return v(p).service || ''; };
  var state = function (p) { return !p.live ? '<span class="ax-pill requirements">New, not published</span>' : !p.active ? '<span class="ax-pill">Removed from site</span>' : p.draft ? '<span class="ax-pill requirements">Unpublished changes</span>' : '<span class="ax-pill completed">Live</span>'; };
  var nameOf = function (slug) { var s = S.find(function (x) { return x.slug === slug; }); return slug ? (s ? s.name : slug) : 'Pricing page packages'; };

  function boot() {
    root = document.getElementById('view-pricing');
    root.innerHTML = '<div class="ax crm"><div class="ax-head"><div><div class="ax-eyebrow">Website</div><h1>Pricing</h1><p class="sub" style="margin:6px 0 0">Every package on the website. Edit, then Publish: the page and new orders use it within a minute. Orders already placed keep their own copy.</p></div>' +
      '<button class="ax-btn ghost" type="button" id="pNew">Add a package</button></div>' +
      '<div id="pAuth" class="ax-banner" hidden><span>Only the owner and admins can edit prices. Sign in with an admin account.</span></div>' +
      '<div class="ax-pgrid"><nav class="ax-groups" id="pGroups" aria-label="Pages"></nav><div><div id="pTop"></div><div class="ax-tiers" id="pList"></div>' +
      '<div class="ax-card" id="pEd" hidden style="margin-top:18px"><form class="ax-form" onsubmit="return false"><div class="ax-dhead"><h2 id="pEdTitle" style="margin:0">Edit package</h2><span id="pEdState"></span></div>' +
      '<div id="pKeyWrap" hidden><label for="pKey">Short code (used in links, cannot change later)</label><input id="pKey" placeholder="e.g. shopify-plus" maxlength="30"></div>' +
      '<div class="ax-two"><div><label for="pSvc">Shown on</label><select id="pSvc"></select></div><div><label for="pTier">Level</label><select id="pTier"><option value="">None</option><option value="basic">Basic</option><option value="standard">Standard</option><option value="premium">Premium</option></select></div></div>' +
      '<label for="pName">Name</label><input id="pName" maxlength="80">' +
      '<div class="ax-two"><div><label for="pPrice">Price</label><input id="pPrice" type="number" min="1" step="0.01"></div><div><label for="pCur">Currency</label><select id="pCur"><option>USD</option><option>GBP</option><option>EUR</option><option>CAD</option></select></div></div>' +
      '<div class="ax-two"><div><label for="pRev">Revisions</label><input id="pRev" type="number" min="0" max="20"></div><div><label for="pDays">Delivery days</label><input id="pDays" type="number" min="1" max="365"></div></div>' +
      '<label for="pDesc">Short description</label><textarea id="pDesc" maxlength="500" style="min-height:70px"></textarea>' +
      '<label for="pFeat">What is included (one per line)</label><textarea id="pFeat" style="min-height:130px"></textarea>' +
      '<h3 style="margin:22px 0 4px">Requirements</h3><p class="hint" style="margin:0">What the client answers after paying. Keep it to 3 short questions: the order starts as soon as they answer.</p><div id="pQs"></div>' +
      '<button class="ax-btn ghost sm" type="button" id="pAddQ" style="margin-top:12px">Add a question</button><div id="pMsg" class="ax-msg" hidden></div>' +
      '<div class="ax-btns" style="margin-top:18px"><button class="ax-btn ghost" type="button" id="pSave">Save draft</button><button class="ax-btn green" type="button" id="pPub">Publish</button><button class="ax-btn ghost" type="button" id="pDisc">Discard draft</button><button class="ax-btn danger" type="button" id="pHide">Remove from site</button></div></form></div></div></div></div>';
    $('pAddQ').addEventListener('click', function () { if ($('pQs').children.length >= 3 && !confirm('Packages work best with 3 questions. Add another anyway?')) return; var w = qRow({ type: 'text' }); $('pQs').appendChild(w); w.querySelector('input').focus(); });
    $('pSave').addEventListener('click', save);
    $('pPub').addEventListener('click', function () { if (!confirm('Publish this package? The website and new orders use it straight away.')) return; var b = this; busy(b, true, 'Publishing...'); act('pkg_publish', cur.key).then(function () { busy(b, false); msg($('pMsg'), 'Published. It is live on the site (pages update within a minute).', true); load(); }).catch(function () { busy(b, false); }); });
    $('pDisc').addEventListener('click', function () { if (!confirm('Discard the unpublished changes?')) return; act('pkg_discard', cur.key).then(function () { msg($('pMsg'), 'Draft discarded.', true); load(); }); });
    $('pHide').addEventListener('click', function () { var on = !cur.active; if (!on && !confirm('Remove this package from the site? Orders already placed are not affected.')) return; act(on ? 'pkg_show' : 'pkg_hide', cur.key).then(function () { msg($('pMsg'), on ? 'Back on the site.' : 'Removed from the site.', true); load(); }); });
    $('pNew').addEventListener('click', newPkg);
    booted = true;
  }
  function load() {
    if (!booted) boot();
    return adm('view=packages').then(function (r) {
      if (r._status === 401 || r._status === 403) { $('pAuth').hidden = false; return; }
      $('pAuth').hidden = true; P = r.packages || []; S = r.services || [];
      $('pSvc').innerHTML = '<option value="">Pricing page</option>' + S.map(function (s) { return '<option value="' + esc(s.slug) + '">' + esc(s.name) + '</option>'; }).join('');
      groups(); draw();
      if (cur && !isNew) open(cur.key, true);
    });
  }
  function groups() {
    var keys = [''].concat(S.map(function (s) { return s.slug; }));
    $('pGroups').innerHTML = keys.map(function (k) {
      var list = P.filter(function (p) { return svcOf(p) === k; }), changed = list.some(function (p) { return p.draft || !p.live; });
      return '<button type="button" data-g="' + esc(k) + '" aria-pressed="' + String(k === group) + '"><span>' + esc(nameOf(k)) + '</span><small>' + list.length + (changed ? ' \u00b7 drafts' : '') + '</small></button>';
    }).join('');
    all('#pGroups [data-g]').forEach(function (b) { b.addEventListener('click', function () { group = b.dataset.g; cur = null; $('pEd').hidden = true; groups(); draw(); if (window.innerWidth < 900) $('pTop').scrollIntoView({ behavior: 'smooth' }); }); });
  }
  function draw() {
    var list = P.filter(function (p) { return svcOf(p) === group; });
    $('pTop').innerHTML = '<div class="ax-dhead" style="margin-bottom:12px"><h2 style="margin:0">' + esc(nameOf(group)) + '</h2>' + (group ? '<a class="ax-btn ghost sm" href="/' + esc(group) + '#pricing" target="_blank" rel="noopener">View the page</a>' : '<a class="ax-btn ghost sm" href="/pricing" target="_blank" rel="noopener">View the page</a>') + '</div>';
    $('pList').innerHTML = list.length ? list.map(function (p) {
      var x = v(p);
      return '<div class="ax-tier' + (cur && cur.key === p.key ? ' pick' : '') + '" data-k="' + esc(p.key) + '"><div class="ax-dhead"><span class="ax-eyebrow">' + esc(TIER[x.tier] || 'Package') + '</span>' + state(p) + '</div><b>' + esc(x.name) + '</b><div class="amt">' + esc(money(x)) + '</div>' +
        '<small>' + x.days + ' days \u00b7 ' + x.revisions + ' revision' + (x.revisions === 1 ? '' : 's') + ' \u00b7 ' + (x.questions || []).length + ' questions</small><ul>' + (x.features || []).slice(0, 5).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' +
        '<div class="ax-btns"><button class="ax-btn sm" type="button" data-edit="' + esc(p.key) + '">Edit</button><button class="ax-btn ghost sm" type="button" data-up="' + esc(p.key) + '" aria-label="Move left">\u2190</button><button class="ax-btn ghost sm" type="button" data-down="' + esc(p.key) + '" aria-label="Move right">\u2192</button></div></div>';
    }).join('') : '<div class="ax-empty">No packages here yet. Use "Add a package".</div>';
    all('#pList [data-edit]').forEach(function (b) { b.addEventListener('click', function () { open(b.dataset.edit); }); });
    all('#pList [data-up], #pList [data-down]').forEach(function (b) { b.addEventListener('click', function () { act(b.dataset.up ? 'pkg_up' : 'pkg_down', b.dataset.up || b.dataset.down).then(function () { groups(); draw(); }); }); });
  }
  function qRow(q) {
    var w = document.createElement('div'); w.className = 'ax-card in';
    w.innerHTML = '<label>Question</label><input data-f="text" maxlength="300"><div class="ax-two"><div><label>Answer type</label><select data-f="type"><option value="text">Free text</option><option value="choice">Choose one</option><option value="multi">Choose several</option></select></div>' +
      '<div><label style="display:flex;gap:8px;align-items:center;margin-top:40px;font-weight:400"><input type="checkbox" data-f="required" style="width:auto"> Required</label></div></div><div data-optwrap><label>Answers to choose from (one per line)</label><textarea data-f="options" style="min-height:80px"></textarea></div>' +
      '<div class="ax-btns"><button class="ax-btn ghost sm" type="button" data-m="up">\u2191</button><button class="ax-btn ghost sm" type="button" data-m="down">\u2193</button><button class="ax-btn danger sm" type="button" data-m="del">Delete</button></div>';
    w.dataset.id = q.id || ''; w.querySelector('[data-f=text]').value = q.text || ''; w.querySelector('[data-f=type]').value = q.type || 'text'; w.querySelector('[data-f=required]').checked = !!q.required; w.querySelector('[data-f=options]').value = (q.options || []).join('\n');
    var sync = function () { w.querySelector('[data-optwrap]').hidden = w.querySelector('[data-f=type]').value === 'text'; }; sync(); w.querySelector('[data-f=type]').addEventListener('change', sync);
    all('[data-m]', w).forEach(function (b) { b.addEventListener('click', function () { var m = b.dataset.m; if (m === 'del') { if (confirm('Delete this question?')) w.remove(); } else if (m === 'up' && w.previousElementSibling) w.parentNode.insertBefore(w, w.previousElementSibling); else if (m === 'down' && w.nextElementSibling) w.parentNode.insertBefore(w.nextElementSibling, w); }); });
    return w;
  }
  function fill(x) {
    $('pSvc').value = x.service || ''; $('pTier').value = x.tier || ''; $('pName').value = x.name || ''; $('pPrice').value = x.amount_minor ? x.amount_minor / 100 : ''; $('pCur').value = x.currency || 'USD';
    $('pRev').value = x.revisions == null ? 2 : x.revisions; $('pDays').value = x.days || 14; $('pDesc').value = x.description || ''; $('pFeat').value = (x.features || []).join('\n');
    $('pQs').innerHTML = ''; (x.questions || []).forEach(function (q) { $('pQs').appendChild(qRow(q)); });
  }
  function open(key, quiet) {
    isNew = false; cur = P.find(function (p) { return p.key === key; }); if (!cur) return;
    var x = v(cur); fill(x); if (!quiet) msg($('pMsg'), ''); $('pEdTitle').textContent = 'Edit: ' + x.name; $('pEdState').innerHTML = state(cur); $('pKeyWrap').hidden = true;
    $('pPub').disabled = !cur.draft; $('pDisc').hidden = !(cur.draft && cur.live); $('pHide').textContent = cur.active ? 'Remove from site' : 'Show on site again'; $('pHide').hidden = !cur.live; $('pEd').hidden = false;
    draw(); if (!quiet) $('pEd').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function newPkg() {
    isNew = true; cur = null;
    fill({ currency: 'USD', revisions: 2, days: 7, service: group, tier: '', questions: [
      { id: 'goal', text: 'Tell us about your business and what this project needs to achieve.', type: 'text', required: true },
      { id: 'examples', text: 'Share your current website (if you have one) and 2 or 3 websites you like, with what you like about them.', type: 'text', required: true },
      { id: 'files', text: 'Share your logo, text, photos or files (a Google Drive or Dropbox link is fine), or tell us what you need us to create.', type: 'text', required: false }] });
    $('pEdTitle').textContent = 'New package'; $('pEdState').innerHTML = ''; $('pKeyWrap').hidden = false; $('pPub').disabled = true; $('pDisc').hidden = true; $('pHide').hidden = true; $('pEd').hidden = false;
    draw(); $('pEd').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('pKey').focus();
  }
  function collect() {
    return { service: $('pSvc').value, tier: $('pTier').value, name: $('pName').value, price: $('pPrice').value, currency: $('pCur').value, revisions: $('pRev').value, days: $('pDays').value, description: $('pDesc').value, features: $('pFeat').value,
      questions: [].map.call($('pQs').children, function (w) { return { id: w.dataset.id, text: w.querySelector('[data-f=text]').value, type: w.querySelector('[data-f=type]').value, required: w.querySelector('[data-f=required]').checked, options: w.querySelector('[data-f=options]').value }; }) };
  }
  function act(a, key, extra) { return adm('', Object.assign({ action: a, key: key }, extra || {})).then(function (r) { if (r._status === 200) { P = r.packages || P; return r; } msg($('pMsg'), r.error || 'Please try again.'); throw new Error(r.error); }); }
  function save() {
    var b = $('pSave'), key = isNew ? $('pKey').value : cur.key, body = collect();
    busy(b, true, 'Saving...');
    act(isNew ? 'pkg_create' : 'pkg_save', key, { package: body }).then(function () {
      busy(b, false); msg($('pMsg'), 'Draft saved. Publish to make it live.', true);
      if (isNew) { isNew = false; key = (key || '').toLowerCase().replace(/[^a-z0-9-]/g, ''); }
      group = body.service || ''; cur = { key: key }; load();
    }).catch(function () { busy(b, false); });
  }
  window.CSPricing = { load: load };
  var view = document.getElementById('view-pricing'); if (view && view.classList.contains('active')) load();
})();
