// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Things that turn up in the city on special days or when something special
// happens. Each piece is one entry:
//   id     its class in the picture (pc-<id>)
//   layer  where it's drawn: 'sky', 'back' (behind the towers), 'roof',
//          'late' (on the pavement, once the everyday things have their
//          places), 'under' (the strip below the road, while no train runs),
//          'fly' (crosses the sky behind the towers), 'front' (on the towers, behind the name signs), 'street' (needs a
//          road) or 'moving' (crosses the street)
//   first  true for a one-day piece that gets its place before the others
//   when   what it shows, from your data, or null when it isn't there
//   draw   the drawing, or '' when there's no free room for it
//   say    the sentence for the picture's description
// render.mjs places them, and only describes the ones that were drawn. The
// helpers come in as H (free places, colours, the picture's width).
import { E, anim, clamp, r1, rng, hash, esc, TOP } from './svg.mjs';

// Dates that move every year, looked up per year (Drik Panchang for the Hindu
// festivals; Eid is the expected date in India and can move a day with the
// moon). A year that isn't listed shows nothing: add it in your config under
// "festival_dates", e.g. { "eid": { "2031": "2031-01-25" } }.
const DATES = {
  'lunar-new-year': { 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03' },
  eid: { 2027: '2027-03-10', 2028: '2028-02-27', 2029: '2029-02-15', 2030: '2030-02-05' },
  'eid-al-adha': { 2027: '2027-05-17' },
  'raksha-bandhan': { 2027: '2027-08-17', 2028: '2028-08-04' },
  'ganesh-chaturthi': { 2027: '2027-09-04', 2028: '2028-08-23', 2030: '2030-09-01' },
  onam: { 2027: '2027-09-12' },
  navratri: { 2027: '2027-09-30', 2028: '2028-09-19' },
};
// Days from this year's date of a festival to today, or null if not known.
export function daysFrom(data, name) {
  const day = data.today || '', date = { ...DATES[name], ...(data.festival_dates?.[name] || {}) }[day.slice(0, 4)];
  return date ? Math.round((Date.parse(day) - Date.parse(date)) / 864e5) : null;
}
const md = (data) => (data.today || '').slice(5);
export const todayCount = (data) => (data.calendar || []).find((d) => d.date === data.today)?.count || 0;
const weekCount = (data) => (data.calendar || []).slice(-7).reduce((a, d) => a + (d.count || 0), 0);
const plural = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
const TRI = ['#ff9933', '#ffffff', '#138808'];
const activeDays = (data) => (data.calendar || []).slice(-7).filter((d) => d.count > 0).length;
const SKIN = ['#c68642', '#8d5524', '#e0ac69', '#a86b3c'];
const nameOf = (b) => (b.repo.private ? 'a private repo' : b.repo.name);
const real = (b) => b.repo && !b.repo.profile && !b.small;
// colours for a piece: pixel themes only have their own few
const tone = (t, c, k = 0) => (t.crisp ? (k ? t.win[t.win.length - 1] : t.dwin || t.win[0]) : c);
// a small standing person, feet on the pavement, `f` = 1 facing right
function person(cx, shirt, skin, { legs = '#2b3a55', hair = '#1b1410', skirt = '', f = 1 } = {}) {
  return (skirt ? E('path', { d: `M${r1(cx - 1.8)} 213.6h3.6l3 6.6q-4.8 1.6 -9.6 0z`, fill: skirt }) + E('path', { d: `M${r1(cx - 1.4)} 220v1.2h${1.2 * f}M${r1(cx + 1.4)} 220v1.2h${1.2 * f}`, stroke: skin, 'stroke-width': 0.9, fill: 'none' })
    : E('path', { d: `M${r1(cx - 1)} 214v7h${1.2 * f}M${r1(cx + 1)} 214v7h${1.2 * f}`, stroke: legs, 'stroke-width': 1.4, fill: 'none' })) +
    E('rect', { x: r1(cx - 2), y: 209, width: 4, height: 5.6, rx: 1.1, fill: shirt }) + E('circle', { cx: r1(cx), cy: 206.8, r: 2.1, fill: skin }) + E('path', { d: `M${r1(cx - 2.2)} 206.8a2.2 2.2 0 0 1 4.4 0q-2.2 -1.4 -4.4 0z`, fill: hair });
}
// a clay lamp with its flame
const diya = (x, y, lit) => E('path', { d: `M${r1(x - 2)} ${r1(y - 1.4)}h4q-0.4 1.6 -2 1.6t-2 -1.6z`, fill: '#b5562c' }) + (lit ? E('path', { d: `M${r1(x)} ${r1(y - 5)}q1.6 2 0 3.6q-1.6 -1.6 0 -3.6z`, fill: '#ffd43b', class: 'tw', style: 'animation-duration:1.3s' }) : '');
const heart = (x, y, k) => `M${r1(x)} ${r1(y + 3 * k)}C${r1(x - 4 * k)} ${r1(y)} ${r1(x - 2.6 * k)} ${r1(y - 3 * k)} ${r1(x)} ${r1(y - 1 * k)}C${r1(x + 2.6 * k)} ${r1(y - 3 * k)} ${r1(x + 4 * k)} ${r1(y)} ${r1(x)} ${r1(y + 3 * k)}z`;

// (a public-only city doesn't know its year)
const yearDays = (data) => (data.public_only ? [] : data.calendar || []).filter((d) => d.date.slice(0, 4) === (data.today || '').slice(0, 4));
const yearTotal = (data) => yearDays(data).reduce((a, d) => a + (d.count || 0), 0);
const MARKS = [50, 100, 250, 500, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000];
// The milestone this year's contributions passed today, or null.
export function passedToday(data) { const now = yearTotal(data), before = now - todayCount(data); return MARKS.filter((m) => before < m && now >= m).pop() || null; }
// A best streak of the year set today: longer than any before it, a week at least.
export function newBest(data) {
  let run = 0, best = 0; const k = data.streak || 0, days = yearDays(data);
  for (const d of days.slice(0, Math.max(0, days.length - k))) { run = d.count > 0 ? run + 1 : 0; best = Math.max(best, run); }
  return todayCount(data) > 0 && k >= 7 && k > best ? k : null;
}
const age = (data, iso) => (iso ? Math.floor((Date.parse(data.today) - Date.parse(iso.slice(0, 10))) / 864e5) : null);

// The medals hung from the city gate, for things that take a while.
export function medals(data) {
  const days = yearDays(data), out = [];
  let run = 0, best = 0;
  for (const d of days) { run = d.count > 0 ? run + 1 : 0; best = Math.max(best, run); }
  if (best >= 7) out.push({ id: 'streak', c: best >= 100 ? '#ffc53d' : best >= 30 ? '#ced4da' : '#cd7f32', words: `a ${best >= 100 ? 'gold' : best >= 30 ? 'silver' : 'bronze'} medal for a ${best}-day streak` });
  const langs = (data.languages || []).length;
  if (langs >= 5) out.push({ id: 'polyglot', c: '#4dabf7', words: `one for writing in ${langs} languages` });
  // a repo is revived when it gets a commit after 60 days without any
  const all = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.profile);
  const revived = all.filter((r) => { const k = Object.keys(r.day_counts || {}).filter((d) => r.day_counts[d] > 0).sort(); return k.some((d, i) => i && Date.parse(d) - Date.parse(k[i - 1]) >= 60 * 864e5); }).length;
  if (revived >= 3) out.push({ id: 'gardener', c: '#51cf66', words: `one for bringing ${revived} quiet repos back` });
  const months = new Set((data.calendar || []).filter((d) => d.count > 0).map((d) => d.date.slice(0, 7)));
  if (months.size >= 12) out.push({ id: 'key', c: '#ffc53d', words: 'the golden key to the city for contributing in every month of the past year' });
  return out;
}
// Two letters for a language, for its plate.
const SHORT = { JavaScript: 'JS', TypeScript: 'TS', Python: 'Py', 'Jupyter Notebook': 'Nb', 'C++': 'C+', 'C#': 'C#', HTML: '<>', CSS: '{}', SCSS: '{}', Shell: '$_', Kotlin: 'Kt', Ruby: 'Rb', Rust: 'Rs', Go: 'Go', Java: 'Ja', PHP: 'Ph', Dart: 'Da', Swift: 'Sw', R: 'R' };
const short = (l) => SHORT[l] || l.slice(0, 2);
const inkOn = (hex) => { const n = parseInt(String(hex).slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#14181f' : '#ffffff'; };
const india = (data) => /Kolkata|Calcutta/.test(data.timezone || '');
const bigger = (city) => [...city].filter((b) => b.repo && !b.small).sort((a, b) => b.w * b.h - a.w * a.h);

export const PIECES = [
  {
    // A Christmas tree on the pavement, 18 to 26 December: a bauble for each
    // contribution in the last 7 days (up to 14), a lit star once you've
    // contributed today.
    id: 'xtree', layer: 'street',
    when: (data) => (md(data) >= '12-18' && md(data) <= '12-26' ? { n: weekCount(data), today: todayCount(data) > 0 } : null),
    say: (q) => `A Christmas tree stands on the pavement with ${q.n ? `${plural(Math.min(14, q.n), 'bauble')} for this week's contributions` : 'no baubles yet: no contributions this week'}${q.today ? ', its star lit for today' : ''}.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.42, 14, 14);
      if (x == null) return '';
      H.mark(ctx, 'christmas tree', x - 13, 174, x + 13, 221.5);
      const crisp = t.crisp, leaf = crisp ? [t.dwin || t.win[0], t.dwin || t.win[0], t.dwin || t.win[0]] : ['#1f7a3d', '#239048', '#2aa655'], snow = crisp ? t.win[t.win.length - 1] : '#f4f8ff', gold = crisp ? t.win[t.win.length - 1] : '#ffd43b', cols = crisp ? t.win : ['#e5484d', '#4dabf7', '#ffd43b', '#f783ac', '#ffffff'];
      let s = E('path', { d: `M${r1(x - 2)} 216h4v-4h-4z`, fill: '#6b4a2b' }) + E('path', { d: `M${r1(x - 5)} 215.6h10l-1.2 5.6h-7.6z`, fill: crisp ? t.win[0] : '#b8383d' }) + E('path', { d: `M${r1(x - 5.4)} 215.2h10.8v1.6h-10.8z`, fill: gold });
      // three tiers of branches, widest at the bottom, a little snow on each
      [[213.5, 13, 15], [203.5, 10.2, 13.5], [194, 7.4, 13]].forEach(([y, w, h], i) => {
        s += E('path', { d: `M${r1(x - w)} ${y}Q${r1(x - w * 0.35)} ${r1(y - h * 0.45)} ${x} ${r1(y - h)}Q${r1(x + w * 0.35)} ${r1(y - h * 0.45)} ${r1(x + w)} ${y}Q${r1(x + w * 0.5)} ${r1(y + 2)} ${x} ${r1(y + 0.8)}Q${r1(x - w * 0.5)} ${r1(y + 2)} ${r1(x - w)} ${y}z`, fill: leaf[i] }) +
          E('path', { d: `M${r1(x - w)} ${y}q${r1(w * 0.3)} -2.4 ${r1(w * 0.55)} -4.2q-0.2 2.4 ${r1(-w * 0.55)} 4.2z`, fill: snow, opacity: 0.85 });
      });
      const spots = [[-8.6, 211.6], [-3.4, 212.4], [2.6, 212.2], [8, 211.4], [-5.4, 206.6], [0.4, 207.2], [5.4, 206.4], [-6, 202.2], [-1.2, 202.6], [4, 202.2], [-2.8, 197.4], [2.4, 197], [-2.4, 192.6], [2, 192.2]];
      // baubles spread over the whole tree however many there are
      const n = Math.min(14, q.n), order = [1, 6, 10, 3, 7, 13, 4, 9, 0, 11, 5, 12, 2, 8];
      s += E('path', { d: `M${r1(x - 6.6)} 209.4q7 3.4 12.6 -1M${r1(x - 5)} 200.2q5.4 2.8 9.4 -0.8M${r1(x - 3.2)} 190.8q3.4 1.8 6 -0.6`, stroke: gold, 'stroke-width': 0.6, fill: 'none', opacity: 0.8 });
      for (let i = 0; i < n; i++) { const [dx, y] = spots[order[i]]; s += E('circle', { cx: r1(x + dx), cy: y, r: 1.35, fill: cols[i % cols.length], class: i % 3 === 0 ? 'tw' : undefined, style: i % 3 === 0 ? `animation-duration:${r1(1.8 + (i % 4) * 0.5)}s` : undefined }); }
      const star = `M${x} 173.8l1.5 3.4 3.7 .3-2.8 2.4 .9 3.6-3.3-2-3.3 2 .9-3.6-2.8-2.4 3.7-.3z`;
      if (q.today) s += E('circle', { cx: x, cy: 178.6, r: 7, fill: gold, opacity: 0.25, class: 'tw', style: 'animation-duration:2.6s' });
      return s + E('path', { d: star, fill: q.today ? gold : H.mix(gold, '#000000', crisp ? 0 : 0.45) });
    },
  },
  {
    // Kites over the city on Makar Sankranti (14 and 15 January), one for
    // each repo pushed to in the last 30 days, up to 7.
    id: 'sankranti', layer: 'sky',
    when(data, city) {
      if (!['01-14', '01-15'].includes(md(data))) return null;
      const n = Math.min(7, city.filter((b) => b.repo && b.repo.days_since_push != null && b.repo.days_since_push <= 30).length);
      return n ? { n } : null;
    },
    say: (q) => `${plural(q.n, 'kite')} for Makar Sankranti ${q.n === 1 ? 'flies' : 'fly'} over the city, one for each repo pushed to in the last 30 days.`,
    draw(t, ctx, q, H) {
      const cols = t.crisp ? [[t.win[0], t.win[t.win.length - 1]]] : [['#e5484d', '#ffd43b'], ['#7c3aed', '#f783ac'], ['#0ea5e9', '#ffffff'], ['#f97316', '#fde047'], ['#16a34a', '#ffffff'], ['#db2777', '#fbbf24'], ['#2563eb', '#fb923c']];
      const R = rng(hash('sankranti:' + ctx.data.username));
      let s = '', n = 0;
      for (let i = 0; i < q.n; i++) {
        const at = H.skySpot(t, ctx, 17, 32, H.W * (0.1 + (0.8 * (i * 3 % 7)) / 6), [32, 40, 48, 56]);
        if (!at) continue;
        const { x, y } = at, cx = r1(x + 8.5), cy = r1(y + 9), [a, b] = cols[i % cols.length];
        H.mark(ctx, 'festival kite', x, y, x + 17, y + 32);
        // the Indian fighter kite: a square on its point, a bowed spar, a small fan tail, its line running off below
        s += E('g', { style: `transform-box:fill-box;transform-origin:50% 100%;animation:sway ${r1(2.6 + R() * 1.6)}s ease-in-out infinite;animation-delay:-${r1(R() * 3)}s` },
          E('path', { d: `M${cx} ${cy}q3 9 -1 13t2 9`, stroke: t.mode === 'light' ? '#7a8494' : '#dfe6f2', 'stroke-width': 0.4, fill: 'none', opacity: 0.8 }) +
          E('path', { d: `M${cx} ${r1(cy - 8)}l7.4 8l-7.4 8l-7.4 -8z`, fill: a }) + E('path', { d: `M${cx} ${r1(cy - 8)}l7.4 8h-14.8z`, fill: b }) +
          E('path', { d: `M${cx} ${r1(cy - 8)}v16M${r1(cx - 7.4)} ${cy}q7.4 -6 14.8 0`, stroke: '#3a2a1a', 'stroke-width': 0.5, fill: 'none' }) + E('path', { d: `M${cx} ${r1(cy + 6.4)}l3 5h-6z`, fill: b }));
        n++;
      }
      q.n = n;
      return s;
    },
  },
  {
    // The Indian flag on the pavement on Republic Day (26 January) and
    // Independence Day (15 August). Once you contribute that day, petals fall
    // from it, one for each contribution (up to 12).
    id: 'tricolour', layer: 'street',
    when: (data) => (['01-26', '08-15'].includes(md(data)) ? { day: md(data) === '01-26' ? 'Republic Day' : 'Independence Day', n: Math.min(12, todayCount(data)) } : null),
    say: (q) => `The Indian flag flies on the pavement for ${q.day}${q.n ? `, with ${plural(q.n, 'petal')} falling for today's contributions` : ''}.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.5, 6, 31);
      if (x == null) return '';
      H.mark(ctx, 'tricolour', x - 5, 164, x + 30, 221.5);
      const pole = t.crisp ? t.win[0] : t.mode === 'light' ? '#7a8494' : '#cbd5e1', step = t.crisp ? t.dwin || t.win[0] : '#b9ad99', c = t.crisp ? [t.win[0], t.win[t.win.length - 1], t.dwin || t.win[0]] : TRI;
      let s = E('path', { d: `M${r1(x - 5)} 221.4v-2.4h10v2.4zM${r1(x - 3.4)} 219v-2.2h6.8v2.2z`, fill: step }) + E('path', { d: `M${x} 217V166`, stroke: pole, 'stroke-width': 1.3 }) + E('circle', { cx: x, cy: 165.4, r: 1.5, fill: '#ffd166' });
      // 3:2 cloth, each band a slow wave
      const wave = (y) => `q7 -2.4 14 0t14 0`, back = 'q-7 2.4 -14 0t-14 0';
      s += E('g', { style: `transform-box:view-box;transform-origin:${x}px 176px;animation:clothwave 2.6s ease-in-out infinite` }, c.map((f, i) => { const y = 167.6 + i * 6.2; return E('path', { d: `M${r1(x + 0.6)} ${r1(y)}${wave(y)}v6.2${back}z`, fill: f }); }).join('') +
        E('path', { d: `M${r1(x + 14.6)} 174.8${'l0 0'}`, fill: 'none' }) + E('circle', { cx: r1(x + 14.6), cy: 176.9, r: 2.4, fill: 'none', stroke: t.crisp ? t.win[0] : '#000080', 'stroke-width': 0.5 }) +
        E('path', { d: Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 6; return `M${r1(x + 14.6 - Math.cos(a) * 2.2)} ${(176.9 - Math.sin(a) * 2.2).toFixed(1)}L${r1(x + 14.6 + Math.cos(a) * 2.2)} ${(176.9 + Math.sin(a) * 2.2).toFixed(1)}`; }).join(''), stroke: t.crisp ? t.win[0] : '#000080', 'stroke-width': 0.25 }));
      ctx.css.push('@keyframes clothwave{0%,100%{transform:skewY(-2.5deg)}50%{transform:skewY(2.5deg)}}');
      if (q.n) ctx.css.push('@keyframes petal{0%{transform:translate(0,0) rotate(0);opacity:0}12%{opacity:1}85%{opacity:1}100%{transform:translate(5px,34px) rotate(300deg);opacity:0}}');
      for (let i = 0; i < q.n; i++) s += E('ellipse', { cx: r1(x + 3 + ((i * 7) % 24)), cy: r1(186 + (i % 3)), rx: 1.3, ry: 0.8, fill: t.crisp ? t.win[i % t.win.length] : ['#ff9933', '#ffd43b', '#f783ac'][i % 3], class: 'fb', style: anim('petal', 5, { delay: r1((i * 5) / q.n) }) });
      return s;
    },
  },
  {
    // A dragon dance for Lunar New Year and the day after: one stretch of its
    // body for each of the last 7 days you contributed on, at least 2.
    id: 'dragondance', layer: 'moving',
    when(data) { const d = daysFrom(data, 'lunar-new-year'); return d === 0 || d === 1 ? { n: (data.calendar || []).slice(-7).filter((x) => x.count > 0).length } : null; },
    say: (q) => `A dragon dances down the street for Lunar New Year${q.n > 2 ? `, longer for contributions on ${q.n} of the last 7 days` : ''}.`,
    draw(t, ctx, q) {
      const k = Math.max(2, q.n), red = t.crisp ? t.dwin || t.win[0] : '#d92d20', gold = t.crisp ? t.win[t.win.length - 1] : '#ffd43b', skin = ['#c68642', '#8d5524', '#e0ac69'];
      ctx.css.push('@keyframes ripple{0%,100%{transform:translateY(0)}50%{transform:translateY(-3.6px)}}');
      let legs = '', body = '';
      // the tail is at the back (left), the head leads to the right
      for (let i = k; i >= 0; i--) {
        const x = -i * 9.5, st = `transform-box:fill-box;animation:ripple 1.1s ease-in-out infinite;animation-delay:-${r1(i * 0.19)}s`;
        const walk = (dir) => E('g', { style: `transform-box:view-box;transform-origin:${x}px 214px;animation:leg .5s ease-in-out infinite alternate${dir ? '-reverse' : ''}` }, E('path', { d: `M${x} 214v7`, stroke: '#1f2937', 'stroke-width': 1.5, 'stroke-linecap': 'round' }));
        legs += walk(0) + walk(1) + E('rect', { x: x - 1.9, y: 208.6, width: 3.8, height: 6, rx: 1, fill: gold }) + E('circle', { cx: x, cy: 206.6, r: 1.9, fill: skin[i % 3] }) + E('path', { d: `M${x + 1} 210v-9`, stroke: '#8b5a2b', 'stroke-width': 0.8 });
        const r = i === k ? 3 : 5;
        body += E('g', { style: st }, (i === k ? E('path', { d: `M${x - 2} 199l-7 -4l2.4 4.4l-2.8 3.6z`, fill: gold }) : '') + E('ellipse', { cx: x, cy: 199, rx: 6.2, ry: r, fill: red }) + E('path', { d: `M${x - 4} ${199 - r + 0.8}l2 -3l2 3l2 -3l2 3z`, fill: gold }) + E('path', { d: `M${x - 3.6} 199q1.8 2 3.6 0t3.6 0`, stroke: gold, 'stroke-width': 0.7, fill: 'none' }));
      }
      const head = E('g', { style: 'transform-box:fill-box;animation:ripple 1.1s ease-in-out infinite;animation-delay:-1s' },
        E('path', { d: 'M4 192q-6 1 -6 7q0 7 7 7.6l4 -2l7.6 1.2q2 -1.4 0.4 -2.8l-6 -1.6l7 -1.4q2.4 -2.4 -0.6 -3.8l-5.4 -0.6q-3 -4 -8 -3.6z', fill: red }) + E('path', { d: 'M3 192.6q-4 -4 -8 -3.4q3 1.6 4 5zM7 192.4q-1 -5 -5 -6.6q1.4 3 1.6 6.4z', fill: gold }) +
        E('circle', { cx: 8, cy: 195.8, r: 1.9, fill: '#ffffff' }) + E('circle', { cx: 8.6, cy: 195.8, r: 0.9, fill: '#111827' }) + E('path', { d: 'M9.4 202.4l1 -1.6l1 1.6l1 -1.6l1 1.6', stroke: '#ffffff', 'stroke-width': 0.7, fill: 'none' }) + E('path', { d: 'M16 198.6q4 -0.6 5 2.4M6 206q2 4 5 3.4', stroke: gold, 'stroke-width': 0.8, fill: 'none', 'stroke-linecap': 'round' }));
      return E('g', { style: anim('carL', 34, { delay: 15 }) }, legs + body + head);
    },
  },
  {
    // Ganesh Chaturthi and the 10 days after: Ganesha in a small pandal, with
    // a lamp lit for each of the last 7 days you contributed on.
    id: 'ganesh', layer: 'street',
    when(data) { const d = daysFrom(data, 'ganesh-chaturthi'); return d != null && d >= 0 && d <= 10 ? { n: activeDays(data) } : null; },
    say: (q) => `Ganesha sits in a pandal on the pavement for Ganesh Chaturthi, with ${q.n} of 7 lamps lit for the days contributed on this week.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.45, 18, 18);
      if (x == null) return '';
      H.mark(ctx, 'ganesh', x - 17, 178, x + 17, 221.5);
      const red = tone(t, '#c92a2a'), gold = tone(t, '#ffc53d', 1), skin = tone(t, '#f08c5a', 1), dhoti = tone(t, '#f59f00'), P = (dx, dy) => `${r1(x + dx)} ${r1(dy)}`;
      // the pandal: two posts, a scalloped canopy, a marigold garland, a back cloth
      let s = E('rect', { x: r1(x - 14), y: 187, width: 28, height: 31, fill: tone(t, '#7c1d3f') }) + E('path', { d: `M${P(-14, 187)}v31M${P(14, 187)}v31`, stroke: gold, 'stroke-width': 1.6 }) +
        E('path', { d: `M${P(-17, 188)}Q${P(-9, 183)} ${P(0, 178.4)}Q${P(9, 183)} ${P(17, 188)}q-2.1 3.4 -4.25 0q-2.1 3.4 -4.25 0q-2.1 3.4 -4.25 0q-2.1 3.4 -4.25 0q-2.1 3.4 -4.25 0q-2.1 3.4 -4.25 0q-2.1 3.4 -4.25 0q-2.1 3.4 -4.25 0z`, fill: red }) + E('path', { d: `M${P(-17, 188)}Q${P(-9, 183)} ${P(0, 178.4)}Q${P(9, 183)} ${P(17, 188)}`, stroke: gold, 'stroke-width': 0.8, fill: 'none' });
      for (let i = 0; i <= 8; i++) { const u = i / 8; s += E('circle', { cx: r1(x - 12.6 + 25.2 * u), cy: r1(191 + 4 * 4 * u * (1 - u) * 0.6), r: 1.1, fill: i % 2 ? gold : '#ff922b' }); }
      s += E('rect', { x: r1(x - 10), y: 214.6, width: 20, height: 2.2, rx: 0.6, fill: gold }) + E('path', { d: `M${P(-17, 221.4)}v-4.6h34v4.6z`, fill: tone(t, '#3b2314') });
      // Ganesha, seated: folded legs, round belly, large ears, curled trunk, crown
      s += E('ellipse', { cx: x, cy: 212.6, rx: 8, ry: 2.8, fill: dhoti }) + E('ellipse', { cx: x, cy: 208.8, rx: 5, ry: 4.6, fill: skin }) + E('path', { d: `M${P(-4.4, 206.6)}q-3.6 1 -3.4 4.2M${P(4.4, 206.6)}q3.6 0 3.4 -2.6`, stroke: skin, 'stroke-width': 1.9, fill: 'none', 'stroke-linecap': 'round' }) +
        E('ellipse', { cx: r1(x - 4.8), cy: 201.8, rx: 2.9, ry: 3.4, fill: skin }) + E('ellipse', { cx: r1(x + 4.8), cy: 201.8, rx: 2.9, ry: 3.4, fill: skin }) + E('ellipse', { cx: r1(x - 4.8), cy: 202, rx: 1.6, ry: 2.2, fill: H.mix('#f08c5a', '#7a2a1a', 0.35) }) + E('ellipse', { cx: r1(x + 4.8), cy: 202, rx: 1.6, ry: 2.2, fill: H.mix('#f08c5a', '#7a2a1a', 0.35) }) +
        E('circle', { cx: x, cy: 201.6, r: 3.9, fill: skin }) + E('path', { d: `M${P(0, 202.6)}q-0.6 5 -2.8 5.4q-2 0 -1.4 -1.8`, stroke: H.mix('#f08c5a', '#7a2a1a', 0.18), 'stroke-width': 1.9, fill: 'none', 'stroke-linecap': 'round' }) +
        E('path', { d: `M${P(1.4, 204.4)}l1.8 1.4`, stroke: '#ffffff', 'stroke-width': 0.9, 'stroke-linecap': 'round' }) + E('path', { d: `M${P(-1.9, 201.4)}h0.9M${P(1, 201.4)}h0.9`, stroke: '#2a1a10', 'stroke-width': 0.8 }) + E('path', { d: `M${P(0, 198.6)}v1.8`, stroke: red, 'stroke-width': 0.7 }) +
        E('path', { d: `M${P(-3.4, 198.8)}l0.6 -3.4l1.4 1.2l1.4 -3l1.4 3l1.4 -1.2l0.6 3.4z`, fill: gold }) + E('circle', { cx: r1(x + 7.6), cy: 207.4, r: 1.2, fill: '#fff3bf' });
      for (let i = 0; i < 7; i++) s += diya(x - 13.8 + i * 4.6, 221.2, i < q.n);
      return s;
    },
  },
  {
    // Garba on the nine nights of Navratri, skirts in that night's colour:
    // one dancer for each of the last 7 days you contributed on, 2 at least.
    id: 'garba', layer: 'street',
    when(data) { const d = daysFrom(data, 'navratri'); return d != null && d >= 0 && d <= 8 ? { n: clamp(activeDays(data), 2, 5), night: d + 1 } : null; },
    say: (q) => `${q.n} dancers in this night's colour do the garba on the pavement for night ${q.night} of Navratri.`,
    draw(t, ctx, q, H) {
      let n = q.n, x = null;
      for (; n >= 2 && x == null; n--) x = H.streetSpot(t, ctx, H.W * 0.4, n * 6 + 1, n * 6 + 1);
      if (x == null) return '';
      q.n = ++n;
      H.mark(ctx, 'garba', x - n * 6, 198, x + n * 6, 221.5);
      ctx.css.push('@keyframes garba{0%,100%{transform:translateX(-1.6px) rotate(-7deg)}50%{transform:translateX(1.6px) rotate(7deg)}}@keyframes sticks{0%,60%,100%{transform:rotate(-24deg)}80%{transform:rotate(14deg)}}');
      const cols = ['#f59f00', '#2f9e44', '#868e96', '#ff922b', '#f8f9fa', '#e03131', '#1971c2', '#e64980', '#7048e8'], c = tone(t, cols[q.night - 1], 1), top = tone(t, H.mix(cols[q.night - 1], '#000000', 0.3));
      let s = '';
      for (let i = 0; i < n; i++) {
        const cx = r1(x - (n - 1) * 6 + i * 12), f = i % 2 ? -1 : 1;
        const stick = (side) => E('g', { style: `transform-box:view-box;transform-origin:${r1(cx + side * 1.8)}px 210.4px;animation:sticks 1.2s ease-in-out infinite${side < 0 ? ' reverse' : ''}` }, E('path', { d: `M${r1(cx + side * 1.8)} 210.4l${side * 2.2} -3.4`, stroke: SKIN[i % 4], 'stroke-width': 1.1, 'stroke-linecap': 'round' }) + E('path', { d: `M${r1(cx + side * 4)} 207.4l${side * 0.6} -6`, stroke: '#e8c07a', 'stroke-width': 0.8 }));
        s += E('g', { style: `transform-box:view-box;transform-origin:${cx}px 221px;animation:garba 1.2s ease-in-out infinite;animation-delay:-${r1((i % 2) * 0.6)}s` },
          person(cx, top, SKIN[i % 4], { skirt: c, f }) + E('path', { d: `M${r1(cx - 4)} 218.8q4 1.4 8 0`, stroke: t.crisp ? t.win[0] : '#ffd43b', 'stroke-width': 0.7, fill: 'none' }) + stick(1) + stick(-1));
      }
      return s;
    },
  },
  {
    // A lit gate for Durga Puja (the last days of Navratri and Dussehra):
    // the more you contributed this week, the more of its bulbs are lit.
    id: 'durga', layer: 'street',
    when(data) { const d = daysFrom(data, 'navratri'); return d != null && d >= 5 && d <= 9 ? { n: Math.min(24, weekCount(data)) } : null; },
    say: (q) => `A gate of lights stands for Durga Puja, ${q.n} of its 24 bulbs lit for this week's contributions.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.68, 17, 17);
      if (x == null) return '';
      H.mark(ctx, 'durga puja', x - 16, 176, x + 16, 221.5);
      const wood = tone(t, '#9c2f4a'), gold = tone(t, '#ffd43b', 1), off = t.crisp ? t.dwin || t.win[0] : '#5b4636', lamp = ['#ffd43b', '#ff6b6b', '#63e6be', '#74c0fc'];
      let s = E('path', { d: `M${r1(x - 16)} 221.4V194Q${x} 172 ${r1(x + 16)} 194V221.4h-6.4V199Q${x} 184 ${r1(x - 9.6)} 199V221.4z`, fill: wood }) + E('path', { d: `M${r1(x - 17)} 221.4h8.4v-1.8h-8.4zM${r1(x + 8.6)} 221.4h8.4v-1.8h-8.4z`, fill: gold }) +
        // the trident on top, and a drum either side of the way in
        E('path', { d: `M${x} 184.4V176.6M${r1(x - 2.6)} 177.4q0 3.4 2.6 3.4t2.6 -3.4`, stroke: gold, 'stroke-width': 0.9, fill: 'none' });
      for (let i = 0; i < 24; i++) {
        const a = i / 23, up = a < 0.3 || a > 0.7, u = a < 0.3 ? a / 0.3 : a > 0.7 ? (1 - a) / 0.3 : (a - 0.3) / 0.4;
        const px = up ? x + (a < 0.3 ? -12.8 : 12.8) : x - 12.8 + 25.6 * u, py = up ? 218 - u * 21 : 196.4 - 4 * u * (1 - u) * 9.6, lit = i < q.n;
        s += E('circle', { cx: r1(px), cy: r1(py), r: 1, fill: lit ? (t.crisp ? gold : lamp[i % 4]) : off, class: lit && i % 2 ? 'tw' : undefined, style: lit && i % 2 ? `animation-duration:${r1(1 + (i % 3) * 0.4)}s` : undefined });
      }
      // dhak drummer in the gateway
      return s + person(x - 1, tone(t, '#ffffff', 1), SKIN[1], { legs: tone(t, '#e8590c') }) + E('rect', { x: r1(x + 0.8), y: 211, width: 5.4, height: 4, rx: 1.6, fill: tone(t, '#e03131') }) + E('path', { d: `M${r1(x + 1.6)} 211v4M${r1(x + 5.4)} 211v4`, stroke: gold, 'stroke-width': 0.6 });
    },
  },
  {
    // Raksha Bandhan: a rakhi tied round the two repos pushed to most recently.
    id: 'rakhi', layer: 'front',
    when(data, city) {
      if (daysFrom(data, 'raksha-bandhan') !== 0) return null;
      const two = city.filter((b) => real(b) && b.w >= 20 && b.repo.days_since_push != null).sort((a, b) => a.repo.days_since_push - b.repo.days_since_push || a.x - b.x).slice(0, 2);
      return two.length === 2 ? { two } : null;
    },
    say: (q) => (q.two.length === 1 ? `A rakhi is tied round ${nameOf(q.two[0])}, one of the two repos pushed to most recently, for Raksha Bandhan.` : `Matching rakhis are tied round ${q.two.every((b) => b.repo.private) ? 'two private repos' : q.two.map(nameOf).join(' and ')}, the two repos pushed to most recently, for Raksha Bandhan.`),
    draw(t, ctx, q, H) {
      const at = q.two.map((b) => { const c = ctx.city.find((o) => o.x === b.x) || b; return [c, H.wallSpot(ctx, c, 14, 14, 165), b]; }).filter(([, p]) => p);
      if (!at.length) return '';
      q.two = at.map((o) => o[2]);
      const red = tone(t, '#e03131', 1), gold = tone(t, '#ffd43b', 1), pink = tone(t, '#f06595');
      return at.map(([b, p]) => {
        const cx = r1(p.x + 7), cy = r1(p.y + 7);
        H.mark(ctx, 'rakhi', p.x, p.y, p.x + 14, p.y + 14);
        return E('path', { d: `M${b.x} ${r1(cy - 0.9)}h${b.w}v1.8h-${b.w}z`, fill: red }) + E('path', { d: `M${b.x} ${cy}h${b.w}`, stroke: gold, 'stroke-width': 0.5, 'stroke-dasharray': '1.6 1.4' }) +
          Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5; return E('circle', { cx: r1(cx + Math.cos(a) * 4.6), cy: r1(cy + Math.sin(a) * 4.6), r: 1.9, fill: i % 2 ? pink : red }); }).join('') +
          E('circle', { cx, cy, r: 4, fill: gold }) + E('circle', { cx, cy, r: 2.4, fill: tone(t, '#2f9e44') }) + E('circle', { cx, cy, r: 1.1, fill: '#ffffff', class: 'tw', style: 'animation-duration:2s' });
      }).join('');
    },
  },
  {
    // Eid lanterns under a crescent on Eid al-Fitr and the day after, and on
    // Eid al-Adha: one lit for each of the last 7 days you contributed on.
    id: 'eid', layer: 'street',
    when(data) { const f = daysFrom(data, 'eid'), a = daysFrom(data, 'eid-al-adha'); return f === 0 || f === 1 || a === 0 ? { n: activeDays(data) } : null; },
    say: (q) => `Eid lanterns hang under a crescent on the pavement, ${q.n} of 7 lit for the days contributed on this week.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.5, 24, 24);
      if (x == null) return '';
      H.mark(ctx, 'eid lanterns', x - 23, 171, x + 23, 221.5);
      const green = tone(t, '#0b7a5b'), gold = tone(t, '#ffd43b', 1), glow = t.crisp ? gold : '#ffe8a3', off = t.crisp ? t.dwin || t.win[0] : '#4a5568', c = ['#e8590c', '#7048e8', '#0c8599', '#e64980'];
      let s = E('path', { d: `M${r1(x - 22)} 221.4V190M${r1(x + 22)} 221.4V190`, stroke: green, 'stroke-width': 2 }) + E('path', { d: `M${r1(x - 24.6)} 221.6h5.2v-2h-5.2zM${r1(x + 19.4)} 221.6h5.2v-2h-5.2z`, fill: gold }) +
        E('path', { d: `M${r1(x - 23)} 191q4 -6 11.5 -6t11.5 -4.6q4 4.6 11.5 4.6t11.5 6v2.4q-4 -5.6 -11.5 -5.6t-11.5 -3.6q-4 3.6 -11.5 3.6t-11.5 5.6z`, fill: green }) +
        // the crescent and star over the middle
        E('path', { d: `M${r1(x + 1.4)} 171.2a4.2 4.2 0 1 0 2.8 6.8a3.6 3.6 0 1 1 -2.8 -6.8z`, fill: gold }) + E('path', { d: `M${r1(x + 4.4)} 172.4l0.6 1.3 1.4 .1-1 .9 .3 1.4-1.3-.7-1.3 .7 .3-1.4-1-.9 1.4-.1z`, fill: gold });
      for (let i = 0; i < 7; i++) {
        const lx = r1(x - 18 + i * 6), drop = [3, 9, 5, 12, 5, 9, 3][i], y0 = [188.4, 187, 186.6, 183.6, 186.6, 187, 188.4][i], y = r1(y0 + drop), lit = i < q.n;
        s += E('path', { d: `M${lx} ${y0}V${y}`, stroke: gold, 'stroke-width': 0.4 }) + (lit && !t.crisp ? E('circle', { cx: lx, cy: r1(y + 4), r: 4.4, fill: glow, opacity: 0.3, class: 'tw', style: `animation-duration:${r1(2 + (i % 3) * 0.6)}s` }) : '') +
          E('path', { d: `M${r1(lx - 1)} ${y}h2l1.4 2l-0.8 4h-3.2l-0.8 -4z`, fill: lit ? (t.crisp ? gold : c[i % 4]) : off }) + E('path', { d: `M${r1(lx - 0.7)} ${r1(y + 2.2)}h1.4v2.8h-1.4z`, fill: lit ? glow : off }) + E('path', { d: `M${lx} ${r1(y + 6)}v1.8`, stroke: gold, 'stroke-width': 0.6 });
      }
      return s;
    },
  },
  {
    // Pongal, 14 to 17 January: a clay pot boiling over on a wood fire, more
    // the more you've contributed today, with sugarcane either side.
    id: 'pongal', layer: 'street',
    when: (data) => (md(data) >= '01-14' && md(data) <= '01-17' ? { n: todayCount(data) } : null),
    say: (q) => `A pot of pongal ${q.n ? `boils over for today's ${plural(q.n, 'contribution')}` : "warms on the fire, waiting for today's first contribution"}, between stalks of sugarcane.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.3, 13, 13);
      if (x == null) return '';
      H.mark(ctx, 'pongal', x - 12.5, 184, x + 12.5, 221.5);
      const cane = tone(t, '#6b8e23'), leaf = tone(t, '#2f9e44', 1), clay = tone(t, '#b5562c'), foam = t.crisp ? t.win[t.win.length - 1] : '#fffaf0', k = Math.min(1, q.n / 8);
      let s = '';
      for (const f of [-1, 1]) s += E('path', { d: `M${r1(x + f * 10)} 221.4L${r1(x + f * 7.6)} 192`, stroke: cane, 'stroke-width': 1.8 }) + E('path', { d: [214, 207, 200].map((y) => `M${r1(x + f * (10 - (221.4 - y) * 0.082) - 1)} ${y}h2`).join(''), stroke: H.mix('#6b8e23', '#000000', 0.4), 'stroke-width': 0.6 }) +
        E('path', { d: `M${r1(x + f * 7.6)} 192.6q${f * 1} -6 ${f * 5} -7.4M${r1(x + f * 7.6)} 192.6q${-f * 2} -6 ${-f * 5} -5.6M${r1(x + f * 7.6)} 192.6q0 -5 ${f * 0.6} -8.4`, stroke: leaf, 'stroke-width': 1.1, fill: 'none', 'stroke-linecap': 'round' });
      s += E('path', { d: `M${r1(x - 6)} 220.6l12 -1.6M${r1(x - 6)} 219l12 1.6`, stroke: '#6b4a2b', 'stroke-width': 1.6, 'stroke-linecap': 'round' }) + E('path', { d: `M${r1(x - 4)} 219q-1 -3 1 -4.6q0.4 1.8 1.6 1q0.4 -1.8 1.4 -2.6q0.8 1.6 2 1.6q1.6 1.8 0.6 4.6z`, fill: '#ff922b', class: 'tw', style: 'animation-duration:0.9s' }) +
        E('path', { d: `M${r1(x - 5.6)} 206h11.2q3 7 -1.8 9.8h-7.6q-4.8 -2.8 -1.8 -9.8z`, fill: clay }) + E('path', { d: `M${r1(x - 6)} 204.4h12v1.8h-12z`, fill: H.mix('#b5562c', '#ffffff', 0.25) }) + E('path', { d: `M${r1(x - 6)} 210.6l2 -1.6l2 1.6l2 -1.6l2 1.6l2 -1.6l2 1.6`, stroke: '#ffffff', 'stroke-width': 0.6, fill: 'none' });
      if (q.n) s += E('path', { d: `M${r1(x - 6)} 204.6q-0.4 ${r1(-2 - 3 * k)} 3 ${r1(-2 - 2 * k)}q3 ${r1(-2 - k)} 5 0q4 0 4 ${r1(2 + 2 * k)}v${r1(1 + 6 * k)}q-1.2 1.4 -2 0v${r1(-4 * k)}h-8.4v${r1(5 * k)}q-1 1.2 -1.8 0z`, fill: foam }) +
        [-2.4, 0.4, 3].map((d, i) => E('path', { d: `M${r1(x + d)} ${r1(199 - 3 * k)}q1.4 -2 0 -4t0 -3.6`, stroke: foam, 'stroke-width': 0.6, fill: 'none', opacity: 0.7, class: 'tw', style: `animation-duration:${1.6 + i * 0.4}s` })).join('');
      return s;
    },
  },
  {
    // Onam: a flower carpet, one ring of petals for each of the last 7 days
    // you contributed on, with a brass lamp beside it.
    id: 'onam', layer: 'street',
    when(data) { const d = daysFrom(data, 'onam'); return d != null && d >= -1 && d <= 1 ? { n: activeDays(data) } : null; },
    say: (q) => `A flower carpet for Onam lies on the pavement, ${q.n ? `${plural(q.n, 'ring')} wide for the days contributed on this week` : 'only just begun: no contributions this week'}.`,
    draw(t, ctx, q, H) {
      const k = Math.max(1, q.n), step = H.W < 900 ? 1.3 : 2.4, rx = 5 + k * step, x = H.streetSpot(t, ctx, H.W * 0.42, rx + 9, rx + 1);
      if (x == null) return '';
      H.mark(ctx, 'onam', x - rx - 8.6, 198, x + rx, 221.5);
      const c = t.crisp ? t.win : ['#ffd43b', '#e8590c', '#ffffff', '#d6336c', '#ffa94d', '#7048e8', '#2f9e44'], brass = tone(t, '#d4a017', 1);
      let s = '';
      for (let i = k; i >= 0; i--) {
        const a = (5 + i * step) * (i ? 1 : 0.8), b = a * 0.24, n = 10 + i * 4;
        s += E('ellipse', { cx: x, cy: 217, rx: r1(a), ry: r1(b), fill: c[i % c.length] });
        if (i) s += Array.from({ length: n }, (_, j) => { const u = (j * 2 * Math.PI) / n; return E('circle', { cx: r1(x + Math.cos(u) * (a - 0.7)), cy: r1(217 + Math.sin(u) * (b - 0.2)), r: 0.7, fill: H.mix(c[i % c.length], '#ffffff', 0.4) }); }).join('');
      }
      const lx = r1(x - rx - 5);
      return s + E('path', { d: `M${lx} 219.6V202M${r1(lx - 3.4)} 220.8h6.8M${r1(lx - 3)} 208h6`, stroke: brass, 'stroke-width': 1.3, 'stroke-linecap': 'round' }) + E('path', { d: `M${r1(lx - 3)} 203.4h6q-0.6 1.8 -3 1.8t-3 -1.8z`, fill: brass }) + [-2.4, 0, 2.4].map((d, i) => E('path', { d: `M${r1(lx + d)} 199.4q1.2 1.8 0 3.6q-1.2 -1.8 0 -3.6z`, fill: '#ff922b', class: 'tw', style: `animation-duration:${1.1 + i * 0.3}s` })).join('');
    },
  },
  {
    // Valentine's Day: hearts rise from the repo you've committed to most in
    // the last 30 days, and from any repo that got a star in the last 14.
    id: 'hearts', layer: 'front',
    when(data, city) {
      if (md(data) !== '02-14') return null;
      const end = Date.parse(data.today), n = (b) => Object.entries(b.repo.day_counts || {}).reduce((a, [d, c]) => { const k = (end - Date.parse(d)) / 864e5; return a + (k >= 0 && k < 30 ? c : 0); }, 0);
      const best = city.filter(real).map((b) => [b, n(b)]).filter((q) => q[1] > 0).sort((a, b) => b[1] - a[1])[0]?.[0];
      const star = city.filter((b) => real(b) && b !== best && b.repo.last_starred_at && end - Date.parse(b.repo.last_starred_at) < 14 * 864e5);
      return best || star.length ? { best, star } : null;
    },
    say: (q) => `Hearts rise for Valentine's Day from ${[q.best && `${nameOf(q.best)}, the repo with the most commits this past month`, q.star.length && `${plural(q.star.length, 'repo')} with a new star`].filter(Boolean).join(', and from ')}.`,
    draw(t, ctx, q, H) {
      ctx.css.push('@keyframes heartup{0%{transform:translate(0,0) scale(.5);opacity:0}15%{opacity:1}70%{opacity:1}100%{transform:translate(4px,-34px) scale(1.1);opacity:0}}');
      const c = t.crisp ? t.win : ['#ff4d6d', '#ff8fab', '#e5383b'];
      return [q.best, ...q.star].filter(Boolean).map((b) => Array.from({ length: 6 }, (_, i) => E('path', { d: heart(b.x + b.w * (0.14 + 0.144 * i), b.y - 5, 1.1 + (i % 3) * 0.3), fill: c[i % c.length], class: 'fb', style: anim('heartup', 4.2, { timing: 'ease-out', delay: r1((i * 4.2 * 5) / 6) }) })).join('')).join('');
    },
  },
  {
    // April Fools' Day: a rubber duck as big as a bus swims up the road, with
    // a duckling behind it for each contribution today (up to 5).
    id: 'duck', layer: 'moving',
    when: (data) => (md(data) === '04-01' ? { n: Math.min(5, todayCount(data)) } : null),
    say: (q) => `A giant rubber duck swims up the road for April Fools' Day${q.n ? `, followed by ${plural(q.n, 'duckling')} for today's contributions` : ''}.`,
    draw(t, ctx, q) {
      const y = tone(t, '#ffd43b', 1), wing = tone(t, '#f5b700'), bill = tone(t, '#ff7a1a');
      const duck = (cx, k, d) => E('g', { transform: `translate(${r1(cx)} 233) scale(${k})` }, E('g', { style: `animation:bob 1.6s ease-in-out infinite;animation-delay:-${d}s` },
        E('path', { d: 'M-15 -7q-3 -4 -1 -6q4 3 9 1.4q8 -2 13 0q8 3 6 9q-2 5 -12 5h-6q-9 0 -9 -9.4z', fill: y }) + E('circle', { cx: 6, cy: -16, r: 7, fill: y }) + E('path', { d: 'M12 -17.6q5 -0.6 6.6 1q-1.6 2.6 -6.6 2.4z', fill: bill }) + E('circle', { cx: 8, cy: -18, r: 1.3, fill: '#1b1410' }) + E('circle', { cx: 8.4, cy: -18.4, r: 0.4, fill: '#ffffff' }) + E('path', { d: 'M-8 -6q6 -5 11 0q-1 5 -6 5q-4 0 -5 -5z', fill: wing })) +
        E('path', { d: 'M-17 2.4q4 -2.4 8 0t8 0t8 0t8 0', stroke: t.crisp ? t.win[0] : '#7fc8f8', 'stroke-width': 1, fill: 'none', opacity: 0.9 }));
      // the duck leads, the ducklings swim behind it
      return E('g', { style: anim('carL', 30, { delay: 14 }) }, Array.from({ length: q.n }, (_, i) => duck(-26 - i * 10, 0.36, r1(i * 0.3))).join('') + duck(0, 1.15, 0));
    },
  },
  {
    // Pi Day: a pie cools on the roof of your oldest repo.
    id: 'pie', layer: 'roof',
    when(data, city) {
      if (md(data) !== '03-14') return null;
      const list = city.filter((b) => real(b) && b.w >= 24 && b.repo.created_at).sort((a, b) => Date.parse(a.repo.created_at) - Date.parse(b.repo.created_at));
      return list.length ? { list } : null;
    },
    say: (q) => `A pie cools on the roof of ${nameOf(q.on || q.list[0])}, ${!q.on || q.on === q.list[0] ? 'the oldest repo' : 'the oldest repo with room on its roof'}, for Pi Day.`,
    draw(t, ctx, q, H) {
      const K = H.W < 900 ? 0.72 : 1;
      for (const o of q.list) {
        const b = ctx.city.find((c) => c.x === o.x) || o;
        if (H.roofTaken(ctx, b)) continue;
        const at = H.roofX(ctx, b, 9.4 * K, [17 * K, 14 * K], [0.62, 0.7, 0.5, 0.38, 0.78, 0.3, 0.22]);
        if (!at) continue;
        q.on = o;
        const { x, base } = at, y = base, small = (g) => (K === 1 ? g : E('g', { transform: `translate(${r1(x * (1 - K))} ${r1(y * (1 - K))}) scale(${K})` }, g)), crust = tone(t, '#e0a04a', 1), dark = tone(t, '#b87333');
        H.mark(ctx, 'pie', x - 9.4 * K, y - 14 * K, x + 9.4 * K, y);
        return small(E('path', { d: `M${r1(x - 9)} ${r1(y - 5)}h18l-2.6 5h-12.8z`, fill: t.crisp ? t.win[0] : '#adb5bd' }) + E('path', { d: `M${r1(x - 9)} ${r1(y - 5)}q1 -5.4 9 -5.8q8 0.4 9 5.8z`, fill: crust }) +
          E('path', { d: `M${r1(x - 9.4)} ${r1(y - 5)}${'q1.2 -2 2.35 0'.repeat(8)}`, fill: dark, stroke: dark, 'stroke-width': 0.6 }) +
          E('path', { d: `M${r1(x - 2.6)} ${r1(y - 8.4)}q0.6 -1.2 1.6 -1h3.8M${r1(x - 1)} ${r1(y - 9.4)}v3M${r1(x + 1.4)} ${r1(y - 9.4)}v2.2q0 0.8 1 0.6`, stroke: '#5b3415', 'stroke-width': 0.8, fill: 'none', 'stroke-linecap': 'round' }) +
          [-3, 0.4, 3.6].map((d, i) => E('path', { d: `M${r1(x + d)} ${r1(y - 11.6)}q1 -1.2 0 -2.4`, stroke: '#ffffff', 'stroke-width': 0.5, fill: 'none', opacity: 0.7, class: 'tw', style: `animation-duration:${1.6 + i * 0.4}s` })).join(''));
      }
      return '';
    },
  },
  {
    // Programmers' Day, the 256th day of the year: a board of 8 lights shows
    // today's contributions in binary.
    id: 'binary', layer: 'street', first: true,
    when(data) { const day = data.today || ''; return day && Math.round((Date.parse(day) - Date.parse(day.slice(0, 4) + '-01-01')) / 864e5) === 255 ? { n: Math.min(255, todayCount(data)) } : null; },
    say: (q) => `For Programmers' Day, a board of 8 lights shows today's ${plural(q.n, 'contribution')} in binary: ${q.n.toString(2).padStart(8, '0')}.`,
    draw(t, ctx, q, H) {
      const K = H.W < 900 ? 0.76 : 1, x = H.streetSpot(t, ctx, H.W * 0.45, 25 * K, 25 * K);
      if (x == null) return '';
      H.mark(ctx, 'binary board', x - 24.4 * K, H.up(187, K), x + 24.4 * K, 221.5);
      const bits = q.n.toString(2).padStart(8, '0'), on = t.crisp ? t.win[t.win.length - 1] : '#3ddc84', off = t.crisp ? t.dwin || t.win[0] : '#1f2d3a', frame = t.crisp ? t.win[0] : '#8b949e', bg = t.crisp ? '#0f380f' : '#0b0f14';
      return E('g', { transform: H.atScale(x, K) }, E('path', { d: `M${r1(x - 16)} 221.4V206M${r1(x + 16)} 221.4V206`, stroke: frame, 'stroke-width': 1.6 }) + E('rect', { x: r1(x - 24), y: 187.4, width: 48, height: 19, rx: 1.8, fill: bg, stroke: frame, 'stroke-width': 0.8 }) +
        [...bits].map((b, i) => E('circle', { cx: r1(x - 19.25 + i * 5.5), cy: 193.4, r: 2, fill: b === '1' ? on : off, class: b === '1' ? 'tw' : undefined, style: b === '1' ? 'animation-duration:2.4s' : undefined }) + E('text', { x: r1(x - 19.25 + i * 5.5), y: 203.6, 'font-family': 'monospace', 'font-size': 6, 'font-weight': 700, fill: b === '1' ? on : frame, 'text-anchor': 'middle' }, b)).join(''));
    },
  },
  {
    // Earth Day: a planter with a globe, and a sapling for each repo pushed
    // to in the last 30 days (up to 6).
    id: 'earthday', layer: 'street',
    when(data, city) { return md(data) === '04-22' ? { n: Math.min(6, city.filter((b) => real(b) && b.repo.days_since_push != null && b.repo.days_since_push <= 30).length) } : null; },
    say: (q) => `A planter with a globe marks Earth Day${q.n ? `, with ${plural(q.n, 'sapling')} for the repos pushed to in the last 30 days` : ''}.`,
    draw(t, ctx, q, H) {
      const half = 7 + q.n * 3, x = H.streetSpot(t, ctx, H.W * 0.42, half, half);
      if (x == null) return '';
      H.mark(ctx, 'earth day', x - half, 195, x + half, 221.5);
      const leaf = [tone(t, '#40c057', 1), tone(t, '#2f9e44', 1)], sea = t.crisp ? t.win[0] : '#339af0';
      let s = E('path', { d: `M${r1(x - half + 0.6)} 215h${r1(2 * half - 1.2)}l-1.4 6.4h${r1(-2 * half + 4)}z`, fill: tone(t, '#a9714b') }) + E('path', { d: `M${r1(x - half)} 214h${r1(2 * half)}v1.8h${r1(-2 * half)}z`, fill: H.mix('#a9714b', '#000000', 0.25) });
      s += E('path', { d: `M${x} 214v-3.6`, stroke: '#6b4a2b', 'stroke-width': 1.2 }) + E('circle', { cx: x, cy: 204.4, r: 6.4, fill: sea }) + E('path', { d: `M${r1(x - 5)} 201q2 -2.6 5 -2.2q1.6 2 -0.4 3.2q-2.4 0.4 -2 2.8q-2.2 0.4 -2.6 -3.8zM${r1(x + 1.4)} 203.4q2.6 -1.6 4.6 0q-0.2 4 -3.4 5.6q-2 -2.4 -1.2 -5.6zM${r1(x - 3.4)} 208q2 -0.8 2.6 1.4l-0.8 0.8z`, fill: leaf[0] });
      for (let i = 0; i < q.n; i++) {
        const sx = r1(x + (i % 2 ? 1 : -1) * (9.6 + Math.floor(i / 2) * 6)), h = 6 + (i % 3) * 1.4;
        s += E('path', { d: `M${sx} 214v${r1(-h)}`, stroke: '#5c7a29', 'stroke-width': 0.9 }) + E('path', { d: `M${sx} ${r1(214 - h)}q-3.6 -0.4 -3.4 -3.4q3.4 0 3.4 3.4q0 -3.8 3.6 -4q0 3.6 -3.6 4z`, fill: leaf[i % 2] }) + E('path', { d: `M${sx} ${r1(214 - h * 0.45)}q2.4 -0.2 2.6 -2.2q-2.4 0 -2.6 2.2z`, fill: leaf[1] });
      }
      return s;
    },
  },
  {
    // October's pumpkin patch: a pumpkin for every 5 contributions this month,
    // up to 6. (The Halloween theme has pumpkins of its own.)
    id: 'patch', layer: 'street',
    when(data) { const m = (data.today || '').slice(0, 7); if (m.slice(5) !== '10') return null; const n = Math.min(6, Math.floor((data.calendar || []).filter((d) => d.date.startsWith(m)).reduce((a, d) => a + (d.count || 0), 0) / 5)); return n ? { n } : null; },
    say: (q) => `${plural(q.n, 'pumpkin')} ${q.n === 1 ? 'has' : 'have'} grown on the pavement this October, one for every 5 contributions.`,
    draw(t, ctx, q, H) {
      if (t.features.some((f) => (Array.isArray(f) ? f[0] : f) === 'pumpkins')) return '';
      const row = Math.ceil(q.n / 2) + (q.n > 2 ? 1 : 0), cols = Math.min(q.n, row), half = cols * 4.4 + 1.5, x = H.streetSpot(t, ctx, H.W * 0.36, half, half);
      if (x == null) return '';
      H.mark(ctx, 'pumpkins', x - half, q.n > cols ? 206 : 212, x + half, 221.5);
      const o = tone(t, '#f3722c', 1), dk = tone(t, '#d4551a'), one = (cx, cy, k) => E('ellipse', { cx: r1(cx), cy: r1(cy), rx: r1(4.2 * k), ry: r1(3.4 * k), fill: o }) + E('path', { d: `M${r1(cx)} ${r1(cy - 3.4 * k)}v${r1(6.8 * k)}M${r1(cx - 1 * k)} ${r1(cy - 3.2 * k)}q-2.4 3.2 0 6.4M${r1(cx + 1 * k)} ${r1(cy - 3.2 * k)}q2.4 3.2 0 6.4`, stroke: dk, 'stroke-width': 0.6, fill: 'none' }) + E('path', { d: `M${r1(cx)} ${r1(cy - 3.2 * k)}q0 -1.6 1.4 -2`, stroke: '#4f772d', 'stroke-width': 1.1, fill: 'none', 'stroke-linecap': 'round' });
      let s = '';
      for (let i = cols; i < q.n; i++) s += one(x + (i - cols - (q.n - cols - 1) / 2) * 8.8, 212.4, 0.92);
      for (let i = 0; i < cols; i++) s += one(x + (i - (cols - 1) / 2) * 8.8, 217.8, 1);
      return s;
    },
  },
  {
    // A plane tows a banner across the sky on the day this year's
    // contributions pass a milestone, or a streak becomes the year's best.
    id: 'plane', layer: 'fly',
    when(data) { const m = passedToday(data), b = newBest(data); return m ? { text: `${m.toLocaleString('en-US')} THIS YEAR`, m } : b ? { text: `BEST STREAK: ${b}`, b } : null; },
    say: (q) => `Overhead, a plane tows a banner reading "${q.text}" for ${q.m ? 'the milestone passed today' : "the year's longest streak"}.`,
    draw(t, ctx, q, H) {
      const y = (ctx.blimpLane ? ctx.blimpLane[1] : TOP + 40) + 9, bw = r1(q.text.length * 4.4 + 10), red = tone(t, '#e03131'), cloth = t.crisp ? t.win[t.win.length - 1] : '#fff8e7', ink = t.crisp ? t.dwin || '#0f380f' : '#a61e1e', len = bw + 60;
      ctx.css.push(`@keyframes flyby{from{transform:translateX(-10px)}to{transform:translateX(${r1(H.W + len)}px)}}@keyframes prop{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.2)}}`);
      // nose to the right, the banner behind it on a tow line
      return E('g', { style: anim('flyby', 44, { delay: 24 }) },
        E('path', { d: `M-28 ${y}l-12 0`, stroke: ink, 'stroke-width': 0.6 }) + E('path', { d: `M-40 ${r1(y - 5)}v10`, stroke: ink, 'stroke-width': 0.8 }) +
        E('path', { d: `M-40 ${r1(y - 5)}q${r1(-bw / 4)} -2 ${r1(-bw / 2)} 0t${r1(-bw / 2)} 0l-4 5l4 5q${r1(bw / 4)} 2 ${r1(bw / 2)} 0t${r1(bw / 2)} 0z`, fill: cloth, stroke: ink, 'stroke-width': 0.5 }) +
        E('text', { x: r1(-40 - bw / 2), y: r1(y + 2.6), 'font-family': 'monospace', 'font-size': 7.2, 'font-weight': 700, fill: ink, 'text-anchor': 'middle' }, q.text) +
        E('path', { d: `M-28 ${y}q1 -2.6 6 -3h9q5 0.2 7.4 2.2q1.4 1.4 0 2.4q-2 1.6 -7.4 1.8h-9q-5 -0.4 -6 -3.4z`, fill: red }) + E('path', { d: `M-27.6 ${r1(y - 0.6)}l-2.4 -6h3.4l4 4z`, fill: red }) +
        E('path', { d: `M-17 ${r1(y - 3)}q1 -2.8 3.4 -2.8q2.4 0.2 3 2.9z`, fill: '#cfe8ff' }) + E('path', { d: `M-19.6 ${r1(y + 0.8)}h10l-2 2h-9z`, fill: H.mix('#e03131', '#000000', 0.3) }) + E('path', { d: `M-19 ${r1(y - 6.6)}h9.6v1.2h-9.6z`, fill: H.mix('#e03131', '#ffffff', 0.2) }) + E('path', { d: `M-17.6 ${r1(y - 5.6)}v3M-11 ${r1(y - 5.6)}v3`, stroke: ink, 'stroke-width': 0.4 }) +
        E('path', { d: `M-5 ${r1(y - 5)}v10`, stroke: t.mode === 'light' ? '#495057' : '#dee2e6', 'stroke-width': 0.9, 'stroke-linecap': 'round', style: `transform-box:fill-box;transform-origin:center;animation:prop .12s linear infinite` }));
    },
  },
  {
    // A meteor shower on the day this year's contributions pass 500, 1,000
    // or a higher milestone.
    id: 'meteors', layer: 'sky',
    when(data) { const m = passedToday(data); return m >= 500 ? { m } : null; },
    say: (q) => `Meteors streak across the sky for contribution number ${q.m.toLocaleString('en-US')} of the year.`,
    draw(t, ctx, q, H) {
      const R = rng(hash('meteors:' + q.m)), c = t.crisp ? t.win[t.win.length - 1] : t.mode === 'light' ? '#ff922b' : '#ffffff';
      ctx.css.push('@keyframes meteor{0%{transform:translate(0,0);opacity:0}4%{opacity:1}20%{transform:translate(-110px,46px);opacity:0}100%{transform:translate(-110px,46px);opacity:0}}');
      return Array.from({ length: 16 }, (_, i) => { const x = r1(H.W * (0.16 + (0.9 * ((i * 7) % 16)) / 16 + R() * 0.05)), y = r1(TOP + 28 + R() * 80), k = r1(0.7 + R() * 0.6); return E('g', { class: 'fb', opacity: 0, style: anim('meteor', 7, { delay: r1((i * 7) / 16 + R()), timing: 'ease-in' }) }, E('path', { d: `M${x} ${y}l${r1(30 * k)} ${r1(-12.5 * k)}`, stroke: c, 'stroke-width': 1.1, opacity: 0.55, 'stroke-linecap': 'round' }) + E('circle', { cx: x, cy: y, r: 1.4, fill: c })); }).join('');
    },
  },
  {
    // A victory arch once a streak reaches 100 days.
    id: 'arch', layer: 'street',
    when: (data) => ((data.streak || 0) >= 100 ? { n: Math.floor(data.streak / 100) * 100, k: data.streak } : null),
    say: (q) => `A victory arch reads ${q.n} days, for the ${q.k}-day streak.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.5, 21, 21);
      if (x == null) return '';
      H.mark(ctx, 'victory arch', x - 20, 173, x + 20, 221.5);
      const stone = tone(t, t.mode === 'light' ? '#d8cfbd' : '#c4b89f', 1), dark = H.mix('#c4b89f', '#000000', 0.3), gold = tone(t, '#d99a00'), P = (a, b) => `${r1(x + a)} ${b}`;
      return E('path', { d: `M${P(-19, 221.4)}V183H${r1(x + 19)}V221.4H${r1(x + 9)}V206A9 9 0 0 0 ${P(-9, 206)}V221.4z`, fill: stone }) + E('path', { d: `M${P(-20, 183.4)}v-2.6h40v2.6zM${P(-17, 180.8)}v-6.4h34v6.4zM${P(-20, 221.6)}v-2.4h12v2.4zM${P(8, 221.6)}v-2.4h12v2.4z`, fill: H.mix('#d8cfbd', '#ffffff', 0.3) }) +
        E('path', { d: `M${P(-9, 206)}A9 9 0 0 1 ${P(9, 206)}M${P(-16.6, 196)}V218M${P(-11.6, 196)}V218M${P(16.6, 196)}V218M${P(11.6, 196)}V218M${P(-19, 194.6)}h38`, stroke: dark, 'stroke-width': 0.6, fill: 'none' }) +
        E('text', { x, y: 191.8, 'font-family': 'monospace', 'font-size': 6.4, 'font-weight': 700, fill: '#5b3d00', 'text-anchor': 'middle' }, `${q.n} DAYS`) +
        // laurel branches over the name of the feat
        [-1, 1].map((f) => E('path', { d: `M${x} 179.6q${f * 7} 0 ${f * 11} -4`, stroke: gold, 'stroke-width': 0.8, fill: 'none' }) + [3, 6, 9].map((a) => E('ellipse', { cx: r1(x + f * a), cy: r1(178.6 - a * 0.22), rx: 1.7, ry: 0.8, fill: gold, transform: `rotate(${f * -35} ${r1(x + f * a)} ${r1(178.6 - a * 0.22)})` })).join('')).join('');
    },
  },
  {
    // Golden rays over the horizon, a year to the day after your best day.
    id: 'sunrise', layer: 'sky',
    when(data) { const c = data.calendar || [], best = c.reduce((a, d) => (d.count > (a?.count || 0) ? d : a), null); return best && best.count >= 5 && best.date === `${+(data.today || '').slice(0, 4) - 1}-${md(data)}` ? { n: best.count } : null; },
    say: (q) => `Golden rays rise behind the city, a year after the best day of the past year (${plural(q.n, 'contribution')}).`,
    draw(t, ctx, q, H) {
      const cx = H.W * 0.5, cy = 214, c = t.crisp ? t.win[t.win.length - 1] : '#ffc53d', far = H.W * 0.62;
      ctx.defs.push(E('radialGradient', { id: 'goldrise', gradientUnits: 'userSpaceOnUse', cx, cy, r: r1(far) }, E('stop', { offset: 0, 'stop-color': c, 'stop-opacity': t.mode === 'light' ? 0.75 : 0.5 }) + E('stop', { offset: 1, 'stop-color': c, 'stop-opacity': 0 })));
      const rays = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 + (i + 0.5) / 13), d = 0.055; return `M${cx} ${cy}L${r1(cx + Math.cos(a - d) * far)} ${r1(cy + Math.sin(a - d) * far)}L${r1(cx + Math.cos(a + d) * far)} ${r1(cy + Math.sin(a + d) * far)}z`; }).join('');
      ctx.css.push('@keyframes risen{0%,100%{opacity:.75}50%{opacity:1}}');
      return E('path', { d: rays, fill: 'url(#goldrise)', style: 'animation:risen 6s ease-in-out infinite' }) + E('ellipse', { cx, cy, rx: r1(far * 0.8), ry: 124, fill: 'url(#goldrise)', opacity: 0.5 });
    },
  },
  {
    // A ribbon round a new repo on the day of its first commits, with the
    // scissors ready.
    id: 'ribbon', layer: 'front',
    when(data, city) { const b = city.find((q) => real(q) && age(data, q.repo.created_at) <= 30 && age(data, q.repo.created_at) >= 0 && Object.keys(q.repo.day_counts || {}).filter((d) => q.repo.day_counts[d] > 0).sort()[0] === data.today); return b ? { b } : null; },
    say: (q) => `A ribbon is cut on ${nameOf(q.b)}, which got its first commits today.`,
    draw(t, ctx, q, H) {
      const b = ctx.city.find((o) => o.x === q.b.x) || q.b, full = Math.min(26, b.w - 3), wide = full >= 26 && H.wallSpot(ctx, b, full, 15, 188), w = wide ? full : 17, p = wide || H.wallSpot(ctx, b, w, 15, 188); // no scissors where there's no room
      if (!p) return '';
      const cx = r1(p.x + w / 2 - (wide ? 3 : 0)), cy = r1(p.y + 7.5), red = tone(t, '#e03131', 1), dk = tone(t, '#a61e1e'), steel = t.crisp ? t.win[0] : '#e9ecef';
      H.mark(ctx, 'ribbon', p.x, p.y, p.x + w, p.y + 15);
      return E('path', { d: `M${b.x} ${r1(cy - 1.8)}h${b.w}v3.6h-${b.w}z`, fill: red }) + E('path', { d: `M${cx} ${cy}l-4 7l2.4 -0.6l1 2l2.4 -7.4zM${cx} ${cy}l4 7l-2.4 -0.6l-1 2l-2.4 -7.4z`, fill: dk }) +
        E('path', { d: `M${cx} ${cy}q-7 -7 -8 -1.6q0 5.4 8 1.6q7 -7 8 -1.6q0 5.4 -8 1.6z`, fill: red, stroke: dk, 'stroke-width': 0.5 }) + E('circle', { cx, cy, r: 1.8, fill: dk }) +
        (!wide ? '' : E('path', { d: `M${r1(cx + 7.4)} ${r1(cy - 4)}l6 5.6M${r1(cx + 7.4)} ${r1(cy + 3.6)}l6 -5.6`, stroke: steel, 'stroke-width': 1.2, 'stroke-linecap': 'round' }) + E('circle', { cx: r1(cx + 14.2), cy: r1(cy - 2.6), r: 1.4, fill: 'none', stroke: tone(t, '#ffd43b', 1), 'stroke-width': 0.9 }) + E('circle', { cx: r1(cx + 14.2), cy: r1(cy + 2.4), r: 1.4, fill: 'none', stroke: tone(t, '#ffd43b', 1), 'stroke-width': 0.9 }));
    },
  },
  {
    // A lorry brings the new tower for a repo created today or in the last
    // two days, in its language's colour.
    id: 'lorry', layer: 'moving',
    when(data, city) { const b = city.filter((q) => real(q) && !q.repo.fork && age(data, q.repo.created_at) >= 0 && age(data, q.repo.created_at) <= 2).sort((a, c) => Date.parse(c.repo.created_at) - Date.parse(a.repo.created_at))[0]; return b ? { b } : null; },
    say: (q) => `A lorry drives in with the new tower for ${nameOf(q.b)}, created in the last few days.`,
    draw(t, ctx, q, H) {
      const b = 233.5, body = tone(t, '#f08c00', 1), bed = tone(t, '#495057'), tyre = '#1b1f24', c = t.crisp ? t.win[0] : q.b.repo.language_color || '#7048e8', lamp = t.lamp || '#ffe08a', spin = r1((2 * Math.PI * 2.9 * 11) / (H.W + 160) * 100) / 100;
      const wheel = (cx) => E('circle', { cx, cy: b - 2.9, r: 2.9, fill: tyre }) + E('circle', { cx, cy: b - 2.9, r: 1.5, fill: '#a7b0bd' }) + E('g', { style: `transform-box:fill-box;transform-origin:center;animation:spin ${spin}s linear infinite` }, E('path', { d: `M${cx - 1.5} ${b - 2.9}h3M${cx} ${b - 4.4}v3`, stroke: tyre, 'stroke-width': 0.45 }));
      let win = ''; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) win += `M${4 + i * 4.4} ${b - 15 + j * 4.4}h2.4v2.4h-2.4z`;
      // the tower lies on the flat bed, tied down; the cab leads, on the right
      const g = E('rect', { x: 2, y: b - 17, width: 30, height: 11, fill: c }) + E('path', { d: win, fill: t.crisp ? t.win[t.win.length - 1] : '#ffe8a3' }) + E('path', { d: `M10 ${b - 17}V${b - 5}M24 ${b - 17}V${b - 5}`, stroke: '#ced4da', 'stroke-width': 0.8 }) + E('rect', { x: 0, y: b - 6, width: 36, height: 2, fill: bed }) +
        E('path', { d: `M36 ${b - 3}V${b - 15.4}q0 -1.4 1.4 -1.4h6q1.2 0 1.8 1l2.6 5.2q1.6 0.4 1.6 2v5.6z`, fill: body }) + E('path', { d: `M39 ${b - 10.4}v-4.4h4.4l2.4 4.4z`, fill: H.mix('#f08c00', '#0b1020', 0.75) }) + E('rect', { x: 48, y: b - 8, width: 1.6, height: 1.8, rx: 0.4, fill: lamp }) + E('rect', { x: 0, y: b - 8, width: 1, height: 2, fill: '#ff4d4d' }) +
        (t.mode !== 'light' ? E('path', { d: `M49.6 ${b - 7.2}l18 -3.4v7z`, fill: lamp, opacity: 0.18 }) : '') + wheel(7) + wheel(14) + wheel(41);
      return E('g', { style: anim('carL', 11, { delay: 1.9 }) }, g);
    },
  },
  {
    // A marching band on the anniversary of joining GitHub.
    id: 'band', layer: 'moving',
    when(data) { const y = +(data.today || '').slice(0, 4) - +(data.joined || '').slice(0, 4); return data.joined && data.joined.slice(5, 10) === md(data) && y > 0 ? { y } : null; },
    say: (q) => `A band marches down the street: ${plural(q.y, 'year')} on GitHub today.`,
    draw(t, ctx, q) {
      const red = tone(t, '#c92a2a'), gold = tone(t, '#ffd43b', 1), text = plural(q.y, 'YEAR', 'YEARS'), bw = r1(text.length * 4 + 8), cloth = t.crisp ? t.win[t.win.length - 1] : '#fff8e7';
      const man = (x, i, extra) => { const leg = (d) => E('g', { style: `transform-box:view-box;transform-origin:${x}px 213.6px;animation:leg .5s ease-in-out infinite alternate${d ? '-reverse' : ''}` }, E('path', { d: `M${x} 213.6v7.4`, stroke: '#f8f9fa', 'stroke-width': 1.6, 'stroke-linecap': 'round' })); return leg(0) + leg(1) + E('rect', { x: x - 2.1, y: 208, width: 4.2, height: 6.2, rx: 1, fill: red }) + E('path', { d: `M${x - 1.2} 209.4h2.4M${x - 1.2} 211h2.4`, stroke: gold, 'stroke-width': 0.6 }) + E('circle', { cx: x, cy: 205.6, r: 2, fill: SKIN[i % 4] }) + E('path', { d: `M${x - 2.1} 204.4v-3.6h4.2v3.6z`, fill: red }) + E('path', { d: `M${x - 2.4} 204.6h5.4`, stroke: '#1b1410', 'stroke-width': 0.8 }) + E('path', { d: `M${x} 200.8q0.4 -2.4 1.6 -2.8`, stroke: gold, 'stroke-width': 0.9, fill: 'none' }) + extra; };
      const f = -4, r = f - bw;
      return E('g', { style: anim('carL', 40, { delay: 19 }) },
        man(r - 34, 3, E('circle', { cx: r - 29.6, cy: 212, r: 3.8, fill: cloth, stroke: red, 'stroke-width': 1.1 }) + E('path', { d: `M${r - 33} 209.6l3 1.4`, stroke: '#8b5a2b', 'stroke-width': 0.8 })) +
        man(r - 21, 1, E('path', { d: `M${r - 19.6} 206.6h5l2.4 -1.8v4.4l-2.4 -1.8h-5z`, fill: gold }) + E('path', { d: `M${r - 20} 210.6l3 -3`, stroke: SKIN[1], 'stroke-width': 1.1 })) +
        man(r - 9, 2, E('path', { d: `M${r - 7.6} 206.4l7 1.4`, stroke: '#dee2e6', 'stroke-width': 0.8 })) +
        man(r, 0, '') + man(f, 2, '') + E('path', { d: `M${r} 218V203.4M${f} 218V203.4`, stroke: '#8b5a2b', 'stroke-width': 0.8 }) + E('rect', { x: r, y: 206.4, width: bw, height: 9.6, rx: 0.6, fill: cloth, stroke: red, 'stroke-width': 0.8 }) + E('text', { x: r1((r + f) / 2), y: 213.6, 'font-family': 'monospace', 'font-size': 6.4, 'font-weight': 700, fill: t.crisp ? t.dwin || '#0f380f' : '#a61e1e', 'text-anchor': 'middle' }, text));
    },
  },
  {
    // A rooftop party in the best week of the year so far, on the roof of
    // the repo with the most commits in it.
    id: 'party', layer: 'roof',
    when(data, city) {
      const c = yearDays(data).map((d) => d.count || 0), wk = (i) => c.slice(Math.max(0, i - 6), i + 1).reduce((a, n) => a + n, 0), now = wk(c.length - 1);
      if (now < 20 || c.length < 21 || !todayCount(data)) return null;
      for (let i = 0; i < c.length - 1; i++) if (wk(i) >= now) return null;
      const end = Date.parse(data.today), n = (b) => Object.entries(b.repo.day_counts || {}).reduce((a, [d, k]) => { const g = (end - Date.parse(d)) / 864e5; return a + (g >= 0 && g < 7 ? k : 0); }, 0);
      const list = city.filter((b) => real(b) && b.w >= 24).map((b) => [b, n(b)]).filter((q) => q[1] > 0).sort((a, b) => b[1] - a[1]).map((q) => q[0]);
      return list.length ? { list, now } : null;
    },
    say: (q) => `A party is on up on the roof of ${nameOf(q.on || q.list[0])}: ${q.now} contributions in 7 days, the best week of the year so far.`,
    draw(t, ctx, q, H) {
      const K = H.W < 900 ? 0.66 : 0.9;
      for (const o of q.list) {
        const b = ctx.city.find((c) => c.x === o.x) || o;
        if (H.roofTaken(ctx, b)) continue;
        const at = H.roofX(ctx, b, 15 * K, [22 * K, 20 * K], [0.62, 0.7, 0.5, 0.38, 0.3, 0.76, 0.24]);
        if (!at) continue;
        q.on = o;
        const { x, base } = at, c = t.crisp ? t.win : ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#f783ac'], pole = t.crisp ? t.win[0] : '#adb5bd';
        H.mark(ctx, 'party', x - 15 * K, base - 21 * K, x + 15 * K, base);
        ctx.css.push('@keyframes groove{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-1.4px) rotate(6deg)}}');
        let g = E('path', { d: `M${r1(x - 14)} 221V202M${r1(x + 14)} 221V202`, stroke: pole, 'stroke-width': 0.9 }) + E('path', { d: `M${r1(x - 14)} 202q14 7 28 0`, stroke: pole, 'stroke-width': 0.5, fill: 'none' });
        for (let i = 1; i < 8; i++) { const u = i / 8; g += E('circle', { cx: r1(x - 14 + 28 * u), cy: r1(202.6 + 14 * u * (1 - u)), r: 1.1, fill: c[i % c.length], class: 'tw', style: `animation-duration:${r1(0.9 + (i % 3) * 0.3)}s` }); }
        g += E('rect', { x: r1(x + 7.6), y: 213, width: 5, height: 8, rx: 0.6, fill: '#212529' }) + E('circle', { cx: r1(x + 10.1), cy: 218, r: 1.7, fill: '#868e96' }) + E('circle', { cx: r1(x + 10.1), cy: 214.9, r: 0.9, fill: '#868e96' });
        [-8.6, -2.6, 3.4].forEach((d, i) => { const cx = r1(x + d); g += E('g', { style: `transform-box:view-box;transform-origin:${cx}px 221px;animation:groove .8s ease-in-out infinite;animation-delay:-${r1(i * 0.27)}s` }, person(cx, c[(i * 2) % c.length], SKIN[i], { f: i % 2 ? -1 : 1 }) + E('path', { d: `M${r1(cx - 1.8)} 210.4l-2 -3.6M${r1(cx + 1.8)} 210.4l2 -3.6`, stroke: SKIN[i], 'stroke-width': 1, 'stroke-linecap': 'round' })); });
        return E('g', { transform: `translate(${r1(x * (1 - K))} ${r1(base - 221 * K)}) scale(${K})` }, g);
      }
      return '';
    },
  },
  {
    // A superhero flies over on the best day of the year so far (unless a
    // plane has the sky that day).
    id: 'hero', layer: 'fly',
    when(data) { const n = todayCount(data), c = yearDays(data); return n >= 8 && c.length > 7 && !passedToday(data) && !newBest(data) && c.every((d) => d.date === data.today || d.count < n) ? { n } : null; },
    say: (q) => `A superhero flies over the city: ${q.n} contributions make today the best day of the year so far.`,
    draw(t, ctx, q, H) {
      const y = (ctx.blimpLane ? ctx.blimpLane[1] : TOP + 40) + 8, suit = tone(t, '#1c7ed6', 1), cape = tone(t, '#e03131');
      ctx.css.push(`@keyframes heroby{0%{transform:translate(-40px,14px)}50%{transform:translate(${r1(H.W / 2)}px,-6px)}100%{transform:translate(${H.W + 50}px,10px)}}@keyframes capeflap{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.65)}}`);
      // flying to the right, one fist out in front, the cape streaming behind
      return E('g', { style: anim('heroby', 16, { delay: 9 }) }, E('g', { transform: 'rotate(-6)', }, '') +
        E('path', { d: `M2 ${r1(y - 2)}q-9 -5 -18 -1.6q3 1.6 1.4 3.6q3 0.4 2 3q8 -0.6 13 -1.6z`, fill: cape, style: 'transform-box:fill-box;transform-origin:100% 50%;animation:capeflap .5s ease-in-out infinite' }) +
        E('path', { d: `M-6 ${r1(y + 0.4)}l-9 1.6M-6 ${r1(y + 1.6)}l-8 3`, stroke: suit, 'stroke-width': 2.2, 'stroke-linecap': 'round' }) + E('path', { d: `M-14.6 ${r1(y + 2)}l-2 0.4M-13.6 ${r1(y + 4.4)}l-2 0.8`, stroke: cape, 'stroke-width': 2.2, 'stroke-linecap': 'round' }) +
        E('path', { d: `M-6 ${r1(y + 1)}L3 ${r1(y - 1.4)}`, stroke: suit, 'stroke-width': 4.4, 'stroke-linecap': 'round' }) + E('path', { d: `M3 ${r1(y - 1.4)}L11 ${r1(y - 4)}`, stroke: suit, 'stroke-width': 1.9, 'stroke-linecap': 'round' }) + E('circle', { cx: 12, cy: r1(y - 4.3), r: 1.3, fill: SKIN[0] }) +
        E('circle', { cx: 6, cy: r1(y - 4.6), r: 2.4, fill: SKIN[0] }) + E('path', { d: `M3.8 ${r1(y - 5)}q0.4 -2.8 3 -2.4q1.8 0.4 1.8 1.6q-1.8 -0.6 -4.8 0.8z`, fill: '#1b1410' }) + E('path', { d: `M-1.4 ${r1(y - 0.4)}l1.8 -1.6l1.2 2z`, fill: tone(t, '#ffd43b', 1) }));
    },
  },
  {
    // Tumbleweeds roll through after 30 days with no contributions.
    id: 'tumble', layer: 'moving',
    when(data) { const c = (data.calendar || []).slice(-30); return c.length === 30 && c.every((d) => !d.count) ? { n: data.days_since_last } : null; },
    say: () => 'Tumbleweeds roll down an empty street: no contributions for 30 days.',
    draw(t, ctx) {
      const c = tone(t, '#b08850', 1), dk = tone(t, '#7a5a2e');
      ctx.css.push('@keyframes hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-9px)}70%{transform:translateY(0)}85%{transform:translateY(-3px)}}');
      return [[0, 22, 7, 1], [8, 27, 5, 1.5]].map(([d, dur, r, hop]) => E('g', { style: anim('carL', dur, { delay: d + 9 }) }, E('g', { style: `animation:hop ${hop + 0.8}s ease-in-out infinite` }, E('g', { style: `transform-box:view-box;transform-origin:0px ${r1(224 - r)}px;animation:spin ${r1(dur / 14)}s linear infinite` },
        E('circle', { cx: 0, cy: r1(224 - r), r, fill: 'none', stroke: c, 'stroke-width': 1 }) + Array.from({ length: 7 }, (_, i) => E('ellipse', { cx: 0, cy: r1(224 - r), rx: r, ry: r1(r * (0.25 + (i % 3) * 0.24)), fill: 'none', stroke: i % 2 ? c : dk, 'stroke-width': 0.7, transform: `rotate(${i * 26} 0 ${r1(224 - r)})` })).join(''))))).join('');
    },
  },
  {
    // An easter egg: a flying saucer on a Friday the 13th you contribute on.
    id: 'ufo', layer: 'sky',
    when: (data) => ((data.today || '').endsWith('-13') && new Date(data.today + 'T12:00:00Z').getUTCDay() === 5 && todayCount(data) > 0 ? {} : null),
    say: () => 'A flying saucer hovers over the city: a contribution on a Friday the 13th.',
    draw(t, ctx, q, H) {
      const at = H.skySpot(t, ctx, 30, 30, H.W * 0.3, [30, 36, 42, 50]);
      if (!at) return '';
      const x = r1(at.x + 15), y = r1(at.y + 9), hull = t.crisp ? t.win[0] : '#868e96', lite = t.crisp ? t.win[t.win.length - 1] : '#ced4da', glow = t.crisp ? t.win[t.win.length - 1] : '#8ce99a';
      H.mark(ctx, 'ufo', at.x, at.y, at.x + 30, at.y + 30);
      return E('g', { style: 'animation:bob 3.4s ease-in-out infinite' }, E('path', { d: `M${r1(x - 6)} ${r1(y + 3)}L${r1(x - 12)} ${r1(y + 20)}h24L${r1(x + 6)} ${r1(y + 3)}z`, fill: glow, opacity: 0.3, class: 'tw', style: 'animation-duration:2.2s' }) + E('path', { d: `M${r1(x - 6)} ${r1(y - 1)}a6 6.4 0 0 1 12 0z`, fill: t.crisp ? lite : '#a5d8ff', opacity: 0.9 }) +
        E('circle', { cx: x, cy: r1(y - 3), r: 1.7, fill: '#51cf66' }) + E('path', { d: `M${r1(x - 1)} ${r1(y - 3.4)}h0.6M${r1(x + 0.5)} ${r1(y - 3.4)}h0.6`, stroke: '#111', 'stroke-width': 0.7 }) + E('ellipse', { cx: x, cy: r1(y + 1), rx: 14, ry: 3.6, fill: hull }) + E('ellipse', { cx: x, cy: r1(y), rx: 11, ry: 1.9, fill: lite }) +
        [-9, -3, 3, 9].map((d, i) => E('circle', { cx: r1(x + d), cy: r1(y + 2.4 - Math.abs(d) * 0.08), r: 0.9, fill: ['#ffd43b', '#ff6b6b', '#4dabf7', '#ffd43b'][i], class: 'tw', style: `animation-duration:${r1(0.8 + i * 0.2)}s` })).join(''));
    },
  },
  {
    // The stars of each repo that has some, on a plate on its front.
    id: 'stars', layer: 'front',
    when(data, city) { const list = city.filter((b) => real(b) && b.repo.stars > 0 && b.w >= 20); return list.length ? { list } : null; },
    say: (q) => `Star plates: ${q.list.slice(0, 4).map((b) => `${nameOf(b)} has ${plural(b.repo.stars, 'star')}`).join(', ')}.`,
    draw(t, ctx, q, H) {
      const on = [], s = q.list.map((o) => {
        const b = ctx.city.find((c) => c.x === o.x) || o, n = o.repo.stars >= 1000 ? `${r1(o.repo.stars / 1000)}k` : String(o.repo.stars), w = 9.5 + n.length * 3.4, p = H.wallSpot(ctx, b, w, 8, 165);
        if (!p) return '';
        on.push(o); H.mark(ctx, 'star plate', p.x, p.y, p.x + w, p.y + 8);
        const cx = p.x + 4.6, cy = p.y + 4.1, gold = t.crisp ? t.win[t.win.length - 1] : '#ffd43b';
        return E('rect', { x: p.x, y: p.y, width: r1(w), height: 8, rx: 1.4, fill: t.crisp ? '#0f380f' : '#1f2937', stroke: gold, 'stroke-width': 0.5 }) + E('path', { d: `M${r1(cx)} ${r1(cy - 3)}l0.9 2 2.1 .2-1.6 1.4 .5 2.1-1.9-1.1-1.9 1.1 .5-2.1-1.6-1.4 2.1-.2z`, fill: gold }) + E('text', { x: r1(p.x + 8.2), y: r1(p.y + 6.1), 'font-family': 'monospace', 'font-size': 5.6, 'font-weight': 700, fill: gold }, n);
      }).join('');
      if (on.length) q.list = on;
      return s;
    },
  },
  {
    // Solar panels on the roofs of repos with 5 stars or more.
    id: 'solar', layer: 'roof',
    when(data, city) { const list = city.filter((b) => real(b) && b.repo.stars >= 5 && b.w >= 24); return list.length ? { list } : null; },
    say: (q) => `Solar panels stand on the ${q.list.length === 1 ? `roof of ${nameOf(q.list[0])}` : `roofs of ${q.list.length} repos`}, with 5 stars or more.`,
    draw(t, ctx, q, H) {
      const on = [], K = H.W < 900 ? 0.75 : 1, cell = t.crisp ? t.dwin || t.win[0] : '#1864ab', line = t.crisp ? t.win[0] : '#74c0fc', leg = t.crisp ? t.win[0] : '#868e96';
      const s = q.list.map((o) => {
        const b = ctx.city.find((c) => c.x === o.x) || o, at = H.roofTaken(ctx, b) ? null : H.roofX(ctx, b, 8 * K, [9 * K, 8 * K], [0.7, 0.62, 0.78, 0.3, 0.38, 0.22, 0.5]);
        if (!at) return '';
        const { x, base } = at; on.push(o); H.mark(ctx, 'solar', x - 8 * K, base - 8 * K, x + 8 * K, base);
        return E('g', { transform: `translate(${r1(x * (1 - K))} ${r1(base * (1 - K))}) scale(${K})` }, E('path', { d: `M${r1(x - 5)} ${base}V${r1(base - 2)}M${r1(x + 4)} ${base}V${r1(base - 5)}`, stroke: leg, 'stroke-width': 0.8 }) + E('path', { d: `M${r1(x - 7.6)} ${r1(base - 1.6)}L${r1(x - 4.6)} ${r1(base - 7.6)}H${r1(x + 7.6)}L${r1(x + 4.6)} ${r1(base - 1.6)}z`, fill: cell, stroke: line, 'stroke-width': 0.5 }) +
          E('path', { d: `M${r1(x - 6.1)} ${r1(base - 4.6)}h12.2M${r1(x - 3.5)} ${r1(base - 1.6)}l3 -6M${r1(x + 0.6)} ${r1(base - 1.6)}l3 -6`, stroke: line, 'stroke-width': 0.4 }));
      }).join('');
      if (on.length) q.list = on;
      return s;
    },
  },
  {
    // A tower turns gold at 100 stars.
    id: 'gold', layer: 'front',
    when(data, city) { const list = city.filter((b) => real(b) && b.repo.stars >= 100); return list.length ? { list } : null; },
    say: (q) => `${q.list.map(nameOf).join(' and ')} ${q.list.length === 1 ? 'shines' : 'shine'} gold, with 100 stars or more.`,
    draw(t, ctx, q, H) {
      const c = t.crisp ? t.win[t.win.length - 1] : '#ffc53d';
      ctx.defs.push(E('linearGradient', { id: 'goldtower', x1: 0, y1: 0, x2: 1, y2: 1 }, E('stop', { offset: 0, 'stop-color': '#fff3bf', 'stop-opacity': 0.55 }) + E('stop', { offset: 0.5, 'stop-color': c, 'stop-opacity': 0.34 }) + E('stop', { offset: 1, 'stop-color': '#e67700', 'stop-opacity': 0.4 })));
      return q.list.map((o) => { const b = ctx.city.find((k) => k.x === o.x) || o; return E('rect', { x: b.x, y: b.y, width: b.w, height: r1(196 - b.y), fill: t.crisp ? 'none' : 'url(#goldtower)', stroke: c, 'stroke-width': 1.2 }) + E('path', { d: `M${r1(b.x + 5)} ${r1(b.y + 26)}l0.9 2.4l2.4 0.9l-2.4 0.9l-0.9 2.4l-0.9 -2.4l-2.4 -0.9l2.4 -0.9z`, fill: '#ffffff', class: 'tw', style: 'animation-duration:2.4s' }); }).join('');
    },
  },
  {
    // The latest version on a plate, on each repo that has published one, and
    // a banner down its front for a week after a release.
    id: 'version', layer: 'front',
    when(data, city) { const list = city.filter((b) => real(b) && b.repo.last_release_at && b.repo.last_release_tag && b.w >= 24); return list.length ? { list, fresh: list.filter((b) => age(data, b.repo.last_release_at) <= 7) } : null; },
    say: (q) => `Version plates: ${q.list.slice(0, 4).map((b) => (b.repo.private ? 'a private repo has a release' : `${b.repo.name} is at ${b.repo.last_release_tag}`)).join(', ')}.${q.fresh.length ? ` A release banner hangs on ${q.fresh.map(nameOf).join(' and ')}.` : ''}`,
    draw(t, ctx, q, H) {
      const on = [], fresh = [], s = q.list.map((o) => {
        const b = ctx.city.find((c) => c.x === o.x) || o, tag = o.repo.last_release_tag.slice(0, 9), w = tag.length * 3 + 5, p = H.wallSpot(ctx, b, w, 7, 165);
        if (!p) return '';
        on.push(o); H.mark(ctx, 'version', p.x, p.y, p.x + w, p.y + 7);
        let g = E('rect', { x: p.x, y: p.y, width: r1(w), height: 7, rx: 3.5, fill: t.crisp ? '#0f380f' : '#2b8a3e' }) + E('text', { x: r1(p.x + w / 2), y: r1(p.y + 5.2), 'font-family': 'monospace', 'font-size': 5, 'font-weight': 700, fill: t.crisp ? t.win[t.win.length - 1] : '#ffffff', 'text-anchor': 'middle' }, tag);
        const bp = q.fresh.includes(o) && H.wallSpot(ctx, b, 11, 42, 194);
        if (bp) {
          fresh.push(o); H.mark(ctx, 'release banner', bp.x, bp.y, bp.x + 11, bp.y + 42);
          const cx = r1(bp.x + 5.5);
          g += E('path', { d: `M${bp.x} ${bp.y}h11v38l-5.5 -4l-5.5 4z`, fill: tone(t, '#c2255c') }) + E('path', { d: `M${r1(bp.x - 0.8)} ${bp.y}h12.6`, stroke: tone(t, '#ffd43b', 1), 'stroke-width': 1.4 }) + [...'NEW!'].map((ch, i) => E('text', { x: cx, y: r1(bp.y + 8.6 + i * 7.4), 'font-family': 'monospace', 'font-size': 7.4, 'font-weight': 700, fill: t.crisp ? t.win[t.win.length - 1] : '#ffffff', 'text-anchor': 'middle' }, ch)).join('');
        }
        return g;
      }).join('');
      if (on.length) { q.list = on; q.fresh = fresh; }
      return s;
    },
  },
  {
    // Paper lanterns rise for three days after a release.
    id: 'skylanterns', layer: 'sky',
    when(data, city) { const b = city.filter((o) => real(o) && o.repo.last_release_at && age(data, o.repo.last_release_at) >= 0 && age(data, o.repo.last_release_at) <= 2)[0]; return b ? { b } : null; },
    say: (q) => `Paper lanterns rise into the sky for the new release of ${nameOf(q.b)}.`,
    draw(t, ctx, q, H) {
      const R = rng(hash('skylanterns:' + ctx.data.username)), c = t.crisp ? t.win : ['#ff922b', '#ffa94d', '#ff6b6b', '#ffc078'];
      ctx.css.push('@keyframes liftoff{0%{transform:translate(0,40px);opacity:0}15%{opacity:1}80%{opacity:.9}100%{transform:translate(20px,-190px);opacity:0}}');
      return Array.from({ length: 10 }, (_, i) => { const x = r1(H.W * (0.05 + 0.09 * i + R() * 0.05)), y = r1(110 + R() * 40), k = 0.8 + R() * 0.6, dur = r1(16 + R() * 8); return E('g', { class: 'fb', opacity: 0, style: anim('liftoff', dur, { delay: r1((i * dur) / 10) }) }, (t.crisp ? '' : E('circle', { cx: x, cy: y, r: r1(8 * k), fill: '#ffd8a8', opacity: 0.22 })) + E('path', { d: `M${r1(x - 3 * k)} ${r1(y + 4 * k)}q${r1(-2 * k)} ${r1(-6 * k)} 0 ${r1(-8 * k)}q${r1(3 * k)} ${r1(-2 * k)} ${r1(6 * k)} 0q${r1(2 * k)} ${r1(2 * k)} 0 ${r1(8 * k)}z`, fill: c[i % c.length] }) + E('path', { d: `M${r1(x - 2.4 * k)} ${r1(y + 4.4 * k)}h${r1(4.8 * k)}`, stroke: '#fff3bf', 'stroke-width': r1(1.2 * k) })); }).join('');
    },
  },
  {
    // The city gate: the city's name in neon (yours, or "city_name" in the
    // config), your motto under it, and the medals you've earned.
    id: 'gate', layer: 'late',
    when: (data) => ({ name: String(data.city_name || data.username || '').slice(0, 20), motto: String(data.motto || '').slice(0, 34), medals: medals(data) }),
    say: (q) => `The city gate reads "${q.name}"${q.motto ? `, with the motto "${q.motto}"` : ''}${q.medals.length ? `, hung with ${q.medals.map((m) => m.words).join(', ')}` : ''}.`,
    draw(t, ctx, q, H) {
      if (!q.name) return '';
      // a little smaller when the pavement is crowded
      const half = r1(Math.max(q.name.length * 1.95 + 4, q.motto.length * 1.05 + 4, 20));
      let K = 1, x = null;
      for (K of [1, 0.85, 0.72]) { x = H.streetSpot(t, ctx, H.W * 0.8, half * K + 1, half * K + 1); if (x != null) break; }
      if (x == null) return '';
      const top = 176, y = 190, neon = t.crisp ? t.win[t.win.length - 1] : t.mode === 'light' ? '#ff5d8f' : '#ff7ac6', iron = t.crisp ? t.win[0] : '#343a46', trim = t.crisp ? t.win[0] : '#8d99ae';
      H.mark(ctx, 'city gate', x - half * K - 1, H.up(top - 1, K), x + half * K + 1, 221.5);
      let s = [-1, 1].map((f) => E('path', { d: `M${r1(x + f * (half - 1.6) - 1.6)} 221.4V${y - 5}h3.2V221.4z`, fill: iron }) + E('path', { d: `M${r1(x + f * (half - 1.6) - 2.6)} 221.6h5.2v-2.4h-5.2z`, fill: trim }) + E('circle', { cx: r1(x + f * (half - 1.6)), cy: y - 6.4, r: 1.7, fill: t.lamp || '#ffe08a' })).join('') +
        E('path', { d: `M${r1(x - half)} ${y - 1}V${y - 8}Q${x} ${top - 5} ${r1(x + half)} ${y - 8}V${y - 1}Q${x} ${y - 1} ${r1(x - half)} ${y - 1}z`, fill: iron, stroke: trim, 'stroke-width': 0.6 }) +
        E('text', { x, y: y - 3.6, 'font-family': 'monospace', 'font-size': 6, 'font-weight': 700, fill: neon, 'text-anchor': 'middle', class: t.mode === 'light' ? undefined : 'tw', style: t.mode === 'light' ? undefined : 'animation-duration:5s' }, esc(q.name));
      if (q.motto) s += E('rect', { x: r1(x - half + 2), y: y - 0.4, width: r1(2 * half - 4), height: 5, fill: trim }) + E('text', { x, y: y + 3.4, 'font-family': 'monospace', 'font-size': 3.4, fill: '#12161f', 'text-anchor': 'middle' }, esc(q.motto));
      const my = q.motto ? y + 5 : y - 1;
      q.medals.forEach((m, i) => {
        const mx = r1(x + (i - (q.medals.length - 1) / 2) * 9), c = t.crisp ? neon : m.c, ink = '#3b2f0b', cy = r1(my + 7.4);
        s += E('path', { d: `M${r1(mx - 1.5)} ${my}h3l-1 4.4h-1z`, fill: t.crisp ? iron : '#e03131' }) + E('circle', { cx: mx, cy, r: 3.2, fill: c, stroke: ink, 'stroke-width': 0.4 }) + E('path', m.id === 'key' ? { d: `M${mx} ${r1(cy - 0.2)}v2.2h0.9M${mx} ${r1(cy + 1)}h0.7M${r1(mx - 0.8)} ${r1(cy - 1)}a0.8 0.8 0 1 0 1.6 0a0.8 0.8 0 1 0 -1.6 0`, stroke: ink, 'stroke-width': 0.6, fill: 'none' }
          : m.id === 'gardener' ? { d: `M${mx} ${r1(cy + 1.8)}v-2.4q-1.8 0 -1.8 -1.6q1.8 0 1.8 1.6q0 -1.8 1.8 -1.8q0 1.8 -1.8 1.8`, stroke: ink, 'stroke-width': 0.6, fill: 'none' }
          : m.id === 'polyglot' ? { d: `M${r1(mx - 0.6)} ${r1(cy - 1.5)}l-1.3 1.5l1.3 1.5M${r1(mx + 0.6)} ${r1(cy - 1.5)}l1.3 1.5l-1.3 1.5`, stroke: ink, 'stroke-width': 0.6, fill: 'none' }
          : { d: `M${r1(mx + 0.3)} ${r1(cy - 2)}q1.8 1.6 1 3.2q-1 1.4 -2.2 0.2q-1 -1.4 0.4 -2.2q0.8 -0.4 0.8 -1.2z`, fill: ink });
      });
      return E('g', { transform: H.atScale(x, K) }, s);
    },
  },
  {
    // Your birthday ("birthday" in the config, MM-DD): a cake and confetti.
    id: 'birthday', layer: 'street', first: true,
    when: (data) => (/^\d\d-\d\d$/.test(data.birthday || '') && data.birthday === md(data) ? {} : null),
    say: () => 'Confetti falls round a birthday cake: happy birthday!',
    draw(t, ctx, q, H) {
      const K = H.W < 900 ? 0.8 : 1, x = H.streetSpot(t, ctx, H.W * 0.45, 17 * K, 17 * K);
      if (x == null) return '';
      H.mark(ctx, 'birthday cake', x - 16 * K, H.up(192, K), x + 16 * K, 221.5);
      const c = t.crisp ? t.win : ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#f783ac', '#b197fc'], pink = tone(t, '#f783ac'), cream = t.crisp ? t.win[t.win.length - 1] : '#fff4e6';
      ctx.css.push(`@keyframes confetti{0%{transform:translate(0,-20px) rotate(0)}100%{transform:translate(18px,310px) rotate(700deg)}}`);
      const R = rng(hash('confetti:' + ctx.data.username)), rain = Array.from({ length: 34 }, (_, i) => { const px = r1(H.W * ((i + R()) / 34)), dur = r1(6 + R() * 5); return E('g', { class: 'fb', style: anim('confetti', dur, { delay: r1(R() * dur) }) + 'transform-box:fill-box' }, E('rect', { x: px, y: TOP, width: 2.2, height: 3.4, rx: 0.4, fill: c[i % c.length] })); }).join('');
      let g = E('path', { d: `M${r1(x - 16)} 221.4v-1.8h32v1.8z`, fill: '#adb5bd' }) + E('rect', { x: r1(x - 14), y: 209.6, width: 28, height: 10.2, rx: 1.4, fill: pink }) + E('rect', { x: r1(x - 9), y: 201, width: 18, height: 9, rx: 1.4, fill: cream });
      g += E('path', { d: `M${r1(x - 14)} 210.4h28v2${'q-1.75 3 -3.5 0'.repeat(8)}z`, fill: cream }) + E('path', { d: `M${r1(x - 9)} 201.8h18v1.4${'q-1.5 2.6 -3 0'.repeat(6)}z`, fill: pink });
      for (let i = 0; i < 5; i++) { const cx = r1(x - 6.4 + i * 3.2); g += E('rect', { x: r1(cx - 0.6), y: 196, width: 1.2, height: 5.2, fill: c[i % c.length] }) + E('path', { d: `M${cx} 192.4q1.4 1.8 0 3.4q-1.4 -1.6 0 -3.4z`, fill: '#ff922b', class: 'tw', style: `animation-duration:${r1(0.8 + i * 0.13)}s` }); }
      return rain + E('g', { transform: H.atScale(x, K) }, g);
    },
  },
  {
    // A hall of fame plaque with this year's records.
    id: 'records', layer: 'front',
    when(data) {
      const c = yearDays(data).map((d) => d.count || 0), day = Math.max(0, ...c);
      let run = 0, streak = 0, week = 0;
      c.forEach((n, i) => { run = n > 0 ? run + 1 : 0; streak = Math.max(streak, run); week = Math.max(week, c.slice(Math.max(0, i - 6), i + 1).reduce((a, k) => a + k, 0)); });
      return day > 0 ? { day, week, streak } : null;
    },
    say: (q) => `A hall of fame plaque lists this year's records: ${q.day} in a day, ${q.week} in 7 days, and a ${q.streak}-day streak.`,
    draw(t, ctx, q, H) {
      const K = H.W < 900 ? 0.72 : 1, gold = t.crisp ? t.win[t.win.length - 1] : '#ffd43b', ink = t.crisp ? '#0f380f' : '#3b2a12', rows = [['DAY', q.day], ['WEEK', q.week], ['STREAK', q.streak]];
      for (const b of bigger(ctx.city)) {
        const p = H.wallSpot(ctx, b, 30 * K, 23 * K, 168);
        if (!p) continue;
        H.mark(ctx, 'records', p.x, p.y, p.x + 30 * K, p.y + 23 * K);
        return E('g', { transform: `translate(${r1(p.x * (1 - K))} ${r1(p.y * (1 - K))}) scale(${K})` }, E('rect', { x: p.x, y: p.y, width: 30, height: 23, rx: 1.4, fill: ink, stroke: gold, 'stroke-width': 0.8 }) + E('text', { x: r1(p.x + 15), y: r1(p.y + 5.4), 'font-family': 'monospace', 'font-size': 4.2, 'font-weight': 700, fill: gold, 'text-anchor': 'middle' }, 'RECORDS') +
          rows.map(([k, v], i) => E('text', { x: r1(p.x + 2.4), y: r1(p.y + 11 + i * 4.7), 'font-family': 'monospace', 'font-size': 4.2, fill: t.crisp ? gold : '#ffe8a3' }, k) + E('text', { x: r1(p.x + 27.6), y: r1(p.y + 11 + i * 4.7), 'font-family': 'monospace', 'font-size': 4.4, 'font-weight': 700, fill: '#ffffff', 'text-anchor': 'end' }, String(v))).join(''));
      }
      return '';
    },
  },
  {
    // Under the street, in a week without a train: power cables that glow to
    // the repos committed to today, roots under the repos older than a year,
    // and a server room under the biggest repo.
    id: 'under', layer: 'under',
    when(data, city) {
      const list = city.filter((b) => b.repo && !b.small && !b.repo.profile);
      if (!list.length) return null;
      return { live: list.filter((b) => b.repo.day_counts?.[data.today] > 0), old: list.filter((b) => age(data, b.repo.created_at) >= 365), big: [...list].sort((a, b) => (b.repo.size_kb || 0) - (a.repo.size_kb || 0))[0] };
    },
    say: (q) => `Under the street, ${q.live.length ? `power cables glow to ${plural(q.live.length, 'repo')} committed to today` : 'the power cables are dark'}, servers blink below the biggest repo${q.old.length ? ` and roots grow below ${plural(q.old.length, 'repo')} older than a year` : ''}.`,
    draw(t, ctx, q, H) {
      const soil = t.crisp ? t.dwin || t.win[0] : t.mode === 'light' ? '#8a6a4a' : '#2a1f18', pebble = H.mix(soil, '#ffffff', 0.16), wire = H.mix(soil, '#000000', 0.5), glow = t.crisp ? t.win[t.win.length - 1] : '#66d9ff', root = H.mix(soil, t.mode === 'light' ? '#3b2412' : '#c49a6c', 0.6), R = rng(hash('soil:' + ctx.data.username));
      ctx.css.push(`@keyframes current{to{stroke-dashoffset:-24}}`);
      let s = E('rect', { x: 0, y: 249, width: H.W, height: 11, fill: soil }) + E('path', { d: Array.from({ length: Math.round(H.W / 16) }, () => `M${r1(R() * H.W)} ${r1(251 + R() * 8)}h${r1(1 + R() * 2)}`).join(''), stroke: pebble, 'stroke-width': 1, 'stroke-linecap': 'round' }) + E('path', { d: `M0 252.6h${H.W}`, stroke: wire, 'stroke-width': 1.4 });
      const mid = (b) => b.x + b.w / 2, room = [mid(q.big) - 15, mid(q.big) + 15];
      for (const b of q.old) { const x = mid(b), d = Math.min(8, 3 + (age(ctx.data, b.repo.created_at) - 365) / 120); if (x > room[0] - 8 && x < room[1] + 8) continue; s += E('path', { d: `M${r1(x)} 249q0.6 ${r1(d * 0.6)} -1 ${r1(d)}M${r1(x + 2)} 249q2 ${r1(d * 0.5)} 5 ${r1(d * 0.8)}M${r1(x - 2)} 249q-2 ${r1(d * 0.5)} -6 ${r1(d * 0.7)}M${r1(x + 3)} ${r1(249 + d * 0.4)}q3 0.4 5 -0.4`, stroke: root, 'stroke-width': 1.1, fill: 'none', 'stroke-linecap': 'round' }); }
      if (q.live.length) {
        const xs = q.live.map(mid), far = Math.max(...xs);
        s += E('path', { d: `M0 252.6H${r1(far)}`, stroke: glow, 'stroke-width': 0.8, opacity: 0.45 }) + E('path', { d: `M0 252.6H${r1(far)}`, stroke: '#ffffff', 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-dasharray': '3 21', style: 'animation:current 1.1s linear infinite' }) + xs.map((x) => E('path', { d: `M${r1(x)} 252.6V249`, stroke: glow, 'stroke-width': 1.3 }) + E('circle', { cx: r1(x), cy: 252.6, r: 1.7, fill: glow, class: 'tw', style: 'animation-duration:1.4s' })).join('');
      }
      const rx = r1(clamp(room[0], 2, H.W - 32)), led = t.crisp ? [glow] : ['#69db7c', '#4dabf7', '#ffd43b'];
      s += E('rect', { x: rx, y: 249.6, width: 30, height: 10.4, fill: t.crisp ? '#0f380f' : '#0d1117', stroke: pebble, 'stroke-width': 0.6 });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) s += E('rect', { x: r1(rx + 2 + i * 6.8), y: r1(251 + j * 2.9), width: 5.6, height: 2.1, rx: 0.3, fill: t.crisp ? t.win[0] : '#343a46' }) + E('circle', { cx: r1(rx + 3.2 + i * 6.8), cy: r1(252 + j * 2.9), r: 0.6, fill: led[(i + j) % led.length], class: 'tw', style: `animation-duration:${r1(0.7 + ((i * 3 + j * 5) % 7) * 0.25)}s` }) + E('circle', { cx: r1(rx + 5 + i * 6.8), cy: r1(252 + j * 2.9), r: 0.6, fill: led[(i + 2 * j + 1) % led.length] });
      return s;
    },
  },
  {
    // A CLOSED sign on archived repos.
    id: 'closed', layer: 'front',
    when(data, city) { const list = city.filter((b) => real(b) && b.repo.archived && b.w >= 24); return list.length ? { list } : null; },
    say: (q) => `A closed sign hangs on ${q.list.map(nameOf).join(' and ')}, archived.`,
    draw(t, ctx, q, H) {
      const K = H.W < 900 ? 0.85 : 1, on = [], s = q.list.map((o) => {
        const b = ctx.city.find((c) => c.x === o.x) || o, p = H.wallSpot(ctx, b, 23 * K, 12 * K, 180);
        if (!p) return '';
        on.push(o); H.mark(ctx, 'closed', p.x, p.y, p.x + 23 * K, p.y + 12 * K);
        const cx = r1(p.x + 11.5), red = tone(t, '#e03131');
        return E('g', { transform: `translate(${r1(p.x * (1 - K))} ${r1(p.y * (1 - K))}) scale(${K})` }, E('path', { d: `M${r1(cx - 8)} ${r1(p.y + 4)}L${cx} ${p.y}L${r1(cx + 8)} ${r1(p.y + 4)}`, stroke: t.crisp ? t.win[0] : '#868e96', 'stroke-width': 0.6, fill: 'none' }) + E('rect', { x: p.x, y: r1(p.y + 4), width: 23, height: 8, rx: 1, fill: t.crisp ? '#0f380f' : '#fff5f5', stroke: red, 'stroke-width': 0.8 }) + E('text', { x: cx, y: r1(p.y + 9.9), 'font-family': 'monospace', 'font-size': 5.2, 'font-weight': 700, fill: t.crisp ? t.win[t.win.length - 1] : red, 'text-anchor': 'middle' }, 'CLOSED'));
      }).join('');
      if (on.length) q.list = on;
      return s;
    },
  },
  {
    // A satellite dish on repos with a live website.
    id: 'dish', layer: 'roof',
    when(data, city) { const list = city.filter((b) => real(b) && b.repo.site && b.w >= 20); return list.length ? { list } : null; },
    say: (q) => `A satellite dish on the roof of ${q.list.map(nameOf).join(' and ')} beams out a live website.`,
    draw(t, ctx, q, H) {
      const K = H.W < 900 ? 0.8 : 1, on = [], s = q.list.map((o) => {
        const b = ctx.city.find((c) => c.x === o.x) || o, at = H.roofX(ctx, b, 6 * K, [12 * K, 11 * K], [0.72, 0.6, 0.82, 0.28, 0.4, 0.18, 0.5]);
        if (!at) return '';
        const { x, base } = at; on.push(o); H.mark(ctx, 'dish', x - 6 * K, base - 12 * K, x + 6 * K, base);
        const bowl = t.crisp ? t.win[t.win.length - 1] : '#e9ecef', leg = t.crisp ? t.win[0] : '#868e96', wave = t.crisp ? t.win[t.win.length - 1] : t.mode === 'light' ? '#1c7ed6' : '#74c0fc';
        return E('g', { transform: `translate(${r1(x * (1 - K))} ${r1(base * (1 - K))}) scale(${K})` }, E('path', { d: `M${r1(x - 4.4)} ${base}l2.4 -5l2.4 5M${r1(x - 2)} ${r1(base - 5)}v5`, stroke: leg, 'stroke-width': 0.9, fill: 'none' }) + E('path', { d: `M${r1(x - 5.4)} ${r1(base - 9)}A5 5 0 0 0 ${r1(x + 2)} ${r1(base - 3)}z`, fill: bowl, stroke: leg, 'stroke-width': 0.5 }) + E('path', { d: `M${r1(x - 1.7)} ${r1(base - 6)}l2 -2.4`, stroke: leg, 'stroke-width': 0.7 }) + E('circle', { cx: r1(x + 0.5), cy: r1(base - 8.6), r: 0.8, fill: tone(t, '#e03131', 1) }) +
          [2.2, 4.2].map((r, i) => E('path', { d: `M${r1(x + 0.8)} ${r1(base - 9 - r)}A${r} ${r} 0 0 1 ${r1(x + 0.8 + r)} ${r1(base - 9)}`, stroke: wave, 'stroke-width': 0.8, fill: 'none', class: 'tw', style: `animation-duration:1.6s;animation-delay:-${r1(i * 0.5)}s` })).join(''));
      }).join('');
      if (on.length) q.list = on;
      return s;
    },
  },
  {
    // Painted ticks on a repo for issues closed in the last 7 days.
    id: 'ticks', layer: 'front',
    when(data, city) { const n = (b) => (b.repo.closed_at || []).filter((d) => { const k = age(data, d); return k >= 0 && k < 7; }).length; const list = city.filter((b) => real(b) && b.w >= 20 && n(b) > 0).map((b) => [b, n(b)]); return list.length ? { list } : null; },
    say: (q) => `Painted ticks mark issues closed in the last 7 days: ${q.list.map(([b, n]) => `${n} on ${nameOf(b)}`).join(', ')}.`,
    draw(t, ctx, q, H) {
      const on = [], c = t.crisp ? t.win : ['#51cf66', '#ffd43b', '#4dabf7', '#ff8787', '#b197fc'];
      const s = q.list.map((o) => {
        const b = ctx.city.find((k) => k.x === o[0].x) || o[0], n = Math.min(5, o[1], Math.floor((b.w - 6) / 7)), w = n * 7 + 1, p = H.wallSpot(ctx, b, w, 8, 186);
        if (!p) return '';
        on.push(o); H.mark(ctx, 'ticks', p.x, p.y, p.x + w, p.y + 8);
        return Array.from({ length: n }, (_, i) => E('path', { d: `M${r1(p.x + 1 + i * 7)} ${r1(p.y + 4 + (i % 2))}l2 2.6l3.6 -5.6`, stroke: c[i % c.length], 'stroke-width': 1.7, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })).join('');
      }).join('');
      if (on.length) q.list = on;
      return s;
    },
  },
  {
    // A fire engine drives past while a repo's checks are failing.
    id: 'fireengine', layer: 'moving',
    when(data, city) { const list = city.filter((b) => real(b) && b.repo.ci === 'fail'); return list.length ? { list } : null; },
    say: (q) => `A fire engine races past: checks are failing on ${q.list.length === 1 ? nameOf(q.list[0]) : `${q.list.length} repos`}.`,
    draw(t, ctx, q, H) {
      const b = 233.5, red = tone(t, '#d6202b', 1), dark = H.mix('#d6202b', '#000000', 0.4), pale = t.crisp ? t.win[0] : '#e9ecef', glass = '#10202f', tyre = '#1b1f24', lamp = t.lamp || '#ffe08a', spin = r1((2 * Math.PI * 2.9 * 8) / (H.W + 160) * 100) / 100;
      const wheel = (cx) => E('circle', { cx, cy: b - 2.9, r: 2.9, fill: tyre }) + E('circle', { cx, cy: b - 2.9, r: 1.5, fill: '#a7b0bd' }) + E('g', { style: `transform-box:fill-box;transform-origin:center;animation:spin ${spin}s linear infinite` }, E('path', { d: `M${cx - 1.5} ${b - 2.9}h3M${cx} ${b - 4.4}v3`, stroke: tyre, 'stroke-width': 0.45 }));
      // the cab leads on the right; ladder on top, hose reel and lockers behind
      const g = E('path', { d: `M0 ${b - 3}V${b - 14}h31v11z`, fill: red }) + E('path', { d: `M32 ${b - 3}V${b - 16.4}h9.4q1 0 1.5 1l2.4 5.4q0.8 0.6 0.8 2v5z`, fill: red }) + E('path', { d: `M34 ${b - 10}v-4.6h6.8l2 4.6z`, fill: glass }) + E('path', { d: `M0 ${b - 6.4}h46`, stroke: pale, 'stroke-width': 1.2 }) +
        [2, 10.4, 18.8].map((x) => E('rect', { x, y: b - 12.4, width: 7, height: 5, rx: 0.4, fill: dark })).join('') + E('circle', { cx: 28.6, cy: b - 10, r: 1.8, fill: 'none', stroke: pale, 'stroke-width': 0.9 }) +
        E('path', { d: `M-2 ${b - 16}h33M-2 ${b - 18.2}h33${Array.from({ length: 9 }, (_, i) => `M${1 + i * 3.6} ${b - 18.2}v2.2`).join('')}`, stroke: pale, 'stroke-width': 0.7 }) +
        E('rect', { x: 34, y: b - 18.4, width: 3, height: 2, rx: 0.6, fill: '#ff4d4d', class: 'tw', style: 'animation-duration:.5s' }) + E('rect', { x: 37.4, y: b - 18.4, width: 3, height: 2, rx: 0.6, fill: '#4dabf7', class: 'tw', style: 'animation-duration:.5s;animation-delay:-.25s' }) +
        E('rect', { x: 44.8, y: b - 8, width: 1.6, height: 1.8, rx: 0.4, fill: lamp }) + (t.mode !== 'light' ? E('path', { d: `M46.4 ${b - 7.2}l18 -3.4v7z`, fill: lamp, opacity: 0.18 }) : '') + wheel(7) + wheel(38);
      return E('g', { style: anim('carL', 8, { delay: 2.6 }) }, g);
    },
  },
  {
    // A small plate with each public repo's language, in GitHub's colour for it.
    id: 'glyph', layer: 'front',
    when(data, city) { const list = city.filter((b) => real(b) && b.w >= 20 && b.repo.language); return list.length ? { list } : null; },
    say: (q) => `Language plates: ${q.list.slice(0, 6).map((b) => `${nameOf(b)} is ${b.repo.language}`).join(', ')}.`,
    draw(t, ctx, q, H) {
      const on = [], s = q.list.map((o) => {
        const b = ctx.city.find((c) => c.x === o.x) || o, p = H.wallSpot(ctx, b, 10, 8, 186);
        if (!p) return '';
        on.push(o); H.mark(ctx, 'language', p.x, p.y, p.x + 10, p.y + 8);
        const c = t.crisp ? t.win[t.win.length - 1] : /^#[0-9a-f]{6}$/i.test(o.repo.language_color || '') ? o.repo.language_color : '#8b949e';
        return E('rect', { x: p.x, y: p.y, width: 10, height: 8, rx: 1.6, fill: c, stroke: t.crisp ? t.win[0] : '#ffffff', 'stroke-width': 0.5 }) + E('text', { x: r1(p.x + 5), y: r1(p.y + 6), 'font-family': 'monospace', 'font-size': 5.8, 'font-weight': 700, fill: t.crisp ? '#0f380f' : inkOn(c), 'text-anchor': 'middle' }, esc(short(o.repo.language)));
      }).join('');
      if (on.length) q.list = on;
      return s;
    },
  },
  {
    // A greenhouse on the roof of notebook and data repos.
    id: 'greenhouse', layer: 'roof',
    when(data, city) { const list = city.filter((b) => real(b) && b.w >= 24 && ['Jupyter Notebook', 'R', 'Julia'].includes(b.repo.language)); return list.length ? { list } : null; },
    say: (q) => `A rooftop greenhouse grows on ${q.list.map(nameOf).join(' and ')}, ${q.list.length === 1 ? 'a notebook repo' : 'notebook repos'}.`,
    draw(t, ctx, q, H) {
      const K = H.W < 900 ? 0.7 : 1, on = [], glass = t.crisp ? t.win[0] : '#c3fae8', bar = t.crisp ? t.win[t.win.length - 1] : '#099268', leaf = tone(t, '#40c057', 1), s = q.list.map((o) => {
        const b = ctx.city.find((c) => c.x === o.x) || o, at = H.roofX(ctx, b, 9 * K, [12 * K, 11 * K], [0.72, 0.62, 0.5, 0.78, 0.3, 0.38]);
        if (!at) return '';
        const { x, base } = at; on.push(o); H.mark(ctx, 'greenhouse', x - 9 * K, base - 12 * K, x + 9 * K, base);
        return E('g', { transform: `translate(${r1(x * (1 - K))} ${r1(base * (1 - K))}) scale(${K})` }, E('path', { d: `M${r1(x - 8.6)} ${base}v-7q8.6 -9 17.2 0v7z`, fill: glass, opacity: 0.75 }) + [-5.4, 0, 5.4].map((d, i) => E('path', { d: `M${r1(x + d)} ${base}v${-3 - (i % 2) * 1.6}m0 0q-2 -0.4 -2 -2q2 0 2 2q0 -2 2 -2.2q0 2 -2 2.2`, stroke: leaf, 'stroke-width': 0.8, fill: leaf })).join('') +
          E('path', { d: `M${r1(x - 8.6)} ${base}v-7q8.6 -9 17.2 0v7M${r1(x - 8.6)} ${r1(base - 7)}h17.2M${r1(x - 2.9)} ${base}v-10.6M${r1(x + 2.9)} ${base}v-10.6`, stroke: bar, 'stroke-width': 0.7, fill: 'none' }));
      }).join('');
      if (on.length) q.list = on;
      return s;
    },
  },
  {
    // The mascot of your most-used language: a snake for Python, a cube robot
    // for JavaScript and TypeScript, a mug for Java, a round robot otherwise.
    id: 'mascot', layer: 'late',
    when(data) { const l = data.languages?.[0]?.name; return l ? { l, kind: l === 'Python' || l === 'Jupyter Notebook' ? 'snake' : ['JavaScript', 'TypeScript'].includes(l) ? 'cube robot' : l === 'Java' ? 'coffee mug' : 'little robot' } : null; },
    say: (q) => `A ${q.kind} waves from the pavement, the mascot of the most-used language, ${q.l}.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.62, 8, 8);
      if (x == null) return '';
      H.mark(ctx, 'mascot', x - 7.6, 203, x + 7.6, 221.5);
      const P = (dx, y) => `${r1(x + dx)} ${y}`, eye = (dx, y, r = 0.9) => E('circle', { cx: r1(x + dx), cy: y, r, fill: '#ffffff' }) + E('circle', { cx: r1(x + dx + 0.3), cy: y, r: r1(r * 0.5), fill: '#111111' });
      ctx.css.push('@keyframes sway{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}');
      const sway = (g) => E('g', { style: `transform-box:view-box;transform-origin:${x}px 221px;animation:sway 1.8s ease-in-out infinite` }, g);
      if (q.kind === 'snake') {
        const a = tone(t, '#3776ab'), y = tone(t, '#ffd43b', 1);
        return E('ellipse', { cx: x, cy: 219.2, rx: 7, ry: 2.2, fill: a }) + E('ellipse', { cx: x, cy: 216.8, rx: 5.4, ry: 2, fill: y }) + sway(E('path', { d: `M${P(1, 216)}q-5 -2.6 -1.6 -5.6q2 -2 0.6 -4`, stroke: a, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }) + E('ellipse', { cx: r1(x + 1), cy: 205.4, rx: 3.4, ry: 2.4, fill: a }) + eye(1.6, 204.8) + E('path', { d: `M${P(4.2, 206)}l2 0.2l0.8 -0.6M${P(6.2, 206.2)}l0.7 0.7`, stroke: '#e03131', 'stroke-width': 0.5, fill: 'none' }));
      }
      if (q.kind === 'coffee mug') return sway(E('path', { d: `M${P(-5, 207)}h10v11q0 3 -3 3h-4q-3 0 -3 -3z`, fill: tone(t, '#e76f00', 1) }) + E('path', { d: `M${P(5, 209.6)}q4 0 3 4q-0.6 2.4 -3 2.4`, stroke: tone(t, '#e76f00', 1), 'stroke-width': 1.4, fill: 'none' }) + eye(-1.8, 212, 1.2) + eye(1.8, 212, 1.2) + E('path', { d: `M${P(-1.4, 215)}q1.4 1.4 2.8 0`, stroke: '#111111', 'stroke-width': 0.6, fill: 'none' }));
      const cube = q.kind === 'cube robot', c = tone(t, cube ? '#f7df1e' : '#74c0fc', 1), d = H.mix(cube ? '#f7df1e' : '#74c0fc', '#000000', 0.3), leg = t.crisp ? t.win[0] : '#495057';
      return E('path', { d: `M${P(-2.4, 217)}v3.8h-1.4M${P(2.4, 217)}v3.8h1.4`, stroke: leg, 'stroke-width': 1.3, fill: 'none', 'stroke-linecap': 'round' }) + sway((cube ? E('rect', { x: r1(x - 5), y: 207.4, width: 10, height: 10, rx: 1, fill: c }) + E('path', { d: `M${P(5, 208)}l1.8 -1.4v9.4l-1.8 1.2zM${P(-4.6, 207.4)}l1.8 -1.4h9.6l-1.8 1.4z`, fill: d }) : E('circle', { cx: x, cy: 212.4, r: 5.4, fill: c })) + eye(-1.8, 211.4, 1.2) + eye(1.8, 211.4, 1.2) + E('path', { d: `M${P(-1.4, 214.6)}q1.4 1.2 2.8 0`, stroke: '#14181f', 'stroke-width': 0.6, fill: 'none' }) + E('path', { d: `M${P(0, cube ? 206 : 207)}v-2.2`, stroke: leg, 'stroke-width': 0.7 }) + E('circle', { cx: x, cy: cube ? 203.6 : 204.4, r: 0.9, fill: '#ff6b6b', class: 'tw', style: 'animation-duration:1.4s' }) + E('path', { d: `M${P(-5, 212)}l-2 -2.6`, stroke: leg, 'stroke-width': 1.1, 'stroke-linecap': 'round' }));
    },
  },
  {
    // A dog sits by your biggest repo and a cat by your smallest.
    id: 'pets', layer: 'late',
    when(data, city) { const list = city.filter((b) => real(b) && !b.repo.private).sort((a, b) => (b.repo.size_kb || 0) - (a.repo.size_kb || 0)); return list.length > 1 ? { dog: list[0], cat: list[list.length - 1] } : null; },
    say: (q) => [q.dog && `A dog sits near ${nameOf(q.dog)}, the biggest public repo`, q.cat && `${q.dog ? 'a' : 'A'} cat near ${nameOf(q.cat)}, the smallest`].filter(Boolean).join(', and ') + '.',
    draw(t, ctx, q, H) {
      const spot = (b) => { const x = H.streetSpot(t, ctx, b.x + b.w * 0.6, 5.4, 5.4); if (x == null || Math.abs(x - b.x - b.w / 2) > 90) return null; H.mark(ctx, 'pet', x - 5, 208, x + 5, 221.5); return x; };
      const wag = (ox, oy, d) => `transform-box:view-box;transform-origin:${r1(ox)}px ${oy}px;animation:sway ${d}s ease-in-out infinite`;
      ctx.css.push('@keyframes sway{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}');
      let s = '';
      const dx = spot(q.dog);
      if (dx == null) q.dog = null; else {
        const c = tone(t, '#b9793f', 1), d = H.mix('#b9793f', '#000000', 0.4);
        s += E('path', { d: `M${r1(dx - 3.4)} 220q-3 -0.6 -2.4 -4`, stroke: c, 'stroke-width': 1.3, fill: 'none', 'stroke-linecap': 'round', style: wag(dx - 3.4, 220, 0.5) }) + E('path', { d: `M${r1(dx - 4)} 221.2q-0.4 -7 4 -8.4h2.6v8.4z`, fill: c }) + E('circle', { cx: r1(dx + 1.6), cy: 211.6, r: 2.9, fill: c }) + E('path', { d: `M${r1(dx + 3.4)} 211.4h2q0.8 0.2 0.6 1.2q-0.4 0.8 -2.8 0.8z`, fill: c }) + E('path', { d: `M${r1(dx - 0.6)} 209.6q-1.8 1 -1.2 4q1.6 0 1.8 -3.6z`, fill: d }) + E('circle', { cx: r1(dx + 5.6), cy: 211.8, r: 0.5, fill: '#14181f' }) + E('circle', { cx: r1(dx + 2.8), cy: 211, r: 0.45, fill: '#14181f' }) + E('path', { d: `M${r1(dx - 0.4)} 214.2h3.8`, stroke: '#e03131', 'stroke-width': 0.9 });
      }
      const cx = spot(q.cat);
      if (cx == null) q.cat = null; else {
        const c = tone(t, '#5c6270', 1), d = t.crisp ? t.win[0] : '#e9ecef';
        s += E('path', { d: `M${r1(cx - 2.6)} 220.6q-4.4 -0.2 -2.8 -5`, stroke: c, 'stroke-width': 1.1, fill: 'none', 'stroke-linecap': 'round', style: wag(cx - 2.6, 220.6, 2.4) }) + E('path', { d: `M${r1(cx - 3)} 221.2q0 -6 3 -7h2v7z`, fill: c }) + E('circle', { cx: r1(cx + 1), cy: 212.8, r: 2.4, fill: c }) + E('path', { d: `M${r1(cx - 1.2)} 211.6l0.2 -2.6l1.6 1.4zM${r1(cx + 3.2)} 211.6l-0.2 -2.6l-1.6 1.4z`, fill: c }) + E('path', { d: `M${r1(cx + 0.2)} 212.6h0.5M${r1(cx + 1.8)} 212.6h0.5`, stroke: '#ffe066', 'stroke-width': 0.8 }) + E('path', { d: `M${r1(cx - 0.2)} 216.4q1 1.2 2 0`, stroke: d, 'stroke-width': 1.2, fill: 'none' });
      }
      return s;
    },
  },
  {
    // A juggler with a ball for each repo pushed to today (2 to 6).
    id: 'juggler', layer: 'late',
    when(data) { const n = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.profile && (r.day_counts?.[data.today] > 0)).length; return n >= 2 ? { n: Math.min(6, n) } : null; },
    say: (q) => `A juggler keeps ${q.n} balls in the air, one for each repo committed to today.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.55, 8, 8);
      if (x == null) return '';
      H.mark(ctx, 'juggler', x - 7, 192, x + 7, 221.5);
      const c = t.crisp ? t.win : ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#f783ac', '#ffa94d'];
      ctx.css.push('@keyframes jugx{0%,100%{transform:translateX(-4.6px)}50%{transform:translateX(4.6px)}}@keyframes jugy{0%,100%{transform:translateY(0)}50%{transform:translateY(-13px)}}@keyframes sway{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}');
      const dur = r1(0.9 + q.n * 0.2);
      return person(x, tone(t, '#7048e8', 1), SKIN[2], { legs: tone(t, '#e8590c') }) + E('path', { d: `M${r1(x - 2.2)} 204.8h4.4l-1.6 -4.2z`, fill: tone(t, '#ffd43b', 1) }) + E('path', { d: `M${r1(x - 1.8)} 210.4l-2.8 -1M${r1(x + 1.8)} 210.4l2.8 -1`, stroke: SKIN[2], 'stroke-width': 1.1, 'stroke-linecap': 'round' }) +
        Array.from({ length: q.n }, (_, i) => E('g', { style: `animation:jugx ${r1(dur * 2)}s linear infinite;animation-delay:-${r1((i * dur * 2) / q.n)}s` }, E('g', { style: `animation:jugy ${dur}s cubic-bezier(.3,.7,.7,.3) infinite;animation-delay:-${r1((i * dur * 2) / q.n)}s` }, E('circle', { cx: x, cy: 207.4, r: 1.4, fill: c[i % c.length] })))).join('');
    },
  },
  {
    // Two builders carry bricks to the repo with the most commits today (3 or more).
    id: 'builders', layer: 'moving',
    when(data, city) { const b = city.filter((o) => real(o) && (o.repo.day_counts?.[data.today] || 0) >= 3).sort((a, c) => c.repo.day_counts[data.today] - a.repo.day_counts[data.today])[0]; return b ? { b, n: b.repo.day_counts[data.today] } : null; },
    say: (q) => `Two builders carry bricks towards ${nameOf(q.b)}, today's busiest repo with ${plural(q.n, 'commit')}.`,
    draw(t, ctx, q, H) {
      const vest = tone(t, '#ff922b', 1), hat = tone(t, '#ffd43b', 1), brick = tone(t, '#c0563b'), line = H.mix('#c0563b', '#ffffff', 0.45), plank = tone(t, '#8b5a2b');
      const man = (x, i) => { const leg = (rev) => E('g', { style: `transform-box:view-box;transform-origin:${x}px 213.6px;animation:leg .55s ease-in-out infinite alternate${rev ? '-reverse' : ''}` }, E('path', { d: `M${x} 213.6v7.2h1.2`, stroke: '#2b3a55', 'stroke-width': 1.6, 'stroke-linecap': 'round', fill: 'none' })); return leg(0) + leg(1) + E('rect', { x: x - 2, y: 208, width: 4, height: 6, rx: 1, fill: vest }) + E('path', { d: `M${x - 2} 211h4`, stroke: '#fff3bf', 'stroke-width': 0.8 }) + E('circle', { cx: x, cy: 205.8, r: 2.1, fill: SKIN[i] }) + E('path', { d: `M${x - 2.4} 205.2a2.4 2.4 0 0 1 4.8 0h1v0.7h-5.8z`, fill: hat }); };
      let load = E('path', { d: 'M-27 213h26', stroke: plank, 'stroke-width': 1.2 });
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) load += E('rect', { x: r1(-22 + j * 2 + i * 4.1), y: r1(209.7 - j * 2.7), width: 3.8, height: 2.4, fill: brick, stroke: line, 'stroke-width': 0.3 });
      return E('g', { style: anim('carL', 36, { delay: 12 }) }, man(-28, 1) + man(0, 2) + load + E('path', { d: 'M-27.6 209.6l1.6 3.2M0.4 209.6l-1.8 3.2', stroke: SKIN[1], 'stroke-width': 1.1, 'stroke-linecap': 'round' }));
    },
  },
  {
    // A lemonade stand in summer (April to June in India, June to August
    // elsewhere): a glass for each of the last 7 days you contributed on.
    id: 'lemonade', layer: 'late',
    when(data) { const m = +(data.today || '').slice(5, 7); return (india(data) ? [4, 5, 6] : [6, 7, 8]).includes(m) ? { n: activeDays(data) } : null; },
    say: (q) => `A lemonade stand is open for the summer${q.n ? `, with ${plural(q.n, 'glass', 'glasses')} for the days contributed on this week` : ''}.`,
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.25, 13, 13);
      if (x == null) return '';
      H.mark(ctx, 'lemonade', x - 12.6, 192, x + 12.6, 221.5);
      const y = tone(t, '#ffd43b', 1), w = t.crisp ? t.win[0] : '#ffffff', wood = tone(t, '#c08552'), leaf = tone(t, '#40c057', 1), juice = t.crisp ? y : '#ffe066';
      let s = E('path', { d: `M${r1(x - 10.6)} 221V198M${r1(x + 10.6)} 221V198`, stroke: wood, 'stroke-width': 1.3 }) + E('path', { d: `M${r1(x - 12.6)} 198.4l2 -5h21.2l2 5z`, fill: y }) + [0, 2, 4].map((i) => E('path', { d: `M${r1(x - 8.4 + i * 4.2)} 198.4l${r1(1.2 - i * 0.24)} -5h${3.6}l${r1(0.2 + 0.2 * i)} 5z`, fill: w })).join('') + E('rect', { x: r1(x - 11.6), y: 209, width: 23.2, height: 12.2, rx: 0.8, fill: wood }) + E('rect', { x: r1(x - 12.2), y: 208, width: 24.4, height: 1.8, rx: 0.4, fill: H.mix('#c08552', '#ffffff', 0.35) });
      s += E('circle', { cx: x, cy: 215.4, r: 4.2, fill: y }) + E('circle', { cx: x, cy: 215.4, r: 3.2, fill: '#fff9db' }) + E('path', { d: [0, 60, 120].map((a) => { const u = (a * Math.PI) / 180; return `M${r1(x - Math.cos(u) * 2.8)} ${r1(215.4 - Math.sin(u) * 2.8)}L${r1(x + Math.cos(u) * 2.8)} ${r1(215.4 + Math.sin(u) * 2.8)}`; }).join(''), stroke: y, 'stroke-width': 0.7 }) + E('path', { d: `M${r1(x + 3)} 212q1.6 -2.2 3.6 -1.4q-0.8 2.2 -3.6 1.4z`, fill: leaf });
      for (let i = 0; i < q.n; i++) { const gx = r1(x - 10 + i * 3.2); s += E('path', { d: `M${gx} 203.8h2.2l-0.4 4.2h-1.4z`, fill: '#e7f5ff', opacity: 0.9 }) + E('path', { d: `M${r1(gx + 0.1)} 205h2l-0.3 3h-1.4z`, fill: juice }) + E('path', { d: `M${r1(gx + 1.2)} 206l0.9 -3.4`, stroke: '#e03131', 'stroke-width': 0.4 }); }
      return s;
    },
  },
  {
    // A cherry tree in March and April: more blossom for every week the
    // streak has run (up to 4).
    id: 'blossom', layer: 'late',
    when(data) { const m = (data.today || '').slice(5, 7); return m === '03' || m === '04' ? { n: Math.min(4, Math.floor((data.streak || 0) / 7)) } : null; },
    say: (q) => (q.n ? `A cherry tree is ${['', 'starting to bloom', 'half in bloom', 'mostly in bloom', 'in full bloom'][q.n]}, more for every week of the streak.` : 'A cherry tree is in bud, waiting for a week-long streak to bloom.'),
    draw(t, ctx, q, H) {
      const x = H.streetSpot(t, ctx, H.W * 0.7, 12, 12);
      if (x == null) return '';
      H.mark(ctx, 'cherry tree', x - 11, 184, x + 11, 221.5);
      const R = rng(hash('blossom:' + ctx.data.username)), bark = tone(t, '#6f4e37'), pinks = t.crisp ? t.win : ['#ffc9de', '#ffa8c9', '#ff8fb8', '#ffe3ee'], leaf = tone(t, '#74b816');
      let s = E('path', { d: `M${x} 221.4q-0.6 -8 0.4 -14M${r1(x + 0.2)} 211q-4 -4 -7 -8M${r1(x + 0.2)} 209q3 -5 7 -9M${r1(x + 0.4)} 207q-1 -6 -1 -12`, stroke: bark, 'stroke-width': 1.7, fill: 'none', 'stroke-linecap': 'round' });
      const tips = [[-7, 202], [7, 199], [-1, 194], [-4, 197], [4, 194], [0, 201], [-8, 199], [8, 203], [3, 189], [-4, 191]];
      if (!q.n) return s + tips.map(([a, y]) => E('circle', { cx: r1(x + a), cy: y, r: 1, fill: leaf })).join('') + tips.slice(0, 6).map(([a, y]) => E('circle', { cx: r1(x + a + 1.6), cy: y - 1.4, r: 0.8, fill: pinks[2] })).join('');
      const shown = tips.slice(0, 4 + q.n * 2 > 10 ? 10 : 2 + q.n * 2);
      s += shown.map(([a, y], i) => E('circle', { cx: r1(x + a), cy: y, r: r1(2.4 + q.n * 0.5), fill: pinks[i % pinks.length] })).join('') + shown.map(([a, y], i) => E('circle', { cx: r1(x + a + R() * 3 - 1.5), cy: r1(y + R() * 3 - 1.5), r: 0.7, fill: '#ffffff' })).join('');
      ctx.css.push('@keyframes petal{0%{transform:translate(0,0) rotate(0);opacity:1}85%{opacity:1}100%{transform:translate(9px,24px) rotate(300deg);opacity:0}}');
      return s + Array.from({ length: q.n + 1 }, (_, i) => E('path', { d: `M${r1(x - 6 + i * 3.4)} ${197 + (i % 2) * 3}q1 -1 1.8 0q-0.8 1 -1.8 0z`, fill: pinks[1], class: 'fb', style: anim('petal', 5 + i, { delay: i * 1.7 }) + 'transform-box:fill-box' })).join('');
    },
  },
  {
    // Monsoon puddles on the road, July to September in India: one for each
    // of the last 7 days without a contribution.
    id: 'puddles', layer: 'late',
    when(data) { const m = +(data.today || '').slice(5, 7), n = 7 - activeDays(data); return india(data) && m >= 7 && m <= 9 && n > 0 ? { n } : null; },
    say: (q) => `${plural(q.n, 'monsoon puddle')} ${q.n === 1 ? 'lies' : 'lie'} on the road, one for each day without a contribution this week.`,
    draw(t, ctx, q, H) {
      const R = rng(hash('puddles:' + ctx.data.username)), c = t.crisp ? t.win[0] : t.mode === 'light' ? '#74b9e6' : '#4a76a8', shine = t.crisp ? t.win[t.win.length - 1] : '#dbeeff';
      ctx.css.push('@keyframes ripple{0%{transform:scale(.2);opacity:.9}100%{transform:scale(1);opacity:0}}');
      return Array.from({ length: q.n }, (_, i) => { const x = r1(H.W * ((i + 0.2 + R() * 0.6) / q.n)), y = i % 2 ? 227.4 : 240.6, rx = r1(9 + R() * 5); return E('path', { d: `M${r1(x - rx)} ${y}q0.6 -2.6 ${r1(rx * 0.7)} -2.4q${r1(rx * 0.6)} -1 ${r1(rx * 0.9)} 0.4q${r1(rx * 0.5)} 0.8 ${r1(rx * 0.3)} 2.2q-0.6 1.8 ${r1(-rx * 0.8)} 1.8q${r1(-rx * 0.9)} 0.8 ${r1(-rx * 1.1)} -2z`, fill: c, opacity: 0.85 }) + E('path', { d: `M${r1(x - rx * 0.5)} ${r1(y - 1)}h${r1(rx * 0.5)}`, stroke: shine, 'stroke-width': 0.6, opacity: 0.8 }) + E('ellipse', { cx: r1(x + rx * 0.1), cy: y, rx: r1(rx * 0.6), ry: 1.4, fill: 'none', stroke: shine, 'stroke-width': 0.5, style: `transform-box:fill-box;transform-origin:center;animation:ripple ${r1(1.4 + (i % 3) * 0.5)}s ease-out infinite;animation-delay:-${r1(R() * 2)}s` }); }).join('');
    },
  },
];
