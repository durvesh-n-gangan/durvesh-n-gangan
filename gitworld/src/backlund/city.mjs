// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The moving Backlund: a street drawn from your GitHub, in the light of the hour. Each idea is a number in one of the group files.
import { backlundPlan } from '../backlund-plan.mjs';
import { Sheet, facts, book, NOW, P, r1, r3, esc, hash, rnd, FIG } from './kit.mjs';
import { liveStreet } from './street.mjs';
import { CALM, CALM_PHONE, NOT_LIVE, NOT_PHONE, NIGHT_ONLY } from './choice.mjs';
import { group1 } from './group1.mjs';
import { group2 } from './group2.mjs';
import { group3 } from './group3.mjs';
import { group4 } from './group4.mjs';
import { group5 } from './group5.mjs';
import { group6 } from './group6.mjs';
import { group7 } from './group7.mjs';
import { group8 } from './group8.mjs';
import { group9 } from './group9.mjs';
import { group10 } from './group10.mjs';
import { group11 } from './group11.mjs';
import { group12 } from './group12.mjs';
import { group13 } from './group13.mjs';
import { group14 } from './group14.mjs';
import { group15 } from './group15.mjs';
import { group16 } from './group16.mjs';
import { group17 } from './group17.mjs';
import { group18 } from './group18.mjs';
import { group19 } from './group19.mjs';
import { group20 } from './group20.mjs';
import { group21 } from './group21.mjs';
import { group22 } from './group22.mjs';
import { group23 } from './group23.mjs';
import { group24 } from './group24.mjs';
import { group25 } from './group25.mjs';
import { group26 } from './group26.mjs';
import { group27 } from './group27.mjs';
import { group28 } from './group28.mjs';
import { group29 } from './group29.mjs';
import { group33 } from './group33.mjs';
const GROUPS = [group1, group2, group3, group4, group5, group6, group7, group8, group9, group10, group11, group12, group13, group14, group15, group16, group17, group18, group19, group20, group21, group22, group23, group24, group25, group26, group27, group28, group29, group33], W = 1800, H = 1100, STRIP = 220;
// ideas that are part of the street every night; all others take turns (idea 273)
export const ALWAYS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 29, 62, 163, 164, 165, 275, 553, 554, 15, 43, 49, 50, 52, 871, 872, 873, 874, 875, 876, 57, 58, 75, 79, 536]);
const ORDER = [57, 58, 536, 75, 79, 872, 876, 871]; // these prepare the train before the rest looks at it

export function programme(f, { special = false, want } = {}) { // which ideas play tonight
  const b = book(), all = GROUPS.flatMap((g) => Object.keys(g).map(Number)), ok = all.filter((k) => (want ? want.includes(k) || (ALWAYS.has(k) && b[k] === 'on') : b[k] === 'on' || (b[k] === 'special' && special)));
  const turns = ok.filter((k) => !ALWAYS.has(k)).sort((x, y) => hash(f.today + ':' + x) - hash(f.today + ':' + y)); // another choice each night
  return { always: ok.filter((k) => ALWAYS.has(k)), turns };
}
const ems = (s) => [...s].reduce((q, c) => q + (/[A-Z]/.test(c) ? 0.86 : /[\d_]/.test(c) ? 0.7 : /[mw]/.test(c) ? 0.9 : /[ijltf.-]/.test(c) ? 0.4 : 0.6), 0);

