#!/usr/bin/env node
// scripts/apply-socials.js: adds Buyer Protection to the footer links, and the YouTube channel to every footer's social row and to the organisation's sameAs
// (index.html and about.html), so Google ties the channel to CleverStack. Run after apply-redesign.js. Safe to re-run.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const YT = 'https://www.youtube.com/@CleverStackdev';
const FB = '<a href="https://www.facebook.com/profile.php?id=61593363610983" target="_blank" rel="noopener" aria-label="Facebook">f</a>';
const YT_LINK = '<a href="' + YT + '" target="_blank" rel="noopener" aria-label="YouTube">&#9654;</a>';
function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || ['node_modules', 'vendor', 'scripts', 'tests', 'docs', 'api', 'lib', 'images', 'videos'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
let n = 0;
for (const file of walk(ROOT, [])) {
  let h = fs.readFileSync(file, 'utf8');
  const before = h;
  h = h.replace(/<div class="social-row">([\s\S]*?)<\/div>/g, (m, inner) => inner.includes(YT) ? m : '<div class="social-row">' + inner.replace(FB, FB + ' ' + YT_LINK) + '</div>');
  h = h.replace(/"sameAs": ?\[([^\]]*"https:\/\/www\.facebook\.com\/profile\.php\?id=61593363610983")\]/g, (m, list) => list.includes(YT) ? m : '"sameAs":[' + list + ',"' + YT + '"]');
  // Why CleverStack after About in the footer's company links
  h = h.replace(/(<li><a href="(?:\.\.\/)?about\.html" data-i18n="footer\.link_about">About<\/a><\/li>)(?!<li><a href="\/why-cleverstack")/g, '$1<li><a href="/why-cleverstack" data-i18n="footer.link_why">Why CleverStack</a></li>');
  // Buyer Protection next to Terms in the footer's company links (absolute path works at any depth)
  h = h.replace(/(<li><a href="(?:\.\.\/)?terms\.html" data-i18n="footer\.link_terms">Terms of Service<\/a><\/li>)(?!<li><a href="\/buyer-protection")/g, '$1<li><a href="/buyer-protection" data-i18n="footer.link_buyer">Buyer Protection</a></li>');
  if (h !== before) { fs.writeFileSync(file, h); n++; }
}
console.log('apply-socials: updated ' + n + ' pages');
