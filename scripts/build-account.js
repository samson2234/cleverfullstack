#!/usr/bin/env node
// scripts/build-account.js: builds the client account pages (they talk to /api/account, see lib/accounts.js):
//   /login  /signup  /forgot-password  /reset-password  /account  /order  /buyer-protection  and the team page /admin-orders
// Layout (head, header, footer, scripts) comes from services.html, like scripts/build-business.js. All pages are
// noindex. The look follows Fiverr's buyer pages (clean cards, clear statuses) in both light and dark mode.
// Run before apply-redesign.js. Safe to re-run.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://cleverstack.dev';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const donor = fs.readFileSync(path.join(ROOT, 'services.html'), 'utf8');

function build(file, { title, desc, crumb, main }) {
  const url = SITE + '/' + file.replace(/\.html$/, '');
  const LD = [{ '@context': 'https://schema.org', '@type': 'WebPage', '@id': url, url, name: title, description: desc, about: { '@id': SITE + '/#organization' } }]
    .map((j) => '<script type="application/ld+json">' + JSON.stringify(j).replace(/</g, '\\u003c') + '</script>').join('');
  let h = donor;
  const set = (re, val, what) => { if (!re.test(h)) throw new Error('services.html template: ' + what); h = h.replace(re, () => val); };
  set(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`, 'title');
  set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`, 'description');
  h = h.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '');
  set(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`, 'canonical');
  set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`, 'og:title');
  set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`, 'og:description');
  set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`, 'og:url');
  h = h.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${SITE}/api/og?title=${encodeURIComponent(crumb)}&amp;type=website">`);
  h = h.replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(title)}">`).replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(desc)}">`);
  h = h.replace(/<meta name="robots" content="[^"]*">/, '').replace('<meta charset="UTF-8">', '<meta charset="UTF-8"><meta name="robots" content="noindex, nofollow">');
  set(/(?:<script type="application\/ld\+json">[\s\S]*?<\/script>)+/, LD, 'json-ld');
  h = h.replace(/<a href="services\.html" class="active" data-i18n="nav\.services">/, '<a href="services.html" data-i18n="nav.services">');
  set(/<main id="main">[\s\S]*<\/main>/, main, 'main');
  h = h.replace(/<script>\(function\(\)\{var f=document\.getElementById\('budgetForm'\)[\s\S]*?<\/script>/, '');
  fs.writeFileSync(path.join(ROOT, file), h);
}

// ---------------------------------------------------------------- shared look (light + dark) and helpers
const CSS = `<style>
.ax{--a-bg:#0c0d12;--a-card:#15161d;--a-card2:#1b1c25;--a-line:#2a2b37;--a-text:#ececf2;--a-muted:#9b9caa;--a-soft:rgba(255,255,255,.04);
--a-brand:#6366f1;--a-brand2:#4f46e5;--a-green:#1dbf73;--a-green-bg:rgba(29,191,115,.14);--a-amber:#f5a623;--a-amber-bg:rgba(245,166,35,.14);--a-red:#ef4444;--a-red-bg:rgba(239,68,68,.13);--a-grey-bg:rgba(148,163,184,.14);
color:var(--a-text);font-size:15px}
[data-theme=light] .ax{--a-bg:#f7f7f7;--a-card:#fff;--a-card2:#fafafa;--a-line:#e4e5e7;--a-text:#222325;--a-muted:#62646a;--a-soft:#f5f5f5;--a-green:#108a00;--a-green-bg:#e6f6e6;--a-amber:#b45309;--a-amber-bg:#fff4e0;--a-red:#c62828;--a-red-bg:#fdecea;--a-grey-bg:#efeff0}
.ax [hidden]{display:none!important}
.ax a{color:var(--a-brand)}
.ax-wrap{max-width:1120px;margin:0 auto;padding:118px 20px 80px}.ax-auth{max-width:460px;margin:0 auto;padding:128px 20px 90px}
.ax-card{background:var(--a-card);border:1px solid var(--a-line);border-radius:12px;padding:24px}
.ax h1{font-size:30px;line-height:1.2;margin:0;color:var(--a-text)}.ax h2{font-size:20px;margin:0 0 14px;color:var(--a-text)}.ax h3{font-size:16px;margin:0 0 10px;color:var(--a-text)}
.ax .sub{color:var(--a-muted);margin:6px 0 22px}.ax .muted{color:var(--a-muted)}.ax .small{font-size:13px}
.ax-form label{display:block;font-size:14px;font-weight:600;margin:14px 0 6px;color:var(--a-text)}
.ax-form input,.ax-form textarea,.ax-form select{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:8px;border:1px solid var(--a-line);background:var(--a-card);color:var(--a-text);font:inherit}
.ax-form input:focus,.ax-form textarea:focus,.ax-form select:focus{outline:2px solid var(--a-brand);outline-offset:1px;border-color:transparent}
.ax-form textarea{min-height:120px;resize:vertical}.ax-form .hint{font-size:12.5px;color:var(--a-muted);margin-top:6px}
.ax-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 20px;border-radius:8px;border:1px solid transparent;font:600 15px/1.2 inherit;cursor:pointer;text-decoration:none;background:var(--a-brand2);color:#fff!important;transition:filter .2s}
.ax-btn:hover{filter:brightness(1.08)}.ax-btn[disabled]{opacity:.6;cursor:wait}
.ax-btn.ghost{background:transparent;color:var(--a-text)!important;border-color:var(--a-line)}.ax-btn.ghost:hover{background:var(--a-soft)}
.ax-btn.green{background:var(--a-green)}.ax-btn.danger{background:transparent;color:var(--a-red)!important;border-color:var(--a-line)}
.ax-btn.block{width:100%;margin-top:18px}
.ax-alt{display:flex;align-items:center;gap:12px;margin:18px 0;color:var(--a-muted);font-size:13px}.ax-alt:before,.ax-alt:after{content:"";flex:1;height:1px;background:var(--a-line)}
.ax-google{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:12px;border-radius:8px;border:1px solid var(--a-line);background:#fff;color:#1f1f1f!important;font-weight:600;text-decoration:none}
.ax-links{margin-top:18px;font-size:14px;color:var(--a-muted);text-align:center}.ax-links a{font-weight:600}
.ax-msg{border-radius:8px;padding:12px 14px;margin:14px 0 0;font-size:14px}.ax-msg.err{background:var(--a-red-bg);color:var(--a-red)}.ax-msg.ok{background:var(--a-green-bg);color:var(--a-green)}
.ax-trust{display:flex;gap:10px;align-items:flex-start;margin-top:18px;padding:12px 14px;border-radius:8px;background:var(--a-soft);font-size:13px;color:var(--a-muted)}.ax-trust b{color:var(--a-text)}
.ax-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:22px}
.ax-eyebrow{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--a-muted);margin-bottom:6px}
.ax-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:22px}@media(max-width:760px){.ax-stats{grid-template-columns:repeat(2,1fr)}}
.ax-stat{background:var(--a-card);border:1px solid var(--a-line);border-radius:12px;padding:16px;cursor:pointer;text-align:left;font:inherit;color:inherit}.ax-stat b{display:block;font-size:26px;color:var(--a-text)}.ax-stat span{color:var(--a-muted);font-size:13px}
.ax-tabs{display:flex;gap:4px;border-bottom:1px solid var(--a-line);margin:0 0 20px;overflow-x:auto}
.ax-tabs button{background:none;border:0;border-bottom:3px solid transparent;padding:12px 14px;color:var(--a-muted);font:600 14.5px/1 inherit;cursor:pointer;white-space:nowrap}
.ax-tabs button[aria-selected=true]{color:var(--a-text);border-bottom-color:var(--a-brand)}
.ax-tabs .cnt{display:inline-block;min-width:18px;padding:1px 6px;margin-left:6px;border-radius:999px;background:var(--a-red);color:#fff;font-size:11px}
.ax-chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}.ax-chips button{padding:7px 14px;border-radius:999px;border:1px solid var(--a-line);background:var(--a-card);color:var(--a-text);font:500 13.5px/1 inherit;cursor:pointer}
.ax-chips button[aria-pressed=true]{background:var(--a-text);color:var(--a-card);border-color:var(--a-text)}
.ax-table{width:100%;border-collapse:separate;border-spacing:0;background:var(--a-card);border:1px solid var(--a-line);border-radius:12px;overflow:hidden}
.ax-table th{text-align:left;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--a-muted);padding:12px 16px;background:var(--a-card2);border-bottom:1px solid var(--a-line)}
.ax-table td{padding:14px 16px;border-bottom:1px solid var(--a-line);vertical-align:middle}.ax-table tr:last-child td{border-bottom:0}.ax-table tr[data-href]{cursor:pointer}.ax-table tr[data-href]:hover td{background:var(--a-soft)}
.ax-table td b{display:block;color:var(--a-text)}.ax-table td small{color:var(--a-muted)}
@media(max-width:700px){.ax-table thead{display:none}.ax-table,.ax-table tbody,.ax-table tr,.ax-table td{display:block;width:100%;box-sizing:border-box}.ax-table tr{border-bottom:1px solid var(--a-line)}.ax-table td{border:0;padding:6px 16px}.ax-table td:first-child{padding-top:14px}.ax-table td:last-child{padding-bottom:14px}.ax-table td[data-l]:before{content:attr(data-l) ": ";color:var(--a-muted);font-size:13px}}
.ax-pill{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12.5px;font-weight:700;white-space:nowrap;background:var(--a-grey-bg);color:var(--a-muted)}
.ax-pill.active,.ax-pill.in_progress{background:rgba(99,102,241,.15);color:var(--a-brand)}.ax-pill.offer,.ax-pill.awaiting_payment,.ax-pill.requirements{background:var(--a-amber-bg);color:var(--a-amber)}
.ax-pill.delivered,.ax-pill.completed{background:var(--a-green-bg);color:var(--a-green)}.ax-pill.late,.ax-pill.requested{background:var(--a-red-bg);color:var(--a-red)}
.ax-list{display:grid;gap:10px}.ax-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-radius:10px;border:1px solid var(--a-line);background:var(--a-card);color:inherit!important;text-decoration:none}
a.ax-row:hover{background:var(--a-soft)}.ax-row b{display:block;color:var(--a-text)}.ax-row small{color:var(--a-muted)}.ax-row.unread{border-left:4px solid var(--a-brand)}
.ax-empty{color:var(--a-muted);padding:28px;text-align:center;border:1px dashed var(--a-line);border-radius:12px}
.ax-banner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-radius:10px;background:var(--a-amber-bg);color:var(--a-text);margin-bottom:18px;font-size:14.5px}
.ax-pkgs{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.ax-pkg{display:flex;flex-direction:column;background:var(--a-card);border:1px solid var(--a-line);border-radius:12px;padding:20px}.ax-pkg.pick{border-color:var(--a-brand);box-shadow:0 0 0 3px rgba(99,102,241,.2)}
.ax-pkg b{font-size:17px;color:var(--a-text)}.ax-pkg .amt{font-size:26px;font-weight:800;margin:8px 0 2px;color:var(--a-text)}.ax-pkg small{color:var(--a-muted);margin-bottom:14px}.ax-pkg .ax-btn{margin-top:auto}
.ax-two{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:760px){.ax-two{grid-template-columns:1fr}.ax-wrap{padding-top:100px}}
.ax-steps{display:flex;gap:6px;margin:6px 0 22px}.ax-steps span{flex:1;font-size:12px;text-align:center;padding:9px 4px;border-radius:8px;background:var(--a-grey-bg);color:var(--a-muted);font-weight:600}
.ax-steps span.done{background:var(--a-green-bg);color:var(--a-green)}.ax-steps span.now{background:var(--a-brand2);color:#fff}@media(max-width:600px){.ax-steps span{font-size:10.5px}}
.ax-grid{display:grid;grid-template-columns:1.65fr 1fr;gap:20px;align-items:start}@media(max-width:900px){.ax-grid{grid-template-columns:1fr}}
.ax-grid>div>.ax-card+.ax-card,.ax-grid>aside>.ax-card+.ax-card{margin-top:16px}
.ax-time{list-style:none;margin:0;padding:0}.ax-time li{position:relative;padding:0 0 20px 26px;border-left:2px solid var(--a-line);margin-left:8px}.ax-time li:last-child{border-left-color:transparent}
.ax-time li:before{content:"";position:absolute;left:-8px;top:2px;width:14px;height:14px;border-radius:50%;background:var(--a-card);border:3px solid var(--a-brand)}
.ax-time li.staff:before{border-color:var(--a-green)}.ax-time li.system:before{border-color:var(--a-muted)}
.ax-time time{display:block;font-size:12px;color:var(--a-muted)}.ax-time p{margin:4px 0 0;white-space:pre-wrap;font-size:14.5px;color:var(--a-text)}
.ax-facts{display:grid;gap:12px;font-size:14.5px}.ax-facts div{display:flex;justify-content:space-between;gap:10px}.ax-facts span{color:var(--a-muted)}.ax-facts b{color:var(--a-text);text-align:right}
.ax-legal h2{margin-top:30px}.ax-legal p,.ax-legal li{color:var(--a-muted);line-height:1.7}.ax-legal li{margin:6px 0}
.ax-q{border:0;padding:0;margin:18px 0 0}.ax-q legend{font-size:14.5px;font-weight:600;color:var(--a-text);margin-bottom:8px;padding:0}.ax-q legend i{color:var(--a-red);font-style:normal}
.ax-opt{display:flex;gap:10px;align-items:center;padding:10px 12px;border:1px solid var(--a-line);border-radius:8px;margin-top:8px;cursor:pointer;font-size:14.5px;color:var(--a-text)}.ax-opt input{width:auto;margin:0}.ax-opt:has(input:checked){border-color:var(--a-brand);background:rgba(99,102,241,.08)}
.ax-files{display:grid;gap:8px;margin-top:12px}.ax-files a{display:flex;justify-content:space-between;gap:10px;padding:12px 14px;border:1px solid var(--a-line);border-radius:8px;text-decoration:none;color:var(--a-text)!important;font-weight:600}.ax-files a small{color:var(--a-muted);font-weight:400}
.ax-modal{position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:20px}.ax-modal>div{max-width:440px;width:100%;text-align:center}
.ax-stars{display:flex;justify-content:center;gap:6px;margin:16px 0}.ax-stars a{font-size:44px;line-height:1;color:#f5b301;text-decoration:none;transition:transform .12s}.ax-stars a:hover{transform:scale(1.15)}
.ax-pw{position:relative}.ax-pw input{padding-right:64px!important}.ax-pw button{position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;color:var(--a-brand);font:600 13px/1 inherit;cursor:pointer;padding:10px 8px}
.ax-btn:active{transform:scale(.98)}
.ax-note{border-left:4px solid var(--a-amber);background:var(--a-amber-bg);padding:12px 16px;border-radius:6px;color:var(--a-text);font-size:14px;margin:0 0 20px}
</style>`;

// small helpers every page uses (inline, like pay.html)
const LIB = `var api=function(op,body){return fetch('/api/account'+(body?'':'?op='+op),body?{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(Object.assign({op:op},body))}:{credentials:'same-origin'}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){j._status=r.status;return j})})};
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var msg=function(el,text,ok){el.textContent=text||'';el.className='ax-msg '+(ok?'ok':'err');el.hidden=!text};
var when=function(s,dateOnly){if(!s)return'';var d=new Date(String(s).replace(' ','T')+(/Z|[+-]\\d\\d:?\\d\\d$/.test(s)?'':'Z'));return isNaN(d)?s:d.toLocaleString(undefined,dateOnly?{day:'numeric',month:'short',year:'numeric'}:{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})};
var qs=new URLSearchParams(location.search);
var nextUrl=function(){var n=qs.get('next')||'';return /^\\/[A-Za-z0-9\\/_\\-?=&.#]*$/.test(n)&&n.indexOf('//')!==0?n:'/account'};
var busy=function(btn,on,label){if(!btn)return;if(on){btn.dataset.l=btn.textContent;btn.textContent=label||'Please wait...';btn.disabled=true}else{btn.textContent=btn.dataset.l||btn.textContent;btn.disabled=false}};
var pwToggle=function(){document.querySelectorAll('input[type=password]').forEach(function(i){if(i.parentNode.classList.contains('ax-pw'))return;var w=document.createElement('div');w.className='ax-pw';i.parentNode.insertBefore(w,i);w.appendChild(i);var b=document.createElement('button');b.type='button';b.textContent='Show';b.setAttribute('aria-label','Show password');b.addEventListener('click',function(){var on=i.type==='password';i.type=on?'text':'password';b.textContent=on?'Hide':'Show';b.setAttribute('aria-label',on?'Hide password':'Show password');i.focus()});w.appendChild(b)})};pwToggle();
var cache={get:function(k){try{var v=JSON.parse(sessionStorage.getItem('cs_'+k)||'null');return v&&Date.now()-v.t<600000?v.d:null}catch(e){return null}},set:function(k,d){try{sessionStorage.setItem('cs_'+k,JSON.stringify({t:Date.now(),d:d}))}catch(e){}},clear:function(){try{Object.keys(sessionStorage).forEach(function(x){if(x.indexOf('cs_')===0)sessionStorage.removeItem(x)})}catch(e){}}};
var idle=function(){var a=document.activeElement;return!(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))&&document.visibilityState==='visible'};
var pill=function(o){var cls=o.late?'late':o.status,label=o.late?'Late':o.status_label;return'<span class="ax-pill '+esc(cls)+'">'+esc(label)+'</span>'+(o.refund_status==='requested'?' <span class="ax-pill requested">Cancellation asked</span>':'')};`;
const GOOGLE_SVG = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
const SHIELD = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="flex:none;margin-top:1px;color:var(--a-green)"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>';
const googleBlock = (label) => `<div id="gWrap" hidden><a class="ax-google" id="gBtn" href="/api/account?op=google">${GOOGLE_SVG}${esc(label)}</a><div class="ax-alt">or use your email</div></div>`;
const googleJs = `api('config').then(function(c){if(c&&c.google){$('gWrap').hidden=false;$('gBtn').href='/api/account?op=google&next='+encodeURIComponent(nextUrl())}});`;
const trust = `<div class="ax-trust">${SHIELD}<span><b>Protected by our buyer protection.</b> Pay securely, cancel before work starts for a full refund, and get help if something goes wrong. <a href="/buyer-protection">How it works</a></span></div>`;
const page = (inner, js) => `<main id="main"><div class="ax">${CSS}${inner}</div><script>(function(){${LIB}${js}})();</script></main>`;
// ---------------------------------------------------------------- the past-work slideshow beside sign-in and sign-up
// (the FYTR HUB / Killer Pool pattern). Real client work only, captions from the case studies; demos and concepts are left out.
const WORK = [
  ['fytrhub', 'FYTR HUB', 'Full-stack platform \u00b7 Sports & events, UK', 'Fans find boxing, MMA and Muay Thai nights across the UK.', 'fytr-hub-fight-night-platform'],
  ['killerpool', 'Killer Pool UK', 'Full-stack platform \u00b7 Pubs & entertainment, UK', 'Pubs and clubs run killer pool nights on their own TV.', 'killer-pool-uk-pub-game-platform'],
  ['killerpool-dashboard', 'Killer Pool UK', 'Staff dashboard', 'The control panel behind every Killer Pool night.', 'killer-pool-uk-pub-game-platform'],
  ['lumea-glow', 'Lumea Glow', 'Business website \u00b7 Skin clinic, Sydney', 'A website for a nurse-led skin clinic.', 'lumea-glow-skin-clinic-website'],
  ['fv-8fa46884', 'Helen May Coaching', 'Coaching platform', 'A premium platform for a personal-development coach.', 'helen-may-coaching-platform'],
  ['makers', 'Makers Marketplace', 'Multi-vendor marketplace \u00b7 our demo build', 'Shoppers buy from many independent makers in one store.', 'makers-multi-vendor-marketplace']
];
const SHOW_CSS = `<style>
.ax-split{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:28px;max-width:1280px;margin:0 auto;padding:104px 20px 48px;min-height:100vh;box-sizing:border-box;align-items:stretch}
.ax-split .ax-auth{padding:24px 0;margin:auto;width:100%}
.ax-show{position:sticky;top:104px;align-self:start;height:calc(100vh - 140px);min-height:540px;max-height:860px;overflow:hidden;border-radius:20px;background:radial-gradient(120% 90% at 20% 0%,#2a2470 0%,#0d0d1a 55%,#07070c 100%);color:#fff;isolation:isolate}
.ax-show:before{content:"";position:absolute;inset:0;background:radial-gradient(60% 50% at 85% 85%,rgba(42,167,159,.28),transparent 70%);z-index:-1}
.ax-slide{position:absolute;inset:0;display:flex;flex-direction:column;gap:26px;padding:40px 40px 64px;opacity:0;transition:opacity .9s ease;pointer-events:none}
.ax-slide.on{opacity:1;pointer-events:auto}
.ax-frame{position:relative;flex:none;border-radius:12px;overflow:hidden;background:#111;box-shadow:0 40px 80px -30px rgba(0,0,0,.8),0 0 0 1px rgba(255,255,255,.08);transform:translateY(14px) scale(.98);transition:transform 6s ease}
.ax-slide.on .ax-frame{transform:translateY(0) scale(1)}
.ax-frame i{display:flex;gap:6px;padding:10px 12px;background:#1b1b22}.ax-frame i b{width:9px;height:9px;border-radius:50%;background:#3a3a44}.ax-frame i b:first-child{background:#ff5f57}.ax-frame i b:nth-child(2){background:#febc2e}.ax-frame i b:nth-child(3){background:#28c840}
.ax-frame img{display:block;width:100%;height:auto;max-height:40vh;object-fit:cover;object-position:top}
.ax-cap{position:relative;margin-top:auto;max-width:460px;text-shadow:0 2px 20px rgba(0,0,0,.6)}
.ax-cap small{display:block;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#a5b4fc;margin-bottom:10px}
.ax-cap strong{display:block;font-size:clamp(28px,3.2vw,42px);line-height:1.05;font-weight:800;letter-spacing:-.02em}
.ax-cap p{margin:10px 0 0;color:#d4d4dc;font-size:15.5px}.ax-cap a{display:inline-block;margin-top:12px;color:#fff!important;font-weight:600;font-size:14px;text-decoration:underline;text-underline-offset:4px}
.ax-bars{position:absolute;left:40px;right:40px;bottom:30px;display:flex;gap:8px}
.ax-bars button{flex:1;height:4px;border:0;padding:0;border-radius:4px;background:rgba(255,255,255,.22);cursor:pointer;overflow:hidden;position:relative}
.ax-bars button span{position:absolute;inset:0;width:0;background:#818cf8}
.ax-bars button.done span{width:100%}.ax-bars button.on span{animation:axfill var(--d,6s) linear forwards}
.ax-show:hover .ax-bars button.on span,.ax-show.paused .ax-bars button.on span{animation-play-state:paused}
@keyframes axfill{to{width:100%}}
.ax-brand{position:absolute;top:18px;right:22px;z-index:2;font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.6)}
@media(max-width:900px){.ax-split{grid-template-columns:1fr;padding-top:90px;min-height:0}.ax-show{order:2;position:relative;top:0;height:auto;min-height:470px}.ax-slide{padding:24px 24px 70px;gap:20px}.ax-frame img{max-height:30vh}.ax-bars{left:24px;right:24px}}
@media(prefers-reduced-motion:reduce){.ax-slide,.ax-frame{transition:none}.ax-bars button.on span{animation:none;width:100%}}
</style>`;
const showcase = '<aside class="ax-show" aria-label="Recent work by CleverStack" aria-roledescription="carousel"><span class="ax-brand">Our work</span>' +
  WORK.map(([img, name, kind, line, page], i) => `<div class="ax-slide${i ? '' : ' on'}" aria-hidden="${i ? 'true' : 'false'}"><div class="ax-frame"><i><b></b><b></b><b></b></i><img src="/images/portfolio/${img}-1200.webp" alt="${esc(name)}: ${esc(kind)}" width="1200" height="800"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></div><div class="ax-cap"><small>${esc(kind)}</small><strong>${esc(name)}</strong><p>${esc(line)}</p><a href="/work/${page}"${i ? ' tabindex="-1"' : ''}>See the case study</a></div></div>`).join('') +
  '<div class="ax-bars">' + WORK.map((w, i) => `<button type="button" aria-label="Show ${esc(w[1])}"${i ? '' : ' class="on"'}><span></span></button>`).join('') + '</div></aside>';
// slideshow: 6 s a slide, pauses on hover and when the tab is hidden, the bars jump to a slide; no autoplay for reduced motion
const showJs = `(function(){var box=document.querySelector('.ax-show');if(!box)return;var sl=box.querySelectorAll('.ax-slide'),bars=box.querySelectorAll('.ax-bars button'),i=0,t=null,still=matchMedia('(prefers-reduced-motion: reduce)').matches,D=6000;
function go(n){sl[i].classList.remove('on');sl[i].setAttribute('aria-hidden','true');sl[i].querySelector('a').tabIndex=-1;i=(n+sl.length)%sl.length;sl[i].classList.add('on');sl[i].setAttribute('aria-hidden','false');sl[i].querySelector('a').tabIndex=0;
bars.forEach(function(b,k){b.classList.remove('on');b.classList.toggle('done',k<i);void b.offsetWidth});bars[i].classList.add('on');plan()}
function plan(){clearTimeout(t);if(!still&&!box.matches(':hover')&&!document.hidden)t=setTimeout(function(){go(i+1)},D)}
bars.forEach(function(b,k){b.addEventListener('click',function(){go(k)})});box.addEventListener('mouseleave',plan);box.addEventListener('mouseenter',function(){clearTimeout(t)});
document.addEventListener('visibilitychange',plan);plan()})();`;
const split = (form) => `${SHOW_CSS}<div class="ax-split">${showcase}${form}</div>`;
const authErr = `function fail(b,r){busy(b,false);msg($('m'),(r&&r.error)||'Something went wrong. Please try again.')}`;

// ---------------------------------------------------------------- /login
build('login.html', { title: 'Sign in | CleverStack', crumb: 'Sign in', desc: 'Sign in to your CleverStack account to follow your orders, messages, payments and project history.',
  main: page(split(`<div class="ax-auth"><div class="ax-card"><h1>Welcome back</h1><p class="sub">Sign in to follow your orders, messages and payments.</p>
${googleBlock('Continue with Google')}
<form class="ax-form" id="f" novalidate><label for="email">Email</label><input id="email" type="email" autocomplete="email" required>
<label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required>
<div id="m" class="ax-msg" hidden role="alert"></div><button type="submit" class="ax-btn block">Sign in</button></form>
<p class="ax-links"><a href="/forgot-password">Forgot your password?</a></p><p class="ax-links">New to CleverStack? <a href="/signup" id="toSignup">Join for free</a></p></div></div>`),
  `${showJs}${authErr}${googleJs}try{if(JSON.parse(localStorage.getItem('cleverstack_chat_pending')||'null'))msg($('m'),'Sign in and your message to Henry is sent straight away.',true)}catch(e){}if(qs.get('error'))msg($('m'),qs.get('error'));$('toSignup').href='/signup'+(qs.get('next')?'?next='+encodeURIComponent(nextUrl()):'');
api('me').then(function(r){if(r._status===200)location.replace(nextUrl())});
$('f').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');msg($('m'),'');busy(b,true,'Signing in...');
api('login',{email:$('email').value,password:$('password').value}).then(function(r){if(r._status===200)location.href=nextUrl();else fail(b,r)}).catch(function(){fail(b,{error:'Check your connection and try again.'})})});`) });

// ---------------------------------------------------------------- /signup
build('signup.html', { title: 'Join CleverStack | Create your free account', crumb: 'Join', desc: 'Create a free CleverStack account to order a package, accept custom offers and track your project from start to finish.',
  main: page(split(`<div class="ax-auth"><div class="ax-card"><h1>Join CleverStack</h1><p class="sub">Free account. Order a package or accept a custom offer, then follow every step of your project in one place.</p>
${googleBlock('Sign up with Google')}
<form class="ax-form" id="f" novalidate><label for="name">Your name</label><input id="name" type="text" autocomplete="name" required>
<label for="email">Email</label><input id="email" type="email" autocomplete="email" required>
<label for="password">Password</label><input id="password" type="password" autocomplete="new-password" minlength="10" required><div class="hint">At least 10 characters, with letters and at least one number.</div>
<label for="company">Company <span class="muted" style="font-weight:400">(optional)</span></label><input id="company" type="text" autocomplete="organization">
<label for="country">Country <span class="muted" style="font-weight:400">(optional)</span></label><input id="country" type="text" autocomplete="country-name">
<label style="display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:13.5px;color:var(--a-muted)"><input id="nomk" type="checkbox" style="width:auto;margin-top:3px"> No tips or offers by email, please. (Order emails still come.)</label><div id="m" class="ax-msg" hidden role="alert"></div><button type="submit" class="ax-btn block">Create my account</button>
<p class="hint" style="margin-top:12px">By joining you agree to our <a href="/terms">terms</a>, <a href="/privacy">privacy policy</a> and <a href="/buyer-protection">buyer protection</a>.</p></form>
${trust}<p class="ax-links">Already have an account? <a href="/login" id="toLogin">Sign in</a></p></div></div>`),
  `${showJs}${authErr}${googleJs}try{if(JSON.parse(localStorage.getItem('cleverstack_chat_pending')||'null'))msg($('m'),'Create your free account and your message to Henry is sent straight away.',true)}catch(e){}$('toLogin').href='/login'+(qs.get('next')?'?next='+encodeURIComponent(nextUrl()):'');if(qs.get('email'))$('email').value=qs.get('email');
$('f').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');msg($('m'),'');busy(b,true,'Creating your account...');
api('signup',{name:$('name').value,email:$('email').value,password:$('password').value,company:$('company').value,country:$('country').value,no_marketing:$('nomk').checked}).then(function(r){if(r._status===200)location.href=nextUrl();else fail(b,r)}).catch(function(){fail(b,{error:'Check your connection and try again.'})})});`) });

// ---------------------------------------------------------------- /forgot-password and /reset-password
build('forgot-password.html', { title: 'Reset your password | CleverStack', crumb: 'Reset password', desc: 'Forgot your CleverStack password? Enter your email and we will send you a link to choose a new one.',
  main: page(`<div class="ax-auth"><div class="ax-card"><h1>Forgot your password?</h1><p class="sub">Enter your email and we will send you a link to choose a new one.</p>
<form class="ax-form" id="f" novalidate><label for="email">Email</label><input id="email" type="email" autocomplete="email" required>
<div id="m" class="ax-msg" hidden role="status"></div><button type="submit" class="ax-btn block">Send reset link</button></form>
<p class="ax-links"><a href="/login">Back to sign in</a></p></div></div>`,
  `$('f').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');busy(b,true,'Sending...');
api('forgot',{email:$('email').value}).then(function(r){busy(b,false);if(r._status===200)msg($('m'),r.message,true);else msg($('m'),r.error||'Something went wrong. Please try again.')}).catch(function(){busy(b,false);msg($('m'),'Check your connection and try again.')})});`) });

build('reset-password.html', { title: 'Choose a new password | CleverStack', crumb: 'New password', desc: 'Choose a new password for your CleverStack account.',
  main: page(`<div class="ax-auth"><div class="ax-card"><h1>Choose a new password</h1><p class="sub">This signs you out on your other devices.</p>
<form class="ax-form" id="f" novalidate><label for="password">New password</label><input id="password" type="password" autocomplete="new-password" minlength="10" required><div class="hint">At least 10 characters, with letters and at least one number.</div>
<div id="m" class="ax-msg" hidden role="alert"></div><button type="submit" class="ax-btn block">Save new password</button></form>
<p class="ax-links"><a href="/forgot-password">Need a new link?</a></p></div></div>`,
  `${authErr}if(!qs.get('t'))msg($('m'),'This page needs the link from your email. Ask for a new one if it has expired.');
$('f').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');busy(b,true,'Saving...');
api('reset',{token:qs.get('t')||'',password:$('password').value}).then(function(r){if(r._status===200)location.href='/account';else fail(b,r)}).catch(function(){fail(b,{error:'Check your connection and try again.'})})});`) });

// ---------------------------------------------------------------- /account (the buyer dashboard)
build('account.html', { title: 'Your account | CleverStack', crumb: 'Your account', desc: 'Your CleverStack account: orders, custom offers, messages, notifications, payments and activity.',
  main: page(`<div class="ax-wrap"><div id="loading" class="ax-empty">Loading your account...</div><div id="app" hidden>
