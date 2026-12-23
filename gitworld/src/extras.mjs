// Small pictures that go with the city: a card for each public repo (for
// that repo's own README), a weekly card and a weather badge. Every one is
// drawn from the same data and in the same theme as the city.
import { E, esc, r1, rng, hash, clamp } from './svg.mjs';
import { layoutCity, cloudCover, drizzle, resolveTheme } from './render.mjs';

const DAY = 864e5, FONT = "ui-monospace, 'DejaVu Sans Mono', Menlo, monospace";
const iso = (today, back) => new Date(Date.parse(today + 'T12:00:00Z') - back * DAY).toISOString().slice(0, 10);
const plural = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
const levelOf = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
const hex = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));
const mix = (a, b, k) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const text = (x, y, size, fill, s, more = {}) => E('text', { x, y, 'font-family': FONT, 'font-size': size, fill, ...more }, esc(s));
// Shorten a line to fit: a monospace letter is about 0.6 of its size wide.
const fit = (s, width, size, min) => { const need = width / (s.length * 0.602); if (need >= size) return [s, size]; if (need >= min) return [s, Math.floor(need * 10) / 10]; return [s.slice(0, Math.max(1, Math.floor(width / (min * 0.602)) - 1)) + '…', min]; };
const frame = (w, h, title, body, css = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>` +
  `<style>@media (prefers-reduced-motion:reduce){*{animation:none!important}}@keyframes tw{50%{opacity:.25}}${css}</style>` + E('clipPath', { id: 'f' }, E('rect', { width: w, height: h, rx: 12 })) + `<g clip-path="url(#f)">${body}</g>` + E('rect', { x: 0.5, y: 0.5, width: w - 1, height: h - 1, rx: 11.5, fill: 'none', stroke: '#8b949e', 'stroke-opacity': 0.45 }) + '</svg>';

// Colours every card shares: the sky behind, the panel its words sit on.
function look(theme) {
  const t = resolveTheme(theme), panel = t.pill.bg, ink = t.pill.fg, light = t.mode === 'light';
  return { t, panel, ink, soft: mix(ink, panel, 0.35), line: mix(ink, panel, 0.78), light };
}
const sky = (t, w, h) => E('linearGradient', { id: 's', x1: 0, y1: 0, x2: 0, y2: 1 }, t.sky.map((c, i) => E('stop', { offset: r1(i / Math.max(1, t.sky.length - 1)), 'stop-color': c })).join('')) + E('rect', { width: w, height: h, fill: 'url(#s)' });

const when = (d, today) => { const k = Math.round((Date.parse(today) - Date.parse(String(d).slice(0, 10))) / DAY); return k <= 0 ? 'today' : k === 1 ? 'yesterday' : k < 45 ? `${k} days ago` : k < 600 ? `${Math.round(k / 30)} months ago` : `${Math.round(k / 365)} years ago`; };

// A card for one public repo, 420 x 150: its tower, where every window is one
// of the last 84 days (top right = today, lit = commits that day), its
// language, stars, last push, and where it stands in the city.
export function repoCard(theme, repo, data) {
  const { t, panel, ink, soft } = look(theme), W = 420, H = 150, today = data.today;
  const street = layoutCity(data), at = street.findIndex((b) => b.repo && !b.repo.private && b.repo.name === repo.name);
  const counts = repo.day_counts || {}, R = rng(hash('card:' + repo.name));
  const wall = t.buildings === 'language' ? repo.language_color || '#4b2275' : t.buildings[hash(repo.name) % t.buildings.length], dim = t.dwin && t.dwin !== 'wall' ? t.dwin : mix(wall, '#000000', 0.26);
  const hue = t.windowMode === 'contrib' ? null : t.win[hash('hue:' + repo.name) % t.win.length];
  const levels = t.levels || (hue ? [0.45, 0.65, 0.85, 1].map((k) => mix(dim, hue, k)) : t.win.slice(0, 4));
  const ground = t.ground.base || t.ground.colors?.[0] || '#3a2a1a', bx = 24, bw = 72, by = 22, gy = 134;
  let s = sky(t, W, H);
  if (t.mode !== 'light') for (let i = 0; i < 14; i++) s += E('circle', { cx: r1(R() * 122), cy: r1(R() * 90), r: 0.7, fill: '#ffffff', opacity: 0.7 });
  s += E('rect', { x: 0, y: gy, width: 122, height: H - gy, fill: ground }) + E('rect', { x: bx - 1.5, y: by - 3, width: bw + 3, height: 4, fill: mix(wall, '#ffffff', 0.25) }) + E('rect', { x: bx, y: by, width: bw, height: gy - by, fill: wall, ...(t.outline ? { stroke: t.outline } : {}) }) + E('rect', { x: bx + bw - 6, y: by, width: 6, height: gy - by, fill: '#000000', opacity: 0.16 });
  const paths = new Map(); let lit = 0;
  for (let i = 0; i < 84; i++) {
    const n = counts[iso(today, i)] || 0, col = 6 - (i % 7), row = Math.floor(i / 7), c = n ? levels[levelOf(n) - 1] : dim;
    if (n) lit += n;
    paths.set(c, (paths.get(c) || '') + `M${r1(bx + 5 + col * 8.6)} ${r1(by + 5 + row * 7.6)}h5v5h-5z`);
  }
  for (const [c, d] of paths) s += E('path', { d, fill: c });
  s += E('path', { d: `M${bx + bw / 2 - 6} ${gy}v-9.5h12v9.5z`, fill: mix(wall, '#000000', 0.5) }) + E('path', { d: `M${bx + bw / 2 - 9} ${gy - 9.5}h18l-2 -2.6h-14z`, fill: t.beacon });
  s += E('rect', { x: 122, y: 0, width: W - 122, height: H, fill: panel });
  const [name, size] = fit(repo.name, W - 122 - 34, 20, 12), lang = repo.language || 'No language yet';
  s += text(140, 34, size, ink, name, { 'font-weight': 700 }) + E('circle', { cx: 145, cy: 52, r: 5, fill: /^#[0-9a-f]{6}$/i.test(repo.language_color || '') ? repo.language_color : soft }) + text(156, 56, 12, ink, lang);
  s += text(140, 80, 12, ink, `${plural(lit, 'commit')} in 12 weeks`) + text(140, 98, 12, ink, `★ ${repo.stars || 0} · last push ${when(repo.pushed_at || today, today)}`);
  const [foot, fs] = fit(at >= 0 ? `Building ${at + 1} of ${street.length} in ${data.username}'s GitWorld` : `From ${data.username}'s GitWorld`, W - 122 - 34, 10.5, 8);
  s += text(140, 128, fs, soft, foot);
  return frame(W, H, `${repo.name}: ${lang}, ${plural(repo.stars || 0, 'star')}, ${plural(lit, 'commit')} in the last 12 weeks. A tower with a window for each day, from ${data.username}'s GitWorld.`, s);
}

