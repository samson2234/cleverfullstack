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

    // ---- hero globe: a turning sphere of dots, brighter where the "land" is. Pauses when off screen.
    var cv = document.querySelector('.orb-canvas');
    if (cv && cv.getContext) {
      var ctx = cv.getContext('2d'), N = 1500, pts = [], ang = 0.6, run = false, raf = 0;
      for (var k = 0; k < N; k++) {
        var yy = 1 - (k / (N - 1)) * 2, rr = Math.sqrt(1 - yy * yy), th = k * 2.39996323;
        var x0 = Math.cos(th) * rr, z0 = Math.sin(th) * rr, lat = Math.asin(yy), lon = Math.atan2(z0, x0);
        var land = Math.sin(lon * 2.1 + 0.8) * Math.cos(lat * 3.2) + Math.sin(lon * 4.7 - lat * 2.3) * 0.55 + Math.cos(lat * 1.4 + lon) * 0.35;
        pts.push([x0, yy, z0, land > 0.32]);
      }
      var size = function () { var r = cv.getBoundingClientRect(), dp = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.max(1, r.width * dp); cv.height = Math.max(1, r.height * dp); };
      var draw = function () {
        var W = cv.width, H = cv.height, R = Math.min(W, H) * 0.4, cx = W / 2, cy = H / 2, light = document.documentElement.getAttribute('data-theme') === 'light';
        var s = Math.sin(ang), c = Math.cos(ang), tilt = 0.38, st = Math.sin(tilt), ct = Math.cos(tilt), dot = Math.max(1, W / 360);
        ctx.clearRect(0, 0, W, H);
        for (var i = 0; i < N; i++) {
          var p = pts[i], x = p[0] * c - p[2] * s, z = p[0] * s + p[2] * c, y = p[1] * ct - z * st; z = p[1] * st + z * ct;
          if (z < -0.15) continue;
          var a = Math.min(1, (z + 0.15) / 1.15);
          if (light) ctx.fillStyle = p[3] ? 'rgba(79,70,229,' + (0.18 + a * 0.72) + ')' : 'rgba(79,70,229,' + (a * 0.16) + ')';
          else ctx.fillStyle = p[3] ? (i % 3 ? 'rgba(165,180,252,' : 'rgba(55,196,187,') + (0.25 + a * 0.75) + ')' : 'rgba(129,140,248,' + (a * 0.22) + ')';
          var r0 = p[3] ? dot * (0.7 + a * 0.7) : dot * 0.55;
          ctx.beginPath(); ctx.arc(cx + x * R, cy - y * R, r0, 0, 6.283); ctx.fill();
        }
      };
      var loop = function () { ang += 0.0024; draw(); if (run) raf = requestAnimationFrame(loop); };
      size(); draw();
      window.addEventListener('resize', function () { size(); draw(); });
      new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      if (!calm && 'IntersectionObserver' in window) new IntersectionObserver(function (e) {
        var on = e[0].isIntersecting && !document.hidden; if (on && !run) { run = true; raf = requestAnimationFrame(loop); } else if (!on) { run = false; cancelAnimationFrame(raf); }
      }).observe(cv);
    }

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
