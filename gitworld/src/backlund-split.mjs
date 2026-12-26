// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The profile picture in three pieces that stand together as one: the sky (A),
// the corner with Sefirah Castle (B) and the street below them (C). On GitHub
// only a picture of its own can have a click of its own, so the castle needs one.
// Each piece keeps only the pictures it shows, and fills its place to the last
// pixel (preserveAspectRatio none), so no thin line shows where two of them meet.
import { readFileSync, existsSync } from 'node:fs';
import { r1, r3, esc, NOW } from './backlund/kit.mjs';
const at = (f) => new URL(`../art/backlund/${f}`, import.meta.url), byDay = (f) => NOW.phase !== 'night' && existsSync(at(`${NOW.phase}/${f}`)); // by day a picture may have a copy in the light of that hour
const art = (f) => `data:image/${f.split('.').pop()};base64,` + readFileSync(at(byDay(f) ? `${NOW.phase}/${f}` : f)).toString('base64');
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

const DAY = () => JSON.parse(readFileSync(at('castle-day.json'), 'utf8'));
// the castle over the roofs: a pale light behind it, mist at its foot, a slow float
export function castle(kind, grey) {
  if (byDay('castle-day.webp')) { // by day: the castle in the light of the hour, faded by the air, and its edges as a picture of their own that glows slowly. Under a grey sky there is no blue light behind it
    const [x, y, k] = kind === 'a' ? [886, 190, 0.84] : [1612, 240, 1], B = DAY(), pic = (f, e = '') => `<image href="${art(f)}" x="${r1(x - B.cx * k)}" y="${r1(y - B.foot * k)}" width="${r1(B.w * k)}" height="${r1(B.h * k)}"${e}/>`;
    return (grey ? '' : `<ellipse cx="${x}" cy="${r1(y - 110 * k)}" rx="${kind === 'a' ? 122 : 190}" ry="${r1(150 * k)}" fill="url(#ch)"/>`) + `<g style="animation:cf 11s ease-in-out infinite">${pic('castle-day.webp')}${pic('castle-edge.webp', ' style="animation:cg 9s ease-in-out infinite"')}</g>`;
  }
  const [x, y, s] = CUT[kind].castle, w = r1(366 * s), h = r1(371 * s), t = `<image href="${art('castle-sky.webp')}" x="${r1(x - w / 2)}" y="${r1(y - h)}" width="${w}" height="${h}"/>`;
  const lamp = (q, v, k) => `<circle cx="${r1(x + (q - 183) * s)}" cy="${r1(y + (v - 371) * s)}" r="${r1(15 * s)}" fill="url(#cw)" opacity=".7" style="animation:cg 5s ease-in-out -${k}s infinite"/>`;
  return `<ellipse cx="${x}" cy="${r1(y - h * 0.5)}" rx="${r1(w * 0.62)}" ry="${r1(h * 0.62)}" fill="url(#ch)" style="animation:cg 9s ease-in-out infinite"/><g style="animation:cf 11s ease-in-out infinite">${t}${lamp(180, 322, 0)}${lamp(154, 257, 1.7)}${lamp(206, 257, 3.1)}</g>`;
}
const CASTLE_DEFS = '<radialGradient id="ch"><stop offset="0" stop-color="#e9d6e6" stop-opacity=".3"/><stop offset=".55" stop-color="#d8b4c8" stop-opacity=".13"/><stop offset="1" stop-color="#d8b4c8" stop-opacity="0"/></radialGradient><radialGradient id="cw"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".4" stop-color="#ffc060" stop-opacity=".6"/><stop offset="1" stop-color="#ffb040" stop-opacity="0"/></radialGradient>';
const CASTLE_MOVES = '@keyframes cg{0%,100%{opacity:.8}50%{opacity:1}}@keyframes cf{0%,100%{transform:none}50%{transform:translateY(-6px)}}';

const castleDefs = () => { if (!byDay('castle-day.webp')) return CASTLE_DEFS; const [c, o] = DAY().sky[NOW.phase]; return `<radialGradient id="ch"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".5" stop-color="${c}" stop-opacity="${r3(o * 0.55)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`; };
const castleMoves = () => (byDay('castle-day.webp') ? CASTLE_MOVES.replace('opacity:.8}50%', 'opacity:.5}50%') : CASTLE_MOVES);

// smoke and clouds are blurred anyway: a tighter packed copy looks the same
const soft = (d) => ['smoke', 'smokel', 'clouds'].reduce((s, n) => s.replace(new RegExp(`(<image id="i-${n}"[^>]*?href=")[^"]*`), (_, a) => a + art(`${n}-soft.webp`)), d);

