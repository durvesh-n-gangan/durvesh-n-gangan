// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The city page's tools: repo details, zoom, full screen, pictures to save,
// two dates side by side, four small games, embed code, and a high-contrast
// mode without motion. index.html calls GitWorldTools(api) once the city is in.
// Nothing here sends anything anywhere; scores and choices stay in the browser.
window.GitWorldTools = (api) => {
  const { T, city, info } = api, $ = (id) => document.getElementById(id);
  const TALL = city.height || 260; // how tall the picture is, for its 900 (or 420) width
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('gitworld-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('gitworld-' + k, JSON.stringify(v)); } catch {} } };
  // el('button', { onclick, class: 'x' }, 'text', child…): text is always text, never markup.
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); }
    e.append(...kids.filter((x) => x != null && x !== false)); return e;
  };
  const svgEl = (tag, attrs, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e; };
  const button = (text, onclick, more = {}) => el('button', { type: 'button', onclick, ...more }, text);
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const rng = (a) => () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffle = (list, R) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const level = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
  const dayBack = (k) => new Date(Date.parse(city.date + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
  const nice = (iso, locale = api.locale) => new Date(iso + 'T12:00:00Z').toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const size = (kb) => (kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB');
  const user = info.user || 'My', stage = document.querySelector('.stage'), zoomer = document.querySelector('.zoomer');
  const publicRepos = () => city.buildings.filter((b) => !b.private && !b.profile);

  // ---- Zoom: buttons, + - 0 on the keyboard, a trackpad pinch, two fingers.
  // Once zoomed in, drag to look around.
  let z = 1, ox = 0, oy = 0;
  const place = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    ox = Math.min(0, Math.max(w - w * z, ox)); oy = Math.min(0, Math.max(h - h * z, oy));
    zoomer.style.transform = z === 1 ? '' : `translate(${ox}px, ${oy}px) scale(${z})`;
    stage.classList.toggle('zoomed', z > 1);
    zin.disabled = z >= 6; zout.hidden = zero.hidden = z === 1;
    api.hideTip();
  };
  const zoomAt = (next, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) => {
    next = Math.min(6, Math.max(1, next)); if (next < 1.02) next = 1;
    ox = cx - ((cx - ox) / z) * next; oy = cy - ((cy - oy) / z) * next; z = next; place();
  };
  const zin = button('+', () => zoomAt(z * 1.5), { 'aria-label': T('Zoom in'), title: T('Zoom in') }), zout = button('−', () => zoomAt(z / 1.5), { 'aria-label': T('Zoom out'), title: T('Zoom out') }), zero = button('⟲', () => zoomAt(1), { 'aria-label': T('Reset zoom'), title: T('Reset zoom') });
  // (the 3D city has its own buttons; see city3d.js)
  api.button3d = button('3D', () => { zoomAt(1); api.open3d(true); }, { class: 'to3d', 'aria-label': T('See the city in 3D'), title: T('See the city in 3D') });
  stage.append(el('div', { class: 'zoombar' }, window.WebGLRenderingContext && api.button3d, zero, zout, zin));
  const at = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left - stage.clientLeft, e.clientY - r.top - stage.clientTop]; };
  stage.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoomAt(z * Math.exp(-e.deltaY / 120), ...at(e)); }, { passive: false });
  const fingers = new Map(); let moved = false, gap = 0;
  stage.addEventListener('pointerdown', (e) => {
    if (!fingers.size) moved = false; // whatever came before, this may be a plain click
    if (e.target.closest('.zoombar, .nav, .play-layer canvas')) return;
    fingers.set(e.pointerId, at(e));
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  addEventListener('pointermove', (e) => {
    const from = fingers.get(e.pointerId); if (!from) return;
    const to = at(e);
    if (fingers.size === 2) {
      fingers.set(e.pointerId, to);
      const [a, b] = [...fingers.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (gap > 10) zoomAt(z * (g / gap), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; moved = true; return;
    }
    if (z === 1 || (!moved && Math.hypot(to[0] - from[0], to[1] - from[1]) < 5)) return;
    moved = true; stage.classList.add('drag'); ox += to[0] - from[0]; oy += to[1] - from[1]; fingers.set(e.pointerId, to); place();
  });
  const lift = (e) => { fingers.delete(e.pointerId); stage.classList.remove('drag'); };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  // A drag that ends on a building is not a click on it.
  stage.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  stage.addEventListener('dragstart', (e) => e.preventDefault());
  addEventListener('resize', () => { if (z > 1) place(); });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || !$('drawer').hidden || api.in3d()) return;
    if (e.key === '+' || e.key === '=') zoomAt(z * 1.5); else if (e.key === '-') zoomAt(z / 1.5); else if (e.key === '0') zoomAt(1);
  });

  // ---- Repo details, opened by clicking a building.
  const drawer = $('drawer'); let opener = null;
  const closeDrawer = () => { if (drawer.hidden) return; drawer.hidden = true; if (opener) opener.focus({ preventScroll: true }); opener = null; };
  function calendar(days) {
    const weeks = 26, last = new Date(city.date + 'T12:00:00Z').getUTCDay(), s = svgEl('svg', { viewBox: `0 0 ${weeks * 13} 91`, class: 'cal', role: 'img', 'aria-label': T('The last 26 weeks') });
    for (let k = 0; k < weeks * 7; k++) {
      const col = weeks - 1 - Math.floor((k + 6 - last) / 7), row = (((last - k) % 7) + 7) % 7; if (col < 0) continue;
      const d = dayBack(k), n = days[d] || 0, r = svgEl('rect', { x: col * 13 + 1, y: row * 13 + 1, width: 11, height: 11, rx: 2 });
      if (n) r.setAttribute('class', 'l' + level(n));
      const t = svgEl('title', {}); t.textContent = nice(d) + ': ' + n; r.append(t); s.append(r);
    }
    return s;
  }
  function details(b0, from) {
    const b = city.buildings.find((x) => x.name === b0.name) || b0, days = b.days || {}, facts = [[T('Language used'), b.language || T('None yet')], [T('Stars'), String(b.stars || 0)]];
    if (b.created) facts.push([T('Created'), nice(b.created)]);
    if (b.pushed) facts.push([T('Last push'), nice(b.pushed) + ' (' + api.ago(b.pushed) + ')']);
    if (b.commits != null) facts.push([T('Commits in a year'), String(b.commits)]);
    facts.push([T('Open issues'), String(b.issues || 0)]);
    if (b.ci) facts.push([T('Checks'), T({ pass: 'Checks passing', fail: 'Checks failing', running: 'Checks running' }[b.ci])]);
    const dl = el('dl'); for (const [k, v] of facts) dl.append(el('dt', {}, k), el('dd', {}, v));
    if (b.color) { const dot = el('span', { class: 'dot' }); dot.style.background = b.color; dl.querySelector('dd').prepend(dot); }
    const close = button('×', closeDrawer, { class: 'x', 'aria-label': T('Close') }), status = el('p', { role: 'status' });
    drawer.replaceChildren(close, el('h2', {}, b.profile ? T('{name} (this profile)', { name: b.name }) : b.name), dl,
      ...(b.days ? [el('p', {}, el('b', {}, T('The last 26 weeks'))), calendar(days), el('p', {}, Object.keys(days).length ? T('Each square is a day; a stronger green means more commits.') : T('No commits in the last 26 weeks.'))] : []),
      el('div', { class: 'row' }, el('a', { class: 'main', href: b.url, target: '_blank', rel: 'noopener' }, T('Open on GitHub ↗')),
        button(T('Save a trading card'), (e) => save(e.currentTarget, status, () => tradingCard(b), b.name + '-card.png')),
        button(T('Copy its link'), async (e) => { const u = new URL(location.href), p = new URLSearchParams(); if (api.current() !== api.owner()) p.set('theme', api.current()); p.set('repo', b.name); u.hash = p; copyText(e.currentTarget, u.href, 'Copy its link', 'Link copied'); })), status);
    drawer.setAttribute('aria-label', b.name); drawer.hidden = false; $('tip').hidden = true; opener = from || null; close.focus({ preventScroll: true });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !drawer.hidden) { e.stopPropagation(); closeDrawer(); } });
  document.addEventListener('pointerdown', (e) => { if (!drawer.hidden && !drawer.contains(e.target)) { opener = null; closeDrawer(); } });
  let picker = null; // a game can take over the clicks on buildings
  api.onPick = (b, from) => { if (picker) picker(b, from); else details(b, from); };

  async function copyText(btn, text, label, done) {
    try { await navigator.clipboard.writeText(text); btn.textContent = T(done); setTimeout(() => { btn.textContent = T(label); }, 1800); } catch { window.prompt(T(label), text); }
  }

  // ---- Full screen: the city alone, drifting slowly from end to end.
  function fullScreen() {
    const from = document.activeElement, img = el('img', { src: api.src(api.current(), true), alt: $('city').alt }), box = el('div', { class: 'cinema', role: 'dialog', 'aria-modal': 'true', 'aria-label': T('Full screen') });
    let sleep = 0, native = false;
    const fitIt = () => { const fits = innerWidth / innerHeight >= 900 / TALL, still = document.documentElement.classList.contains('hc'); box.classList.toggle('fits', fits || still); box.classList.toggle('pans', !fits && !still); img.style.setProperty('--far', innerWidth - innerHeight * (900 / TALL) + 'px'); };
    const wake = () => { box.classList.remove('idle'); clearTimeout(sleep); sleep = setTimeout(() => box.classList.add('idle'), 2600); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); end(); } else if (e.key === 'Tab') { e.preventDefault(); out.focus(); } else wake(); };
    const left = () => { if (native && !document.fullscreenElement) end(); };
    const end = () => {
      if (!box.isConnected) return;
      box.remove(); clearTimeout(sleep); removeEventListener('resize', fitIt); document.removeEventListener('keydown', key, true); document.removeEventListener('fullscreenchange', left);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      from?.focus?.({ preventScroll: true });
    };
    const out = button(T('Close') + ' ✕', end);
    box.append(img, out); document.body.append(box); fitIt(); wake(); out.focus();
    box.addEventListener('pointermove', wake); box.addEventListener('pointerdown', wake); addEventListener('resize', fitIt); document.addEventListener('keydown', key, true); document.addEventListener('fullscreenchange', left);
    // Phones without real full screen still get the whole window.
    if (box.requestFullscreen) box.requestFullscreen().then(() => { native = true; }).catch(() => {});
  }

  // ---- Pictures to save, drawn on a canvas in this browser.
  // The city's own file, with its flickering signs held fully lit.
  async function load(url) {
    const file = await fetch(url); if (!file.ok) throw new Error('no picture');
    const text = (await file.text()).replace('</style>', '[style*="neon"]{animation:none!important}</style>'), blob = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    try { return await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('image')); im.src = blob; }); } finally { setTimeout(() => URL.revokeObjectURL(blob), 5000); }
  }
  const board = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: false })]; };
  const themeFile = (phone) => api.fileOf(api.current(), phone) + api.bust;
  const MONO = 'ui-monospace, Menlo, "DejaVu Sans Mono", Consolas, monospace', SANS = '-apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
  const write = (c, s, x, y, font, fill, align = 'left', max = 0) => { c.fillStyle = fill; c.textAlign = align; c.font = font; if (max) { let px = +font.match(/(\d+)px/)[1]; while (px > 12 && c.measureText(s).width > max) { px -= 2; c.font = font = font.replace(/\d+px/, px + 'px'); } while (s.length > 2 && c.measureText(s).width > max) s = s.slice(0, -2) + '…'; } c.fillText(s, x, y); };
  const rounded = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  async function save(btn, status, make, name) {
    btn.disabled = true; status.textContent = T('Drawing…');
    try {
      const canvas = await make(), blob = await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('empty'))), 'image/png')), url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
      status.textContent = T('Saved: {name}', { name });
    } catch { status.textContent = T('Could not draw the picture. Please try again.'); }
    btn.disabled = false;
  }
  // The middle colour of a row of the picture, ignoring signs and stars.
  const rowColour = (ctx, w, y) => { const d = ctx.getImageData(0, y, w, 1).data, ch = [[], [], []]; for (let x = Math.floor(w * 0.04); x < w * 0.96; x += 3) for (let i = 0; i < 3; i++) ch[i].push(d[x * 4 + i]); return ch.map((v) => v.sort((a, b) => a - b)[v.length >> 1]); };
  const css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`, shade = (c, k) => c.map((v) => (k < 0 ? v * (1 + k) : v + (255 - v) * k));
  // A wallpaper: the city along the bottom, and its own sky carried up to the
  // top, where the clock and icons go. The two text labels are left out.
  async function wallpaper(phone) {
    const [w, h] = phone ? [1170, 2532] : [2560, 1440], wide = phone ? 420 : 900, k = w / wide, ch = Math.round(TALL * k), below = phone ? 210 : 56, y0 = h - ch - below, img = await load(themeFile(phone));
    const [cityBoard, a] = board(w, ch); a.drawImage(img, 0, 0, w, ch);
    const top = rowColour(a, w, Math.round(33 * k)), ground = rowColour(a, w, Math.round((TALL - 3) * k)), [canvas, c] = board(w, h), dark = (info.themes.find((t) => t.name === api.current()) || {}).mode !== 'light';
    const g = c.createLinearGradient(0, 0, 0, y0 + 40 * k); g.addColorStop(0, css(shade(top, dark ? -0.45 : -0.12))); g.addColorStop(1, css(top)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = css(ground); c.fillRect(0, y0 + ch * 0.9, w, h);
    if (dark) { const R = rng(hash(api.current())); for (let i = 0; i < (phone ? 150 : 170); i++) { c.fillStyle = `rgba(255,255,255,${(0.25 + R() * 0.6).toFixed(2)})`; c.beginPath(); c.arc(R() * w, R() * y0 * 0.95, 0.8 + R() * R() * 3.2, 0, 7); c.fill(); } }
    a.globalCompositeOperation = 'destination-out'; // clear the labels, fading into the sky above
    const f = a.createLinearGradient(0, 27 * k, 0, 35 * k); f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = f; a.fillRect(0, 0, w, 35 * k);
    c.drawImage(cityBoard, 0, y0); return canvas;
  }
  const waves = (c, x, y, w, n) => { for (let j = 0; j < n; j++) { c.beginPath(); for (let i = 0; i <= w; i += 4) c[i ? 'lineTo' : 'moveTo'](x + i, y + j * 16 + Math.sin(i / 14) * 5); c.stroke(); } };
  async function postcard() {
    const deep = Math.round((1720 * TALL) / 900), [canvas, c] = board(1800, 683 + deep), img = await load(themeFile(false)), paper = '#fbf6ea', ink = '#33291f', tall = city.buildings.reduce((a, b) => (b.h > a.h ? b : a));
    c.fillStyle = paper; c.fillRect(0, 0, 1800, 683 + deep);
    c.save(); rounded(c, 40, 40, 1720, deep, 14); c.clip(); c.drawImage(img, 40, 40, 1720, deep); c.restore(); c.translate(0, deep - 497);
    write(c, 'Greetings from', 90, 660, 'italic 58px ' + SERIF, '#8a4b2a'); write(c, `${user}'s city`, 90, 752, 'bold 84px ' + SERIF, ink, 'left', 1060);
    write(c, `${city.buildings.length} buildings` + (city.contributions ? ` · ${city.contributions} contributions this year` : ''), 90, 826, '34px ' + SANS, '#6b5a48', 'left', 1060);
    c.strokeStyle = '#cdbfa8'; c.lineWidth = 2; for (const y of [930, 1000, 1070]) { c.beginPath(); c.moveTo(90, y); c.lineTo(1060, y); c.stroke(); }
    // the stamp, with its perforated edge and the tallest tower on it
    const x = 1470, y = 590, w = 240, h = 300; c.fillStyle = '#ffffff'; c.shadowColor = 'rgba(60,40,20,0.35)'; c.shadowBlur = 14; c.fillRect(x, y, w, h); c.shadowBlur = 0; c.fillStyle = paper;
    for (let i = 0; i <= 12; i++) for (const yy of [y, y + h]) { c.beginPath(); c.arc(x + (i * w) / 12, yy, 6.5, 0, 7); c.fill(); }
    for (let i = 0; i <= 15; i++) for (const xx of [x, x + w]) { c.beginPath(); c.arc(xx, y + (i * h) / 15, 6.5, 0, 7); c.fill(); }
    const cut = Math.max(130, tall.h + 24), cw = (cut * 10) / 11, cx = Math.max(0, Math.min(900 - cw, tall.x + tall.w / 2 - cw / 2)), [big, b] = board(3600, TALL * 4); b.drawImage(img, 0, 0, 3600, TALL * 4);
    c.drawImage(big, cx * 4, (TALL - 38 - cut) * 4, cw * 4, cut * 4, x + 20, y + 20, w - 40, 220); write(c, 'GITWORLD', x + 22, y + 276, 'bold 26px ' + MONO, ink); write(c, city.date.slice(0, 4), x + w - 22, y + 276, '26px ' + MONO, ink, 'right');
    // the postmark, over the stamp's corner
    c.save(); c.globalAlpha = 0.72; c.strokeStyle = c.fillStyle = '#2b3a67'; c.lineWidth = 4; c.translate(1395, 800); c.rotate(-0.16); for (const r of [92, 66]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    write(c, city.date.slice(8) + ' ' + new Date(city.date + 'T12:00:00Z').toLocaleDateString('en', { month: 'short', timeZone: 'UTC' }).toUpperCase(), 0, 0, 'bold 28px ' + MONO, '#2b3a67', 'center'); write(c, city.date.slice(0, 4), 0, 30, 'bold 26px ' + MONO, '#2b3a67', 'center'); waves(c, 100, -36, 230, 5); c.restore();
    write(c, 'drawn from real GitHub activity', 1710, 1120, 'italic 28px ' + SERIF, '#8a7a66', 'right');
    return canvas;
  }
  // A trading card: the repo's own piece of the city, its numbers, and how
  // rare it is, from its commits in the last year.
  const rarity = (n) => (n >= 100 ? ['LEGENDARY', '#ffb81c'] : n >= 40 ? ['EPIC', '#b57bff'] : n >= 10 ? ['RARE', '#4aa8ff'] : ['COMMON', '#a9b4c0']);
  async function tradingCard(b) {
    const [canvas, c] = board(750, 1050), img = await load(themeFile(false)), [rank, tint] = rarity(b.commits || 0), all = publicRepos(), no = all.findIndex((x) => x.name === b.name) + 1, box = city.buildings.find((x) => x.name === b.name);
    rounded(c, 0, 0, 750, 1050, 36); c.clip();
    const g = c.createLinearGradient(0, 0, 750, 1050); g.addColorStop(0, tint); g.addColorStop(0.5, b.color || '#5b6675'); g.addColorStop(1, tint); c.fillStyle = g; c.fillRect(0, 0, 750, 1050);
    rounded(c, 22, 22, 706, 1006, 24); c.fillStyle = '#10151d'; c.fill();
    write(c, b.name, 50, 92, 'bold 46px ' + SANS, '#ffffff', 'left', 520); write(c, `${no || '-'}/${all.length}`, 700, 88, '30px ' + MONO, '#a9b4c0', 'right');
    const ch = Math.min(TALL - 70, box.h + 74), cw = ch * (650 / 430), sx = Math.max(0, Math.min(900 - cw, box.x + box.w / 2 - cw / 2)), sy = Math.max(0, TALL - 36 - ch), k = 5, [big, a] = board(900 * k, TALL * k); a.drawImage(img, 0, 0, 900 * k, TALL * k);
    c.save(); rounded(c, 50, 120, 650, 430, 14); c.clip(); c.drawImage(big, sx * k, sy * k, cw * k, ch * k, 50, 120, 650, 430); c.restore(); rounded(c, 50, 120, 650, 430, 14); c.strokeStyle = tint; c.lineWidth = 5; c.stroke();
    rounded(c, 50, 572, 650, 52, 10); c.fillStyle = tint; c.fill(); write(c, rank, 70, 608, 'bold 28px ' + SANS, '#10151d'); write(c, b.language || 'No language yet', 682, 608, 'bold 26px ' + SANS, '#10151d', 'right', 380);
    const facts = [['Commits this year', String(b.commits || 0)], ['Stars', String(b.stars || 0)], ['Size', size(b.kb || 0)], ['Built', b.created ? nice(b.created, 'en') : 'unknown'], ['Last push', b.pushed ? nice(b.pushed, 'en') : 'never'], ['Open issues', String(b.issues || 0)]];
    facts.forEach(([n, v], i) => { const x = 50 + (i % 2) * 335, y = 668 + Math.floor(i / 2) * 78; write(c, n, x, y, '22px ' + SANS, '#a9b4c0'); write(c, v, x, y + 34, 'bold 30px ' + SANS, '#ffffff', 'left', 310); });
    const cols = ['#222b37', '#0e6b39', '#1f9d4d', '#35c969', '#6ff09a'], last = new Date(city.date + 'T12:00:00Z').getUTCDay();
    for (let d = 0; d < 182; d++) { const col = 25 - Math.floor((d + 6 - last) / 7), row = (((last - d) % 7) + 7) % 7; if (col < 0) continue; c.fillStyle = cols[level((b.days || {})[dayBack(d)] || 0)]; c.fillRect(50 + col * 25.1, 892 + row * 13, 22, 10.5); }
    write(c, `${user}'s GitWorld · ${nice(city.date, 'en')}`, 375, 1010, '20px ' + SANS, '#a9b4c0', 'center', 640); return canvas;
  }

  // ---- The film of the year (film.js): the button under the city, or a link
  // that ends in #film=1.
  let rolling = null;
  async function watch() {
    if (rolling) return; rolling = true; $('status').textContent = '';
    try {
      const { openFilm } = await import('./film.js'), hc = () => document.documentElement.classList.contains('hc') || matchMedia('(prefers-reduced-motion: reduce)').matches;
      shut(); closeDrawer(); api.leave3d(); api.toNow(); zoomAt(1);
      rolling = openFilm({ film: city.film, user, tall: TALL, T, locale: api.locale, base: 'assets/gitworld/', bust: api.bust, still: hc, paint: { el, button, load, board, write, rowColour, css, shade, save, copyText, SANS, rng }, onClose: () => { rolling = null; } });
      api.film = rolling;
    } catch (e) { console.error(e); rolling = null; $('status').className = 'status err'; $('status').textContent = T("The film didn't load. Try refreshing."); }
  }
  api.toFlat = () => { shut(); closeDrawer(); api.toNow(); zoomAt(1); }; // before the walk: no game, drawer or old month
  if (city.film) {
    const go = $('film'); go.textContent = city.film.year ? T('▶ Watch my {year}', { year: city.film.year }) : T('▶ Watch my last 12 months');
    go.onclick = watch; go.hidden = false;
    if (new URLSearchParams(location.hash.slice(1)).has('film')) setTimeout(watch);
  }

  // ---- The panel under the city: one tool open at a time.
  const panel = $('panel'), opened = {}; let leave = null;
  function toggle(name, draw) {
    const was = opened.name; shut(); if (was === name) return;
    opened.name = name; opened.btn = tabs[name]; tabs[name].setAttribute('aria-expanded', 'true'); panel.hidden = false; panel.setAttribute('aria-label', T(name)); draw();
  }
  function shut() { if (leave) { leave(); leave = null; } if (opened.btn) opened.btn.setAttribute('aria-expanded', 'false'); opened.name = opened.btn = null; panel.hidden = true; panel.replaceChildren(); }
  const head = (title, text) => [el('h2', {}, T(title)), text && el('p', {}, text)];

  function pictures() {
    const status = el('p', { role: 'status', class: 'result' }), one = (label, make, file) => button(T(label), (e) => save(e.currentTarget, status, make, `gitworld-${api.current()}-${file}.png`));
    panel.append(...head('Save a picture', T('Save the city as it looks now, in the theme on screen.')), el('div', { class: 'row' }, one('Desktop wallpaper', () => wallpaper(false), 'desktop'), one('Phone wallpaper', () => wallpaper(true), 'phone'), one('Postcard', postcard, 'postcard')), status);
  }

  function compare() {
    const f = api.frames(), list = [...f, { date: city.date, buildings: city.buildings.length, contributions: city.contributions, now: true }];
    const name = (x) => (x.now ? T('Now') : api.monthName(x)), num = (n, one, many) => (n === 1 ? T(one) : T(many, { n }));
    const pic = (x) => (x.now ? api.src(city.timelapse?.theme || api.current(), true) : api.still('assets/gitworld/timelapse/' + x.file + api.bust));
    const pickers = [Math.max(0, list.length - 7), list.length - 1].map((start, i) => { const s = el('select', { 'aria-label': T(i ? 'Second date' : 'First date') }); list.forEach((x, j) => s.append(el('option', { value: j, selected: j === start }, name(x)))); s.onchange = draw; return s; });
    const figs = pickers.map(() => el('figure', {}, el('img', { alt: '' }), el('figcaption'))), diff = el('p', { class: 'diff', 'aria-live': 'polite' }), sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n);
    function draw() {
      const two = pickers.map((s) => list[+s.value]);
      two.forEach((x, i) => { const [img, cap] = figs[i].children; img.src = pic(x); img.alt = name(x); cap.textContent = [name(x), num(x.buildings, '1 building', '{n} buildings'), x.contributions != null && T('{n} contributions', { n: x.contributions })].filter(Boolean).join(' · '); });
      const [a, b] = two; diff.textContent = a.contributions == null || b.contributions == null ? '' : T('From {a} to {b}: {x} buildings and {y} contributions in the year before.', { a: name(a), b: name(b), x: sign(b.buildings - a.buildings), y: sign(b.contributions - a.contributions) });
    }
    panel.append(...head('Compare dates', T('See the city at two moments side by side.')), el('div', { class: 'row' }, ...pickers), el('div', { class: 'pair' }, ...figs), diff); draw();
  }

  function embed() {
    const base = new URL('.', location.href.split('#')[0]).href, dir = base + 'assets/gitworld/', cards = [...publicRepos(), ...(city.others || []).filter((o) => !o.profile)].map((b) => b.name).filter((n) => /^[\w.-]+$/.test(n));
    const kinds = [['The city', 'gitworld-dark.svg', `${user}'s GitWorld city`, '100%'], ['This week', 'week.svg', `${user}'s week on GitHub`, 420], ['Weather badge', 'badge.svg', `The weather in ${user}'s GitWorld`, 0], ['Street strip', 'strip.svg', `The street below ${user}'s GitWorld`, '100%'], ...cards.map((n) => [T('Card for {name}', { name: n }), `cards/${n}.svg`, `${n} in ${user}'s GitWorld`, 420])];
    const pick = el('select', { 'aria-label': T('What to show') }), img = el('img', { alt: '' }), md = el('pre'), html = el('pre'); kinds.forEach((k, i) => pick.append(el('option', { value: i }, T(k[0]))));
    const draw = () => { const [, file, alt, w] = kinds[+pick.value], q = alt.replace(/&/g, '&amp;').replace(/"/g, '&quot;'); img.src = 'assets/gitworld/' + file + api.bust; img.alt = alt; md.textContent = `[![${alt}](${dir}${file})](${base})`; html.textContent = `<a href="${base}"><img src="${dir}${file}" alt="${q}"${w ? ` width="${w}"` : ''}></a>`; };
    pick.onchange = draw;
    panel.append(...head('Embed', T('Show the city on your own website or README. It updates by itself.')), el('div', { class: 'row' }, pick), el('div', { class: 'embed' }, img), el('h3', {}, T('For a README (Markdown)')), md, button(T('Copy'), (e) => copyText(e.currentTarget, md.textContent, 'Copy', 'Copied')), el('h3', {}, T('For a website (HTML)')), html, button(T('Copy'), (e) => copyText(e.currentTarget, html.textContent, 'Copy', 'Copied'))); draw();
  }

  // ---- Games.
  function games() {
    const area = el('div'), result = el('p', { class: 'result', 'aria-live': 'polite' }); let stop = null;
    const start = (game) => () => { if (stop) stop(); area.replaceChildren(); result.textContent = ''; api.toNow(); zoomAt(1); stop = game(area, result); };
    leave = () => { if (stop) stop(); };
    panel.append(...head('Games', T('Four small games. Scores stay in this browser.')), el('div', { class: 'row' }, button(T('Find the cat'), start(findCat)), button(T('Quiz'), start(quiz)), button(T('Puzzle of the day'), start(puzzle)), button(T('Catch the coins'), start(coins))), result, area);
  }
  const sorry = (result) => { result.textContent = T('Not enough public repos on the street to play this one.'); return null; };
  const layer = () => { api.leave3d(); const l = el('div', { class: 'play-layer' }); zoomer.append(l); return l; };
  const quiet = (on) => { api.quiet = on; if (on) { api.leave3d(); $('tip').hidden = true; } };

  // One small black cat hides in every theme, always in the same spot.
  function findCat(area, result) {
    const all = info.themes.length, l = layer(); l.style.pointerEvents = 'none';
    const found = () => new Set(store.get('cats', []).filter((n) => info.themes.some((t) => t.name === n)));
    const put = () => {
      const name = api.current(), R = rng(hash('cat:' + name)), spots = api.spots(), b = spots[Math.floor(R() * spots.length)], wide = api.narrow.matches ? 420 : 900, roof = R() < 0.6 && b, seen = found();
      const x = roof ? b.b.x + b.b.w * (0.2 + R() * 0.6) : 12 + R() * (wide - 24), y = roof ? b.b.y : TALL - 40;
      const cat = svgEl('svg', { viewBox: '0 0 20 18', 'aria-hidden': 'true' }, svgEl('path', { d: 'M3.4 18q-3.2-2-2.6-6q.3-1.6 1.4-1.8q-.6 4 2 5.400q-.4-5.600 3.600-6.600L7.600 1.400l3 2.600h3.400l3-2.600l.2 6.400q0 3.200-3 4.200L15.400 18z', fill: '#14161c', stroke: '#8b949e', 'stroke-width': 0.5 }), svgEl('circle', { cx: 10.6, cy: 6.6, r: 1, fill: '#ffd43b' }), svgEl('circle', { cx: 14.2, cy: 6.6, r: 1, fill: '#ffd43b' }));
      const k = button('', () => { const s = found(); s.add(name); store.set('cats', [...s]); k.classList.add('found'); result.textContent = T('Found it! That makes {n} of {all} themes.', { n: s.size, all }); area.replaceChildren(button(T('Next theme'), () => api.step(1))); }, { class: 'kitty' + (seen.has(name) ? ' found' : ''), 'aria-label': T('Find the cat') });
      k.style.left = (x / wide) * 100 + '%'; k.style.top = (y / TALL) * 100 + '%'; k.style.pointerEvents = 'auto'; k.append(cat); l.replaceChildren(k);
      area.replaceChildren(); result.textContent = T('A cat is hiding in this theme. Click it! Found in {n} of {all} themes.', { n: seen.size, all });
    };
    picker = () => {}; quiet(true); api.onShow = put; put();
    return () => { l.remove(); picker = null; api.onShow = null; quiet(false); };
  }

  function quiz(area, result) {
    const here = new Set(api.spots().map((x) => x.b.name)), repos = publicRepos().filter((b) => here.has(b.name)); if (repos.length < 3) return sorry(result);
    const only = (list) => (list.length === 1 ? list[0].name : null), best = (key, dir) => { const v = repos.filter((b) => b[key] != null).map((b) => (typeof b[key] === 'number' ? b[key] : Date.parse(b[key]))), top = dir * Math.max(...v.map((n) => n * dir)); return only(repos.filter((b) => (typeof b[key] === 'number' ? b[key] : Date.parse(b[key])) === top)); };
    const ask = [['Which repo is the oldest?', best('created', -1)], ['Which repo is the newest?', best('created', 1)], ['Which repo had the most commits this year?', best('commits', 1)], ['Which repo is the biggest?', best('kb', 1)], ['Which repo has the tallest building?', best('h', 1)],
      ...repos.map((b) => [T('Which repo is written in {name}?', { name: b.language }), b.language && only(repos.filter((x) => x.language === b.language))]), ...repos.map((b) => [T('Which repo was last pushed {when}?', { when: api.ago(b.pushed) }), b.pushed && only(repos.filter((x) => api.ago(x.pushed) === api.ago(b.pushed)))])].filter(([, a]) => a);
    const list = shuffle(ask, Math.random).slice(0, 5); let i = 0, good = 0, wait = 0; const note = el('p', {}, T('Click the right building in the city. Only buildings with a name count.'));
    const next = () => { if (i >= list.length) { result.textContent = T('You got {n} of {all}.', { n: good, all: list.length }); picker = () => {}; area.replaceChildren(button(T('Play again'), () => { area.replaceChildren(note); i = good = 0; shuffle(ask, Math.random).slice(0, 5).forEach((q, j) => { list[j] = q; }); next(); })); return; } result.textContent = T('Question {i} of {all}', { i: i + 1, all: list.length }) + ': ' + T(list[i][0]); picker = answer; };
    const answer = (b) => { const right = b.name === list[i][1]; if (right) good++; result.textContent = T(right ? 'Right! It is {name}.' : 'Not quite: it is {name}.', { name: list[i][1] }); picker = () => {}; i++; wait = setTimeout(next, 1900); };
    area.append(note); quiet(true); next();
    return () => { clearTimeout(wait); picker = null; quiet(false); };
  }

  function puzzle(area, result) {
    const repos = publicRepos().slice(0, 7); if (repos.length < 3) return sorry(result);
    const day = Math.round(Date.parse(city.date) / 864e5), time = (d) => Date.parse(d) || 0, rules = [['Oldest first', (a, b) => time(a.created) - time(b.created)], ['Latest push first', (a, b) => time(b.pushed) - time(a.pushed)], ['Most commits first', (a, b) => (b.commits || 0) - (a.commits || 0)], ['Biggest first', (a, b) => (b.kb || 0) - (a.kb || 0)]], [rule, by] = rules[day % rules.length];
    let order = shuffle(repos, rng(hash('puzzle:' + city.date))); const ok = (list) => list.every((b, i) => !i || by(list[i - 1], b) <= 0); if (ok(order)) order = order.reverse();
    const ol = el('ol', { class: 'order' }), swap = (i, j) => { if (j < 0 || j >= order.length) return; [order[i], order[j]] = [order[j], order[i]]; draw(); ol.children[j].querySelector(j < i ? 'button' : 'button:last-child')?.focus(); };
    const draw = (marks) => ol.replaceChildren(...order.map((b, i) => el('li', { class: marks ? (marks[i] ? 'right' : 'wrong') : null }, el('span', {}, b.name), button('↑', () => swap(i, i - 1), { disabled: i === 0, 'aria-label': T('Move {name} up', { name: b.name }) }), button('↓', () => swap(i, i + 1), { disabled: i === order.length - 1, 'aria-label': T('Move {name} down', { name: b.name }) }))));
    const check = button(T('Check'), () => { const want = [...order].sort(by), marks = order.map((b, i) => by(b, want[i]) === 0), n = marks.filter(Boolean).length; draw(marks); if (n === order.length) { store.set('puzzle', city.date); result.textContent = T('Solved! Come back tomorrow for the next one.'); } else result.textContent = T('{n} of {all} are in the right place.', { n, all: order.length }); });
    if (store.get('puzzle', '') === city.date) { order.sort(by); result.textContent = T('Solved! Come back tomorrow for the next one.'); }
    area.append(el('p', {}, T('Put these repos in order: {rule}. A new puzzle comes every day.', { rule: T(rule) })), ol, check); draw(); return null;
  }

  function coins(area, result) {
    const total = Math.min(40, Math.max(12, city.week || 0)), l = layer(), canvas = el('canvas', { 'aria-label': T('Catch the coins') }), c = canvas.getContext('2d'); l.append(canvas); quiet(true);
    result.textContent = T('Move the basket with the mouse, a finger or the arrow keys. {n} coins fall, one for each contribution this week (12 to 40).', { n: total });
    let x = 0.5, got = 0, gone = 0, sent = 0, t = 0, was = 0, raf = 0, over = false, keys = 0; const drops = [], every = 20 / total;
    const move = (e) => { const r = canvas.getBoundingClientRect(); x = Math.min(0.96, Math.max(0.04, (e.clientX - r.left) / r.width)); };
    const key = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (e.key === 'Escape' && e.type === 'keydown') { finish(); return; } if (!d) return; e.preventDefault(); e.stopPropagation(); if (e.type === 'keydown' && !e.repeat) x = Math.min(0.96, Math.max(0.04, x + d * 0.03)); keys = e.type === 'keydown' ? d : keys === d ? 0 : keys; };
    canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', move); document.addEventListener('keydown', key, true); document.addEventListener('keyup', key, true);
    const done = () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', key, true); document.removeEventListener('keyup', key, true); l.remove(); quiet(false); };
    function finish() { if (over) return; over = true; done(); const best = Math.max(got, store.get('coins', 0)); store.set('coins', best); result.textContent = T('You caught {n} of {all} coins. Best: {best}.', { n: got, all: total, best }); area.replaceChildren(button(T('Play again'), () => { area.replaceChildren(); again = coins(area, result); })); }
    let again = null;
    const tick = (now) => {
      const dt = Math.min(0.05, was ? (now - was) / 1000 : 0), w = l.clientWidth, h = l.clientHeight, dpr = devicePixelRatio || 1; was = now; t += dt; x = Math.min(0.96, Math.max(0.04, x + keys * dt * 0.85));
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      while (sent < total && t >= sent * every) { sent++; drops.push({ x: 0.05 + Math.random() * 0.9, y: -0.05, v: 0.34 + Math.random() * 0.2, a: Math.random() * 6 }); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); const r = Math.max(6, h * 0.034), bw = Math.max(46, w * 0.085), by = h * 0.86, bx = x * w;
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.y += d.v * dt; d.a += dt * 4; const px = d.x * w, py = d.y * h; if (py > by - r && py < by + r * 1.4 && Math.abs(px - bx) < bw / 2 + r * 0.4) { got++; gone++; drops.splice(i, 1); continue; } if (py > h + r) { gone++; drops.splice(i, 1); continue; } const sq = Math.abs(Math.cos(d.a)) * 0.75 + 0.25; c.fillStyle = '#b97700'; c.beginPath(); c.ellipse(px, py, r * sq, r, 0, 0, 7); c.fill(); c.fillStyle = '#ffd43b'; c.beginPath(); c.ellipse(px, py, r * sq * 0.78, r * 0.78, 0, 0, 7); c.fill(); }
      c.fillStyle = '#8a5a2b'; c.strokeStyle = '#3b2412'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx - bw / 2, by); c.lineTo(bx + bw / 2, by); c.lineTo(bx + bw * 0.36, by + h * 0.1); c.lineTo(bx - bw * 0.36, by + h * 0.1); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#c08a4a'; c.fillRect(bx - bw / 2 - 3, by - 4, bw + 6, 7); c.strokeRect(bx - bw / 2 - 3, by - 4, bw + 6, 7);
      const s = `${got} / ${total}`; c.font = 'bold 16px ' + SANS; const tw = c.measureText(s).width; c.fillStyle = 'rgba(0,0,0,0.66)'; c.fillRect(w / 2 - tw / 2 - 12, 8, tw + 24, 26); c.fillStyle = '#ffd43b'; c.textAlign = 'center'; c.fillText(s, w / 2, 27);
      if (gone >= total) finish(); else raf = requestAnimationFrame(tick);
    };
    area.append(button(T('Stop'), finish)); raf = requestAnimationFrame(tick);
    return () => { if (!over) { over = true; done(); } if (again) again(); };
  }

  // ---- The row of tools.
  const tools = $('tools'), tabs = {};
  const tab = (name, draw) => { tabs[name] = button(T(name), () => toggle(name, draw), { 'aria-expanded': 'false', 'aria-controls': 'panel' }); return tabs[name]; };
  const calm = button(T('High contrast, no motion'), () => { const on = document.documentElement.classList.toggle('hc'); calm.setAttribute('aria-pressed', String(on)); store.set('hc', on); api.refresh(); }, { 'aria-pressed': String(document.documentElement.classList.contains('hc')) });
  const lang = el('select', { 'aria-label': T('Language') }, ...[['en', 'English'], ['hi', 'हिन्दी'], ['mr', 'मराठी']].map(([v, n]) => el('option', { value: v, selected: v === api.lang }, n)));
  lang.onchange = () => { store.set('lang', lang.value); location.reload(); };
  tools.append(button(T('Full screen'), fullScreen), tab('Save a picture', pictures), ...(api.frames().length ? [tab('Compare dates', compare)] : []), tab('Games', games), tab('Embed', embed), calm, lang); tools.hidden = false; place();
};
