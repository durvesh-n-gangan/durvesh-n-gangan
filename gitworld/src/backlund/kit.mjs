// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Shared tools: pictures, moving figures, the facts of a night.
import { readFileSync, existsSync } from 'node:fs';
import { hash, esc, r1 } from '../svg.mjs';
export { hash, esc, r1 };
// The hour of the drawing: night, morning, afternoon or evening. By day the same pictures come in another light, from day/<hour>/.
export const NOW = { phase: 'night' };
const art = (f) => { const u = NOW.phase !== 'night' && new URL(`../../art/backlund/${NOW.phase}/${f}`, import.meta.url); return u && existsSync(u) ? u : new URL(`../../art/backlund/${f}`, import.meta.url); }, cache = new Map();
export const webp = (n) => { const k = NOW.phase + n; return cache.get(k) || cache.set(k, 'data:image/webp;base64,' + readFileSync(art(n + '.webp')).toString('base64')).get(k); };
export const P = JSON.parse(readFileSync(art('places.json'), 'utf8')), FIG = JSON.parse(readFileSync(art('figs.json'), 'utf8'));
export const rnd = (seed) => { let a = hash(String(seed)) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), n = (x) => r1(x);
const noon = (d) => Date.parse(d + 'T12:00:00Z'), iso = (t) => new Date(t).toISOString().slice(0, 10);
export const dayAgo = (today, k) => iso(noon(today) - k * 864e5);

// Everything the night is drawn from. Private repos stay a number, never a name.
export function facts(d) {
  const T = d.today, cal = new Map((d.calendar || []).map((c) => [c.date, c.count])), on = (k) => cal.get(dayAgo(T, k)) || 0, sum = (a, b) => { let s = 0; for (let k = a; k < b; k++) s += on(k); return s; };
  const own = (d.repos || []).filter((r) => !r.fork && !r.profile), priv = d.private_towers || [];
  const commits = (r, a, b) => (r.day_counts ? Object.entries(r.day_counts).reduce((s, [x, c]) => { const k = Math.round((noon(T) - noon(x)) / 864e5); return s + (k >= a && k < b ? c : 0); }, 0) : r.days_since_push != null && r.days_since_push >= a && r.days_since_push < b ? 1 : 0);
  const busy = [...cal.values()].filter(Boolean).sort((a, b) => a - b), q = (p) => busy[Math.floor((busy.length - 1) * p)] || 1;
  const level = (c) => (!c ? 0 : c <= q(0.25) ? 1 : c <= q(0.5) ? 2 : c <= q(0.75) ? 3 : 4);
  let best = 0, run = 0; for (const [date, c] of cal) { run = c ? run + 1 : 0; if (date.slice(0, 4) === T.slice(0, 4)) best = Math.max(best, run); }
  let streak = 0; for (let k = on(0) ? 0 : 1; on(k); k++) streak++;
  let since = 0; while (since < 400 && !on(since)) since++;
  const weekPublic = own.filter((r) => commits(r, 0, 7)), weekPrivate = priv.filter((r) => commits(r, 0, 7));
  return { today: T, user: d.username, on, sum, level, best: d.best ?? best, streak: d.streak_now ?? streak, since, cal, week: sum(0, 7), codingDays: Array.from({ length: 7 }, (_, k) => on(k)).filter(Boolean).length,
    average: sum(7, 371) / 52, own, priv, commits, weekPublic, weekPrivate, left: [...own, ...priv].filter((r) => commits(r, 7, 14) && !commits(r, 0, 7)).length,
    forgotten: [...own, ...priv].some((r) => r.days_since_push >= 365), year: d.contributions ?? [...cal].reduce((s, [x, c]) => s + (x.slice(0, 4) === T.slice(0, 4) ? c : 0), 0), bestDay: d.best_day ?? Math.max(0, ...cal.values()), lastWeek: sum(7, 14), month: +T.slice(5, 7), day: +T.slice(8), winter: [12, 1, 2].includes(+T.slice(5, 7)), monthDays: Array.from({ length: +T.slice(8) }, (_, k) => on(k)).filter(Boolean).length, active: Math.max(d.active ?? 0, [...cal].filter(([x, c]) => c && x.slice(0, 4) === T.slice(0, 4)).length), last: [...own].sort((a, b) => String(b.pushed_at || '').localeCompare(String(a.pushed_at || '')))[0], seed: T };
}
// The real moon: 0 is new, 0.5 is full.
export const moonAge = (day) => ((((noon(day) - Date.parse('2000-01-06T18:14:00Z')) / 864e5) % 29.530588) + 29.530588) % 29.530588 / 29.530588;

