// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The profile picture in three pieces that stand together as one: the sky (A),
// the corner with Sefirah Castle (B) and the street below them (C). On GitHub
// only a picture of its own can have a click of its own, so the castle needs one.
// Each piece keeps only the pictures it shows, and fills its place to the last
// pixel (preserveAspectRatio none), so no thin line shows where two of them meet.
import { readFileSync } from 'node:fs';
import { r1, r3, esc } from './backlund/kit.mjs';
const art = (f) => 'data:image/webp;base64,' + readFileSync(new URL(`../art/backlund/${f}`, import.meta.url)).toString('base64');
export const CORNER = 24; // the corner's width in % of the picture, the same on both screens
const CUT = { wide: { x: 1368, y: 345, w: 1800, castle: [1622, 226, 0.58] }, a: { x: 760, y: 262, w: 1000, castle: [886, 186, 0.48] } }; // the cuts are baked into the pictures (live/corner.py)

// the elements directly inside a piece of SVG
function children(s) {
  const out = []; let depth = 0, from = 0;
  for (const m of s.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (!depth && !m[1]) from = m.index;
    if (m[1]) depth--; else if (!m[3]) depth++;
    if (!depth) out.push(s.slice(from, m.index + m[0].length));
  }
  return out;
}
const layer = (s) => s.match(/^<g data-l="(\w+)"/)?.[1];