<div class="ax-head"><div><div class="ax-eyebrow">Your account</div><h1 id="hello">Hello</h1></div><div style="display:flex;gap:10px;flex-wrap:wrap"><a href="/services" class="ax-btn ghost">Browse services</a><button class="ax-btn" type="button" data-go="new">Start a new order</button></div></div>
<div id="verify" class="ax-banner" hidden><span>Please confirm your email. We sent a link to <b id="vEmail"></b>. Until then, past chats, payments and offers sent to this address stay hidden.</span><button class="ax-btn ghost" id="vResend" type="button">Send the link again</button></div>
<div id="top" class="ax-msg" hidden role="status"></div>
<div class="ax-stats"><button class="ax-stat" type="button" data-go="orders" data-chip="active"><b id="sActive">0</b><span>Active orders</span></button><button class="ax-stat" type="button" data-go="orders" data-chip="pay"><b id="sPay">0</b><span>Waiting for you</span></button>
<button class="ax-stat" type="button" data-go="notifications"><b id="sNotes">0</b><span>Unread notifications</span></button><button class="ax-stat" type="button" data-go="orders" data-chip="completed"><b id="sDone">0</b><span>Completed</span></button></div>
<div class="ax-tabs" role="tablist">
<button role="tab" data-tab="orders" aria-selected="true">Orders</button><button role="tab" data-tab="new">New order</button><button role="tab" data-tab="messages">Messages <span class="cnt" id="cMsg" hidden></span></button>
<button role="tab" data-tab="notifications">Notifications <span class="cnt" id="cNote" hidden></span></button><button role="tab" data-tab="payments">Payments</button><button role="tab" data-tab="activity">Activity</button><button role="tab" data-tab="settings">Settings</button></div>
<section data-panel="orders"><div class="ax-chips" id="chips"><button type="button" data-f="active" aria-pressed="true">Active</button><button type="button" data-f="pay" aria-pressed="false">Waiting for you</button><button type="button" data-f="delivered" aria-pressed="false">Delivered</button><button type="button" data-f="completed" aria-pressed="false">Completed</button><button type="button" data-f="cancelled" aria-pressed="false">Cancelled</button><button type="button" data-f="all" aria-pressed="false">All</button></div><div id="orderList"></div></section>
<section data-panel="new" hidden><div id="pickCard" class="ax-card" hidden style="margin-bottom:18px"></div><p class="muted" style="margin-top:0">Choose a fixed-price package and pay securely, or <a href="/contact?chat=1" data-chat-open>tell us about something custom</a> and we will send you an offer here.</p>
<form class="ax-form" style="margin-bottom:18px" onsubmit="return false"><label for="notes">Anything we should know? <span class="muted" style="font-weight:400">(optional)</span></label><textarea id="notes" maxlength="2000" placeholder="Your business, your website address, deadlines..." style="min-height:80px"></textarea></form>
<div class="ax-pkgs" id="pkgs"></div><div id="pkgMsg" class="ax-msg" hidden role="alert"></div>${trust}</section>
<section data-panel="messages" hidden><div class="ax-card" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;margin-bottom:16px"><div><h3 style="margin:0">Talk to the team</h3><p class="muted" style="margin:4px 0 0">Ask a question, or tell us what you need and we will send you a custom offer.</p></div><div style="display:flex;gap:10px;flex-wrap:wrap"><a class="ax-btn" href="/contact?chat=1" data-chat-open>Message us</a><a class="ax-btn ghost" href="/contact?chat=1" data-chat-open data-chat-msg="Hi, I would like a quote for ">Ask for a quote</a></div></div><div class="ax-list" id="chatList"></div></section>
<section data-panel="notifications" hidden><div style="display:flex;justify-content:flex-end;margin-bottom:10px"><button class="ax-btn ghost" type="button" id="readAll">Mark all as read</button></div><div class="ax-list" id="noteList"></div></section>
<section data-panel="payments" hidden><div class="ax-list" id="payList"></div></section>
<section data-panel="activity" hidden><div class="ax-card"><ul class="ax-time" id="actList"></ul></div></section>
<section data-panel="settings" hidden><div class="ax-two">
<form class="ax-card ax-form" id="pf"><h3>Your details</h3><label for="pName">Name</label><input id="pName" required><label for="pCompany">Company</label><input id="pCompany"><label for="pCountry">Country</label><input id="pCountry">
<div id="pm" class="ax-msg" hidden></div><button class="ax-btn block" type="submit">Save details</button></form>
<form class="ax-card ax-form" id="wf"><h3 id="pwTitle">Change password</h3><div id="curWrap"><label for="cur">Current password</label><input id="cur" type="password" autocomplete="current-password"></div>
<label for="nw">New password</label><input id="nw" type="password" autocomplete="new-password"><div class="hint">At least 10 characters, with letters and at least one number.</div>
<div id="wm" class="ax-msg" hidden></div><button class="ax-btn block" type="submit">Save password</button>
<button class="ax-btn ghost block" type="button" id="logout">Sign out</button></form></div>
<form class="ax-card ax-form" id="mf" style="margin-top:16px"><h3>Emails</h3><label style="display:flex;gap:10px;align-items:flex-start;font-weight:400"><input id="mk" type="checkbox" style="width:auto;margin-top:4px"> Send me tips, offers and CleverStack updates</label><p class="hint">Emails about your orders and messages always come, so you never miss a step.</p><div id="mm" class="ax-msg" hidden></div></form>
<p class="muted small" style="margin-top:18px">Email updates go to your inbox for every order change and new message, and the bell at the top of every page shows them too. A CleverStack phone app is coming soon.</p></section>
</div></div>`,
  `var data=null,pkgs=[],filter='active';
