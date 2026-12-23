// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// "My year in the city": the numbers behind the film on the city page, from
// your contribution calendar and your repos' creation dates. A private repo
// only ever counts as "one more new building" in its month, which the monthly
// pictures already show: no name, no day, no commits.
import { layoutCity } from './render.mjs';
import { TOP } from './svg.mjs';

const r1 = (v) => Math.round(v * 10) / 10, dayAfter = (iso) => new Date(Date.parse(iso + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);

// Which days the film covers. In December it is this year so far, in January
// the whole year that just ended, and in between the last 12 months.
export function filmPeriod(data) {
  const y = +data.today.slice(0, 4), m = data.today.slice(5, 7);
  if (m === '12') return { year: y, from: `${y}-01-01`, to: data.today };
  if (m === '01') return { year: y - 1, from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
  const first = data.calendar?.[0]?.date;
  return first ? { year: null, from: first, to: data.today } : null;
}

// stops: the pictures in order, [{ date, file, data, signs }], each with the
// city's data as it stood on that date and where its name signs hang. Returns null when there is nothing to tell.
export function filmStory(data, stops) {
  const span = filmPeriod(data);
  if (!span) return null;
  const { from, to } = span, inside = (d) => !!d && d >= from && d <= to;
  // The calendar reaches back a year from today, so in January the start of
  // last year comes from that year's own calendar.
  const count = new Map(data.last_year?.year === span.year ? (data.last_year.days || []).map((d) => [d.date, d.count || 0]) : []);
  for (const d of data.calendar || []) count.set(d.date, d.count || 0);
  const active = [...count].filter(([d, n]) => n > 0 && inside(d)).sort(([a], [b]) => a.localeCompare(b));
  if (!active.length) return null;

  let best = null, streak = null, run = null;
  for (const [date, n] of active) {
    if (!best || n >= best.count) best = { date, count: n }; // a tie goes to the later day
    run = run && dayAfter(run.to) === date ? { ...run, days: run.days + 1, to: date } : { days: 1, from: date, to: date };
    if (!streak || run.days >= streak.days) streak = run;
  }
  const born = (r) => (r.created_at ? r.created_at.slice(0, 10) : null);
  const mine = (data.repos || []).filter((r) => !r.profile && !r.private), work = (r, a, b) => Object.entries(r.day_counts || {}).reduce((s, [d, n]) => (d >= a && d <= b ? s + n : s), 0);
  const top = mine.map((r) => ({ name: r.name, commits: work(r, from, to) })).filter((r) => r.commits > 0).sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name))[0] || null;

  let total = 0;
  const months = stops.filter((s) => s.date >= from && s.date <= to).map((s) => {
    const month = s.date.slice(0, 7), here = (d) => inside(d) && d.slice(0, 7) === month, city = layoutCity(s.data);
    const n = active.reduce((a, [d, c]) => (here(d) ? a + c : a), 0);
    total += n;
    const box = (name) => { const b = city.find((x) => !x.repo.private && x.repo.name === name); return b ? { x: r1(b.x), y: r1(b.y - TOP), w: r1(b.w), h: r1(210 - b.y) } : null; };
    return {
      month, file: s.file, ...(s.phone ? { phone: s.phone } : {}), count: n, total, buildings: city.length,
      // from the first building's left wall to the last one's right wall
      span: city.length ? [r1(city[0].x), r1(city.at(-1).x + city.at(-1).w)] : null,
      // the name signs in this month's picture, so the camera never cuts one
      signs: (s.signs || []).map((q) => [r1(q.x0), r1(q.y0 - TOP), r1(q.x1), r1(q.y1 - TOP)]),
      // public repos created this month, with their place in this month's picture
      repos: mine.filter((r) => here(born(r))).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((r) => ({ name: r.name, created: born(r), language: r.language || null, box: box(r.name) })),
      more: (data.private_towers || []).filter((r) => here(born(r))).length,
    };
  });
  if (!months.length) return null;
  return {
    ...span, total, active: active.length, first: active[0][0], best, streak, top,
    repos: mine.filter((r) => inside(born(r))).length, months,
  };
}
