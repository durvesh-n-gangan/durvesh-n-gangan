// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Group 1: the street starts to move. Each idea is one function; "at" has the lists it may add to:
// moon, sky (behind the town), far (on the far roofs), air (before the far town), walk (pavement), road, front, tun (behind the arches)
import { r1, r3, esc, hash, rnd, clamp, moonAge, FIG, P, NOW, webp, shadow } from './kit.mjs';
// by day the sun takes the place of the moon: where its light stands in the sky, its colour, how strong (idea 2)
const SUN = { morning: [110, 330, 620, '#ffd9a0', 0.55], afternoon: [1560, 40, 560, '#fff6de', 0.5], evening: [270, 330, 720, '#ff9a48', 0.6] };
const W = 1800, POTS = [[0, 1], [2, 3], [4], [5, 6], [7, 8]], ROOF = [[258, 512], [640, 213], [938, 353], [1200, 506], [1480, 433]], WALK = 890, DRIVE = [952, 974];
const lampX = (k) => P.wide.lamps[k].flame[0];
const warm = (S) => S.def('warm', '<radialGradient id="warm"><stop offset="0" stop-color="#ffc67a" stop-opacity=".6"/><stop offset=".35" stop-color="#ff9d45" stop-opacity=".2"/><stop offset="1" stop-color="#ff8a30" stop-opacity="0"/></radialGradient>');
// The board under the iron arm belongs to the repo, so it moves with it. A repo without a picture of its own gets its first letter in gold.
const BOARDS = ['Floating-Timer', 'Everyday-Object-Catalog', 'AWS_Route53_Clone', 'AIFlow', 'guarded-nl2sql'], PAINT = ['#4a2f1a', '#5a1c1c', '#1c2f4a', '#1c4034', '#3a2350'];
const board = (S, name, y, s) => { const k = BOARDS.indexOf(name), fig = S.fig('sign', 0, y, { s, from: Math.max(0, k), to: Math.max(0, k) + 1 }); if (k >= 0) return fig; const letter = (name.match(/[\p{L}\p{N}]/u)?.[0] || '?').toUpperCase();
  return `${fig}<g transform="translate(0 ${r1(y)}) scale(${r3(s)}) translate(${-FIG.sign.mid} ${-FIG.sign.foot})"><rect x="11.6" y="11.3" width="20.6" height="19" fill="${PAINT[hash(name) % PAINT.length]}"/><text x="21.9" y="26.6" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="16.5" fill="#e0b75c">${esc(letter)}</text></g>`; };
