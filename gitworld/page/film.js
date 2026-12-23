// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// "My year in the city": a short film made of the monthly pictures, each in
// its own season. It stops at the new public repos, the longest streak and
// the busiest day, and ends on a picture to save. The numbers are city.json's
// "film" (gitworld/src/film.mjs). Nothing is sent anywhere.
// The picture's width, where its two corner labels end, and how far its
// rounded corners reach in.
const W = 900, TOP = 30, EDGE = 4;

// The story, one scene after another. `len` is in milliseconds.
export function scenes(film, T, { date, range, month }) {
  const out = [], word = (n) => (n === 1 ? T('1 contribution') : T('{n} contributions', { n })), built = (n) => (n === 1 ? T('1 new building') : T('{n} new buildings', { n }));
  const title = film.year ? T('My {year} in the city', { year: film.year }) : T('My last 12 months in the city');
  out.push({ kind: 'title', at: 0, len: 3600, kicker: '', big: title, sub: T('{dates}, drawn from real GitHub activity', { dates: range(film.from, film.to) }) });
  const quiet = (Date.parse(film.first) - Date.parse(film.from)) / 864e5 > 30;
  film.months.forEach((m, at) => {
    const fresh = m.repos.length + m.more, kicker = month(m), lit = quiet && film.first.slice(0, 7) === m.month;
    if (!m.count && !m.repos.length) { out.push({ kind: 'quiet', at, len: fresh ? 2200 : 1300, kicker, big: T('All quiet'), sub: fresh ? built(fresh) : '' }); return; }
    out.push({ kind: 'month', at, len: 3600, kicker, big: word(m.count), count: m.count, sub: [lit && T('The first lights come on: {date}', { date: date(film.first) }), fresh && built(fresh)].filter(Boolean).join(' · ') });
    for (const r of m.repos.filter((x) => x.box).slice(0, 3)) out.push({ kind: 'repo', at, len: 3400, kicker: T('New building'), big: r.name, name: true, sub: [T('Opened on {date}', { date: date(r.created) }), r.language].filter(Boolean).join(' · '), box: r.box });
    if (film.streak.days > 1 && film.streak.to.slice(0, 7) === m.month) out.push({ kind: 'streak', at, len: 3800, kicker: T('Longest streak'), big: T('{n} days in a row', { n: film.streak.days }), sub: range(film.streak.from, film.streak.to), lamps: Math.min(14, film.streak.days) });
    if (film.best.date.slice(0, 7) === m.month) out.push({ kind: 'best', at, len: 4000, kicker: T('Busiest day'), big: word(film.best.count), count: film.best.count, sub: date(film.best.date) });
  });
  out.push({ kind: 'end', at: film.months.length - 1, len: 0, kicker: '', big: title, sub: '' });
  return out;
}

// Where the camera looks, in the picture's own units: { x, y, s } with s in
// screen pixels per unit. It always stays inside the picture.
export function camera(want, w, h, tall) {
  const cover = Math.max(w / (W - EDGE * 2), h / (tall - TOP - EDGE)), s = Math.max(cover, Math.min(cover * 3, want.s || cover)), hw = w / s / 2, hh = h / s / 2;
  return { x: Math.min(W - EDGE - hw, Math.max(EDGE + hw, want.x)), y: Math.min(tall - EDGE - hh, Math.max(TOP + hh, want.y)), s };
}

// The nearest place to stop where no name sign is cut by the screen's edge:
// a little to the side, or a little further back.
export function settle(want, w, h, tall, signs = []) {
  let best = null;
  for (const back of [1, 0.94, 0.88, 0.8, 0.72, 0.64, 0.56, 0.48]) for (let dx = 0; dx <= 110; dx += 10) for (const side of dx ? [1, -1] : [1]) {
    const v = camera({ x: want.x + dx * side, y: want.y, s: (want.s || 0) * back }, w, h, tall), hw = w / v.s / 2, hh = h / v.s / 2;
    let cut = 0;
    for (const [x0, y0, x1, y1] of signs) {
      const wide = Math.min(x1, v.x + hw) - Math.max(x0, v.x - hw), high = Math.min(y1, v.y + hh) - Math.max(y0, v.y - hh);
      if (wide > 0 && high > 0 && (wide < x1 - x0 - 0.5 || high < y1 - y0 - 0.5)) cut++;
    }
    const cost = cut * 1000 + dx + (1 - back) * 160;
    if (!best || cost < best.cost) best = { ...v, cost, cut };
    if (!cost) return best;
  }
  return best;
}

