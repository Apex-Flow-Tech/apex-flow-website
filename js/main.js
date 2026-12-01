document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      links.classList.toggle('open');
    });
  }

  // Pricing currency switch: naira for Nigeria, US dollars elsewhere.
  // Defaults from the visitor's time zone (no network lookup), remembers
  // the visitor's own choice, and falls back to naira without script.
  const curBtns = document.querySelectorAll('.cur-btn');
  if (curBtns.length) {
    const setCur = (cur) => {
      document.documentElement.classList.toggle('cur-usd', cur === 'usd');
      curBtns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.cur === cur ? 'true' : 'false'));
    };
    let saved = null;
    try { saved = localStorage.getItem('af-currency'); } catch (e) { saved = null; }
    let zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { zone = ''; }
    setCur(saved || (zone === 'Africa/Lagos' || zone === '' ? 'ngn' : 'usd'));
    curBtns.forEach((b) => b.addEventListener('click', () => {
      setCur(b.dataset.cur);
      try { localStorage.setItem('af-currency', b.dataset.cur); } catch (e) { /* private mode */ }
    }));
  }

  // Retainer billing switch (pricing page): monthly or yearly.
  const billBtns = document.querySelectorAll('.bill-btn');
  billBtns.forEach((b) => b.addEventListener('click', () => {
    document.documentElement.classList.toggle('bill-yearly', b.dataset.bill === 'yearly');
    billBtns.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
  }));

  // Package builder (pricing page): team size plus extras add up to a live
  // estimate in the currency the visitor has chosen. Nothing is sent anywhere.
  const pb = document.querySelector('.pb');
  if (pb) {
    const totalEl = document.getElementById('pb-total');
    const linesEl = document.getElementById('pb-lines');
    const customEl = document.getElementById('pb-custom');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let shown = 0, anim;
    const isUsd = () => document.documentElement.classList.contains('cur-usd');
    const fmt = (n) => (isUsd() ? '$' : '\u20A6') + Math.round(n).toLocaleString('en-US');
    const animateTo = (target) => {
      cancelAnimationFrame(anim);
      if (reduce) { shown = target; totalEl.textContent = fmt(target); return; }
      const from = shown, start = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - start) / 450);
        shown = from + (target - from) * (1 - Math.pow(1 - k, 3));
        totalEl.textContent = fmt(shown);
        if (k < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    };
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const update = () => {
      const cur = isUsd() ? 'priceUsd' : 'priceNgn';
      const team = pb.querySelector('input[name="pb-team"]:checked');
      const custom = team && team.dataset.custom === '1';
      const lines = [];
      let sum = custom ? 0 : Number(team.dataset[cur]);
      if (!custom) lines.push([team.dataset.label, sum]);
      pb.querySelectorAll('.pb-count').forEach((o) => {
        const n = Number(o.value || o.textContent);
        if (n > 0) { const v = n * Number(o.dataset[cur]); sum += v; lines.push([o.dataset.label + ' x' + n, v]); }
      });
      pb.querySelectorAll('.pb-input:not([data-pct])').forEach((c) => {
        if (c.checked) { const v = Number(c.dataset[cur]); sum += v; lines.push([c.dataset.label, v]); }
      });
      const rush = pb.querySelector('.pb-input[data-pct]');
      if (rush && rush.checked && !custom) { const v = sum * Number(rush.dataset.pct) / 100; lines.push([rush.dataset.label + ' (+' + rush.dataset.pct + '%)', v]); sum += v; }
      customEl.hidden = !custom;
      totalEl.parentElement.hidden = custom;
      linesEl.innerHTML = custom ? '' : lines.map((l) => '<li><span>' + esc(l[0]) + '</span><span>' + fmt(l[1]) + '</span></li>').join('');
      if (!custom) animateTo(sum);
    };
    pb.addEventListener('change', update);
    pb.querySelectorAll('.pb-stepper').forEach((g) => {
      const out = g.querySelector('.pb-count');
      g.addEventListener('click', (e) => {
        const b = e.target.closest('.pb-step'); if (!b) return;
        const n = Math.max(0, Math.min(Number(out.dataset.max), Number(out.textContent) + Number(b.dataset.step)));
        out.textContent = String(n); out.value = String(n);
        update();
      });
    });
    let lastCur = isUsd();
    new MutationObserver(() => { if (isUsd() !== lastCur) { lastCur = isUsd(); shown = 0; update(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    update();
  }

  // Header: hide the "Apex Flow" wordmark once the page scrolls down,
  // leaving the logo mark; it comes back as soon as the visitor is at the top.
  const onScrollBrand = () => document.documentElement.classList.toggle('is-scrolled', window.scrollY > 24);
  onScrollBrand();
  window.addEventListener('scroll', onScrollBrand, { passive: true });

  // Story cards (HubSpot style): all cards share the row equally at rest.
  // Pointing at or tabbing to a card widens it, shrinks the others in its
  // row and plays its CRM panel; leaving the row puts them back. Rows are
  // worked out from the layout, so the blog's two rows act separately.
  document.querySelectorAll('.story-row').forEach((row) => {
    const cards = Array.from(row.querySelectorAll('.post-card'));
    row.classList.add('story-js');
    const open = (card) => cards.forEach((c) => c.classList.toggle('is-active', c === card));
    const clear = () => cards.forEach((c) => c.classList.remove('is-active'));
    cards.forEach((c) => {
      c.addEventListener('mouseenter', () => open(c));
      c.addEventListener('focus', () => open(c));
    });
    row.addEventListener('mouseleave', clear);
    row.addEventListener('focusout', (e) => { if (!row.contains(e.relatedTarget)) clear(); });
  });

  // Drop-down menus (Services, Resources): open on click, close on a click
  // outside, on Escape, or when another menu opens.
  const menuItems = Array.from(document.querySelectorAll('.nav-item.has-menu'));
  const closeMenus = (except) => menuItems.forEach((item) => {
    if (item === except) return;
    item.classList.remove('open');
    const b = item.querySelector('.nav-drop'); if (b) b.setAttribute('aria-expanded', 'false');
  });
  menuItems.forEach((item) => {
    const btn = item.querySelector('.nav-drop');
    if (!btn) return;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !item.classList.contains('open');
      closeMenus(item);
      item.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.nav-item.has-menu')) closeMenus(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });

  const aboutVideo = document.querySelector('#about-values-video');
  if (aboutVideo && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    aboutVideo.pause();
  }

  // Hero video: a figure with data-hero-video="assets/videos/<name>" gets a
  // silent looping clip (<name>.webm, then <name>.mp4) laid over its photo.
  // The photo is the poster. Visitors who ask for reduced motion or data
  // saving keep the photo and never download the clip.
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const keepPhoto =
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    window.matchMedia('(prefers-reduced-data: reduce)').matches ||
    (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '')));
  if (!keepPhoto) {
    // Clips for photos lower down the page (loading="lazy") only load when
    // the photo comes near the screen.
    const attachClip = (frame) => {
      const img = frame.querySelector('img');
      const base = frame.dataset.heroVideo;
      if (!img || !base) return;
      const video = document.createElement('video');
      video.className = 'hero-video';
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.autoplay = true;
      video.playsInline = true;
      video.setAttribute('muted', '');
      video.setAttribute('playsinline', '');
      video.setAttribute('aria-hidden', 'true');
      video.tabIndex = -1;
      video.disablePictureInPicture = true;
      video.preload = 'auto';
      video.poster = img.currentSrc || img.src;
      [['webm', 'video/webm'], ['mp4', 'video/mp4']].forEach(([ext, type]) => {
        const source = document.createElement('source');
        source.src = base + '.' + ext;
        source.type = type;
        video.appendChild(source);
      });
      // Only reveal the clip once it is really playing, so a blocked
      // autoplay or a missing file leaves the photo in place.
      video.addEventListener('playing', () => video.classList.add('is-playing'), { once: true });
      frame.classList.add('has-video');
      frame.appendChild(video);
      const attempt = video.play();
      if (attempt && attempt.catch) attempt.catch(() => {});
    };
    const lazyIO = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries, obs) => {
          entries.forEach((e) => { if (e.isIntersecting) { obs.unobserve(e.target); attachClip(e.target); } });
        }, { rootMargin: '300px 0px' })
      : null;
    document.querySelectorAll('.photo-frame[data-hero-video]').forEach((frame) => {
      const img = frame.querySelector('img');
      if (lazyIO && img && img.loading === 'lazy') lazyIO.observe(frame);
      else attachClip(frame);
    });
  }

  // Keep short phrases (five words or fewer) on one line when they fit at
  // their normal size. Text is never shrunk, so sizes stay consistent; a
  // phrase that cannot fit is left to wrap normally.
  const keepShortLines = () => {
    document.querySelectorAll('main h1, main h2, main h3, main h4, main p, main li, main strong, main .hero-meta-item span, main .lp-stat span').forEach((el) => {
      if (el.closest('.crm-win') || !el.offsetParent) return;
      if ([...el.children].some((c) => /^(P|DIV|UL|OL|LI|H[1-6])$/.test(c.tagName))) return;
      el.classList.remove('keep-line'); el.style.fontSize = '';
      const words = el.textContent.trim().split(/\s+/).filter(Boolean).length;
      if (words < 2 || words > 5) return;
      const range = document.createRange();
      range.selectNodeContents(el);
      const tops = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 4)));
      if (tops.size < 2) return;
      // Measure against the card or column holding the text, and make sure
      // keeping the line together never makes that card wider.
      const holder = el.closest('.card, .fix-card, .process-card, .pricing-card, .stat-card, .hero-meta-item, [class*="col"], .container') || el.parentElement;
      const box = el.parentElement;
      const before = holder.getBoundingClientRect();
      const boxBefore = box.getBoundingClientRect();
      const pageWidth = document.documentElement.scrollWidth;
      el.classList.add('keep-line');
      const base = parseFloat(getComputedStyle(el).fontSize);
      for (let scale = 1; scale >= 1; scale -= 0.04) {
        el.style.fontSize = scale === 1 ? '' : (base * scale) + 'px';
        const now = holder.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        // The phrase must also fit inside its own box, not just the card.
        const boxNow = box.getBoundingClientRect();
        if (Math.abs(now.width - before.width) < 1 && Math.abs(boxNow.width - boxBefore.width) < 1 &&
            r.right <= now.right + 1 && r.left >= now.left - 1 && r.right <= boxNow.right + 1 &&
            el.scrollWidth <= el.clientWidth + 1 &&
            document.documentElement.scrollWidth <= pageWidth) return;
      }
      el.classList.remove('keep-line'); el.style.fontSize = '';
    });
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(keepShortLines); else keepShortLines();
  let keepTimer;
  window.addEventListener('resize', () => { clearTimeout(keepTimer); keepTimer = setTimeout(keepShortLines, 150); });

  // CRM in action: a photo frame with data-crm-demo="<scene>" gets a small
  // CRM app window over it. Hovering plays the scene (records typing in,
  // messages arriving, tasks ticking off, charts growing). On touch screens,
  // which have no hover, it plays once the photo scrolls into view.
  // Example data only; nothing is sent anywhere.
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CRM_SCENES = {
    'home': { kind: 'record', app: 'Leads', title: 'New lead', from: 'New', to: 'Qualified', fields: [
      ['Name', 'Adaeze Okafor'], ['Company', 'Brightline Logistics'], ['Phone', '+234 803 555 0142'],
      ['Source', 'Website form'], ['Owner', 'Tunde A.'] ] },
    'real-estate': { kind: 'record', app: 'Buyers', title: 'Buyer enquiry', from: 'Enquiry', to: 'Site visit booked', fields: [
      ['Name', 'Chinedu Eze'], ['Interest', '3-bed terrace, Lekki'], ['Source', 'Instagram ad'],
      ['Site visit', 'Thu, 10:00'], ['Agent', 'Kemi O.'] ] },
    'finance': { kind: 'record', app: 'Clients', title: 'Client onboarding', from: 'KYC', to: 'Ready to invest', fields: [
      ['Name', 'Funmi Adeyemi'], ['Product', 'Fixed income'], ['Amount', '₦25,000,000'],
      ['Documents', 'KYC complete'], ['Advisor', 'Segun B.'] ] },
    'inbox': { kind: 'list', app: 'Inbox', title: 'All channels, one queue', items: [
      ['wa', 'WhatsApp', 'Is the 2-bed still available?', 'Assigned to Ada'],
      ['ig', 'Instagram', 'Price for the Lekki units?', 'Assigned to Kemi'],
      ['call', 'Call', 'Missed call, 0803 555 0142', 'Call-back task set'],
      ['web', 'Website', 'Book a strategy call form', 'Assigned to Tunde'],
      ['tt', 'TikTok', 'How do I pay in instalments?', 'Assigned to Ada'] ] },
    'followup': { kind: 'tasks', app: 'Follow-ups', title: "Today's follow-ups", items: [
      ['Call back Chinedu Eze', 'Kemi', 'done'], ['Send payment plan to Funmi', 'Segun', 'done'],
      ['Site visit reminder, 3 buyers', 'Auto', 'done'], ['Follow up Brightline proposal', 'Tunde', 'overdue'] ] },
    'outreach': { kind: 'sequence', app: 'Outreach', title: 'Follow-up sequence', items: [
      ['Day 0', 'Welcome email', 'Sent'], ['Day 2', 'WhatsApp check-in', 'Delivered'],
      ['Day 4', 'Helpful guide', 'Opened'], ['Day 9', 'Book a call invite', 'Replied'] ], result: 'Sequence stopped: customer replied' },
    'dashboard': { kind: 'dashboard', app: 'Reports', title: 'This month', kpis: [['Enquiries', 248], ['Won', 37], ['Follow-up rate', 96, '%']],
      bars: [['Instagram', 82], ['Website', 64], ['Referral', 45], ['TikTok', 30]] },
    'contact': { kind: 'record', app: 'Enquiries', title: 'Your enquiry', from: 'Received', to: 'Call booked', fields: [
      ['Name', 'Your name'], ['Company', 'Your business'], ['Looking for', 'CRM build'],
      ['Reply', 'Within 1 business day'], ['Owner', 'Jeffrey U.'] ] },
    'careers': { kind: 'record', app: 'Hiring', title: 'New application', from: 'Applied', to: 'Interview', fields: [
      ['Role', 'CRM/Salesforce Support Intern'], ['Portfolio', 'Link received'], ['Resume', 'Saved to Drive'],
      ['Start', 'Flexible'], ['Reviewer', 'Jeffrey U.'] ] },
    'pricing': { kind: 'tasks', app: 'Launch Sprint', title: 'Build progress', items: [
      ['Roles and licences mapped', 'Week 1', 'done'], ['Lead capture and routing live', 'Week 1', 'done'],
      ['Pipeline and approvals built', 'Week 2', 'done'], ['Data migrated and deduplicated', 'Week 2', 'done'],
      ['Team trained, system handed over', 'Week 3', 'next', 'This week'] ] },
    'process': { kind: 'sequence', app: 'Build standard', title: 'Five fixed stages', items: [
      ['Stage 1', 'Capture and qualify', 'Done'], ['Stage 2', 'Convert', 'Done'], ['Stage 3', 'Close and govern', 'Approved'],
      ['Stage 4', 'Deliver and onboard', 'Live'], ['Stage 5', 'Retain', 'Monthly check'] ], result: 'Same standard, every client' },
    'blog': { kind: 'sequence', app: 'Timeline', title: 'One lead, fully tracked', items: [
      ['Day 0', 'Enquiry logged from Instagram', 'Logged'], ['Day 1', 'First follow-up sent', 'Sent'],
      ['Day 3', 'Site visit booked', 'Booked'], ['Day 7', 'Offer accepted', 'Won'] ], result: 'Every step in one place the business owns' },
    'toolkit': { kind: 'sequence', app: 'Follow-ups', title: 'Never-Lose-a-Lead cadence', items: [
      ['Day 1', 'Template 1: first reply', 'Sent'], ['Day 3-4', 'Template 2: check-in', 'Opened'],
      ['Day 7', 'Template 3: helpful nudge', 'Replied'], ['Day 14', 'Template 4: last touch', 'Not needed'] ], result: 'Lead replied, tracker updated' },
    'cases': { kind: 'dashboard', app: 'Reports', title: 'Pipeline health', kpis: [['Leads routed', 312], ['Unclaimed', 0], ['On-time follow-up', 98, '%']],
      bars: [['New', 70], ['Qualified', 52], ['Proposal', 34], ['Won', 22]], barsLabel: 'Deals by stage' },
    'about': { kind: 'list', app: 'Clients', title: 'Owned by the business', items: [
      ['web', 'Account', 'Brightline Logistics', 'Owner: Tunde'], ['wa', 'Account', 'Lekki Gardens buyers', 'Owner: Kemi'],
      ['call', 'Account', 'Adeyemi Family Office', 'Owner: Segun'], ['ig', 'Account', 'Harbour Homes', 'Owner: Ada'] ] }
  };
  const ICONS = { wa: 'W', ig: 'I', call: 'C', web: 'F', tt: 'T' };
  const buildScene = (s) => {
    let body = '';
    if (s.kind === 'record') {
      body = '<div class="crm-rows">' + s.fields.map(([l]) => '<div class="crm-row"><span class="crm-label">' + esc(l) + '</span><span class="crm-value"></span></div>').join('') + '</div>' +
        '<div class="crm-lane"><span class="crm-col">' + esc(s.from) + '</span><span class="crm-col crm-col-to">' + esc(s.to) + '</span><span class="crm-chip">' + esc(s.fields[0][1]) + '</span></div>';
    } else if (s.kind === 'list') {
      body = '<div class="crm-list">' + s.items.map(([k, ch, msg, act]) => '<div class="crm-item crm-step"><span class="crm-ch crm-ch-' + k + '">' + ICONS[k] + '</span><span class="crm-msg"><b>' + esc(ch) + '</b>' + esc(msg) + '</span><span class="crm-tag">' + esc(act) + '</span></div>').join('') + '</div>';
    } else if (s.kind === 'tasks') {
      body = '<div class="crm-list">' + s.items.map(([t, who, st, tag]) => '<div class="crm-task crm-step" data-state="' + st + '"><span class="crm-check"></span><span class="crm-msg">' + esc(t) + '<i>' + esc(who) + '</i></span><span class="crm-tag">' + esc(tag || (st === 'done' ? 'Done' : 'Reminder sent')) + '</span></div>').join('') + '</div>';
    } else if (s.kind === 'sequence') {
      body = '<div class="crm-seq">' + s.items.map(([d, t, st]) => '<div class="crm-seq-step crm-step"><span class="crm-seq-dot"></span><span class="crm-msg"><b>' + esc(d) + '</b>' + esc(t) + '</span><span class="crm-tag">' + esc(st) + '</span></div>').join('') + '</div><div class="crm-result">' + esc(s.result) + '</div>';
    } else if (s.kind === 'dashboard') {
      body = '<div class="crm-kpis">' + s.kpis.map(([l, n, u]) => '<div class="crm-kpi"><span class="crm-kpi-n" data-n="' + n + '" data-u="' + (u || '') + '">0</span><span class="crm-label">' + esc(l) + '</span></div>').join('') + '</div>' +
        '<div class="crm-bars"><span class="crm-label">' + esc(s.barsLabel || 'Enquiries by source') + '</span>' + s.bars.map(([l, v]) => '<div class="crm-bar"><span>' + esc(l) + '</span><i style="--w:' + v + '%"></i></div>').join('') + '</div>';
    }
    return '<div class="crm-win-bar"><span></span><span></span><span></span><b>' + esc(s.app) + '</b></div>' +
      '<div class="crm-win-head"><span class="crm-dot"></span><span class="crm-title">' + esc(s.title) + '</span>' +
      (s.kind === 'record' ? '<span class="crm-stage">' + esc(s.from) + '</span>' : '<span class="crm-live">Live</span>') + '</div>' + body +
      '<div class="crm-foot"><span class="crm-saved">' + (s.kind === 'record' ? 'Saved' : 'Up to date') + '</span></div>';
  };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  document.querySelectorAll('[data-crm-demo]').forEach((frame) => {
    const scene = CRM_SCENES[frame.dataset.crmDemo];
    if (!scene) return;
    frame.classList.add('has-crm-demo');
    const win = document.createElement('div');
    win.className = 'crm-win crm-kind-' + scene.kind;
    win.setAttribute('aria-hidden', 'true');
    win.innerHTML = buildScene(scene);
    frame.appendChild(win);

    let timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const reset = () => {
      timers.forEach(clearTimeout); timers = [];
      win.classList.remove('is-done', 'is-moved');
      win.querySelectorAll('.on, .is-typing, .is-filled').forEach((el) => el.classList.remove('on', 'is-typing', 'is-filled'));
      win.querySelectorAll('.crm-value').forEach((v) => { v.textContent = ''; });
      win.querySelectorAll('.crm-kpi-n').forEach((n) => { n.textContent = '0'; });
      const stage = win.querySelector('.crm-stage'); if (stage) stage.textContent = scene.from;
    };
    const finish = () => {
      win.querySelectorAll('.crm-step').forEach((el) => el.classList.add('on'));
      win.querySelectorAll('.crm-value').forEach((v, i) => { v.textContent = scene.fields[i][1]; v.parentNode.classList.add('is-filled'); });
      win.querySelectorAll('.crm-kpi-n').forEach((n) => { n.textContent = Number(n.dataset.n).toLocaleString() + n.dataset.u; });
      const stage = win.querySelector('.crm-stage'); if (stage) stage.textContent = scene.to;
      win.classList.add('is-moved', 'is-done');
    };
    const play = () => {
      reset();
      frame.classList.add('crm-open');
      if (reduceMotion) { finish(); return; }
      let t = 450;
      if (scene.kind === 'record') {
        win.querySelectorAll('.crm-value').forEach((v, i) => {
          const text = scene.fields[i][1];
          at(t, () => v.parentNode.classList.add('is-typing'));
          for (let c = 1; c <= text.length; c++) at(t + c * 40, () => { v.textContent = text.slice(0, c); });
          t += text.length * 40 + 160;
          at(t, () => { v.parentNode.classList.remove('is-typing'); v.parentNode.classList.add('is-filled'); });
        });
        at(t + 300, () => { win.classList.add('is-moved'); win.querySelector('.crm-stage').textContent = scene.to; });
        at(t + 1100, () => win.classList.add('is-done'));
      } else if (scene.kind === 'dashboard') {
        win.querySelectorAll('.crm-kpi-n').forEach((n) => {
          const target = Number(n.dataset.n);
          for (let f = 1; f <= 30; f++) at(t + f * 40, () => { n.textContent = Math.round(target * f / 30).toLocaleString() + n.dataset.u; });
        });
        win.querySelectorAll('.crm-step, .crm-bar').forEach((el, i) => at(t + 300 + i * 220, () => el.classList.add('on')));
        at(t + 1800, () => win.classList.add('is-done'));
      } else {
        win.querySelectorAll('.crm-step').forEach((el, i) => at(t + i * 700, () => el.classList.add('on')));
        at(t + win.querySelectorAll('.crm-step').length * 700 + 300, () => win.classList.add('is-done'));
      }
    };
    const close = () => { timers.forEach(clearTimeout); timers = []; frame.classList.remove('crm-open'); };
    if (frame.hasAttribute('data-crm-auto')) {
      // Stand-alone CRM panels play by themselves while on screen, and
      // replay a few seconds after each run finishes.
      let loop;
      const run = () => { play(); clearTimeout(loop); loop = setTimeout(run, reduceMotion ? 600000 : 11000); };
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          entries.forEach((e) => { if (e.isIntersecting) { if (!frame.classList.contains('crm-open')) run(); } else { clearTimeout(loop); timers.forEach(clearTimeout); timers = []; finish(); frame.classList.remove('crm-open'); } });
        }, { threshold: 0.35 }).observe(frame);
      } else run();
    } else if (canHover) {
      frame.addEventListener('mouseenter', play);
      frame.addEventListener('mouseleave', close);
    } else if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) play(); else close(); });
      }, { threshold: 0.6 });
      io.observe(frame);
    } else {
      play();
    }
  });

  // ---------------------------------------------------------------------
  // Lead destinations
  // ---------------------------------------------------------------------

  // Salesforce org that receives every Web-to-Lead submission
  // (Apex Flow Technologies, Enterprise Edition).
  const SALESFORCE_ORG_ID = '00Dd3000009jvOL';

  // HubSpot account (hello@apexflowspace.com, hosted in HubSpot's EU data
  // centre, so submissions must use the api-eu1 host). Each website form has
  // its own HubSpot form with matching fields.
  const HUBSPOT_SUBMIT_HOST = 'https://api-eu1.hsforms.com';
  const HUBSPOT_PORTAL_ID = '149687015';
  const HUBSPOT_FORM_STRATEGY_CALLS = 'bac3661d-f083-41b6-8f96-e52249e04f82';
  const HUBSPOT_FORM_CLARITY_SESSIONS = '3a9b4e27-aa6a-4609-9c38-3103d50e7a7c';
  const HUBSPOT_FORM_NEWSLETTER = '284ca014-0dfe-4a6d-9930-d15ebf8c78b2';
  const HUBSPOT_FORM_TOOLKIT = 'ec0ec2d0-d252-4bac-a26a-dbb115f8aef0';
  const HUBSPOT_FORM_CAREERS = '842b23fd-9386-4d40-80ca-0d0872265959';

  // Website chat assistant (js/chat.js, backed by the Supabase Edge Function
  // "chat"). Loaded from the same folder as this file so every page gets it.
  (() => {
    const me = document.querySelector('script[src*="js/main.js"]');
    if (!me || document.querySelector('script[data-af-chat]')) return;
    const s = document.createElement('script');
    s.src = me.src.replace(/js\/main\.js(\?.*)?$/, 'js/chat.js$1');
    s.defer = true;
    s.dataset.afChat = '1';
    document.body.appendChild(s);
  })();

  // Click tracking: anonymous page views and link/button clicks go to the
  // Supabase project "apex-flow-analytics" (table public.click_events, London
  // region). No cookies, no names, emails or form answers. The publishable key
  // can only insert rows; it cannot read them. The weekly marketing agent
  // reads the table. Skipped when the visitor's browser sends Do Not Track or
  // Global Privacy Control, and off the live domain.
  const ANALYTICS_URL = 'https://cnoxbpgsicdllxuiglkt.supabase.co/rest/v1/click_events';
  const ANALYTICS_KEY = 'sb_publishable_YvhDXxC4KMmmB6nFhFQVfQ_FkyNZjua';
  (() => {
    const optedOut = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
    if (optedOut || !/(^|\.)apexflowspace\.com$/.test(location.hostname) || !window.fetch) return;
    const cut = (s, n) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n) || null);
    let sid = null;
    try {
      sid = sessionStorage.getItem('af-sid');
      if (!sid) { sid = Math.random().toString(36).slice(2, 14); sessionStorage.setItem('af-sid', sid); }
    } catch (e) { sid = null; }
    const w = window.innerWidth;
    const device = w < 768 ? 'mobile' : (w < 1100 ? 'tablet' : 'desktop');
    const qs = new URLSearchParams(location.search);
    let ref = null;
    try { ref = document.referrer ? new URL(document.referrer).hostname : null; } catch (e) { ref = null; }
    const base = {
      page: cut(location.pathname, 300) || '/',
      session_id: sid,
      device,
      referrer: cut(ref, 300),
      utm_source: cut(qs.get('utm_source'), 100),
      utm_medium: cut(qs.get('utm_medium'), 100),
      utm_campaign: cut(qs.get('utm_campaign'), 100)
    };
    const send = (extra) => {
      try {
        fetch(ANALYTICS_URL, {
          method: 'POST',
          keepalive: true,
          headers: { apikey: ANALYTICS_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify(Object.assign({}, base, extra))
        }).catch(() => {});
      } catch (e) { /* never block the visitor */ }
    };
    send({ event_type: 'page_view' });
    const CTA_HREF = /clarity-session|contact\.html|toolkit|calendly\.com|mailto:|tel:|wa\.me|whatsapp/i;
    document.addEventListener('click', (e) => {
      const el = e.target.closest('a, button, [data-track]');
      if (!el) return;
      // Inside forms, only the submit button counts; typing and choices are never recorded.
      if (el.closest('form') && !(el.type === 'submit')) return;
      const href = el.getAttribute('href') || '';
      let target = null;
      if (href && !href.startsWith('#')) {
        try { const u = new URL(href, location.href); target = u.origin === location.origin ? u.pathname : u.hostname + u.pathname; } catch (err) { target = null; }
        if (/^mailto:|^tel:/i.test(href)) target = href.split(':')[0];
      }
      send({
        event_type: 'click',
        label: cut(el.dataset.track || el.getAttribute('aria-label') || el.textContent, 200),
        target: cut(target, 500),
        element_id: cut(el.id, 100),
        is_cta: el.classList.contains('btn') || el.hasAttribute('data-track') || CTA_HREF.test(href)
      });
    }, { capture: true, passive: true });
  })();

  // Reads and trims the first/last name boxes of a form. Salesforce and
  // HubSpot both take them as separate fields.
  function readName_(firstSelector, lastSelector) {
    const firstName = (document.querySelector(firstSelector)?.value || '').trim();
    const lastName = (document.querySelector(lastSelector)?.value || '').trim();
    return { firstName, lastName, fullName: [firstName, lastName].filter(Boolean).join(' ') };
  }

  // Each page can hold more than one reCAPTCHA checkbox (for example a
  // page form plus the footer newsletter). With automatic rendering,
  // widget ids follow page order, so this finds the widget inside `scope`
  // and reads only that one.
  function captchaFor_(scope) {
    const el = scope ? scope.querySelector('.g-recaptcha') : null;
    if (!el || typeof grecaptcha === 'undefined') return { token: '', reset: () => {} };
    const id = Array.from(document.querySelectorAll('.g-recaptcha')).indexOf(el);
    let token = '';
    try { token = grecaptcha.getResponse(id); } catch (err) { token = ''; }
    return {
      token,
      reset: () => { try { grecaptcha.reset(id); } catch (err) { /* ignore */ } }
    };
  }

  // Lead.Company is required by Salesforce. Forms that don't collect a
  // company (toolkit download, newsletter) fall back to the email's
  // domain rather than submitting a blank value the Lead would reject.
  function companyFromEmail_(email) {
    const domain = (email || '').split('@')[1];
    return domain || 'Unknown';
  }

  // Fires a submission at Salesforce Web-to-Lead, silently, via a hidden
  // iframe target. Web-to-Lead's servlet doesn't send CORS headers, so a
  // fetch() here would always reject even on success. A hidden form POST
  // targeting a same-page iframe is the standard pattern: the browser
  // navigates the (invisible) iframe instead of the real page, and we
  // never need to read a response. Any failure here is swallowed so it
  // can never block or break the other submission paths.
  function submitToSalesforceWebToLead(fields) {
    try {
      let iframe = document.querySelector('#sf-w2l-target');
      if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'sf-w2l-target';
        iframe.name = 'sf-w2l-target';
        iframe.style.display = 'none';
        document.body.appendChild(iframe);
      }

      const sfForm = document.createElement('form');
      sfForm.action = 'https://webto.salesforce.com/servlet/servlet.WebToLead?encoding=UTF-8';
      sfForm.method = 'POST';
      sfForm.target = 'sf-w2l-target';
      sfForm.style.display = 'none';

      const allFields = Object.assign({ oid: SALESFORCE_ORG_ID, lead_source: 'Web' }, fields);
      Object.entries(allFields).forEach(([name, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value || '';
        sfForm.appendChild(input);
      });

      document.body.appendChild(sfForm);
      sfForm.submit();
      sfForm.remove();
    } catch (err) {
      // Best-effort only: never surface this to the visitor.
    }
  }

  // fetch() with a time limit, so a slow or blocked service can never
  // leave a visitor staring at a form with no message.
  async function fetchWithTimeout(url, options, ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms || 10000);
    try {
      return await fetch(url, Object.assign({}, options, { signal: controller.signal }));
    } finally {
      clearTimeout(timer);
    }
  }

  // Sends a contact to HubSpot through the public Forms Submission API
  // (no API key needed, CORS enabled). Blank values are skipped. Resolves
  // when HubSpot accepts the submission, rejects otherwise.
  async function submitToHubSpot(formGuid, properties) {
    const fields = Object.entries(properties)
      .filter(([, value]) => value)
      .map(([name, value]) => ({ objectTypeId: '0-1', name, value: String(value) }));
    const res = await fetchWithTimeout(
      HUBSPOT_SUBMIT_HOST + '/submissions/v3/integration/submit/' + HUBSPOT_PORTAL_ID + '/' + formGuid,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields,
          context: { pageUri: window.location.href, pageName: document.title }
        })
      },
      8000
    );
    if (!res.ok) throw new Error('HubSpot rejected the submission (' + res.status + ')');
  }

  // Sends JSON to a Google Apps Script web app. Only the careers form uses
  // this, to save the resume file to Google Drive > Careers. The script's
  // doPost() reads e.postData.contents as raw JSON. Content-Type text/plain
  // keeps this a CORS "simple request", because Apps Script cannot answer a
  // preflight OPTIONS call.
  async function postToAppsScript(url, payload) {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }, 15000);
    return res.json();
  }

  // The Salesforce org has Web-to-Lead reCAPTCHA turned off, and it
  // silently drops any lead that carries captcha_settings for a key it
  // doesn't have. So nothing is sent while that's off; the on-page
  // reCAPTCHA still gates submission. If reCAPTCHA is enabled in the org
  // (key name Apex_Flow_Web_to_Lead), set this to true.
  const SALESFORCE_CAPTCHA_ENABLED = false;

  function salesforceCaptchaSettings_(captchaToken) {
    if (!SALESFORCE_CAPTCHA_ENABLED) return {};
    return {
      captcha_settings: JSON.stringify({
        keyname: 'Apex_Flow_Web_to_Lead',
        fallback: 'true',
        orgId: SALESFORCE_ORG_ID,
        ts: String(Date.now())
      }),
      'g-recaptcha-response': captchaToken
    };
  }

  const CAPTCHA_MESSAGE = 'Please check the "I\'m not a robot" box before submitting.';
  const NAME_MESSAGE = 'Please enter your first name and last name.';

  // ---------------------------------------------------------------------
  // Toolkit download (toolkit.html)
  // ---------------------------------------------------------------------
  const toolkitForm = document.querySelector('#toolkit-form');
  if (toolkitForm) {
    toolkitForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = toolkitForm.querySelector('button[type="submit"]');
      const downloadBox = document.querySelector('#toolkit-download');
      const errorEl = document.querySelector('#toolkit-error');
      const showError = (text) => {
        if (!errorEl) return;
        errorEl.textContent = text;
        errorEl.style.display = 'block';
      };

      const name = readName_('#toolkit-first-name', '#toolkit-last-name');
      if (!name.firstName || !name.lastName) { showError(NAME_MESSAGE); return; }
      const captcha = captchaFor_(toolkitForm);
      if (!captcha.token) { showError(CAPTCHA_MESSAGE); return; }
      if (errorEl) errorEl.style.display = 'none';

      const email = (document.querySelector('#toolkit-email')?.value || '').trim();

      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Preparing your download...'; }
      try {
        submitToSalesforceWebToLead(Object.assign({
          retURL: 'https://apexflowspace.com/toolkit.html',
          first_name: name.firstName,
          last_name: name.lastName,
          email: email,
          company: companyFromEmail_(email),
          Web_Source__c: 'Resource Download'
        }, salesforceCaptchaSettings_(captcha.token)));

        // HubSpot also sends the follow-up email with the toolkit link
        // (set up on the "Website Toolkit Downloads" form in HubSpot).
        await submitToHubSpot(HUBSPOT_FORM_TOOLKIT, {
          email: email,
          firstname: name.firstName,
          lastname: name.lastName
        }).catch(() => {});
      } finally {
        // A HubSpot problem never blocks the download itself.
        toolkitForm.style.display = 'none';
        if (downloadBox) {
          downloadBox.style.display = 'block';
          // Auto-start the download instead of making them click a second
          // time. This fires from the same click-derived handler as the
          // submit, so browsers treat it as a real user-initiated download.
          const downloadLink = document.querySelector('#toolkit-download-link');
          if (downloadLink) downloadLink.click();
        }
        captcha.reset();
      }
    });
  }

  // ---------------------------------------------------------------------
  // Newsletter (footer of most pages)
  // ---------------------------------------------------------------------
  const newsletterForm = document.querySelector('#newsletter-form');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = document.querySelector('#newsletter-status');
      const submitBtn = newsletterForm.querySelector('button[type="submit"]');
      const showStatus = (color, text) => {
        if (!status) return;
        status.style.color = color;
        status.textContent = text;
        status.style.display = 'block';
      };

      const name = readName_('#newsletter-first-name', '#newsletter-last-name');
      if (!name.firstName || !name.lastName) { showStatus('#e2555a', NAME_MESSAGE); return; }
      const captcha = captchaFor_(newsletterForm.closest('.footer-newsletter-form-wrap') || newsletterForm);
      if (!captcha.token) {
        showStatus('#e2555a', 'Please check the "I\'m not a robot" box before subscribing.');
        return;
      }

      const email = (document.querySelector('#newsletter-email')?.value || '').trim();

      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Subscribing...'; }

      submitToSalesforceWebToLead(Object.assign({
        retURL: window.location.href,
        first_name: name.firstName,
        last_name: name.lastName,
        email: email,
        company: companyFromEmail_(email),
        Web_Source__c: 'Newsletter'
      }, salesforceCaptchaSettings_(captcha.token)));

      // HubSpot runs the email marketing, so its answer decides what the
      // visitor sees: "subscribed" only once HubSpot has accepted them.
      try {
        await submitToHubSpot(HUBSPOT_FORM_NEWSLETTER, {
          email: email,
          firstname: name.firstName,
          lastname: name.lastName
        });
        newsletterForm.reset();
        showStatus('var(--blue)', "You're subscribed. Thanks for signing up.");
      } catch (err) {
        showStatus('#e2555a', "We couldn't sign you up just now. Please try again, or email hello@apexflowspace.com.");
      } finally {
        captcha.reset();
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Subscribe'; }
      }
    });
  }

  // ---------------------------------------------------------------------
  // Careers (careers.html). The resume file goes to Google Drive > Careers
  // through a small Apps Script (the form's action URL), which returns the
  // file's Drive link. The application itself goes to Salesforce
  // Web-to-Lead (Web Source "Careers"), where an automation turns it into a
  // Job Application and a ClickUp task, and the applicant goes to HubSpot.
  // ---------------------------------------------------------------------
  const careersForm = document.querySelector('#careers-form');
  if (careersForm) {
    const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5MB

    const fileToBase64 = (file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = () => reject(new Error('Could not read the file'));
      reader.readAsDataURL(file);
    });

    careersForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = careersForm.querySelector('button[type="submit"]');
      const successBox = document.querySelector('#careers-success');
      const errorBox = document.querySelector('#careers-error');
      const resumeInput = document.querySelector('#careers-resume');
      const resumeFile = resumeInput?.files?.[0];
      const showError = (text) => {
        if (!errorBox) return;
        errorBox.textContent = text;
        errorBox.style.display = 'block';
      };

      if (errorBox) errorBox.style.display = 'none';

      const name = readName_('#careers-first-name', '#careers-last-name');
      if (!name.firstName || !name.lastName) { showError(NAME_MESSAGE); return; }

      if (resumeFile && resumeFile.size > MAX_RESUME_BYTES) {
        showError('That file is over 5MB. Please attach a smaller PDF or Word doc.');
        return;
      }

      const captcha = captchaFor_(careersForm);
      if (!captcha.token) { showError(CAPTCHA_MESSAGE); return; }

      const email = (document.querySelector('#careers-email')?.value || '').trim();
      const phone = (document.querySelector('#careers-phone')?.value || '').trim();
      const role = document.querySelector('#careers-role')?.value || '';

      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting...'; }
      try {
        // A static site has no file-upload endpoint, so the resume is
        // base64-encoded here and the Apps Script turns it back into a real
        // file in Drive > Careers. If that fails, the application is still
        // sent and the applicant is asked to email the resume instead.
        let resumeUrl = '';
        if (resumeFile) {
          try {
            const saved = await postToAppsScript(careersForm.action, {
              firstName: name.firstName,
              lastName: name.lastName,
              role: role,
              resumeBase64: await fileToBase64(resumeFile),
              resumeFileName: resumeFile.name,
              resumeMimeType: resumeFile.type
            });
            if (saved && saved.result === 'success') resumeUrl = saved.fileUrl || '';
          } catch (err) {
            resumeUrl = '';
          }
        }

        submitToSalesforceWebToLead(Object.assign({
          retURL: 'https://apexflowspace.com/careers.html',
          first_name: name.firstName,
          last_name: name.lastName,
          email: email,
          phone: phone,
          company: 'Careers applicant',
          description: document.querySelector('#careers-why')?.value || '',
          Web_Source__c: 'Careers',
          Careers_Role__c: role,
          Careers_Portfolio_URL__c: (document.querySelector('#careers-portfolio')?.value || '').trim(),
          Careers_Resume_URL__c: resumeUrl,
          Careers_Earliest_Start__c: (document.querySelector('#careers-availability')?.value || '').trim()
        }, salesforceCaptchaSettings_(captcha.token)));

        await submitToHubSpot(HUBSPOT_FORM_CAREERS, {
          email: email,
          firstname: name.firstName,
          lastname: name.lastName,
          phone: phone
        }).catch(() => {});

        careersForm.style.display = 'none';
        if (successBox) {
          successBox.style.display = 'block';
          if (resumeFile && !resumeUrl) {
            const note = document.createElement('p');
            note.style.cssText = 'margin-top:12px; font-size:14px;';
            note.textContent = "Your application is in, but your resume didn't upload. Please email it to hello@apexflowspace.com with your name in the subject line.";
            successBox.appendChild(note);
          }
        }
      } catch (err) {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit Application';
        }
        showError('Something went wrong sending that. Please email hello@apexflowspace.com with your resume attached instead.');
      } finally {
        captcha.reset();
      }
    });
  }

  // ---------------------------------------------------------------------
  // Clarity Session landing page (clarity-session.html)
  // ---------------------------------------------------------------------
  const clarityForm = document.querySelector('#clarity-form');
  if (clarityForm) {
    clarityForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = document.querySelector('#clarity-status');
      const submitBtn = clarityForm.querySelector('button[type="submit"]');
      const showStatus = (color, text) => {
        if (!status) return;
        status.style.color = color;
        status.textContent = text;
        status.style.display = 'block';
      };

      const name = readName_('#clarity-first-name', '#clarity-last-name');
      if (!name.firstName || !name.lastName) { showStatus('#e2555a', NAME_MESSAGE); return; }
      const setup = Array.from(clarityForm.querySelectorAll('input[name="setup"]:checked')).map((el) => el.value);
      if (setup.length === 0) {
        showStatus('#e2555a', 'Please tick at least one option under Current Setup.');
        return;
      }
      const captcha = captchaFor_(clarityForm);
      if (!captcha.token) { showStatus('#e2555a', CAPTCHA_MESSAGE); return; }

      if (submitBtn) submitBtn.disabled = true;
      try {
        const email = (document.querySelector('#clarity-email')?.value || '').trim();
        const company = (document.querySelector('#clarity-company')?.value || '').trim();
        const bottleneck = document.querySelector('#clarity-bottleneck')?.value || '';
        const summary = 'Clarity Session request. Current setup: ' + setup.join(', ') + '. Biggest bottleneck: ' + bottleneck;

        submitToSalesforceWebToLead(Object.assign({
          retURL: 'https://apexflowspace.com/clarity-session.html',
          first_name: name.firstName,
          last_name: name.lastName,
          email: email,
          company: company || companyFromEmail_(email),
          Service_Interest__c: 'Free Clarity Session',
          description: summary,
          // Separate answers for the ClickUp task (Current Setup labels,
          // Biggest Bottleneck dropdown). Values must match ClickUp's options.
          Current_Setup__c: setup.join(';'),
          Biggest_Bottleneck__c: bottleneck,
          Web_Source__c: 'Clarity Session Landing Page'
        }, salesforceCaptchaSettings_(captcha.token)));

        // HubSpot is best-effort: a failure shouldn't stop the visitor from
        // booking, and the Salesforce lead has already been sent.
        await submitToHubSpot(HUBSPOT_FORM_CLARITY_SESSIONS, {
          email: email,
          firstname: name.firstName,
          lastname: name.lastName,
          company: company,
          // Checkbox properties take their values joined with ";".
          current_setup: setup.join(';'),
          biggest_bottleneck: bottleneck
        }).catch(() => {});
        clarityForm.reset();
      } finally {
        showStatus('var(--blue)', "Thanks, that's in. Taking you to the calendar to pick a time...");
        window.location.href = 'https://calendly.com/hello-apexflowspace/30min';
        if (submitBtn) submitBtn.disabled = false;
        captcha.reset();
      }
    });
  }

  // ---------------------------------------------------------------------
  // Strategy call (contact.html)
  // ---------------------------------------------------------------------
  const form = document.querySelector('#contact-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = document.querySelector('#form-status');
      const submitBtn = form.querySelector('button[type="submit"]');
      const showStatus = (color, text) => {
        if (!status) return;
        status.style.color = color;
        status.textContent = text;
        status.style.display = 'block';
      };

      const name = readName_('#first-name', '#last-name');
      if (!name.firstName || !name.lastName) { showStatus('#e2555a', NAME_MESSAGE); return; }
      const captcha = captchaFor_(form);
      if (!captcha.token) { showStatus('#e2555a', CAPTCHA_MESSAGE); return; }

      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending...'; }
      try {
        const payload = {
          firstName: name.firstName,
          lastName: name.lastName,
          workEmail: (document.querySelector('#email')?.value || '').trim(),
          company: (document.querySelector('#company')?.value || '').trim(),
          teamSize: document.querySelector('#team-size')?.value || '',
          industry: document.querySelector('#industry')?.value || '',
          lookingFor: document.querySelector('#interest')?.value || '',
          pipeline: document.querySelector('#message')?.value || ''
        };

        // Persona is NOT sent from here: Salesforce works it out from
        // Industry, so internal persona codes never appear on the website.
        submitToSalesforceWebToLead(Object.assign({
          retURL: 'https://apexflowspace.com/contact.html',
          first_name: payload.firstName,
          last_name: payload.lastName,
          email: payload.workEmail,
          company: payload.company || companyFromEmail_(payload.workEmail),
          industry: payload.industry,
          Team_Size__c: payload.teamSize,
          Service_Interest__c: payload.lookingFor,
          description: payload.pipeline,
          Web_Source__c: 'Contact Form'
        }, salesforceCaptchaSettings_(captcha.token)));

        // HubSpot runs alongside but never holds up the visitor's message.
        // Salesforce sends the lead on to ClickUp (Lead Generation).
        submitToHubSpot(HUBSPOT_FORM_STRATEGY_CALLS, {
          email: payload.workEmail,
          firstname: payload.firstName,
          lastname: payload.lastName,
          company: payload.company,
          team_size: payload.teamSize,
          industry: payload.industry,
          what_are_you_looking_for: payload.lookingFor,
          tell_us_about_your_current_pipeline: payload.pipeline
        }).catch(() => {});

        form.reset();
        showStatus('var(--blue)', "Thanks, that's in. We reply to strategy call requests within 1 business day.");
      } catch (err) {
        showStatus('#e2555a', 'Something went wrong sending that. Please email hello@apexflowspace.com directly and we will get back to you.');
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Request a Strategy Call'; }
        captcha.reset();
      }
    });
  }
});
