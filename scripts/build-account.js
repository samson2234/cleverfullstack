#!/usr/bin/env node
// scripts/build-account.js: builds the client account pages (talk to /api/account, see lib/accounts.js):
//   /login  /signup  /forgot-password  /reset-password  /account  /order
// Layout (head, header, footer, scripts) comes from services.html, like scripts/build-business.js. All pages are
// noindex. Run before apply-redesign.js. Safe to re-run.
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
  h = h.replace(/<body([^>]*)class="([^"]*)"/, (m, a, c) => `<body${a}class="${c.replace(/\bservices-page\b/, 'acct-page')}"`);
  fs.writeFileSync(path.join(ROOT, file), h);
}

// ---------------------------------------------------------------- shared look and helpers
const CSS = `<style>
#main [hidden]{display:none!important}
.acct-empty a{color:var(--indigo,#6366f1);font-weight:600}
.acct-wrap{max-width:1040px;margin:0 auto;padding:120px 20px 80px}
.acct-auth{max-width:440px;margin:0 auto;padding:130px 20px 90px}
.acct-card{background:var(--paper-2,rgba(255,255,255,.04));border:1px solid var(--line,rgba(255,255,255,.1));border-radius:18px;padding:28px}
.acct-auth h1{font-size:30px;margin:0 0 8px}.acct-auth .sub{color:var(--text-muted);margin:0 0 22px;font-size:15px}
.acct-form label{display:block;font-size:14px;font-weight:600;margin:14px 0 6px}
.acct-form input,.acct-form textarea,.acct-form select{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:10px;border:1px solid var(--line,rgba(255,255,255,.16));background:var(--paper,transparent);color:inherit;font:inherit}
.acct-form textarea{min-height:120px;resize:vertical}
.acct-form .hint{font-size:12.5px;color:var(--text-muted);margin-top:6px}
.acct-form button[type=submit],.acct-btn{width:100%;margin-top:20px}
.acct-alt{display:flex;align-items:center;gap:12px;margin:20px 0;color:var(--text-muted);font-size:13px}.acct-alt:before,.acct-alt:after{content:"";flex:1;height:1px;background:var(--line,rgba(255,255,255,.12))}
.acct-google{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:12px;border-radius:10px;border:1px solid var(--line,rgba(255,255,255,.2));background:#fff;color:#1f1f1f;font-weight:600;text-decoration:none}
.acct-links{margin-top:18px;font-size:14px;color:var(--text-muted);text-align:center}.acct-links a{color:var(--indigo,#6366f1);font-weight:600}
.acct-msg{border-radius:10px;padding:12px 14px;margin:14px 0 0;font-size:14px}.acct-msg.err{background:rgba(239,68,68,.12);color:#fca5a5}.acct-msg.ok{background:rgba(16,185,129,.12);color:#6ee7b7}
[data-theme=light] .acct-msg.err{color:#b91c1c}[data-theme=light] .acct-msg.ok{color:#047857}
.acct-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:24px}.acct-head h1{font-size:32px;margin:0}
.acct-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px}.acct-tabs button{padding:9px 16px;border-radius:999px;border:1px solid var(--line,rgba(255,255,255,.14));background:transparent;color:inherit;font:inherit;font-size:14px;cursor:pointer}
.acct-tabs button[aria-selected=true]{background:var(--indigo,#4f46e5);border-color:transparent;color:#fff}
.acct-list{display:grid;gap:12px}
.acct-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-radius:14px;border:1px solid var(--line,rgba(255,255,255,.1));background:var(--paper-2,rgba(255,255,255,.03));color:inherit;text-decoration:none}
a.acct-row:hover{border-color:var(--indigo,#6366f1)}
.acct-row b{display:block;font-size:16px}.acct-row small{color:var(--text-muted)}
.acct-pill{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12.5px;font-weight:600;background:rgba(99,102,241,.16);color:#a5b4fc;white-space:nowrap}
[data-theme=light] .acct-pill{color:#4338ca}
.acct-pill.offer,.acct-pill.awaiting_payment,.acct-pill.requirements,.acct-pill.delivered{background:rgba(245,158,11,.16);color:#fcd34d}[data-theme=light] .acct-pill.offer,[data-theme=light] .acct-pill.awaiting_payment,[data-theme=light] .acct-pill.requirements,[data-theme=light] .acct-pill.delivered{color:#b45309}
.acct-pill.completed{background:rgba(16,185,129,.16);color:#6ee7b7}[data-theme=light] .acct-pill.completed{color:#047857}
.acct-pill.declined,.acct-pill.cancelled{background:rgba(148,163,184,.16);color:#cbd5e1}[data-theme=light] .acct-pill.declined,[data-theme=light] .acct-pill.cancelled{color:#475569}
.acct-empty{color:var(--text-muted);padding:18px 0}
.acct-banner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-radius:14px;background:rgba(245,158,11,.12);margin-bottom:20px;font-size:14.5px}
.acct-pkgs{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.acct-pkg{padding:18px;border-radius:14px;border:1px solid var(--line,rgba(255,255,255,.1))}.acct-pkg b{display:block;font-size:16px}.acct-pkg .amt{font-size:22px;font-weight:700;margin:6px 0}.acct-pkg small{display:block;color:var(--text-muted);margin-bottom:12px}
.acct-two{display:grid;grid-template-columns:1fr 1fr;gap:18px}@media (max-width:760px){.acct-two{grid-template-columns:1fr}.acct-wrap{padding-top:100px}}
.ord-steps{display:flex;gap:6px;margin:18px 0 6px;flex-wrap:wrap}.ord-steps span{flex:1;min-width:90px;font-size:12px;text-align:center;padding:8px 4px;border-radius:8px;background:rgba(148,163,184,.12);color:var(--text-muted)}
.ord-steps span.done{background:rgba(16,185,129,.16);color:inherit}.ord-steps span.now{background:var(--indigo,#4f46e5);color:#fff}
.ord-grid{display:grid;grid-template-columns:1.6fr 1fr;gap:20px}@media (max-width:860px){.ord-grid{grid-template-columns:1fr}}
.ord-time{list-style:none;margin:0;padding:0}.ord-time li{position:relative;padding:0 0 18px 22px;border-left:2px solid var(--line,rgba(255,255,255,.12));margin-left:6px}
.ord-time li:before{content:"";position:absolute;left:-7px;top:3px;width:12px;height:12px;border-radius:50%;background:var(--indigo,#6366f1)}
.ord-time li.staff:before{background:#10b981}.ord-time li.system:before{background:#94a3b8}
.ord-time time{display:block;font-size:12px;color:var(--text-muted)}.ord-time p{margin:4px 0 0;white-space:pre-wrap;font-size:14.5px}
.ord-facts{display:grid;gap:10px;font-size:14.5px}.ord-facts div{display:flex;justify-content:space-between;gap:10px}.ord-facts span{color:var(--text-muted)}
</style>`;

