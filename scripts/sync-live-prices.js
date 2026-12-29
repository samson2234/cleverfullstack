#!/usr/bin/env node
// scripts/sync-live-prices.js: copies the packages published in the CRM (live site) into lib/live-prices.json, so the
// next build writes the same prices into every page (titles, hero, cost answers, menus, schema), not only the cards
// that packages-live.js updates in the browser. Run at the start of the build chain; if the site can't be reached,
// the last copy is kept. Only prices, delivery days, revisions, names and features are taken.
const fs = require('fs');
const path = require('path');
const SPK = require('../lib/service-packages.cjs');
const OUT = path.join(__dirname, '..', 'lib', 'live-prices.json');
const SITE = process.env.SITE_URL || 'https://cleverstack.dev';
(async () => {
  const out = {};
  try {
    for (const svc of [''].concat(SPK.SERVICES.map((s) => s.slug))) {
      const r = await fetch(SITE + '/api/account?op=config' + (svc ? '&svc=' + svc : ''), { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(svc + ': ' + r.status);
      for (const p of (await r.json()).packages || []) out[p.key] = { name: p.name, price: p.amount_minor / 100, currency: p.currency, days: p.days, revisions: p.revisions, description: p.description, features: p.features };
    }
  } catch (e) { console.log('live prices not refreshed (' + e.message + '); keeping the last copy'); return; }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log('live prices: ' + Object.keys(out).length + ' packages');
})();
