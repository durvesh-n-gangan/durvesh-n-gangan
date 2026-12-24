// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Backlund: a realistic street at night whose lights follow your GitHub.
//
// The street itself is a set of painted pictures (gitworld/art/backlund/, made
// in Blender): the same street once with every light on and once with every
// light off. This file lays the lit one over the dark one and lets it show only
// where a light should be on, so nothing has to be painted again when you push:
//   - an open shop: the repo had a commit in the last 7 days
//   - lit windows upstairs: one for each commit in the last 30 days
//   - the 6 street lamps: your last 6 days, today on the right
// The names are real text on empty sign boards, so a new repo can move in.
import { readFileSync } from 'node:fs';
import { hash, esc, r1 } from './svg.mjs';

const art = (f) => new URL(`../art/backlund/${f}`, import.meta.url);
const cache = new Map();
const jpg = (f) => cache.get(f) || cache.set(f, 'data:image/jpeg;base64,' + readFileSync(art(f)).toString('base64')).get(f);
let map;
const places = () => (map ||= JSON.parse(readFileSync(art('places.json'), 'utf8')));

const HOUSES = 5, LAMPS = 6, OPEN_DAYS = 7, WINDOW_DAYS = 30;
// The house each repo lives in (0 is on the left). The first one has a clock
// over its door, so it belongs to the timer. A repo that isn't listed here
// takes the first house that is free.
const HOME = { 'Floating-Timer': 0, 'Everyday-Object-Catalog': 1, AWS_Route53_Clone: 2, AIFlow: 3, 'guarded-nl2sql': 4 };

const ago = (today, day) => Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(day + 'T12:00:00Z')) / 864e5);
function commits(repo, today, days) {
  // no history to read: the last push counts as one commit
  if (!repo.day_counts) return repo.days_since_push != null && repo.days_since_push < days ? 1 : 0;
  return Object.entries(repo.day_counts).reduce((n, [d, c]) => { const k = ago(today, d); return n + (k >= 0 && k < days ? c : 0); }, 0);
}

// Who lives where and which lights are on. Private repos never get this far.
export function backlundPlan(data) {
  const repos = (data.repos || []).filter((r) => !r.private && !r.profile && !r.fork)
    .sort((a, b) => String(b.pushed_at || '').localeCompare(String(a.pushed_at || '')) || a.name.localeCompare(b.name)).slice(0, HOUSES);
  const homes = Array(HOUSES).fill(null);
  for (const r of repos) if (Object.hasOwn(HOME, r.name)) homes[HOME[r.name]] = r;
  for (const r of repos) if (!homes.includes(r)) homes[homes.indexOf(null)] = r;
  const byDay = new Map((data.calendar || []).map((d) => [d.date, d.count]));
  return {
    houses: homes.map((r) => (r ? { name: r.name, open: commits(r, data.today, OPEN_DAYS) > 0, commits: commits(r, data.today, WINDOW_DAYS) } : null)),
    lamps: Array.from({ length: LAMPS }, (_, k) => (byDay.get(new Date(Date.parse(data.today + 'T12:00:00Z') - (LAMPS - 1 - k) * 864e5).toISOString().slice(0, 10)) || 0) > 0),
  };
}

// The picture in words, for screen readers.
export function backlundWords(data) {
  const { houses, lamps } = backlundPlan(data), n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
  const shops = houses.filter(Boolean).map((h) => `${h.name} (${h.open ? 'open' : 'closed'}, ${n(h.commits, 'commit')} in 30 days)`);
  return `Backlund at night under a crimson moon: a wet Victorian street with factories and a cathedral behind it. ` +
    (shops.length ? `Each shop is one of ${data.username}'s public repositories: ${shops.join(', ')}. ` : 'No shops yet. ') +
    `${lamps.filter(Boolean).length} of 6 street lamps are lit, one for each of the last 6 days with contributions.`;
}

// About how wide a name is, in letter heights: capitals and digits are wider.
const ems = (s) => [...s].reduce((n, c) => n + (/[A-Z]/.test(c) ? 0.86 : /[\d_]/.test(c) ? 0.7 : /[mw]/.test(c) ? 0.9 : /[ijltf.-]/.test(c) ? 0.4 : 0.6), 0);