// The three pieces, or null if the picture is built in a way this can't cut. hour: the light the picture was drawn in.
export function split(svg, { phone = false, hour = 'night' } = {}) {
  NOW.phase = hour;
  try { return cut(svg, phone, hour); } finally { NOW.phase = 'night'; } // the halls and the page behind the picture stay as they are
}
function cut(svg, phone, hour) {
  const kind = phone ? 'a' : 'wide', c = CUT[kind], m = svg.match(/^(<svg [^>]*viewBox="0 0 (\d+) ([\d.]+)"[^>]*>)<title[^>]*>[\s\S]*?<\/title><style>([\s\S]*?)<\/style><defs>([\s\S]*?)<\/defs>([\s\S]*)<\/svg>$/);
  if (!m || +m[2] !== c.w) return null;
  const [, , , H, style, defs, body] = m, parts = children(body), at = parts.findIndex((x) => x.startsWith('<svg') && x.includes(`${kind === 'a' ? '#i-a' : '#i-wide'}`));
  if (at < 0) return null;
  const head = parts[at].match(/^<svg[^>]*>/)[0], inner = children(parts[at].slice(head.length, -6)), pre = svg.includes(`id="i-${kind}-w-off"`) ? `${kind}-w` : kind;
  if (!inner.some((x) => layer(x) === 'near') || !inner.some((x) => x.includes(`#i-${pre}-off`))) return null;
  const swap = (s, n, file, x, y, w, h) => s.replace(new RegExp(`<image id="${n}"[^>]*>`), `<image id="${n}" href="${art(file)}" x="${x}" y="${y}" width="${w}" height="${h}"/>`);
  const out = (x, y, w, h, body, d, more = '') => lean(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${r1(h)}" width="${w}" height="${r1(h)}" preserveAspectRatio="none"><style>${style.replace('@media', more + '@media')}</style><defs>${soft(d)}</defs>${body}</svg>`);
  const v = hour === 'night' ? 0 : 4; // by day the pictures of the houses overlap a little, or the bright sky would shine through at the cut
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
  let dA = swap(defs, `i-${pre}-off`, `${pre}-off-A.webp`, 0, 0, c.x + v, c.y + v); const win = dA.match(new RegExp(`<image id="i-${pre}-win"[^>]*width="(\\d+)"`)); // the lit windows of the top floors
  if (win && !phone) { const y = 250; dA = swap(dA, `i-${pre}-win`, `${pre}-win-A.webp`, 0, 0, win[1], c.y - y); }
  const B = high.filter((x) => !/^<g class="up"/.test(x)).map((x) => { if (layer(x) !== 'sky' || !isShip(x)) return x; const t = x.match(/^<g[^>]*>/)[0]; return t + children(x.slice(t.length, -4)).filter((q) => !isShip(q)).join('') + '</g>'; }), snow = B.findIndex((x) => layer(x) === 'near');
  B.splice(snow, 0, castle(kind, defs.includes('id="ov"'))); // in front of the town, behind the snow
  const dB = swap(defs, `i-${pre}-off`, `${pre}-off-B.webp`, c.x - v, 0, c.w - c.x + v, c.y + v);
  const low = inner.filter( // by day a little of the bright sky shows over the roofs
    (x) => !['moon', 'cloud', 'sky', 'air'].includes(layer(x)) && !(hour === 'night' && x.includes('href="#i-sky"')));
  const dC = swap(defs, `i-${pre}-off`, `${pre}-off-C.webp`, 0, c.y - v, c.w, inH - c.y + v);
  return {
    sky: out(0, 0, c.x, c.y, A, dA, moves),
    castle: out(c.x, 0, c.w - c.x, c.y, B.join(''), dB + castleDefs(), castleMoves()),
    street: out(0, c.y, c.w, H - c.y, [...parts.slice(0, at), head + low.join('') + '</svg>', ...parts.slice(at + 1)].join(''), dC),
  };
}

// Sefirah Castle with The Fool at the head of the table, in layers from back to front (baked by live/fool.py):
// the hall, smoke that drifts behind the throne, then the throne, the table and the man, thin smoke over his face,
// and the lights of his card. All of it is baked at its softest and only the extra moves, so where a browser
// stops the movement his eyes stay covered. Everything comes round after 12 seconds.
export function fool({ phone = false, whole = false, pic = art } = {}) {
  const F = JSON.parse(readFileSync(new URL('../art/backlund/hall.json', import.meta.url), 'utf8')), q = phone ? '-phone' : '', [x0, x1, y1] = phone ? F.phone : [0, 1800, 1100], y0 = F.top, moves = [], defs = [];
  const at = (f, x, y, w, h, more = '') => `<image href="${pic(`hall-${f}`)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"${more}/>`;
  // a row of moments, each melting into the next; .6 halfway keeps the smoke equally thick
  const film = (id, file, n, [x, y, w, h], sec) => {
    const s = 100 / n, gap = F.gap[file.split('.')[0]], cell = h + 2 * gap; moves.push(`@keyframes ${id}{0%,100%{opacity:1}${r3(s / 2)}%,${r3(100 - s / 2)}%{opacity:.6}${r3(s)}%,${r3(100 - s)}%{opacity:0}}`); defs.push(`<image id="${id}" href="${pic(`hall-${file}`)}" width="${w}" height="${r3(cell * n)}" preserveAspectRatio="none"/>`);
    return Array.from({ length: n }, (_, i) => `<g${i ? ' opacity="0"' : ''} style="animation:${id} ${sec}s linear ${i ? r3(-sec * (n - i) / n) : 0}s infinite"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 ${r3(cell * i + gap)} ${w} ${h}"><use href="#${id}"/></svg></g>`).join('');
  };
  const [ns, ...sb] = F[`smoke${q}`], [nv, ...vb] = F.veil, C = F.card, pulse = (f, wait) => at(`${f}.webp`, ...C[f], ` opacity=".5" style="animation:cp 6s ease-in-out -${wait}s infinite"`);
  moves.push('@keyframes cp{0%,100%{opacity:0}50%{opacity:1}}');
  const stars = phone ? '' : [[17, 1048], [76, 1083], [213, 1028], [1568, 1024], [1755, 1016], [1766, 1070]].map(([a, b], j) => `<circle cx="${a}" cy="${b}" r="${22 + (j % 3) * 4}" fill="url(#s)" style="animation:p ${4 + (j % 3)}s ease-in-out -${r1(j * 0.9)}s infinite"/>`).join('');
  if (stars) defs.push('<radialGradient id="s"><stop stop-color="#ff6a55" stop-opacity=".6" offset="0"/><stop stop-color="#ff3b30" stop-opacity=".25" offset=".35"/><stop stop-color="#ff3b30" stop-opacity="0" offset="1"/></radialGradient>');
  const body = (whole ? at('back-all.webp', 0, 0, 1800, 1100) : at(`back${q}.webp`, x0, y0, x1 - x0, y1 - y0)) + film('sm', `smoke${q}.avif`, ns, sb, F.loop) + at(`front${q}.webp`, x0, y0, x1 - x0, y1 - y0) + at('card.webp', ...C.card) + film('cw', 'card-water.avif', F.water, C['card-water'], 6) + pulse('card-cliff', 4.8) + pulse('card-body', 0) + pulse('card-name', 3.8) + film('ve', 'veil.avif', nv, vb, F.loop) + stars;
  return { style: moves.join(''), defs: defs.join(''), body };
}
// ENTER glows softly, like a lamp behind the letters
const ENTER = '<ellipse cx="900" cy="118" rx="235" ry="68" fill="url(#g)" style="animation:p 7s ease-in-out infinite"/>', ENTER_DEF = '<radialGradient id="g"><stop stop-color="#ffc98a" stop-opacity=".2" offset="0"/><stop stop-color="#ffb060" stop-opacity="0" offset="1"/></radialGradient>', PULSE = '@keyframes p{0%,100%{opacity:.2}50%{opacity:1}}', CALM = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
// the whole hall as one picture, for the page behind the profile
export function castleSvg(pic) {
  const f = fool({ whole: true, pic });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1800 1100" width="1800" height="1100"><style>${PULSE}${f.style}${CALM}</style><defs>${ENTER_DEF}${f.defs}</defs>${f.body}${ENTER}</svg>`;
}

// The two halls that take the place of the city: the castle, and the cocoons
// behind its door. Each is cut into pieces, because every piece can be a link.
const ROOMS = {
  hall: { w: 1800, h: 1100, top: 190, row: [['back', 26], ['top', 74]], cols: [['low', 100]], text: 32 },
  'hall-phone': { x: 450, w: 900, h: 1060, top: 190, row: [['back', 26], ['top', 74]], cols: [['low', 100]], text: 38 },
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
  hall: {}, 'hall-phone': {},
  pods: { 1: [[203, 520, 92, 210]], 2: [[520, 665, 92, 210]], 3: [[900, 500, 92, 210]], 4: [[1278, 665, 92, 210]], 5: [[1600, 525, 92, 210]] },
};
LIGHT['pods-phone'] = LIGHT.pods;
export function rooms(names = []) {
  const out = {}, stop = (c, o, at) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${o}"/>`;
  for (const [n, r] of Object.entries(ROOMS)) for (const [y0, y1, list] of [[0, r.top, r.row], [r.top, r.h, r.cols]]) {
    let x = r.x || 0;
    list.forEach(([k, q], i) => {
      const x1 = Math.round(x + r.w * q / 100), w = x1 - x, h = y1 - y0, say = SAY[n][k], L = LIGHT[n], castle = n.startsWith('hall'), low = k === 'low' ? fool({ phone: n.endsWith('phone') }) : null; let on = castle && k === 'top' ? ENTER : '';
      if (say) { const size = r.text, bw = r1(size * (0.5 * say.length + 1.5)), bh = r1(size * 1.95), bx = k === 'city' ? r1(x1 - bw - size * 0.6) : r1(x + size * 0.6), by = r1(size * 0.5); on += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${r1(size / 4)}" fill="#14100e" fill-opacity=".88" stroke="#a4783f" stroke-width="${r1(size / 14)}"/><text x="${r1(bx + bw / 2)}" y="${r1(by + bh / 2 + size * 0.34)}" font-size="${size}" text-anchor="middle" font-family="system-ui,-apple-system,'Segoe UI',sans-serif" fill="#f3e6d2">${say}</text>`; }
      for (const [cx, cy, rx, ry] of (Array.isArray(L[k]) ? L[k] : [])) on += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#g)" style="animation:p ${7 + i}s ease-in-out -${i * 1.9}s infinite"/>`;
      out[n.replace(/^(\w+)(-phone)?$/, `$1-${k}$2`)] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y0} ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none"><style>${PULSE}${low?.style || ''}${CALM}</style><defs>${on.includes('#g)') ? (castle ? ENTER_DEF : `<radialGradient id="g">${stop('#ffe9c4', 0.3, 0)}${stop('#ffdca0', 0, 1)}</radialGradient>`) : ''}${low?.defs || ''}</defs>${low ? low.body : `<image href="${art(castle ? n.replace(/^hall/, `hall-${k === 'back' ? 'top-back' : k}`) + '.webp' : `room-${n}-${k}.webp`)}" x="${x}" y="${y0}" width="${w}" height="${h}" preserveAspectRatio="none"/>`}${n.startsWith('pods') && y0 ? plates(names) : ''}${on}</svg>`;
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
export function block({ src, page, home, houses = [], user, words = '', sky = 'The night sky over Backlund, with a crimson moon.' }) {
  // widths round to 1/64 of a pixel, so neighbours differ a hair in height: the top row stands on its lower edge, and the hair is lost outside the picture
  const pic = (k, w, alt) => `<picture><source media="(max-width: 600px)" srcset="${src(k + '-phone')}"><img alt="${alt}" src="${src(k)}" width="${w}%" align="${/-(back|top|city)$|^(sky|castle)$/.test(k) ? 'absbottom' : 'top'}"></picture>`, a = (to, s) => (to ? `<a href="${to}">${s}</a>` : s), go = (id) => `#user-content-${id}`;
  const part = (id, s, open = '') => `<details name="backlund"${open}><summary></summary><div id="${id}"></div>${s}</details>`, repo = (i) => (houses[i] ? `https://github.com/${user}/${houses[i]}` : page);
  const [city, castle, pods] = ['the-city', 'sefirah-castle', 'the-cocoons'];
  return `<div>\n${SMALL}${part(city, a(home, pic('sky', 100 - CORNER, sky)) + a(go(castle), pic('castle', CORNER, 'Sefirah Castle, far above the roofs. Click it to go there.')) + a(home, pic('street', 100, words)), ' open')}${part(castle, a(go(city), pic('hall-back', 26, 'Back to the city')) + a(go(pods), pic('hall-top', 74, '') + pic('hall-low', 100, 'Sefirah Castle: The Fool sits at the head of a long bronze table, smoke over his eyes, his card above him. Click ENTER to see the cocoons.')))}${part(pods, a(go(castle), pic('pods-back', 26, 'Back to the castle')) + pic('pods-top', 48, '') + a(go(city), pic('pods-city', 26, 'Back to the city')) + ROOMS.pods.cols.map(([k, w], i) => a(repo(i), pic(`pods-${k}`, w, houses[i] ? `A cocoon with the name ${houses[i]}` : 'An empty cocoon'))).join(''))}${SMALL_END}\n</div>`;
}
