/* clevy.js: Clevy, the AI assistant on cleverstack.dev. Loaded by chat-widget.js; shows only when the server says
   Clevy is on (/api/account?op=config -> clevy: true), otherwise the normal team chat works exactly as before.
   - opens from the round chat button; a small greeting appears once per visit
   - quick questions, typing indicator, clickable links, conversation kept for the visit
   - voice: Clevy reads replies aloud (browser voice, free; switch off with the speaker button), and visitors can talk
     with the microphone where the browser supports it. Browsers only allow sound after the visitor taps something.
   - "Talk to the team" opens the normal chat with a person at any time */
(function () {
  'use strict';
  if (window.CSClevy) return;
  var KEY = 'cs_clevy', VOICE = 'cs_clevy_voice', HELLO = 'cs_clevy_hello';
  var GREETING = "Hi, I'm Clevy, CleverStack's AI assistant 👋 Ask me anything about our services, prices, how ordering works or our work. I'm an AI, and you can talk to the team any time.";
  var CHIPS = ['What do you build?', 'How much is a website?', 'How does ordering work?', 'Is my money safe?', 'Book a free consultation'];
  var ss = { get: function (k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  var st = ss.get(KEY) || { sid: (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)), messages: [] };
  var voiceOn = (function () { try { return localStorage.getItem(VOICE) !== '0'; } catch (e) { return true; } })();
  var root, list, input, sendBtn, micBtn, voiceBtn, open = false, busy = false;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var linkify = function (s) { return esc(s).replace(/https?:\/\/[^\s<)]+[^\s<).,!?]/g, function (u) { return '<a href="' + u + '"' + (u.indexOf('https://cleverstack.dev') === 0 ? '' : ' target="_blank" rel="noopener"') + '>' + u.replace(/^https:\/\/cleverstack\.dev/, 'cleverstack.dev') + '</a>'; }).replace(/\n/g, '<br>'); };
  var save = function () { st.messages = st.messages.slice(-30); ss.set(KEY, st); };

  var BOT = '<svg viewBox="0 0 64 64" aria-hidden="true"><line x1="32" y1="9" x2="32" y2="4" stroke="#a5b4fc" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="4" r="3" fill="#37C4BB"/><rect x="10" y="9" width="44" height="34" rx="12" fill="#6366f1"/><rect x="15" y="14" width="34" height="24" rx="9" fill="#0b1020"/><ellipse class="cv-eye" cx="25" cy="25" rx="3.6" ry="4.4" fill="#37C4BB"/><ellipse class="cv-eye" cx="39" cy="25" rx="3.6" ry="4.4" fill="#37C4BB"/><rect class="cv-mouth" x="28" y="31" width="8" height="2.4" rx="1.2" fill="#e6fffb"/><rect x="20" y="45" width="24" height="15" rx="7" fill="#6366f1"/></svg>';

  // ---------- speaking (free browser voice) ----------
  var synth = window.speechSynthesis, voice = null;
  function pickVoice() {
    if (!synth) return; var vs = synth.getVoices(); if (!vs.length) return;
    var pref = ['Google UK English Male', 'Microsoft Ryan Online', 'Microsoft Guy Online', 'Microsoft Andrew Online', 'Google US English', 'Samantha', 'Daniel'];
    voice = null; for (var i = 0; i < pref.length && !voice; i++) voice = vs.find(function (v) { return v.name.indexOf(pref[i]) === 0; }) || null;
    voice = voice || vs.find(function (v) { return /^en(-|_)/i.test(v.lang) && /natural|online/i.test(v.name); }) || vs.find(function (v) { return /^en(-|_)(GB|US)/i.test(v.lang); }) || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }
  function say(text) {
    if (!voiceOn || !synth) return;
    var plain = String(text).replace(/https?:\/\/\S+/g, 'the link in the chat').replace(/[*_#>`]/g, '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '');
    try { synth.cancel(); var u = new SpeechSynthesisUtterance(plain); if (voice) { u.voice = voice; u.lang = voice.lang; } u.rate = 1.02; u.pitch = 1.08;
      u.onstart = function () { root && root.classList.add('talking'); }; u.onend = u.onerror = function () { root && root.classList.remove('talking'); }; synth.speak(u); } catch (e) {}
  }

  // ---------- listening (where supported) ----------
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null;
  function listen() {
    if (!Rec) return; if (rec) { rec.stop(); return; }
    rec = new Rec(); rec.lang = document.documentElement.lang || 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
    micBtn.classList.add('on'); micBtn.setAttribute('aria-pressed', 'true'); if (synth) synth.cancel();
    rec.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; input.value = t; if (e.results[e.results.length - 1].isFinal) { stopRec(); send(t); } };
    rec.onerror = rec.onend = function () { stopRec(); };
    try { rec.start(); } catch (e) { stopRec(); }
  }
  function stopRec() { if (!rec) return; try { rec.onend = null; rec.stop(); } catch (e) {} rec = null; micBtn.classList.remove('on'); micBtn.setAttribute('aria-pressed', 'false'); }

  // ---------- the panel ----------
  function build() {
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = window.CS_CLEVY_CSS || '/clevy.css'; document.head.appendChild(css);
    root = document.createElement('div'); root.className = 'cv'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Chat with Clevy, the CleverStack AI assistant'); root.hidden = true;
    root.innerHTML = '<div class="cv-head"><span class="cv-av">' + BOT + '</span><div class="cv-t"><b>Clevy</b><small>CleverStack AI assistant · replies instantly</small></div>' +
      '<button type="button" class="cv-ic cv-voice" aria-pressed="' + voiceOn + '" title="Voice replies"></button><button type="button" class="cv-ic cv-x" aria-label="Close">&#215;</button></div>' +
      '<div class="cv-list" aria-live="polite"></div><div class="cv-chips"></div>' +
      '<form class="cv-form"><button type="button" class="cv-ic cv-mic" aria-pressed="false" title="Speak" aria-label="Speak your question"' + (Rec ? '' : ' hidden') + '>&#127908;</button>' +
      '<input class="cv-in" maxlength="1500" placeholder="Ask Clevy anything..." aria-label="Your message"><button class="cv-send" type="submit" aria-label="Send">&#10148;</button></form>' +
      '<button type="button" class="cv-team">Talk to the team instead &#8594;</button><p class="cv-note">Clevy is an AI and can make mistakes. For orders and payments, talk to the team.</p>';
    document.body.appendChild(root);
    list = root.querySelector('.cv-list'); input = root.querySelector('.cv-in'); sendBtn = root.querySelector('.cv-send'); micBtn = root.querySelector('.cv-mic'); voiceBtn = root.querySelector('.cv-voice');
    setVoiceIcon();
    root.querySelector('.cv-x').addEventListener('click', hide);
    root.querySelector('.cv-team').addEventListener('click', function () { hide(); if (window.CSWidget) window.CSWidget.open(); else location.href = '/contact?chat=1'; });
    voiceBtn.addEventListener('click', function () { voiceOn = !voiceOn; try { localStorage.setItem(VOICE, voiceOn ? '1' : '0'); } catch (e) {} if (!voiceOn && synth) synth.cancel(); setVoiceIcon(); });
    micBtn.addEventListener('click', listen);
    root.querySelector('.cv-form').addEventListener('submit', function (e) { e.preventDefault(); send(input.value); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) hide(); });
    render();
  }
  function setVoiceIcon() { voiceBtn.innerHTML = voiceOn ? '&#128266;' : '&#128263;'; voiceBtn.setAttribute('aria-pressed', String(voiceOn)); voiceBtn.setAttribute('aria-label', voiceOn ? 'Voice replies on' : 'Voice replies off'); }
  function bubble(role, text) { var d = document.createElement('div'); d.className = 'cv-m ' + (role === 'user' ? 'me' : 'bot'); d.innerHTML = (role === 'user' ? '' : '<span class="cv-mini">' + BOT + '</span>') + '<p>' + linkify(text) + '</p>'; list.appendChild(d); list.scrollTop = list.scrollHeight; }
  function render() {
    list.innerHTML = ''; bubble('assistant', GREETING); st.messages.forEach(function (m) { bubble(m.role, m.content); });
    var chips = root.querySelector('.cv-chips'); chips.innerHTML = st.messages.length ? '' : CHIPS.map(function (c) { return '<button type="button">' + esc(c) + '</button>'; }).join('');
    chips.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { send(b.textContent); }); });
  }
  function send(text) {
    text = String(text || '').trim(); if (!text || busy) return;
    input.value = ''; busy = true; sendBtn.disabled = true; root.querySelector('.cv-chips').innerHTML = '';
    st.messages.push({ role: 'user', content: text }); save(); bubble('user', text);
    var dots = document.createElement('div'); dots.className = 'cv-m bot cv-typing'; dots.innerHTML = '<span class="cv-mini">' + BOT + '</span><p><i></i><i></i><i></i></p>'; list.appendChild(dots); list.scrollTop = list.scrollHeight;
    fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ op: 'clevy', sid: st.sid, page: location.pathname, messages: st.messages }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 429) j.reply = j.reply || 'You are sending messages quickly. Give me a minute, or talk to the team below.'; return j; }); })
      .catch(function () { return { reply: 'I lost the connection. Please try again, or talk to the team below.' }; })
      .then(function (j) {
        dots.remove(); busy = false; sendBtn.disabled = false;
        var reply = j.reply || 'Sorry, something went wrong. Please try again, or talk to the team below.';
        st.messages.push({ role: 'assistant', content: reply }); save(); bubble('assistant', reply); say(reply);
        if (j.handover) root.querySelector('.cv-team').classList.add('pulse');
        if (window.innerWidth > 640) input.focus();
      });
  }
  function show() {
    if (!root) build(); root.hidden = false; open = true; requestAnimationFrame(function () { root.classList.add('in'); });
    var t = document.querySelector('.cv-hello'); if (t) t.remove();
    if (!st.greeted) { st.greeted = true; save(); say(GREETING); }
    if (window.innerWidth > 640) setTimeout(function () { input.focus(); }, 80);
  }
  function hide() { if (!root) return; root.classList.remove('in'); open = false; if (synth) synth.cancel(); stopRec(); setTimeout(function () { if (!open) root.hidden = true; }, 200); }

  // ---------- start: only when Clevy is switched on ----------
  fetch('/api/account?op=config', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
    if (!c || !c.clevy) return;
    window.CSClevy = { open: show, close: hide };
    // the round chat button opens Clevy (unless the team has unread replies waiting: then the team chat opens)
    document.addEventListener('click', function (e) {
      var f = e.target.closest && e.target.closest('.chat-float');
      if (!f || f.querySelector('.cw-badge')) return;
      e.preventDefault(); e.stopImmediatePropagation(); open ? hide() : show();
    }, true);
    // a small hello once per visit, beside the chat button
    if (!ss.get(HELLO) && window.innerWidth > 380) setTimeout(function () {
      var f = document.querySelector('.chat-float'); if (!f || open) return; ss.set(HELLO, 1);
      if (!document.querySelector('link[href*="clevy.css"]')) { var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = window.CS_CLEVY_CSS || '/clevy.css'; document.head.appendChild(css); }
      var h = document.createElement('button'); h.type = 'button'; h.className = 'cv-hello'; h.innerHTML = '<span class="cv-av">' + BOT + '</span><span>Hi, I\'m Clevy! Ask me anything about CleverStack.</span><i aria-label="Dismiss">&#215;</i>';
      h.addEventListener('click', function (e) { if (e.target.tagName === 'I') { h.remove(); return; } show(); });
      document.body.appendChild(h); setTimeout(function () { h.classList.add('in'); }, 30);
    }, 4000);
  }).catch(function () {});
})();
