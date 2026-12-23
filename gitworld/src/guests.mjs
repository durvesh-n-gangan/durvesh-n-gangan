// Visitors: people who starred one of your repos walk in, throw a star up its
// building, and the windows turn gold floor by floor. One name at a time.
import { E, r1, anim, hash, esc } from './svg.mjs';

export const MAX_GUESTS = 5, NAME_MAX = 14;
const SPACE = 15, PAUSE = 6, WALK = 9.5, ACT = 7; // seconds
const G = 221, GOLD = '#ffd43b';
const r2 = (v) => Math.round(v * 100) / 100;
export const shortName = (s) => { const a = [...String(s)]; return a.length > NAME_MAX ? a.slice(0, NAME_MAX - 1).join('') + '…' : a.join(''); };

// Newest first, each person once. A star on a repo with no building here (your
// profile repo, or one that didn't fit) is a star for the whole city.
export function guestPlan(data, city, W) {
  const seen = new Set(), me = String(data.username || '').toLowerCase();
  const list = [...(data.stargazers || [])].filter((g) => g && g.login && g.repo).sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .filter((g) => { const k = g.login.toLowerCase(); if (k === me || seen.has(k)) return false; seen.add(k); return true; }).slice(0, MAX_GUESTS);
  if (!list.length) return null;
  const T = list.length * SPACE + PAUSE, guests = list.map((g, i) => {
    const b = city.find((c) => c.repo && !c.repo.private && !c.repo.profile && !c.small && c.repo.name === g.repo) || null;
    const x = r1(b ? b.x + b.w / 2 - 9 : W / 2), left = x < W / 2, from = left ? -14 : W + 14;
    return { login: g.login, repo: g.repo, b, x, from, dir: left ? 1 : -1, at: WALK + i * SPACE, walk: Math.min(WALK, Math.abs(x - from) / 30), hue: hash('guest:' + g.login) };
  });
  return { T, guests, delay: WALK - 2.5 }; // opens with the first one about to arrive
}
export const sayGuests = (q) => `${q.guests.length === 1 ? 'A visitor who starred a repo walks' : `${q.guests.length} visitors who starred repos walk`} up and ${q.guests.length === 1 ? 'lights' : 'light'} a building gold: ${q.guests.map((g) => shortName(g.login)).join(', ')}.`;

const kf = (ctx, name, T, frames) => ctx.css.push(`@keyframes ${name}{${frames.map(([s, css]) => `${r2(Math.max(0, Math.min(100, (s / T) * 100)))}%{${css}}`).join('')}}`);
const run = (q, name, timing = 'linear', extra = '') => anim(name, q.T, { delay: q.delay, timing, extra });

// The gold windows of one building, laid over its window grid.
export function goldWindows(t, ctx, b, box) {
  const q = ctx.guests, mine = (q?.guests || []).map((g, i) => [g, i]).filter(([g]) => !g.b || g.b.key === b.key && g.b.x === b.x);
  if (!mine.length || b.small) return '';
  if (!ctx.goldwin) {
    ctx.goldwin = true;
    ctx.defs.push(E('pattern', { id: 'goldwin', width: t.windowGap, height: box.step, patternUnits: 'userSpaceOnUse' },
      E('rect', { width: box.ws, height: r1(box.ws * 1.25), fill: t.crisp ? t.win[t.win.length - 1] : '#ffc21a' }) + (t.crisp ? '' : E('rect', { width: box.ws, height: r1(box.ws * 0.45), fill: '#ffe680' }))));
  }
  return mine.map(([g, i]) => {
    // a star for the whole city runs along the skyline from where they stand
    const far = g.b ? 0 : Math.abs(b.x + b.w / 2 - g.x) / 420, a = g.at + 1.3 + far, n = `gw${i}${g.b ? '' : 'x' + r1(b.x).toString().replace('.', '_')}`;
    kf(ctx, n, q.T, [[0, 'clip-path:inset(100% 0 0 0);opacity:1'], [a, 'clip-path:inset(100% 0 0 0);opacity:1'], [a + 1.7, 'clip-path:inset(0 0 0 0);opacity:1'], [a + 4, 'clip-path:inset(0 0 0 0);opacity:1'], [a + 4.8, 'clip-path:inset(0 0 0 0);opacity:0'], [q.T, 'clip-path:inset(0 0 0 0);opacity:0']]);
    return E('rect', { class: 'goldwin', transform: `translate(${r1(box.x)} ${r1(box.y)})`, width: r1(box.w), height: r1(box.h), fill: 'url(#goldwin)', opacity: 0, style: run(q, n) });
  }).join('');
}