// The week in one card, 420 x 170: a bar for each of the last 7 days, the
// total against the week before, the streak, and the busiest repo.
export function weekCard(theme, data) {
  const { t, panel, ink, soft, line } = look(theme), W = 420, H = 170, by = Object.fromEntries((data.calendar || []).map((d) => [d.date, d.count || 0]));
  const days = Array.from({ length: 7 }, (_, i) => iso(data.today, 6 - i)), n = days.map((d) => by[d] || 0), total = n.reduce((a, b) => a + b, 0), top = Math.max(1, ...n);
  const before = Array.from({ length: 7 }, (_, i) => by[iso(data.today, 7 + i)] || 0).reduce((a, b) => a + b, 0), up = total - before;
  const all = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.profile).map((r) => ({ r, k: days.reduce((a, d) => a + (r.day_counts?.[d] || 0), 0) })).sort((a, b) => b.k - a.k)[0];
  const best = all?.k ? (all.r.private ? 'a private repo' : all.r.name) : null, color = t.windowMode === 'contrib' ? t.win[2] : (t.levels || t.win)[0];
  const bar = t.mode === 'light' ? (t.levels ? t.levels[2] : t.win[Math.min(2, t.win.length - 1)]) : color;
  let s = E('rect', { width: W, height: H, fill: panel }) + E('rect', { width: W, height: 5, fill: bar });
  s += text(18, 30, 13, soft, `${data.username}'s week`) + text(18, 70, 34, ink, String(total), { 'font-weight': 700 }) + text(18 + String(total).length * 20.6 + 8, 70, 12, ink, total === 1 ? 'contribution' : 'contributions');
  s += text(18, 92, 11.5, soft, up > 0 ? `${up} more than the week before` : up < 0 ? `${-up} fewer than the week before` : 'the same as the week before') + text(18, 120, 12, ink, data.streak ? `${data.streak}-day streak` : 'no streak right now');
  if (best) { const [b, z] = fit(`Busiest: ${best}`, 218, 12, 9.5); s += text(18, 140, z, ink, b); }
  const x0 = 250, bw = 16, gap = 21.5, floor = 138, tall = 92;
  s += E('path', { d: `M${x0 - 4} ${floor + 0.5}h${r1(gap * 7 - 1)}`, stroke: line });
  days.forEach((d, i) => {
    const h = n[i] ? Math.max(5, (n[i] / top) * tall) : 2, x = r1(x0 + i * gap);
    s += E('rect', { x, y: r1(floor - h), width: bw, height: r1(h), rx: 2.5, fill: n[i] ? bar : line }) + (n[i] ? text(r1(x + bw / 2), r1(floor - h - 4), 9.5, ink, String(n[i]), { 'text-anchor': 'middle' }) : '') +
      text(r1(x + bw / 2), floor + 15, 10, i === 6 ? ink : soft, 'SMTWTFS'[new Date(d + 'T12:00:00Z').getUTCDay()], { 'text-anchor': 'middle', ...(i === 6 ? { 'font-weight': 700 } : {}) });
  });
  return frame(W, H, `${data.username}'s week: ${plural(total, 'contribution')}, ${up >= 0 ? up + ' more' : -up + ' fewer'} than the week before, a ${data.streak || 0}-day streak${best ? `, busiest repo ${best}` : ''}.`, s);
}

