// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The city in 3D, as plain shapes: which box stands where, in which colour.
// Built from city.json (or the same map made on city.html) and a theme.
// Nothing here draws or touches the page, so test.three.mjs can check it;
// page/city3d.js turns the shapes into the moving picture.
//
// Units are the flat picture's own: a building keeps its place, width and
// height. x runs along the street, y up, z towards the viewer. The depth of a
// building means nothing; it follows its width.

const level = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const BLACK = [0, 0, 0], WHITE = [1, 1, 1];
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export const STREET = { back: -78, path: 0, road: 20, far: 62, front: 76, deep: 34 };
const GROUND = { sand: ['#d8c28a', '#b7a06c'], dunes: ['#e0a763', '#b9824a'], lunar: ['#8d929c', '#6d727c'] };

// A list of triangles: place, which way it faces, colour, and how much it
// shines by itself (1 = a light, 0 = only lit from outside).
export function mesh() {
  const v = [];
  const quad = (p, n, c, glow = 0) => { for (const i of [0, 1, 2, 0, 2, 3]) v.push(...p[i], ...n, ...c, glow); };
  // skip: sides nobody can see ('d' = the underside)
  const box = (x0, y0, z0, x1, y1, z1, c, { glow = 0, top = c, skip = 'd' } = {}) => {
    if (!skip.includes('f')) quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], c, glow);
    if (!skip.includes('b')) quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], c, glow);
    if (!skip.includes('l')) quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], c, glow);
    if (!skip.includes('r')) quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], c, glow);
    if (!skip.includes('u')) quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], top, glow);
    if (!skip.includes('d')) quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], c, glow);
  };
  // a round thing lying across the street (a wheel) or standing (a pole)
  const drum = (x, y, z, r, len, c, axis = 'z', n = 12) => {
    const at = (a, k) => (axis === 'z' ? [x + r * Math.cos(a), y + r * Math.sin(a), z + k * len] : [x + r * Math.cos(a), y + k * len, z - r * Math.sin(a)]);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, m = (a + b) / 2;
      quad([at(a, 0), at(b, 0), at(b, 1), at(a, 1)], axis === 'z' ? [Math.cos(m), Math.sin(m), 0] : [Math.cos(m), 0, -Math.sin(m)], c);
      const mid = axis === 'z' ? (k) => [x, y, z + k * len] : (k) => [x, y + k * len, z];
      quad([mid(1), at(a, 1), at(b, 1), mid(1)], axis === 'z' ? [0, 0, 1] : [0, 1, 0], c);
      quad([mid(0), at(b, 0), at(a, 0), mid(0)], axis === 'z' ? [0, 0, -1] : [0, -1, 0], c);
    }
  };
  return { v, quad, box, drum };
}

const feature = (t, name) => { const f = t.features.find((x) => (Array.isArray(x) ? x[0] : x) === name); return f ? (Array.isArray(f) ? f[1] || {} : {}) : null; };