// small helpers every page uses (inline, like pay.html)
const LIB = `var api=function(op,body){return fetch('/api/account'+(body?'':'?op='+op),body?{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(Object.assign({op:op},body))}:{credentials:'same-origin'}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){j._status=r.status;return j})})};
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var msg=function(el,text,ok){el.textContent=text||'';el.className='acct-msg '+(ok?'ok':'err');el.hidden=!text};
var when=function(s){if(!s)return'';var d=new Date(String(s).replace(' ','T')+(/Z|[+-]\\d\\d:?\\d\\d$/.test(s)?'':'Z'));return isNaN(d)?s:d.toLocaleString(undefined,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})};
var qs=new URLSearchParams(location.search);
var nextUrl=function(){var n=qs.get('next')||'';return /^\\/[A-Za-z0-9\\/_\\-?=&.#]*$/.test(n)&&n.indexOf('//')!==0?n:'/account'};
var busy=function(btn,on,label){if(!btn)return;if(on){btn.dataset.l=btn.textContent;btn.textContent=label||'Please wait...';btn.disabled=true}else{btn.textContent=btn.dataset.l||btn.textContent;btn.disabled=false}};`;
const GOOGLE_SVG = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
const googleBlock = (label) => `<div id="gWrap" hidden><a class="acct-google" id="gBtn" href="/api/account?op=google">${GOOGLE_SVG}${esc(label)}</a><div class="acct-alt">or use your email</div></div>`;
const googleJs = `api('config').then(function(c){if(c&&c.google){$('gWrap').hidden=false;$('gBtn').href='/api/account?op=google&next='+encodeURIComponent(nextUrl())}});`;
const page = (inner, js) => `<main id="main">${CSS}${inner}<script>(function(){${LIB}${js}})();</script></main>`;

// ---------------------------------------------------------------- /login
build('login.html', { title: 'Log in | CleverStack', crumb: 'Log in', desc: 'Log in to your CleverStack account to follow your orders, messages, payments and project history.',
  main: page(`<div class="acct-auth"><div class="acct-card"><h1>Welcome back</h1><p class="sub">Log in to follow your orders, messages and payments.</p>
${googleBlock('Continue with Google')}
<form class="acct-form" id="f" novalidate><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required>
<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required>
<div id="m" class="acct-msg" hidden role="alert"></div><button type="submit" class="btn btn-primary">Log in</button></form>
<p class="acct-links"><a href="/forgot-password">Forgot your password?</a></p><p class="acct-links">New to CleverStack? <a href="/signup" id="toSignup">Create an account</a></p></div></div>`,
  `${googleJs}if(qs.get('error'))msg($('m'),qs.get('error'));$('toSignup').href='/signup'+(qs.get('next')?'?next='+encodeURIComponent(nextUrl()):'');
api('me').then(function(r){if(r._status===200)location.replace(nextUrl())});
$('f').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');msg($('m'),'');busy(b,true,'Logging in...');
api('login',{email:$('email').value,password:$('password').value}).then(function(r){if(r._status===200)location.href=nextUrl();else{busy(b,false);msg($('m'),r.error||'Something went wrong. Please try again.')}}).catch(function(){busy(b,false);msg($('m'),'Check your connection and try again.')})});`) });