var GROUPS={active:['requirements','in_progress','delivered','offer','awaiting_payment'],pay:['offer','awaiting_payment','requirements'],delivered:['delivered'],completed:['completed'],cancelled:['cancelled','declined'],all:null};
function tab(name){document.querySelectorAll('[data-tab]').forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.tab===name))});document.querySelectorAll('[data-panel]').forEach(function(p){p.hidden=p.dataset.panel!==name});if(name==='notifications')seen()}
function setChip(f){filter=f;document.querySelectorAll('#chips [data-f]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.f===f))});orders()}
document.querySelectorAll('[data-tab]').forEach(function(b){b.addEventListener('click',function(){tab(b.dataset.tab);history.replaceState(null,'','#'+b.dataset.tab)})});
document.querySelectorAll('[data-go]').forEach(function(b){b.addEventListener('click',function(e){e.preventDefault();tab(b.dataset.go);if(b.dataset.chip)setChip(b.dataset.chip);history.replaceState(null,'','#'+b.dataset.go)})});
document.querySelectorAll('#chips [data-f]').forEach(function(b){b.addEventListener('click',function(){setChip(b.dataset.f)})});
function row(href,title,sub,right,cls){return(href?'<a class="ax-row '+(cls||'')+'" href="'+esc(href)+'"':'<div class="ax-row '+(cls||'')+'"')+'><div><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></div><div>'+right+'</div>'+(href?'</a>':'</div>')}
function orders(){var g=GROUPS[filter],o=data.orders.filter(function(x){return!g||g.indexOf(x.status)>=0});
var waiting=function(x){return{offer:'Review the offer',awaiting_payment:'Pay to start',requirements:'Send requirements',delivered:'Review the delivery'}[x.status]||''};
$('orderList').innerHTML=o.length?'<table class="ax-table"><thead><tr><th>Order</th><th>Due</th><th>Total</th><th>Status</th></tr></thead><tbody>'+o.map(function(x){return'<tr data-href="/order?id='+x.id+'"><td><b>'+esc(x.title)+'</b><small>'+esc(x.number)+(waiting(x)?' \\u00b7 <span style="color:var(--a-amber)">'+esc(waiting(x))+'</span>':'')+'</small></td><td data-l="Due">'+esc(x.due_at?when(x.due_at,1):'\\u2014')+'</td><td data-l="Total"><b>'+esc(x.amount)+'</b></td><td>'+pill(x)+'</td></tr>'}).join('')+'</tbody></table>'
:'<div class="ax-empty">'+(data.orders.length?'No orders here.':'No orders yet. <a href="#new" data-go2="new">Start your first order</a> or <a href="/services">browse our services</a>.')+'</div>';
document.querySelectorAll('#orderList tr[data-href]').forEach(function(t){t.addEventListener('click',function(){location.href=t.dataset.href})});
document.querySelectorAll('[data-go2]').forEach(function(a){a.onclick=function(e){e.preventDefault();tab(a.dataset.go2)}})}
function counts(){var n=data.unread||0,m=data.chats.reduce(function(s,c){return s+(c.unread||0)},0);$('cNote').textContent=n;$('cNote').hidden=!n;$('cMsg').textContent=m;$('cMsg').hidden=!m;$('sNotes').textContent=n;
$('sActive').textContent=data.orders.filter(function(x){return['requirements','in_progress','delivered'].indexOf(x.status)>=0}).length;$('sPay').textContent=data.orders.filter(function(x){return['offer','awaiting_payment','requirements','delivered'].indexOf(x.status)>=0}).length;$('sDone').textContent=data.orders.filter(function(x){return x.status==='completed'}).length}
function render(){var u=data.user;$('hello').textContent='Hello, '+(u.name||'there').split(' ')[0];$('verify').hidden=u.email_verified;$('vEmail').textContent=u.email;orders();counts();
$('chatList').innerHTML=data.chats.length?data.chats.map(function(c){return row(c.link,c.subject,'Last message '+when(c.last_message_at),c.unread?'<span class="ax-pill in_progress">'+c.unread+' new</span>':'<span class="muted small">Open</span>',c.unread?'unread':'')}).join(''):'<div class="ax-empty">'+(u.email_verified?'No conversations yet. Each order gets its own chat with the team.':'Confirm your email to see your conversations with us.')+'</div>';
$('noteList').innerHTML=data.notifications.length?data.notifications.map(function(x){return row(x.link||'/account',x.title,x.body+' \\u00b7 '+when(x.at),x.read?'':'<span class="ax-pill in_progress">New</span>',x.read?'':'unread')}).join(''):'<div class="ax-empty">Nothing yet. Updates on your orders and messages show up here, in the bell at the top of the page, and in your email.</div>';
$('payList').innerHTML=data.payments.length?data.payments.map(function(p){return row('',p.amount,(p.invoice?p.invoice+' \\u00b7 ':'')+'Ref '+p.reference+' \\u00b7 '+when(p.at),'<span class="ax-pill '+(p.status==='paid'?'completed':'requirements')+'">'+(p.status==='paid'?'Paid':'Being checked')+'</span>')}).join(''):'<div class="ax-empty">'+(u.email_verified?'No payments yet.':'Confirm your email to see your payments.')+'</div>';
$('actList').innerHTML=data.activity.length?data.activity.map(function(a){return'<li class="'+esc(a.actor)+'"><time>'+esc(when(a.at))+(a.order?' \\u00b7 '+esc(a.order):'')+'</time><p>'+esc(a.body)+'</p></li>'}).join(''):'<p class="muted">Nothing yet.</p>';
$('mk').checked=u.marketing!==false;$('pName').value=u.name||'';$('pCompany').value=u.company||'';$('pCountry').value=u.country||'';$('curWrap').hidden=!u.has_password;$('pwTitle').textContent=u.has_password?'Change password':'Add a password'}
function seen(){if(!data||!data.unread)return;api('notifications_read',{ids:'all'}).then(function(r){data.unread=r.unread||0;counts();var b=document.querySelector('.acct-badge');if(b)b.remove()})}
$('readAll').addEventListener('click',function(){api('notifications_read',{ids:'all'}).then(function(){data.unread=0;data.notifications.forEach(function(n){n.read=true});render()})});
function load(){return api('me').then(function(r){if(r._status===200)cache.set('me',r);if(r._status===401){cache.clear();var back=location.pathname+location.search+location.hash;location.replace((qs.get('order')?'/signup':'/login')+'?next='+encodeURIComponent(back));return}if(r._status!==200){$('loading').textContent=r.error||'Your account could not be loaded. Please refresh.';return}data=r;$('loading').hidden=true;$('app').hidden=false;render()})}
function order(key,b){busy(b,true,'Creating your order...');api('order_package',{package:key,notes:$('notes').value}).then(function(r){if(r._status===200)location.href='/order?id='+r.order.id;else{busy(b,false);msg($('pkgMsg'),r.error||'Something went wrong.')}})}
api('config').then(function(c){pkgs=(c&&c.packages)||[];var want=(qs.get('order')||'').replace(/[^a-z]/g,'');
$('pkgs').innerHTML=pkgs.map(function(p){return'<div class="ax-pkg'+(p.key===want?' pick':'')+'"><b>'+esc(p.name)+'</b><div class="amt">'+esc(p.amount)+'</div><small>'+p.revisions+' revision'+(p.revisions===1?'':'s')+' \\u00b7 delivery in about '+p.days+' days</small><button class="ax-btn'+(p.key===want?'':' ghost')+'" data-pkg="'+esc(p.key)+'" type="button">Order '+esc(p.name)+'</button></div>'}).join('');
document.querySelectorAll('[data-pkg]').forEach(function(b){b.addEventListener('click',function(){order(b.dataset.pkg,b)})});
var p=pkgs.find(function(x){return x.key===want});if(p){$('pickCard').hidden=false;$('pickCard').innerHTML='<div class="ax-eyebrow">Your order</div><div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px"><div><h2 style="margin:0">'+esc(p.name)+'</h2><p class="muted" style="margin:6px 0 0">'+esc(p.amount)+' \\u00b7 '+p.revisions+' revision'+(p.revisions===1?'':'s')+' \\u00b7 delivery in about '+p.days+' days after we get your requirements</p></div><button class="ax-btn" type="button" id="pickGo">'+(c&&c.pay_ready?'Continue to payment':'Place my order')+'</button></div>';$('pickGo').addEventListener('click',function(){order(p.key,this)});tab('new')}});
// last copy at once (this tab), fresh data a moment later; refreshes every 30 s while open
var early=!qs.get('verify')&&cache.get('me');if(early){data=early;$('loading').hidden=true;$('app').hidden=false;render()}
setInterval(function(){if(idle())load()},30000);
var v=qs.get('verify');(v?api('verify',{token:v}).then(function(r){history.replaceState(null,'',location.pathname);msg($('top'),r._status===200?'Thank you, your email is confirmed.':(r.error||'That link did not work.'),r._status===200)}):Promise.resolve()).then(load).then(function(){var h=location.hash.slice(1);if(qs.get('order'))tab('new');else if(h&&document.querySelector('[data-tab="'+h+'"]'))tab(h)});
$('vResend').addEventListener('click',function(){var b=this;busy(b,true,'Sending...');api('resend_verify',{}).then(function(r){busy(b,false);msg($('top'),r._status===200?'A new link is on its way. Check your inbox and spam folder.':(r.error||'Please try again later.'),r._status===200)})});
$('pf').addEventListener('submit',function(e){e.preventDefault();api('profile',{name:$('pName').value,company:$('pCompany').value,country:$('pCountry').value}).then(function(r){msg($('pm'),r._status===200?'Saved.':(r.error||'Please try again.'),r._status===200);if(r.user){data.user=r.user;render()}})});
$('wf').addEventListener('submit',function(e){e.preventDefault();api('password',{current:$('cur').value,next:$('nw').value}).then(function(r){msg($('wm'),r._status===200?'Password saved.':(r.error||'Please try again.'),r._status===200);if(r._status===200){$('cur').value='';$('nw').value='';data.user.has_password=true;render()}})});
$('mk').addEventListener('change',function(){api('prefs',{marketing:$('mk').checked}).then(function(r){msg($('mm'),r._status===200?($('mk').checked?'You will get tips and offers.':'No more tips or offers. Order emails still come.'):(r.error||'Please try again.'),r._status===200);if(r.user)data.user=r.user})});
$('logout').addEventListener('click',function(){cache.clear();api('logout',{}).then(function(){location.href='/'})});`) });

// ---------------------------------------------------------------- /order (one order, Fiverr-style)
build('order.html', { title: 'Your order | CleverStack', crumb: 'Your order', desc: 'Follow your CleverStack order: payment, requirements, progress, deliveries, revisions and buyer protection.',
  main: page(`<div class="ax-wrap"><p style="margin:0 0 14px"><a href="/account#orders" class="muted">&larr; All orders</a></p><div id="loading" class="ax-empty">Loading your order...</div>
<div id="app" hidden><div class="ax-head"><div><div class="ax-eyebrow" id="num"></div><h1 id="title"></h1></div><div id="pill"></div></div>
<div class="ax-steps" id="steps"></div>
<div class="ax-grid"><div><div class="ax-card" id="actCard" hidden></div>
<div class="ax-card"><h2>Activity</h2><ul class="ax-time" id="time"></ul></div></div>
<aside><div class="ax-card"><h3>Order details</h3><div class="ax-facts" id="facts"></div><a class="ax-btn ghost block" id="chat" hidden>Message the team</a></div>
<div class="ax-card" id="descCard" hidden><h3>What is included</h3><p id="desc" class="muted" style="white-space:pre-wrap;margin:0;font-size:14.5px"></p></div>
<div class="ax-card" id="reviewCard" hidden><h3>How did we do?</h3><p class="muted" style="margin:0 0 4px">Your review helps other businesses choose with confidence.</p><a class="ax-btn green block" id="reviewBtn">Leave a review</a></div>
<div class="ax-card" id="resCard"><h3>Resolution Centre</h3><div id="resBody"></div></div>
<div class="ax-trust" style="margin-top:16px">${SHIELD}<span><b>Buyer protection.</b> Your payment is handled by our payment provider, you can cancel before work starts for a full refund, and we answer every cancellation request within 2 business days. <a href="/buyer-protection">Read the policy</a></span></div>
</aside></div></div></div>`,
  `var id=qs.get('id'),o=null,payReady=true;var FLOW=[['awaiting_payment','Payment'],['requirements','Requirements'],['in_progress','In progress'],['delivered','Delivered'],['completed','Completed']];
function steps(){var at=FLOW.findIndex(function(f){return f[0]===o.status});$('steps').innerHTML=FLOW.map(function(f,i){return'<span class="'+(at<0?'':i<at?'done':i===at?'now':'')+'">'+f[1]+'</span>'}).join('');$('steps').hidden=['offer','declined','cancelled'].indexOf(o.status)>=0}
function reqForm(){var qsn=o.questions&&o.questions.length?o.questions:null;
if(!qsn)return form('Tell us what you need','Your goals, pages, features, examples you like, links to your logo and content, and any deadline.','Send requirements','requirements');
return'<form class="ax-form" id="af"><h2>Tell us what you need</h2><p class="muted" style="margin:0">The clock starts when we have these answers. Fields marked <span style="color:var(--a-red)">*</span> are needed.'+(chatUrl?' Logos, photos or documents? <a href="'+esc(chatUrl)+'" target="_blank" rel="noopener">Send them in the order chat</a>.':'')+'</p>'+
qsn.map(function(q){var n='q_'+q.id,lab=esc(q.text)+(q.required?' <i>*</i>':'');
if(q.type==='text')return'<label for="'+n+'" style="margin-top:18px">'+lab+'</label><textarea id="'+n+'" data-q="'+esc(q.id)+'" maxlength="4000" style="min-height:90px"></textarea>';
return'<fieldset class="ax-q"><legend>'+lab+(q.type==='multi'?' <span class="muted" style="font-weight:400">(choose all that apply)</span>':'')+'</legend>'+q.options.map(function(op){return'<label class="ax-opt"><input type="'+(q.type==='multi'?'checkbox':'radio')+'" name="'+n+'" data-q="'+esc(q.id)+'" value="'+esc(op)+'"> '+esc(op)+'</label>'}).join('')+'</fieldset>'}).join('')+
'<div id="am" class="ax-msg" hidden></div><button class="ax-btn block" type="submit" data-a="requirements">Send requirements and start</button></form>'}
function answers(){var a={};(o.questions||[]).forEach(function(q){if(q.type==='text'){var t=document.querySelector('[data-q="'+q.id+'"]');a[q.id]=t?t.value:''}else{var v=[].slice.call(document.querySelectorAll('input[data-q="'+q.id+'"]:checked')).map(function(x){return x.value});a[q.id]=q.type==='multi'?v:(v[0]||'')}});return a}
function form(label,ph,btn,action,extra,cls){return'<form class="ax-form" id="af"><h2>'+label+'</h2>'+(extra||'')+'<textarea id="note" maxlength="6000" placeholder="'+esc(ph)+'"></textarea><div id="am" class="ax-msg" hidden></div><button class="ax-btn '+(cls||'')+'" type="submit" data-a="'+action+'" style="margin-top:12px">'+btn+'</button></form>'}
function wire(c){c.querySelectorAll('[data-a]').forEach(function(b){var a=b.dataset.a;var go=function(e){if(e)e.preventDefault();
if(a==='decline'&&!confirm('Decline this offer?'))return;if(a==='withdraw'&&!confirm('Cancel this order? You have not paid, so nothing is charged.'))return;busy(b,true);
if(a==='pay'){api('order_pay',{id:o.id}).then(function(r){if(r.url)location.href=r.url;else{busy(b,false);msg($('am'),r.error||'Please try again.')}});return}
if(a==='cancel_request'){api('cancel_request',{id:o.id,reason:$('reason').value}).then(function(r){if(r._status===200)load();else{busy(b,false);msg($('rm'),r.error||'Please try again.')}});return}
var body={id:o.id,action:a,note:($('note')||{}).value||''};if(a==='requirements'&&o.questions&&o.questions.length)body.answers=answers();
api('order_action',body).then(function(r){if(r._status===200){cache.set('order'+id,r);render(r);window.scrollTo({top:0,behavior:'smooth'})}else{busy(b,false);msg($('am')||$('rm'),r.error||'Please try again.')}})};
if(b.type==='submit')b.closest('form').addEventListener('submit',go);else b.addEventListener('click',go)})}
function act(){var c=$('actCard'),h='';
if(o.status==='offer')h='<h2>You have a custom offer</h2><p class="muted" style="margin:0 0 6px">'+esc(o.amount)+', '+o.revisions_allowed+' revision'+(o.revisions_allowed===1?'':'s')+', delivery in about '+o.delivery_days+' days after we receive your requirements.</p><div id="am" class="ax-msg" hidden></div><div class="ax-two" style="margin-top:14px"><button class="ax-btn" data-a="accept" type="button">Accept offer</button><button class="ax-btn ghost" data-a="decline" type="button">Decline</button></div>';
else if(o.status==='awaiting_payment'&&!payReady)h='<h2>Your order is placed</h2><p class="muted" style="margin:0">'+esc(o.amount)+'. Card payments on the site open soon. We have your order and will email you a secure payment link or our bank details within 1 business day. Your order is saved here, and work starts as soon as the payment arrives.</p><a class="ax-btn ghost block" href="/contact?chat=1" data-chat-open>Message the team</a>';
else if(o.status==='awaiting_payment')h='<h2>Pay to start your order</h2><p class="muted" style="margin:0">'+esc(o.amount)+' by card on our payment provider\\'s secure checkout. We never see or store your card details. Your order is saved, so you can come back and pay any time.</p><div id="am" class="ax-msg" hidden></div><button class="ax-btn block" data-a="pay" type="button">Pay '+esc(o.amount)+'</button>';
else if(o.status==='requirements')h=reqForm();
else if(o.status==='delivered')h=form('Your delivery is ready','Not quite right? Say what you would like changed.','Ask for a revision','revision',files()+'<p class="muted" style="margin:14px 0 10px">Check the delivery files and notes in the activity. Revisions left: '+(o.revisions_allowed-o.revisions_used)+'. If we do not hear from you, the order completes 3 days after delivery.</p><button class="ax-btn green block" data-a="approve" type="button" style="margin:0 0 18px">Approve and complete the order</button>','ghost');
else if(o.status==='in_progress')h='<h2>We are working on it</h2><p class="muted" style="margin:0">'+(o.late?'We are past the expected date. We are sorry: message us for an update, or use the Resolution Centre if you want to cancel.':'Expected by '+esc(when(o.due_at,1))+'. We will post updates here, by email and in the chat.')+'</p>';
c.innerHTML=h;c.hidden=!h;wire(c)}
function files(){var f=o.delivery||[];return f.length?'<div class="ax-files">'+f.map(function(x){return'<a href="/api/account?op=order_file&id='+o.id+'&file='+x.id+'" target="_blank" rel="noopener">'+esc(x.name)+'<small>'+(x.size?Math.max(1,Math.round(x.size/1024))+' KB \u00b7 ':'')+'Download</small></a>'}).join('')+'</div>':''}
// on completion: rate straight away (once per order on this device)
function reviewPrompt(){if(!(o.status==='completed'&&o.review_link))return;try{if(localStorage.getItem('cs_rv_'+o.id))return;localStorage.setItem('cs_rv_'+o.id,'1')}catch(e){}
var m=document.createElement('div');m.className='ax-modal';m.innerHTML='<div class="ax-card"><h2>Your order is complete</h2><p class="muted" style="margin:0">How would you rate working with us?</p><div class="ax-stars">'+[1,2,3,4,5].map(function(n){return'<a href="'+esc(o.review_link)+'&r='+n+'" aria-label="'+n+' star'+(n>1?'s':'')+'">\u2605</a>'}).join('')+'</div><button class="ax-btn ghost" type="button">Later</button></div>';
m.querySelector('button').addEventListener('click',function(){m.remove()});m.addEventListener('click',function(e){if(e.target===m)m.remove()});document.querySelector('.ax').appendChild(m)}
function resolution(){var r=$('resBody'),h='';
if(o.status==='awaiting_payment')h='<p class="muted small" style="margin:0 0 10px">Changed your mind? You have not paid yet, so you can cancel for free.</p><div id="rm" class="ax-msg" hidden></div><button class="ax-btn danger block" data-a="withdraw" type="button" style="margin-top:0">Cancel this order</button>';
else if(['requirements','in_progress','delivered'].indexOf(o.status)>=0){if(o.refund_status==='requested')h='<p style="margin:0"><span class="ax-pill requested">Cancellation asked</span></p><p class="muted small" style="margin:10px 0 0">We will answer within 2 business days. Your reason: '+esc(o.refund_reason)+'</p>';
else h=(o.refund_status==='declined'?'<p class="muted small" style="margin:0 0 10px">We answered your last request in the activity. You can ask again if the problem is still there.</p>':'<p class="muted small" style="margin:0 0 10px">Something wrong? Message the team first. If we cannot fix it, ask to cancel and we will review a refund.</p>')+'<form class="ax-form" onsubmit="return false"><textarea id="reason" maxlength="4000" placeholder="What went wrong?" style="min-height:80px"></textarea><div id="rm" class="ax-msg" hidden></div><button class="ax-btn danger block" data-a="cancel_request" type="button">Ask to cancel the order</button></form>'}
else if(o.status==='cancelled'&&o.refund_status==='approved')h='<p class="muted small" style="margin:0">Cancelled and refunded to your original payment method. Banks usually show it within 5 to 10 business days.</p>';
else h='<p class="muted small" style="margin:0">Questions about this order? <a href="/contact">Contact us</a>.</p>';
r.innerHTML=h;wire(r)}
var chatUrl='';
function render(d){o=d.order;chatUrl=d.chat||'';document.title=o.number+': '+o.title+' | CleverStack';$('num').textContent='Order '+o.number;$('title').textContent=o.title;$('pill').innerHTML=pill(o);steps();act();resolution();
var f=[['Price',o.amount],['Revisions',o.revisions_used+' of '+o.revisions_allowed+' used'],['Delivery','About '+o.delivery_days+' days'],['Ordered',when(o.created_at,1)]];if(o.paid_at)f.push(['Paid',when(o.paid_at,1)]);if(o.due_at&&['requirements','in_progress'].indexOf(o.status)>=0)f.push(['Expected by',when(o.due_at,1)]);if(o.completed_at)f.push(['Completed',when(o.completed_at,1)]);
$('facts').innerHTML=f.map(function(x){return'<div><span>'+x[0]+'</span><b>'+esc(x[1])+'</b></div>'}).join('');$('desc').textContent=o.description||'';$('descCard').hidden=!o.description;
$('chat').hidden=!d.chat;if(d.chat)$('chat').href=d.chat;$('reviewCard').hidden=!(o.status==='completed'&&o.review_link);if(o.review_link)$('reviewBtn').href=o.review_link;
$('time').innerHTML=d.events.slice().reverse().map(function(e){return'<li class="'+esc(e.actor)+'"><time>'+esc(when(e.at))+'</time><p>'+esc(e.body)+'</p></li>'}).join('');
if(o.status==='completed'&&(o.delivery||[]).length){var dc=$('actCard');dc.innerHTML='<h2>Your delivery</h2>'+files();dc.hidden=false}
reviewPrompt();pwToggle()}
// shows the last copy at once (this tab), then the fresh one; refreshes every 20 s while open, so team updates appear by themselves
var sig='';function show(r){var s=JSON.stringify([r.order&&r.order.updated_at,r.order&&r.order.status,(r.events||[]).length]);if(s===sig)return;sig=s;$('loading').hidden=true;$('app').hidden=false;render(r)}
function load(){return api('order&id='+encodeURIComponent(id||'')).then(function(r){if(r._status===401){location.replace('/login?next='+encodeURIComponent(location.pathname+location.search));return}if(r._status!==200){$('loading').textContent=r.error||'This order could not be loaded.';return}cache.set('order'+id,r);show(r)})}
var early=cache.get('order'+id);if(early)show(early);
var dirty=function(){return[].some.call(document.querySelectorAll('#actCard textarea,#resBody textarea'),function(t){return t.value.trim()})||!!document.querySelector('#actCard input:checked')};
setInterval(function(){if(idle()&&!dirty())load()},20000);document.addEventListener('visibilitychange',function(){if(idle()&&!dirty())load()});
var ref=qs.get('ref');
api('config').then(function(c){payReady=!!(c&&c.pay_ready);if(o)act()});
if(ref){$('loading').textContent=qs.get('cancelled')?'Payment cancelled. Loading your order...':'Checking your payment...';fetch('/api/portal?pay=status&ref='+encodeURIComponent(ref),{credentials:'same-origin'}).catch(function(){}).then(function(){history.replaceState(null,'',location.pathname+'?id='+encodeURIComponent(id||''));return load()})}else load();`) });

// ---------------------------------------------------------------- /buyer-protection (terms approved by the owner, 22 Dec 2026)
const BP = [
  ['Pay securely', 'Card payments go through our payment providers (Paystack, Flutterwave or Stripe). We never see or store your card details.'],
  ['Cancel for free before you pay', 'Orders you have not paid for can be cancelled at any time from the order page. Nothing is charged.'],
  ['Full refund before work starts', 'Paid, but changed your mind before we start work? Ask to cancel in the Resolution Centre on your order page and we refund the full amount.'],
  ['If we are late', 'Every order shows its expected date. If we miss it by more than 7 days without agreeing a new date with you, you can cancel for a full refund.'],
  ['If the delivery is not what we agreed', 'Use your revisions first. If we still cannot deliver what the order or offer describes, ask to cancel: we review it within 2 business days and refund in full or in part, depending on what was delivered.'],
  ['After you approve', 'Approving a delivery completes the order, so it can no longer be refunded. If you find a bug we caused, tell us within 30 days and we fix it for free.'],
  ['How refunds are paid', 'Back to the card or account you paid with. Banks usually show the money within 5 to 10 business days.'],
  ['Projects under a signed contract', 'If your project has its own contract or statement of work, the payment and cancellation terms in that contract apply instead.']
];
build('buyer-protection.html', { title: 'Buyer Protection and Refunds | CleverStack', crumb: 'Buyer protection', desc: 'How CleverStack protects your money: secure payments, free cancellation before work starts, refunds if we are late, and help if something goes wrong.',
  main: page(`<div class="ax-wrap ax-legal" style="max-width:820px"><div class="ax-eyebrow">Buyer protection</div><h1>Your money is protected</h1><p class="sub">When you order through your CleverStack account, these promises apply to every order.</p>
<div class="ax-list">${BP.map(([t, p]) => `<div class="ax-card"><h3 style="display:flex;gap:10px;align-items:center">${SHIELD}${esc(t)}</h3><p style="margin:0">${esc(p)}</p></div>`).join('')}</div>
<h2>How to ask for a refund</h2><ol><li>Open the order in <a href="/account#orders">your account</a>.</li><li>In the <b>Resolution Centre</b>, say what went wrong and choose <b>Ask to cancel the order</b>.</li><li>We answer within 2 business days, in the order activity and by email.</li></ol>
<p>Questions? <a href="/contact">Contact us</a> any time.</p></div>`, '') });

// ---------------------------------------------------------------- /admin-orders (team: orders, custom offers, cancellation requests)
// Uses the CRM session (cs_admin cookie from /admin); every action is checked on the server (api/admin.js, lib/staff.js).
build('admin-orders.html', { title: 'Orders (team) | CleverStack', crumb: 'Orders', desc: 'CleverStack team page for client orders and custom offers.',
  main: page(`<div class="ax-wrap"><div class="ax-head"><div><div class="ax-eyebrow">Team</div><h1>Orders</h1></div><div style="display:flex;gap:10px;flex-wrap:wrap"><a href="/admin-packages" class="ax-btn ghost">Packages</a><a href="/admin" class="ax-btn ghost">Back to the CRM</a></div></div>
<div id="auth" class="ax-banner" hidden><span>Sign in to the CRM first, then come back to this page.</span><a class="ax-btn" href="/admin">Open the CRM</a></div>
<div id="app" hidden><div class="ax-grid"><div>
<div class="ax-form" style="display:flex;gap:10px;margin-bottom:14px"><select id="fs" style="max-width:220px"><option value="">All orders</option></select><input id="fq" placeholder="Search email, title or ORD number"></div>
<div class="ax-list" id="list"></div><div class="ax-card" id="detail" hidden style="margin-top:20px"></div>
<div class="ax-card" style="margin-top:20px"><div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between"><h3 style="margin:0">Client accounts <span class="muted small" id="acCount"></span></h3><div class="ax-form" style="flex:1;max-width:320px"><input id="aq" placeholder="Search name, email or company"></div></div>
<p class="hint">Every sign-up is also a lead in the CRM (Leads, and Clients &amp; Contacts). Use "Send a custom offer" with their email to sell to them.</p><div id="accts" style="margin-top:10px"></div></div><div class="ax-card" id="acct" hidden style="margin-top:20px"></div></div>
<aside><form class="ax-card ax-form" id="of"><h3>Send a custom offer</h3><p class="hint" style="margin:0 0 6px">The client gets an email with a link to sign up or sign in and accept it.</p>
<label for="oEmail">Client email</label><input id="oEmail" type="email" required><label for="oTitle">Title</label><input id="oTitle" required placeholder="e.g. Booking web app">
<label for="oDesc">What is included</label><textarea id="oDesc" placeholder="Pages, features, what you will deliver"></textarea>
<div class="ax-two"><div><label for="oAmount">Price</label><input id="oAmount" type="number" min="1" step="0.01" required></div><div><label for="oCur">Currency</label><select id="oCur"><option>USD</option><option>GBP</option><option>EUR</option><option>CAD</option><option>AUD</option><option>NGN</option></select></div></div>
<div class="ax-two"><div><label for="oRev">Revisions</label><input id="oRev" type="number" min="0" max="20" value="2"></div><div><label for="oDays">Delivery days</label><input id="oDays" type="number" min="1" max="365" value="14"></div></div>
<div id="om" class="ax-msg" hidden></div><button class="ax-btn block" type="submit">Send offer</button></form></aside></div></div></div>`,
  `var adm=function(q,body){return fetch('/api/admin'+(body?'':'?'+q),body?{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)}:{credentials:'same-origin'}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){j._status=r.status;return j})})};
