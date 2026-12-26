// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The street for the live profile. Every light is a ready-made picture (live/bake.py), so nothing is blurred or masked while it plays.
import { readFileSync, existsSync } from 'node:fs';
import { P, NOW, r1, r3, esc, hash } from './kit.mjs';
const art = (f) => { const u = NOW.phase !== 'night' && new URL(`../../art/backlund/${NOW.phase}/${f}`, import.meta.url); return u && existsSync(u) ? u : new URL(`../../art/backlund/${f}`, import.meta.url); }, LIGHTS = JSON.parse(readFileSync(art('lights.json'), 'utf8')), W = 1800;
// by day: the colour behind the sky, and how strongly the flame of a street lamp shines round it
const HOUR = { night: ['#3a1418', 1], morning: ['#c8b5a4', 0.75], afternoon: ['#a9b9cb', 0.6], evening: ['#8a5a66', 0.95] };
const ems = (s) => [...s].reduce((q, c) => q + (/[A-Z]/.test(c) ? 0.8 : /[\d_]/.test(c) ? 0.62 : /[mw]/.test(c) ? 0.88 : /[ijltf.-]/.test(c) ? 0.38 : 0.58), 0);
export function liveStreet(kind, S, f, plan, on, layers) {
  const [dome, flame1] = HOUR[NOW.phase], day = NOW.phase !== 'night', p = P[kind], w0 = P.wide, h0 = kind === 'b' ? 2 : 0, A = p.shops.find((s) => s.house === h0).box, B = w0.shops.find((s) => s.house === h0).box, Z = (A[2] - A[0]) / (B[2] - B[0]), tx = A[0] - B[0] * Z, ty = A[3] - B[3] * Z, box = (q) => [q[0] * Z + tx, q[1] * Z + ty, q[2] * Z + tx, q[3] * Z + ty];
  const pre = kind + (S.snow ? '-w' : ''), M = LIGHTS[pre], pic = (n, w, h) => S.def(`i-${pre}-${n}`, `<image id="i-${pre}-${n}" href="data:image/webp;base64,${readFileSync(art(`${pre}-${n}.webp`)).toString('base64')}" width="${w}" height="${h}"/>`);
  const use = (n, e = '') => { const q = M[n]; if (!q) return ''; pic(n, q[2], q[3]); return `<use href="#i-${pre}-${n}" x="${q[0]}" y="${q[1]}"${e}/>`; };
  // the lights go on one house after another, the last pushed one first
  const order = [...plan.houses.keys()].filter((i) => plan.houses[i]).sort((x, y) => (f.age[x] ?? 999) - (f.age[y] ?? 999) || x - y), up = (s, k) => (s ? `<g class="up" style="animation-delay:${r1(k)}s">${s}</g>` : ''), when = (i) => 0.6 + Math.max(0, order.indexOf(i)) * 0.7;
  S.style('up', '@keyframes up{0%{opacity:0}30%{opacity:.8}45%{opacity:.4}}.up{animation:up .9s ease-out backwards}');
  const lit = [], flames = [], glow = [], names = [], seen = (q) => q[2] > 0 && q[0] < p.w, m = M.win; pic('win', m[2], m[3]);
  const pane = (q) => { const [x0, y0, x1, y1] = box(q), g = 5 * Z, x = r1(x0 - g), y = r1(y0 - g), w = r1(x1 - x0 + 2 * g), h = r1(y1 - y0 + 2 * g + 3 * Z); return `<svg x="${x}" y="${y}" width="${w}" height="${h}"><use href="#i-${pre}-win" x="${r1(m[0] - x)}" y="${r1(m[1] - y)}"/></svg>`; };
  plan.houses.forEach((h, i) => {
    if (!h) return; if (h.open) lit.push(up(use('s' + i), when(i)));
    const own = w0.windows.map((w, k) => ({ ...w, k })).filter((w) => w.house === i).sort((x, y) => hash(`${h.name}:${x.k}`) - hash(`${h.name}:${y.k}`)).slice(0, h.commits).filter((w) => seen(box(w.box)));
    lit.push(up(own.map((w) => pane(w.box)).join(''), when(i) + 0.4));
    let [x0, y0, x1, y1] = box(w0.boards.find((q) => q.house === i).box); if (x1 < 60 || x0 > p.w - 60) return; if (kind !== 'wide') { x0 = Math.max(x0, 14); x1 = Math.min(x1, p.w - 14); }
    for (const l of kind === 'wide' ? w0.lamps : p.lamps) { const x = l.flame[0], g = 17 * Z; if (x > (x0 + x1) / 2 && x - g < x1) x1 = x - g; else if (x <= (x0 + x1) / 2 && x + g > x0) x0 = x + g; } // clear of the lamp posts
    const size = Math.min(kind === 'wide' ? 30 : (y1 - y0) * 1.15, ((x1 - x0) * 0.96) / ems(h.name));
    names.push(`<text x="${r1((x0 + x1) / 2)}" y="${r1((y0 + y1) / 2 + size * 0.3)}" font-size="${r1(size)}" fill="${h.open ? '#ffe3b4' : '#a8957a'}">${esc(h.name)}</text>`);
  });
  // the private houses: how many windows are lit is the sum of all of them, spread by chance, so no house tells anything
  const back = w0.back.map((w, k) => ({ ...w, k })).sort((x, y) => hash('b' + x.k) - hash('b' + y.k)).slice(0, f.privateCommits).filter((w) => seen(box(w.box))); lit.push(up(back.map((w) => pane(w.box)).join(''), 1));
  w0.lamps.forEach(({ flame }, k) => { const l = f.level(f.on(5 - k)); if (!l || !M['l' + k]) return; const x = flame[0] * Z + tx, y = flame[1] * Z + ty; lit.push(`<g opacity="${[0, 0.7, 0.8, 0.9, 1][l]}">${use('l' + k)}</g>`); if (day) { const q = M['l' + k], g = [x - 13 * Z, y - 30 * Z, 26 * Z, 48 * Z].map(r1); flames.push(`<svg x="${g[0]}" y="${g[1]}" width="${g[2]}" height="${g[3]}"><use href="#i-${pre}-l${k}" x="${r1(q[0] - g[0])}" y="${r1(q[1] - g[1])}"/></svg>`); } glow.push(`<circle class="f f${k % 3}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(48 * Z * [0, 0.8, 0.95, 1.1, 1.3][l])}" fill="url(#lg)"/>`); });
  S.def('lg', `<radialGradient id="lg"><stop offset="0" stop-color="#ffc67a" stop-opacity="${r3(0.55 * flame1).toString().slice(1)}"/><stop offset=".35" stop-color="#ff9d45" stop-opacity="${r3(0.2 * flame1).toString().slice(1)}"/><stop offset="1" stop-color="#ff8a30" stop-opacity="0"/></radialGradient>`);
  pic('off', p.w, p.h); const [q0, q1, q2, q3] = p.posts; S.pic(`${kind}-posts`, q2 - q0, q3 - q1); if (kind !== 'b') { S.pic('sky', W, 440); if (!day) S.pic('moon', P.moon[2] - P.moon[0], P.moon[3] - P.moon[1]); }
  const tf = kind === 'wide' ? tx : p.stacks[0].top[0] - w0.stacks[0].top[0] * Z, uf = kind === 'wide' ? ty : p.stacks[0].top[1] - w0.stacks[0].top[1] * Z, ts = kind === 'wide' ? tx : 343 - 841 * Z, us = kind === 'wide' ? ty : 192 - 163 * Z, off = { moon: [ts, us], cloud: [ts, us], sky: [ts, us], far: [tf, uf], air: [tf, uf], glow: [ts, us] };
  const L = (k) => { const [ox, oy] = off[k] || [tx, ty], s = layers[k].map((x) => (Array.isArray(x) ? x : [0, x])).sort((x, y) => x[0] - y[0]).map((x) => x[1]).join(''); return s ? `<g data-l="${k}" transform="translate(${r1(ox)} ${r1(oy)}) scale(${r3(Z)})">${s}</g>` : ''; };
  const all = `width="${p.w}" height="${p.h}"`, sky = kind === 'b' ? '' : `<rect ${all} fill="${dome}"/><g transform="translate(${r1(ts)} ${r1(us)}) scale(${r3(Z)})"><use href="#i-sky"/>${day ? '' : `<use href="#i-moon" transform="translate(${P.moon[0]} ${P.moon[1]})"/>`}</g>${L('moon')}${L('cloud')}${L('sky')}`;
  // a snow globe, soap bubbles and shiny boots show the street itself, small: with the lights that are on now
  if (Object.values(layers).flat(3).join('').includes(`#i-${kind}-on"`)) S.def(`i-${kind}-on`, `<g id="i-${kind}-on"><use href="#i-${pre}-off"/>${lit.join('').replace(/<g class="up" style="[^"]*">/g, '<g>')}</g>`);
  return `<svg ${all} viewBox="0 0 ${p.w} ${p.h}">${sky}<use href="#i-${pre}-off"/>${L('far')}${L('air')}${lit.join('')}${kind === 'b' ? '' : L('glow')}${L('near')}<g class="names">${names.join('')}</g>${L('walk')}<use href="#i-${kind}-posts" x="${q0}" y="${q1}"/>${flames.length ? `<g class="up" style="animation-delay:.6s">${flames.join('')}</g>` : ''}${glow.join('')}${L('road')}${L('front')}${L('top')}</svg>`;
}
