// Things that turn up in the city on special days or when something special
// happens. Each piece is one entry:
//   id     its class in the picture (pc-<id>)
//   layer  where it's drawn: 'sky', 'back' (behind the towers), 'roof',
//          'street' (needs a road) or 'moving' (crosses the street)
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
];