// One street. "ids" keeps two streets in one file apart.
function street(kind, ids, plan, firstLamp) {
  const p = places()[kind], b = (x, y, w, h, extra = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${extra}/>`;
  const Z = p.scale; // how much closer this street stands than the wide one
  const soft = [], near = [], cut = [], shut = [], win = [], glow = [], names = [];
  for (const { house, box: [x0, y0, x1, y1] } of p.shops) {
    if (!plan.houses[house]?.open) continue;
    near.push(b(x0, y0 - 6 * Z, x1 - x0, y1 - y0 + 30 * Z));
    soft.push(b(x0 + 14 * Z, y1, x1 - x0 - 28 * Z, p.h - y1 + 60 * Z), b(x0 + 14 * Z, y0 - 110 * Z, x1 - x0 - 28 * Z, 130 * Z, ' opacity=".55"'));
  }
  p.lamps.forEach(({ flame: [x, y], foot: [, fy] }, k) => {
    const lit = plan.lamps[firstLamp + k], R = 62 * Z, col = (w, f) => `<ellipse cx="${r1(x)}" cy="${r1((fy + p.h) / 2 + 30 * Z)}" rx="${r1(w * Z)}" ry="${r1((p.h - fy) * f)}"`;
    if (lit) {
      soft.push(`<ellipse cx="${r1(x)}" cy="${r1(y + 20 * Z)}" rx="${r1(R)}" ry="${r1(R * 1.35)}"/>`, col(58, 0.62) + '/>');
      glow.push(`<circle class="f f${k % 3}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(46 * Z)}" fill="url(#${ids}g)"/>`);
    } else cut.push(`<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(15 * Z)}" ry="${r1(24 * Z)}"/>`, col(30, 0.5) + '/>');
  });
  const pane = ([x0, y0, x1, y1]) => b(x0 - 3 * Z, y0 - 3 * Z, x1 - x0 + 6 * Z, y1 - y0 + 9 * Z);
  plan.houses.forEach((h, i) => {
    if (!h) return;
    // which windows light up first is a fixed shuffle, so a new commit adds a light and moves none
    const own = p.windows.map((w, k) => ({ ...w, k })).filter((w) => w.house === i).sort((a, c) => hash(`${h.name}:${a.k}`) - hash(`${h.name}:${c.k}`));
    // the others are cut out, or the glow of the shop below would half light them
    own.forEach((w, k) => (k < h.commits ? win : shut).push(pane(w.box)));
    const s = p.boards.find((q) => q.house === i);
    if (!s) return;
    let [x0, y0, x1, y1] = s.box;
    if (p.big) { // the lower phone street stands further away, so it gets bigger boards
      y1 = y0 + (y1 - y0) * p.big;
      names.push(`<rect class="board" x="${r1(x0)}" y="${r1(y0)}" width="${r1(x1 - x0)}" height="${r1(y1 - y0)}" rx="2" stroke="${h.open ? '#c08a45' : '#4a3d2a'}"/>`);
    }
    const size = Math.min((y1 - y0) * 0.86, ((x1 - x0) * 0.9) / ems(h.name));
    names.push(`<text x="${r1((x0 + x1) / 2)}" y="${r1((y0 + y1) / 2 + size * 0.32)}" font-size="${r1(size)}" fill="${h.open ? '#ffdca6' : '#8d7a5c'}">${esc(h.name)}</text>`);
  });
  const blur = (id, v) => `<filter id="${ids}${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${r1(v * Z)}"/></filter>`;
  const g = (id, list, extra = '') => (list.length ? `<g filter="url(#${ids}${id})"${extra}>${list.join('')}</g>` : '');
  const all = `x="0" y="0" width="${p.w}" height="${p.h}"`;
  return `<defs>${blur('s', 34)}${blur('n', 9)}${blur('w', 2.5)}<radialGradient id="${ids}g"><stop offset="0" stop-color="#ffc67a" stop-opacity=".55"/><stop offset=".35" stop-color="#ff9d45" stop-opacity=".2"/><stop offset="1" stop-color="#ff8a30" stop-opacity="0"/></radialGradient>` +
    `<mask id="${ids}m" maskUnits="userSpaceOnUse" ${all}><g fill="#fff">${g('s', soft)}${g('n', near)}</g>${g('n', cut, ' fill="#000"')}${shut.length ? `<g class="shut" fill="#000">${g('w', shut)}</g>` : ''}<g fill="#fff">${g('w', win)}</g></mask></defs>` +
    `<image href="${jpg(`${kind}-off.jpg`)}" ${all}/><image href="${jpg(`${kind}-on.jpg`)}" ${all} mask="url(#${ids}m)"/>` +
    (p.moon ? `<radialGradient id="${ids}r"><stop offset=".3" stop-color="#ff5a3c" stop-opacity=".3"/><stop offset="1" stop-color="#ff3a28" stop-opacity="0"/></radialGradient><circle class="moon" cx="${p.moon[0]}" cy="${p.moon[1]}" r="${r1(p.moon[2] * 2.1)}" fill="url(#${ids}r)"/>` : '') +
    `<g class="names">${names.join('')}</g>${glow.join('')}`;
}

const STYLE = `<style>.names{font-family:Georgia,'Times New Roman','Noto Serif',serif;font-weight:700;text-anchor:middle;paint-order:stroke}.names text{stroke:#0a0f10;stroke-width:1.5px}.board{fill:#0c1314;stroke-width:2px}
.f{animation:f 5.3s linear infinite}.f1{animation-duration:6.7s;animation-delay:-2.1s}.f2{animation-duration:4.6s;animation-delay:-3.4s}@keyframes f{0%,100%{opacity:.75}12%{opacity:1}19%{opacity:.6}27%{opacity:.95}48%{opacity:.7}55%{opacity:1}71%{opacity:.82}78%{opacity:.55}86%{opacity:.98}}
.moon{animation:m 11s ease-in-out infinite}@keyframes m{0%,100%{opacity:.35}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.f,.moon{animation:none}}</style>`;

const file = (w, h, words, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="t"><title id="t">${esc(words)}</title>${STYLE}${body}</svg>`;

export function backlund(data, { phone = false } = {}) {
  const plan = backlundPlan(data), P = places();
  // no numbers in here: the file should only change when a light does (the README's alt text has them)
  const words = `Backlund at night under a crimson moon: the public repositories of ${data.username} as shops on a wet Victorian street`;
  if (!phone) return file(P.wide.w, P.wide.h, words, street('wide', 'w', plan, 0));
  // on a phone the row is cut in two and stacked, so the signs stay readable
  const k = P.a.w / P.b.w, h = r1(P.b.h * k), gap = 14;
  return file(P.a.w, P.a.h + gap + h, words, `<rect width="${P.a.w}" height="${P.a.h + gap + h}" fill="#0b0e11"/>${street('a', 'a', plan, 0)}` +
    `<g transform="translate(0 ${P.a.h + gap}) scale(${Math.round(k * 1e4) / 1e4})">${street('b', 'b', plan, 3)}</g>`);
}
