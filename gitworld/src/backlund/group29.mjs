// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Group 29: how good is the code?
import { r1, r3, rnd, clamp, P, FIG, dayAgo } from './kit.mjs';
import { PX } from './group2.mjs';
import { PANES, SILL, TOP } from './group8.mjs';
import { each, door, shade, halo, one, about, txt, turnsOf, steam, fire } from './group10.mjs';
import { act, F, K } from './group12.mjs';
import { say, mv, G, put, cut } from './group23.mjs';
const W = 1800, Y = 887, RX = (S) => (S.phone ? 1650 : 1664), COTT = ['p10', 'cott'], P7 = (S) => (S.phone ? 1190 : PX.p7), P5 = (S) => (S.phone ? 690 : 900), P7L = ['p7', 'p4'], P5L = ['p5', 'p8'], ROADW = ['roadside', 'laneR', 'laneL'];
const E = (k, place, go) => ({ place, go: (o) => { const v = o.data.events?.[k]; return v || (v === 0 && ZERO.has(k)) ? go({ ...o, v }) : false; } }), lab = (S, x, y, t, fs = 12) => txt(x, y, t, fs, '#ffe8bc'), num = (v, d) => Number(v) || d;
const shown = (a, b) => [[0, 'opacity:' + (a ? 0 : 1)], ...(a ? [[a, 'opacity:0'], [a + 0.5, 'opacity:1']] : []), [b, 'opacity:1'], ...(b < 100 ? [[b + 0.5, 'opacity:0'], [100, 'opacity:0']] : [])];
const ink = (x, y, t, fs, c = '#1c130c') => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="middle" font-size="${fs}" font-family="Georgia" font-weight="700" fill="${c}">${t}</text>`;
const ZERO = new Set(['accident_days', 'old_lines', 'burn_days']), PF = 145; // the platform in the tunnel
// when the front of the train (170 px before its middle) reaches x, in seconds

export const group29 = {
  669: E('complete_repo', ['shopfront', 'p4', 'ivy'], ({ S, at }) => { const i = S.phone ? 0 : 1, x = door(i), y = P.wide.shops[i].box[1] - 26, T = 5; if (S.phone) return false; at.near.push(S.fig('bowt', x, 800, { s: 1.35 })); const ix = P.wide.shops[i].box[0] + 4; at.near.push(S.fig('ivy', ix, 700, { s: 1 }) + S.play(S.fig('comhb', ix + 6, 560, { s: 1.15, flip: true }), [[0, 'transform:none'], [55, 'transform:translateY(96px)'], [65, 'transform:translate(14px,96px)'], [90, 'transform:translate(14px,0px)'], [100, 'transform:none']], T, { ease: 'ease-in-out' })); }),
  907: E('copied_code', ['p5', 'p4', 'p6'], ({ S, at }) => { const x = S.phone ? 690 : 900, s = 1.15, w = 1.5 * 32.86 * s, T = 16, m = 46; at.walk.push([Y - 1, shade(S, x, Y, 60) + S.fig('wallp', x, Y, one(0, { s })) + [-1, 1].map((d) => { const id = 'wl' + (d < 0 ? 'a' : 'b'), k = (q) => [[0, `transform:translateX(${r1(q)}px)`], [m, 'transform:none'], [94, 'transform:none'], [100, `transform:translateX(${r1(q)}px)`]]; S.def(id, `<clipPath id="${id}"><rect x="${r1(d < 0 ? x - w - 4 : x)}" y="${Y - 90}" width="${r1(w + 4)}" height="92"/></clipPath>`); return `<g clip-path="url(#${id})">` + S.play(`<g clip-path="url(#${id})">${S.play(S.fig('wallp', x, Y, one(1, { s })), k(-d * w), T)}</g>`, k(d * w), T) + '</g>'; }).join('')], [Y + 2, [-1, 1].map((d) => act(S, [{ a: 0, b: m, g: F(S, 'painr', { dur: 1, flip: d > 0 }), x: x + d * (w + 22), to: x + d * 24 }, { a: m, b: 94, g: K(S, 'painr', 1, { flip: d > 0 }), x: x + d * 24 }, { a: 94, b: 100, g: K(S, 'painr', 0, { flip: d > 0 }), x: x + d * 24, to: x + d * (w + 22) }], T) + S.fig('bucke', x + d * (w + 34), Y + 2, { s: 1.1 })).join('') + S.play(lab(S, x, Y - 82, '…', 18), shown(52, 90), T)]); }),
};