// ---------------------------------------------------------------- /signup
build('signup.html', { title: 'Create your account | CleverStack', crumb: 'Sign up', desc: 'Create a free CleverStack account to order a package, accept custom offers and track your project from start to finish.',
  main: page(`<div class="acct-auth"><div class="acct-card"><h1>Create your account</h1><p class="sub">Order a package or accept a custom offer, then track every step of your project in one place.</p>
${googleBlock('Sign up with Google')}
<form class="acct-form" id="f" novalidate><label for="name">Your name</label><input id="name" type="text" autocomplete="name" required>
<label for="email">Email</label><input id="email" type="email" autocomplete="email" required>
<label for="password">Password</label><input id="password" type="password" autocomplete="new-password" minlength="10" required><div class="hint">At least 10 characters, with letters and at least one number.</div>
<label for="company">Company <span style="font-weight:400;color:var(--text-muted)">(optional)</span></label><input id="company" type="text" autocomplete="organization">
<label for="country">Country <span style="font-weight:400;color:var(--text-muted)">(optional)</span></label><input id="country" type="text" autocomplete="country-name">
<div id="m" class="acct-msg" hidden role="alert"></div><button type="submit" class="btn btn-primary">Create account</button>
<p class="hint" style="margin-top:12px">By creating an account you agree to our <a href="/terms">terms</a> and <a href="/privacy">privacy policy</a>.</p></form>
<p class="acct-links">Already have an account? <a href="/login" id="toLogin">Log in</a></p></div></div>`,
  `${googleJs}$('toLogin').href='/login'+(qs.get('next')?'?next='+encodeURIComponent(nextUrl()):'');if(qs.get('email'))$('email').value=qs.get('email');
$('f').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');msg($('m'),'');busy(b,true,'Creating your account...');
api('signup',{name:$('name').value,email:$('email').value,password:$('password').value,company:$('company').value,country:$('country').value}).then(function(r){if(r._status===200)location.href=nextUrl();else{busy(b,false);msg($('m'),r.error||'Something went wrong. Please try again.')}}).catch(function(){busy(b,false);msg($('m'),'Check your connection and try again.')})});`) });

// ---------------------------------------------------------------- /forgot-password and /reset-password
build('forgot-password.html', { title: 'Reset your password | CleverStack', crumb: 'Reset password', desc: 'Forgot your CleverStack password? Enter your email and we will send you a link to choose a new one.',
  main: page(`<div class="acct-auth"><div class="acct-card"><h1>Forgot your password?</h1><p class="sub">Enter your email and we will send you a link to choose a new one.</p>
<form class="acct-form" id="f" novalidate><label for="email">Email</label><input id="email" type="email" autocomplete="email" required>
<div id="m" class="acct-msg" hidden role="status"></div><button type="submit" class="btn btn-primary">Send reset link</button></form>
<p class="acct-links"><a href="/login">Back to log in</a></p></div></div>`,
  `$('f').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');busy(b,true,'Sending...');
api('forgot',{email:$('email').value}).then(function(r){busy(b,false);if(r._status===200)msg($('m'),r.message,true);else msg($('m'),r.error||'Something went wrong. Please try again.')}).catch(function(){busy(b,false);msg($('m'),'Check your connection and try again.')})});`) });

build('reset-password.html', { title: 'Choose a new password | CleverStack', crumb: 'New password', desc: 'Choose a new password for your CleverStack account.',
  main: page(`<div class="acct-auth"><div class="acct-card"><h1>Choose a new password</h1><p class="sub">This signs you out on your other devices.</p>
<form class="acct-form" id="f" novalidate><label for="password">New password</label><input id="password" type="password" autocomplete="new-password" minlength="10" required><div class="hint">At least 10 characters, with letters and at least one number.</div>
<div id="m" class="acct-msg" hidden role="alert"></div><button type="submit" class="btn btn-primary">Save new password</button></form>
<p class="acct-links"><a href="/forgot-password">Need a new link?</a></p></div></div>`,
  `if(!qs.get('t'))msg($('m'),'This page needs the link from your email. Ask for a new one if it has expired.');
$('f').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');busy(b,true,'Saving...');
api('reset',{token:qs.get('t')||'',password:$('password').value}).then(function(r){if(r._status===200)location.href='/account';else{busy(b,false);msg($('m'),r.error||'Something went wrong. Please try again.')}}).catch(function(){busy(b,false);msg($('m'),'Check your connection and try again.')})});`) });