var L={offer:'Offer',awaiting_payment:'Awaiting payment',requirements:'Requirements needed',in_progress:'In progress',delivered:'Delivered',completed:'Completed',declined:'Declined',cancelled:'Cancelled'};
function money(o){return o.currency+' '+(o.amount_minor/100).toLocaleString('en-US',{minimumFractionDigits:2})}
function p2(o){return pill({status:o.status,status_label:L[o.status]||o.status,late:o.late,refund_status:o.refund_status})}
function list(){var q='view=orders&status='+encodeURIComponent($('fs').value)+'&q='+encodeURIComponent($('fq').value);adm(q).then(function(r){if(r._status===401||r._status===403){$('auth').hidden=false;$('app').hidden=true;return}$('auth').hidden=true;$('app').hidden=false;
if($('fs').options.length<2)(r.statuses||[]).forEach(function(s){var o=document.createElement('option');o.value=s;o.textContent=L[s]||s;$('fs').appendChild(o)});
$('list').innerHTML=(r.orders||[]).length?r.orders.map(function(o){return'<a class="ax-row'+(o.refund_status==='requested'||o.late?' unread':'')+'" href="#" data-id="'+o.id+'"><div><b>'+esc(o.number+' \\u00b7 '+o.title)+'</b><small>'+esc(o.email+' \\u00b7 '+money(o)+' \\u00b7 '+when(o.created_at,1))+'</small></div><div>'+p2(o)+'</div></a>'}).join(''):'<div class="ax-empty">No orders yet.</div>';
document.querySelectorAll('[data-id]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();show(a.dataset.id)})})})}
var openId=null,openAcct=null;
// one order: everything the team needs, and every action in one place (the client is emailed and notified each time)
function show(id,quiet){openId=id;adm('view=order&id='+id).then(function(r){var o=r.order,d=$('detail');if(!o)return;
var b=function(a,t,cls){return'<button class="ax-btn '+(cls||'')+'" type="button" data-act="'+a+'" style="margin:8px 8px 0 0">'+t+'</button>'};
var live=['completed','declined','cancelled'].indexOf(o.status)<0;
var acts=(o.refund_status==='requested'?b('refund_approve','Approve cancellation and refund','green')+b('refund_decline','Decline with an answer','ghost'):'')+
(o.status==='awaiting_payment'?b('order_mark_paid','Mark as paid','green'):'')+(o.status==='requirements'?b('order_start','Skip requirements and start','ghost'):'')+
(o.status==='in_progress'?b('order_deliver','Deliver'):'')+b('order_update','Post an update','ghost')+(live?b('order_cancel','Cancel order','danger'):'');
var files=(o.delivery||[]).map(function(f){return esc(f.name)}).join(', ');
d.innerHTML='<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px"><div><h3 style="margin:0">'+esc(o.number+': '+o.title)+'</h3><p class="hint" style="margin:6px 0 0">'+
(o.user_id?'<a href="#" data-acct="'+o.user_id+'">'+esc(o.email)+'</a>':esc(o.email))+esc(' \u00b7 '+money(o)+' \u00b7 revisions '+o.revisions_used+'/'+o.revisions_allowed+(o.due_at?' \u00b7 due '+when(o.due_at,1):''))+'</p></div><div>'+p2(o)+'</div></div>'+
(o.conversation_id?'<p style="margin:10px 0 0"><a class="ax-btn ghost" href="/admin#inbox-'+o.conversation_id+'" style="padding:8px 12px;font-size:13.5px">Open the order chat in the Inbox</a></p>':'')+
(o.refund_status==='requested'?'<div class="ax-note" style="margin-top:14px"><b>The client asked to cancel:</b> '+esc(o.refund_reason)+'<br>Approving cancels the order and tells the client the refund is on its way. Issue the refund in the payment provider\\'s dashboard (reference '+esc(o.payment_reference||'none')+').</div>':'')+
(o.requirements?'<div class="ax-card" style="margin-top:14px;padding:16px"><b>Requirements</b><p style="white-space:pre-wrap;font-size:14.5px;margin:8px 0 0">'+esc(o.requirements)+'</p></div>':'')+
(files?'<p class="hint">Delivered files: '+files+'</p>':'')+
'<form class="ax-form" onsubmit="return false" style="margin-top:16px"><h3 style="margin:0">Message the client</h3><p class="hint" style="margin:4px 0 0">A payment link or invoice, a question, anything. It goes to their order chat, their notifications and their email.</p>'+
'<textarea id="cm" placeholder="Hi, here is your secure payment link: ..."></textarea>'+(o.status==='awaiting_payment'?'<button class="ax-btn ghost" type="button" id="tpl" style="margin:8px 8px 0 0">Insert payment details text</button>':'')+'<button class="ax-btn" type="button" id="cmGo" style="margin-top:8px">Send message</button><div id="cmm" class="ax-msg" hidden></div></form>'+
'<form class="ax-form" onsubmit="return false" style="margin-top:20px"><h3 style="margin:0">Order actions</h3><label for="dn">Note to the client (in the email and the activity)</label><textarea id="dn" placeholder="e.g. Your site is live on the staging link below"></textarea>'+
(o.status==='in_progress'?'<label for="df">Delivery files (up to 10, 4 MB each)</label><input id="df" type="file" multiple'+(o.conversation_id?'':' disabled')+'>'+(o.conversation_id?'':'<p class="hint">Files need the order chat: send the client a message first.</p>'):'')+
'<div id="dm" class="ax-msg" hidden></div>'+acts+'</form><h3 style="margin-top:22px">Activity</h3><ul class="ax-time">'+r.events.slice().reverse().map(function(e){return'<li class="'+esc(e.actor)+'"><time>'+esc(when(e.at))+'</time><p>'+esc(e.body)+'</p></li>'}).join('')+'</ul>';
d.hidden=false;if(!quiet)d.scrollIntoView({behavior:'smooth',block:'start'});
d.querySelectorAll('[data-acct]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();showAccount(a.dataset.acct)})});
if($('tpl'))$('tpl').addEventListener('click',function(){$('cm').value='Hi, thank you for your order '+o.number+' ('+money(o)+').\\n\\nHere is how to pay:\\n[payment link, or bank name, account name and account number]\\n\\nAs soon as the payment arrives we will confirm it here, and you can send us your requirements.';$('cm').focus()});
$('cmGo').addEventListener('click',function(){var x=this;if(!$('cm').value.trim())return msg($('cmm'),'Write the message first.');busy(x,true,'Sending...');adm('',{action:'order_message',id:o.id,body:$('cm').value}).then(function(r2){busy(x,false);if(r2._status===200){msg($('cmm'),'Sent'+(r2.emailed?' and emailed.':'. (Email is not set up here, but it is in their chat and notifications.)'),true);$('cm').value='';show(o.id,true)}else msg($('cmm'),r2.error||'Please try again.')})});
d.querySelectorAll('[data-act]').forEach(function(x){x.addEventListener('click',function(){var a=x.dataset.act;if(a==='order_cancel'&&!confirm('Cancel '+o.number+'? The client is emailed and notified.'))return;if(a==='order_mark_paid'&&!confirm('Mark '+o.number+' as paid? Only do this once the money is in the account.'))return;if(a==='refund_approve'&&!confirm('Approve the cancellation of '+o.number+'? Remember to issue the refund in the payment provider.'))return;
busy(x,true);var fin=function(files){adm('',{action:a,id:o.id,note:$('dn').value,files:files||[]}).then(function(r2){busy(x,false);if(r2._status===200){show(o.id,true);list();if(openAcct)showAccount(openAcct,true)}else msg($('dm'),r2.error||'Please try again.')})};
var picked=a==='order_deliver'&&$('df')?[].slice.call($('df').files||[]).slice(0,10):[];if(!picked.length)return fin([]);
var up=[];msg($('dm'),'Uploading '+picked.length+' file'+(picked.length>1?'s':'')+'...',true);
picked.reduce(function(p,f){return p.then(function(){return fetch('/api/admin?action=msg_upload&id='+o.conversation_id+'&name='+encodeURIComponent(f.name)+'&email=0',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/octet-stream'},body:f}).then(function(rr){return rr.json().then(function(j){if(!rr.ok)throw new Error(f.name+': '+(j.error||'upload failed'));up.push(j.file)})})})},Promise.resolve())
.then(function(){fin(up)}).catch(function(err){busy(x,false);msg($('dm'),err.message)})})})})}
// one client: details, orders, chats, activity, notifications and emails, with shortcuts
function showAccount(id,quiet){openAcct=id;adm('view=account&id='+id).then(function(r){if(!r.user)return;var u=r.user,p=$('acct');
p.innerHTML='<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px"><div><h3 style="margin:0">'+esc(u.name||u.email)+'</h3><p class="hint" style="margin:6px 0 0">'+esc(u.email+(u.company?' \u00b7 '+u.company:'')+(u.country?' \u00b7 '+u.country:'')+' \u00b7 joined '+when(u.created_at,1)+(u.last_login?' \u00b7 last seen '+when(u.last_login):''))+'</p></div><div>'+(u.email_verified?'<span class="ax-pill completed">Verified</span>':'<span class="ax-pill requirements">Email not confirmed</span>')+(u.marketing?'':' <span class="ax-pill">No tips</span>')+'</div></div>'+
'<p style="margin:12px 0 0"><button class="ax-btn ghost" type="button" data-offer="'+esc(u.email)+'" style="padding:8px 12px;font-size:13.5px">Send a custom offer</button> <button class="ax-btn ghost" type="button" id="acClose" style="padding:8px 12px;font-size:13.5px">Close</button></p>'+
'<h3 style="margin-top:20px">Orders ('+r.orders.length+')</h3>'+(r.orders.length?'<div class="ax-list">'+r.orders.map(function(o){return'<a class="ax-row" href="#" data-id="'+o.id+'"><div><b>'+esc(o.number+' \u00b7 '+o.title)+'</b><small>'+esc(money(o)+' \u00b7 '+when(o.created_at,1))+'</small></div><div>'+p2(o)+'</div></a>'}).join('')+'</div>':'<p class="muted">No orders yet.</p>')+
'<h3 style="margin-top:20px">Chats ('+r.chats.length+')</h3>'+(r.chats.length?'<div class="ax-list">'+r.chats.map(function(c){return'<a class="ax-row'+(c.unread?' unread':'')+'" href="/admin#inbox-'+c.id+'"><div><b>'+esc(c.subject)+'</b><small>'+esc('Last message '+when(c.last_message_at)+(c.last_sender?' from '+c.last_sender:''))+'</small></div><div>'+(c.unread?'<span class="ax-pill late">'+c.unread+' new</span>':'<span class="muted small">Open</span>')+'</div></a>'}).join('')+'</div>':'<p class="muted">No chats yet.</p>')+
'<div class="ax-two" style="margin-top:20px"><div><h3>Activity</h3><ul class="ax-time">'+(r.activity.length?r.activity.slice(0,30).map(function(a){return'<li class="'+esc(a.actor)+'"><time>'+esc(when(a.at)+(a.order?' \u00b7 '+a.order:''))+'</time><p>'+esc(a.body)+'</p></li>'}).join(''):'<li class="system"><p>Nothing yet.</p></li>')+'</ul></div>'+
'<div><h3>Notifications sent</h3>'+(r.notifications.length?'<div class="ax-list">'+r.notifications.slice(0,12).map(function(n){return'<div class="ax-row"><div><b>'+esc(n.title)+'</b><small>'+esc(when(n.at)+(n.read?' \u00b7 read':' \u00b7 unread'))+'</small></div></div>'}).join('')+'</div>':'<p class="muted">None yet.</p>')+
'<h3 style="margin-top:16px">Reminder emails</h3>'+(r.emails.length?'<p class="hint">'+r.emails.map(function(e){return esc(e.kind.replace(/_/g,' ')+' ('+when(e.at,1)+')')}).join(', ')+'</p>':'<p class="muted">None yet.</p>')+'</div></div>';
p.hidden=false;if(!quiet)p.scrollIntoView({behavior:'smooth',block:'start'});
$('acClose').addEventListener('click',function(){p.hidden=true;openAcct=null});
p.querySelectorAll('[data-id]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();show(a.dataset.id)})});
p.querySelectorAll('[data-offer]').forEach(function(b){b.addEventListener('click',function(){$('oEmail').value=b.dataset.offer;$('oTitle').focus();$('of').scrollIntoView({behavior:'smooth',block:'start'})})})})}
// live: new orders, client actions and messages appear by themselves (every 15 s while this page is open)
var busyTyping=function(){return[].some.call(document.querySelectorAll('#detail textarea,#of input,#of textarea'),function(t){return t.value.trim()})||(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))};
setInterval(function(){if(document.visibilityState!=='visible')return;list();if(!busyTyping()){if(openId)show(openId,true);if(openAcct)showAccount(openAcct,true)}},15000);
function accts(){adm('view=accounts&q='+encodeURIComponent($('aq').value)).then(function(r){var a=r.accounts||[];$('acCount').textContent=a.length?'('+a.length+')':'';
$('accts').innerHTML=a.length?'<table class="ax-table"><thead><tr><th>Client</th><th>Joined</th><th>Orders</th><th>Status</th></tr></thead><tbody>'+a.map(function(u){return'<tr data-acct="'+u.id+'"><td><b>'+esc(u.name||u.email)+'</b><small>'+esc(u.email+(u.company?' \u00b7 '+u.company:'')+(u.country?' \u00b7 '+u.country:''))+'</small></td><td data-l="Joined">'+esc(when(u.created_at,1))+'</td><td data-l="Orders">'+u.orders+(u.paid_usd_minor?' \u00b7 USD '+(u.paid_usd_minor/100).toLocaleString('en-US'):'')+'</td><td>'+(u.verified?'<span class="ax-pill completed">Verified</span>':'<span class="ax-pill requirements">Email not confirmed</span>')+(u.marketing?'':' <span class="ax-pill">No tips</span>')+' <button class="ax-btn ghost" type="button" data-offer="'+esc(u.email)+'" style="padding:6px 10px;font-size:13px">Offer</button></td></tr>'}).join('')+'</tbody></table>':'<div class="ax-empty">No accounts yet.</div>';
document.querySelectorAll('#accts [data-offer]').forEach(function(b){b.addEventListener('click',function(e){e.stopPropagation();$('oEmail').value=b.dataset.offer;$('oTitle').focus();$('of').scrollIntoView({behavior:'smooth',block:'start'})})});
document.querySelectorAll('#accts tr[data-acct]').forEach(function(t){t.style.cursor='pointer';t.addEventListener('click',function(){showAccount(t.dataset.acct)})})})}
var at;$('aq').addEventListener('input',function(){clearTimeout(at);at=setTimeout(accts,300)});
$('fs').addEventListener('change',list);var t;$('fq').addEventListener('input',function(){clearTimeout(t);t=setTimeout(list,300)});
$('of').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');busy(b,true,'Sending...');adm('',{action:'offer_create',email:$('oEmail').value,title:$('oTitle').value,description:$('oDesc').value,amount:$('oAmount').value,currency:$('oCur').value,revisions:$('oRev').value,days:$('oDays').value}).then(function(r){busy(b,false);
if(r._status===200){msg($('om'),'Offer '+r.order.number+' sent'+(r.emailed?' and emailed to the client.':'. The email could not be sent ('+(r.emailError||'email not set up')+'): share the link /order?id='+r.order.id+' with the client.'),true);e.target.reset();list()}else msg($('om'),r.error||'Please try again.')})});
list();accts();`) });

// ---------------------------------------------------------------- /admin-packages (team: packages and requirement questions)
// Owner and admins edit packages like a Fiverr gig. Edits are drafts until "Publish"; then the site and new orders use them.
build('admin-packages.html', { title: 'Packages (team) | CleverStack', crumb: 'Packages', desc: 'CleverStack team page for packages and requirement questions.',
  main: page(`<div class="ax-wrap"><div class="ax-head"><div><div class="ax-eyebrow">Team</div><h1>Packages</h1><p class="sub" style="margin:6px 0 0">Edit a package, then publish it. The pricing pages, the account page and new orders use the published version; orders already placed keep theirs.</p></div><div style="display:flex;gap:10px;flex-wrap:wrap"><a href="/admin-orders" class="ax-btn ghost">Orders</a><a href="/admin" class="ax-btn ghost">Back to the CRM</a></div></div>
<div id="auth" class="ax-banner" hidden><span>Sign in to the CRM first (owner or admin), then come back to this page.</span><a class="ax-btn" href="/admin">Open the CRM</a></div>
<div id="app" hidden><div class="ax-grid" style="grid-template-columns:1fr 1.6fr"><div><div class="ax-list" id="plist"></div><button class="ax-btn ghost block" type="button" id="newPkg">Add a new package</button></div>
<div class="ax-card" id="ed" hidden><form class="ax-form" id="pf" onsubmit="return false"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h2 id="edTitle" style="margin:0">Edit package</h2><span id="edState"></span></div>
<div id="keyWrap" hidden><label for="pk">Short code (used in links, cannot change later)</label><input id="pk" placeholder="e.g. landing" maxlength="30"></div>
<label for="pn">Name</label><input id="pn" maxlength="80">
<div class="ax-two"><div><label for="pp">Price</label><input id="pp" type="number" min="1" step="0.01"></div><div><label for="pc">Currency</label><select id="pc"><option>USD</option><option>GBP</option><option>EUR</option><option>CAD</option></select></div></div>
<div class="ax-two"><div><label for="pr">Revisions</label><input id="pr" type="number" min="0" max="20"></div><div><label for="pd">Delivery days</label><input id="pd" type="number" min="1" max="365"></div></div>
<label for="pde">Description</label><textarea id="pde" maxlength="500" style="min-height:70px"></textarea>
<label for="pfe">What is included (one per line)</label><textarea id="pfe" style="min-height:140px"></textarea>
<h3 style="margin:22px 0 4px">Requirements</h3><p class="hint" style="margin:0">The questions the client answers after paying. The order starts when they send them.</p><div id="qs"></div>
<button class="ax-btn ghost" type="button" id="addQ" style="margin-top:12px">Add a question</button>
<div id="pm" class="ax-msg" hidden></div>
<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:18px"><button class="ax-btn ghost" type="button" id="saveD">Save draft</button><button class="ax-btn green" type="button" id="pub">Publish</button><button class="ax-btn ghost" type="button" id="disc">Discard draft</button><button class="ax-btn danger" type="button" id="hide">Remove from site</button></div>
</form></div></div></div></div>`,
  `var adm=function(q,body){return fetch('/api/admin'+(body?'':'?'+q),body?{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)}:{credentials:'same-origin'}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){j._status=r.status;return j})})};
var P=[],cur=null,isNew=false;
function money(p){return p.currency+' '+(p.amount_minor/100).toLocaleString('en-US',{minimumFractionDigits:2})}
function state(p){return !p.live?'<span class="ax-pill requirements">New, not published</span>':!p.active?'<span class="ax-pill">Removed from site</span>':p.draft?'<span class="ax-pill requirements">Unpublished changes</span>':'<span class="ax-pill completed">Live</span>'}
function draw(){$('plist').innerHTML=P.map(function(p,i){var v=p.draft||p.live;return'<a class="ax-row'+(cur&&cur.key===p.key?' unread':'')+'" href="#" data-k="'+esc(p.key)+'"><div><b>'+esc(v.name)+'</b><small>'+esc(money(v)+' \u00b7 '+v.days+' days \u00b7 '+(v.questions||[]).length+' questions')+'</small></div><div style="display:flex;gap:6px;align-items:center">'+state(p)+'<button class="ax-btn ghost" type="button" data-up="'+esc(p.key)+'" aria-label="Move up" style="padding:4px 9px">\u2191</button><button class="ax-btn ghost" type="button" data-down="'+esc(p.key)+'" aria-label="Move down" style="padding:4px 9px">\u2193</button></div></a>'}).join('');
document.querySelectorAll('[data-k]').forEach(function(a){a.addEventListener('click',function(e){if(e.target.closest('[data-up],[data-down]'))return;e.preventDefault();open(a.dataset.k)})});
document.querySelectorAll('[data-up],[data-down]').forEach(function(b){b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();act(b.dataset.up?'pkg_up':'pkg_down',b.dataset.up||b.dataset.down)})})}
function load(){adm('view=packages').then(function(r){if(r._status===401||r._status===403){$('auth').hidden=false;$('app').hidden=true;return}$('auth').hidden=true;$('app').hidden=false;P=r.packages||[];draw();if(cur)open(cur.key,true)})}
function qRow(q){var w=document.createElement('div');w.className='ax-card';w.style.cssText='padding:14px;margin-top:10px';
w.innerHTML='<label>Question</label><input data-f="text" maxlength="300"><div class="ax-two"><div><label>Answer type</label><select data-f="type"><option value="text">Free text</option><option value="choice">Choose one</option><option value="multi">Choose several</option></select></div><div><label style="display:flex;gap:8px;align-items:center;margin-top:40px;font-weight:400"><input type="checkbox" data-f="required" style="width:auto"> Required</label></div></div><div data-optwrap><label>Answers to choose from (one per line)</label><textarea data-f="options" style="min-height:80px"></textarea></div>'+
'<div style="display:flex;gap:8px;margin-top:10px"><button class="ax-btn ghost" type="button" data-m="up" style="padding:6px 10px">\u2191</button><button class="ax-btn ghost" type="button" data-m="down" style="padding:6px 10px">\u2193</button><button class="ax-btn danger" type="button" data-m="del" style="padding:6px 10px">Delete</button></div>';
w.dataset.id=q.id||'';w.querySelector('[data-f=text]').value=q.text||'';w.querySelector('[data-f=type]').value=q.type||'text';w.querySelector('[data-f=required]').checked=!!q.required;w.querySelector('[data-f=options]').value=(q.options||[]).join('\\n');
var sync=function(){w.querySelector('[data-optwrap]').hidden=w.querySelector('[data-f=type]').value==='text'};sync();w.querySelector('[data-f=type]').addEventListener('change',sync);
w.querySelectorAll('[data-m]').forEach(function(b){b.addEventListener('click',function(){var m=b.dataset.m;if(m==='del'){if(confirm('Delete this question?'))w.remove()}else if(m==='up'&&w.previousElementSibling)w.parentNode.insertBefore(w,w.previousElementSibling);else if(m==='down'&&w.nextElementSibling)w.parentNode.insertBefore(w.nextElementSibling,w)})});
return w}
function open(key,quiet){isNew=false;cur=P.find(function(p){return p.key===key});if(!cur)return;var v=cur.draft||cur.live;fill(v);$('edTitle').textContent='Edit: '+v.name;$('edState').innerHTML=state(cur);$('keyWrap').hidden=true;
$('pub').disabled=!cur.draft;$('disc').hidden=!(cur.draft&&cur.live);$('hide').textContent=cur.active?'Remove from site':'Show on site again';$('hide').hidden=!cur.live;$('ed').hidden=false;draw();if(!quiet)$('ed').scrollIntoView({behavior:'smooth',block:'start'})}
function fill(v){$('pn').value=v.name||'';$('pp').value=v.amount_minor?(v.amount_minor/100):'';$('pc').value=v.currency||'USD';$('pr').value=v.revisions==null?2:v.revisions;$('pd').value=v.days||14;$('pde').value=v.description||'';$('pfe').value=(v.features||[]).join('\\n');
$('qs').innerHTML='';(v.questions||[]).forEach(function(q){$('qs').appendChild(qRow(q))})}
function collect(){return{name:$('pn').value,price:$('pp').value,currency:$('pc').value,revisions:$('pr').value,days:$('pd').value,description:$('pde').value,features:$('pfe').value,
questions:[].map.call($('qs').children,function(w){return{id:w.dataset.id,text:w.querySelector('[data-f=text]').value,type:w.querySelector('[data-f=type]').value,required:w.querySelector('[data-f=required]').checked,options:w.querySelector('[data-f=options]').value}})}}
function act(a,key,extra){return adm('',Object.assign({action:a,key:key},extra||{})).then(function(r){if(r._status===200){P=r.packages||P;return r}msg($('pm'),r.error||'Please try again.');throw new Error(r.error)})}
$('addQ').addEventListener('click',function(){var w=qRow({type:'text'});$('qs').appendChild(w);w.querySelector('input').focus()});
$('saveD').addEventListener('click',function(){var b=this;busy(b,true,'Saving...');var key=isNew?$('pk').value:cur.key;act(isNew?'pkg_create':'pkg_save',key,{package:collect()}).then(function(r){busy(b,false);msg($('pm'),'Draft saved. Publish to make it live.',true);if(isNew){isNew=false;key=(key||'').toLowerCase().replace(/[^a-z0-9-]/g,'')}cur={key:key};load()}).catch(function(){busy(b,false)})});
$('pub').addEventListener('click',function(){if(!confirm('Publish this package? The website and new orders will use it straight away.'))return;var b=this;busy(b,true,'Publishing...');act('pkg_publish',cur.key).then(function(){busy(b,false);msg($('pm'),'Published. It is live on the site (pages update within a minute).',true);load()}).catch(function(){busy(b,false)})});
$('disc').addEventListener('click',function(){if(!confirm('Discard the unpublished changes?'))return;act('pkg_discard',cur.key).then(function(){msg($('pm'),'Draft discarded.',true);load()})});
$('hide').addEventListener('click',function(){var on=!cur.active;if(!on&&!confirm('Remove this package from the site? Orders already placed are not affected.'))return;act(on?'pkg_show':'pkg_hide',cur.key).then(function(){msg($('pm'),on?'Back on the site.':'Removed from the site.',true);load()})});
$('newPkg').addEventListener('click',function(){isNew=true;cur=null;fill({currency:'USD',revisions:2,days:14,questions:[{id:'business',text:'Tell us about your business: what you do and who your customers are.',type:'text',required:true}]});$('edTitle').textContent='New package';$('edState').innerHTML='';$('keyWrap').hidden=false;$('pub').disabled=true;$('disc').hidden=true;$('hide').hidden=true;$('ed').hidden=false;draw();$('pk').focus()});
load();`) });

console.log('built login, signup, forgot-password, reset-password, account, order, buyer-protection, admin-orders, admin-packages');