// One drawing being put together: figures are stored once and used many times.
export class Sheet {
  constructor(phone) { this.phone = phone; this.defs = new Map(); this.css = new Map(); this.uid = 0; }
  size() { let n = 0; for (const s of this.defs.values()) n += s.length; return n; }
  id(p = 'u') { return p + (this.uid++).toString(36); }
  def(k, s) { if (!this.defs.has(k)) this.defs.set(k, s); return k; }
  style(k, s) { if (!this.css.has(k)) this.css.set(k, s); return k; }
  pic(name, w, h) { return this.def('i-' + name, `<image id="i-${name}" href="${webp(name)}" width="${w}" height="${h}" preserveAspectRatio="none"/>`); }
  // a figure standing with its foot at x,y. from..to are the frames it plays, dur one round of them
  fig(name, x, y, { s = 1, flip = false, from = 0, to = FIG[name].n, dur = 1, delay = 0, extra = '', o } = {}) {
    const f = FIG[name], k = to - from; this.pic(name, f.w * f.n, f.h); let run = '';
    if (k > 1 && dur) { const a = `p${name}${from}_${to}`; this.style(a, `@keyframes ${a}{from{transform:translateX(${-from * f.w}px)}to{transform:translateX(${-to * f.w}px)}}`); run = ` style="animation:${a} ${n(dur)}s steps(${k}) ${n(delay)}s infinite"`; }
    return `<g transform="translate(${n(x)} ${n(y)}) scale(${flip ? -r3(s) : r3(s)} ${r3(s)}) translate(${n(-f.mid)} ${n(-f.foot)})"${o != null ? ` opacity="${o}"` : ''}><svg width="${f.w}" height="${f.h}" viewBox="0 0 ${f.w} ${f.h}"><use href="#i-${name}" transform="translate(${-from * f.w} 0)"${run}/></svg>${extra}</g>`;
  }
  // the same figure upside down in the wet road
  wet(inner, y, o = 0.22) { return `<g transform="translate(0 ${n(2 * y)}) scale(1 -1)" opacity="${o}">${inner}</g>`; }
  // moves something sideways for ever
  go(inner, a, b, dur, delay = 0, rest = (a + b) / 2) { this.style('go', '@keyframes go{from{transform:translateX(var(--a))}to{transform:translateX(var(--b))}}'); return `<g class="go" transform="translate(${n(rest)} 0)" style="--a:${n(a)}px;--b:${n(b)}px;animation:go ${n(dur)}s linear ${n(delay)}s infinite">${inner}</g>`; }
  // something that falls for ever (snow, rain): one tile drawn once and laid side by side, each row a bit further along, so the loop has no jump
  fall(id, inner, w, h, dx, dur) { this.def(id, `<g id="${id}">${inner}</g>`); this.css.set('f' + id, `@keyframes f${id}{to{transform:translate(${dx}px,${h}px)}}`); let o = ''; for (let j = -1; j * h < 1100; j++) for (let i = -1; i * w < 1800 + 2 * w; i++) { const x = i * w + dx * j; if (x + w + Math.max(0, dx) > 0 && x + Math.min(0, dx) < 1800) o += `<use href="#${id}" x="${x}" y="${j * h}"/>`; } return `<g style="animation:f${id} ${dur}s linear infinite">${o}</g>`; }
  // a little play: [[percent, 'css'], ...] over dur seconds
  // a thing that walks its way once and starts over: it comes and goes softly at both ends
  soft(inner, dur, delay = 0, a = 3) { return this.play(inner, [[0, 'opacity:0'], [a, 'opacity:1'], [100 - a, 'opacity:1'], [100, 'opacity:0']], dur, { delay }); }
  play(inner, steps, dur, { delay = 0, ease = 'linear', attr = '', fill = '' } = {}) { const k = this.id('k'); this.css.set(k, `@keyframes ${k}{${steps.map(([p, c]) => `${p}%{${c}}`).join('')}}`); return `<g${attr} style="animation:${k} ${n(dur)}s ${ease} ${n(delay)}s infinite${fill}">${inner}</g>`; }
}
const r3 = (x) => Math.round(x * 1000) / 1000;
export { r3 };
export const book = () => { const b = JSON.parse(readFileSync(new URL('./book.json', import.meta.url), 'utf8')), m = {}; for (const [k, v] of Object.entries(b)) if (/^\d/.test(k)) m[parseInt(k)] = v; return m; };
// The soft shadow under everything that stands on the street. By day it is darker and falls away from the sun: [how far to the side, how much longer, how dark]
const CAST = { morning: [0.42, 1.25, 0.8], afternoon: [-0.2, 1.08, 0.85], evening: [0.24, 1.2, 0.7] };
export const shadow = (S, x, y, w) => { const c = CAST[NOW.phase]; S.def('sh', `<radialGradient id="sh"><stop offset="0" stop-opacity="${c ? c[2] : '.6'}"/>${c ? `<stop offset=".45" stop-opacity="${r1(c[2] * 6) / 10}"/>` : ''}<stop offset="1" stop-opacity="0"/></radialGradient>`); return c ? `<ellipse cx="${r1(x + w * c[0])}" cy="${y}" rx="${r1(w * c[1])}" ry="${r1(4 + w * 0.07)}" fill="url(#sh)"/>` : `<ellipse cx="${r1(x)}" cy="${y}" rx="${w}" ry="${r1(3 + w * 0.05)}" fill="url(#sh)"/>`; };
