// Feature library. Each feature draws one layer of decoration and reads
// only real data from ctx.data. A feature whose data is missing returns ''
// so nothing is ever invented.
//
// Layers, back to front:
//   sky    -> after the sky colors, before the far skyline
//   back   -> after the far skyline, before the main buildings
//   mid    -> on top of the buildings
//   street -> on the ground, behind the road traffic
//   front  -> in front of everything except the labels
//   ui     -> labels and legends
import { E, anim, pick, twinkle, textW, clamp, r1, esc, rng, hash, view, sx, TOP } from './svg.mjs';

const tall = (ctx) => ctx.city.filter((b) => !b.small);
// Towers that carry a name sign: public repos, except your profile repo.
// Private repos' towers and the profile repo's tower have no sign.
const landmarks = (ctx) => ctx.city.filter((b) => b.repo && !b.repo.private && !b.repo.profile);
const spread = (arr, n) => {
  if (n >= arr.length) return arr;
  const out = [];
  for (let i = 0; i < n; i++) out.push(arr[Math.floor(((i + 0.5) * arr.length) / n)]);
  return out;
};
const MONO = 'monospace';
// A soft outline in the sky's colour behind text that has no box of its own,
// so it stays readable over bright skies and clouds.
const HALO = (ctx) => (ctx.t.mode === 'light' ? { stroke: ctx.t.pill?.bg || '#ffffff', 'stroke-width': 3, 'stroke-linejoin': 'round', 'paint-order': 'stroke' } : {});

// Name signs: 16px tall, standing on a rod this far above the roof.
export const SIGN = { h: 16, h2: 28, rod: 14, cap: 14 };

// A repo name as it goes on a sign: one line if it fits SIGN.cap letters,
// else two lines (the box grows taller, not wider), broken where the name
// already breaks (- _ . or a capital), as evenly as possible. A line still
// too long ends in "…". With narrow, a name that fits one line is split too,
// if it has a natural break (a narrower sign for a crowded roof).
export function wrapName(name, narrow = false) {
  const cap = SIGN.cap, cut = (s) => (s.length > cap ? s.slice(0, cap - 1) + '…' : s);
  if (name.length <= cap && !narrow) return [name];
  let best = -1;
  for (let i = 1; i < name.length; i++) {
    const brk = '-_. '.includes(name[i - 1]) || (/[a-z0-9]/.test(name[i - 1]) && /[A-Z]/.test(name[i]));
    if (brk && (best < 0 || Math.max(i, name.length - i) < Math.max(best, name.length - best))) best = i;
  }
  if (best < 0) {
    if (name.length <= cap) return [name];
    best = Math.ceil(name.length / 2);
  }
  return [cut(name.slice(0, best)), cut(name.slice(best))];
}
const linesW = (lines) => Math.max(...lines.map((l) => textW(l))) + 10;

const SANS = 'Segoe UI, Helvetica, Arial, sans-serif';

// Darken (or, with '#ffffff', lighten) a hex colour toward `to` by k.
// How bright a colour looks, 0 (black) to 1 (white).
const lum = (hex) => { let h = hex.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].reduce((a, i, j) => a + parseInt(h.slice(i, i + 2), 16) / 255 * [0.3, 0.59, 0.11][j], 0); };
// A train body dark enough for its lit windows to stand out.
const trainBody = (c, light) => (Math.abs(lum(c) - lum(light)) < 0.3 ? mixColor(c, 0.55) : c);
const mixColor = (hex, k, to = '#000000') => {
  const rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const [a, b] = [rgb(hex), rgb(to)];
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
};

// Left x for something `w` wide in the top row, just left of the top-right
// label, or null when it would run into the top-left label.
const topRow = (ctx, w) => {
  const r = ctx.topRow;
  if (!r) return null;
  const x = r.right - 8 - w;
  return x >= r.left + 8 ? x : null;
};

function falling(ctx, { count, shape, colors, name, dur = [6, 7], startY = 40 }) {
  const R = ctx.R;
  let s = '';
  for (let k = 0; k < count; k++) {
    const x = R() * 1000;
    const y = TOP + R() * startY - 10;
    const c = pick(R, colors);
    const d = dur[0] + R() * dur[1];
    const st = anim(name, d, { delay: R() * d });
    if (shape === 'dot') s += E('circle', { cx: x, cy: y, r: 0.8 + R() * 1.6, fill: c, opacity: 0.9, style: st });
    else if (shape === 'petal') s += E('ellipse', { cx: x, cy: y, rx: 2.6, ry: 1.5, fill: c, class: 'fb', style: st });
    else if (shape === 'leaf') s += E('path', { d: `M${r1(x)} ${r1(y)}q4-5 8 0q-4 5-8 0z`, fill: c, class: 'fb', style: st });
    else if (shape === 'confetti') s += E('rect', { x, y, width: 3, height: 5, fill: c, class: 'fb', style: st });
  }
  return s;
}

// Where a sun, moon or planet goes: the theme's spot if that sky is open,
// else the nearest open patch of sky, clear of every tower, the space each
// name sign needs above its roof, and the two top labels. (Its position is
// decoration; what it shows, like the moon's phase, is not.) Fixed discs
// (o.fixed) stay put, e.g. a sun setting behind the towers.
function skySpot(ctx, key, o) {
  ctx.spots ??= {};
  if (ctx.spots[key]) return ctx.spots[key];
  // (a theme gives y as if the sky started at 0; a fixed disc sits by the horizon)
  const { r, fixed } = o, y = fixed ? o.y : TOP + o.y, x = sx(o.x), W = view.W, m = r * 1.25 + 4;
  if (fixed || !ctx.city) return (ctx.spots[key] = { x, y, r });
  const signed = (b) => b.repo && !b.repo.private && !b.repo.profile;
  // A sign can hang wider than its tower, as wide as its whole name on one
  // line (its widest form), so the sign never has to squeeze for the disc.
  const half = (b) => Math.max(b.w / 2 + 10, linesW([b.repo.name.slice(0, 24)]) / 2 + 4);
  const zones = ctx.city.map((b) => signed(b)
    ? { x0: b.x + b.w / 2 - half(b), x1: b.x + b.w / 2 + half(b), y0: b.y - SIGN.rod - 2 * SIGN.h - 8 - SIGN.h2 - 4 }
    : { x0: b.x - 2, x1: b.x + b.w + 2, y0: b.y - 4 });
  const tr = ctx.topRow || { left: 0, right: W };
  const ok = (cx, cy) => cy - m >= TOP + 2 && cx - m >= 4 && cx + m <= W - 4 &&
    !zones.some((z) => cx + m > z.x0 && cx - m < z.x1 && cy + m > z.y0) &&
    !(cy - m < TOP + 32 && (cx - m < tr.left + 4 || cx + m > tr.right - 4));
  const search = (test, ys) => {
    for (let d = 0; d < W; d += 6) for (const cx of d ? [x - d, x + d] : [x]) for (const cy of ys) if (test(cx, cy)) return { x: cx, y: cy, r };
  };
  // No open sky (a crowded city, or a big sun): let it sit lower, partly
  // behind the towers, as long as it stays out from under every sign.
  const signs = ctx.city.filter(signed).map((b) => ({ x0: b.x + b.w / 2 - half(b), x1: b.x + b.w / 2 + half(b), y0: b.y - SIGN.rod - 2 * SIGN.h - 8 - SIGN.h2 - 4, y1: b.y }));
  const behind = (cx, cy) => cy - m >= TOP + 2 && cx - m >= 4 && cx + m <= W - 4 &&
    !signs.some((z) => cx + m > z.x0 && cx - m < z.x1 && cy + m > z.y0 && cy - m < z.y1) &&
    !ctx.city.some((b) => cx + r > b.x && cx - r < b.x + b.w && cy > b.y - 2) && // top half shows
    !(cy - m < TOP + 32 && (cx - m < tr.left + 4 || cx + m > tr.right - 4));
  // A disc with no room left is simply not drawn, so it never pushes a name
  // sign out of the way or sits under one.
  return (ctx.spots[key] = search(ok, [y, y - 6, y + 6, y + 12, y + 20, y + 30]) || search(behind, [y, y + 12, y + 24, y + 40, y + 60]) || { x, y, r, none: true });
}
const discBox = ({ x, y, r, none }) => (none ? [] : [{ x0: x - r - 3, x1: x + r + 3, y0: y - r - 3, y1: y + r + 3 }]);

