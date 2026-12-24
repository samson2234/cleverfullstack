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

    // ---- homepage search panel: tabs, results while typing, Enter opens the best match
    var fbox = document.querySelector('.find-box');
    if (fbox) {
      var fq = fbox.querySelector('#find-q'), res = fbox.querySelector('#find-results'), ftabs = all('.find-tabs [role=tab]', fbox), lists = ftabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
      var DATA = []; try { DATA = JSON.parse((document.getElementById('find-data') || {}).textContent || '[]'); } catch (e) {}
      var showTab = function (i) { ftabs.forEach(function (t, j) { t.setAttribute('aria-selected', i === j ? 'true' : 'false'); t.tabIndex = i === j ? 0 : -1; lists[j].hidden = i !== j || !!fq.value.trim(); }); };
      ftabs.forEach(function (t, i) { t.addEventListener('click', function () { showTab(i); }); t.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { var n = (i + d + ftabs.length) % ftabs.length; showTab(n); ftabs[n].focus(); } }); });
      var stem = function (w) { return w.length > 4 ? w.replace(/(ies|es|s)$/, '') : w; };
      var STOP = { a: 1, an: 1, the: 1, for: 1, and: 1, to: 1, of: 1, my: 1, i: 1, need: 1, want: 1, with: 1, in: 1, on: 1, me: 1, build: 1, make: 1, create: 1, new: 1 };
      var search = function (q) {
        var toks = q.toLowerCase().replace(/[^a-z0-9&+.\s-]/g, ' ').split(/\s+/).filter(function (w) { return w && !STOP[w]; }).map(stem);
        if (!toks.length) return [];
        return DATA.map(function (r) {
          var t = r[0].toLowerCase(), k = r[2], s = 0;
          toks.forEach(function (w) { if (t.indexOf(w) > -1) s += 3; else if (k.indexOf(w) > -1) s += 1; });
          return [s, r];
        }).filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 6).map(function (x) { return x[1]; });
      };
      var arrowSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
      var render = function () {
        var q = fq.value.trim(); if (!q) { res.hidden = true; showTab(ftabs.findIndex(function (t) { return t.getAttribute('aria-selected') === 'true'; })); return; }
        var hits = search(q); res.textContent = '';
        hits.forEach(function (r) { var li = document.createElement('li'), a = document.createElement('a'); a.href = r[1]; var sp = document.createElement('span'); sp.textContent = r[0]; var sm = document.createElement('small'); sm.textContent = r[3]; a.appendChild(sp); a.appendChild(sm); a.insertAdjacentHTML('beforeend', arrowSvg); li.appendChild(a); res.appendChild(li); });
        var li = document.createElement('li'), a = document.createElement('a'); li.className = 'ask'; a.href = '/contact?chat=1'; a.setAttribute('data-chat-open', '');
        var sp = document.createElement('span'); sp.textContent = hits.length ? 'Not quite it? Ask us about "' + q + '"' : 'No exact match. Ask us about "' + q + '" in the chat'; a.appendChild(sp); a.insertAdjacentHTML('beforeend', arrowSvg); li.appendChild(a); res.appendChild(li);
        res.hidden = false; lists.forEach(function (l) { l.hidden = true; });
      };
      var timer; fq.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(render, 90); });
      fbox.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var hits = search(fq.value); if (hits.length) location.href = hits[0][1]; else { var ask = res.querySelector('.ask a'); render(); ask = res.querySelector('.ask a'); if (ask) ask.click(); } });
    }

    // ---- light under the pointer on glass cards
    if (matchMedia('(hover: hover)').matches) document.addEventListener('pointermove', function (e) {
      var c = e.target.closest && e.target.closest('.card, .project-card, .pricing-card, .team-card, .pk, .st'); if (!c) return;
      var r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });

    // ---- hero earth: continents of light on a shaded sphere, two orbit rings with comets. Pauses off screen.
    var cv = document.querySelector('.orb-canvas');
    if (cv && cv.getContext) {
      var ctx = cv.getContext('2d'), RAD = Math.PI / 180, pts = [], cities = [], ang = -0.9, t0 = 0, run = false, raf = 0;
      // continents as soft blobs: [lat, lon, lat radius, lon radius] in degrees
      var LAND = [[50,-100,19,32],[33,-92,11,17],[63,-125,10,28],[18,-97,8,10],[9,-80,5,6],[72,-42,8,15],[-8,-60,15,13],[-28,-62,13,9],[-46,-70,8,5],
        [51,12,9,19],[61,23,8,17],[42,-3,4,5],[8,19,17,19],[-15,26,15,12],[24,14,10,23],[28,46,8,11],[53,92,17,44],[31,102,12,21],[21,78,10,7],
        [64,118,10,36],[3,112,6,13],[-5,140,5,9],[36,138,6,4],[-25,134,10,16],[-41,173,4,3],[66,-18,3,5],[-19,47,6,3],[55,-3,4,3]];
      var isLand = function (la, lo) {
        for (var j = 0; j < LAND.length; j++) { var L = LAND[j], dl = lo - L[1]; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; var q = Math.pow((la - L[0]) / L[2], 2) + Math.pow(dl / L[3], 2); if (q < 1) return 1 - q; }
        return 0;
      };
      var N = matchMedia('(max-width: 640px)').matches ? 2400 : 4200;
      for (var k = 0; k < N; k++) {
        var yy = 1 - (k / (N - 1)) * 2, rr = Math.sqrt(1 - yy * yy), th = k * 2.39996323, x0 = Math.cos(th) * rr, z0 = Math.sin(th) * rr;
        var lat = Math.asin(yy) / RAD, lon = Math.atan2(z0, x0) / RAD, land = isLand(lat, lon);
        if (land > 0) { pts.push([x0, yy, z0, land]); if ((k * 7919) % 23 === 0) cities.push([x0, yy, z0, (k % 97) / 97]); }
        else if (k % 4 === 0) pts.push([x0, yy, z0, 0]);
      }
      // spd is radians per millisecond: one lap takes about 31 s and 45 s
      var RINGS = [{ k: 1.4, inc: 72, rot: -18, spd: 0.0002, ph: 0 }, { k: 1.26, inc: 78, rot: 24, spd: -0.00014, ph: 2.1 }];
      var W = 1, H = 1, dpr = 1;
      var size = function () { var r = cv.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2); W = cv.width = Math.max(1, Math.round(r.width * dpr)); H = cv.height = Math.max(1, Math.round(r.height * dpr)); };
      // a point on a ring, rotated into view: returns [x, y, z] in sphere units
      var ringPt = function (rg, a) { var x = Math.cos(a) * rg.k, z = Math.sin(a) * rg.k, ci = Math.cos(rg.inc * RAD), si = Math.sin(rg.inc * RAD);
        var y = -z * ci; z = z * si; var cr = Math.cos(rg.rot * RAD), sr = Math.sin(rg.rot * RAD); return [x * cr - y * sr, x * sr + y * cr, z]; };
      var drawRing = function (rg, front, R, cx, cy, light, time) {
        ctx.lineWidth = Math.max(1, dpr * (front ? 1.4 : 1) * (light ? 1.5 : 1));
        var STEP = 96;
        for (var i = 0; i < STEP; i++) {
          var p = ringPt(rg, i / STEP * 6.283), q = ringPt(rg, (i + 1) / STEP * 6.283);
          if ((p[2] > 0) !== front) continue;
          var al = front ? 0.55 : 0.16;
          ctx.strokeStyle = light ? 'rgba(67,56,202,' + Math.min(1, al * 1.15) + ')' : 'rgba(129,140,248,' + al + ')';
          ctx.beginPath(); ctx.moveTo(cx + p[0] * R, cy - p[1] * R); ctx.lineTo(cx + q[0] * R, cy - q[1] * R); ctx.stroke();
        }
        // comet with a fading tail
        var head = rg.ph + time * rg.spd;
        for (var j = 24; j >= 0; j--) {
          var c = ringPt(rg, head - j * 0.03 * Math.sign(rg.spd || 1)); if ((c[2] > 0) !== front) continue;
          var f = 1 - j / 24, rad = dpr * (j ? 2.2 * f : 3.6);
          ctx.fillStyle = light ? (j ? 'rgba(13,148,136,' + (0.85 * f) + ')' : '#0d9488') : (j ? 'rgba(55,196,187,' + (0.7 * f) + ')' : '#e6fffb');
          if (!j) { ctx.shadowColor = light ? 'rgba(13,148,136,.7)' : '#37C4BB'; ctx.shadowBlur = (light ? 12 : 18) * dpr; }
          ctx.beginPath(); ctx.arc(cx + c[0] * R, cy - c[1] * R, rad, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
        }
      };
      var draw = function (time) {
        var light = document.documentElement.getAttribute('data-theme') === 'light';
        var R = Math.min(W, H) * 0.34, cx = W / 2, cy = H / 2, s = Math.sin(ang), c = Math.cos(ang), tilt = 0.32, st = Math.sin(tilt), ct = Math.cos(tilt), d0 = Math.max(1, W / 560);
        ctx.clearRect(0, 0, W, H);
        for (var r = 0; r < RINGS.length; r++) drawRing(RINGS[r], false, R, cx, cy, light, time);
        // atmosphere and body
        var atm = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.32);
        if (light) { atm.addColorStop(0, 'rgba(99,102,241,.38)'); atm.addColorStop(0.5, 'rgba(45,212,191,.14)'); atm.addColorStop(1, 'rgba(99,102,241,0)'); }
        else { atm.addColorStop(0, 'rgba(99,102,241,.55)'); atm.addColorStop(0.45, 'rgba(42,167,159,.16)'); atm.addColorStop(1, 'rgba(42,167,159,0)'); }
        ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, R * 1.32, 0, 6.283); ctx.fill();
        var body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
        // light mode: a deep indigo globe with bright continents, so it stands out on the white page
        if (light) { body.addColorStop(0, '#6d6af5'); body.addColorStop(0.55, '#4338ca'); body.addColorStop(1, '#1e1b4b'); }
        else { body.addColorStop(0, '#1d1f4a'); body.addColorStop(0.55, '#0b0c22'); body.addColorStop(1, '#04040b'); }
        ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
        ctx.lineWidth = dpr * (light ? 1.6 : 1.2); ctx.strokeStyle = light ? 'rgba(165,180,252,.9)' : 'rgba(165,180,252,.5)'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
        // dots: land bright, sea faint; brighter toward the lit side
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i], x = p[0] * c - p[2] * s, z = p[0] * s + p[2] * c, y = p[1] * ct - z * st; z = p[1] * st + z * ct;
          if (z < 0) continue;
          var a = Math.min(1, z * 1.15), lit = Math.max(0.25, 0.65 - x * 0.35 + y * 0.2);
          if (p[3] > 0) { ctx.fillStyle = light ? (i % 5 ? 'rgba(224,231,255,' : 'rgba(94,234,212,') + (0.4 + 0.6 * a * lit) + ')' : (i % 5 ? 'rgba(165,180,252,' : 'rgba(55,196,187,') + (0.35 + 0.65 * a * lit) + ')'; var rd = d0 * (0.8 + 0.7 * a); }
          else { ctx.fillStyle = light ? 'rgba(199,210,254,' + (0.14 * a) + ')' : 'rgba(129,140,248,' + (0.16 * a) + ')'; rd = d0 * 0.55; }
          ctx.fillRect(cx + x * R - rd / 2, cy - y * R - rd / 2, rd, rd);
        }
        // city lights that twinkle
        for (var q2 = 0; q2 < cities.length; q2++) {
          var cp = cities[q2], xx = cp[0] * c - cp[2] * s, zz = cp[0] * s + cp[2] * c, yv = cp[1] * ct - zz * st; zz = cp[1] * st + zz * ct;
          if (zz < 0.1) continue;
          var tw = 0.55 + 0.45 * Math.sin(time * 0.002 + cp[3] * 40);
          ctx.fillStyle = 'rgba(230,255,250,' + 0.9 * tw + ')';
          ctx.shadowColor = '#37C4BB'; ctx.shadowBlur = 8 * dpr;
          ctx.beginPath(); ctx.arc(cx + xx * R, cy - yv * R, d0 * 1.5, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
        }
        // light on the rim, from the top left
        var rim = ctx.createRadialGradient(cx - R * 0.5, cy - R * 0.55, 0, cx - R * 0.5, cy - R * 0.55, R * 1.2);
        rim.addColorStop(0, light ? 'rgba(255,255,255,.28)' : 'rgba(199,210,254,.16)'); rim.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
        for (var r2 = 0; r2 < RINGS.length; r2++) drawRing(RINGS[r2], true, R, cx, cy, light, time);
      };
      var loop = function (now) { if (!t0) t0 = now; ang += 0.0012; draw(now - t0); if (run) raf = requestAnimationFrame(loop); };
      size(); draw(0);
      window.addEventListener('resize', function () { size(); draw(0); });
      new MutationObserver(function () { draw(0); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      if (!calm && 'IntersectionObserver' in window) new IntersectionObserver(function (e) {
        var on = e[0].isIntersecting; if (on && !run) { run = true; raf = requestAnimationFrame(loop); } else if (!on) { run = false; cancelAnimationFrame(raf); }
      }).observe(cv);
      document.addEventListener('visibilitychange', function () { if (document.hidden) { run = false; cancelAnimationFrame(raf); } else if (cv.getBoundingClientRect().bottom > 0 && !calm) { run = true; raf = requestAnimationFrame(loop); } });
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
