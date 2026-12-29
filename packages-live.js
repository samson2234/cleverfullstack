/* packages-live.js: keeps the package cards (pricing, services, homepage) in step with the packages published in the
   CRM. The HTML already carries the prices (fast, and readable by search engines); this only changes a card when the
   team has edited, removed or added a package, using the cached /api/account?op=config (one small request). */
(function () {
  var cards = document.querySelectorAll('a[href^="/account?order="]');
  if (!cards.length) return;
  var SYM = { USD: '$', GBP: '\u00a3', EUR: '\u20ac', CAD: 'CA$' };
  var price = function (p) { var n = p.amount_minor / 100; return (SYM[p.currency] || p.currency + ' ') + n.toLocaleString('en-US', { maximumFractionDigits: n % 1 ? 2 : 0 }); };
  var text = function (el, t) { if (el && el.textContent !== t) el.textContent = t; };
  function fill(card, p, kind) {
    text(card.querySelector('h3'), p.name);
    if (kind === 'pk') { var amt = card.querySelector('.amt'); if (amt && amt.firstChild && amt.firstChild.nodeType === 3) amt.firstChild.nodeValue = price(p); }
    else text(card.querySelector('.new-price'), price(p));
    text(card.querySelector(kind === 'pk' ? 'p' : '.desc'), p.description);
    var meta = card.querySelector('.tier-meta');
    if (meta) meta.innerHTML = '<span>' + p.days + '-day delivery</span><span>' + p.revisions + ' revision' + (p.revisions === 1 ? '' : 's') + '</span>';
    var ul = card.querySelector('ul');
    if (ul && p.features && p.features.length) {
      var list = kind === 'pk' && !card.classList.contains('tier') ? p.features.slice(0, 5) : p.features;
      ul.textContent = '';
      list.forEach(function (f) { var li = document.createElement('li'); li.textContent = f; ul.appendChild(li); });
    }
  }
  // a service page asks for its own three packages (Basic, Standard, Premium); other pages get the pricing-page ones
  var svc = document.querySelector('[data-svc]');
  fetch('/api/account?op=config' + (svc ? '&svc=' + encodeURIComponent(svc.getAttribute('data-svc')) : ''), { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
    if (!c || !c.packages) return;
    var byKey = {}; c.packages.forEach(function (p) { byKey[p.key] = p; });
    // service pages: the "From" price in the hero and the cost answer follow the published packages too
    if (svc) {
      var order = { basic: 0, standard: 1, premium: 2 }, T = c.packages.filter(function (p) { return p.tier in order; }).sort(function (a, b) { return order[a.tier] - order[b.tier]; });
      if (T.length) {
        var low = T.reduce(function (m, p) { return p.amount_minor < m.amount_minor ? p : m; }, T[0]);
        var chip = document.querySelector('.quote-card .q b'); if (chip && /^From /.test(chip.textContent)) text(chip, 'From ' + price(low));
        var LBL = { basic: 'Basic', standard: 'Standard', premium: 'Premium' };
        document.querySelectorAll('.faq-a p').forEach(function (pEl) {
          if (pEl.textContent.indexOf('There are three fixed-price packages') !== 0) return;
          text(pEl, 'There are three fixed-price packages: ' + T.map(function (p) { return p.name + ' (' + LBL[p.tier] + ') at ' + price(p) + ', delivered in about ' + p.days + ' days'; }).join('; ') +
            '. You see the full price before you order. If you need something bigger or different, ask for a custom offer and we send a fixed quote after a free call.');
        });
      }
    }
    var seen = {}, template = null, grid = null;
    cards.forEach(function (a) {
      var key = (a.getAttribute('href').match(/order=([a-z0-9-]+)/) || [])[1];
      var card = a.closest('.pricing-card, .pk');
      if (!card || !key) return;
      var kind = card.classList.contains('pk') ? 'pk' : 'pricing';
      if (kind === 'pricing') { template = template || card; grid = grid || card.parentNode; }
      seen[key] = true;
      var p = byKey[key];
      if (!p) { card.hidden = true; card.style.display = 'none'; return; } // removed in the CRM
      if (p.edited) fill(card, p, kind);
    });
    // packages added in the CRM appear on the full pricing grids (not the homepage's three-card preview)
    if (template && grid) c.packages.forEach(function (p) {
      if (seen[p.key]) return;
      var card = template.cloneNode(true);
      card.hidden = false; card.style.display = ''; card.style.opacity = '1'; card.style.transform = 'none'; card.classList.remove('reveal', 'tilt-card');
      card.querySelectorAll('[data-i18n]').forEach(function (el) { if (el.tagName !== 'A' && !el.classList.contains('badge-save')) el.removeAttribute('data-i18n'); });
      var link = card.querySelector('a[href^="/account?order="]'); link.setAttribute('href', '/account?order=' + p.key);
      fill(card, p, 'pricing');
      grid.appendChild(card);
    });
  }).catch(function () {});
})();