// Roofs that get a crane: repos created in the last 30 days, unless they
// launched a release rocket this week.
// The heatmap billboard stands on one unnamed roof (a private repo or the
// profile repo): the widest one free of cranes and issue antennas, low
// enough to stay clear of the top labels.
function billboardSpot(ctx) {
  if (ctx.billboard !== undefined) return ctx.billboard;
  const free = (ctx.city || []).filter((b) => (b.repo?.private || b.repo?.profile) && b.w >= 46 && b.y >= TOP + 66 &&
    !(b.repo.open_issues > 0) && !hasCrane(b, ctx.data.today));
  // the roof with the spire on it last
  const b = free.sort((p, q) => (p === ctx.spireOn) - (q === ctx.spireOn) || q.w - p.w || p.x - q.x)[0];
  if (!b || ctx.data.public_only || (ctx.data.calendar || []).length < 7) return (ctx.billboard = null);
  const weeks = clamp(Math.floor((b.w - 10) / 3.4), 8, 16), pw = r1(weeks * 3.4 + 3.4), ph = r1(7 * 3.4 + 3.4);
  const x = r1(b.x + (b.w - pw) / 2), y = r1(b.y - 6 - ph);
  return (ctx.billboard = { b, weeks, x, y, pw, ph });
}
// The contribution billboard's panel and its legs (down to s.legY), drawn
// apart so the legs can stand behind a name sign.
export function heatParts(ctx, s) {
      const { t } = ctx, light = t.mode === 'light';
      const lv = t.heat || (light ? ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'] : ['#1f2630', '#0e4429', '#006d32', '#26a641', '#39d353']);
      const panel = t.heatPanel || (light ? '#ffffff' : '#0d1117'), edge = mixColor(panel, 0.35, light ? '#000000' : '#ffffff');
      const cal = ctx.data.calendar || [];
      const lastDay = new Date((cal.at(-1)?.date || ctx.data.today) + 'T12:00:00Z');
      const level = (d) => d.level ?? (d.count <= 0 ? 0 : d.count === 1 ? 1 : d.count <= 3 ? 2 : d.count <= 6 ? 3 : 4);
      const byDate = new Map(cal.map((d) => [d.date, d]));
      // Columns are weeks (Sunday at the top), this week on the right.
      const start = new Date(lastDay.getTime() - (lastDay.getUTCDay() + 7 * (s.weeks - 1)) * 864e5);
      const cells = lv.map(() => '');
      let o = '';
      const legs = E('path', { d: `M${r1(s.x + 6)} ${r1(s.y + s.ph)}V${r1(s.legY)}M${r1(s.x + s.pw - 6)} ${r1(s.y + s.ph)}V${r1(s.legY)}`, stroke: edge, 'stroke-width': 1.4 });
      o += E('rect', { x: s.x, y: s.y, width: s.pw, height: s.ph, rx: 1.5, fill: panel, stroke: edge, 'stroke-width': 0.8 });
      for (let w = 0; w < s.weeks; w++) for (let r = 0; r < 7; r++) {
        const day = new Date(start.getTime() + (w * 7 + r) * 864e5), iso = day.toISOString().slice(0, 10);
        if (day > lastDay) continue;
        const d = byDate.get(iso), L = d ? level(d) : 0, today = iso === ctx.data.today && L > 0, cx = r1(s.x + 1.7 + w * 3.4), cy = r1(s.y + 1.7 + r * 3.4);
        if (today) o += E('rect', { x: cx, y: cy, width: 2.6, height: 2.6, rx: 0.5, fill: lv[L], class: 'tw', style: 'animation-duration:2.4s' });
        else cells[L] += `M${cx} ${cy}h2.6v2.6h-2.6z`;
      }
      // one path per level, like the windows
      o += cells.map((dd, L) => (dd ? E('path', { class: 'cells', d: dd, fill: lv[L] }) : '')).join('');
      return { legs, board: o };
}

export { billboardSpot };
export const roofTaken = (ctx, b) => hasCrane(b, ctx.data.today) || billboardSpot(ctx)?.b === b;

export const CRANE_SLOT = '<g class="crane-slot"/>';
const CRANE_H = 22; // a crane's full height above its roof
export function hasCrane(b, todayISO) {
  const today = Date.parse((todayISO || '2000-01-01') + 'T12:00:00Z'), DAY = 864e5;
  const recent = (iso, days) => !!iso && (today - Date.parse(iso)) / DAY <= days && (today - Date.parse(iso)) >= -DAY;
  return b.w >= 20 && recent(b.repo?.created_at, 30) && !recent(b.repo?.last_release_at, 7.5);
}
function craneSpots(ctx) {
  if (ctx.cranes) return ctx.cranes;
  return (ctx.cranes = (ctx.city || []).filter((b) => hasCrane(b, ctx.data.today))
    // The tower stands on the right side of the roof and the arm reaches left
    // across the same roof, low enough to fit under the name sign.
    .map((b) => ({ b, m: r1(b.x + b.w - 5), L: r1(clamp(b.w / 2 - 6, 8, 22)), top: r1(b.y - 10), base: r1(b.y) })));
}
export const isNewRepo = (ctx, b) => craneSpots(ctx).some((c) => c.b === b);

export const FEATURES = {
  // ---------- sky ----------
  lightning: {
    layer: 'sky',
    // A storm far behind the city: every few seconds the sky flickers and a
    // bolt shows for a moment. The buildings stay dark against the flash.
    draw(ctx, o = {}) {
      const { color = '#c9d4ff', bolt = '#f4f6ff', x = sx(610), every = 9 } = o;
      const flash = anim('flash', every);
      let s = E('rect', { x: 0, y: TOP, width: 900, height: 210 - TOP, fill: color, opacity: 0, style: flash });
      s += E('path', { d: `M${x} ${TOP}l-18 48l12 3l-22 52l10 3l-16 44l33-57l-12-3l20-47l-11-3l12-40z`, fill: bolt, opacity: 0, style: flash });
      return s;
    },
  },
  moon: {
    layer: 'sky',
    // Moon phase = days since your last contribution (full moon = today).
    // Name signs keep out of its way so the phase stays readable.
    reserve(ctx, o = {}) { return discBox(skySpot(ctx, 'moon', { x: 250, y: 58, r: 11, ...o })); },
    draw(ctx, o = {}) {
      const { r = 11, color = '#ffd866', glow = true, phase = true } = o, sp = skySpot(ctx, 'moon', { x: 250, y: 58, r: 11, ...o });
      if (sp.none) return '';
      const { x, y } = sp;
      const d = ctx.data.days_since_last;
      const ph = phase && d != null ? clamp(d, 0, 14) / 14 : 0;
      let s = '';
      if (glow && ph < 0.5) s += E('circle', { cx: x, cy: y, r: r * 1.9, fill: color, opacity: 0.1 });
      // The dark part is cut out with a mask, so it works over any sky.
      if (ph > 0.04) {
        ctx.defs.push(E('mask', { id: 'moonph' }, E('rect', { x: x - r - 2, y: y - r - 2, width: 2 * r + 4, height: 2 * r + 4, fill: '#ffffff' }) +
          E('circle', { cx: x + 2 * r * (1 - ph) + 0.5, cy: y - 0.5, r: r + 0.6, fill: '#000000' })));
        return s + E('circle', { cx: x, cy: y, r, fill: color, mask: 'url(#moonph)' });
      }
      return s + E('circle', { cx: x, cy: y, r, fill: color });
    },
  },
  sun: {
    layer: 'sky',
    reserve(ctx, o = {}) { return o.fixed ? [] : discBox(skySpot(ctx, 'sun', { x: 120, y: 50, r: 18, ...o })); },
    draw(ctx, o = {}) {
      const { r = 18, color = '#ffd166', glow = 0.18, rays = null } = o, sp = skySpot(ctx, 'sun', { x: 120, y: 50, r: 18, ...o });
      if (sp.none) return '';
      const { x, y } = sp;
      let s = '';
      if (ctx.eclipse) {
        // eclipsed: the sky darkens, and the moon covers the sun but for its
        // corona and one bright bead at the edge
        ctx.eclipsed = true;
        ctx.defs.push(E('radialGradient', { id: 'corona' }, E('stop', { offset: 0.36, 'stop-color': '#fff6da', 'stop-opacity': 0.95 }) + E('stop', { offset: 0.55, 'stop-color': '#ffe3a3', 'stop-opacity': 0.4 }) + E('stop', { offset: 1, 'stop-color': '#ffe3a3', 'stop-opacity': 0 })));
        return E('g', { class: 'eclipse' }, E('rect', { x: 0, y: TOP, width: view.W, height: 211 - TOP, fill: '#101a3a', opacity: 0.38 }) +
          E('circle', { cx: x, cy: y, r: r1(r * 2.4), fill: 'url(#corona)' }) + E('circle', { cx: x, cy: y, r: r1(r + 1), fill: '#fff6da' }) + E('circle', { cx: x, cy: y, r, fill: '#131a2e' }) +
          E('circle', { cx: r1(x + r * 0.72), cy: r1(y - r * 0.72), r: r1(r * 0.16), fill: '#ffffff', class: 'tw', style: 'animation-duration:3s' }));
      }
      if (glow) s += E('circle', { cx: x, cy: y, r: r * 1.7, fill: color, opacity: glow });
      if (rays) {
        let d = '';
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          d += `M${r1(x + Math.cos(a) * (r + 5))} ${r1(y + Math.sin(a) * (r + 5))}L${r1(x + Math.cos(a) * (r + 12))} ${r1(y + Math.sin(a) * (r + 12))}`;
        }
        s += E('path', { d, stroke: rays, 'stroke-width': 2.5, 'stroke-linecap': 'round', class: 'fb', style: anim('spin', 30) });
      }
      return s + E('circle', { cx: x, cy: y, r, fill: color });
    },
  },
  retroSun: {
    layer: 'sky',
    draw(ctx, o = {}) {
      const { x = 450, y = 112, r = 88, colors = ['#ffe066', '#ffc34d', '#ff9a4d', '#ff6f61', '#ff4f8b', '#e0379e'] } = o;
      ctx.defs.push(E('clipPath', { id: 'rsun' }, E('circle', { cx: x, cy: y, r })));
      const n = colors.length, band = (2 * r) / n;
      let g = '';
      colors.forEach((c, i) => {
        const gap = i >= n / 2 ? (i - n / 2 + 1) * 2.2 : 0;
        g += E('rect', { x: x - r, y: y - r + i * band, width: 2 * r, height: band - gap, fill: c });
      });
      return E('circle', { cx: x, cy: y, r: r * 1.25, fill: colors[2], opacity: 0.12 }) + E('g', { 'clip-path': 'url(#rsun)' }, g);
    },
  },
  clouds: {
    layer: 'sky',
    draw(ctx, o = {}) {
      const { color = '#ffffff', stroke = null, count = 3, y = 34, speed = 70, opacity = 1, pixel = false } = o;
      const R = ctx.R;
      let s = '';
      for (let i = 0; i < count; i++) {
        const cy = TOP + y + R() * 30, cx = R() * 200;
        const sw = stroke ? 1 : undefined;
        const c = pixel
          ? E('rect', { x: cx, y: cy, width: 40, height: 9, fill: color }) + E('rect', { x: cx + 9, y: cy - 8, width: 20, height: 9, fill: color })
          : E('ellipse', { cx, cy, rx: 30, ry: 9, fill: color, stroke, 'stroke-width': sw }) +
            E('ellipse', { cx: cx + 12, cy: cy - 8, rx: 15, ry: 10, fill: color, stroke, 'stroke-width': sw });
        s += E('g', { opacity: opacity < 1 ? opacity : undefined, style: anim('drift', speed, { delay: (i * speed) / count + R() * 5 }) }, c);
      }
      return s;
    },
  },
  shootingStar: {
    layer: 'sky',
    // Only appears if one of your repos was starred in the last 14 days.
    draw(ctx, o = {}) {
      const d = ctx.data.new_star_days;
      if (d == null || d > 14) return '';
      const { color = '#ffffff' } = o;
      return E('g', { style: anim('shoot', 7) },
        E('line', { x1: sx(760), y1: TOP + 30, x2: sx(760) + 40, y2: TOP + 14, stroke: color, 'stroke-width': 1.5, 'stroke-linecap': 'round' }) +
        E('circle', { cx: sx(760), cy: TOP + 30, r: 2, fill: color }));
    },
  },
  aurora: {
    layer: 'sky',
    // Brighter when you've been active this week.
    draw(ctx, o = {}) {
      const { colors = ['#3dffb0', '#57e8ff', '#7affc8'], rays = ['#5dffb8', '#9dffd9', '#c59bff'] } = o;
      const k = 0.55 + 0.45 * clamp((ctx.data.week || 0) / 10, 0, 1);
      const R = ctx.R;
      let s = '';
      // Vertical light rays give the curtains their texture.
      for (let x = 0; x < view.W; x += 5) {
        const top = TOP + 20 + 14 * Math.sin(x * 0.013) + 8 * Math.sin(x * 0.041);
        const bot = top + 66 + 30 * Math.sin(x * 0.027 + 1);
        s += E('line', { x1: x, y1: top, x2: x + 3, y2: bot, stroke: pick(R, rays), 'stroke-width': 2, opacity: r1((0.1 + R() * 0.2) * k), class: 'tw', style: twinkle(R, 3, 5) });
      }
      colors.forEach((c, i) => {
        const id = 'aur' + i;
        ctx.defs.push(E('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 },
          E('stop', { offset: 0, 'stop-color': c, 'stop-opacity': 0 }) +
          E('stop', { offset: 0.55, 'stop-color': c, 'stop-opacity': 0.35 }) +
          E('stop', { offset: 0.85, 'stop-color': c, 'stop-opacity': 0.95 }) +
          E('stop', { offset: 1, 'stop-color': c, 'stop-opacity': 0 })));
        const y0 = TOP + 8 + i * 13, amp = 15 + i * 5, depth = 98 - i * 10;
        let d = `M-120 ${y0}`;
        let flip = 1;
        for (let x = -120; x < 1020; x += 60) { d += ` Q${x + 30} ${y0 + flip * amp} ${x + 60} ${y0}`; flip = -flip; }
        d += ` L1020 ${y0 + depth}`;
        for (let x = 1020; x > -120; x -= 60) { d += ` Q${x - 30} ${y0 + depth + flip * amp * 0.7} ${x - 60} ${y0 + depth}`; flip = -flip; }
        d += 'Z';
        s += E('path', { d, fill: `url(#${id})`, opacity: r1(k * (1 - i * 0.12)), class: 'fb', style: anim('auro', 9 + i * 3, { timing: 'ease-in-out', dir: 'alternate', delay: i * 2 }) });
      });
      return s;
    },
  },
  lightRays: {
    layer: 'sky',
    draw(ctx, o = {}) {
      const { color = '#bff3ff' } = o;
      return [[120, 60], [330, 90], [600, 70], [800, 50]].map(([a, b]) => [sx(a), b])
        .map((r, k) => E('polygon', { points: `${r[0]},${TOP} ${r[0] + r[1]},${TOP} ${r1(r[0] + r[1] * 2.2)},210 ${r1(r[0] + r[1] * 0.8)},210`, fill: color, opacity: 0.07, style: anim('ray', 4 + k, { timing: 'ease-in-out' }) }))
        .join('');
    },
  },
  earth: {
    layer: 'sky',
    reserve(ctx, o = {}) { return discBox(skySpot(ctx, 'earth', { x: 700, y: 62, r: 26, ...o })); },
    draw(ctx, o = {}) {
      const { r = 26 } = o, sp = skySpot(ctx, 'earth', { x: 700, y: 62, r: 26, ...o });
      if (sp.none) return '';
      const { x, y } = sp;
      return E('circle', { cx: x, cy: y, r: r * 1.35, fill: '#4da3ff', opacity: 0.12 }) +
        E('circle', { cx: x, cy: y, r, fill: '#2f7bd8' }) +
        E('path', { d: `M${x - 14} ${y - 10}q8-8 16-2q6 6-2 10q-8 2-6 10q-10-2-8-18zM${x + 6} ${y + 6}q10-4 14 4q-4 10-14 8z`, fill: '#4fbf6a' }) +
        E('path', { d: `M${x - 20} ${y + 4}q10-4 18 0M${x + 2} ${y - 16}q8-3 14 1`, stroke: '#ffffff', 'stroke-width': 2.5, 'stroke-linecap': 'round', fill: 'none', opacity: 0.8 }) +
        E('path', { d: `M${x} ${y - r}a${r} ${r} 0 0 1 0 ${2 * r}a${r * 0.55} ${r} 0 0 0 0 ${-2 * r}z`, fill: '#000000', opacity: 0.35 });
    },
  },
  twoMoons: {
    layer: 'sky',
    draw() {
      return E('circle', { cx: sx(620), cy: TOP + 44, r: 9, fill: '#e8c9b0' }) + E('circle', { cx: sx(620) - 3, cy: TOP + 42, r: 2, fill: '#cfae94' }) +
        E('circle', { cx: sx(690), cy: TOP + 72, r: 5, fill: '#d6b49a' });
    },
  },

  // ---------- back ----------
  searchlights: {
    layer: 'back',
    draw(ctx, o = {}) {
      const { color = '#fffbe6', xs = [150, 470, 760] } = o;
      return xs.map(sx).map((x, i) => E('polygon', {
        points: `${x},210 ${x - 34},${TOP} ${x + 34},${TOP}`, fill: color, opacity: 0.09,
        style: `transform-box:view-box;transform-origin:${x}px 210px;` + anim('sweep', 6 + i * 1.5, { timing: 'ease-in-out', dir: 'alternate', delay: i * 2 }),
      })).join('');
    },
  },
  codeRain: {
    layer: 'back',
    draw(ctx, o = {}) {
      const { color = '#00ff66', head = '#d6ffe6', count = 34 } = o;
      const R = ctx.R, G = '01{}<>=+*/;#$%&@ABCDEF'.split('');
      let s = '';
      for (let i = 0; i < count; i++) {
        const x = r1(8 + i * ((view.W - 16) / count) + R() * 8), len = 6 + Math.floor(R() * 10);
        let sp = '';
        for (let k = 0; k < len; k++) {
          sp += E('tspan', { x, dy: k ? 12 : 0, fill: k === len - 1 ? head : color, opacity: k === len - 1 ? 1 : r1(0.2 + (0.6 * k) / len) }, esc(pick(R, G)));
        }
        const d = 4 + R() * 5;
        s += E('text', { x, y: TOP - len * 12, 'font-family': MONO, 'font-size': 11, style: anim('crain', d, { delay: R() * d }) }, sp);
      }
      return s;
    },
  },

  // ---------- mid (on and above buildings) ----------
  signs: {
    layer: 'over',
    // Neon signs with your real repo names, held up on a rod above each
    // landmark tower's roof so they never cover its day-windows.
    // Pass 1 gives every landmark a sign about as wide as its own roof (it
    // hangs past the edges only over a neighbour low enough that neither its
    // roof nor its sign reach that height), so no tower ever loses its name.
    // Pass 2 then grows each sign, left to right, to show as much of the name
    // as fits without touching another tower, antenna, sign, rod or label:
    // the full name first (a long one on two lines, so the sign grows taller
    // rather than wider), then the full name on one line, then the full name
    // split at its natural break for a narrower sign, then shorter cuts.
    // It may use a tall or a short rod, slide sideways on its rod into open
    // sky, or rise between the two top labels.
    // Signs are drawn above everything that moves, so they stay readable.
    draw(ctx, o = {}) {
      const { colors = ['#ff4fd8', '#36e2ff', '#ffd36b', '#7ee787', '#ffa657', '#a371f7'], bg = '#05060c', rod = ctx.t.antenna } = o;
      // rods: short, tall, taller and, if nothing else shows the name, tallest
      // (suns and moons keep clear of the first three and signs of them)
      const H = SIGN.h, ROD = SIGN.rod, rods = [ROD, ROD + H + 4, ROD + 2 * H + 8, ROD + 3 * H + 12], city = ctx.city;
      const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
      const label = (name, len) => (len >= name.length ? name : name.slice(0, len - 1) + '…');
      const shown = (lines) => lines.join('').replace('…', '').length;
      const spotAt = (b, lines, r, lo = 6, hi = view.W - 6, shift = 0) => {
        const h = lines.length > 1 ? SIGN.h2 : H;
        const base = b.y, cx = b.x + b.w / 2, w = Math.min(linesW(lines), hi - lo), x = clamp(cx - w / 2 + shift, lo, hi - w), top = base - r - h;
        return { b, lines, h, cx, base, w, x, top, box: { x0: x - 1, x1: x + w + 1, y0: top - 1, y1: top + h + 1 }, pole: { x0: cx - 1, x1: cx + 1, y0: top + h, y1: base } };
      };
      // Tower bodies, raised to the tip of any issue antenna.
      const bodies = city.map((b) => ({ b, x0: b.x - 1, x1: b.x + b.w + 1, y0: b.y - Math.max(b.deco || 0, b.repo?.open_issues > 0 ? ROD - 2 : 0), y1: 210 }));
      const keepOut = ctx.keepOut || [];

      // Pass 1: a sign over its own roof for every landmark.
      const signs = [];
      city.forEach((b, k) => {
        if (!b.repo || b.repo.private || b.repo.profile) return;
        const reach = (n, side) => {
          if (!n) return 6;
          const gap = side < 0 ? b.x - (n.x + n.w) : n.x - (b.x + b.w);
          return n.y - ROD - H >= b.y - ROD ? 6 : Math.max(0, gap / 2 - 0.5);
        };
        const lo = Math.max(6, b.x - reach(city[k - 1], -1)), hi = Math.min(view.W - 6, b.x + b.w + reach(city[k + 1], 1));
        const max = Math.floor((hi - lo - 8) / 6.71);
        if (max < 3) return;
        signs.push(spotAt(b, [label(b.repo.name, Math.min(max, SIGN.cap))], ROD, lo, hi));
      });

      // Pass 2: widen where there is room.
      signs.forEach((cur, i) => {
        const name = cur.b.repo.name, others = signs.filter((_, j) => j !== i);
        // Below the top labels, or anywhere between them.
        const tr = ctx.topRow || { left: view.W, right: 0 };
        const free = (sp) => (sp.top >= TOP + 30 || (sp.top >= TOP + 4 && sp.box.x0 > tr.left + 4 && sp.box.x1 < tr.right - 4)) &&
          !bodies.some((q) => q.b !== sp.b && hit(q, { ...sp.box, x0: sp.x, x1: sp.x + sp.w })) && !keepOut.some((q) => hit(q, sp.box)) &&
          !others.some((q) => hit(q.box, sp.box) || hit(q.pole, sp.box) || hit(q.box, sp.pole));
        // the whole name (two lines if long), then the whole name on one
        // line, then ever shorter cuts
        const tries = [wrapName(name), [label(name, 24)], wrapName(name, true)];
        for (let len = Math.min(name.length, SIGN.cap); len >= 3; len--) tries.push([label(name, len)]);
        for (const lines of tries) {
          if (shown(lines) <= shown(cur.lines)) continue; // shows no more than it already does
          const w = linesW(lines);
          // centred first, then slid left or right (the rod stays on the roof
          // and at least 6px inside the sign)
          const shifts = [0, -1, 1, -2, 2, -3, 3]; // (a nudge can be all it takes between two towers)
          for (let d = 6; d <= w / 2 - 6; d += 6) shifts.push(-d, d);
          for (const r of lines.length > 1 ? [...rods, 6] : rods) for (const sh of shifts) {
            const sp = spotAt(cur.b, lines, r, 6, view.W - 6, sh);
            if (sp.cx < sp.x + 6 || sp.cx > sp.x + sp.w - 6) continue;
            if (free(sp)) { signs[i] = sp; return; }
          }
        }
      });

      // Pass 3: the repo with the most commits has a spire on its roof, so
      // its sign goes up a taller rod to make room, if the sky there is free.
      signs.forEach((cur, i) => {
        if (cur.b !== ctx.spireOn) return;
        const others = signs.filter((_, j) => j !== i), tr = ctx.topRow || { left: view.W, right: 0 }, shift = cur.x - (cur.cx - cur.w / 2);
        for (let r = cur.base - cur.top - cur.h; r <= rods[2]; r += 1) {
          if (r < 21) continue; // a 20px spire fits under it
          const sp = spotAt(cur.b, cur.lines, r, 6, view.W - 6, shift);
          if (sp.top < TOP + 30 && !(sp.top >= TOP + 4 && sp.box.x0 > tr.left + 4 && sp.box.x1 < tr.right - 4)) return;
          if (bodies.some((q) => q.b !== sp.b && hit(q, sp.box)) || keepOut.some((q) => hit(q, sp.box)) ||
            others.some((q) => hit(q.box, sp.box) || hit(q.pole, sp.box) || hit(q.box, sp.pole))) continue;
          signs[i] = sp;
          return;
        }
      });

      ctx.signBoxes = signs.map((sp) => sp.box);
      ctx.signPoles = signs.map((sp) => sp.pole);
      ctx.signs = signs;
      return signs.map((sp, i) => {
        const c = colors[i % colors.length];
        return E('line', { x1: sp.cx, y1: sp.base, x2: sp.cx, y2: sp.top + sp.h, stroke: rod, 'stroke-width': 1.5 }) +
          E('g', { style: anim('neon', 3 + ((i + 1) % 4) * 0.9, { delay: i + 1 }) },
            (ctx.rich && ctx.t.mode !== 'light' ? E('rect', { x: sp.x - 2, y: sp.top - 2, width: sp.w + 4, height: sp.h + 4, rx: 5, fill: 'none', stroke: c, 'stroke-width': 3, opacity: 0.25 }) : '') +
            E('rect', { x: sp.x, y: sp.top, width: sp.w, height: sp.h, rx: 3, fill: bg, stroke: c, 'stroke-width': 1.5 }) +
            sp.lines.map((ln, k) => E('text', { x: sp.x + sp.w / 2, y: sp.top + 12 + k * 12, 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 11, fill: c }, esc(ln))).join(''));
      }).join('');
    },
  },
  snowCaps: {
    layer: 'mid',
    draw(ctx, o = {}) {
      const { color = '#f4f8ff' } = o;
      return ctx.city.map((b) => b.small
        ? E('polygon', { points: `${r1(b.x + 3)},${r1(b.y - 3)} ${r1(b.x + b.w / 2)},${r1(b.y - 10)} ${r1(b.x + b.w - 3)},${r1(b.y - 3)}`, fill: color })
        : E('rect', { x: b.x - 1.5, y: b.y - 3, width: b.w + 3, height: 6, rx: 3, fill: color })).join('');
    },
  },
  chimneySmoke: {
    layer: 'mid',
    draw(ctx, o = {}) {
      const { color = '#c8d3e6', chimney = '#3b4f7c' } = o;
      let s = '';
      // A chimney on about every fourth rooftop (towers only, so the street
      // still has one building per repo).
      const roofs = spread(tall(ctx), Math.max(1, Math.round(tall(ctx).length / 4)));
      roofs.forEach((b, i) => {
        const cx = b.x + b.w - 8;
        s += E('rect', { x: cx - 3, y: b.y - 12, width: 6, height: 9, fill: chimney });
        for (let p = 0; p < 3; p++) s += E('circle', { cx, cy: b.y - 15, r: 4, fill: color, class: 'fb', style: anim('puff', 3, { timing: 'ease-out', delay: p + i * 0.3 }) });
      });
      return s;
    },
  },
  lanterns: {
    layer: 'mid',
    draw(ctx, o = {}) {
      const { colors = ['#ff6b6b', '#ffd166', '#ff9f43', '#ff7ad9'], wire = '#6b4a2c' } = o;
      const T = tall(ctx), R = ctx.R;
      let s = '';
      for (let k = 0; k < T.length - 1; k += 2) {
        const a = T[k], b = T[k + 1];
        const x1 = a.x + a.w / 2, y1 = a.y + 8, x2 = b.x + b.w / 2, y2 = b.y + 8;
        const mx = (x1 + x2) / 2, my = Math.max(y1, y2) + 26;
        s += E('path', { d: `M${r1(x1)} ${r1(y1)}Q${r1(mx)} ${r1(my)} ${r1(x2)} ${r1(y2)}`, fill: 'none', stroke: wire, 'stroke-width': 1 });
        let j = 0;
        for (let t = 0.1; t < 0.95; t += 0.12) {
          const q = 1 - t, px = q * q * x1 + 2 * q * t * mx + t * t * x2, py = q * q * y1 + 2 * q * t * my + t * t * y2;
          s += E('circle', { cx: px, cy: py + 2, r: 2.3, fill: colors[j++ % colors.length], class: 'tw', style: twinkle(R, 1, 1.5) });
        }
      }
      return s;
    },
  },
  coins: {
    layer: 'mid',
    // One coin per contribution this week (max 10).
    draw(ctx, o = {}) {
      const n = Math.min(10, ctx.data.week || 0);
      if (!n) return '';
      const { fill = '#9bbc0f', edge = '#0f380f' } = o;
      return spread(tall(ctx), n).map((b, k) => E('g', { style: anim('coin', 2.8, { timing: 'ease-out', delay: k * 0.7 }) },
        E('rect', { x: b.x + b.w / 2 - 4, y: b.y - 14, width: 8, height: 10, fill, stroke: edge, 'stroke-width': 1.5 }) +
        E('rect', { x: b.x + b.w / 2 - 1, y: b.y - 12, width: 2, height: 6, fill: edge }))).join('');
    },
  },
  splashes: {
    layer: 'mid',
    draw(ctx, o = {}) {
      const { colors = ['#ff5fa2', '#ffb000', '#2ec4b6', '#7b5cff', '#3ad16b'] } = o;
      const R = ctx.R;
      let s = '';
      for (const b of tall(ctx)) {
        const n = 1 + Math.floor(R() * 3);
        for (let k = 0; k < n; k++) {
          const cx = b.x + 4 + R() * (b.w - 8), cy = b.y + 6 + R() * Math.min(b.h - 12, 60), c = pick(R, colors);
          s += E('circle', { cx, cy, r: 4 + R() * 5, fill: c, opacity: 0.55 }) + E('circle', { cx: cx + 6, cy: cy + 4, r: 1.6, fill: c, opacity: 0.6 });
        }
      }
      return s;
    },
  },
  flyingCars: {
    layer: 'mid',
    draw(ctx, o = {}) {
      const { lanes = [70, 100, 132], colors = ['#2de2e6', '#ff9e3d', '#ff4fd8'] } = o;
      const R = ctx.R;
      let s = '';
      lanes.forEach((y, i) => {
        const left = i % 2 === 0, dur = 6 + R() * 6, c = colors[i % colors.length];
        s += E('g', { style: anim(left ? 'carL' : 'carR', dur, { delay: R() * dur }) },
          E('path', { d: `M10 ${y}h${left ? -32 : 32}`, stroke: c, 'stroke-width': 2, opacity: 0.55 }) +
          E('rect', { x: 4, y: y - 2.5, width: 13, height: 5, rx: 2, fill: '#e8e6ff' }) +
          E('rect', { x: left ? 15 : 2, y: y - 1, width: 3, height: 2, fill: c }));
      });
      return s;
    },
  },

  // ---------- street ----------
  trees: {
    layer: 'street',
    // With bloom:'streak' the trees get fuller as your streak grows.
    draw(ctx, o = {}) {
      const { trunk = '#5a3a2c', canopy = ['#ffb7cf', '#ff9ec0'], spacing = 74, y = 212, bloom = null } = o;
      const R = ctx.R;
      const k = bloom === 'streak' ? clamp(((ctx.data.streak || 0) + 1) / 8, 0.35, 1) : 1;
      let s = '';
      // Layered leaves: a darker back layer, the tree's own colour in the
      // middle and a few lit clumps on top, on a tapered trunk with a branch.
      for (let tx = 30; tx < view.W; tx += spacing) {
        const col = pick(R, canopy), back = mixColor(col, 0.72), lit = mixColor(col, 0.7, '#ffffff'), sz = 0.75 + 0.25 * k;
        if (ctx.t.mode === 'light') s += E('ellipse', { cx: tx + 3, cy: y + 0.6, rx: 9, ry: 1.6, fill: '#1b1f24', opacity: 0.12 });
        s += E('path', { d: `M${tx - 2} ${y + 1}l0.6 -17h2.8l0.6 17z`, fill: trunk }) + E('path', { d: `M${tx + 0.5} ${y - 8}l4 -4`, stroke: trunk, 'stroke-width': 1.2, 'stroke-linecap': 'round' });
        let g = '';
        const blob = (cs, fill) => cs.forEach((c, j) => { if (j < 2 || R() < k) g += E('circle', { cx: tx + c[0], cy: y + c[1] - 2, r: r1(c[2] * sz), fill }); });
        blob([[-7, -16, 7], [7, -16, 7], [0, -24, 7.5], [-3, -12, 6]], back);
        blob([[0, -19, 8.5], [-6, -21, 6], [6, -21, 6], [3, -13, 6]], col);
        blob([[-3, -24, 4], [-7, -19, 3], [3, -21, 3.2]], lit);
        s += E('g', { class: 'fb', style: anim(ctx.wind ? 'bend' : 'sway', 4 - 0.8 * (ctx.wind || 0), { timing: 'ease-in-out', delay: R() * 4, extra: ctx.wind ? 'transform-origin:50% 100%' : '' }) }, g);
      }
      return s;
    },
  },
  diyas: {
    layer: 'street',
    draw(ctx) {
      const R = ctx.R;
      let s = '';
      for (let k = 0; k < 22; k++) {
        const x = 20 + k * 41;
        s += E('path', { d: `M${x - 6} 252q6 7 12 0z`, fill: '#c46a2c' }) +
          E('ellipse', { cx: x, cy: 247, rx: 2.2, ry: 4.5, fill: '#ffcf5c', class: 'fb', style: anim('flick', 0.4 + R() * 0.4, { timing: 'ease-in-out' }) });
      }
      return s;
    },
  },
  palms: {
    layer: 'street',
    draw(ctx, o = {}) {
      const { trunk = '#8a5a3c', leaf = '#2f9e5b', xs = [40, 230, 520, 760, 870] } = o;
      const R = ctx.R;
      return xs.map(sx).map((x) => {
        const top = 160 + R() * 20;
        let leaves = '';
        [[-28, 6], [-16, -10], [0, -14], [16, -10], [28, 6]].forEach((l) => {
          leaves += E('path', { d: `M${x + 6} ${r1(top)}q${l[0] / 2} ${l[1] - 8} ${l[0]} ${l[1] + 8}`, fill: 'none', stroke: leaf, 'stroke-width': 4, 'stroke-linecap': 'round' });
        });
        return E('path', { d: `M${x} 214q4-${r1((214 - top) / 2)} 6-${r1(214 - top)}`, fill: 'none', stroke: trunk, 'stroke-width': 4.5, 'stroke-linecap': 'round' }) +
          E('g', { class: 'fb', style: anim(ctx.wind ? 'bend' : 'sway', 3.5 - 0.7 * (ctx.wind || 0), { timing: 'ease-in-out', delay: R() * 3, extra: ctx.wind ? 'transform-origin:50% 100%' : '' }) }, leaves);
      }).join('');
    },
  },
  pumpkins: {
    layer: 'street',
    draw(ctx) {
      const R = ctx.R;
      let s = '';
      for (let k = 0; k < 9; k++) {
        const x = 40 + k * 100 + R() * 20, y = 214;
        s += E('ellipse', { cx: x, cy: y, rx: 8, ry: 6, fill: '#ff8a1f' }) + E('rect', { x: x - 1, y: y - 9, width: 2, height: 4, fill: '#3a7d2c' }) +
          E('path', { d: `M${r1(x - 4)} ${y - 1}l1.5-2 1.5 2zM${r1(x + 1)} ${y - 1}l1.5-2 1.5 2zM${r1(x - 3)} ${y + 2}h6`, fill: '#ffe066', stroke: '#ffe066', 'stroke-width': 0.8, class: 'tw', style: twinkle(R, 1, 1) });
      }
      return s;
    },
  },
  kelp: {
    layer: 'street',
    draw(ctx) {
      const R = ctx.R;
      let s = '';
      for (let k = 0; k < 26; k++) {
        const kx = r1(12 + k * 35 + R() * 10);
        s += E('path', { d: `M${kx} 213q-6-14 0-28q6-12 0-24`, fill: 'none', stroke: '#2e8b57', 'stroke-width': 3, 'stroke-linecap': 'round', style: `transform-box:fill-box;transform-origin:bottom;` + anim('sway', 3 + R() * 2, { timing: 'ease-in-out' }) });
      }
      return s;
    },
  },
  glare: {
    layer: 'street',
    draw(ctx, o = {}) {
      // Sun shimmer on the street: short broken streaks, not solid bars.
      const { x = 470, color = '#ffb35c' } = o;
      const R = ctx.R;
      let s = '';
      for (let k = 0; k < 14; k++) {
        const w = 10 + R() * 26, y = 213 + k * 3.2;
        s += E('rect', { x: x - w / 2 + (R() - 0.5) * (30 + k * 6), y, width: w, height: 1.2, fill: color, opacity: r1(0.32 - k * 0.015), class: 'tw', style: twinkle(R, 1.2, 1.8) });
      }
      return s;
    },
  },
  rocket: {
    layer: 'street',
    // Launches on a loop only if you pushed code in the last 7 days.
    draw(ctx) {
      const live = ctx.data.last_push_days != null && ctx.data.last_push_days <= 7;
      const body = E('path', { d: 'M856 204v-34q0-14 7-22q7 8 7 22v34z', fill: '#f4f6fb' }) +
        E('path', { d: 'M856 196l-6 10h6zM870 196l6 10h-6z', fill: '#e2484f' }) + E('circle', { cx: 863, cy: 178, r: 3, fill: '#79c0ff' });
      const flame = E('path', { d: 'M858 206q5 16 10 0z', fill: '#ffb347', style: 'transform-box:fill-box;transform-origin:top;' + anim('flame', 0.2, { timing: 'ease-in-out' }) });
      const pad = E('rect', { x: 836, y: 204, width: 40, height: 6, fill: '#c9d1d9' }) + E('line', { x1: 842, y1: 204, x2: 842, y2: 150, stroke: '#8b949e', 'stroke-width': 2 }) +
        (live ? E('g', { style: anim('launch', 6, { timing: 'ease-in' }) }, body + flame) : body);
      return view.W === 900 ? pad : E('g', { transform: `translate(${view.W - 900} 0)` }, pad);
    },
  },

  // ---------- front ----------
  rain: {
    layer: 'front',
    // Three depths of rain (far drops are short, faint and slow; near drops
    // are long and fast), each streak tilted along the way it falls, plus
    // ripples and little splash crowns where drops hit the street.
    draw(ctx, o = {}) {
      const { color = '#a9b8ff', count = 90, opacity = 0.35, ripples = 28, splash = color } = o;
      const R = ctx.R;
      const SLANT = 0.2; // matches @keyframes rain: 56px sideways per 280px down
      const tiers = [
        { share: 0.45, len: 7, w: 0.6, op: 0.5, dur: [1.1, 0.4] },
        { share: 0.35, len: 12, w: 0.9, op: 1, dur: [0.7, 0.2] },
        { share: 0.2, len: 20, w: 1.3, op: 1.5, dur: [0.45, 0.12] },
      ];
      let s = '';
      for (const t of tiers) {
        let g = '';
        for (let k = 0; k < Math.round(count * t.share); k++) {
          const x = R() * (view.W + 60), y = -t.len - R() * 30, d = t.dur[0] + R() * t.dur[1];
          g += E('line', { x1: r1(x), y1: r1(y), x2: r1(x - t.len * SLANT), y2: r1(y + t.len), style: anim('rain', d, { delay: R() * d }) });
        }
        s += E('g', { stroke: color, 'stroke-width': t.w, 'stroke-linecap': 'round', opacity: r1(Math.min(1, opacity * t.op)) }, g);
      }
      let rip = '';
      for (let k = 0; k < ripples; k++) {
        const y = 214 + R() * 42, depth = (y - 210) / 50; // nearer the viewer = bigger
        const x = R() * view.W, rx = 3 + depth * 6, d = 1.1 + R() * 0.9, delay = R() * d;
        rip += E('ellipse', { cx: r1(x), cy: r1(y), rx: r1(rx), ry: r1(rx * 0.28), class: 'fb', style: anim('ripple', d, { timing: 'ease-out', delay }) });
        rip += E('path', { d: `M${r1(x - 2)} ${r1(y)}l-2-${r1(2 + depth * 3)}M${r1(x)} ${r1(y)}v-${r1(3 + depth * 4)}M${r1(x + 2)} ${r1(y)}l2-${r1(2 + depth * 3)}`, class: 'fb', style: 'transform-origin:bottom;' + anim('crown', d, { timing: 'ease-out', delay }) });
      }
      return s + E('g', { fill: 'none', stroke: splash, 'stroke-width': 0.8, opacity: r1(Math.min(1, opacity * 2)) }, rip);
    },
  },
  snowfall: { layer: 'front', draw: (ctx, o = {}) => falling(ctx, { count: o.count || 110, shape: 'dot', colors: o.colors || ['#ffffff'], name: 'snow', dur: [6, 7] }) },
  petals: { layer: 'front', draw: (ctx, o = {}) => falling(ctx, { count: o.count || 70, shape: 'petal', colors: o.colors || ['#ffc2d6', '#ffe1ec'], name: 'drop', dur: [7, 7] }) },
  leaves: { layer: 'front', draw: (ctx, o = {}) => falling(ctx, { count: o.count || 45, shape: 'leaf', colors: o.colors || ['#e8743b', '#f2a541', '#c8452c'], name: 'drop', dur: [7, 6] }) },
  confetti: { layer: 'front', draw: (ctx, o = {}) => falling(ctx, { count: o.count || 80, shape: 'confetti', colors: o.colors || ['#ff5fa2', '#ffd166', '#7ee787', '#79c0ff', '#b38aff'], name: 'drop', dur: [5, 5] }) },
  fireworks: {
    layer: 'front',
    // when:'release' -> only if you published a release in the last 14 days.
    draw(ctx, o = {}) {
      const { count = 4, colors = ['#ffd166', '#ff7ad9', '#7ee787', '#79c0ff', '#ff9f43'], when = 'always' } = o;
      if (when === 'release' && !(ctx.data.release_days != null && ctx.data.release_days <= 14)) return '';
      const R = ctx.R;
      let s = '';
      for (let i = 0; i < count; i++) {
        const fx = sx(90 + (i * 720) / Math.max(1, count - 1)) + (R() - 0.5) * 60, fy = TOP + 50 + R() * 80, c = colors[i % colors.length], rad = 30 + R() * 14;
        let g = '';
        for (let a = 0; a < 16; a++) {
          const an = (a / 16) * Math.PI * 2;
          g += E('line', { x1: fx + Math.cos(an) * 7, y1: fy + Math.sin(an) * 7, x2: fx + Math.cos(an) * rad, y2: fy + Math.sin(an) * rad, stroke: c, 'stroke-width': 2, 'stroke-linecap': 'round' });
        }
        s += E('g', { class: 'fb', style: anim('burst', 3.2, { timing: 'ease-out', delay: (i * 3.2) / count }) }, g);
      }
      return s;
    },
  },
  birds: {
    layer: 'front',
    // One bird per follower, up to 16.
    draw(ctx, o = {}) {
      const { color = '#2c1630', y = 58 } = o;
      const n = clamp(ctx.data.followers || 0, 0, 16), R = ctx.R;
      let s = '';
      for (let k = 0; k < n; k++) {
        const bx = (k % 4) * 14 + R() * 6, by = TOP + y + 14 + Math.floor(k / 4) * 12 + R() * 8, d = 26 + R() * 10;
        s += E('g', { style: anim('drift', d, { delay: R() * d }) },
          E('path', { d: `M${r1(bx - 6)} ${r1(by)}q6-5 6 0q0-5 6 0`, fill: 'none', stroke: color, 'stroke-width': 1.6, 'stroke-linecap': 'round', class: 'fb', style: anim('flap', 0.5 + R() * 0.3, { timing: 'ease-in-out' }) }));
      }
      return s;
    },
  },
  blimp: {
    layer: 'front',
    // Banner shows config "learning" text, or your top language.
    draw(ctx, o = {}) {
      const d = ctx.data;
      const text = o.text || (d.learning ? `now learning: ${d.learning}` : d.languages?.[0] ? `mostly writing ${d.languages[0].name.toLowerCase()}` : '');
      const { fill = '#ff8fa3', stripe = '#e2627a', ink = '#2b2140', paper = '#fff7d6' } = o;
      let g = '';
      if (text) {
        const w = textW(text) + 16;
        g += E('line', { x1: -62, y1: 66, x2: -32, y2: 66, stroke: ink, 'stroke-width': 1 }) +
          E('rect', { x: -62 - w, y: 57, width: w, height: 18, rx: 3, fill: paper, stroke: ink, 'stroke-width': 1 }) +
          E('text', { x: -62 - w / 2, y: 70, 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 11, fill: ink }, esc(text));
      }
      // Its body carries your streak (the same as the parked streak blimp
      // other themes get), or a plain stripe with no contributions this year.
      const st = ctx.streakBlimp;
      g += E('ellipse', { cx: 0, cy: 66, rx: 32, ry: 12, fill }) + E('rect', { x: -8, y: 77, width: 16, height: 6, rx: 2, fill: '#6b4a2c' }) +
        (st ? E('rect', { x: -27, y: 61.5, width: 54, height: 9, rx: 2, fill: stripe }) + E('text', { x: 0, y: 68.2, 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 5.4, fill: '#ffffff' }, esc(st.text))
          : E('path', { d: 'M-24 66h48', stroke: stripe, 'stroke-width': 1.5 }));
      return E('g', { class: st ? 'blimp' : undefined, 'data-streak': st?.now, 'data-best': st?.best, style: anim('drift', 36, { delay: 12 }) }, E('g', { transform: `translate(0 ${TOP})` }, g));
    },
  },
  bubbles: {
    layer: 'front',
    // Bubbles = contributions in the last 7 days (max 24).
    draw(ctx, o = {}) {
      const n = Math.min(24, ctx.data.week || 0);
      if (!n) return '';
      const { color = '#d6f6ff' } = o;
      const R = ctx.R, src = landmarks(ctx).length ? landmarks(ctx) : tall(ctx);
      let s = '';
      for (let k = 0; k < n; k++) {
        const b = src[k % src.length], d = 4 + R() * 3;
        s += E('circle', { cx: b.x + b.w / 2 + (R() - 0.5) * 10, cy: b.y - 4, r: 2 + R() * 2, fill: 'none', stroke: color, 'stroke-width': 1, style: anim('rise', d, { timing: 'ease-in', delay: R() * d }) });
      }
      return s;
    },
  },
  fish: {
    layer: 'front',
    draw(ctx) {
      const R = ctx.R;
      return [['carL', 18, 120, '#ffb347', 1], ['carR', 24, 80, '#ff7b72', 0.8], ['carL', 30, 150, '#a5d6ff', 0.7]].map((f) => {
        const d = f[0] === 'carL' ? 1 : -1, k = f[4];
        return E('g', { style: anim(f[0], f[1], { delay: R() * f[1] }) },
          E('ellipse', { cx: 0, cy: f[2], rx: 9 * k, ry: 4.5 * k, fill: f[3] }) +
          E('path', { d: `M${r1(-d * 8 * k)} ${f[2]}l${r1(-d * 6 * k)} ${r1(-4 * k)}v${r1(8 * k)}z`, fill: f[3] }) +
          E('circle', { cx: d * 4 * k, cy: f[2] - 1, r: 1.2, fill: '#021b2e' }));
      }).join('');
    },
  },
  submarine: {
    layer: 'front',
    // One submarine per open pull request on your repos (max 3).
    draw(ctx) {
      const n = Math.min(3, ctx.data.prs || 0);
      let s = '';
      for (let k = 0; k < n; k++) {
        const y = 186 - k * 34;
        s += E('g', { style: anim(k % 2 ? 'carR' : 'carL', 22 + k * 6, { delay: k * 7 }) },
          E('ellipse', { cx: 10, cy: y, rx: 22, ry: 8, fill: '#ffd33d' }) + E('rect', { x: 4, y: y - 12, width: 12, height: 7, rx: 2, fill: '#ffd33d' }) +
          E('circle', { cx: 18, cy: y, r: 3, fill: '#7fdbff', stroke: '#b08800' }) + E('circle', { cx: 6, cy: y, r: 3, fill: '#7fdbff', stroke: '#b08800' }));
      }
      return s;
    },
  },
  bats: {
    layer: 'front',
    draw(ctx, o = {}) {
      const { color = '#0b0612', count = 7 } = o;
      const R = ctx.R;
      let s = '';
      for (let k = 0; k < count; k++) {
        const y = TOP + 50 + R() * 140, d = 14 + R() * 10;
        s += E('g', { style: anim(k % 2 ? 'carR' : 'carL', d, { delay: R() * d }) },
          E('path', { d: `M0 ${r1(y)}q-5-6-11-2q4 1 3 5q4-3 8-3zM0 ${r1(y)}q5-6 11-2q-4 1-3 5q-4-3-8-3z`, fill: color, class: 'fb', style: anim('flap', 0.35, { timing: 'ease-in-out' }) }) +
          E('circle', { cx: 0, cy: y, r: 2.2, fill: color }));
      }
      return s;
    },
  },
  powderBursts: {
    layer: 'front',
    draw(ctx, o = {}) {
      const { colors = ['#ff5fa2', '#ffb000', '#2ec4b6', '#7b5cff', '#3ad16b'] } = o;
      const R = ctx.R;
      let s = '';
      for (let i = 0; i < 6; i++) {
        const cx = 80 + i * 150 + R() * 40, cy = TOP + 70 + R() * 130, c = colors[i % colors.length];
        let g = '';
        for (let k = 0; k < 14; k++) g += E('circle', { cx: cx + (R() - 0.5) * 50, cy: cy + (R() - 0.5) * 34, r: 3 + R() * 7, fill: c, opacity: 0.45 });
        s += E('g', { class: 'fb', style: anim('burst', 4, { timing: 'ease-out', delay: i * 0.66 }) }, g);
      }
      return s;
    },
  },
  fog: {
    layer: 'front',
    draw(ctx, o = {}) {
      const { color = '#d9d9e0', opacity = 0.07 } = o;
      return [150, 182, 200].map((y, i) => E('rect', { x: -300, y, width: 1500, height: 16 + i * 6, rx: 10, fill: color, opacity, style: anim('fogm', 30 + i * 10, { timing: 'ease-in-out', dir: 'alternate', delay: i * 7 }) })).join('');
    },
  },

  // ---------- events ----------
  // Big moments every theme shows on its own (a theme can switch any off
  // with events: { name: false }). Each appears only when its data says so.
  tram: {
    layer: 'street',
    // A tram on rails along the road: one carriage per open pull request
    // across your repos (up to 6), behind a driver's car. No open PRs, no
    // tram. It runs right to left under an overhead wire.
    draw(ctx) {
      const n = Math.min(6, ctx.data.prs || 0);
      if (!n) return '';
      const { t } = ctx, W = view.W, y = 236, h = 9, car = 24, gap = 1.5;
      const light = t.mode === 'light' ? '#cfe8ff' : (t.lamp || '#ffe08a'), stripe = t.beacon || '#ff5c5c';
      const body = trainBody(t.pill.fg, light), dark = mixColor(body, 0.6), skirt = mixColor(body, 0.3), roofC = mixColor(body, 0.3, '#ffffff');
      const R = rng(hash('tram:' + ctx.data.username));
      const K = 1.35, base = 246.6; // drawn at 1.35 times this size, wheels on the rail
      const rail = E('path', { d: `M0 246.5h${W}`, stroke: mixColor(body, 0.5), 'stroke-width': 1 }) +
        E('path', { d: `M0 223.4h${W}`, stroke: mixColor(body, 0.45), 'stroke-width': 0.6, opacity: 0.7 });
      let tr = t.mode === 'light' ? '' : E('path', { d: `M-2 ${y + 6}l-22 -4v8z`, fill: light, opacity: 0.18 }); // headlight beam ahead (left)
      for (let k = 0; k <= n; k++) {
        const x = k * (car + gap), head = k === 0, last = k === n;
        // body: the driver's car has a rounded nose on the left
        tr += E('path', { d: head ? `M${x + 5} ${y}h${car - 5}v${h}h-${car}v-4q0-5 5-5z` : `M${x} ${y}h${car}v${h}h-${car}z`, fill: body });
        tr += E('rect', { x: x + (head ? 4 : 0.5), y: y - 0.8, width: car - (head ? 4.5 : 1), height: 1, rx: 0.5, fill: roofC });
        tr += E('rect', { x, y: y + 6.6, width: car, height: 2.4, fill: skirt }) + E('rect', { x, y: y + 6, width: car, height: 0.6, fill: stripe });
        // windows (with a passenger now and then) and a door
        const wins = head ? [[5.5, 4], [10.5, 4]] : [[2.5, 4.2], [7.6, 4.2], [18.2, 4]];
        for (const [dx, w] of wins) {
          tr += E('rect', { x: x + dx, y: y + 1.6, width: w, height: 3.4, rx: 0.4, fill: light });
          if (R() < 0.55) tr += E('circle', { cx: r1(x + dx + 1 + R() * (w - 2)), cy: y + 3.6, r: 0.8, fill: dark }) + E('rect', { x: r1(x + dx + 0.4 + R() * (w - 2.8)), y: y + 4.3, width: 2, height: 0.7, rx: 0.3, fill: dark });
        }
        const door = head ? 16.5 : 12.6;
        tr += E('rect', { x: x + door, y: y + 1.2, width: 3.6, height: 7.4, fill: dark }) + E('rect', { x: x + door + 0.6, y: y + 1.8, width: 2.4, height: 2.6, fill: light, opacity: 0.8 });
        if (head) {
          tr += E('path', { d: `M${x + 0.9} ${y + 4.4}q0-3.4 3.6-3.6v3.6z`, fill: light }); // windscreen
          tr += E('rect', { x: x + 5.5, y: y - 0.2, width: 6, height: 1.4, rx: 0.4, fill: '#ffb02e' }); // destination sign
          tr += E('circle', { cx: x + 0.9, cy: y + 6.2, r: 0.9, fill: '#ffffff' });
        }
        if (last) tr += E('rect', { x: x + car - 1, y: y + 5.4, width: 1, height: 1.2, fill: '#ff4d4d' });
        // wheels and the coupling to the next car
        for (const wx of [4.5, car - 4.5]) tr += E('circle', { cx: x + wx - 1.3, cy: y + h + 0.6, r: 1, fill: dark }) + E('circle', { cx: x + wx + 1.3, cy: y + h + 0.6, r: 1, fill: dark });
        if (!last) tr += E('rect', { x: x + car, y: y + 4.5, width: gap, height: 1.2, fill: dark });
        // the pantograph reaching up to the wire, on the middle car
        if (k === Math.ceil(n / 2))
          tr += E('path', { d: `M${x + 8} ${y - 0.8}l3 -3l-3 -3M${x + 6} ${y - 6.8}h5`, stroke: dark, 'stroke-width': 0.6, fill: 'none' });
      }
      const len = r1(((n + 1) * (car + gap) + 24) * K);
      ctx.css.push(`@keyframes tram{from{transform:translateX(${W + 30}px)}to{transform:translateX(${-len}px)}}`);
      return rail + E('g', { class: 'tram', 'data-cars': n }, E('g', { style: anim('tram', r1(26 * (W + len) / (920 + 200)), { delay: 6 }) },
        E('g', { transform: `translate(0 ${base}) scale(${K}) translate(0 ${-base})` }, tr)));
    },
  },
  subway: {
    layer: 'street',
    // A subway in a tunnel under the street: one carriage per repo you
    // pushed to in the last 7 days (up to 8; the profile repo doesn't count,
    // the bot pushes to it every hour), and the more you contributed this
    // week, the faster it runs. No pushes this week, no train.
    draw(ctx) {
      const { t, data } = ctx;
      const all = [...(data.repos || []), ...(data.private_towers || [])];
      const n = Math.min(8, all.filter((r) => !r.profile && r.days_since_push != null && r.days_since_push < 7).length);
      if (!n) return '';
      const week = (data.calendar || []).slice(-7).reduce((a, d) => a + (d.count || 0), 0);
      const W = view.W, y0 = 248, car = 26, gap = 2.5, top = 249.6, h = 7.4, bot = top + h, L = n * (car + gap);
      const K = 1.22, anchor = 248.6, Lk = r1(L * K); // the train is drawn 1.22 times this size
      const dur = r1(clamp(30 - week * 0.9, 9, 30) * (W + Lk) / (900 + 120));
      const rock = t.far, tube = mixColor(rock, 0.62), edge = mixColor(rock, 0.25, t.mode === 'light' ? '#000000' : '#ffffff');
      const light = t.lamp || '#ffe08a', body = trainBody(mixColor(t.pill.fg, 0.2, '#9aa4b2'), light), stripe = t.beacon || '#ff5c5c';
      const dark = mixColor(body, 0.6), roofC = mixColor(body, 0.35, '#ffffff');
      const R = rng(hash('subway:' + data.username));
      // the tunnel: a cutaway under the street, with dim lamps in its roof
      // and sleepers under the track
      let s = E('rect', { x: 0, y: y0, width: W, height: 12, fill: tube }) + E('path', { d: `M0 ${y0}h${W}`, stroke: edge, 'stroke-width': 1 });
      for (let x = 30; x < W; x += 75) s += E('rect', { x, y: y0 + 1, width: 3, height: 1.2, fill: light, opacity: 0.35 });
      s += E('path', { d: `M0 259.4h${W}`, stroke: mixColor(rock, 0.4), 'stroke-width': 0.8 });
      // a departure board on the tunnel wall: the public repos you pushed to
      // today (private ones only as a count, never by name)
      const pushedToday = (r) => !r.profile && (r.pushed_at || '').slice(0, 10) === data.today;
      const names = (data.repos || []).filter((r) => !r.private && pushedToday(r)).map((r) => r.name);
      const priv = (data.private_towers || []).filter(pushedToday).length;
      let msg = names.join(' · ') + (priv ? `${names.length ? ' · ' : ''}+${priv} private` : '') || 'none yet today';
      const cw = 3.8, maxc = Math.floor((W * 0.5 - 60) / cw);
      if (msg.length > maxc) msg = msg.slice(0, maxc - 1) + '…';
      const bx = 16, bw = r1(51 + msg.length * cw), amber = '#ffb02e';
      s += E('g', { class: 'departures', 'data-today': names.length + priv },
        E('rect', { x: bx, y: 250.3, width: bw, height: 8.8, rx: 1, fill: '#0b0d10', stroke: mixColor(rock, 0.3), 'stroke-width': 0.5 }) +
        E('text', { x: bx + 3, y: 256.9, 'font-family': MONO, 'font-size': 6.2, fill: amber },
          E('tspan', { fill: mixColor(amber, 0.45, '#0b0d10') }, 'DEPARTURES') + E('tspan', { dx: 3 }, esc(msg))));
      // the train, nose first to the right; its headlight lights the tunnel ahead
      let tr = E('path', { d: `M${L} ${bot - 2.4}l26 -4v8z`, fill: light, opacity: 0.22 });
      for (let k = 0; k < n; k++) {
        const x = k * (car + gap), nose = k === n - 1, tail = k === 0;
        tr += E('path', { d: nose ? `M${x} ${top}h${car - 6}q6 0 6 5v${r1(h - 5)}h-${car}z` : tail ? `M${x + 2} ${top}h${car - 2}v${h}h-${car}v-${r1(h - 2)}q0-2 2-2z` : `M${x} ${top}h${car}v${h}h-${car}z`, fill: body });
        tr += E('rect', { x: x + 1, y: top + 0.2, width: car - (nose ? 6 : 2), height: 0.7, rx: 0.3, fill: roofC });
        // windows with a passenger now and then, and two sliding doors
        const wins = nose ? [[2.2, 3.6], [10.4, 5]] : [[2.2, 3.6], [10.4, 5], [20.2, 3.6]];
        for (const [dx, w] of wins) {
          tr += E('rect', { x: x + dx, y: top + 1.3, width: w, height: 2.7, rx: 0.3, fill: light });
          if (w > 4) tr += E('rect', { x: x + dx + w / 2 - 0.2, y: top + 1.3, width: 0.4, height: 2.7, fill: dark });
          if (R() < 0.5) tr += E('circle', { cx: r1(x + dx + 0.9 + R() * (w - 1.8)), cy: top + 2.9, r: 0.7, fill: dark });
        }
        for (const dx of nose ? [6.6] : [6.6, 16.4]) tr += E('rect', { x: x + dx, y: top + 1, width: 2.6, height: h - 1.6, fill: dark }) + E('rect', { x: x + dx + 0.5, y: top + 1.5, width: 1.6, height: 1.6, fill: light, opacity: 0.8 });
        tr += E('rect', { x, y: bot - 2.2, width: nose ? car - 0.5 : car, height: 0.8, fill: stripe });
        // wheels on two bogies, and the coupling to the next car
        for (const wx of [5, car - 5]) tr += E('circle', { cx: x + wx - 1.3, cy: bot + 0.3, r: 0.8, fill: dark }) + E('circle', { cx: x + wx + 1.3, cy: bot + 0.3, r: 0.8, fill: dark });
        if (!nose) tr += E('rect', { x: x + car, y: top + 4.2, width: gap, height: 1, fill: dark });
        if (nose) tr += E('path', { d: `M${x + car - 5.6} ${top + 0.9}h1.4q3.4 0 4 3.4h-5.4z`, fill: '#bfe3ff' }) + E('circle', { cx: x + car - 0.9, cy: bot - 2.4, r: 0.8, fill: '#ffffff' });
        if (tail) tr += E('rect', { x: x + 0.3, y: bot - 3, width: 0.9, height: 1.1, fill: '#ff4d4d' });
      }
      ctx.css.push(`@keyframes subway{from{transform:translateX(${r1(-Lk - 40)}px)}to{transform:translateX(${W + 20}px)}}`);
      return E('g', { class: 'subway', 'data-cars': n, 'data-week': week }, s + E('g', { style: anim('subway', dur, { delay: 2 }) },
        E('g', { transform: `translate(0 ${anchor}) scale(${K}) translate(0 ${-anchor})` }, tr)));
    },
  },
  crane: {
    layer: 'mid',
    // A construction crane on the roof of every repo created in the last 30
    // days (a release rocket takes the roof instead, if it has one). Name
    // signs keep out of its way.
    reserve(ctx) { return craneSpots(ctx).map((c) => ({ x0: c.m - c.L - 3, x1: c.m + 4, y0: c.top - 2, y1: c.base })); },
    // Cranes are sized by the room under the name signs, so they're drawn
    // once the signs are placed (render puts them back in this layer).
    draw() { return CRANE_SLOT; },
    paint(ctx) {
      const col = ctx.t.crane || '#f5b301', ink = mixColor(col, 0.45);
      return craneSpots(ctx).map(({ m, L, base }, k) => {
        // Full height when there's room under the signs above this roof;
        // shorter only when a sign sits too low for it.
        const above = (ctx.signBoxes || []).filter((q) => q.x1 > m - L - 3 && q.x0 < m + 4 && q.y1 <= base).map((q) => q.y1);
        const room = above.length ? base - Math.max(...above) : Infinity;
        const h = r1(clamp(room - 4, 8, CRANE_H)), top = r1(base - h), rope = r1(clamp(h * 0.35, 4, 8));
        const g = -1; // the arm reaches left, across its own roof
        let s = '';
        // lattice mast
        s += E('path', { d: `M${m - 1.5} ${base}V${top}M${m + 1.5} ${base}V${top}`, stroke: col, 'stroke-width': 1 });
        let z = '';
        for (let y = base; y > top + 3; y -= 4) z += `M${m - 1.5} ${y}L${m + 1.5} ${y - 4}`;
        s += E('path', { d: z, stroke: col, 'stroke-width': 0.6 });
        // jib, counter-jib, cab and counterweight
        s += E('path', { d: `M${m} ${top}H${m + g * L}M${m} ${top - 2.5}L${m + g * L} ${top}M${m} ${top - 2.5}V${top}`, stroke: col, 'stroke-width': 1, fill: 'none' });
        s += E('rect', { x: m + 1.5, y: top - 0.5, width: 2.5, height: 2.5, fill: ink });
        s += E('rect', { x: m - 2, y: top + 1, width: 4, height: 3, rx: 0.6, fill: col });
        // hook and load, swinging
        const hx = r1(m + g * L * 0.72);
        s += E('g', { style: `transform-box:view-box;transform-origin:${hx}px ${top}px;` + anim('sway', 3 + k * 0.4, { timing: 'ease-in-out' }) },
          E('path', { d: `M${hx} ${top}v${rope}`, stroke: ink, 'stroke-width': 0.6 }) + E('rect', { x: hx - 2.5, y: top + rope, width: 5, height: 3, fill: col }));
        return E('g', { class: 'crane' }, s);
      }).join('');
    },
  },
  heatmap: {
    layer: 'mid',
    // A rooftop billboard of your contribution graph, like the one on your
    // GitHub profile: the last 8 to 16 weeks, one square a day, brighter for
    // more contributions. Today's square glows if you've contributed.
    reserve(ctx) { const s = billboardSpot(ctx); return s ? [{ x0: s.x - 2, x1: s.x + s.pw + 2, y0: s.y - 2, y1: s.b.y }] : []; },
    draw(ctx) {
      const s = billboardSpot(ctx);
      if (!s) return '';
      const q = heatParts(ctx, { ...s, legY: s.b.y });
      return E('g', { class: 'heatmap' }, q.legs + q.board);
    },
  },
  ivy: {
    layer: 'mid',
    // Ivy creeps up repos you haven't pushed to for 6 months or more,
    // higher the longer they wait, and is gone as soon as you push again.
    draw(ctx) {
      const { t } = ctx, leaves = t.ivy || ['#2f6b35', '#3e8a44', '#58a65a'], stem = mixColor(leaves[0], 0.35);
      return (ctx.city || []).map((b) => {
        const d = b.repo?.days_since_push;
        if (d == null || d < 180 || b.repo.profile) return '';
        const R = rng(hash('ivy:' + (b.repo.name || '') + ':' + b.x)), body = 210 - b.y, side2 = () => (R() < 0.5 ? -0.4 : 0.4);
        const top = r1(210 - body * (0.32 + 0.43 * clamp((d - 180) / 365, 0, 1)));
        // stems in one path, leaves in one path per colour (each leaf a tilted
        // ellipse drawn as two arcs)
        let stemD = '';
        const leafD = new Map();
        const stems = clamp(Math.round(b.w / 12), 3, 5), spread = b.w * 0.42;
        for (let k = 0; k < stems; k++) {
          const x0 = r1(b.x + 2 + (k * spread) / stems + R() * 2), h = (210 - top) * (1 - Math.abs(k - 1) * 0.16) * (0.85 + R() * 0.15);
          let path = `M${x0} 210`, x = x0;
          for (let y = 210; y > 210 - h; y -= 6) {
            const nx = r1(clamp(x + (R() - 0.45) * 5, b.x + 1, b.x + b.w * 0.55));
            path += `Q${r1(x + (R() - 0.5) * 6)} ${r1(y - 3)} ${nx} ${r1(y - 6)}`;
            for (const side of [-1, 1, side2()]) if (R() < 0.9) {
              const lx = r1(nx + side * (1.4 + R() * 1.8)), ly = r1(y - 2 - R() * 4);
              const c = leaves[Math.floor(R() * leaves.length)], deg = r1(side * (25 + R() * 35)), a = (deg * Math.PI) / 180, dx = r1(2.3 * Math.cos(a)), dy = r1(2.3 * Math.sin(a));
              leafD.set(c, (leafD.get(c) || '') + `M${r1(lx - dx)} ${r1(ly - dy)}A2.3 1.4 ${deg} 1 0 ${r1(lx + dx)} ${r1(ly + dy)}A2.3 1.4 ${deg} 1 0 ${r1(lx - dx)} ${r1(ly - dy)}z`);
            }
            x = nx;
          }
          stemD += path;
        }
        const o = E('path', { d: stemD, stroke: stem, 'stroke-width': 0.8, fill: 'none' }) + [...leafD].map(([c, dd]) => E('path', { d: dd, fill: c })).join('');
        return E('g', { class: 'ivy', 'data-days': d }, o);
      }).join('');
    },
  },
  hills: {
    layer: 'sky',
    // Hills behind the city drawn from your contributions over the past
    // year: one point per week, oldest on the left, this week on the right.
    draw(ctx) {
      const cal = ctx.data.calendar || [];
      if (cal.length < 14) return '';
      const weeks = [];
      for (let i = cal.length; i > 0 && weeks.length < 53; i -= 7) weeks.unshift(cal.slice(Math.max(0, i - 7), i).reduce((a, d) => a + (d.count || 0), 0));
      const max = Math.max(1, ...weeks), n = weeks.length;
      // Each week blends with two weeks either side, so busy stretches read
      // as rounded hills rather than spikes.
      const v = weeks.map((w) => Math.sqrt(w / max)), K = [1, 2, 3, 2, 1];
      const sm = v.map((_, i) => K.reduce((a, k, j) => a + k * v[clamp(i + j - 2, 0, n - 1)], 0) / 9);
      const top = Math.max(1e-6, ...sm);
      const pts = sm.map((x, i) => [r1(-10 + (i * (view.W + 20)) / (n - 1)), r1(210 - 44 - 146 * (x / top))]);
      let d = `M-10 211L${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i < n; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; d += `Q${x0} ${y0} ${r1((x0 + x1) / 2)} ${r1((y0 + y1) / 2)}`; }
      d += `L${pts[n - 1][0]} ${pts[n - 1][1]}L910 211Z`;
      const { t } = ctx, light = t.mode === 'light';
      const fill = t.hills || mixColor(ctx.skyAt(120), light ? 0.16 : 0.3, light ? '#000000' : '#ffffff');
      const ridge = d.replace(/L910 211Z$/, '').replace(/^M-10 211L/, 'M');
      return E('g', { class: 'hills', opacity: light ? 0.5 : 0.55 }, E('path', { d, fill }) + E('path', { d: ridge, fill: 'none', stroke: mixColor(fill, 0.25, '#ffffff'), 'stroke-width': 1 }));
    },
  },
  kaiju: {
    layer: 'back',
    // A giant monster stomping behind the skyline when your repos have 8 or
    // more open issues between them.
    draw(ctx) {
      if ((ctx.data.issues || 0) < 8) return '';
      const { t } = ctx, X = Math.round(sx(610)), col = t.mode === 'light' ? mixColor(t.far, 0.3) : mixColor(t.far, 0.18, '#ffffff');
      const d = `M${X - 38} 210L${X - 34} 150Q${X - 32} 122 ${X - 14} 114L${X - 20} 92Q${X - 26} 72 ${X - 8} 66L${X + 8} 68Q${X + 15} 74 ${X + 11} 84L${X + 2} 92L${X + 6} 100Q${X + 30} 108 ${X + 40} 140L${X + 44} 186Q${X + 80} 196 ${X + 118} 204L${X + 46} 210Z`;
      const spikes = [0, 1, 2, 3, 4].map((k) => { const sx = X + 8 + k * 8, sy = 104 + k * 9; return `M${sx} ${sy}l7 -9l2 11z`; }).join('');
      const arm = `M${X - 18} 128l-14 10l3 3l14 -8z`;
      return E('g', { transform: `translate(${X} 210) scale(1.7) translate(${-X} -210)` }, E('g', { style: anim('stomp', 5, { timing: 'ease-in-out', dir: 'alternate' }) },
        E('path', { d: d + spikes + arm, fill: col }) +
        E('circle', { cx: X - 6, cy: 75, r: 2.2, fill: t.beacon, class: 'tw', style: 'animation-duration:2.4s' })));
    },
  },
  dragon: {
    layer: 'front',
    // A dragon flies over the city while you keep a streak of 7 days or more.
    draw(ctx, o = {}) {
      if ((ctx.data.streak || 0) < 7) return '';
      const { t } = ctx, col = o.color || t.dragon || t.beacon, y = TOP + 48;
      let body = '';
      for (let k = 0; k < 9; k++) body += E('circle', { cx: -k * 6, cy: y + Math.sin(k * 0.9) * 3, r: 3.4 - k * 0.3, fill: col });
      const head = E('path', { d: `M2 ${y - 3}l10 2l-2 3l-8 1z`, fill: col }) + E('circle', { cx: 4, cy: y - 2, r: 0.9, fill: t.pill.bg });
      const wing = E('path', { d: `M-8 ${y - 1}q-6 -16 -18 -14q6 6 4 12z`, fill: mixColor(col, 0.75), class: 'fb', style: 'transform-origin:bottom;' + anim('flap', 0.6, { timing: 'ease-in-out' }) });
      return E('g', { style: anim('drift', 24, { delay: 4 }) }, E('g', { transform: `translate(0 ${y}) scale(1.6) translate(0 ${-y})` }, wing + body + head));
    },
  },

  // ---------- ui ----------
  // Each ui feature here also has reserve(): the box it will cover, which
  // name signs keep out of.
  greeting: {
    layer: 'ui',
    // In the top row between the two labels when it fits there, otherwise
    // big in the sky.
    place(ctx, o = {}) {
      const { text = `hello ${ctx.data.year}` } = o;
      const w = String(text).length * 12, r = ctx.topRow;
      const at = r && r.right - r.left >= w + 24 ? { x: (r.left + r.right) / 2, y: TOP + 24, size: 20 } : { x: view.W / 2, y: TOP + 58, size: 26 };
      const half = (String(text).length * at.size * 0.6) / 2;
      return { text, ...at, box: { x0: at.x - half, x1: at.x + half, y0: at.y - at.size, y1: at.y + 5 } };
    },
    reserve(ctx, o) { return [this.place(ctx, o).box]; },
    draw(ctx, o = {}) {
      const { color = '#ffe8a3' } = o, at = this.place(ctx, o);
      return E('text', { x: at.x, y: at.y, 'text-anchor': 'middle', 'font-family': SANS, 'font-size': at.size, 'font-weight': 600, fill: color, class: 'tw', style: 'animation-duration:4s' }, esc(at.text));
    },
  },
  langLegend: {
    layer: 'ui',
    // Swatches of your top languages (up to 4) in the top row, left of the
    // top-right label, dropping languages until they fit there. If not even
    // one fits, all of them go on a second row under that label.
    place(ctx, o = {}) {
      const all = (ctx.data.languages || []).slice(0, 4).map((l) => ({ l, w: textW(l.name.toLowerCase()) + 24 }));
      const sum = (items) => items.reduce((s, i) => s + i.w, 0) + 6;
      for (let n = all.length; n > 0; n--) {
        const items = all.slice(0, n), total = sum(items), row = topRow(ctx, total + 4);
        if (row != null) return { items, total, x: row + 4, y: TOP + (o.y ?? 19) };
      }
      const total = sum(all);
      return { items: all, total, x: view.W - 10 - total, y: TOP + (o.y ?? 46) };
    },
    reserve(ctx, o) {
      const p = this.place(ctx, o);
      return p.items.length ? [{ x0: p.x - 4, x1: p.x + p.total, y0: p.y - 11, y1: p.y + 7 }] : [];
    },
    draw(ctx, o = {}) {
      const { fg = '#ffe1fb', bg = '#1a0b3b' } = o;
      const p = this.place(ctx, o);
      if (!p.items.length) return '';
      let x = p.x, y = p.y;
      let s = E('rect', { x: x - 4, y: y - 11, width: p.total + 4, height: 18, rx: 5, fill: bg, opacity: 0.85 });
      for (const { l, w } of p.items) {
        s += E('rect', { x: x + 4, y: y - 6, width: 9, height: 9, rx: 2, fill: l.color || '#8b949e' }) +
          E('text', { x: x + 17, y: y + 2, 'font-family': MONO, 'font-size': 11, fill: fg }, esc(l.name.toLowerCase()));
        x += w;
      }
      return s;
    },
  },
  contribLegend: {
    layer: 'ui',
    // 'less' starts 34px left of x; 'more' ends about 95px right of x.
    place(ctx, o = {}) {
      const row = topRow(ctx, 129);
      return { x: o.x ?? (row != null ? row + 34 : view.W - 186), y: TOP + (o.y ?? (row != null ? 12 : 44)) };
    },
    reserve(ctx, o) { const { x, y } = this.place(ctx, o); return [{ x0: x - 34, x1: x + 95, y0: y - 2, y1: y + 12 }]; },
    draw(ctx, o = {}) {
      const { fg = '#57606a' } = o, { x, y } = this.place(ctx, o);
      const L = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'];
      return E('text', { x: x - 34, y: y + 9, 'font-family': MONO, 'font-size': 11, fill: fg, ...HALO(ctx) }, 'less') +
        L.map((c, i) => E('rect', { x: x + i * 13, y, width: 10, height: 10, rx: 2, fill: c })).join('') +
        E('text', { x: x + 68, y: y + 9, 'font-family': MONO, 'font-size': 11, fill: fg, ...HALO(ctx) }, 'more');
    },
  },
};

// ---------- grounds ----------
export const GROUNDS = {
  bands(ctx, { colors }) {
    const h = 50 / colors.length;
    return colors.map((c, i) => E('rect', { x: 0, y: 210 + i * h, width: 900, height: h + 1, fill: c })).join('');
  },
  road(ctx, { base, road, edge, dots }) {
    let s = E('rect', { x: 0, y: 210, width: 900, height: 50, fill: base });
    if (edge) s += E('rect', { x: 0, y: 210, width: 900, height: 6, fill: edge });
    if (road) s += E('rect', { x: 0, y: 221, width: 900, height: 28, fill: road });
    if (dots) for (let k = 0; k < 30; k++) s += E('circle', { cx: k * 31 + 8, cy: 255, r: 3, fill: dots });
    return s;
  },
  grid(ctx, { base = '#150628', h = '#ff4fd8', v = '#36e2ff' }) {
    let s = E('rect', { x: 0, y: 210, width: 900, height: 50, fill: base });
    let g = '';
    for (let y = 210; y < 274; y += 12) g += E('line', { x1: 0, y1: y, x2: 900, y2: y, stroke: h, 'stroke-width': 1, opacity: 0.6 });
    s += E('g', { style: anim('grid', 1) }, g);
    for (let k = -12; k <= 12; k++) s += E('line', { x1: 450 + k * 14, y1: 210, x2: 450 + k * 90, y2: 260, stroke: v, 'stroke-width': 1, opacity: 0.5 });
    return s;
  },
  // Wet street: buildings and lit windows mirror into the ground.
  reflect(ctx, { base = '#0b0e22', opacity = 0.5, shimmer = false }) {
    let s = E('rect', { x: 0, y: 210, width: 900, height: 50, fill: base });
    const wob = (i) => (shimmer ? { style: anim('wob', 1.6 + (i % 5) * 0.35, { timing: 'ease-in-out', dir: 'alternate', delay: (i % 7) * 0.3 }) } : {});
    for (const b of ctx.city) s += E('rect', { x: b.x, y: 211, width: b.w, height: Math.min(48, b.h * 0.32), fill: b.fill, opacity });
    // (windows that share a colour and a wobble are one path)
    const groups = new Map();
    ctx.windows.forEach((w, i) => {
      if (i % 2) return;
      const y = 211 + (210 - w.y) * 0.32, k = shimmer ? i % 35 : 0, key = w.c + '|' + k;
      if (y < 257) groups.set(key, { c: w.c, k, d: (groups.get(key)?.d || '') + `M${r1(w.x)} ${r1(y)}h${r1(w.s)}v2.5h-${r1(w.s)}z` });
    });
    for (const g of groups.values()) s += E('path', { d: g.d, fill: g.c, opacity: ctx.asleep ? 0.2 : 0.4, ...wob(g.k) });
    return s;
  },
  sand(ctx, { base = '#c2a36b', edge = '#a88a55' }) {
    return E('rect', { x: 0, y: 210, width: 900, height: 50, fill: base }) + E('rect', { x: 0, y: 210, width: 900, height: 6, fill: edge });
  },
  dunes(ctx, { base = '#e9b872', dune = '#f3c98a', shade = '#d9a25f' }) {
    let s = E('rect', { x: 0, y: 210, width: 900, height: 50, fill: base });
    s += E('path', { d: 'M0 226Q120 206 240 226T480 226T720 226T960 226V260H0z', fill: dune });
    s += E('path', { d: 'M0 246Q90 232 180 246T360 246T540 246T720 246T900 246V260H0z', fill: shade });
    return s;
  },
  lunar(ctx, { base = '#7d828c', crater = '#646973', rim = '#9aa0aa' }) {
    let s = E('rect', { x: 0, y: 210, width: 900, height: 50, fill: base });
    const R = ctx.R;
    for (let k = 0; k < 14; k++) {
      const cx = R() * view.W, cy = 222 + R() * 32, rx = 8 + R() * 16;
      s += E('ellipse', { cx, cy, rx, ry: rx * 0.3, fill: crater }) + E('path', { d: `M${r1(cx - rx)} ${r1(cy)}a${r1(rx)} ${r1(rx * 0.3)} 0 0 0 ${r1(rx * 2)} 0`, fill: 'none', stroke: rim, 'stroke-width': 1 });
    }
    return s;
  },
};