export const group1 = {
  1: ({ f, S, at, on }) => { // smoke: more coding days, more chimneys
    const k = Math.min(4, Math.ceil((f.codingDays * 4) / 7));
    [0, 3, 1, 2].slice(0, k).forEach((i, j) => { const { top: [x, y] } = P.wide.stacks[i]; at.air.push(S.fig('smoke', x, y + 6, { s: 1.75 + 0.12 * j, flip: on.has(15) && f.week < f.lastWeek, dur: 3.1 + 0.35 * j, delay: -j * 0.9, o: 0.95 })); });
  },
  2: ({ f, S, at }) => { // clouds; a streak of 7 days makes the moon deeper red
    S.pic('clouds', 3600, 440);
    at.cloud.push(S.go('<use href="#i-clouds"/><use href="#i-clouds" x="3600"/>', 0, -3600, 420, -(f.seed.slice(-2) * 11), -300));
    const [x0, y0, x1, y1] = P.moon, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, deep = f.streak >= 7;
    if (NOW.phase !== 'night') { const [x, y, r, c, o] = SUN[NOW.phase], k = deep ? Math.min(1, o * 1.6) : o; S.def('sg', `<radialGradient id="sg"><stop offset="0" stop-color="${c}" stop-opacity="${r1(k * 10) / 10}"/><stop offset=".45" stop-color="${c}" stop-opacity="${r1(k * 4) / 10}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`); at.cloud.push(S.play(`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r1(r * 0.55)}" fill="url(#sg)"/>`, [[0, 'opacity:.6'], [50, 'opacity:1'], [100, 'opacity:.6']], 13, { ease: 'ease-in-out' }));
      if (!f.on(0)) { const g = { morning: '#8d8a8c', afternoon: '#828d99', evening: '#54424e' }[NOW.phase]; S.def('ov', `<linearGradient id="ov" x2="0" y2="1"><stop offset="0" stop-color="${g}" stop-opacity=".8"/><stop offset=".55" stop-color="${g}" stop-opacity=".6"/><stop offset="1" stop-color="${g}" stop-opacity=".15"/></linearGradient>`); at.cloud.push('<rect x="-60" width="1920" height="440" fill="url(#ov)"/>'); } // no contribution yet today: it rains or snows hard, so the sky is grey
      return; }
    S.def('mg', `<radialGradient id="mg"><stop offset=".3" stop-color="${deep ? '#ff2a14' : '#ff5a3c'}" stop-opacity="${deep ? 0.55 : 0.3}"/><stop offset="1" stop-color="#ff3a28" stop-opacity="0"/></radialGradient>`);
    if (deep) at.moon.push(`<circle cx="${cx}" cy="${cy}" r="101" fill="#c80d06" opacity=".38"/>`);
    at.cloud.push(S.play(`<circle cx="${cx}" cy="${cy}" r="${deep ? 270 : 215}" fill="url(#mg)"/>`, [[0, 'opacity:.35'], [50, 'opacity:1'], [100, 'opacity:.35']], 13, { ease: 'ease-in-out' }));
    S.def('mr', '<radialGradient id="mr"><stop offset="0" stop-color="#ff4a30" stop-opacity=".22"/><stop offset="1" stop-color="#ff4a30" stop-opacity="0"/></radialGradient>');
    at.glow.push(S.play(`<ellipse cx="841" cy="330" rx="860" ry="330" fill="url(#mr)"/>`, [[0, 'opacity:.1'], [50, `opacity:${deep ? 1 : 0.7}`], [100, 'opacity:.1']], 13, { ease: 'ease-in-out' }));
  },
  3: ({ f, S, at }) => { // airship with the best streak of the year
    const a = FIG.airship, t = `<text x="${a.mid - 6}" y="50" font-size="27" text-anchor="middle" class="ship"${NOW.phase === 'morning' || NOW.phase === 'afternoon' ? ' style="fill:#5a1614"' : ''}>${f.best} DAY${f.best === 1 ? '' : 'S'}</text>`;
    at.sky.push(`<g transform="translate(0 168)">${S.go(S.play(S.fig('airship', 0, 0, { s: 0.62, dur: 0, extra: t }), [[0, 'transform:translateY(-5px)'], [50, 'transform:translateY(5px)'], [100, 'transform:translateY(-5px)']], 9, { ease: 'ease-in-out' }), -160, W + 160, 150, -48, 1070)}</g>`);
  },
  4: ({ f, S, at }) => { // crows round the towers; one lands on the last pushed repo
    const crow = (r, d, s) => S.play(S.play(S.play(S.fig('crow', 0, FIG.crow.foot - 12, { s: 1, dur: 0.62 + s * 0.1, to: 6, delay: -s }), [[0, 'transform:scaleX(1)'], [49.9, 'transform:scaleX(1)'], [50, 'transform:scaleX(-1)'], [99.9, 'transform:scaleX(-1)'], [100, 'transform:scaleX(1)']], d, { delay: -s * 4 }), [[0, 'transform:translateY(0)'], [25, `transform:translateY(${-r * 0.22}px)`], [50, 'transform:translateY(0)'], [75, `transform:translateY(${r * 0.22}px)`], [100, 'transform:translateY(0)']], d, { delay: -s * 4 }), [[0, `transform:translateX(${-r}px)`], [50, `transform:translateX(${r}px)`], [100, `transform:translateX(${-r}px)`]], d, { delay: -s * 4, ease: 'ease-in-out' });
    [[575, 95, 150, 15, 1.1], [600, 140, 110, 11, 1.7], [540, 60, 190, 19, 0.4]].forEach(([x, y, r, d, s]) => at.air.push(`<g transform="translate(${x} ${y})">${crow(r, d, s)}</g>`));
    const h = f.houses.findIndex((q) => q && f.last && q.name === f.last.name); if (h < 0) return;
    const [x, y] = ROOF[h], T = 40, fx = 575 - x, fy = 95 - y;
    at.near.push(`<g transform="translate(${x} ${y})">` +
      S.play(S.fig('crow', 0, FIG.crow.foot - 12, { s: 1.25, to: 6, dur: 0.5, flip: fx > 0 }), [[0, `transform:translate(${fx}px,${fy}px);opacity:0`], [3, `transform:translate(${fx}px,${fy}px);opacity:1`], [16, 'transform:translate(0,-12px);opacity:1'], [16.1, 'transform:translate(0,-12px);opacity:0'], [100, 'opacity:0']], T, { ease: 'ease-in-out', attr: ' opacity="0"' }) +
      S.play(S.fig('crow', 0, FIG.crow.foot - FIG.crow.foot + 1, { s: 1.35, from: 6, to: 7, flip: fx > 0 }).replace(/translate\((\S+) (\S+)\)(?="|>)/, (m, a) => `translate(${a} ${-FIG.crow.h + 5})`), [[0, 'opacity:0'], [16, 'opacity:0'], [16.1, 'opacity:1'], [94, 'opacity:1'], [97, 'opacity:0'], [100, 'opacity:0']], T) + '</g>');
  },
  5: ({ f, S, at }) => { // fog: longer without coding, thicker
    S.pic('fog', 1800, 230); const o = clamp(0.16 + f.since * 0.075, 0.16, 0.9), fog = (y, d, k, s) => S.live ? `<g transform="translate(0 ${y})">${S.go([0, 1800].map((x) => `<use href="#i-fog" x="${x}" opacity="${r1(k * 100) / 100}"/>`).join(''), 0, -1800, d, -s, -200)}</g>` : `<g opacity="${r1(k * 100) / 100}" transform="translate(0 ${y})">${S.go('<use href="#i-fog"/><use href="#i-fog" x="1800"/>', 0, -1800, d, -s, -200)}</g>`;
    at.walk.push(fog(760, 130, o, 20)); at.front.push(fog(850, 90, o * 0.75, 50)); if (f.since > 4) at.near.push(fog(560, 160, (o - 0.4) * 0.9, 90));
  },
  6: ({ f, S, at, on }) => { // rain until the first contribution of the day (snow in winter, idea 43)
    if (f.on(0) || (f.winter && on.has(43))) return;
    const r = rnd('rain' + f.seed), lines = (k, len, w, o) => { let p = ''; for (let i = 0; i < k; i++) { const x = r() * 640, y = r() * 480; p += `M${r1(x)} ${r1(y)}l${r1(-len * 0.12)} ${len}`; } return NOW.phase === 'night' ? `<path d="${p}" stroke="#b9c6cf" stroke-width="${w}" stroke-opacity="${o}" fill="none"/>` : `<path d="${p}" stroke="#f1f5f9" stroke-width="${r1(w * 1.25)}" stroke-opacity="${r1(o * 20) / 10 > 0.7 ? 0.7 : r1(o * 20) / 10}" fill="none"/>`; };
    S.style('rain', '@keyframes rain{to{transform:translate(-58px,480px)}}');
    [[70, 26, 1, 0.3, 0.75], [38, 44, 1.6, 0.34, 0.5]].forEach(([k, l, w, o, d], j) => { if (S.live) { at.front.push(S.fall('rf' + j, lines(k, l, w, o), 640, 480, -58, d)); return; } S.def('rn' + j, `<pattern id="rn${j}" width="640" height="480" patternUnits="userSpaceOnUse">${lines(k, l, w, o)}</pattern>`); at.front.push(`<rect x="-60" y="-480" width="${W + 160}" height="1580" fill="url(#rn${j})" style="animation:rain ${d}s linear infinite"/>`); });
    at.front.push(rings(S, r, 22, 925, 1088, 1));
    S.style('shake', '@keyframes shake{0%,100%{transform:none;opacity:.5}35%{transform:translateY(4px) scaleX(1.12);opacity:.9}70%{transform:translateY(-3px) scaleX(.9);opacity:.4}}');
    warm(S); P.wide.lamps.forEach((l, k) => f.on(5 - k) && at.road.push(`<g transform="translate(${l.flame[0]} 1020)"><ellipse rx="34" ry="62" fill="url(#warm)" style="animation:shake ${1.1 + k * 0.17}s ease-in-out infinite"/></g>`));
  },
  7: ({ f, S, at }) => { // one carriage for each contribution today, up to 4
    if (S.jam) return; const k = Math.min(S.phone ? 2 : 4, f.on(0)), L = 260, pace = S.pace || 1, lefts = S.leftShare != null ? Math.round(k * S.leftShare) : k >> 1, n = [0, 0]; // ideas 57 and 58: sides and speed
    for (let i = 0; i < k; i++) { const left = i >= k - lefts, j = n[+left]++, y = DRIVE[left ? 0 : 1], s = left ? 0.95 : 1.06, d = (left ? 37 : 31) * pace, c = S.fig(i % 3 === 1 ? 'cabg' : 'cab', 0, y, { s, dur: 0.86, flip: left, delay: -i * 0.2 });
      at.road.push(S.go(S.wet(c, y - 2) + shade(S, 10, y - 3, 105) + c, left ? W + L : -L, left ? -L : W + L, d, -d * ((left ? 0.3 : 0.12) + j * 0.22), left ? [1330, 480, 1700, 900][j] : [250, 1500, 1150, -400][j])); }
  },
  8: ({ f, S, at }) => { // the busier the week, the busier the street
    const k = Math.round(clamp(f.week / 11, 0, S.phone ? 6 : 10)), r = rnd('walk' + f.seed), who = ['gent', 'lady', 'worker'];
    for (let i = 0; i < k; i++) { const left = r() < 0.5, y = WALK - 4 + (i % 3) * 5, d = 52 + r() * 22, c = S.fig(who[i % 3], 0, y, { s: 0.98 + 0.03 * (i % 3), dur: 1.05 + 0.1 * (i % 3), flip: left, delay: -r() });
      at.walk.push([y, S.go(shade(S, 0, y, 14) + c, left ? W + 60 : -60, left ? -60 : W + 60, d, -r() * d, 90 + ((i * 397) % 1620))]); }
  },
  9: ({ f, S, at }) => { // the lamplighter comes to the lamp of today
    if (!f.on(0)) return; const x = lampX(5) - 20, y = WALK + 9, T = 46, a = S.fig('lamper', 0, y, { to: 8, dur: 1.1 }), b = S.fig('lamper', 0, y, { from: 8, to: 9 }), back = S.fig('lamper', 0, y, { to: 8, dur: 1.1, flip: true }), X = (q) => `transform:translateX(${q}px)`;
    at.walk.push([y, S.play(a, [[0, X(x - 640) + ';opacity:1'], [35, X(x) + ';opacity:1'], [35.1, X(x) + ';opacity:0'], [100, X(x) + ';opacity:0']], T, { attr: ` transform="translate(${r1(x)} 0)" opacity="0"` }) +
      S.play(b, [[0, X(x) + ';opacity:0'], [35, X(x) + ';opacity:0'], [35.1, X(x) + ';opacity:1'], [48, X(x) + ';opacity:1'], [48.1, X(x) + ';opacity:0'], [100, X(x) + ';opacity:0']], T, { attr: ` transform="translate(${r1(x)} 0)"` }) +
      S.play(back, [[0, X(x) + ';opacity:0'], [48, X(x) + ';opacity:0'], [48.1, X(x) + ';opacity:1'], [66, X(x + 330) + ';opacity:1'], [66.1, X(x + 330) + ';opacity:0'], [100, X(x) + ';opacity:0']], T, { attr: ' opacity="0"' }).replace(/scale\(-1 1\)/, 'scale(1 1)')]);
    warm(S); at.front.push(S.play(`<circle cx="${lampX(5)}" cy="${P.wide.lamps[5].flame[1]}" r="95" fill="url(#warm)"/>`, [[0, 'opacity:0'], [40, 'opacity:0'], [43, 'opacity:1'], [60, 'opacity:.3'], [90, 'opacity:0'], [100, 'opacity:0']], T, { attr: ' opacity="0"' }));
  },
  10: ({ f, S, at }) => { // the detective: stops under a lamp, lifts his hat, walks on
    const lit = [1, 2, 3, 4].filter((k) => f.on(5 - k)), k = lit.length ? lit[f.seed.slice(-2) % lit.length] : 3, x = lampX(k) + 26, y = WALK + 6, T = 74, X = (q) => `transform:translateX(${r1(q)}px)`, go = S.fig('det', 0, y, { to: 8, dur: 1.25 }), P1 = 34, P2 = 48;
    const still = (a, show) => S.play(S.fig('det', 0, y, { from: a, to: a + 1 }), show, T, { attr: ` transform="translate(${r1(x)} 0)"${a === 8 ? '' : ' opacity="0"'}` }), O = (w) => { const s = [[0, X(x) + ';opacity:0']]; for (const [p, q] of w) s.push([p, X(x) + ';opacity:0'], [p + 0.05, X(x) + ';opacity:1'], [q, X(x) + ';opacity:1'], [q + 0.05, X(x) + ';opacity:0']); s.push([100, X(x) + ';opacity:0']); return s; };
    at.walk.push([y, S.play(go, [[0, X(-60) + ';opacity:1'], [P1, X(x) + ';opacity:1'], [P1 + 0.05, X(x) + ';opacity:0'], [P2, X(x) + ';opacity:0'], [P2 + 0.05, X(x) + ';opacity:1'], [100, X(W + 60 + (x - W / 2) * 0) + ';opacity:1']], T, { attr: ' opacity="0"', delay: -12 }).replace('infinite', 'infinite') + [still(8, O([[P1, 38], [45, P2]])), still(9, O([[38.05, 39.5], [43.5, 44.95]])), still(10, O([[39.55, 43.45]]))].map((s) => s.replace(/ 0s infinite/, ' -12s infinite')).join('')]);
  },
  11: ({ f, S, at }) => { // hanging signs, and smoke only from the shops of this week
    S.style('sway', '@keyframes sway{0%,100%{transform:rotate(-3.5deg)}50%{transform:rotate(4deg)}}');
    f.houses.forEach((h, i) => { if (!h) return; const b = P.wide.boards.find((q) => q.house === i).box, x = b[2] - 30, y = 712, s = 1.25;
      at.near.push(`<g transform="translate(${r1(x)} ${y})">${S.fig('sign', 0, FIG.sign.foot * 0, { s, from: 5, to: 6 })}<g transform="translate(0 ${r1(-0.5 * FIG.sign.px * s)})"><g style="animation:sway ${3.2 + i * 0.45}s ease-in-out -${i}s infinite">${board(S, h.name, 0.5 * FIG.sign.px * s, s)}</g></g></g>`);
      if (h.open) POTS[i].forEach((p, j) => { const [px, py] = P.wide.pots[p]; at.near.push(S.live ? S.fig('smokel', px, py + 2, { s: 0.5, dur: 3.6 + j, delay: -i - j, o: 0.5 }) : `<g style="filter:brightness(2.6) saturate(.35)">${S.fig('smoke', px, py + 2, { s: 0.5, dur: 3.6 + j, delay: -i - j, o: 0.5 })}</g>`); }); });
  },
  29: ({ f, S, at }) => { // the shape of tonight's real moon
    if (NOW.phase !== 'night') return;
    const a = moonAge(f.today), [x0, y0, x1, y1] = P.moon, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = 102, k = Math.cos(2 * Math.PI * a), lit = (1 - k) / 2, grow = a < 0.5;
    if (!f.on(0)) at.moon.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="#5b3a3c" opacity=".5"/>`);
    if (lit > 0.985) return; S.def('mb', `${S.live ? '' : '<filter id="mb"><feGaussianBlur stdDeviation="4"/></filter>'}<clipPath id="mc"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath>`);
    const sx = grow ? 0 : 1, bulge = grow ? (k > 0 ? 0 : 1) : k > 0 ? 1 : 0; // dark side: left while growing, right after full moon
    at.moon.push(`<g clip-path="url(#mc)"><path ${S.live ? 'stroke="#2a0c10" stroke-width="7" stroke-opacity=".3" fill-opacity=".9"' : 'filter="url(#mb)" opacity=".9"'} fill="#2a0c10" d="M${cx} ${cy - R - 6}A${R + 6} ${R + 6} 0 0 ${sx} ${cx} ${cy + R + 6}A${r1(Math.abs(k) * R + 0.1)} ${R + 6} 0 0 ${bulge} ${cx} ${cy - R - 6}Z"/></g>`);
  },
  62: ({ f, S, at }) => { // no contribution yet today: the cab horse sleeps
    if (f.on(0)) return; const y = DRIVE[0], c = S.fig('sleep', 0, y, { dur: 5.2 });
    at.road.push(`<g transform="translate(1120 0)">${S.wet(c, y - 2)}${shade(S, 10, y - 3, 105)}${c}${S.play(`<ellipse cx="152" cy="${y - 66}" rx="17" ry="7" fill="#cfd4d8" opacity=".5" filter="url(#sb)"/>`, [[0, 'transform:none;opacity:0'], [20, 'opacity:.8'], [70, 'transform:translate(26px,-8px);opacity:0'], [100, 'opacity:0']], 4.3)}</g>`);
    S.def('sb', S.live ? '<radialGradient id="sb"><stop offset="0" stop-color="#cfd4d8"/><stop offset="1" stop-color="#cfd4d8" stop-opacity="0"/></radialGradient>' : '<filter id="sb" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>');
  },
  15: () => {}, 163: () => {}, 553: () => {}, // both live in the lights themselves (city.mjs)
  164: ({ f, S, at }) => { // thirty lamps on the factory roofs, today on the right
    let cord = '', out = ''; for (let k = 0; k < 30; k++) { const a = k < 18, u = a ? k / 17 : (k - 18) / 11, x = a ? 962 + u * 270 : 1318 + u * 176, y = (a ? 312 : 326) + 9 * Math.sin(Math.PI * ((u * (a ? 3 : 2)) % 1)); cord += `${k === 0 || k === 18 ? 'M' : 'L'}${r1(x)} ${r1(y)}`; const on = f.on(29 - k); out += on ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="6" fill="#ffb861" opacity=".28"/><circle cx="${r1(x)}" cy="${r1(y)}" r="2.3" fill="#ffe0a8"/>` : `<circle cx="${r1(x)}" cy="${r1(y)}" r="1.6" fill="#3b2a26"/>`; }
    at.far.push(S.play(`<path d="${cord}" fill="none" stroke="#120c0d" stroke-width="1"/>${out}`, [[0, 'transform:translateY(-1px)'], [50, 'transform:translateY(1.4px)'], [100, 'transform:translateY(-1px)']], 4.6, { ease: 'ease-in-out' }));
  },
  165: ({ f, S, at }) => { // one light for each day of the year
    S.style('tw', '@keyframes tw{0%,100%{opacity:1}50%{opacity:.45}}'); const g = [[], [], []];
    P.wide.days.forEach(([x, y], k) => { const l = f.level(f.on(365 - k)); if (l) g[k % 3].push(`<circle cx="${x}" cy="${y}" r="${[0, 1.5, 1.9, 2.4, 3][l]}" opacity="${[0, 0.6, 0.75, 0.9, 1][l]}"/>`); });
    at.far.push(...g.map((q, i) => (q.length ? `<g fill="#ffc98a" style="animation:tw ${4 + i * 1.7}s ease-in-out -${i}s infinite">${q.join('')}</g>` : '')));
  },
  871: ({ f, S, at, train }) => { // the underground steam train: only if you coded this week
    const cars = Math.min(8, f.weekPublic.length + f.weekPrivate.length); if (!f.week || !cars) return;
    const y = 190.8, e = FIG.engine, step = 386, half = 172, L = half + 12 + cars * step, stop = 1010 + 0, v = 300, in_ = (stop + half) / v + 1.6, hold = 5, out = (W - stop + L) / v + 2.2, rest = 13 + (train.goodsTime || 0), T = in_ + hold + out + rest, p = (s) => r1((s / T) * 1000) / 10, X = (q) => `transform:translateX(${r1(q)}px)`;
    const win = (k, i) => 0, carts = Array.from({ length: cars }, (_, k) => `<g transform="translate(${-half - 12 - step * (k + 0.5)} 0)">${S.fig(train.classes ? 'wagc' : 'wagon', 0, y, train.classes ? { from: train.classes[k] ?? 2, to: (train.classes[k] ?? 2) + 1 } : { from: k % 3, to: (k % 3) + 1 })}${k === Math.min(1, cars - 1) && train.reader ? train.reader : ''}</g>`), wagons = '\u0001';
    S.pic('puff', 1800, 230); warm(S);
    const steam = `<g opacity=".85">${S.go(`<use href="#i-puff" transform="translate(-1240 8) scale(.78 .42)"/>`, 40, -40, 6)}</g>`;
    const body = `<ellipse cx="${half + 130}" cy="120" rx="330" ry="150" fill="url(#warm)"/>${wagons}${S.fig('engine', 0, y, { dur: 0.62 })}${train.number}${steam}${S.play(`<ellipse cx="108" cy="30" rx="34" ry="17" fill="#c9c3bb" opacity=".8" filter="url(#sb)"/>`, [[0, 'transform:none;opacity:.9'], [100, 'transform:translate(-120px,-6px) scale(2.1);opacity:0']], 0.9)}`;
    S.def('sb', S.live ? '<radialGradient id="sb"><stop offset="0" stop-color="#cfd4d8"/><stop offset="1" stop-color="#cfd4d8" stop-opacity="0"/></radialGradient>' : '<filter id="sb" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>');
    const k = S.id('t'); S.css.set(k, `@keyframes ${k}{0%{${X(-half - 60)};animation-timing-function:cubic-bezier(.25,.55,.45,1)}${p(in_)}%{${X(stop)}}${p(in_ + hold)}%{${X(stop)};animation-timing-function:cubic-bezier(.5,0,.8,.6)}${p(in_ + hold + out)}%,100%{${X(W + L)}}}`);
    Object.assign(train, { T, in_, hold, out, p, k, L, cars: carts, extra: '', at: (i) => -half - 12 - step * (i + 0.5), make: (l) => `<g transform="translate(${stop} 0)" style="animation:${k} ${r1(T)}s infinite">${body.replace('\u0001', () => l.join(''))}${train.extra}</g>` }); at.tun.push(train.svg = train.make(carts));
    if (train.goods) { const t0 = in_ + hold + out + 6, end = t0 + train.goodsTime, len = 300 + train.goods * 236, g = S.fig('engine', 0, y, { dur: 1 }) + Array.from({ length: train.goods }, (_, q) => S.fig('cwag', -290 - q * 236, y, {})).join(''); at.tun.push(S.play(S.live ? g : `<g style="filter:saturate(.8) brightness(1.05)">${g}</g>`, [[0, X(-200) + ';opacity:0'], [p(t0) - 0.1, X(-200) + ';opacity:0'], [p(t0), X(-200) + ';opacity:1'], [Math.min(99.9, p(end)), X(W + len) + ';opacity:1'], [100, X(W + len) + ';opacity:0']], T, { attr: ' opacity="0"' })); }
  },
  872: ({ f, train }) => { train.number = `<g transform="translate(${r1(145 - FIG.engine.mid)} ${r1(190.8 - FIG.engine.foot)})"><text x="0" y="93" font-size="29" text-anchor="middle" class="brass">${f.week}</text></g>`; },
  873: ({ f, S, at }) => { // repos of last week that you have not touched this week
    for (let k = 0; k < Math.min(4, f.left); k++) at.tun.unshift(S.fig('wait', [838, 936, 1152, 1210][k], 144, { from: k * 2, to: k * 2 + 2, dur: 5 + k, delay: -k * 1.3 }));
  },
  874: ({ f, S, at, train }) => { // the closed station, seen only in the light of the train
    if (!f.forgotten || !train.T) return; S.pic('tun-ghost', 224, 220); const a = train.p(1.0), b = train.p(train.in_ + 1), o = 'opacity:0';
    at.ghost.push(`<g transform="translate(228 0)">${S.play('<use href="#i-tun-ghost"/>', [[0, o], [r1(a * 0.5), 'opacity:1'], [b, 'opacity:1'], [r1(b + 0.5), o], [train.p(train.in_ + train.hold + 1), o], [train.p(train.in_ + train.hold + 2), 'opacity:1'], [train.p(train.in_ + train.hold + train.out), 'opacity:1'], [r1(train.p(train.in_ + train.hold + train.out) + 9), o], [100, o]], train.T, { attr: ' opacity="0"' })}</g>`);
  },
  875: ({ f, S, at, train }) => { // heavy repos shake the road when the train passes
    const mb = f.weekPublic.reduce((s, r) => s + (r.size_kb || r.kb || 0), 0) / 1024; if (!train.T || !mb) return; const k = clamp(Math.log10(mb + 1), 0.3, 2.5), r = rnd('shake');
    at.road.push(S.play(rings(S, r, Math.round(6 + k * 6), 940, 1088, 0.8 + k * 0.4), [[0, 'opacity:1'], [train.p(train.in_), 'opacity:1'], [train.p(train.in_ + 0.5), 'opacity:0'], [train.p(train.in_ + train.hold), 'opacity:0'], [train.p(train.in_ + train.hold + 1), 'opacity:1'], [train.p(train.in_ + train.hold + train.out), 'opacity:1'], [r1(Math.min(99, train.p(train.in_ + train.hold + train.out) + 2) * 10) / 10, 'opacity:0'], [100, 'opacity:0']], train.T, { attr: ' opacity="0"' }));
  },
  876: ({ f, S, train }) => { // the passenger with two names
    if (!f.weekPublic.length || !f.weekPrivate.length) return; S.def('rc', '<clipPath id="rc"><rect x="70" y="71" width="40" height="38"/></clipPath>');
    const y = 118, a = (k, show) => S.play(S.fig('reader', 90, y, { s: 0.86, from: k, to: k + 1 }), show, 8, { attr: k ? ' opacity="0"' : '' });
    train.reader = `<g clip-path="url(#rc)">${a(0, [[0, 'opacity:1'], [70, 'opacity:1'], [70.1, 'opacity:0'], [88, 'opacity:0'], [88.1, 'opacity:1'], [100, 'opacity:1']])}${a(1, [[0, 'opacity:0'], [70, 'opacity:0'], [70.1, 'opacity:1'], [88, 'opacity:1'], [88.1, 'opacity:0'], [100, 'opacity:0']])}</g>`;
  },
};
const shade = shadow;
export const rings = (S, r, k, y0, y1, s) => { S.style('ring', '@keyframes ring{from{transform:scale(.1);opacity:.75}to{transform:scale(1);opacity:0}}'); let o = ''; for (let i = 0; i < k; i++) { const y = y0 + r() * (y1 - y0), q = (0.6 + (y - y0) / (y1 - y0)) * s; o += `<g transform="translate(${r1(20 + r() * 1760)} ${r1(y)})"><ellipse rx="${r1(19 * q)}" ry="${r1(5.5 * q)}" fill="none" stroke="#c3ccd2" stroke-width="1.4" style="animation:ring ${r1(0.9 + r() * 0.9)}s ease-out -${r1(r() * 2)}s infinite"/></g>`; } return o; };
