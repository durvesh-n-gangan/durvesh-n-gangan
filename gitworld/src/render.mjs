// Scene renderer: turns (theme, data) into one standalone animated SVG.
import { E, anim, pick, rng, hash, textW, twinkle, clamp, esc, r1 } from './svg.mjs';
import { FEATURES, GROUNDS, SIGN } from './features.mjs';
import { backdrop } from './backdrops.mjs';

export const W = 900, H = 260, GY = 210;
const EVENTS = ['tram', 'kaiju', 'dragon'];

// Blend two hex colours: t = 0 gives a, t = 1 gives b.
function mixHex(a, b, t) {
  const rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const [x, y] = [rgb(a), rgb(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

const CSS = `
.fb{transform-box:fill-box;transform-origin:center}
.tw{animation:tw 3s ease-in-out infinite}
@keyframes tw{50%{opacity:.2}}
@keyframes neon{0%,46%,54%,100%{opacity:1}48%{opacity:.35}50%{opacity:.9}52%{opacity:.4}}
@keyframes carL{from{transform:translateX(-80px)}to{transform:translateX(980px)}}
@keyframes carR{from{transform:translateX(980px)}to{transform:translateX(-80px)}}
@keyframes leg{from{transform:rotate(-25deg)}to{transform:rotate(25deg)}}
@keyframes bob{50%{transform:translateY(-3px)}}
@keyframes drift{from{transform:translateX(-260px)}to{transform:translateX(1160px)}}
@keyframes rain{from{transform:translate(0,0)}to{transform:translate(-56px,280px)}}
@keyframes ripple{0%{transform:scale(.15);opacity:0}8%{opacity:1}100%{transform:scale(1.5);opacity:0}}
@keyframes crown{0%{transform:scaleY(.2);opacity:0}6%{opacity:1}22%{transform:scaleY(1);opacity:0}100%{opacity:0}}
@keyframes flash{0%,86%,100%{opacity:0}87%{opacity:.32}88%{opacity:.04}89.5%{opacity:.24}92%{opacity:0}}
@keyframes wob{from{transform:translateX(-1.5px)}to{transform:translateX(1.5px)}}
@keyframes snow{from{transform:translate(0,-10px)}to{transform:translate(20px,270px)}}
@keyframes drop{from{transform:translate(0,-10px) rotate(0deg)}to{transform:translate(-70px,270px) rotate(540deg)}}
@keyframes crain{from{transform:translateY(0)}to{transform:translateY(420px)}}
@keyframes rise{from{transform:translateY(0);opacity:.9}to{transform:translateY(-220px);opacity:0}}
@keyframes burst{0%{transform:scale(.1);opacity:0}10%{opacity:1}60%{opacity:1}100%{transform:scale(1);opacity:0}}
@keyframes flick{50%{transform:scaleY(.7);opacity:.75}}
@keyframes shoot{0%,85%{transform:translate(0,0);opacity:0}87%{opacity:1}100%{transform:translate(-240px,100px);opacity:0}}
@keyframes grid{to{transform:translateY(12px)}}
@keyframes puff{0%{transform:translate(0,0) scale(.5);opacity:.8}100%{transform:translate(-14px,-30px) scale(1.6);opacity:0}}
@keyframes coin{0%,70%{transform:translateY(0);opacity:0}75%{opacity:1}100%{transform:translateY(-22px);opacity:0}}
@keyframes launch{0%,45%{transform:translateY(0)}100%{transform:translateY(-280px)}}
@keyframes flame{50%{transform:scaleY(1.5)}}
@keyframes sway{50%{transform:rotate(7deg)}}
@keyframes ray{50%{opacity:.02}}
@keyframes flap{50%{transform:scaleY(.35)}}
@keyframes sweep{from{transform:rotate(-24deg)}to{transform:rotate(24deg)}}
@keyframes auro{from{transform:translateX(-20px) skewX(6deg)}to{transform:translateX(30px) skewX(-8deg)}}
@keyframes fogm{from{transform:translateX(-120px)}to{transform:translateX(160px)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes tram{from{transform:translateX(920px)}to{transform:translateX(-200px)}}
@keyframes stomp{from{transform:translateX(-10px)}to{transform:translateX(10px)}}
`;

const DEFAULTS = {
  mode: 'dark',
  stars: null,
  dwin: null,
  lit: 0.4,
  roof: null,
  smallRoof: 'tri',
  domeColor: null,
  topDome: null,
  antenna: '#8b949e',
  beacon: '#ff5c5c',
  windowSize: 3.5,
  windowGap: 7,
  windowMode: 'palette',
  crisp: false,
  road: true,
  lane: '#ffffff',
  cars: ['#ff6b6b', '#ffd166', '#7ee787'],
  carStyle: 'car',
  hero: '#f0f6fc',
  heroStyle: 'walker',
  monster: '#da3633',
  monsterStyle: 'blob',
  features: [],
  left: "{user}'s gitworld · {contributions} contributions",
  right: '{streak}d streak',
};
const REQUIRED = ['name', 'label', 'sky', 'far', 'buildings', 'win', 'ground', 'pill'];

export function resolveTheme(theme) {
  const t = { ...DEFAULTS, ...theme };
  const missing = REQUIRED.filter((k) => t[k] === undefined || t[k] === null);
  if (missing.length) throw new Error(`theme "${t.name}" is missing: ${missing.join(', ')}`);
  if (!Array.isArray(t.sky) || !t.sky.length) throw new Error(`theme "${t.name}": sky must be a non-empty array`);
  if (!Array.isArray(t.win) || !t.win.length) throw new Error(`theme "${t.name}": win must be a non-empty array`);
  if (!GROUNDS[t.ground.type]) throw new Error(`theme "${t.name}": unknown ground type "${t.ground.type}"`);
  for (const f of t.features) {
    const name = Array.isArray(f) ? f[0] : f;
    if (!FEATURES[name]) throw new Error(`theme "${t.name}": unknown feature "${name}"`);
  }
  return t;
}

const repoScore = (r) => Math.log2(1 + (r.stars || 0) * 4 + (r.commits || 0) + (r.size_kb || 0) / 200);

// One tower per repository you own (public with a name sign, private and
// your profile repo without), and nothing else on the street, so counting
// the towers gives your repository count. Towers stand left to right in the
// order the repos were created (oldest left), and a tower's height comes from
// that repo's own size and stars.
export const MAX_TOWERS = 60; // more than this can't fit in 900px
export function layoutCity(data) {
  const towers = [
    ...(data.repos || []).map((r) => ({ key: 'pub:' + r.name, repo: r })),
    ...(data.private_towers || []).map((p) => ({ key: 'priv:' + p.id, repo: { name: p.id, private: true, size_kb: p.size_kb, stars: p.stars, open_issues: p.open_issues, days_since_push: p.days_since_push, day_counts: p.day_counts, created_at: p.created_at } })),
  ];
  const shown = towers.sort((a, b) => repoScore(b.repo) - repoScore(a.repo)).slice(0, MAX_TOWERS)
    // Left to right in the order you created the repos: oldest on the left,
    // newest on the right, so a new repo always appears at the right end.
    // (Repos without a known date go last, in a fixed order.)
    .sort((a, b) => {
      const ta = Date.parse(a.repo.created_at), tb = Date.parse(b.repo.created_at);
      const ka = Number.isNaN(ta) ? Infinity : ta, kb = Number.isNaN(tb) ? Infinity : tb;
      return ka - kb || hash('tower:' + a.key) - hash('tower:' + b.key);
    });
  if (!shown.length) return [];
  // Each tower's width comes from its own hash, so adding or removing a repo
  // only nudges the spacing and never reorders the skyline.
  const frac = (key) => (hash(key + ':' + data.username) % 1000) / 1000;
  const gap = shown.length > 40 ? 2 : 4, avail = 876 - gap * (shown.length - 1);
  const weights = shown.map((it) => 0.8 + frac('w:' + it.key) * 0.4);
  const unit = Math.min(avail / weights.reduce((s, w) => s + w, 0), 80);
  const used = weights.reduce((s, w) => s + w * unit, 0) + gap * (shown.length - 1);
  let x = 12 + (876 - used) / 2;
  const slots = shown.map((it, i) => {
    const w = weights[i] * unit;
    const s = { x, w, h: 70 + 70 * clamp(repoScore(it.repo) / 10, 0, 1), small: false, repo: it.repo, seed: frac('s:' + it.key) };
    x += w + gap;
    return s;
  });
  for (const s of slots) s.y = GY - s.h;
  return slots;
}

// The roof and right side of a block in an oblique 3D view, drawn before its
// front face (the next block's front then hides what it should).
function blockFaces(x, y, w, h, fill, dx, dy) {
  return E('polygon', { points: `${r1(x + w)},${r1(y)} ${r1(x + w + dx)},${r1(y - dy)} ${r1(x + w + dx)},${r1(y + h - dy)} ${r1(x + w)},${r1(y + h)}`, fill: mixHex(fill, '#000000', 0.4) }) +
    E('polygon', { points: `${r1(x)},${r1(y)} ${r1(x + dx)},${r1(y - dy)} ${r1(x + w + dx)},${r1(y - dy)} ${r1(x + w)},${r1(y)}`, fill: mixHex(fill, '#ffffff', 0.22) });
}

function fmt(tpl, d) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => {
    const v = {
      user: d.username, contributions: d.contributions, streak: d.streak, repos: d.total_repos ?? d.repo_count, stars: d.stars_total,
      followers: d.followers, issues: d.issues, prs: d.prs, week: d.week, lang: d.languages?.[0]?.name?.toLowerCase() ?? 'code',
      year: d.year, month: d.month, last: d.days_since_last == null ? '?' : d.days_since_last === 0 ? 'today' : `${d.days_since_last}d ago`,
    }[k];
    return v === undefined || v === null ? '?' : String(v);
  });
}

function pill(x, y, text, bg, fg) {
  const w = textW(text) + 16;
  return { w, svg: E('rect', { x, y, width: w, height: 18, rx: 5, fill: bg, opacity: 0.88 }) + E('text', { x: x + 8, y: y + 13, 'font-family': 'monospace', 'font-size': 11, fill: fg }, esc(text)) };
}

function drawHero(t, ctx) {
  if (!t.hero) return '';
  const c = t.hero;
  let body = E('circle', { cx: 0, cy: 204, r: 3.5, fill: c }) + E('rect', { x: -2.5, y: 207, width: 5, height: 7, fill: c });
  if (t.heroStyle === 'umbrella') body += E('path', { d: 'M-9 202q9-12 18 0z', fill: '#ff4fd8' }) + E('line', { x1: 0, y1: 202, x2: 0, y2: 210, stroke: '#ff4fd8', 'stroke-width': 1 });
  if (t.heroStyle === 'astronaut') body = E('circle', { cx: 0, cy: 203, r: 4.5, fill: c }) + E('rect', { x: -2.5, y: 201.5, width: 5, height: 3, rx: 1.5, fill: '#79c0ff' }) + E('rect', { x: -3.5, y: 207, width: 7, height: 7, rx: 2, fill: c }) + E('rect', { x: -6, y: 207, width: 3, height: 6, fill: '#c9d1d9' });
  const legs = [0, 1].map((k) => E('line', { x1: 0, y1: 214, x2: 0, y2: 220, stroke: c, 'stroke-width': 2, style: `transform-box:view-box;transform-origin:0px 214px;animation:leg .45s ease-in-out infinite alternate${k ? '-reverse' : ''}` })).join('');
  return E('g', { style: anim('carL', 40, { delay: 8 }) }, E('g', { style: anim('bob', 0.45, { timing: 'ease-in-out' }) }, body) + legs);
}

function drawCars(t, ctx) {
  if (!t.cars) return '';
  const n = ctx.data.week > 0 ? clamp(1 + Math.floor(ctx.data.week / 5), 1, 3) : 1;
  const lanes = [['carL', 9, 0, 226], ['carR', 12, 5, 242], ['carL', 15, 9, 226]].slice(0, n);
  return lanes.map((c, k) => {
    const col = t.cars[k % t.cars.length];
    const fwd = c[0] === 'carL';
    let g;
    if (t.carStyle === 'rover') {
      g = E('rect', { x: 0, y: c[3] - 9, width: 20, height: 7, rx: 2, fill: col }) + E('line', { x1: 14, y1: c[3] - 9, x2: 16, y2: c[3] - 16, stroke: col, 'stroke-width': 1.5 }) +
        E('circle', { cx: 16, cy: c[3] - 17, r: 2, fill: '#79c0ff' }) + [3, 10, 17].map((wx) => E('circle', { cx: wx, cy: c[3], r: 2.6, fill: '#2b2f36' })).join('');
    } else {
      g = E('rect', { x: 0, y: c[3] - 6, width: 20, height: 7, rx: 2, fill: col }) + E('rect', { x: 5, y: c[3] - 10, width: 10, height: 5, rx: 1.5, fill: col }) +
        E('rect', { x: fwd ? 19 : -2, y: c[3] - 5, width: 3, height: 2, fill: '#fff6c2' });
    }
    return E('g', { style: anim(c[0], c[1], { delay: c[2] }) }, g);
  }).join('');
}

// Monsters = your open issues (max 6). No open issues, no monsters.
function drawMonsters(t, ctx) {
  if (!t.monster) return '';
  const n = Math.min(6, ctx.data.issues || 0);
  const R = rng(hash('mon:' + ctx.data.username));
  let s = '';
  for (let m = 0; m < n; m++) {
    const mx = r1(60 + m * 140 + R() * 60), c = t.monster;
    let body;
    if (t.monsterStyle === 'ghost') body = E('path', { d: `M${mx - 6} 220v-8a6 6 0 0 1 12 0v8l-2-2-2 2-2-2-2 2-2-2z`, fill: c });
    else body = E('path', { d: `M${mx - 6} 218q0-12 6-12t6 12z`, fill: c });
    s += E('g', { style: anim('bob', 1 + R(), { timing: 'ease-in-out' }) }, body + E('circle', { cx: mx - 2, cy: 212, r: 1.4, fill: t.monsterStyle === 'ghost' ? '#1a1030' : '#ffffff' }) + E('circle', { cx: mx + 2, cy: 212, r: 1.4, fill: t.monsterStyle === 'ghost' ? '#1a1030' : '#ffffff' }));
  }
  return s;
}

export function render(themeIn, data) {
  const t = resolveTheme(themeIn);
  const R = rng(hash(data.username + ':' + t.name));
  const city = layoutCity(data).map((b) => ({ ...b }));
  const ctx = { t, R, data, city, windows: [], defs: [], css: [], skyAt: (y) => t.sky[clamp(Math.floor((y / GY) * t.sky.length), 0, t.sky.length - 1)] };
  const feats = t.features.map((f) => (Array.isArray(f) ? { name: f[0], opts: f[1] || {} } : { name: f, opts: {} }));
  // Data events every theme shows unless it switches them off.
  const on = (e) => t.events !== false && t.events?.[e] !== false;
  for (const e of EVENTS) if (on(e)) feats.push({ name: e, opts: {} });
  const layer = (name) => feats.filter((f) => FEATURES[f.name].layer === name).map((f) => FEATURES[f.name].draw(ctx, f.opts)).join('');
  const p = [];

  // The two top labels, measured first so ui features can sit between them
  // and name signs can keep out of everything the ui layer will cover.
  const L = pill(10, 8, fmt(t.left, data), t.pill.bg, t.pill.fg);
  const rt = fmt(t.right, data);
  const Rp = pill(W - (textW(rt) + 16) - 10, 8, rt, t.pill.bg, t.pill.fg);
  ctx.topRow = { left: 10 + L.w, right: W - Rp.w - 10 };
  ctx.keepOut = feats.flatMap((f) => FEATURES[f.name].reserve?.(ctx, f.opts) || []);

  // Richer drawing (gradient sky, deeper skyline, glow, shading, rooftop
  // details) in every theme except pixel-art ones. Decoration only: none of
  // it stands for data, and it draws from its own random stream so the
  // data-driven parts of the city stay exactly as before.
  const rich = (ctx.rich = t.rich !== false && !t.crisp);
  const DR = rng(hash('deco:' + data.username + ':' + t.name));

  // sky: one smooth gradient through the theme's colours (flat bands in
  // pixel themes), or a painted backdrop for themes that have one.
  const n = t.sky.length;
  if (rich && n > 1) {
    ctx.skyAt = (y) => { const f = clamp(y / GY, 0, 1) * (n - 1), i = Math.min(Math.floor(f), n - 2); return mixHex(t.sky[i], t.sky[i + 1], f - i); };
    ctx.defs.push(E('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, t.sky.map((c, i) => E('stop', { offset: r1(i / (n - 1)), 'stop-color': c })).join('')));
    p.push(E('rect', { x: 0, y: 0, width: W, height: GY + 1, fill: 'url(#sky)' }));
  } else t.sky.forEach((c, i) => p.push(E('rect', { x: 0, y: (i * GY) / n, width: W, height: GY / n + 1, fill: c })));
  if (t.backdrop) p.push(E('image', { href: backdrop(t.backdrop), x: 0, y: 0, width: W, height: GY + 1, preserveAspectRatio: 'xMidYMax slice', ...(t.crisp ? { style: 'image-rendering:pixelated' } : {}) }));
  // (Stars come from the same random stream as the windows: keep the calls
  // even when a painted backdrop has its own stars, so nothing reshuffles.)
  if (t.stars) for (let i = 0; i < 60; i++) { const st = E('circle', { cx: R() * W, cy: R() * 150, r: R() < 0.15 ? 1.5 : 0.8, fill: t.stars, class: 'tw', style: twinkle(R, 2, 3) }); if (!t.backdrop) p.push(st); }
  p.push(layer('sky'));

  // far skyline (same shape in every theme), with a fainter, taller layer
  // behind it and a haze over the horizon in rich themes
  if (rich && !t.backdrop) {
    const XR = rng(hash('farther:' + data.username)), col = mixHex(t.far, ctx.skyAt(GY - 70), 0.55);
    for (let fx = -6; fx < W;) { const w = 12 + XR() * 24, h = 55 + XR() * 85; p.push(E('rect', { x: fx, y: GY - h, width: w, height: h, fill: col })); fx += w + XR() * 2; }
  }
  const FR = rng(hash('far:' + data.username));
  for (let fx = 0; fx < W;) {
    const w = 18 + FR() * 30, h = 30 + FR() * 70;
    if (t.depth) p.push(blockFaces(fx, GY - h, w, h, t.far, t.depth.dx * 0.6, t.depth.dy * 0.6));
    p.push(E('rect', { x: fx, y: GY - h, width: w, height: h, fill: t.far }));
    fx += w;
  }
  if (rich) {
    ctx.defs.push(E('linearGradient', { id: 'haze', x1: 0, y1: 0, x2: 0, y2: 1 }, E('stop', { offset: 0, 'stop-color': ctx.skyAt(GY), 'stop-opacity': 0 }) + E('stop', { offset: 1, 'stop-color': ctx.skyAt(GY), 'stop-opacity': t.mode === 'light' ? 0.35 : 0.5 })));
    p.push(E('rect', { x: 0, y: 110, width: W, height: GY - 110, fill: 'url(#haze)' }));
  }
  p.push(layer('back'));

  // buildings + windows
  // Every window is one day of that repo's life. Read a building like a
  // calendar: the bottom-left window is the oldest day, then left to right
  // along each floor, floor by floor up; the top-right window is today. A day
  // you committed to the repo lights its window, brighter the more commits
  // (4 levels: 1, 2-3, 4-6, 7+), in the theme's own colours. Today's window
  // flickers if you committed today. Bigger buildings show more days.
  // A repo whose daily history can't be read lights from the ground up as
  // high as it is recent instead.
  const DAY = 86400000, todayMs = Date.parse((data.today || '2000-01-01') + 'T12:00:00Z');
  const dayISO = (back) => new Date(todayMs - back * DAY).toISOString().slice(0, 10);
  const levelOf = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
  const fill = (days) => (days == null ? 0.35 : clamp(1 - (Math.log10(1 + days) / Math.log10(401)) * 0.95, 0.05, 1));
  const density = clamp(t.lit * 1.9, 0.35, 0.95);
  const released = (r) => on('rocket') && r?.last_release_at && (todayMs - Date.parse(r.last_release_at)) / DAY <= 7.5;
  const glow = {}; // lit windows that glow, by colour (dark rich themes)
  for (const b of city) {
    b.fill = t.buildings === 'language' ? (b.repo?.language_color || pick(R, t.fillers)) : pick(R, t.buildings);
    // 3D themes: a lit roof and a shaded side behind the front face, which
    // stays flat so every day-window shows.
    if (t.depth) p.push(blockFaces(b.x, b.y, b.w, b.h, b.fill, t.depth.dx, t.depth.dy));
    p.push(E('rect', { x: b.x, y: b.y, width: b.w, height: b.h, fill: b.fill }));
    // Shade the right edge so towers read as solid blocks.
    if (rich && !t.depth) p.push(E('rect', { x: b.x + b.w - Math.min(5, b.w * 0.12), y: b.y, width: Math.min(5, b.w * 0.12), height: b.h, fill: '#000000', opacity: 0.16 }));
    if (!b.small) {
      const ws = t.windowSize, step = ws + 4.5;
      const counts = b.repo?.day_counts;
      // This building's 4 light levels: GitHub-light uses GitHub's greens;
      // other themes fade one theme colour (picked per repo) from dim to full.
      const dark = t.dwin || mixHex(b.fill, '#000000', 0.35);
      const hue = t.win[hash('hue:' + (b.repo?.name || '')) % t.win.length];
      const levels = t.levels || (t.windowMode === 'contrib' ? t.win.slice(0, 4) : (t.mode === 'light' ? [0.6, 0.75, 0.88, 1] : [0.4, 0.62, 0.82, 1]).map((k) => mixHex(dark, hue, k)));
      const grid = [];
      for (let wy = b.y + 8; wy < GY - 6; wy += step) for (let wx = b.x + 4; wx < b.x + b.w - ws - 2; wx += t.windowGap) grid.push([wx, wy]);
      // Calendar order: bottom row first, left to right.
      grid.sort((a, c) => c[1] - a[1] || a[0] - c[0]);
      const days = b.repo?.days_since_push, level = fill(days), late = days != null && days <= 1;
      grid.forEach(([wx, wy], i) => {
        let c = null, flick = false;
        if (counts) {
          const back = grid.length - 1 - i, n = counts[dayISO(back)] || 0, lv = levelOf(n);
          if (lv) { c = levels[lv - 1]; flick = back === 0; }
        } else {
          const floor = (GY - wy) / b.h;
          if (floor <= level + (R() - 0.5) * 0.18 && R() < density) { c = pick(R, t.win); flick = late && floor > 0.7 && R() < 0.6; }
        }
        if (c) {
          p.push(E('rect', { x: wx, y: wy, width: ws, height: ws * 1.25, fill: c, class: flick ? 'tw' : undefined, style: flick ? 'animation-duration:1.6s' : undefined }));
          ctx.windows.push({ x: wx, y: wy, s: ws, c });
          if (rich && t.mode !== 'light' && !flick) glow[c] = (glow[c] || '') + `M${r1(wx)} ${r1(wy)}h${r1(ws)}v${r1(ws * 1.25)}h${r1(-ws)}z`;
        } else if (t.dwin) p.push(E('rect', { x: wx, y: wy, width: ws, height: ws * 1.25, fill: t.dwin }));
      });
      const roofStart = p.length; // roof things sit on the 3D roof's middle
      if (rich || released(b.repo)) {
        // A ledge along the roof, and maybe a water tank, AC units or a
        // stair hut on the roof's left side (the centre holds the name sign's
        // rod, the right corner the issue antenna).
        if (rich && !t.depth) p.push(E('rect', { x: b.x - 1, y: b.y - 2, width: b.w + 2, height: 3, fill: mixHex(b.fill, '#ffffff', 0.2) }));
        b.deco = 2;
        const kind = rich && b.w >= 24 ? Math.floor(DR() * 4) : 0, x0 = b.x + 3, ink = mixHex(b.fill, '#000000', 0.35), lite = mixHex(b.fill, '#ffffff', 0.25);
        if (released(b.repo)) {
          // This repo published a release in the last 7 days: a rocket
          // launches from its roof, again and again.
          const rk = E('path', { d: `M${r1(x0)} ${r1(b.y - 3)}v-7q0-5 3-8q3 3 3 8v7z`, fill: '#f4f6fb' }) + E('path', { d: `M${r1(x0)} ${r1(b.y - 6)}l-2 4h2zM${r1(x0 + 6)} ${r1(b.y - 6)}l2 4h-2z`, fill: '#e2484f' }) +
            E('path', { d: `M${r1(x0 + 1)} ${r1(b.y - 3)}q2 7 4 0z`, fill: '#ffb347', class: 'fb', style: 'transform-origin:top;' + anim('flame', 0.2, { timing: 'ease-in-out' }) });
          p.push(E('rect', { x: x0 - 2, y: b.y - 3, width: 10, height: 1.5, fill: ink }) + E('g', { style: anim('launch', 7, { timing: 'ease-in', delay: DR() * 7 }) }, rk));
          b.deco = 21;
        } else if (kind === 1) {
          p.push(E('path', { d: `M${r1(x0 + 1)} ${r1(b.y - 2)}v-3M${r1(x0 + 6)} ${r1(b.y - 2)}v-3`, stroke: ink, 'stroke-width': 1 }) +
            E('rect', { x: x0, y: b.y - 10, width: 7, height: 5, rx: 1, fill: ink }) + E('polygon', { points: `${r1(x0 - 0.5)},${r1(b.y - 10)} ${r1(x0 + 3.5)},${r1(b.y - 12.5)} ${r1(x0 + 7.5)},${r1(b.y - 10)}`, fill: lite }));
          b.deco = 13;
        } else if (kind === 2) {
          p.push(E('rect', { x: x0, y: b.y - 5, width: 5, height: 3, fill: lite }) + E('rect', { x: x0 + 6, y: b.y - 6, width: 4, height: 4, fill: ink }));
          b.deco = 6;
        } else if (kind === 3) {
          p.push(E('rect', { x: x0, y: b.y - 8, width: 8, height: 6, fill: ink }) + E('rect', { x: x0 + 5, y: b.y - 6, width: 2, height: 4, fill: lite }));
          b.deco = 8;
        }
      }
      if (t.topDome && R() < 0.4) p.push(E('path', { d: `M${r1(b.x + 2)} ${r1(b.y)}a${r1(b.w / 2 - 2)} ${r1(b.w / 2 - 2)} 0 0 1 ${r1(b.w - 4)} 0z`, fill: t.topDome, opacity: 0.4 }));
      // An antenna with a blinking light (in the theme's beacon colour) means
      // exactly one thing: this repo has open issues. More issues, faster
      // blink: 1 issue every 1.6s, down to 0.4s at 6 or more. No issues, no
      // antenna. It stands near the roof's right corner and stays shorter than
      // the rod of the name sign above the roof's centre, so the sign never
      // hides the light.
      const issues = b.repo?.open_issues || 0;
      if (issues > 0) {
        const cx = b.x + b.w - Math.min(5, b.w / 4), tip = b.y - (SIGN.rod - 6);
        const speed = r1(Math.max(0.4, 1.6 - (Math.min(issues, 6) - 1) * 0.24));
        p.push(E('line', { x1: cx, y1: b.y, x2: cx, y2: tip, stroke: t.antenna, 'stroke-width': 1.5 }) +
          E('circle', { cx, cy: tip - 1, r: 2.4, fill: t.beacon, class: 'tw beacon', style: `animation-duration:${speed}s` }));
      }
      if (t.depth && p.length > roofStart) p.push(E('g', { transform: `translate(${r1(t.depth.dx / 2)} ${r1(-t.depth.dy / 2)})` }, p.splice(roofStart).join('')));
    } else {
      const door = t.windowMode === 'contrib' ? t.win[1] : t.win[0];
      if (t.smallRoof === 'dome') p.push(E('path', { d: `M${r1(b.x)} ${r1(b.y)}a${r1(b.w / 2)} ${r1(b.w / 2)} 0 0 1 ${r1(b.w)} 0z`, fill: t.domeColor || b.fill, opacity: t.domeColor ? 0.6 : 1 }));
      else if (t.smallRoof === 'tri') p.push(E('polygon', { points: `${r1(b.x - 2)},${r1(b.y)} ${r1(b.x + b.w / 2)},${r1(b.y - 10)} ${r1(b.x + b.w + 2)},${r1(b.y)}`, fill: t.roof || b.fill }));
      p.push(E('rect', { x: b.x + b.w / 2 - 3, y: b.y + b.h - 9, width: 6, height: 9, fill: door }));
    }
  }
  // Lit windows glow softly into the night (one blurred layer, static).
  const glowPaths = Object.entries(glow).map(([c, d]) => E('path', { d, fill: c })).join('');
  if (glowPaths) {
    ctx.defs.push(E('filter', { id: 'wglow', x: -0.1, y: -0.1, width: 1.2, height: 1.2 }, E('feGaussianBlur', { stdDeviation: 2.2 })));
    p.push(E('g', { filter: 'url(#wglow)', opacity: 0.75 }, glowPaths));
  }
  p.push(layer('mid'));

  // ground, street, traffic
  p.push(GROUNDS[t.ground.type](ctx, t.ground));
  // 3D themes: light from the upper left casts each tower's shadow down and
  // to the right across the pavement.
  if (t.depth) p.push(E('path', { d: city.map((b) => `M${r1(b.x)} ${GY}h${r1(b.w)}l14 9h${r1(-b.w)}z`).join(''), fill: '#000000', opacity: 0.28 }));
  p.push(layer('street'));
  if (t.road) {
    if (t.lane) p.push(E('path', { d: 'M0 236h900', stroke: t.lane, 'stroke-width': 1.5, 'stroke-dasharray': '14 12', opacity: 0.4 }));
    p.push(drawCars(t, ctx), drawHero(t, ctx), drawMonsters(t, ctx));
  }
  p.push(layer('front'));

  // labels
  p.push(L.svg, Rp.svg, layer('ui'));

  const title = `${data.username}'s GitWorld (${t.label})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title)}"${t.crisp ? ' shape-rendering="crispEdges"' : ''}>` +
    `<title>${esc(title)}</title><style>${CSS}${ctx.css.join('')}</style>` +
    (ctx.defs.length ? `<defs>${ctx.defs.join('')}</defs>` : '') +
    E('clipPath', { id: 'frame' }, E('rect', { width: W, height: H, rx: 12 })) +
    `<g clip-path="url(#frame)">${p.join('')}</g></svg>`;
}