// map: { width, buildings, street } · theme: one of THEMES, in its light of
// the hour · fills: the wall colours of the flat picture, building by
// building, when the page could read them.
export function scene(map, theme, { fills = [], today, week = 0 } = {}) {
  const t = theme, night = t.mode !== 'light', half = map.width / 2, street = map.street || {}, asleep = !!street.asleep;
  const g = t.ground, [b0, r0] = GROUND[g.type] || [g.base || g.colors?.[0], g.road || g.colors?.[2] || null];
  const base = rgb(b0), road = r0 ? rgb(r0) : mix(base, night ? WHITE : BLACK, 0.12), path = mix(base, night ? WHITE : BLACK, night ? 0.16 : 0.1);
  const kerb = g.edge ? rgb(g.edge) : g.h ? rgb(g.h) : mix(path, night ? WHITE : BLACK, 0.18), earth = mix(mix(rgb(t.far), base, 0.18), BLACK, night ? 0.12 : 0.3);
  const lampC = rgb(t.lamp || '#ffe08a'), steel = night ? [0.62, 0.66, 0.72] : [0.42, 0.46, 0.52], S = STREET;
  const solid = mesh(), sheds = mesh(), lines = [], glows = [], halos = []; // sheds: what throws a shadow
  const W = half + 14, day = 864e5, iso = (k) => new Date(Date.parse(today + 'T12:00:00Z') - k * day).toISOString().slice(0, 10);

  // the ground, cut open at the front so the tunnel shows
  const tun = { y0: -26, y1: -8, z: S.front - 24 };
  solid.box(-W, -S.deep, S.back, W, 0, tun.z, earth, { top: base, skip: '' });
  solid.box(-W, tun.y1, tun.z, W, 0, S.front, earth, { top: path, skip: 'b' });
  solid.box(-W, -S.deep, tun.z, W, tun.y0, S.front, earth, { top: mix(earth, BLACK, 0.35), skip: 'b' });
  solid.quad([[-W, tun.y0, tun.z + 0.2], [W, tun.y0, tun.z + 0.2], [W, tun.y1, tun.z + 0.2], [-W, tun.y1, tun.z + 0.2]], [0, 0, 1], mix(earth, BLACK, 0.55));
  for (let x = -W + 30; x < W - 6; x += 75) solid.box(x, tun.y1 - 1.6, tun.z + 0.3, x + 6, tun.y1 - 0.4, tun.z + 1.4, lampC, { glow: 0.5 });
  solid.box(-W, tun.y0, S.front - 7, W, tun.y0 + 0.8, S.front - 6, steel); solid.box(-W, tun.y0, S.front - 15, W, tun.y0 + 0.8, S.front - 14, steel);
  // pavement, kerb, road and its middle line
  const flat = (x0, x1, z0, z1, y, c, glow = 0) => solid.quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], c, glow);
  flat(-W, W, S.path - 4, S.road, 0.25, path);
  flat(-W, W, S.road, S.far, 0.3, road);
  flat(-W, W, S.road - 1.4, S.road, 0.5, kerb); flat(-W, W, S.far, S.far + 1.4, 0.5, kerb);
  const dash = g.v ? rgb(g.v) : mix(road, night ? WHITE : [1, 1, 1], 0.55);
  for (let x = -W + 10; x + 16 < W; x += 32) flat(x, x + 16, 40.3, 41.7, 0.55, dash);

  // The buildings. A lit window is a day with commits, as in the flat city:
  // the bottom left one is the oldest day shown, the top right one is today.
  // Where only the last push is known (someone else's city), the light reaches
  // higher the fresher it is. A private repo is only a shape: dark windows.
  const snow = feature(t, 'snowCaps'), towers = map.buildings.map((b, i) => {
    const w = b.w, x0 = b.x - half, x1 = x0 + w, z1 = -1 - (hash('z' + i) % 3) * 4, d = clamp(w * 0.8, 24, 56), z0 = z1 - d, h = b.h;
    const gold = (b.stars || 0) >= 100, wall = fills[i] ? rgb(fills[i]) : t.buildings === 'language' ? rgb(b.color || t.fillers[i % t.fillers.length]) : rgb(t.buildings[hash('wall' + (b.name || i)) % t.buildings.length]);
    const roof = mix(wall, night ? WHITE : BLACK, 0.14), trim = mix(wall, BLACK, 0.22);
    solid.box(x0, 0, z0, x1, h, z1, wall, { top: roof }); sheds.box(x0, 0, z0, x1, h, z1, wall);
    // a low wall round the roof, and a hut with the way up
    const e = 1.8, up = 3;
    for (const q of [[x0, z1 - e, x1, z1], [x0, z0, x1, z0 + e], [x0, z0 + e, x0 + e, z1 - e], [x1 - e, z0 + e, x1, z1 - e]]) solid.box(q[0], h, q[1], q[2], h + up, q[3], trim, { top: snow ? WHITE : trim });
    const hx = x0 + w * (0.25 + (hash('hut' + i) % 40) / 100), hut = [hx, h, z0 + d * 0.3, hx + w * 0.24, h + 9, z0 + d * 0.62];
    solid.box(...hut, trim, { top: snow ? WHITE : roof }); sheds.box(...hut, trim);
    if (snow) flat(x0 + e, x1 - e, z0 + e, z1 - e, h + 1.2, mix(WHITE, roof, 0.12));
    if (gold) for (const x of [x0, x1 - 1.6]) solid.box(x - 0.3, 0, z1 - 1.6, x + 1.9, h + up + 0.4, z1 + 0.6, rgb('#e6b84a'));
    // the ground floor: a shop, its awning in the colour of the repo's language
    const shop = rgb(b.private ? '#8b949e' : b.color || '#8b949e'), mid = (x0 + x1) / 2;
    solid.box(x0 + 3, 0, z1, x1 - 3, 8.5, z1 + 0.5, mix(wall, BLACK, 0.5));
    solid.box(mid - 3, 0, z1 + 0.5, mid + 3, 7.6, z1 + 0.9, mix(wall, BLACK, 0.7));
    solid.quad([[x0 + 2, 8.6, z1 + 5.5], [x1 - 2, 8.6, z1 + 5.5], [x1 - 2, 11.6, z1 + 0.2], [x0 + 2, 11.6, z1 + 0.2]], [0, 0.85, 0.5], shop);
    solid.quad([[x0 + 2, 7.6, z1 + 5.5], [x1 - 2, 7.6, z1 + 5.5], [x1 - 2, 8.6, z1 + 5.5], [x0 + 2, 8.6, z1 + 5.5]], [0, 0, 1], mix(shop, BLACK, 0.25));
    // windows: the front and the back show the days, the sides stay dark
    const dark = t.dwin && t.dwin !== 'wall' ? rgb(t.dwin) : mix(wall, BLACK, 0.24), hue = rgb(t.win[hash('hue:' + (b.name || '')) % t.win.length]);
    const steps = t.levels ? t.levels.map(rgb) : (night ? [0.4, 0.62, 0.82, 1] : [0.6, 0.75, 0.88, 1]).map((k) => mix(dark, hue, k));
    const ws = 5, wh = 6.2, sx = 9.4, sy = 9.8, y0 = 15.5, rows = Math.max(1, Math.floor((h - 4 - y0) / sy)), fit = (len) => Math.max(1, Math.floor((len - 6 + sx - ws) / sx));
    const cols = fit(w), n = cols * rows, lit = [];
    const grid = (len, k, put) => { const m = (len - (k * sx - (sx - ws))) / 2; for (let r = 0; r < rows; r++) for (let c = 0; c < k; c++) put(m + c * sx, y0 + r * sy, r * k + c); };
    const since = !b.private && !b.days && b.pushed ? Math.max(0, Math.round((Date.parse(today) - Date.parse(b.pushed)) / day)) : null;
    const reach = since === null ? 0 : clamp(1 - (Math.log10(1 + since) / Math.log10(401)) * 0.95, 0.05, 1), some = (k) => hash(b.name + ':' + k) % 1000 / 1000;
    grid(w, cols, (dx, y, k) => {
      const back = n - 1 - k, lv = since === null ? level((b.days && b.days[iso(back)]) || 0) : (y - y0) / (h - y0) <= reach + (some(k) - 0.5) * 0.18 && some(k + 'on') < 0.55 ? 2 + (hash(b.name + k) % 3) : 0, c = lv ? steps[lv - 1] : dark, glow = lv ? (asleep ? 0.35 : 1) : 0;
      const col = lv && asleep ? mix(dark, c, 0.5) : c;
      if (lv) lit.push({ day: since === null ? iso(back) : null, level: lv });
      const l = x0 + dx, r = x1 - dx;
      solid.quad([[l, y, z1 + 0.35], [l + ws, y, z1 + 0.35], [l + ws, y + wh, z1 + 0.35], [l, y + wh, z1 + 0.35]], [0, 0, 1], col, glow);
      solid.quad([[r, y, z0 - 0.35], [r - ws, y, z0 - 0.35], [r - ws, y + wh, z0 - 0.35], [r, y + wh, z0 - 0.35]], [0, 0, -1], col, glow);
    });
    grid(d, fit(d), (dz, y) => {
      const l = z0 + dz;
      solid.quad([[x1 + 0.35, y, l + ws], [x1 + 0.35, y, l], [x1 + 0.35, y + wh, l], [x1 + 0.35, y + wh, l + ws]], [1, 0, 0], dark);
      solid.quad([[x0 - 0.35, y, l], [x0 - 0.35, y, l + ws], [x0 - 0.35, y + wh, l + ws], [x0 - 0.35, y + wh, l]], [-1, 0, 0], dark);
    });
    if (t.outline) {
      const P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x + (x === x0 ? -0.4 : 0.4), z + (z === z0 ? -0.4 : 0.4)]), c = rgb(t.outline);
      P.forEach(([x, z], k) => { const [X, Z] = P[(k + 1) % 4]; for (const y of [0.4, h + up]) lines.push(x, y, z, ...c, X, y, Z, ...c); lines.push(x, 0, z, ...c, x, h + up, z, ...c); });
    }
    // a crane on a repo made in the last 30 days
    const age = b.created ? Math.round((Date.parse(today) - Date.parse(b.created)) / day) : null, crane = age !== null && age >= 0 && age <= 30;
    if (crane) {
      const c = rgb('#f2b632'), cx = x1 - w * 0.22, cz = z0 + d * 0.25, y = h + 34;
      for (const m of [solid, sheds]) { m.box(cx - 1.3, h, cz - 1.3, cx + 1.3, y + 5, cz + 1.3, c); m.box(cx - 34, y - 1, cz - 1, cx + 13, y + 1, cz + 1, c, { skip: '' }); }
      solid.box(cx + 8, y - 5, cz - 2.4, cx + 13, y - 1, cz + 2.4, steel, { skip: '' }); solid.box(cx - 28.2, y - 15, cz - 0.3, cx - 27.7, y - 1, cz + 0.3, steel); solid.box(cx - 30, y - 18, cz - 1.6, cx - 26, y - 15, cz + 1.6, steel, { skip: '' });
    }
    return { i, name: b.private ? null : b.name, box: [x0, 0, z0, x1, h + up, z1], top: [(x0 + x1) / 2, h + (crane ? 40 : 10), (z0 + z1) / 2], lit, crane, gold };
  });

  // The street lamps: the last 6 days, oldest on the left, today on the right.
  const lamps = (street.lamps || []).map((lv, i, all) => {
    const x = -half + (map.width / all.length) * (i + 0.5), z = S.road - 5, y = 41;
    solid.drum(x, 0, z, 1, y, steel, 'y', 8); solid.box(x - 0.7, y - 1, z, x + 0.7, y + 0.4, z + 9, steel, { skip: '' });
    solid.box(x - 2.6, y - 3.4, z + 5, x + 2.6, y - 0.8, z + 11, lv ? lampC : mix(lampC, steel, 0.8), { glow: lv ? 1 : 0, skip: '' }); sheds.box(x - 0.8, 0, z - 0.8, x + 0.8, y, z + 0.8, steel);
    if (lv && night) { glows.push({ x, y: 0.8, z: z + 9, r: 20 + 5 * lv, c: lampC, a: 0.16 + 0.07 * lv }); halos.push({ x, y: y - 2, z: z + 8, r: 9 + 3 * lv, c: lampC, a: 0.45 + 0.1 * lv }); }
    return { x, level: lv };
  });

  // Cars: today's contributions, up to 4, driving on both sides of the road.
  // The long end with the headlights goes first, the short end brakes.
  const paint = [t.beacon, ...t.win].filter(Boolean), glass = rgb('#1b2a3d'), cars = Array.from({ length: Math.min(4, street.cars || 0) }, (_, k) => {
    const m = mesh(), c = rgb(paint[(k * 3 + 1) % paint.length]), L = 30, wz = 6.6;
    m.box(0, 2.4, -wz, L, 7.6, wz, c, { skip: '' }); // the body, nose at x = L
    m.box(L - 1, 3, -wz + 0.6, L + 0.7, 5, wz - 0.6, mix(c, BLACK, 0.45), { skip: '' });
    m.box(4, 7.6, -wz + 1, 18, 12.2, wz - 1, glass, { top: c }); m.box(3.4, 12, -wz + 0.8, 17.4, 12.9, wz - 0.8, c, { skip: '' });
    m.quad([[21.5, 7.6, wz - 1], [21.5, 7.6, -wz + 1], [17.4, 12.2, -wz + 1], [17.4, 12.2, wz - 1]], [0.75, 0.65, 0], mix(glass, WHITE, 0.25));
    for (const s of [-1, 1]) {
      m.quad([[18, 7.6, s * (wz - 1)], [21.5, 7.6, s * (wz - 1)], [17.4, 12.2, s * (wz - 1)], [17.4, 12.2, s * (wz - 1)]], [0, 0, s], glass);
      m.box(L - 0.2, 5, s * 4.6 - 1.4, L + 0.6, 7, s * 4.6 + 1.4, [1, 0.96, 0.8], { glow: 1, skip: '' }); m.box(-0.6, 5, s * 4.6 - 1.4, 0.2, 6.8, s * 4.6 + 1.4, [1, 0.16, 0.16], { glow: 1, skip: '' });
      for (const x of [6.4, 23.6]) { m.drum(x, 2.9, s > 0 ? wz - 1.4 : -wz - 0.6, 2.9, 2, [0.1, 0.11, 0.13]); m.drum(x, 2.9, s > 0 ? wz + 0.55 : -wz - 0.75, 1.5, 0.2, [0.68, 0.72, 0.77]); }
    }
    const right = k % 2 === 0;
    return { v: m.v, len: L, dir: right ? 1 : -1, z: right ? 30 : 51, secs: right ? 11 : 13, start: k / 4 + 0.12 };
  });

  // The train: a carriage for each repo pushed to in the last 7 days (up to
  // 8), quicker in a busier week. No pushes, no train.
  let train = null; const count = Math.min(8, street.train || 0);
  if (count) {
    const m = mesh(), car = 38, gap = 3, body = mix(rgb(t.pill.fg), [0.6, 0.65, 0.7], 0.25), stripe = rgb(t.beacon || '#ff5c5c'), z0 = S.front - 16.5, z1 = S.front - 4.5, y = tun.y0 + 2.4, top = y + 12, L = count * (car + gap) - gap;
    for (let k = 0; k < count; k++) {
      const x = k * (car + gap), nose = k === count - 1, end = nose ? x + car - 7 : x + car;
      m.box(x, y, z0, end, top, z1, body, { top: mix(body, WHITE, 0.3), skip: '' });
      m.box(x + 0.4, y + 2.2, z0 - 0.15, end, y + 3.6, z1 + 0.15, stripe, { skip: '' });
      if (nose) { // a sloping front with a windscreen and headlights
        m.quad([[end, y, z1], [x + car, y, z1 - 1.5], [x + car, y + 5, z1 - 1.5], [end, top, z1]], [0.2, 0, 1], body); m.quad([[x + car, y, z0 + 1.5], [end, y, z0], [end, top, z0], [x + car, y + 5, z0 + 1.5]], [0.2, 0, -1], body);
        m.quad([[x + car, y, z1 - 1.5], [x + car, y, z0 + 1.5], [x + car, y + 5, z0 + 1.5], [x + car, y + 5, z1 - 1.5]], [1, 0, 0], body); m.quad([[x + car, y + 5, z1 - 1.5], [x + car, y + 5, z0 + 1.5], [end, top, z0], [end, top, z1]], [0.7, 0.7, 0], rgb('#bfe3ff'), 0.4);
        for (const z of [z0 + 3, z1 - 3]) m.box(x + car - 0.2, y + 2, z - 1, x + car + 0.6, y + 4, z + 1, WHITE, { glow: 1, skip: '' });
      }
      if (!k) for (const z of [z0 + 2.4, z1 - 2.4]) m.box(-0.6, y + 2, z - 1, 0.1, y + 4, z + 1, [1, 0.25, 0.25], { glow: 1, skip: '' });
      for (const dx of nose ? [3, 19] : [3, 16.5, 30]) for (const [z, s] of [[z1 + 0.2, 1], [z0 - 0.2, -1]]) m.quad(s > 0 ? [[x + dx, y + 5, z], [x + dx + 5.4, y + 5, z], [x + dx + 5.4, y + 9.6, z], [x + dx, y + 9.6, z]] : [[x + dx + 5.4, y + 5, z], [x + dx, y + 5, z], [x + dx, y + 9.6, z], [x + dx + 5.4, y + 9.6, z]], [0, 0, s], lampC, 0.9);
      for (const dx of nose ? [10.5] : [10, 23.5]) m.box(x + dx, y + 0.6, z1, x + dx + 5, y + 10.4, z1 + 0.3, mix(body, BLACK, 0.45));
      for (const wx of [6, car - 11]) m.drum(x + wx, y - 0.2, z1 - 3, 1.7, 2, [0.12, 0.13, 0.15]);
      if (!nose) m.box(x + car, y + 1, (z0 + z1) / 2 - 1.2, x + car + gap, y + 2.4, (z0 + z1) / 2 + 1.2, [0.15, 0.16, 0.18], { skip: '' });
    }
    train = { v: m.v, len: L, cars: count, secs: clamp(30 - week * 0.9, 9, 30) * (map.width + L) / 1020 };
  }

  const sun = feature(t, 'sun') || feature(t, 'retroSun'), moon = feature(t, 'moon') || feature(t, 'twoMoons');
  return {
    solid: solid.v, sheds: sheds.v, lines, glows, halos, towers, lamps, cars, train, night, asleep, wide: W, tunnel: tun,
    sky: t.sky, orb: sun ? { c: rgb(sun.color || '#ffd966'), r: 34, glow: 0.4 } : moon ? { c: rgb(moon.color || '#f4f1e4'), r: 26, glow: 0.22 } : null,
    stars: !night ? null : t.skyStars || t.stars ? rgb(t.skyStars || t.stars) : [0.92, 0.95, 1],
    fall: feature(t, 'snowfall') ? { kind: 'snow', c: rgb(feature(t, 'snowfall').color || '#ffffff') } : feature(t, 'rain') ? { kind: 'rain', c: rgb(feature(t, 'rain').color || '#bcd4e6') } : null,
    sign: { bg: t.pill.bg, fg: t.pill.fg }, ground: { base, road, path, kerb, dash },
  };
}

// The wall colours in the flat picture, read from its own drawing: each
// building is a plain rect with the place and size city.json gives.
export function wallColours(svg, map) {
  const seen = [...svg.matchAll(/<rect x="([\d.]+)" y="[-\d.]+" width="([\d.]+)" height="([\d.]+)" fill="(#[0-9a-fA-F]{3,6})"/g)].map((m) => [+m[1], +m[2], +m[3], m[4]]);
  return map.buildings.map((b) => seen.find((r) => Math.abs(r[0] - b.x) < 0.2 && Math.abs(r[1] - b.w) < 0.2 && Math.abs(r[2] - b.h) < 0.2)?.[3] || null);
}
