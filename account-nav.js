/* account-nav.js — the header's account area on every page (see scripts/apply-account-nav.js).
   Signed out: "Sign in" and "Join" (static in the HTML, no request). Signed in (cs_in hint cookie): a notification
   bell with the unread count and an account menu, so clients can keep browsing the site and manage orders from anywhere.
   On phones the header hides its buttons, so the same links are added to the menu. */
(function () {
  var actions = document.querySelector('.site-header .header-actions');
  if (!actions) return;
  var nav = document.querySelector('.site-header .main-nav');
  var hinted = /(?:^|;\s*)cs_in=1/.test(document.cookie);
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var get = function (op) { return fetch('/api/account?op=' + op, { credentials: 'same-origin' }).then(function (r) { return r.status === 200 ? r.json() : null; }).catch(function () { return null; }); };
  var css = document.createElement('style');
  css.textContent =
    ':root{--an-text:#ececf2;--an-line:rgba(255,255,255,.16);--an-pop:#15161d;--an-soft:rgba(255,255,255,.06);--an-muted:#9b9caa}[data-theme=light]{--an-text:#18181b;--an-line:rgba(24,24,27,.12);--an-pop:#fff;--an-soft:#f4f4f5;--an-muted:#52525b}' +
    '.acct-signin{color:var(--an-text);font-weight:600;font-size:.95rem;text-decoration:none;white-space:nowrap}.acct-signin:hover{color:#6366f1}' +
    '.acct-nav-m{display:none}@media(max-width:960px){.acct-nav-m{display:flex;gap:12px;flex-wrap:wrap;margin-top:8px;padding-top:18px;border-top:1px solid var(--an-line);width:100%}.acct-signin{display:none}}' +
    '.acct-bell,.acct-me{position:relative;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:999px;border:1px solid var(--an-line);background:transparent;color:var(--an-text);cursor:pointer;padding:0}' +
    '.acct-me{background:linear-gradient(135deg,#4F46E5,#7C83F8);color:#fff;border:0;font-weight:700;font-size:.9rem}' +
    '.acct-bell svg{width:20px;height:20px}.acct-badge{position:absolute;top:-3px;right:-3px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#ef4444;color:#fff;font-size:11px;font-weight:700;line-height:18px;text-align:center}' +
    '.acct-pop{position:absolute;right:0;top:54px;width:min(360px,92vw);max-height:70vh;overflow:auto;background:var(--an-pop);color:var(--an-text);border:1px solid var(--an-line);border-radius:16px;box-shadow:0 24px 60px -20px rgba(0,0,0,.55);z-index:1200;text-align:left}' +
    '.acct-pop h4{margin:0;padding:14px 16px;font-size:15px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--an-line)}' +
    '.acct-pop h4 button{background:none;border:0;color:#6366f1;font:600 13px/1 inherit;cursor:pointer}.acct-pop a{display:block;padding:12px 16px;color:inherit;text-decoration:none;font-size:14px;border-bottom:1px solid var(--an-line)}' +
    '.acct-pop a:hover{background:var(--an-soft)}.acct-pop a.unread{border-left:3px solid #6366f1}.acct-pop small{display:block;color:var(--an-muted);margin-top:3px}.acct-pop .empty{padding:18px 16px;color:var(--an-muted);font-size:14px}' +
    '.acct-wrapi{position:relative}';
  document.head.appendChild(css);

  function mobileLinks(html) {
    if (!nav) return;
    var m = nav.querySelector('.acct-nav-m');
    if (!m) { m = document.createElement('div'); m.className = 'acct-nav-m'; nav.appendChild(m); }
    m.innerHTML = html;
  }
  mobileLinks('<a href="/login" class="btn btn-ghost">Sign in</a><a href="/signup" class="btn btn-primary">Join</a>');
  if (!hinted) return;

  // shared with chat-widget.js, so a page asks once
  (window.__csNav = window.__csNav || get('nav')).then(function (d) {
    if (!d || !d.user) return;
    var initials = (d.user.name || d.user.email || '?').trim().split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
    actions.querySelectorAll('[data-acct-login],[data-acct-join]').forEach(function (el) { el.remove(); });
    var wrap = document.createElement('span');
    wrap.className = 'acct-wrapi';
    wrap.innerHTML = '<button type="button" class="acct-bell" aria-label="Notifications" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>' +
      (d.unread ? '<span class="acct-badge">' + (d.unread > 9 ? '9+' : d.unread) + '</span>' : '') + '</button>' +
      ' <button type="button" class="acct-me" aria-label="Your account" aria-expanded="false">' + esc(initials) + '</button>' +
      '<div class="acct-pop" hidden data-pop="bell"></div><div class="acct-pop" hidden data-pop="me"><h4>' + esc(d.user.name || 'Your account') + '</h4>' +
      '<a href="/account#orders">Orders</a><a href="/account#messages">Messages</a><a href="/account#notifications">Notifications</a><a href="/account#new">Start a new order</a>' +
      '<a href="/account#payments">Payments</a><a href="/account#settings">Settings</a><a href="#" data-logout>Sign out</a></div>';
    var mj = document.querySelector('[data-acct-mjoin]');
    if (mj) { mj.removeAttribute('data-i18n'); mj.href = '/account'; mj.textContent = 'Your account'; }
    // homepage hero: signed-in clients get their account instead of Join / Sign in
    var hj = document.querySelector('[data-i18n="hero.cta_join"]'), hs = document.querySelector('[data-i18n="hero.cta_signin"]');
    if (hj) { hj.removeAttribute('data-i18n'); hj.href = '/account'; hj.innerHTML = 'Your account <span class="btn-arrow">\u2192</span>'; }
    if (hs) { hs.removeAttribute('data-i18n'); hs.href = '/account#new'; hs.textContent = 'Start a new order'; }
    var toggle = actions.querySelector('.nav-toggle');
    actions.insertBefore(wrap, toggle || null);
    mobileLinks('<a href="/account" class="btn btn-primary">Your account</a><a href="/account#notifications" class="btn btn-ghost">Notifications' + (d.unread ? ' (' + d.unread + ')' : '') + '</a>');
    var bell = wrap.querySelector('.acct-bell'), me = wrap.querySelector('.acct-me');
    var pops = { bell: wrap.querySelector('[data-pop=bell]'), me: wrap.querySelector('[data-pop=me]') };
    function close() { pops.bell.hidden = pops.me.hidden = true; bell.setAttribute('aria-expanded', 'false'); me.setAttribute('aria-expanded', 'false'); }
    function open(which, btn) { var was = !pops[which].hidden; close(); if (was) return false; pops[which].hidden = false; btn.setAttribute('aria-expanded', 'true'); return true; }
    me.addEventListener('click', function (e) { e.stopPropagation(); open('me', me); });
    bell.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!open('bell', bell)) return;
      pops.bell.innerHTML = '<div class="empty">Loading...</div>';
      get('notifications&limit=15').then(function (n) {
        var list = (n && n.notifications) || [];
        pops.bell.innerHTML = '<h4>Notifications' + (list.some(function (x) { return !x.read; }) ? '<button type="button" data-readall>Mark all read</button>' : '') + '</h4>' +
          (list.length ? list.map(function (x) { return '<a href="' + esc(x.link || '/account') + '" class="' + (x.read ? '' : 'unread') + '">' + esc(x.title) + '<small>' + esc(x.body) + '</small></a>'; }).join('') : '<div class="empty">Nothing yet. Updates on your orders and messages show up here.</div>') +
          '<a href="/account#notifications" style="text-align:center;font-weight:600">See all</a>';
        var all = pops.bell.querySelector('[data-readall]');
        if (all) all.addEventListener('click', function (ev) {
          ev.stopPropagation();
          fetch('/api/account', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'notifications_read', ids: 'all' }) }).then(function () {
            var b = bell.querySelector('.acct-badge'); if (b) b.remove(); pops.bell.querySelectorAll('.unread').forEach(function (a) { a.classList.remove('unread'); }); all.remove();
          });
        });
      });
    });
    pops.bell.addEventListener('click', function (e) { e.stopPropagation(); });
    pops.me.addEventListener('click', function (e) {
      if (!e.target.closest('[data-logout]')) return;
      e.preventDefault();
      try { Object.keys(sessionStorage).forEach(function (x) { if (x.indexOf('cs_') === 0) sessionStorage.removeItem(x); }); } catch (err) {} // saved account pages
      fetch('/api/account', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'logout' }) }).then(function () { location.href = '/'; });
    });
    document.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  });
})();
