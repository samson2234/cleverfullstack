/* site-nav.js: Services mega menu, homepage directory tabs, and the small motion of the 2027 design
   (light that follows the pointer on cards, tilt of the hero plates, moving review rows, sticky booking bar). */
(function () {
  'use strict';
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  function all(q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); }
  ready(function () {
    // ---- mega menu: hover and focus are CSS, the chevron, Escape and outside clicks are here
    var svc = document.querySelector('.nav-svc');
    if (svc) {
      var btn = svc.querySelector('.mega-toggle');
      var set = function (open) { svc.classList.toggle('open', open); if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false'); };
      if (btn) btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); set(!svc.classList.contains('open')); });
      document.addEventListener('click', function (e) { if (svc.classList.contains('open') && !svc.contains(e.target)) set(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && svc.classList.contains('open')) { set(false); if (btn) btn.focus(); } });
      svc.addEventListener('mouseleave', function () { if (matchMedia('(min-width: 1101px)').matches) set(false); });
    }

    // ---- homepage directory tabs
    all('.dir-tabs [role=tab]').forEach(function (tab, i, tabs) {
      var pick = function (me) {
        tabs.forEach(function (t) {
          var on = t === me, panel = document.getElementById(t.getAttribute('aria-controls'));
          t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; if (panel) panel.hidden = !on;
        });
        var note = document.querySelector('.dir-note'); if (note && me.getAttribute('data-note')) note.textContent = me.getAttribute('data-note');
      };
      tab.addEventListener('click', function () { pick(tab); });
      tab.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
        var next = tabs[(i + d + tabs.length) % tabs.length]; pick(next); next.focus();
      });
    });

    // ---- light under the pointer on glass cards
    if (matchMedia('(hover: hover)').matches) document.addEventListener('pointermove', function (e) {
      var c = e.target.closest && e.target.closest('.card, .project-card, .pricing-card, .team-card, .pk, .st'); if (!c) return;
      var r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });

    // ---- hero plates lean towards the pointer
    var s3 = document.querySelector('.stack3d'), plates = s3 && s3.querySelector('.plates');
    if (plates && !calm && matchMedia('(hover: hover) and (min-width: 961px)').matches) {
      s3.addEventListener('pointermove', function (e) {
        var r = s3.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
        plates.style.transform = 'rotateX(' + (8 - y * 6) + 'deg) rotateY(' + (-8 + x * 6) + 'deg)';
      });
      s3.addEventListener('pointerleave', function () { plates.style.transform = ''; });
    }

    // ---- reviews: two moving rows (without JavaScript the plain list stays)
    var car = document.querySelector('.testimonial-carousel');
    if (car && !calm) {
      var rows = document.createElement('div'); rows.className = 'rev-rows';
      var tracks = [0, 1].map(function (n) { var m = document.createElement('div'); m.className = 'marq' + (n ? ' rev' : ''); var t = document.createElement('div'); t.className = 'marq-t'; m.appendChild(t); rows.appendChild(m); return t; });
      all('.testimonial-card', car).forEach(function (c, i) {
        var p = c.querySelector('.person'), b = c.querySelector('.who b');
        if (p && b) { var av = document.createElement('span'); av.className = 'av'; av.setAttribute('aria-hidden', 'true'); av.textContent = b.textContent.trim().slice(0, 2).toUpperCase(); p.insertBefore(av, p.firstChild); }
        tracks[i % 2].appendChild(c);
      });
      tracks.forEach(function (t) { all('.testimonial-card', t).forEach(function (c) { var d = c.cloneNode(true); d.setAttribute('aria-hidden', 'true'); all('a', d).forEach(function (a) { a.tabIndex = -1; }); t.appendChild(d); }); });
      var sec = car.closest('section'), next = sec.querySelector('.testimonial-dots');
      sec.appendChild(rows); car.remove(); if (next) next.remove();
    }

    // ---- booking bar after the first screen (desktop; phones have their own bar)
    var book = document.querySelector('.header-actions .btn-primary');
    if (book && !/^\/contact/.test(location.pathname) && document.querySelector('main')) {
      var bar = document.createElement('div'); bar.className = 'sticky-cta'; bar.innerHTML = '<span>Free 30-minute call and a fixed quote</span>';
      var a = document.createElement('a'); a.className = 'btn btn-primary'; a.href = book.href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Book now'; bar.appendChild(a);
      document.body.appendChild(bar);
      var tick = function () { var end = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 900; bar.classList.toggle('show', window.scrollY > 760 && !end); };
      window.addEventListener('scroll', tick, { passive: true }); tick();
    }
  });
})();
