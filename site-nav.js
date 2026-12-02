/* site-nav.js — Services mega menu (header) and the services directory tabs (homepage).
   Desktop: the menu opens on hover or keyboard focus (CSS), and on click of the chevron (here).
   Phone: the chevron folds the full services list open inside the menu drawer. Escape and outside clicks close it. */
(function () {
  'use strict';
  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function () {
    var svc = document.querySelector('.nav-svc');
    if (svc) {
      var btn = svc.querySelector('.mega-toggle');
      var set = function (open) { svc.classList.toggle('open', open); if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false'); };
      if (btn) btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); set(!svc.classList.contains('open')); });
      document.addEventListener('click', function (e) { if (svc.classList.contains('open') && !svc.contains(e.target)) set(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && svc.classList.contains('open')) { set(false); if (btn) btn.focus(); } });
      svc.addEventListener('mouseleave', function () { if (window.matchMedia('(min-width: 961px)').matches) set(false); });
    }

    // homepage directory: Services / Industries / Where we work
    var tabs = document.querySelectorAll('.dir-tabs [role=tab]');
    for (var i = 0; i < tabs.length; i++) tabs[i].addEventListener('click', function () {
      var me = this, all = me.parentNode.querySelectorAll('[role=tab]');
      for (var j = 0; j < all.length; j++) {
        var on = all[j] === me, panel = document.getElementById(all[j].getAttribute('aria-controls'));
        all[j].setAttribute('aria-selected', on ? 'true' : 'false'); all[j].tabIndex = on ? 0 : -1;
        if (panel) panel.hidden = !on;
      }
      var note = document.querySelector('.dir-note'); if (note && me.getAttribute('data-note')) note.textContent = me.getAttribute('data-note');
    });
  });
})();