// ---------------------------------------------------------------- /account (the dashboard)
build('account.html', { title: 'Your account | CleverStack', crumb: 'Your account', desc: 'Your CleverStack account: orders, custom offers, messages, payments and activity.',
  main: page(`<div class="acct-wrap"><div id="loading" class="acct-empty">Loading your account...</div><div id="app" hidden>
<div class="acct-head"><div><div class="eyebrow">Your account</div><h1 id="hello">Hello</h1></div><a href="#new" class="btn btn-primary" id="newBtn" style="width:auto">Start a new order</a></div>
<div id="verify" class="acct-banner" hidden><span>Please confirm your email. We sent a link to <b id="vEmail"></b>. Until then, past chats, payments and offers sent to this address stay hidden.</span><button class="btn btn-ghost" id="vResend" type="button" style="width:auto">Send the link again</button></div>
<div id="top" class="acct-msg" hidden role="status"></div>
<div class="acct-tabs" role="tablist">
<button role="tab" data-tab="orders" aria-selected="true">Orders</button><button role="tab" data-tab="new">New order</button><button role="tab" data-tab="messages">Messages</button>
<button role="tab" data-tab="payments">Payments</button><button role="tab" data-tab="activity">Activity</button><button role="tab" data-tab="settings">Settings</button></div>
<section data-panel="orders"><div class="acct-list" id="orderList"></div></section>
<section data-panel="new" hidden><p style="color:var(--text-muted);margin-top:0">Choose a fixed-price package and pay securely, or <a href="/contact">tell us about something custom</a> and we will send you an offer here.</p>
<form class="acct-form" id="pkgForm" style="margin-bottom:18px"><label for="notes">Anything we should know? <span style="font-weight:400;color:var(--text-muted)">(optional)</span></label><textarea id="notes" maxlength="2000" placeholder="Your business, your website address, deadlines..." style="min-height:80px"></textarea></form>
<div class="acct-pkgs" id="pkgs"></div><div id="pkgMsg" class="acct-msg" hidden role="alert"></div></section>
<section data-panel="messages" hidden><div class="acct-list" id="chatList"></div></section>
<section data-panel="payments" hidden><div class="acct-list" id="payList"></div></section>
<section data-panel="activity" hidden><ul class="ord-time" id="actList"></ul></section>
<section data-panel="settings" hidden><div class="acct-two">
<form class="acct-card acct-form" id="pf"><h3 style="margin:0 0 4px">Your details</h3><label for="pName">Name</label><input id="pName" required><label for="pCompany">Company</label><input id="pCompany"><label for="pCountry">Country</label><input id="pCountry">
<div id="pm" class="acct-msg" hidden></div><button class="btn btn-primary" type="submit">Save details</button></form>
<form class="acct-card acct-form" id="wf"><h3 style="margin:0 0 4px" id="pwTitle">Change password</h3><div id="curWrap"><label for="cur">Current password</label><input id="cur" type="password" autocomplete="current-password"></div>
<label for="nw">New password</label><input id="nw" type="password" autocomplete="new-password"><div class="hint">At least 10 characters, with letters and at least one number.</div>
<div id="wm" class="acct-msg" hidden></div><button class="btn btn-primary" type="submit">Save password</button>
<button class="btn btn-ghost acct-btn" type="button" id="logout">Log out</button></form></div></section>
</div></div>`,
  `var data=null,pkgs=[];
function tab(name){document.querySelectorAll('[data-tab]').forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.tab===name))});document.querySelectorAll('[data-panel]').forEach(function(p){p.hidden=p.dataset.panel!==name})}
document.querySelectorAll('[data-tab]').forEach(function(b){b.addEventListener('click',function(){tab(b.dataset.tab);history.replaceState(null,'','#'+b.dataset.tab)})});
$('newBtn').addEventListener('click',function(e){e.preventDefault();tab('new');history.replaceState(null,'','#new')});
function row(href,title,sub,right){return(href?'<a class="acct-row" href="'+esc(href)+'"':'<div class="acct-row"')+'><div><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></div><div>'+right+'</div>'+(href?'</a>':'</div>')}
function render(){var u=data.user;$('hello').textContent='Hello, '+(u.name||'there').split(' ')[0];$('verify').hidden=u.email_verified;$('vEmail').textContent=u.email;
var o=data.orders;$('orderList').innerHTML=o.length?o.map(function(x){return row('/order?id='+x.id,x.title,x.number+' \\u00b7 '+x.amount+' \\u00b7 '+when(x.created_at),'<span class="acct-pill '+esc(x.status)+'">'+esc(x.status_label)+'</span>')}).join(''):'<p class="acct-empty">No orders yet. <a href="#new" data-go="new">Start your first order</a>.</p>';
$('chatList').innerHTML=data.chats.length?data.chats.map(function(c){return row(c.link,c.subject,'Last message '+when(c.last_message_at),c.unread?'<span class="acct-pill">'+c.unread+' new</span>':'')}).join(''):'<p class="acct-empty">'+(u.email_verified?'No conversations yet.':'Confirm your email to see your conversations with us.')+'</p>';
$('payList').innerHTML=data.payments.length?data.payments.map(function(p){return row('',p.amount,(p.invoice?p.invoice+' \\u00b7 ':'')+'Ref '+p.reference+' \\u00b7 '+when(p.at),'<span class="acct-pill '+(p.status==='paid'?'completed':'delivered')+'">'+(p.status==='paid'?'Paid':'Being checked')+'</span>')}).join(''):'<p class="acct-empty">'+(u.email_verified?'No payments yet.':'Confirm your email to see your payments.')+'</p>';
$('actList').innerHTML=data.activity.length?data.activity.map(function(a){return'<li class="'+esc(a.actor)+'"><time>'+esc(when(a.at))+(a.order?' \\u00b7 '+esc(a.order):'')+'</time><p>'+esc(a.body)+'</p></li>'}).join(''):'<p class="acct-empty">Nothing yet.</p>';
$('pName').value=u.name||'';$('pCompany').value=u.company||'';$('pCountry').value=u.country||'';$('curWrap').hidden=!u.has_password;$('pwTitle').textContent=u.has_password?'Change password':'Add a password';
document.querySelectorAll('[data-go]').forEach(function(a){a.onclick=function(e){e.preventDefault();tab(a.dataset.go)}})}
function load(){return api('me').then(function(r){if(r._status===401){location.replace('/login?next='+encodeURIComponent(location.pathname+location.search+location.hash));return}if(r._status!==200){$('loading').textContent=r.error||'Your account could not be loaded. Please refresh.';return}data=r;$('loading').hidden=true;$('app').hidden=false;render()})}
api('config').then(function(c){pkgs=(c&&c.packages)||[];$('pkgs').innerHTML=pkgs.map(function(p){return'<div class="acct-pkg"><b>'+esc(p.name)+'</b><div class="amt">'+esc(p.amount)+'</div><small>'+p.revisions+' revision'+(p.revisions===1?'':'s')+' \\u00b7 about '+p.days+' days</small><button class="btn btn-primary" data-pkg="'+esc(p.key)+'" type="button" style="width:100%">Order '+esc(p.name)+'</button></div>'}).join('');
document.querySelectorAll('[data-pkg]').forEach(function(b){b.addEventListener('click',function(){busy(b,true,'Creating order...');api('order_package',{package:b.dataset.pkg,notes:$('notes').value}).then(function(r){if(r._status===200)location.href='/order?id='+r.order.id;else{busy(b,false);msg($('pkgMsg'),r.error||'Something went wrong.')}})})});
var want=qs.get('order');if(want){tab('new');var b=document.querySelector('[data-pkg="'+want.replace(/[^a-z]/g,'')+'"]');if(b)b.scrollIntoView({block:'center'})}});
var v=qs.get('verify');(v?api('verify',{token:v}).then(function(r){history.replaceState(null,'',location.pathname);msg($('top'),r._status===200?'Thank you, your email is confirmed.':(r.error||'That link did not work.'),r._status===200)}):Promise.resolve()).then(load).then(function(){var h=location.hash.slice(1);if(h&&document.querySelector('[data-tab="'+h+'"]'))tab(h)});
$('vResend').addEventListener('click',function(){var b=this;busy(b,true,'Sending...');api('resend_verify',{}).then(function(r){busy(b,false);msg($('top'),r._status===200?'A new link is on its way. Check your inbox and spam folder.':(r.error||'Please try again later.'),r._status===200)})});
$('pf').addEventListener('submit',function(e){e.preventDefault();api('profile',{name:$('pName').value,company:$('pCompany').value,country:$('pCountry').value}).then(function(r){msg($('pm'),r._status===200?'Saved.':(r.error||'Please try again.'),r._status===200);if(r.user){data.user=r.user;render()}})});
$('wf').addEventListener('submit',function(e){e.preventDefault();api('password',{current:$('cur').value,next:$('nw').value}).then(function(r){msg($('wm'),r._status===200?'Password saved.':(r.error||'Please try again.'),r._status===200);if(r._status===200){$('cur').value='';$('nw').value='';data.user.has_password=true;render()}})});
$('logout').addEventListener('click',function(){api('logout',{}).then(function(){location.href='/login'})});`) });