// only what the piece uses: pictures, shapes and movements
function lean(svg) {
  for (let was = ''; was !== svg;) {
    was = svg; const used = new Set([...svg.matchAll(/(?:href="|url\()#([\w-]+)/g)].map((m) => m[1]));
    svg = svg.replace(/<defs>([\s\S]*?)<\/defs>/, (_, d) => `<defs>${children(d).filter((x) => { const ids = [...x.matchAll(/ id="([\w-]+)"/g)].map((m) => m[1]); return !ids.length || ids.some((i) => used.has(i)); }).join('')}</defs>`);
  }
  const moves = svg.replace(/@keyframes [\w-]+/g, '');
  return svg.replace(/@keyframes ([\w-]+)\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, (all, k) => (new RegExp(`[:, ]${k}[ ;,}"]`).test(moves) ? all : ''));
}

// the castle over the roofs: a pale light behind it, mist at its foot, a slow float
export function castle(kind) {
  const [x, y, s] = CUT[kind].castle, w = r1(366 * s), h = r1(371 * s), t = `<image href="${art('castle-sky.webp')}" x="${r1(x - w / 2)}" y="${r1(y - h)}" width="${w}" height="${h}"/>`;
  const lamp = (q, v, k) => `<circle cx="${r1(x + (q - 183) * s)}" cy="${r1(y + (v - 371) * s)}" r="${r1(15 * s)}" fill="url(#cw)" opacity=".7" style="animation:cg 5s ease-in-out -${k}s infinite"/>`;
  return `<ellipse cx="${x}" cy="${r1(y - h * 0.5)}" rx="${r1(w * 0.62)}" ry="${r1(h * 0.62)}" fill="url(#ch)" style="animation:cg 9s ease-in-out infinite"/><g style="animation:cf 11s ease-in-out infinite">${t}${lamp(180, 322, 0)}${lamp(154, 257, 1.7)}${lamp(206, 257, 3.1)}</g>`;
}
const CASTLE_DEFS = '<radialGradient id="ch"><stop offset="0" stop-color="#e9d6e6" stop-opacity=".3"/><stop offset=".55" stop-color="#d8b4c8" stop-opacity=".13"/><stop offset="1" stop-color="#d8b4c8" stop-opacity="0"/></radialGradient><radialGradient id="cw"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".4" stop-color="#ffc060" stop-opacity=".6"/><stop offset="1" stop-color="#ffb040" stop-opacity="0"/></radialGradient>';
const CASTLE_MOVES = '@keyframes cg{0%,100%{opacity:.8}50%{opacity:1}}@keyframes cf{0%,100%{transform:none}50%{transform:translateY(-6px)}}';

// smoke and clouds are blurred anyway: a tighter packed copy looks the same
const soft = (d) => ['smoke', 'smokel', 'clouds'].reduce((s, n) => s.replace(new RegExp(`(<image id="i-${n}"[^>]*?href=")[^"]*`), (_, a) => a + art(`${n}-soft.webp`)), d);

// The three pieces, or null if the picture is built in a way this can't cut.
export function split(svg, { phone = false } = {}) {
  const kind = phone ? 'a' : 'wide', c = CUT[kind], m = svg.match(/^(<svg [^>]*viewBox="0 0 (\d+) ([\d.]+)"[^>]*>)<title[^>]*>[\s\S]*?<\/title><style>([\s\S]*?)<\/style><defs>([\s\S]*?)<\/defs>([\s\S]*)<\/svg>$/);
  if (!m || +m[2] !== c.w) return null;
  const [, , , H, style, defs, body] = m, parts = children(body), at = parts.findIndex((x) => x.startsWith('<svg') && x.includes(`${kind === 'a' ? '#i-a' : '#i-wide'}`));
  if (at < 0) return null;
  const head = parts[at].match(/^<svg[^>]*>/)[0], inner = children(parts[at].slice(head.length, -6)), pre = svg.includes(`id="i-${kind}-w-off"`) ? `${kind}-w` : kind;
  if (!inner.some((x) => layer(x) === 'near') || !inner.some((x) => x.includes(`#i-${pre}-off`))) return null;
  const swap = (s, n, file, x, y, w, h) => s.replace(new RegExp(`<image id="${n}"[^>]*>`), `<image id="${n}" href="${art(file)}" x="${x}" y="${y}" width="${w}" height="${h}"/>`);
  const out = (x, y, w, h, body, d, more = '') => lean(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${r1(h)}" width="${w}" height="${r1(h)}" preserveAspectRatio="none"><style>${style.replace('@media', more + '@media')}</style><defs>${soft(d)}</defs>${body}</svg>`);
  const inH = +head.match(/height="([\d.]+)"/)[1];
  // the sky: everything above the cut. The airship fades into the light of the castle before the edge
  const high = inner.filter((x) => !['walk', 'road'].includes(layer(x)) && !/^<g class="names"|^<use href="#i-\w+-posts"|^<circle class="f /.test(x)).map((x) => {
    if (/^<g class="up"|^<g opacity="[\d.]+"><use href="#i-[\w-]+-l\d"/.test(x)) { const t = x.match(/^<g[^>]*>/)[0], l = children(x.slice(t.length, -4)).filter((q) => { const y = q.match(/^<svg x="[^"]*" y="([\d.-]+)"/); return y && +y[1] < c.y && +q.match(/x="([\d.-]+)"/)[1] < c.x; }); return l.length ? t + l.join('') + '</g>' : ''; } // lit windows, but not the shops
    if (layer(x) === 'front') { const t = x.match(/^<g[^>]*>/)[0]; return t + children(x.slice(t.length, -4)).filter((q) => !/^<g transform="translate\(0 [5-9]\d\d\)"><g class="go"/.test(q)).join('') + '</g>'; } // the fog lies in the street
    return x;
  });
  const isShip = (x) => /class="ship"|#i-airship/.test(x);
  const ship = (x) => { const [, ox, z] = x.match(/translate\(([\d.-]+) [\d.-]+\) scale\(([\d.]+)\)/).map(Number), k = phone ? 0.6 : 1, to = c.x - 125 * k, from = to - 130 * k;
    return x.replace(/(<g class="go"[^>]*style="--a:([\d.-]+)px;--b:([\d.-]+)px;animation:go )([\d.]+s linear )(-?[\d.]+s infinite)"(?=(?:(?!<g class="go")[\s\S])*?(?:class="ship"|#i-airship))/, (_, a, p, q, d, e) => { const at = (v) => r1(((v - ox) / z - p) / (q - p) * 100); moves += p < q ? `@keyframes fade{0%,${at(from)}%{opacity:1}${at(to)}%,100%{opacity:0}}` : `@keyframes fade{0%,${at(to)}%{opacity:0}${at(from)}%,100%{opacity:1}}`; return `${a}${d}${e},fade ${d}${e}"`; }); };
  let moves = ''; const A = high.map((x) => (layer(x) === 'sky' && isShip(x) ? ship(x) : x)).join('');
  let dA = swap(defs, `i-${pre}-off`, `${pre}-off-A.webp`, 0, 0, c.x, c.y); const win = dA.match(new RegExp(`<image id="i-${pre}-win"[^>]*width="(\\d+)"`)); // the lit windows of the top floors
  if (win && !phone) { const y = 250; dA = swap(dA, `i-${pre}-win`, `${pre}-win-A.webp`, 0, 0, win[1], c.y - y); }
  const B = high.filter((x) => !/^<g class="up"/.test(x)).map((x) => { if (layer(x) !== 'sky' || !isShip(x)) return x; const t = x.match(/^<g[^>]*>/)[0]; return t + children(x.slice(t.length, -4)).filter((q) => !isShip(q)).join('') + '</g>'; }), snow = B.findIndex((x) => layer(x) === 'near');
  B.splice(snow, 0, castle(kind)); // in front of the town, behind the snow
  const dB = swap(defs, `i-${pre}-off`, `${pre}-off-B.webp`, c.x, 0, c.w - c.x, c.y);
  const low = inner.filter((x) => !['moon', 'cloud', 'sky', 'air'].includes(layer(x)) && !x.includes('href="#i-sky"'));
  const dC = swap(defs, `i-${pre}-off`, `${pre}-off-C.webp`, 0, c.y, c.w, inH - c.y);
  return {
    sky: out(0, 0, c.x, c.y, A, dA, moves),
    castle: out(c.x, 0, c.w - c.x, c.y, B.join(''), dB + CASTLE_DEFS, CASTLE_MOVES),
    street: out(0, c.y, c.w, H - c.y, [...parts.slice(0, at), head + low.join('') + '</svg>', ...parts.slice(at + 1)].join(''), dC),
  };
}

// The two halls that take the place of the city: the castle, and the cocoons
// behind its door. Each is cut into pieces, because every piece can be a link.
const ROOMS = {
  hall: { w: 1800, h: 800, top: 110, row: [['back', 26], ['top', 74]], cols: [['low', 100]], text: 32 },
  'hall-phone': { w: 1000, h: 800, top: 140, row: [['back', 26], ['top', 74]], cols: [['low', 100]], text: 42 },
  pods: { w: 1800, h: 1100, top: 110, row: [['back', 26], ['top', 48], ['city', 26]], cols: [[1, 17], [2, 23], [3, 24], [4, 16], [5, 20]], text: 32 },
  'pods-phone': { w: 1800, h: 1100, top: 240, row: [['back', 26], ['top', 48], ['city', 26]], cols: [[1, 17], [2, 23], [3, 24], [4, 16], [5, 20]], text: 74 },
};
// The plates under the cocoons, drawn over the painted ones in the picture: the same repos in the same order as the shops.
// [middle, top, width, height] of each plate in the picture; a longer name makes its plate wider.
const PLATES = [[204, 805, 278, 70], [523, 944, 440, 76], [900, 792, 410, 78], [1276, 944, 176, 76], [1596, 805, 278, 70]];
const wide = (t) => [...t].reduce((q, c) => q + (/[A-Z]/.test(c) ? 0.76 : /[\d_]/.test(c) ? 0.66 : /[mw]/.test(c) ? 0.92 : /[ijltf.-]/.test(c) ? 0.38 : 0.6), 0);
export function plates(names) {
  return '<defs><linearGradient id="pf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c87a3c"/><stop offset=".12" stop-color="#5a3018"/><stop offset="1" stop-color="#7a4522"/></linearGradient><radialGradient id="pl" cx=".5" cy="0" r=".55"><stop offset="0" stop-color="#4a2c18"/><stop offset=".6" stop-color="#1a110b"/><stop offset="1" stop-color="#0c0907"/></radialGradient></defs>' + PLATES.map(([x, y, w0, h], i) => {
    const name = names[i] || '', most = 2 * Math.min(x, 1800 - x) - 16, size = Math.min(31, (Math.min(most, 470) - 44) / Math.max(1, wide(name))), w = Math.min(most, Math.max(w0, wide(name) * size + 54));
    return `<g><rect x="${r1(x - w / 2)}" y="${y}" width="${r1(w)}" height="${h}" fill="url(#pf)"/><rect x="${r1(x - w / 2 + 4)}" y="${y + 4}" width="${r1(w - 8)}" height="${h - 8}" fill="url(#pl)"/>${name ? `<text x="${x}" y="${r1(y + h / 2 + size * 0.33)}" font-size="${r1(size)}" text-anchor="middle" font-family="Georgia,'Times New Roman','Noto Serif',serif" font-weight="700" fill="#f1dcb8">${esc(name)}</text>` : ''}</g>`;
  }).join('');
}
const SAY = { hall: { back: '← Back to the city' }, 'hall-phone': { back: '← City' }, pods: { back: '← Back to the castle', city: 'Back to the city' }, 'pods-phone': { back: '← Castle', city: 'City' } };
const LIGHT = { // what glows or moves; everything stays inside its own piece, so no edge can show
  hall: { low: [[858, 262, 170, 150]], stars: [[155, 168], [50, 184], [225, 260], [386, 260], [505, 146], [350, 320], [628, 235], [775, 286], [1305, 187], [1368, 217]] },
  'hall-phone': { low: [[500, 270, 160, 128]], stars: [[147, 166], [270, 235], [417, 286], [947, 187]] },
  pods: { 1: [[203, 520, 92, 210]], 2: [[520, 665, 92, 210]], 3: [[900, 500, 92, 210]], 4: [[1278, 665, 92, 210]], 5: [[1600, 525, 92, 210]] },
};
LIGHT['pods-phone'] = LIGHT.pods;
export function rooms(names = []) {
  const out = {}, stop = (c, o, at) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${o}"/>`;
  for (const [n, r] of Object.entries(ROOMS)) for (const [y0, y1, list] of [[0, r.top, r.row], [r.top, r.h, r.cols]]) {
    let x = 0;
    list.forEach(([k, q], i) => {
      const x1 = Math.round(x + r.w * q / 100), w = x1 - x, h = y1 - y0, say = SAY[n][k], L = LIGHT[n]; let on = '';
      if (say) { const size = r.text, bw = r1(size * (0.5 * say.length + 1.5)), bh = r1(size * 1.95), bx = k === 'city' ? r1(x1 - bw - size * 0.6) : r1(x + size * 0.6), by = r1(size * 0.5); on += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${r1(size / 4)}" fill="#14100e" fill-opacity=".88" stroke="#a4783f" stroke-width="${r1(size / 14)}"/><text x="${r1(bx + bw / 2)}" y="${r1(by + bh / 2 + size * 0.34)}" font-size="${size}" text-anchor="middle" font-family="system-ui,-apple-system,'Segoe UI',sans-serif" fill="#f3e6d2">${say}</text>`; }
      for (const [cx, cy, rx, ry] of (Array.isArray(L[k]) ? L[k] : [])) on += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#g)" style="animation:p ${7 + i}s ease-in-out -${i * 1.9}s infinite"/>`;
      if (k === 'low') on += L.stars.map(([a, b], j) => `<circle cx="${a}" cy="${b}" r="${10 + (j % 3) * 3}" fill="url(#s)" style="animation:p ${3 + (j % 4)}s ease-in-out -${r1(j * 0.7)}s infinite"/>`).join('') + `<g opacity=".28"><g style="animation:f 80s linear infinite"><use href="#fog"/><use href="#fog" x="1800"/></g></g>`;
      const glow = n.startsWith('hall') ? stop('#d5ecff', 0.42, 0) + stop('#9cc8ff', 0, 1) : stop('#ffe9c4', 0.3, 0) + stop('#ffdca0', 0, 1);
      out[n.replace(/^(\w+)(-phone)?$/, `$1-${k}$2`)] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y0} ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none"><style>@keyframes p{0%,100%{opacity:.2}50%{opacity:1}}@keyframes f{to{transform:translateX(-1800px)}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><defs>${on.includes('#g)') ? `<radialGradient id="g">${glow}</radialGradient>` : ''}${on.includes('#s)') ? `<radialGradient id="s">${stop('#ff6a55', 1, 0)}${stop('#ff3b30', 0.5, 0.35)}${stop('#ff3b30', 0, 1)}</radialGradient>` : ''}${on.includes('#fog') ? `<image id="fog" href="${art('fog.webp')}" y="470" width="1801" height="230" preserveAspectRatio="none"/>` : ''}</defs><image href="${art(`room-${n}-${k}.webp`)}" x="${x}" y="${y0}" width="${w}" height="${h}" preserveAspectRatio="none"/>${n.startsWith('pods') && y0 ? plates(names) : ''}${on}</svg>`;
      x = x1;
    });
  }
  return out;
}

// The block for the profile. GitHub shows one part at a time: a link to a part
// opens it, and parts with the same name close each other. Every part has a line
// with a small arrow: <sup> and <sub> make that line zero high, and sixteen of them
// in each other make the arrow too small to see (their ups and downs cancel out). No spaces between the
// pieces, or they fall apart. src(key) is the address of a picture.
const TAGS = ['sub', 'sub', 'sub', 'sup', 'sup', 'sup', 'sub', 'sup', 'sub', 'sub', 'sup', 'sub', 'sub', 'sup'], SMALL = TAGS.map((t) => `<${t}>`).join(''), SMALL_END = [...TAGS].reverse().map((t) => `</${t}>`).join('');
export function block({ src, page, home, houses = [], user, words = '' }) {
  // widths round to 1/64 of a pixel, so neighbours differ a hair in height: the top row stands on its lower edge, and the hair is lost outside the picture
  const pic = (k, w, alt) => `<picture><source media="(max-width: 600px)" srcset="${src(k + '-phone')}"><img alt="${alt}" src="${src(k)}" width="${w}%" align="${/-(back|top|city)$|^(sky|castle)$/.test(k) ? 'absbottom' : 'top'}"></picture>`, a = (to, s) => (to ? `<a href="${to}">${s}</a>` : s), go = (id) => `#user-content-${id}`;
  const part = (id, s, open = '') => `<details name="backlund"${open}><summary></summary><div id="${id}"></div>${s}</details>`, repo = (i) => (houses[i] ? `https://github.com/${user}/${houses[i]}` : page);
  const [city, castle, pods] = ['the-city', 'sefirah-castle', 'the-cocoons'];
  return `<div>\n${SMALL}${part(city, a(home, pic('sky', 100 - CORNER, 'The night sky over Backlund, with a crimson moon.')) + a(go(castle), pic('castle', CORNER, 'Sefirah Castle, far above the roofs. Click it to go there.')) + a(home, pic('street', 100, words)), ' open')}${part(castle, a(go(city), pic('hall-back', 26, 'Back to the city')) + a(go(pods), pic('hall-top', 74, '') + pic('hall-low', 100, 'Sefirah Castle: a pale hall above the clouds, with a shining window over the stairs. Click ENTER to see the cocoons.')))}${part(pods, a(go(castle), pic('pods-back', 26, 'Back to the castle')) + pic('pods-top', 48, '') + a(go(city), pic('pods-city', 26, 'Back to the city')) + ROOMS.pods.cols.map(([k, w], i) => a(repo(i), pic(`pods-${k}`, w, houses[i] ? `A cocoon with the name ${houses[i]}` : 'An empty cocoon'))).join(''))}${SMALL_END}\n</div>`;
}