const SHIRTS = ['#ff6b6b', '#4dabf7', '#51cf66', '#cc5de8', '#ff922b', '#22b8cf'], SKINS = ['#8d5524', '#c68642', '#e0ac69', '#f1c9a5'], HAIR = ['#1b1410', '#4a2c17', '#7a4a1f'];
const STAR = (k) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = (i % 2 ? 0.45 : 1) * k; d += `${i ? 'L' : 'M'}${r1(Math.cos(a) * r)} ${r1(Math.sin(a) * r)}`; } return d + 'z'; };

function figure(t, g, still) {
  const last = t.win[t.win.length - 1], shirt = t.crisp ? last : SHIRTS[g.hue % SHIRTS.length], skin = t.crisp ? last : SKINS[(g.hue >> 4) % SKINS.length], hair = t.crisp ? t.win[0] : HAIR[(g.hue >> 7) % HAIR.length], jean = t.crisp ? t.win[0] : '#2b3a67', shoe = t.crisp ? t.win[0] : '#f1f3f5', bag = t.crisp ? t.win[0] : '#5c4a3a';
  const line = (d, c, w) => E('path', { d, stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' });
  const swing = (y, name, back, inner) => E('g', { style: `transform-box:view-box;transform-origin:0px ${y}px;animation:${name} .45s ease-in-out infinite alternate${back ? '-reverse' : ''}` }, inner);
  const leg = line('M0 -8.6V-1.4', jean, 2.4) + line('M-0.2 -0.6h1.8', shoe, 1.5), arm = line('M0 -15.2V-9.8', shirt, 1.8) + E('circle', { cy: -9.2, r: 1, fill: skin });
  const body = E('rect', { x: -4.6, y: -16, width: 3, height: 6.4, rx: 1.2, fill: bag }) + E('path', { d: 'M-2.7 -14.4q0-2.4 2.7-2.4t2.7 2.4l-.3 6.4h-4.8z', fill: shirt }) +
    E('rect', { x: -0.8, y: -18.2, width: 1.6, height: 2, fill: skin }) + E('circle', { cy: -20.4, r: 3.1, fill: skin }) + E('path', { d: 'M-3.2 -20a3.2 3.2 0 0 1 6.1 -1.4q-2 -.8 -3.6 -.2q-1.2 .4 -1.3 2z', fill: hair }) + E('circle', { cx: 2, cy: -20.4, r: 0.4, fill: hair });
  if (!still) return swing(-8.6, 'gleg', 1, leg) + swing(-15.2, 'garm', 0, arm) + body + swing(-8.6, 'gleg', 0, leg) + swing(-15.2, 'garm', 1, arm);
  // arms up, throwing the star
  return line('M-1.4 -8.6V-1.4M1.4 -8.6V-1.4', jean, 2.2) + line('M-1.6 -.6h1.4M1.2 -.6h1.6', shoe, 1.5) + body + line('M-1.8 -14.6L-3.6 -19.8', shirt, 1.8) + line('M1.8 -14.6L4 -20', shirt, 1.8) + E('circle', { cx: -3.8, cy: -20.8, r: 1, fill: skin }) + E('circle', { cx: 4.2, cy: -21, r: 1, fill: skin });
}

// The people themselves, and the star on its way up the wall.
export function drawGuests(t, ctx, W) {
  const q = ctx.guests;
  if (!q) return '';
  const K = W < 900 ? 1.05 : 1.15, gold = t.crisp ? t.win[t.win.length - 1] : GOLD;
  ctx.css.push('@keyframes gleg{from{transform:rotate(-24deg)}to{transform:rotate(24deg)}}@keyframes garm{from{transform:rotate(-26deg)}to{transform:rotate(26deg)}}@keyframes gspin{to{transform:rotate(360deg)}}');
  return q.guests.map((g, i) => {
    const a = g.at, w = g.walk, f = g.dir, at = (x, s) => `transform:translate(${r1(x)}px,${G}px) scale(${r2(s * K)},${K})`, e = 0.02;
    kf(ctx, `gp${i}`, q.T, [[0, at(g.from, f)], [a - w, at(g.from, f)], [a, at(g.x, f)], [a + ACT, at(g.x, f)], [a + ACT + e, at(g.x, -f)], [a + ACT + w, at(g.from, -f)], [q.T, at(g.from, -f)]]);
    const vis = (n, on) => kf(ctx, n, q.T, [[0, `opacity:${on ? 0 : 1}`], [a, `opacity:${on ? 0 : 1}`], [a + e, `opacity:${on ? 1 : 0}`], [a + ACT, `opacity:${on ? 1 : 0}`], [a + ACT + e, `opacity:${on ? 0 : 1}`], [q.T, `opacity:${on ? 0 : 1}`]]);
    vis(`gw${i}s`, 1); vis(`gw${i}m`, 0);
    // two happy hops when the star lands
    const land = a + 3, hop = (y) => `transform:translateY(${y}px)`;
    kf(ctx, `gh${i}`, q.T, [[0, hop(0)], [land, hop(0)], [land + 0.2, hop(-4)], [land + 0.4, hop(0)], [land + 0.6, hop(-4)], [land + 0.8, hop(0)], [q.T, hop(0)]]);
    // the star: carried in, held up, thrown to the roof (or high over the city)
    const hy = G - 26.5 * K, sx0 = g.x, top = (g.b || ctx.city.find((c) => c.x <= g.x && c.x + c.w >= g.x) || { y: 100 }).y + 3, p = (x, y, s) => `transform:translate(${r1(x)}px,${r1(y)}px) scale(${s})`;
    kf(ctx, `gs${i}`, q.T, [[0, p(g.from, hy + 9, 0.6) + ';opacity:1'], [a - w, p(g.from, hy + 9, 0.6) + ';opacity:1'], [a, p(sx0, hy + 9, 0.6) + ';opacity:1'], [a + 0.5, p(sx0, hy, 1) + ';opacity:1'], [a + 1.2, p(sx0, hy, 1.1) + ';opacity:1'], [land, p(g.b ? g.b.x + g.b.w / 2 : g.x, top, 1.5) + ';opacity:1'], [land + 0.35, p(g.b ? g.b.x + g.b.w / 2 : g.x, top, 2.6) + ';opacity:0'], [q.T, p(g.from, hy + 9, 0.6) + ';opacity:0']]);
    kf(ctx, `gb${i}`, q.T, [[0, 'transform:scale(.2);opacity:0'], [land, 'transform:scale(.2);opacity:0'], [land + 0.08, 'transform:scale(.4);opacity:1'], [land + 0.9, 'transform:scale(1.5);opacity:0'], [q.T, 'transform:scale(1.5);opacity:0']]);
    const bx = r1(g.b ? g.b.x + g.b.w / 2 : g.x), rays = Array.from({ length: 10 }, (_, k) => { const n = (k * Math.PI) / 5, r = k % 2 ? 11 : 15; return `M${r1(Math.cos(n) * 6)} ${r1(Math.sin(n) * 6)}L${r1(Math.cos(n) * r)} ${r1(Math.sin(n) * r)}`; }).join('');
    const star = E('g', { style: run(q, `gs${i}`) }, (t.crisp ? '' : E('circle', { r: 7.5, fill: gold, opacity: 0.28 })) + E('path', { d: STAR(5), fill: gold, stroke: t.crisp ? t.win[0] : '#e67700', 'stroke-width': 0.7, 'stroke-linejoin': 'round', style: 'animation:gspin 2.4s linear infinite' }));
    const who = E('g', { class: 'guest', style: run(q, `gp${i}`) }, E('g', { style: run(q, `gw${i}m`) }, figure(t, g, false)) + E('g', { opacity: 0, style: run(q, `gw${i}s`) }, E('g', { style: run(q, `gh${i}`) }, figure(t, g, true))));
    return who + E('g', { transform: `translate(${bx} ${r1(top)})` }, E('path', { d: rays, stroke: gold, 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0, style: run(q, `gb${i}`) })) + star;
  }).join('');
}

// The names: only while that visitor stands at the building, so there is never
// more than one on screen. Drawn last, above the street.
export function drawGuestNames(t, ctx, W) {
  const q = ctx.guests;
  if (!q) return '';
  const bg = t.crisp ? t.pill?.bg || '#0f380f' : '#0d1117', ink = t.crisp ? t.pill?.fg || '#9bbc0f' : '#ffffff', gold = t.crisp ? ink : GOLD, K = W < 900 ? 1.05 : 1.15;
  return q.guests.map((g, i) => {
    const s = shortName(g.login), fs = 9, w = r1([...s].length * fs * 0.602 + 10), x = r1(Math.max(4, Math.min(W - w - 4, g.x - w / 2))), h = 13, y = r1(G - 21.8 * K - 27);
    kf(ctx, `gn${i}`, q.T, [[0, 'opacity:0'], [g.at + 1.4, 'opacity:0'], [g.at + 1.8, 'opacity:1'], [g.at + ACT - 0.4, 'opacity:1'], [g.at + ACT, 'opacity:0'], [q.T, 'opacity:0']]);
    return E('g', { class: 'guestname', opacity: 0, style: run(q, `gn${i}`) }, E('path', { d: `M${r1(g.x - 3)} ${y + h - 0.5}l3 4l3 -4z`, fill: gold }) + E('rect', { x, y, width: w, height: h, rx: 3.5, fill: bg, stroke: gold, 'stroke-width': 1 }) +
      E('text', { x: r1(x + w / 2), y: r1(y + 9.6), 'font-family': 'monospace', 'font-size': fs, 'font-weight': 700, fill: ink, 'text-anchor': 'middle' }, esc(s)));
  }).join('');
}