// The street with its lights. kind: wide, or a / b (the two halves on a phone)
function fullStreet(kind, S, f, plan, on, layers) {
  const p = P[kind], w0 = P.wide, i0 = p.shops.findIndex((s) => s.house === (kind === 'b' ? 2 : 0)), A = p.shops[i0].box, B = w0.shops.find((s) => s.house === p.shops[i0].house).box, Z = (A[2] - A[0]) / (B[2] - B[0]), tx = A[0] - B[0] * Z, ty = A[3] - B[3] * Z;
  const b = (x, y, w, h, e = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${e}/>`, box = (q) => [q[0] * Z + tx, q[1] * Z + ty, q[2] * Z + tx, q[3] * Z + ty];
  const soft = [], near = [], cut = [], shut = [], win = [], glow = [], names = [], u = (S.tag || '') + kind, seen = (q) => q[2] > 0 && q[0] < p.w;
  // 553: lights go on in the order of the last commits, from old to new
  const order = [...plan.houses.keys()].filter((i) => plan.houses[i]).sort((x, y) => (f.age[x] ?? 0) - (f.age[y] ?? 0) || x - y).reverse(), late = (i, k = 0) => (on.has(553) ? ` class="up" style="animation-delay:${r1(1 + Math.max(0, order.indexOf(i)) * 1.1 + k * 0.12)}s"` : '');
  if (on.has(553)) S.style('up', '@keyframes up{0%{opacity:0}25%{opacity:.8}40%{opacity:.25}100%{opacity:1}}.up{animation:up .9s ease-out both}');
  for (const s of w0.shops) { const [x0, y0, x1, y1] = box(s.box); if (!plan.houses[s.house]?.open || !seen([x0, 0, x1])) continue; const d = late(s.house); near.push(b(x0, y0 - 6 * Z, x1 - x0, y1 - y0 + 30 * Z, d)); soft.push(`<g${d}>${b(x0 + 14 * Z, y1, x1 - x0 - 28 * Z, p.h - y1 + 60 * Z)}${b(x0 + 14 * Z, y0 - 110 * Z, x1 - x0 - 28 * Z, 130 * Z, ' opacity=".55"')}</g>`); }
  w0.lamps.forEach(({ flame, foot }, k) => {
    const x = flame[0] * Z + tx, y = flame[1] * Z + ty, fy = foot[1] * Z + ty; if (x < -60 || x > p.w + 60) return; const l = f.level(f.on(5 - k)), q = on.has(163) ? [0, 0.72, 0.9, 1.1, 1.35][l] : 1, col = (w, h) => `<ellipse cx="${r1(x)}" cy="${r1((fy + p.h) / 2 + 30 * Z)}" rx="${r1(w * Z)}" ry="${r1((p.h - fy) * h)}"`;
    if (l) { const d = late(-1, k * 6); soft.push(`<g${d}><g opacity="${[0, 0.6, 0.75, 0.9, 1][l]}"><ellipse cx="${r1(x)}" cy="${r1(y + 20 * Z)}" rx="${r1(62 * Z * q)}" ry="${r1(84 * Z * q)}"/>${col(58 * q, 0.62)}/></g></g>`); glow.push(`<g${d}><circle class="f f${k % 3}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(48 * Z * q)}" fill="url(#lg)"/></g>`); }
    else cut.push(`<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(8 * Z)}" ry="${r1(16 * Z)}"/>`, col(30, 0.5) + '/>');
  });
  const pane = (q, e = '') => { const [x0, y0, x1, y1] = box(q); return b(x0 - 3 * Z, y0 - 3 * Z, x1 - x0 + 6 * Z, y1 - y0 + 9 * Z, e); };
  plan.houses.forEach((h, i) => {
    if (!h) return; const own = w0.windows.map((w, k) => ({ ...w, k })).filter((w) => w.house === i).sort((x, y) => hash(`${h.name}:${x.k}`) - hash(`${h.name}:${y.k}`));
    own.forEach((w, k) => { if (seen(box(w.box))) (k < h.commits ? win : shut).push(pane(w.box, k < h.commits ? late(i, k) : '')); });
    let [x0, y0, x1, y1] = box(w0.boards.find((q) => q.house === i).box); if (x1 < 60 || x0 > p.w - 60) return; if (kind !== 'wide') { x0 = Math.max(x0, 14); x1 = Math.min(x1, p.w - 14); }
    const lf = S.lift?.[i] ? `<g style="${S.lift[i].css}">` : ''; const size = Math.min((y1 - y0) * (kind === 'b' ? 1.05 : 0.86), ((x1 - x0) * 0.9) / ems(h.name)); names.push(lf + `<text x="${r1((x0 + x1) / 2)}" y="${r1((y0 + y1) / 2 + size * 0.32)}" font-size="${r1(size)}" fill="${h.open ? '#ffdca6' : '#8d7a5c'}"${S.paint?.house === i ? ` style="${S.paint.css}"` : ''}>${esc(h.name)}</text>` + (S.shine?.has(i) ? `<text x="${r1((x0 + x1) / 2)}" y="${r1((y0 + y1) / 2 + size * 0.32)}" font-size="${r1(size)}" fill="#fffef4" stroke="#fff0b8" style="stroke:#ffe9a0;animation:shn 6s linear infinite;clip-path:inset(-10% -10% -10% 100%)">${esc(h.name)}</text>` : '') + (lf && '</g>'));
  });
  // the private houses: how many windows are lit is the sum of all of them, spread by chance, so no house tells anything
  const back = w0.back.map((w, k) => ({ ...w, k })).sort((x, y) => hash('b' + x.k) - hash('b' + y.k)), lit = Math.min(back.length, f.privateCommits); back.forEach((w, k) => { if (seen(box(w.box))) (k < lit ? win : shut).push(pane(w.box, k < lit ? late(-1, 8 + k) : '')); });
  const all = `x="0" y="0" width="${p.w}" height="${p.h}"`, g = (id, l, e = '') => (l.length ? `<g filter="url(#${u}${id})"${e}>${l.join('')}</g>` : ''), blur = (id, v) => `<filter id="${u}${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${r1(v * Z)}"/></filter>`;
  S.def('lg', '<radialGradient id="lg"><stop offset="0" stop-color="#ffc67a" stop-opacity=".55"/><stop offset=".35" stop-color="#ff9d45" stop-opacity=".2"/><stop offset="1" stop-color="#ff8a30" stop-opacity="0"/></radialGradient>');
  S.pic(`${kind}-off`, p.w, p.h); S.pic(`${kind}-on`, p.w, p.h); const [q0, q1, q2, q3] = p.posts; S.pic(`${kind}-posts`, q2 - q0, q3 - q1); S.pic('sky', W, 440); S.pic('moon', P.moon[2] - P.moon[0], P.moon[3] - P.moon[1]);
  S.def(u + 'm', `${blur('s', 34)}${blur('n', 9)}${blur('w', 2.5)}<mask id="${u}m" maskUnits="userSpaceOnUse" ${all}><g fill="#fff">${g('s', soft)}${g('n', near)}</g>${g('n', cut, ' fill="#000"')}${g('w', shut, ' fill="#000"')}${g('w', win, ' fill="#fff"')}</mask>`);
  // on a phone the camera stands elsewhere, so the far town and the sky are shifted a little
  const tf = kind === 'wide' ? tx : p.stacks[0].top[0] - w0.stacks[0].top[0] * Z, uf = kind === 'wide' ? ty : p.stacks[0].top[1] - w0.stacks[0].top[1] * Z, ts = kind === 'wide' ? tx : 343 - 841 * Z, us = kind === 'wide' ? ty : 192 - 163 * Z, off = { moon: [ts, us], cloud: [ts, us], sky: [ts, us], far: [tf, uf], air: [tf, uf], glow: [ts, us] };
  const L = (k) => { const [ox, oy] = off[k] || [tx, ty]; const l = layers[k]; const s = l.map((x) => (Array.isArray(x) ? x : [0, x])).sort((x, y) => x[0] - y[0]).map((x) => x[1]).join(''); return s ? `<g transform="translate(${r1(ox)} ${r1(oy)}) scale(${r3(Z)})">${s}</g>` : ''; };
  const snow = (s) => { if (!S.snow) return ''; S.pic(`${kind}-snow-${s}`, p.w, p.h); return `<use href="#i-${kind}-snow-${s}" opacity="${r3(S.snow)}"/>`; };
  const moonAt = `translate(${P.moon[0]} ${P.moon[1]})`, sky = kind === 'b' ? `<rect ${all} fill="#2b1216"/>` : `<rect ${all} fill="#3a1418"/><g transform="translate(${r1(ts)} ${r1(us)}) scale(${r3(Z)})"><use href="#i-sky"/>${S.nomoon ? '' : `<use href="#i-moon" transform="${S.bigmoon ? `translate(${r1((P.moon[2] + P.moon[0]) / 2)} ${r1((P.moon[3] + P.moon[1]) / 2 + 20)}) scale(${S.bigmoon}) translate(${r1((P.moon[0] - P.moon[2]) / 2)} ${r1((P.moon[1] - P.moon[3]) / 2)})` : moonAt}"/>`}</g>${L('moon')}${L('cloud')}${L('sky')}`;
  // a dream: houses that leave the ground. A copy of the house moves, the ground under it is dark
  let flying = ''; if (S.lift) { S.def(u + 'no', `<clipPath id="${u}no"><path clip-rule="evenodd" d="M-60 -60H1860V1200H-60Z${w0.near}" transform="translate(${r1(tx)} ${r1(ty)}) scale(${r3(Z)})"/></clipPath>`);
    for (const s of w0.shops) { const q = S.lift[s.house], [x0, , x1, y1] = box(s.box); if (!q || !seen([x0, 0, x1])) continue; const id = `${u}h${s.house}`, yb = y1 + 4 * Z; S.def(id, `<clipPath id="${id}"><rect x="${r1(x0 - 3)}" y="0" width="${r1(x1 - x0 + 6)}" height="${r1(yb)}"/></clipPath>`);
      flying += b(x0 - 2, yb - q.h * Z - 6, x1 - x0 + 4, q.h * Z + 6, ' fill="#080607"') + (q.under ? q.under(x0, x1, yb, Z) : '') + `<g style="${q.css}"><g clip-path="url(#${id})"><g clip-path="url(#${u}no)"><use href="#${u}s1"/><use href="#${u}s2"/></g></g></g>`; } }
  const D = (s) => (S.black && s ? `<g style="filter:brightness(.02)">${s}</g>` : s), deep = (s, v) => { if (!S.deep || !s) return s; S.css.set('dp' + v, `@keyframes dp${v}{0%,100%{transform:translateX(${-v}px)}50%{transform:translateX(${v}px)}}`); return `<g style="animation:dp${v} 24s ease-in-out infinite">${s}</g>`; };
  const over = (S.over || []).map((fn) => fn({ kind, p, Z, box, all, L })).join('');
  return `<svg ${all} viewBox="0 0 ${p.w} ${p.h}">${deep(sky, 7)}${D(`<g id="${u}s1"><use href="#i-${kind}-off"/>${snow('off')}</g>${deep(L('far'), 2)}`)}${S.black ? '' : L('air')}${S.black ? '' : `<g id="${u}s2" mask="url(#${u}m)"><use href="#i-${kind}-on"/>${snow('on')}</g>`}${flying}${kind === 'b' || S.black ? '' : L('glow')}${D(L('near'))}<g class="names">${names.join('')}</g>${D(L('walk') + `<use href="#i-${kind}-posts" x="${q0}" y="${q1}"/>`)}${S.black ? '' : glow.join('')}${D(L('road') + L('front'))}${S.black ? '' : L('top')}${over}</svg>`;
}
// what makes a browser work hard in every frame: the live profile does without
const HEAVY = /<filter|filter[:=]|mask=|mix-blend|<pattern/;
const STYLE = `.names{font-family:Georgia,'Times New Roman','Noto Serif',serif;font-weight:700;text-anchor:middle;paint-order:stroke}.names text{stroke:#0a0f10;stroke-width:1.5px}
.brass{font:700 29px Georgia,serif;fill:#e0a94e;stroke:#1a0f05;stroke-width:1.2px;paint-order:stroke}.ship{font-family:Georgia,serif;font-weight:700;letter-spacing:3px;fill:#e9b98a;opacity:.85}
.f{animation:f 5.3s linear infinite}.f1{animation-duration:6.7s;animation-delay:-2.1s}.f2{animation-duration:4.6s;animation-delay:-3.4s}@keyframes f{0%,100%{opacity:.75}12%{opacity:1}19%{opacity:.6}27%{opacity:.95}48%{opacity:.7}55%{opacity:1}71%{opacity:.82}78%{opacity:.55}86%{opacity:.98}}`;

