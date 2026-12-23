// Things that turn up in the city on special days or when something special
// happens. Each piece is one entry:
//   id     its class in the picture (pc-<id>)
//   layer  where it's drawn: 'sky', 'back' (behind the towers), 'roof',
//          'front' (on the towers, behind the name signs), 'street' (needs a
//          road) or 'moving' (crosses the street)
//   first  true for a one-day piece that gets its place before the others
//   when   what it shows, from your data, or null when it isn't there
//   draw   the drawing, or '' when there's no free room for it
//   say    the sentence for the picture's description
// render.mjs places them, and only describes the ones that were drawn. The
// helpers come in as H (free places, colours, the picture's width).
import { E, anim, clamp, r1, rng, hash } from './svg.mjs';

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
];