// ---------------------------------------------------------------- /order (one order)
build('order.html', { title: 'Your order | CleverStack', crumb: 'Your order', desc: 'Follow your CleverStack order: requirements, progress, deliveries, revisions and payment.',
  main: page(`<div class="acct-wrap"><p style="margin:0 0 14px"><a href="/account" style="color:var(--text-muted)">&larr; Your account</a></p><div id="loading" class="acct-empty">Loading your order...</div>
<div id="app" hidden><div class="acct-head"><div><div class="eyebrow" id="num"></div><h1 id="title"></h1></div><span class="acct-pill" id="pill"></span></div>
<div class="ord-steps" id="steps"></div>
<div class="ord-grid" style="margin-top:22px"><div>
<div class="acct-card" id="actCard" hidden style="margin-bottom:20px"></div>
<div class="acct-card"><h3 style="margin:0 0 16px">Timeline</h3><ul class="ord-time" id="time"></ul></div></div>
<aside><div class="acct-card"><div class="ord-facts" id="facts"></div><a class="btn btn-ghost acct-btn" id="chat" hidden>Open the order chat</a></div>
<div class="acct-card" id="descCard" hidden style="margin-top:20px"><h3 style="margin:0 0 8px">What is included</h3><p id="desc" style="white-space:pre-wrap;color:var(--text-muted);margin:0;font-size:14.5px"></p></div></aside></div></div></div>`,
  `var id=qs.get('id'),o=null;var FLOW=[['awaiting_payment','Payment'],['requirements','Requirements'],['in_progress','In progress'],['delivered','Delivered'],['completed','Completed']];
function steps(){var at=FLOW.findIndex(function(f){return f[0]===o.status});$('steps').innerHTML=FLOW.map(function(f,i){return'<span class="'+(at<0?'':i<at?'done':i===at?'now':'')+'">'+f[1]+'</span>'}).join('');$('steps').hidden=['offer','declined','cancelled'].indexOf(o.status)>=0}
function form(label,ph,btn,action,extra){return'<form class="acct-form" id="af"><h3 style="margin:0 0 6px">'+label+'</h3>'+(extra||'')+'<textarea id="note" maxlength="6000" placeholder="'+esc(ph)+'"></textarea><div id="am" class="acct-msg" hidden></div><button class="btn '+(action==='revision'?'btn-ghost':'btn-primary')+'" type="submit" data-a="'+action+'">'+btn+'</button></form>'}
function act(){var c=$('actCard'),h='';
if(o.status==='offer')h='<h3 style="margin:0 0 6px">You have a custom offer</h3><p style="color:var(--text-muted);margin:0 0 6px">'+esc(o.amount)+', '+o.revisions_allowed+' revision'+(o.revisions_allowed===1?'':'s')+', delivery in about '+o.delivery_days+' days after we receive your requirements.</p><div id="am" class="acct-msg" hidden></div><div class="acct-two"><button class="btn btn-primary" data-a="accept" type="button">Accept offer</button><button class="btn btn-ghost" data-a="decline" type="button">Decline</button></div>';
else if(o.status==='awaiting_payment')h='<h3 style="margin:0 0 6px">Pay to start your order</h3><p style="color:var(--text-muted);margin:0">'+esc(o.amount)+' by card on our payment provider\\'s secure checkout. We never see or store your card details.</p><div id="am" class="acct-msg" hidden></div><button class="btn btn-primary acct-btn" data-a="pay" type="button">Pay '+esc(o.amount)+'</button>';
else if(o.status==='requirements')h=form('Tell us what you need','Your goals, pages, features, examples you like, links to your logo and content, and any deadline.','Send requirements','requirements');
else if(o.status==='delivered')h=form('Your delivery is ready','Not quite right? Say what you would like changed.','Ask for a revision','revision','<p style="color:var(--text-muted);margin:0 0 8px">Check the delivery in the timeline and the order chat. Revisions left: '+(o.revisions_allowed-o.revisions_used)+'. If we do not hear from you, the order completes 3 days after delivery.</p><button class="btn btn-primary acct-btn" data-a="approve" type="button" style="margin:6px 0 14px">Approve and complete the order</button>');
c.innerHTML=h;c.hidden=!h;c.querySelectorAll('[data-a]').forEach(function(b){var a=b.dataset.a;var go=function(e){if(e)e.preventDefault();if(a==='decline'&&!confirm('Decline this offer?'))return;busy(b,true);
if(a==='pay'){api('order_pay',{id:o.id}).then(function(r){if(r.url)location.href=r.url;else{busy(b,false);msg($('am'),r.error||'Please try again.')}});return}
api('order_action',{id:o.id,action:a,note:($('note')||{}).value||''}).then(function(r){if(r._status===200)load();else{busy(b,false);msg($('am'),r.error||'Please try again.')}})};
if(b.type==='submit')$('af').addEventListener('submit',go);else b.addEventListener('click',go)})}
function render(d){o=d.order;document.title=o.number+': '+o.title+' | CleverStack';$('num').textContent=o.number;$('title').textContent=o.title;$('pill').textContent=o.status_label;$('pill').className='acct-pill '+o.status;steps();act();
var f=[['Price',o.amount],['Revisions',o.revisions_used+' of '+o.revisions_allowed+' used'],['Delivery','About '+o.delivery_days+' days'],['Ordered',when(o.created_at)]];if(o.paid_at)f.push(['Paid',when(o.paid_at)]);if(o.due_at&&['requirements','in_progress'].indexOf(o.status)>=0)f.push(['Expected by',when(o.due_at)]);
$('facts').innerHTML=f.map(function(x){return'<div><span>'+x[0]+'</span><b>'+esc(x[1])+'</b></div>'}).join('');$('desc').textContent=o.description||'';$('descCard').hidden=!o.description;
if(d.chat){$('chat').href=d.chat;$('chat').hidden=false}
$('time').innerHTML=d.events.slice().reverse().map(function(e){return'<li class="'+esc(e.actor)+'"><time>'+esc(when(e.at))+'</time><p>'+esc(e.body)+'</p></li>'}).join('')}
function load(){return api('order&id='+encodeURIComponent(id||'')).then(function(r){if(r._status===401){location.replace('/login?next='+encodeURIComponent(location.pathname+location.search));return}if(r._status!==200){$('loading').textContent=r.error||'This order could not be loaded.';return}$('loading').hidden=true;$('app').hidden=false;render(r)})}
var ref=qs.get('ref');
if(ref){$('loading').textContent=qs.get('cancelled')?'Payment cancelled. Loading your order...':'Checking your payment...';fetch('/api/portal?pay=status&ref='+encodeURIComponent(ref),{credentials:'same-origin'}).catch(function(){}).then(function(){history.replaceState(null,'',location.pathname+'?id='+encodeURIComponent(id||''));return load()})}else load();`) });