// the same data as it was on an earlier day; what is not known about that day is left out
export function past(d, day) { const repos = d.repos.filter((r) => String(r.created_at || '').slice(0, 10) <= day || Object.keys(r.day_counts || {}).some((x) => x <= day)).map((r) => { const dc = Object.fromEntries(Object.entries(r.day_counts || {}).filter(([x]) => x <= day)), l = Object.keys(dc).sort().at(-1); return { ...r, day_counts: dc, days_since_push: l ? Math.round((Date.parse(day) - Date.parse(l)) / 864e5) : 400, pushed_at: l || r.created_at }; }); return { ...d, today: day, repos, calendar: d.calendar.filter((q) => q.date <= day), private_towers: [], streak_now: null }; }

export function draw(data, { phone = false, want, special, rehearsal, live = false, mark = false, phase = 'night' } = {}) {
  NOW.phase = phase;
  const S = new Sheet(phone), f = facts(data), plan = backlundPlan(data), at = Object.fromEntries(['moon', 'cloud', 'sky', 'far', 'air', 'glow', 'near', 'walk', 'road', 'front', 'top', 'ghost', 'tun'].map((k) => [k, []]));
  f.houses = plan.houses; f.age = plan.houses.map((h) => (h ? f.own.find((r) => r.name === h.name)?.days_since_push : null)); f.privateCommits = f.priv.reduce((s, r) => s + f.commits(r, 0, 30), 0);
  const pr = programme(f, { want, special }), keep = (k) => !live || !(NOT_LIVE.has(k) || (phone && NOT_PHONE.has(k))), always = pr.always.filter(keep), turns = live && !want ? pr.turns.filter((k) => (phone ? CALM_PHONE : CALM).has(k) && keep(k) && (phase === 'night' || !NIGHT_ONLY.has(k))) : pr.turns, list = [...always], on = new Set([...always, ...(want || [])]), train = { number: '' }; S.live = live;
  const fn = Object.assign({}, ...GROUPS), used = new Set(), run = (k) => fn[k]?.({ f, S, at, train, on, data });
  for (const k of ORDER) if (on.has(k)) run(k); for (const k of list) if (!ORDER.includes(k)) run(k);
  // the others take turns: each needs its own place, and something to say tonight
  if (live && !want) { const o = new Map(turns.map((k) => [k, rnd(f.today + ' turn ' + k)()])); turns.sort((x, y) => o.get(x) - o.get(y)); } // well mixed, so neighbours in the list do not come together
  turns.sort((x, y) => !!fn[y].first - !!fn[x].first); // what belongs to exactly this day goes first
  let left = live ? (phone ? 1 : 3) : phone ? 4 : 7; for (const k of turns) { if (!left && !want) break; const { go } = fn[k], pl = fn[k].place || [], place = typeof pl === 'function' ? pl(phone) : pl; if (place.some((p) => used.has(p))) continue; if (S.size() > (live ? 850_000 : 1_050_000)) break; const before = live && { at: Object.fromEntries(Object.entries(at).map(([q, l]) => [q, [...l]])), defs: new Map(S.defs), css: new Map(S.css) }, undo = () => { for (const q in at) at[q].splice(0, at[q].length, ...before.at[q]); S.defs = before.defs; S.css = before.css; }; const n0 = mark && Object.fromEntries(Object.entries(at).map(([q, l]) => [q, new Set(l)])); let ok; try { ok = go({ f, S, at, train, on, data, wanted: !!want }); } catch (e) { if (!live) throw e; console.warn(`Backlund: idea ${k} was left out: ${e.message}`); undo(); ok = false; } if (ok === false) continue; if (live && !mark && [...Object.entries(at).flatMap(([q, l]) => l.filter((x) => !before.at[q].includes(x)).map(String)), ...[...S.defs].filter(([q]) => !before.defs.has(q)).map((x) => x[1]), ...[...S.css].filter(([q]) => !before.css.has(q)).map((x) => x[1])].some((x) => HEAVY.test(x))) { undo(); continue; } if (mark) for (const q in at) at[q] = at[q].map((x) => (n0[q].has(x) ? x : Array.isArray(x) ? [x[0], `<g data-k="${k}">${x[1]}</g>`] : `<g data-k="${k}">${x}</g>`)); place.forEach((p) => used.add(p)); list.push(k); left--; }
  S.pic('tun-back', W, STRIP); S.pic('tun-wall', W, STRIP);
  const strip = `<use href="#i-tun-back"/>${at.ghost.join('')}${at.tun.join('')}<use href="#i-tun-wall"/>`; let w, h, body;
  const street = live ? liveStreet : fullStreet, both = (f1, p1, on1, at1) => (!phone ? street('wide', S, f1, p1, on1, at1) : street('a', S, f1, p1, on1, at1) + `<g transform="translate(0 ${P.a.h + 12}) scale(${r3(P.a.w / P.b.w)})">${street('b', S, f1, p1, on1, at1)}</g>`);
  const then = (day, tag) => { const d2 = past(data, day), f2 = facts(d2), p2 = backlundPlan(d2), a2 = Object.fromEntries(Object.keys(at).map((k) => [k, []])), saved = { ...S }; f2.houses = p2.houses; f2.age = p2.houses.map((x) => (x ? f2.own.find((r) => r.name === x.name)?.days_since_push : null)); f2.privateCommits = 0; Object.assign(S, { tag, over: null, black: false, deep: false, lift: null, snow: 0, nomoon: false, shine: null }); const s = both(f2, p2, new Set(), a2); for (const k of ['tag', 'over', 'black', 'deep', 'lift', 'snow', 'nomoon', 'shine']) S[k] = saved[k]; return s; };
  if (!phone) { w = W; h = H + STRIP; body = both(f, plan, on, at) + `<svg y="${H}" width="${W}" height="${STRIP}" viewBox="0 0 ${W} ${STRIP}">${strip}</svg>`; }
  else { const k = P.a.w / P.b.w, hb = r1(P.b.h * k), hs = 262; w = P.a.w; h = P.a.h + 12 + hb + hs; body = `<rect width="${w}" height="${h}" fill="#0b0e11"/>` + both(f, plan, on, at) + `<svg y="${P.a.h + 12 + hb}" width="${w}" height="${hs}" viewBox="488 0 840 ${STRIP}">${strip}</svg>`; }
  if (S.toy && !phone) { S.pic('toytab', W, H); body = `<use href="#i-toytab"/><svg x="180" y="90" width="1440" height="880" viewBox="0 0 ${W} ${H}">${both(f, plan, on, at)}</svg><svg y="${H}" width="${W}" height="${STRIP}" viewBox="0 0 ${W} ${STRIP}">${strip}</svg>`; }
  for (const fn of S.wraps || []) body = fn(body, { w, h, H: phone ? h - 262 : H, strip: `<svg y="${H}" width="${W}" height="${STRIP}" viewBox="0 0 ${W} ${STRIP}">${strip}</svg>`, then, street: () => both(f, plan, on, at) });
  if (S.slow) body = body.replace(/(animation:\w+ )([\d.]+)s/g, (_, a, v) => a + r1(v * S.slow) + 's').replace(/ (-?[\d.]+)s infinite/g, (_, v) => ` ${r1(v * S.slow)}s infinite`);
  if (S.glitch) { S.def('gl', '<filter id="gl" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix in="SourceGraphic" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="r"/><feOffset in="r" dx="14" result="r2"/><feColorMatrix in="SourceGraphic" values="0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0" result="c"/><feOffset in="c" dx="-9" result="c2"/><feBlend in="r2" in2="c2" mode="screen"/></filter>'); S.css.set('glx', '@keyframes glx{0%,57.9%{transform:none;filter:none}58%,59.4%{transform:translateX(16px);filter:url(#gl)}59.5%,60.9%{transform:translateX(-10px);filter:url(#gl)}61%,62.2%{transform:translateX(5px);filter:url(#gl)}62.3%,100%{transform:none;filter:none}}'); body = `<g style="animation:glx ${S.glitch}s steps(1) infinite">${body}</g>`; }
  if (live) body = body.replace(/rx="([\d.]+)" ry="([\d.]+)" fill="#\w+"( opacity="[^"]*")? filter="url\(#sb\)"/g, (_, x, y, o = '') => `rx="${r1(x * 1.6)}" ry="${r1(y * 1.7)}" fill="url(#sb)"${o}`); // small puffs of steam: a soft round colour instead of a blur
  if (rehearsal) body += `<g transform="translate(${w / 2} 34)"><rect x="${-r1(90 + rehearsal.length * 6.3)}" y="-24" width="${r1(180 + rehearsal.length * 12.6)}" height="44" rx="4" fill="#0c1314" stroke="#c08a45" stroke-width="2"/><text y="7" text-anchor="middle" font-size="22" class="brass" style="font-size:22px">Rehearsal: ${esc(rehearsal)}</text></g>`;
  const words = `${{ night: 'Backlund at night under a crimson moon', morning: 'Backlund in the light of the morning', afternoon: 'Backlund on a bright afternoon', evening: 'Backlund at sunset' }[phase]}: the public repositories of ${data.username} as shops on a wet Victorian street, with a steam train behind the arches below`;
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${r1(h)}" width="${w}" height="${r1(h)}" role="img" aria-labelledby="t"><title id="t">${esc(words)}</title><style>${STYLE}${[...S.css.values()].join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><defs>${[...S.defs.values()].join('')}</defs>${body}</svg>`, list, facts: f };
}