export function openFilm({ film, user, tall, T, locale, base, bust, still, paint, onClose }) {
  const { el, button, load, board, write, rowColour, css, shade, save, copyText, SANS, rng } = paint;
  const day = (iso, opts) => new Date(iso + 'T12:00:00Z').toLocaleDateString(locale, { timeZone: 'UTC', ...opts });
  const date = (iso) => day(iso, { day: 'numeric', month: 'short', year: 'numeric' });
  const range = (a, b) => day(a, { day: 'numeric', month: 'short', ...(a.slice(0, 4) === b.slice(0, 4) ? {} : { year: 'numeric' }) }) + ' – ' + date(b);
  const month = (m) => day(m.month + '-15', { month: 'long', year: 'numeric' });
  const list = scenes(film, T, { date, range, month }), url = (m) => base + m.file + bust, before = document.activeElement, address = location.href;
  let i = -1, playing = false, timer = 0, ends = 0, left = 0, aim = null, from = null, raf = 0, closed = false, turn = 0, final = null;

  const pics = [el('img', { alt: '', draggable: 'false' }), el('img', { alt: '', draggable: 'false' })], cam = el('div', { class: 'cam' }, ...pics), poster = el('img', { class: 'poster', alt: '', hidden: true });
  const screen = el('div', { class: 'screen' }, cam, poster), kicker = el('div', { class: 'kicker' }), big = el('div', { class: 'big' }), sub = el('div', { class: 'sub' }), lamps = el('div', { class: 'lamps', 'aria-hidden': 'true' });
  const spoken = el('p', { class: 'spoken', 'aria-live': 'polite' }), status = el('p', { class: 'note', role: 'status' });
  const most = Math.max(1, ...film.months.map((m) => m.count));
  // The year as a small skyline: each month is as tall as its contributions.
  const bars = film.months.map((m, at) => {
    const b = button('', () => go(list.findIndex((s) => s.at === at && s.kind !== 'title')), { class: 'bar1', 'aria-label': `${month(m)}: ${m.count === 1 ? T('1 contribution') : T('{n} contributions', { n: m.count })}`, title: month(m) }), fill = el('i');
    fill.style.height = m.count ? Math.max(8, (m.count / most) * 100) + '%' : '2px';
    b.append(el('span', { class: 'col' }, fill), el('small', {}, day(m.month + '-15', { month: 'narrow' }))); return b;
  });
  const back = button('⏮', () => go(i - 1), { 'aria-label': T('Back'), title: T('Back') }), play = button('', () => (playing ? pause() : resume()), { class: 'main' }), next = button('⏭', () => go(i + 1), { 'aria-label': T('Next'), title: T('Next') });
  const out = button('✕', () => close(), { class: 'out', 'aria-label': T('Close'), title: T('Close') });
  const name = film.year || film.to.slice(0, 7), keep = button(T('Save the picture'), async () => { const f = await final; if (f) save(keep, status, async () => f.canvas, `${user}-city-${name}.png`); }, { class: 'main' });
  const link = button(T('Copy link'), () => copyText(link, location.href, 'Copy link', 'Link copied')), again = button(T('Watch again'), () => { go(0); if (!still()) resume(); play.focus(); });
  const moves = el('div', { class: 'moves' }, back, play, next), after = el('div', { class: 'moves', hidden: true }, keep, link, again);
  const box = el('div', { class: 'film', role: 'dialog', 'aria-modal': 'true', 'aria-label': list[0].big }, el('div', { class: 'head' }, el('span', {}, T("{user}'s city", { user })), out), screen, el('div', { class: 'side' }, el('div', { class: 'say' }, kicker, big, sub, lamps), el('div', { class: 'year' }, ...bars), moves, after, status, spoken));

  // ---- The camera. `cam` is as big as the picture that just covers the
  // screen, so zooming in never starts from a small, blurred copy.
  const size = () => [screen.clientWidth, screen.clientHeight];
  const base0 = () => { const [w, h] = size(); return still() ? Math.min(w / W, h / (tall - TOP)) : Math.max(w / W, h / (tall - TOP)); };
  const css3 = (v) => { const [w, h] = size(), k = base0(); return `translate(${w / 2 - v.x * v.s}px, ${h / 2 - v.y * v.s}px) scale(${v.s / k})`; };
  function look(want, ms) {
    const [w, h] = size(); if (!w || !h) return;
    const k = base0(); cam.style.width = W * k + 'px'; cam.style.height = tall * k + 'px';
    aim = want; const v = still() ? { x: W / 2, y: (tall + TOP) / 2, s: k } : want;
    cam.style.transition = ms && !still() ? `transform ${ms}ms cubic-bezier(.35,.05,.3,1)` : 'none'; cam.style.transform = css3(v); from = v;
  }
  const target = (s) => settle(aimAt(s), ...size(), tall, film.months[s.at].signs);
  function aimAt(s) {
    const m = film.months[s.at], [w, h] = size(), [a, b] = m.span || [0, W], mid = (a + b) / 2;
    if (s.box) { // the whole building with its name sign, and a little of its neighbours
      const top = Math.max(TOP, s.box.y - 62), wide = Math.max(170, s.box.w + 90), deep = tall - top;
      return { x: s.box.x + s.box.w / 2, y: top + deep / 2, s: Math.min(w / wide, h / deep) };
    }
    const cover = camera({ x: 0, y: 0 }, w, h, tall).s, half = w / cover / 2, x0 = from ? from.x : mid, y = (tall + TOP) / 2;
    if (s.kind === 'title') return { x: mid, y, s: cover * 1.25 };
    if (s.kind === 'quiet' || b - a < half * 1.6) return { x: mid, y, s: cover };
    // walk along the street, towards its far end
    const goal = Math.abs(x0 - a) > Math.abs(x0 - b) ? a + half * 0.8 : b - half * 0.8;
    return { x: x0 + Math.max(-300, Math.min(300, goal - x0)), y, s: cover * (s.kind === 'best' ? 1.12 : 1) };
  }

  // ---- Pictures: the next one is fetched early, and fades in over the last.
  const ready = new Map(), fetchPic = (m) => { if (!ready.has(m.file)) ready.set(m.file, new Promise((ok) => { const im = new Image(); im.onload = () => ok(true); im.onerror = () => { ready.delete(m.file); ok(false); }; im.src = url(m); })); return ready.get(m.file); };
  let front = 0, shown = null;
  function put(m) {
    if (shown === m.file) return;
    shown = m.file; const a = pics[1 - front], b = pics[front]; front = 1 - front;
    a.src = url(m) + (still() ? '#still' : ''); a.className = 'on'; b.className = '';
  }

  function words(s) {
    kicker.textContent = s.kicker; big.textContent = s.big; sub.textContent = s.sub; big.classList.toggle('name', !!s.name);
    lamps.replaceChildren(...Array.from({ length: s.lamps || 0 }, (_, k) => { const l = el('i'); l.style.animationDelay = k * 160 + 'ms'; return l; }));
    if (s.kind !== 'quiet') spoken.textContent = [s.kicker, s.big, s.sub].filter(Boolean).join('. ');
    cancelAnimationFrame(raf);
    if (s.count > 3 && !still() && playing) { // count up to the number, and always land on it
      const t0 = performance.now(), full = s.big, tick = (t) => { const k = Math.min(1, (t - t0) / 1100); big.textContent = k < 1 ? full.replace(String(s.count), String(Math.round(s.count * (1 - (1 - k) ** 3)))) : full; if (k < 1) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick); setTimeout(() => { if (list[i] === s) { cancelAnimationFrame(raf); big.textContent = full; } }, 1300);
    }
  }

  async function go(to) {
    to = Math.max(0, Math.min(list.length - 1, to)); clearTimeout(timer);
    const mine = ++turn, s = list[to], m = film.months[s.at], first = i < 0;
    if (!(await fetchPic(m)) && mine === turn) status.textContent = T('A picture did not load. Try refreshing.'); else if (mine === turn) status.textContent = '';
    if (closed || mine !== turn) return;
    i = to; const end = s.kind === 'end';
    box.classList.toggle('ending', end); box.dataset.scene = s.kind;
    put(m); if (first) look(camera({ ...target(s), s: 0 }, ...size(), tall), 0);
    words(s); poster.hidden = !end; cam.style.visibility = ''; moves.hidden = end; after.hidden = !end; back.disabled = to === 0;
    bars.forEach((b, k) => { b.classList.toggle('done', s.kind !== 'title' && k <= s.at); b.classList.toggle('now', s.kind !== 'title' && !end && k === s.at); });
    if (first) cam.getBoundingClientRect(); // the first move starts from here
    look(target(s), s.len || 3000);
    const after1 = list.slice(to + 1).find((x) => film.months[x.at].file !== m.file); if (after1) fetchPic(film.months[after1.at]);
    if (end) { finish(mine); return; }
    if (list.length - to <= 4) final ||= picture().catch(() => null);
    left = s.len; if (playing) run(); label();
  }
  const run = () => { ends = performance.now() + left; clearTimeout(timer); timer = setTimeout(() => go(i + 1), left); };
  function label() { play.textContent = playing ? T('❚❚ Pause') : T('▶ Play'); play.setAttribute('aria-pressed', String(playing)); }
  function pause() {
    if (!playing) return; playing = false; clearTimeout(timer); left = Math.max(300, ends - performance.now());
    if (!still()) { const at = getComputedStyle(cam).transform; cam.style.transition = 'none'; cam.style.transform = at; } // hold the camera where it is
    box.classList.add('held'); label();
  }
  function resume() {
    if (playing || i >= list.length - 1) return; playing = true; box.classList.remove('held'); label();
    if (aim) { cam.getBoundingClientRect(); look(aim, left); } run();
  }

  // ---- The last scene: one picture with the city and the year's numbers.
  async function finish(mine) {
    playing = false; clearTimeout(timer); label(); status.textContent = T('Drawing…'); keep.disabled = true;
    const had = box.contains(document.activeElement) && moves.contains(document.activeElement);
    final ||= picture().catch(() => null);
    const f = await final; if (closed || mine !== turn) return;
    if (!f) { final = null; status.textContent = T('Could not draw the picture. Please try again.'); again.focus(); return; }
    poster.src = f.url; poster.alt = f.alt; status.textContent = ''; keep.disabled = false; cam.style.visibility = 'hidden'; spoken.textContent = f.alt;
    if (had || document.activeElement === document.body) keep.focus({ preventScroll: true });
  }
  async function picture() {
    const upright = innerHeight > innerWidth, m = film.months.at(-1), phone = upright && m.phone, [w, h] = upright ? [1080, 1350] : [1800, 942], wide = phone ? 420 : W;
    // without a phone picture, an upright one shows the newest end of the street
    const k = phone ? w / 420 : upright ? w / 450 : w / W, ch = Math.round(tall * k), cw = Math.round(wide * k), y0 = h - ch, img = await load(base + (phone || m.file) + bust);
    const [part, a] = board(w, ch); a.drawImage(img, w - cw, 0, cw, ch);
    const sky = rowColour(a, w, Math.round(33 * k)), light = (sky[0] * 2 + sky[1] * 5 + sky[2]) / 8 > 135, ink = light ? '#14213a' : '#ffffff', soft = light ? 'rgba(20,33,58,.78)' : 'rgba(255,255,255,.76)', gold = light ? '#8a4300' : '#ffd43b';
    const [canvas, c] = board(w, h), g = c.createLinearGradient(0, 0, 0, y0 + 40 * k); g.addColorStop(0, css(shade(sky, light ? 0.25 : -0.45))); g.addColorStop(1, css(sky)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (!light) { const R = rng(7); for (let n = 0; n < 110; n++) { c.fillStyle = `rgba(255,255,255,${(0.15 + R() * 0.4).toFixed(2)})`; c.beginPath(); c.arc(R() * w, R() * (y0 + 30 * k), 0.8 + R() * R() * 2.4, 0, 7); c.fill(); } }
    a.globalCompositeOperation = 'destination-out'; const f = a.createLinearGradient(0, 27 * k, 0, 35 * k); f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = f; a.fillRect(0, 0, w, 35 * k); // its corner labels
    c.fillStyle = css(rowColour(a, w, Math.round((tall - 3) * k))); c.fillRect(0, h - 30, w, 30); // behind its rounded corners
    c.drawImage(part, 0, y0);
    const where = /^(localhost|127\.)/.test(location.host) ? '' : location.host + location.pathname.replace(/(index\.html)?$/, '').replace(/\/$/, '');
    if (where) write(c, where, upright ? 64 : w - 60, upright ? 200 : 88, `${upright ? 27 : 24}px ` + SANS, soft, upright ? 'left' : 'right', upright ? w - 128 : 720);
    const pad = upright ? 64 : 60, days = (n) => (n === 1 ? T('1 day') : T('{n} days', { n }));
    write(c, list[0].big, pad, upright ? 108 : 92, `bold ${upright ? 66 : 62}px ` + SANS, ink, 'left', upright || !where ? w - pad * 2 : 900);
    write(c, `${user} · ${range(film.from, film.to)}`, pad, upright ? 156 : 134, `${upright ? 30 : 27}px ` + SANS, soft, 'left', w - pad * 2);
    const facts = [[String(film.total), T('contributions')], [days(film.active), T('with contributions')], [String(film.best.count), T('on the busiest day, {date}', { date: day(film.best.date, { day: 'numeric', month: 'short' }) })], [days(film.streak.days), T('longest streak')], [String(film.repos), T('new public repos')], film.top && [film.top.name, T('most active public repo')]].filter(Boolean);
    const cols = upright ? 2 : facts.length, step = (w - pad * 2) / cols;
    facts.forEach(([v, n], j) => { const x = pad + (j % cols) * step, y = upright ? 268 + Math.floor(j / 2) * 108 : 214; write(c, v, x, y, `bold ${upright ? 52 : 46}px ` + SANS, gold, 'left', step - 26); write(c, n, x, y + (upright ? 38 : 36), `${upright ? 27 : 23}px ` + SANS, soft, 'left', step - 26); });
    const blob = await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('empty'))), 'image/png'));
    return { canvas, url: URL.createObjectURL(blob), alt: `${list[0].big}. ${user}, ${range(film.from, film.to)}. ` + facts.map(([v, n]) => `${v} ${n}`).join(', ') + '.' };
  }

  // ---- Keys, focus, size.
  function key(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === 'Tab') { // stay inside the film
      const all = [...box.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent), at = all.indexOf(document.activeElement), to = at + (e.shiftKey ? -1 : 1);
      if (at < 0 || to < 0 || to >= all.length) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0]?.focus(); } e.stopPropagation(); return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
    else if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); if (playing) pause(); else resume(); }
    e.stopPropagation(); // the page underneath has shortcuts of its own
  }
  const fit = () => { if (aim) look(i >= 0 ? target(list[i]) : aim, 0); }, hide = () => { if (document.hidden) pause(); };
  function close() {
    if (closed) return; closed = true; turn++; clearTimeout(timer); cancelAnimationFrame(raf);
    document.removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', hide); removeEventListener('resize', fit);
    document.querySelector('main').inert = false; document.documentElement.classList.remove('filming'); box.remove();
    Promise.resolve(final).then((f) => { if (f) URL.revokeObjectURL(f.url); });
    history.replaceState(null, '', address); if (before && before !== document.body) before.focus({ preventScroll: true }); if (onClose) onClose();
  }
  document.body.append(box); document.documentElement.classList.add('filming'); document.querySelector('main').inert = true;
  document.addEventListener('keydown', key, true); document.addEventListener('visibilitychange', hide); addEventListener('resize', fit);
  history.replaceState(null, '', '#film=1');
  playing = !still(); label(); go(0); play.focus({ preventScroll: true });
  return { close, go, pause, resume, list, at: () => i, playing: () => playing };
}
