// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Group 4: road, trains and trams. Every vehicle, person and board is a Blender figure; only light, sparks, water and words are drawn.
import { r1, r3, rnd, clamp, FIG, P, dayAgo, hash, esc } from './kit.mjs';
import { puff, PX } from './group2.mjs';
const W = 1800, M = 39.18, KERB = 931, LANE = { R: 974, L: 952 };
const recent = (d, today, k = 7) => d && Date.parse(today + 'T23:59:59Z') - Date.parse(d) < k * 864e5 && Date.parse(d) <= Date.parse(today + 'T23:59:59Z');
const hourIST = (t) => (t ? new Date(Date.parse(t) + 5.5 * 36e5).getUTCHours() : -1);
const weekend = (f) => Array.from({ length: 7 }, (_, k) => k).some((k) => f.on(k) && [0, 6].includes(new Date(dayAgo(f.today, k) + 'T12:00:00Z').getUTCDay()));
const shade = (S, x, y, w) => { S.def('sh', '<radialGradient id="sh"><stop offset="0" stop-opacity=".6"/><stop offset="1" stop-opacity="0"/></radialGradient>'); return `<ellipse cx="${r1(x)}" cy="${y}" rx="${w}" ry="${r1(3 + w * 0.05)}" fill="url(#sh)"/>`; };
const glow = (S, x, y, r, c = 'warm') => { if (c === 'warm') S.def('warm', '<radialGradient id="warm"><stop offset="0" stop-color="#ffc67a" stop-opacity=".6"/><stop offset=".35" stop-color="#ff9d45" stop-opacity=".2"/><stop offset="1" stop-color="#ff8a30" stop-opacity="0"/></radialGradient>'); else S.def(c, `<radialGradient id="${c}"><stop offset="0" stop-color="${{ gred: '#ff5a3c', ggrn: '#5cffa0', gblu: '#8fc4ff' }[c]}" stop-opacity=".9"/><stop offset="1" stop-color="${{ gred: '#ff2a14', ggrn: '#18c060', gblu: '#3c7dff' }[c]}" stop-opacity="0"/></radialGradient>`); return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="url(#${c})"/>`; };
// a cart with its horses in front. front: how far the cart reaches forward, in metres; pairs: rows of horses
export function rig(S, name, y, { front = 1.3, rows = 1, two = false, still = false, dark = 0, s = 1, on = '', dur = 0.4 } = {}) {
  let h = ''; const pose = still ? { from: 8, to: 9 } : { from: 0, to: 8, dur: 0.86 };
  for (let k = rows - 1; k >= 0; k--) { const x = (front + 1.5 + k * 2.55) * M * s; if (two) h += S.fig('hh', x + 9, y - 9, { ...pose, s: s * 0.97, delay: -0.3 - k * 0.1 }); h += S.fig('hh', x, y, { ...pose, s, delay: -k * 0.2 }); }
  if (dark) h = `<g style="filter:brightness(${dark})">${h}</g>`;
  const c = `${h}${S.fig(name, 0, y, still ? { s, from: 0, to: 1 } : { s, dur })}${on}`, end = rows ? (front + 2.9 + (rows - 1) * 2.55) * M * s : 80;
  return { svg: shade(S, 0, y - 2, 78) + (rows ? shade(S, (front + 1.5 + (rows - 1) * 1.2) * M * s, y - 2, 55 + rows * 30) : '') + c, end };
}
// drives past in the free gap between tonight's carriages; "slot" keeps it from touching them
function drive(S, at, lane, inner, rest = 640) {
  if (S.jam) return false; const y = LANE[lane], left = lane === 'L', d = (left ? 37 : 31) * (S.pace || 1), L = 260, g = left ? `<g transform="scale(-1 1)">${inner}</g>` : inner;
  at.road.push([left ? -0.5 : 1, S.go(S.wet(g, y - 2, 0.16) + g, left ? W + L : -L, left ? -L : W + L, d, -d * (left ? 0.13 : 0.95), left ? 1080 : rest)]);
}
// comes, stops at x for a while, goes on
function stop(S, at, x, T, go, still, during = '', y0 = -1) {
  if (S.jam) return false; const X = (q, o) => `transform:translateX(${r1(q)}px);opacity:${o}`, a = 26, b = 74;
  at.road.push([y0, `<g transform="translate(${r1(x)} 0)">` + S.play(go, [[0, X(-x - 300, 1) + ';animation-timing-function:cubic-bezier(.3,.6,.6,1)'], [a, X(0, 1)], [a + 0.05, X(0, 0)], [b, X(0, 0)], [b + 0.05, X(0, 1) + ';animation-timing-function:cubic-bezier(.5,0,.8,.6)'], [100, X(W - x + 300, 1)]], T, { attr: ' opacity="0"', delay: -T * 0.12 }) +
    S.play(still + during, [[0, 'opacity:0'], [a, 'opacity:0'], [a + 0.05, 'opacity:1'], [b, 'opacity:1'], [b + 0.05, 'opacity:0'], [100, 'opacity:0']], T, { delay: -T * 0.12 }) + '</g>']);
}
const door = (i) => { const b = P.wide.shops.find((s) => s.house === i).box; return (b[0] + b[2]) / 2; };
const busiest = (f, a, b) => { let k = -1, m = 0; f.houses.forEach((h, i) => { const r = h && f.own.find((q) => q.name === h.name), c = r ? f.commits(r, a, b) : 0; if (c > m) { m = c; k = i; } }); return k; };
const monthRepos = (f) => [...f.own, ...f.priv].filter((r) => f.commits(r, 0, f.day)).length;
const total = (r) => r.commits ?? Object.values(r.day_counts || {}).reduce((s, c) => s + c, 0);
function tram(S, y, people, still) {
  const bw = (5.1 / 7) * M, win = (k) => (k - 3) * bw; S.def('tw7', `<clipPath id="tw7">${[...Array(7).keys()].map((k) => `<rect x="${r1(win(k) - 11)}" y="${r1(-2.36 * M - 4)}" width="22" height="35"/>`).join('')}</clipPath>`);
  let on = ''; for (let k = 0; k < Math.min(7, people); k++) on += S.fig('sit', win([1, 5, 3, 0, 6, 2, 4][k]), -1.42 * M, { s: 0.95 }); on = `<g transform="translate(0 ${y})" clip-path="url(#tw7)" style="filter:brightness(.4)">${on}</g>`;
  return rig(S, 'tram', y, { front: 3.35, two: true, still, on, dur: 0.3 }).svg;
}
const rails = (y) => `<g stroke="#ffd9a0" stroke-width="1.3" opacity=".2"><path d="M0 ${y - 7}H${W}"/><path d="M0 ${y + 4}H${W}"/></g>`; // light on the wet tram rails

export const group4 = {
  57: ({ f, S }) => { const c = (l) => l.reduce((s, r) => s + f.commits(r, 0, 7), 0), a = c(f.own), b = c(f.priv); if (a + b) S.leftShare = b / (a + b); }, // read by idea 7
  58: ({ f, S }) => { const a = f.sum(0, 3), b = f.sum(3, 6); S.pace = a > b ? 0.74 : a < b ? 1.22 : 1; }, // read by idea 7 and by everything here
  536: ({ f, S, at, data }) => { // a traffic jam: five repos in one day
    const n = Math.max(...[0, 1].map((k) => [...f.own, ...(data.private_days_unknown ? [] : f.priv)].filter((r) => f.commits(r, k, k + 1)).length)); if (n < 5 || data.no_jam) return; S.jam = true;
    const cabs = [[1640, 'L', 'cab'], [1270, 'L', 'cabg'], [905, 'L', 'cab'], [540, 'L', 'cab'], [170, 'L', 'cabg'], [130, 'R', 'cab'], [470, 'R', 'cabg'], [830, 'R', 'cab'], [1190, 'R', 'cab'], [1560, 'R', 'cabg']], jig = (x, k) => S.play(x, [[0, 'transform:none'], [46, 'transform:none'], [50, 'transform:translateX(4px)'], [56, 'transform:none'], [100, 'transform:none']], 5 + (k % 4), { delay: -k * 1.3, ease: 'ease-in-out' });
    cabs.forEach(([x, l, n], k) => { const y = LANE[l], left = l === 'L', c = S.fig(n, 0, y, { from: 0, to: 1, flip: left, s: left ? 0.95 : 1.06 }), man = k === 7 ? S.fig('eater', -44, y - 2.24 * M * 1.06, { dur: 2.6, s: 1.06 }) : ''; at.road.push([left ? 0 : 1, `<g transform="translate(${x} 0)">${S.wet(c, y - 2)}${shade(S, 10, y - 3, 105)}${jig(c + man, k)}</g>`]); });
    [[655, 'gent', false], [690, 'worker', true], [1022, 'lady', false], [1060, 'gent', true]].forEach(([x, n, flip], k) => at.road.push([0.5, S.fig(n, x, 962, { from: k % 2 ? 0 : 2, to: k % 2 ? 1 : 3, flip, s: 1.1 })]));
  },
  79: ({ f, train }) => { // the goods train uses the line while the passenger train is away
    if (!f.week) return; const w = new Map(); for (const [d, c] of f.cal) if (d.slice(0, 4) === f.today.slice(0, 4)) { const t = Date.parse(d + 'T12:00:00Z') / 864e5, m = Math.floor((t + 3) / 7); w.set(m, (w.get(m) || 0) + c); }
    train.goods = Math.min(16, [...w.values()].filter((c) => c >= 30).length); if (train.goods) train.goodsTime = (W + 420 + train.goods * 236) / 210;
  },
  75: ({ f, train }) => { train.classes = [...f.weekPublic, ...f.weekPrivate].map((r) => f.commits(r, 0, 7)).sort((a, b) => b - a).map((c) => (c >= 20 ? 0 : c >= 5 ? 1 : 2)); }, // read by the train
  59: { place: ['kerb'], go: ({ f, S, at }) => { const i = f.houses.findIndex((h) => { const r = h && f.own.find((q) => q.name === h.name); return r && recent(r.created_at, f.today); }); if (i < 0) return false; const y = KERB; return stop(S, at, door(i) - 20, 52, rig(S, 'mcart', y, { front: 1.55, s: 0.95 }).svg, rig(S, 'mcart', y, { front: 1.55, s: 0.95, still: true }).svg, S.fig('worker', -112, y - 6, { from: 0, to: 1, s: 1.05 })); } },
  60: { place: ['laneR'], go: ({ f, S, at }) => { const k = Math.min(7, Math.floor(Math.max(0, ...f.own.map(total)) / 50)); if (!k) return false; const y = LANE.R, z = y - 0.92 * M; let b = ''; for (let i = 0; i < k; i++) b += S.play(S.fig('barrel', 0, 0, { s: 1 }), [[0, 'transform:rotate(-2.2deg)'], [50, 'transform:rotate(2.2deg) translateY(-1px)'], [100, 'transform:rotate(-2.2deg)']], 0.7 + (i % 3) * 0.13, { ease: 'ease-in-out', delay: -i * 0.2, attr: ` transform="translate(${r1(i < 4 ? -53 + i * 26 : -40 + (i - 4) * 26)} ${r1(z - (i < 4 ? 0 : 30))})"` }).replace(/<g transform="(translate\([^"]+)" style/, '<g transform="$1"><g style').concat('</g>'); return drive(S, at, 'R', rig(S, 'bcart', y, { front: 1.7, on: b }).svg); } },
  63: { place: ['laneR'], go: ({ f, S, at }) => { // the record of this year fell in the last three days
    let run = 0, old = 0; const days = [...f.cal].filter(([d]) => d.slice(0, 4) === f.today.slice(0, 4)); for (const [d, c] of days) { if (c) run++; else { if (d < dayAgo(f.today, f.streak)) old = Math.max(old, run); run = 0; } } if (f.streak < 3 || f.streak < f.best || f.streak - old > 3) return false;
    return drive(S, at, 'R', `<g transform="translate(-80 0)">${rig(S, 'royal', LANE.R, { front: 1.5, rows: 2, two: true, s: 0.98, on: glow(S, 35, LANE.R - 70, 46) }).svg}</g>`, 700); } },
  69: { place: ['laneL'], go: ({ f, S, at }) => { if (!f.own.some((r) => recent(r.last_merged_at, f.today))) return false; return drive(S, at, 'L', rig(S, 'mail', LANE.L, { front: 1.5, two: true, s: 0.97 }).svg); } },
  72: { place: ['kerb'], go: ({ f, S, at, data }) => { if (S.jam || !recent(data.helped_at, f.today, 30)) return false; S.pic('puff', 1800, 230); const y = KERB, c = rig(S, 'tcart', y, { front: 1.35, s: 0.95 }).svg, X = 1330; at.road.push([-1, `<g transform="translate(700 0)">${S.play(`<g transform="translate(0 ${-y})">${c}</g>`, [[0, `transform:translate(-960px,${y}px);opacity:1`], [45, `transform:translate(240px,${y}px);opacity:1`], [80, `transform:translate(${X - 780}px,${y - 20}px) scale(.66);opacity:.5`], [92, `transform:translate(${X - 700}px,${y - 28}px) scale(.52);opacity:0`], [100, 'opacity:0']], 40, { delay: -12, attr: ` transform="translate(0 ${y})"` })}</g><g transform="translate(${X - 250} 812) scale(.36 .55)" opacity=".7"><use href="#i-puff"/></g>`]); } },
  76: { place: ['sem'], go: ({ f, S, at }) => { const bad = f.own.some((r) => /fail|error/i.test(r.ci || '')), ok = f.own.some((r) => /pass|success/i.test(r.ci || '')); if (!bad && !ok) return false; const x = 1238, y = 170, s = 0.9, once = (g) => g.replace(/infinite/, '1 both'), F = (k) => S.fig('sem', x, y, { s, from: k, to: k + 1 }), L = [x + 0.17 * 46.56 * s, y - 2.85 * 46.56 * s];
    at.tun.push(bad ? F(0) + S.play(glow(S, ...L, 30, 'gred'), [[0, 'opacity:.6'], [50, 'opacity:1'], [100, 'opacity:.6']], 2.4) : once(S.play(F(0) + glow(S, ...L, 26, 'gred'), [[0, 'opacity:1'], [60, 'opacity:1'], [61, 'opacity:0'], [100, 'opacity:0']], 9, { attr: ' opacity="0"' })) + once(S.play(F(1), [[0, 'opacity:0'], [60, 'opacity:0'], [61, 'opacity:1'], [66, 'opacity:1'], [67, 'opacity:0'], [100, 'opacity:0']], 9, { attr: ' opacity="0"' })) + once(S.play(F(2) + glow(S, L[0], L[1] + 5, 30, 'ggrn'), [[0, 'opacity:0'], [66, 'opacity:0'], [67, 'opacity:1'], [100, 'opacity:1']], 9))); } },
  77: { place: ['track'], go: ({ f, S, at }) => { if (f.since < 7) return false; const r = rnd('spark'); [[900, 0], [1130, 1], [585, 2]].slice(0, S.phone ? 2 : 3).forEach(([x, i]) => { const y = 176, flip = i === 1, sx = x + (flip ? -1 : 1) * 36, d = 1.5 + i * 0.2; let o = glow(S, x + (flip ? 26 : -26), y - 10, 62) + S.fig('navvy', x, y, { dur: d, flip, delay: -i * 0.4 }); for (let k = 0; k < 7; k++) o += S.play(`<circle cx="${sx}" cy="${y - 6}" r="${r1(1 + r())}" fill="#ffd27a"/>`, [[0, 'transform:none;opacity:0'], [50, 'transform:none;opacity:0'], [52, 'opacity:1'], [80, `transform:translate(${r1((r() - 0.5) * 56)}px,${r1(-8 - r() * 26)}px);opacity:.9`], [100, `transform:translate(${r1((r() - 0.5) * 70)}px,4px);opacity:0`]], d, { delay: -i * 0.4, attr: ' opacity="0"' }); at.tun.push(o); }); } },
  534: { place: ['laneR', 'p4', 'stilt'], go: ({ f, S, at }) => { if (S.jam || f.own.length < 5 || f.weekPublic.length < f.own.length) return false; drive(S, at, 'R', rig(S, 'cirw', LANE.R, { front: 1.45, two: true }).svg); at.walk.push([893, S.go(shade(S, 0, 890, 16) + S.fig('stilt', 0, 892, { dur: 1.7 }), -60, W + 60, 64, -22, 480)], [889, shade(S, PX.p4, 886, 16) + S.fig('juggler', PX.p4, 888, { dur: 0.9, s: 1.08 })]); } },
};
