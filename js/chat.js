// Apex Flow website chat assistant: Ade, Apex Flow's AI guide, drawn as an
// ape in the brand colours (assets/brand/ape-assistant.svg). He always says
// he is AI, not a member of staff.
// A small floating chat that answers visitor questions through the Supabase
// Edge Function "chat" (which calls Claude with the Apex Flow knowledge base).
// No API keys live here. The conversation is kept only in this tab
// (sessionStorage) and is never stored on our servers. Loaded by main.js.
(() => {
  if (window.__afChat) return;
  window.__afChat = true;

  const CHAT_URL = 'https://cnoxbpgsicdllxuiglkt.supabase.co/functions/v1/chat';
  const STORE = 'af-chat';
  const NAME = 'Ade';
  // Site root, worked out from this script's own address so the avatar loads
  // from any page depth (main.js adds this script next to itself).
  const BASE = (document.currentScript && document.currentScript.src) ? new URL('../', document.currentScript.src).href : location.origin + '/';
  const AVATAR = BASE + 'assets/brand/ape-assistant.svg';
  const GREETING = "Hi, I'm Ade, Apex Flow's AI guide. Ask me anything about choosing, building or fixing a CRM, our pricing, or how we work.";
  const SUGGESTIONS = ['How much does a CRM setup cost?', 'Which CRM is right for us?', 'Can you connect WhatsApp?'];
  const FALLBACK = "Sorry, I can't answer right now. Please book a free Clarity Session at https://apexflowspace.com/clarity-session.html or email hello@apexflowspace.com.";

  const css = `
  .afc-launch{position:fixed;right:20px;bottom:20px;z-index:9998;display:flex;align-items:center;gap:8px;border:0;border-radius:999px;padding:12px 18px 12px 14px;background:#58a6ff;color:#0d1117;font:600 15px/1 var(--font-body,system-ui,sans-serif);box-shadow:0 12px 32px -12px rgba(11,18,32,.45);cursor:pointer;transition:transform .2s var(--ease,ease),opacity .2s}
  .afc-launch:hover{transform:translateY(-2px)}
  .afc-launch:focus-visible,.afc-panel button:focus-visible,.afc-panel textarea:focus-visible{outline:3px solid #58a6ff;outline-offset:2px}
  .afc-launch img{width:34px;height:34px;flex:none;border-radius:50%;margin:-6px 0 -6px -6px;box-shadow:0 0 0 2px #0d1117}
  .afc-avatar{width:36px;height:36px;border-radius:50%;flex:none}
  .afc-who{display:flex;align-items:center;gap:10px}
  .afc-row{display:flex;align-items:flex-end;gap:8px;max-width:92%}
  .afc-row img{width:28px;height:28px;border-radius:50%;flex:none}
  .afc-row .afc-msg{max-width:none}
  .afc-open .afc-launch{opacity:0;pointer-events:none}
  .afc-panel{position:fixed;right:20px;bottom:20px;z-index:9999;width:370px;max-width:calc(100vw - 32px);height:540px;max-height:calc(100vh - 40px);display:flex;flex-direction:column;background:#fff;color:#0b1220;border:1px solid #e2e8f0;border-radius:20px;box-shadow:0 2px 4px rgba(11,18,32,.04),0 40px 80px -30px rgba(11,18,32,.45);overflow:hidden;font:400 15px/1.5 var(--font-body,system-ui,sans-serif);opacity:0;transform:translateY(12px) scale(.98);pointer-events:none;transition:opacity .2s,transform .2s var(--ease,ease)}
  .afc-panel,.afc-panel *{box-sizing:border-box}.afc-panel{padding:0;margin:0}.afc-panel p,.afc-panel form{margin:0}.afc-head div{margin:0;padding:0}
  .afc-open .afc-panel{opacity:1;transform:none;pointer-events:auto}
  .afc-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;background:#0d1117;color:#fff}
  .afc-head strong{display:block;font:700 15px/1.2 var(--font-head,system-ui,sans-serif)}
  .afc-head span{display:block;font-size:12px;color:#c6d2e3;margin-top:2px}
  .afc-close{border:0;background:rgba(255,255,255,.1);color:#fff;width:32px;height:32px;border-radius:50%;cursor:pointer;font-size:18px;line-height:1}
  .afc-log{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;background:#f7f9fc;overscroll-behavior:contain}
  .afc-msg{max-width:86%;padding:10px 13px;border-radius:14px;white-space:pre-wrap;word-wrap:break-word}
  .afc-bot{align-self:flex-start;background:#fff;border:1px solid #e2e8f0;border-bottom-left-radius:4px}
  .afc-me{align-self:flex-end;background:#0d1117;color:#fff;border-bottom-right-radius:4px}
  .afc-msg a{color:inherit;text-decoration:underline;font-weight:600}
  .afc-typing{align-self:flex-start;color:#64748b;font-size:13px;padding:2px 4px}
  .afc-chips{display:flex;flex-wrap:wrap;gap:6px}
  .afc-chips button{border:1px solid #58a6ff;background:#fff;color:#0d1117;border-radius:999px;padding:6px 11px;font:500 13px/1.3 var(--font-body,system-ui,sans-serif);cursor:pointer}
  .afc-form{display:flex;gap:8px;padding:12px;border-top:1px solid #e2e8f0;background:#fff}
  .afc-form textarea{flex:1;resize:none;border:1px solid #cbd5e1;border-radius:12px;padding:10px 12px;font:inherit;color:#0b1220;min-height:44px;max-height:120px}
  .afc-form button{border:0;border-radius:12px;background:#0d1117;color:#fff;font:600 14px/1 var(--font-body,system-ui,sans-serif);padding:0 16px;cursor:pointer}
  .afc-form button:disabled{opacity:.5;cursor:default}
  .afc-note{padding:0 14px 10px;background:#fff;color:#64748b;font-size:11px;line-height:1.4}
  .afc-note a{color:inherit}
  @media (max-width:520px){.afc-panel{right:16px;left:16px;bottom:16px;width:auto;max-width:none;height:calc(100vh - 32px);height:calc(100dvh - 32px)}.afc-launch{right:16px;bottom:16px}}
  @media (prefers-reduced-motion:reduce){.afc-launch,.afc-panel{transition:none}}`;

  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.className = 'afc';
  root.innerHTML = `
    <button type="button" class="afc-launch" aria-expanded="false" aria-controls="afc-panel" data-track="Chat: open"><img src="${AVATAR}" alt="" width="34" height="34"><span>Ask ${NAME}</span></button>
    <div class="afc-panel" id="afc-panel" role="dialog" aria-label="Chat with ${NAME}, Apex Flow's AI guide" aria-modal="false">
      <div class="afc-head"><div class="afc-who"><img class="afc-avatar" src="${AVATAR}" alt="" width="36" height="36"><div><strong>${NAME}</strong><span>Apex Flow's AI guide. Replies in seconds.</span></div></div><button type="button" class="afc-close" aria-label="Close chat">&times;</button></div>
      <div class="afc-log" aria-live="polite"></div>
      <form class="afc-form" novalidate>
        <label for="afc-input" class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Your question</label>
        <textarea id="afc-input" rows="1" maxlength="1000" placeholder="Type your question..." autocomplete="off"></textarea>
        <button type="submit" data-track="Chat: send">Send</button>
      </form>
      <p class="afc-note">${NAME} is an AI assistant, not a person. Answers can be wrong, so check key details with us. Please don't share personal details here. <a href="privacy.html">Privacy</a></p>
    </div>`;
  document.body.appendChild(root);

  const launch = root.querySelector('.afc-launch');
  const panel = root.querySelector('.afc-panel');
  const log = root.querySelector('.afc-log');
  const form = root.querySelector('.afc-form');
  const input = root.querySelector('textarea');
  const sendBtn = form.querySelector('button');
  const privacyLink = root.querySelector('.afc-note a');
  privacyLink.href = new URL('privacy.html', location.origin + '/').href;

  let history = [];
  try { history = JSON.parse(sessionStorage.getItem(STORE) || '[]'); } catch (e) { history = []; }
  if (!Array.isArray(history)) history = [];
  const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(history.slice(-30))); } catch (e) { /* private mode */ } };

  // Render text safely: plain text, with our own links and email made clickable.
  const LINK = /(https:\/\/(?:www\.)?apexflowspace\.com[^\s,)]*|hello@apexflowspace\.com|08100761648)/g;
  const render = (el, text) => {
    el.textContent = '';
    text.split(LINK).forEach((part, i) => {
      if (i % 2 === 0) { if (part) el.appendChild(document.createTextNode(part)); return; }
      const a = document.createElement('a');
      const clean = part.replace(/[.]+$/, '');
      a.href = clean.startsWith('http') ? clean : (clean.includes('@') ? 'mailto:' + clean : 'tel:+2348100761648');
      a.textContent = clean;
      el.appendChild(a);
      if (clean !== part) el.appendChild(document.createTextNode(part.slice(clean.length)));
    });
  };
  const bubble = (role, text) => {
    const div = document.createElement('div');
    div.className = 'afc-msg ' + (role === 'user' ? 'afc-me' : 'afc-bot');
    render(div, text);
    if (role === 'user') log.appendChild(div);
    else {
      const row = document.createElement('div');
      row.className = 'afc-row';
      const img = document.createElement('img');
      img.src = AVATAR; img.alt = ''; img.width = 28; img.height = 28;
      row.append(img, div);
      log.appendChild(row);
    }
    log.scrollTop = log.scrollHeight;
    return div;
  };
  const chips = () => {
    const wrap = document.createElement('div');
    wrap.className = 'afc-chips';
    SUGGESTIONS.forEach((q) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = q;
      b.dataset.track = 'Chat: suggestion';
      b.addEventListener('click', () => { wrap.remove(); ask(q); });
      wrap.appendChild(b);
    });
    log.appendChild(wrap);
  };
  const paint = () => {
    log.textContent = '';
    bubble('assistant', GREETING);
    history.forEach((m) => bubble(m.role, m.content));
    if (!history.length) chips();
  };

  let busy = false;
  const ask = async (text) => {
    const q = text.trim().slice(0, 1000);
    if (!q || busy) return;
    busy = true; sendBtn.disabled = true;
    const chipRow = log.querySelector('.afc-chips'); if (chipRow) chipRow.remove();
    history.push({ role: 'user', content: q });
    bubble('user', q);
    save();
    const typing = document.createElement('div');
    typing.className = 'afc-typing';
    typing.textContent = NAME + ' is typing...';
    log.appendChild(typing);
    log.scrollTop = log.scrollHeight;
    let reply = FALLBACK;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 50000);
    try {
      const res = await fetch(CHAT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-16) }),
        signal: ctrl.signal
      });
      const data = await res.json().catch(() => ({}));
      if (data && typeof data.reply === 'string' && data.reply.trim()) reply = data.reply.trim();
    } catch (e) {
      reply = FALLBACK;
    } finally {
      clearTimeout(timer);
      typing.remove();
    }
    history.push({ role: 'assistant', content: reply });
    save();
    bubble('assistant', reply);
    busy = false; sendBtn.disabled = false;
    input.focus();
  };

  const open = (state) => {
    root.classList.toggle('afc-open', state);
    launch.setAttribute('aria-expanded', state ? 'true' : 'false');
    if (state) { if (!log.childElementCount) paint(); setTimeout(() => input.focus(), 50); }
    else launch.focus();
  };
  launch.addEventListener('click', () => open(true));
  root.querySelector('.afc-close').addEventListener('click', () => open(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('afc-open')) open(false); });
  form.addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; input.style.height = ''; ask(v); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; });
})();
