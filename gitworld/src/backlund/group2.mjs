// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Group 2: factories and great machines. "place" keeps two ideas from standing in the same spot; go returns false when there is nothing to say tonight.
import { r1, r3, esc, rnd, clamp, FIG, P, dayAgo, webp } from './kit.mjs';
import { backlundPlan } from '../backlund-plan.mjs';
const W = 1800, Y = 884, WARM = '#ffb45e';
export const PX = { p1: 126, p2: 330, p3: 566, p4: 700, p5: 870, p6: 1034, p7: 1178, p8: 1440, p9: 1590, p10: 1730 }; // places on the pavement
const clip = (S, s) => { S.def('nc', `<clipPath id="nc"><path d="${P.wide.near}"/></clipPath>`); return `<g clip-path="url(#nc)">${s}</g>`; };
const spin = (S, name, x, y, s, dur, back) => { S.style('spin', '@keyframes spin{to{transform:rotate(360deg)}}'); return `<g transform="translate(${x} ${y})"><g style="animation:spin ${dur}s linear infinite${back ? ' reverse' : ''}">${S.fig(name, 0, 0, { s, dur: 0 })}</g></g>`; };
const puff = (S, x, y, dur, delay = 0, s = 1, dx = 14, dy = -40, o = 0.7) => { S.def('sb', S.live ? '<radialGradient id="sb"><stop offset="0" stop-color="#cfd4d8"/><stop offset="1" stop-color="#cfd4d8" stop-opacity="0"/></radialGradient>' : '<filter id="sb" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>'); return `<g transform="translate(${r1(x)} ${r1(y)})">${S.play(`<ellipse rx="${r1(8 * s)}" ry="${r1(7 * s)}" fill="#cfcac4" filter="url(#sb)"/>`, [[0, 'transform:scale(.4);opacity:0'], [12, `opacity:${o}`], [70, `transform:translate(${dx}px,${dy}px) scale(2.2);opacity:0`], [100, 'opacity:0']], dur, { delay, attr: ' opacity="0"' })}</g>`; };
const text = (x, y, s, t, c = '#e8c98f', e = '') => `<text x="${r1(x)}" y="${r1(y)}" font-size="${s}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" fill="${c}"${e}>${esc(t)}</text>`;
const stand = (S, at, name, x, o = {}, y = Y) => at.walk.push([y, S.fig(name, x, y, o)]);
// a straight piece (pipe, gutter) laid from one point to another, made of Blender tiles
const bar = (S, name, x0, y0, x1, y1, s = 1) => { const L = Math.hypot(x1 - x0, y1 - y0), a = r1((Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI), w = FIG[name].w * s, k = Math.max(1, Math.round(L / w)), q = L / k / w; let o = ''; for (let i = 0; i < k; i++) o += `<g transform="translate(${r1((i + 0.5) * w * q)} 0) scale(${r3(q * 1.01)} 1)">${S.fig(name, 0, 0, { s })}</g>`; return `<g transform="translate(${r1(x0)} ${r1(y0)}) rotate(${a})">${o}</g>`; };
export { bar, clip, spin, puff, text, stand };
const month = (f, k) => { const d = new Date(f.today + 'T12:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - k); const m = d.toISOString().slice(0, 7); let s = 0; for (const [x, c] of f.cal) if (x.slice(0, 7) === m) s += c; return s; };
const weekSums = (f, n) => Array.from({ length: n }, (_, k) => f.sum(7 * k, 7 * k + 7));
const commitsToday = (f) => f.own.reduce((s, r) => s + f.commits(r, 0, 1), 0) + f.priv.reduce((s, r) => s + f.commits(r, 0, 1), 0);
export const group2 = {
};