// The city's weather in a small badge. The weather is this week's activity,
// the same as the clouds over the city: 28 or more contributions is sunny,
// none is overcast, and three quiet days in a row bring rain.
export const WEATHER = ['Sunny', 'Mostly sunny', 'Partly cloudy', 'Cloudy', 'Overcast', 'Rainy'];
export function badge(theme, data) {
  const { t, panel, ink } = look(theme), k = drizzle(data) ? 5 : clamp(cloudCover(data), 0, 4), words = WEATHER[k] + (data.streak ? ` · ${data.streak}-day streak` : ''), W = Math.ceil(40 + words.length * 7.3 + 12), H = 30;
  const sun = (x, y, r) => E('g', { style: `transform-box:fill-box;transform-origin:center;animation:turn 24s linear infinite` }, E('circle', { cx: x, cy: y, r: r + 4, fill: 'none', stroke: '#ffd43b', 'stroke-width': 2, 'stroke-dasharray': '2 3.6', opacity: 0.9 })) + E('circle', { cx: x, cy: y, r, fill: '#ffc21a' });
  const cloud = (x, y, c, z = 1) => E('path', { transform: `translate(${x} ${y}) scale(${z})`, d: 'M-9 4a4 4 0 0 1 0.4 -8a6 6 0 0 1 11.4 -1.2a4.6 4.6 0 0 1 5.4 4.6a2.4 2.4 0 0 1 -0.4 4.6z', fill: c });
  const white = t.mode === 'light' ? '#a9b8c8' : '#e6edf5', grey = t.mode === 'light' ? '#8593a3' : '#aab6c4';
  const icon = [sun(20, 15, 5), sun(19, 14, 4.6) + cloud(24, 19, white, 0.55), sun(16, 12, 4) + cloud(22, 17.5, white, 0.85), cloud(20, 16, white), cloud(17, 13, grey, 0.8) + cloud(22, 17, white, 0.9),
    cloud(20, 12.5, grey, 0.95) + [14, 20, 26].map((x, i) => E('path', { d: `M${x} 19l-1.6 5`, stroke: '#5aa9ff', 'stroke-width': 1.6, 'stroke-linecap': 'round', style: `animation:tw 1.2s ease-in-out infinite;animation-delay:-${i * 0.4}s` })).join('')][k];
  return frame(W, H, `The weather in ${data.username}'s GitWorld: ${words}.`, E('rect', { width: W, height: H, fill: panel }) + icon + text(38, 19.4, 12, ink, words), '@keyframes turn{to{transform:rotate(360deg)}}').replace('rx="12"', 'rx="15"').replace('rx="11.5"', 'rx="14.5"');
}