// ---------------------------------------------------------------- /admin-orders (team: orders and custom offers)
// Uses the CRM session (cs_admin cookie from /admin); every action is checked on the server (api/admin.js, lib/staff.js).
build('admin-orders.html', { title: 'Orders (team) | CleverStack', crumb: 'Orders', desc: 'CleverStack team page for client orders and custom offers.',
  main: page(`<div class="acct-wrap"><div class="acct-head"><div><div class="eyebrow">Team</div><h1>Orders</h1></div><a href="/admin" class="btn btn-ghost" style="width:auto">Back to the CRM</a></div>
<div id="auth" class="acct-banner" hidden><span>Log in to the CRM first, then come back to this page.</span><a class="btn btn-primary" href="/admin" style="width:auto">Open the CRM</a></div>
<div id="app" hidden><div class="ord-grid"><div>
<div class="acct-form" style="display:flex;gap:10px;margin-bottom:14px"><select id="fs" style="max-width:220px"><option value="">All orders</option></select><input id="fq" placeholder="Search email, title or ORD number"></div>
<div class="acct-list" id="list"></div><div class="acct-card" id="detail" hidden style="margin-top:20px"></div></div>
<aside><form class="acct-card acct-form" id="of"><h3 style="margin:0 0 4px">Send a custom offer</h3><p class="hint" style="margin:0 0 6px">The client gets an email with a link to sign up or log in and accept it.</p>
<label for="oEmail">Client email</label><input id="oEmail" type="email" required><label for="oTitle">Title</label><input id="oTitle" required placeholder="e.g. Booking web app">
<label for="oDesc">What is included</label><textarea id="oDesc" placeholder="Pages, features, what you will deliver"></textarea>
<div class="acct-two"><div><label for="oAmount">Price</label><input id="oAmount" type="number" min="1" step="0.01" required></div><div><label for="oCur">Currency</label><select id="oCur"><option>USD</option><option>GBP</option><option>EUR</option><option>CAD</option><option>AUD</option><option>NGN</option></select></div></div>
<div class="acct-two"><div><label for="oRev">Revisions</label><input id="oRev" type="number" min="0" max="20" value="2"></div><div><label for="oDays">Delivery days</label><input id="oDays" type="number" min="1" max="365" value="14"></div></div>
<div id="om" class="acct-msg" hidden></div><button class="btn btn-primary" type="submit">Send offer</button></form></aside></div></div></div>`,
  `var adm=function(q,body){return fetch('/api/admin'+(body?'':'?'+q),body?{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)}:{credentials:'same-origin'}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){j._status=r.status;return j})})};
var L={offer:'Offer',awaiting_payment:'Awaiting payment',requirements:'Requirements needed',in_progress:'In progress',delivered:'Delivered',completed:'Completed',declined:'Declined',cancelled:'Cancelled'};
function money(o){return o.currency+' '+(o.amount_minor/100).toLocaleString('en-US',{minimumFractionDigits:2})}
function list(){var q='view=orders&status='+encodeURIComponent($('fs').value)+'&q='+encodeURIComponent($('fq').value);adm(q).then(function(r){if(r._status===401||r._status===403){$('auth').hidden=false;$('app').hidden=true;return}$('auth').hidden=true;$('app').hidden=false;
if($('fs').options.length<2)(r.statuses||[]).forEach(function(s){var o=document.createElement('option');o.value=s;o.textContent=L[s]||s;$('fs').appendChild(o)});
$('list').innerHTML=(r.orders||[]).length?r.orders.map(function(o){return'<a class="acct-row" href="#" data-id="'+o.id+'"><div><b>'+esc(o.number+' \u00b7 '+o.title)+'</b><small>'+esc(o.email+' \u00b7 '+money(o)+' \u00b7 '+when(o.created_at))+'</small></div><span class="acct-pill '+esc(o.status)+'">'+esc(L[o.status]||o.status)+'</span></a>'}).join(''):'<p class="acct-empty">No orders yet.</p>';
document.querySelectorAll('[data-id]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();show(a.dataset.id)})})})}
function show(id){adm('view=order&id='+id).then(function(r){var o=r.order,d=$('detail');if(!o)return;var b=function(a,t,cls){return'<button class="btn '+(cls||'btn-primary')+'" type="button" data-act="'+a+'" style="width:auto;margin:6px 8px 0 0">'+t+'</button>'};
var acts=(o.status==='requirements'?b('order_start','Mark as started','btn-ghost'):'')+(o.status==='in_progress'?b('order_deliver','Deliver'):'')+b('order_update','Post an update','btn-ghost')+(['completed','declined','cancelled'].indexOf(o.status)<0?b('order_cancel','Cancel order','btn-ghost'):'');
d.innerHTML='<h3 style="margin:0 0 4px">'+esc(o.number+': '+o.title)+'</h3><p class="hint" style="margin:0 0 10px">'+esc(o.email+' \u00b7 '+money(o)+' \u00b7 '+(L[o.status]||o.status)+' \u00b7 revisions '+o.revisions_used+'/'+o.revisions_allowed)+'</p>'+(o.requirements?'<p style="white-space:pre-wrap;font-size:14.5px"><b>Requirements:</b> '+esc(o.requirements)+'</p>':'')+
'<form class="acct-form" onsubmit="return false"><label for="dn">Message to the client (included in the email and the timeline)</label><textarea id="dn" placeholder="e.g. Your site is live on the staging link in the chat"></textarea><div id="dm" class="acct-msg" hidden></div>'+acts+'</form><h3 style="margin:22px 0 12px">Timeline</h3><ul class="ord-time">'+r.events.slice().reverse().map(function(e){return'<li class="'+esc(e.actor)+'"><time>'+esc(when(e.at))+'</time><p>'+esc(e.body)+'</p></li>'}).join('')+'</ul>';
d.hidden=false;d.scrollIntoView({behavior:'smooth',block:'start'});
d.querySelectorAll('[data-act]').forEach(function(x){x.addEventListener('click',function(){var a=x.dataset.act;if(a==='order_cancel'&&!confirm('Cancel '+o.number+'? The client is emailed.'))return;busy(x,true);adm('',{action:a,id:o.id,note:$('dn').value}).then(function(r2){busy(x,false);if(r2._status===200){show(o.id);list()}else msg($('dm'),r2.error||'Please try again.')})})})})}
$('fs').addEventListener('change',list);var t;$('fq').addEventListener('input',function(){clearTimeout(t);t=setTimeout(list,300)});
$('of').addEventListener('submit',function(e){e.preventDefault();var b=e.target.querySelector('button');busy(b,true,'Sending...');adm('',{action:'offer_create',email:$('oEmail').value,title:$('oTitle').value,description:$('oDesc').value,amount:$('oAmount').value,currency:$('oCur').value,revisions:$('oRev').value,days:$('oDays').value}).then(function(r){busy(b,false);
if(r._status===200){msg($('om'),'Offer '+r.order.number+' sent'+(r.emailed?' and emailed to the client.':'. The email could not be sent ('+(r.emailError||'email not set up')+'): share the link /order?id='+r.order.id+' with the client.'),true);e.target.reset();list()}else msg($('om'),r.error||'Please try again.')})});
list();`) });

console.log('built login, signup, forgot-password, reset-password, account, order, admin-orders');
