// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The film of the year: its days, its numbers, its scenes and its camera.
// Run by test.mjs, beside the rest.
import { filmPeriod, filmStory } from './src/film.mjs';
import { derive, rawAsOf } from './src/data.mjs';
import { render, lastLayout, layoutCity } from './src/render.mjs';
import { THEMES } from './src/themes.mjs';
import { cityMap } from './src/summary.mjs';
import { scenes, camera, settle } from './page/film.js';
import { cityFor } from './pieces.cases.mjs';

let fails = 0;
const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL film: ' + msg); } };
const same = (a, b, msg) => bad(JSON.stringify(a) !== JSON.stringify(b), `${msg}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);
const back = (iso, k) => new Date(Date.parse(iso + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);

// Which days it covers.
const span = (today) => { const p = filmPeriod({ today, calendar: [{ date: back(today, 364), count: 0 }] }); return [p.year, p.from, p.to]; };
same(span('2026-12-01'), [2026, '2026-01-01', '2026-12-01'], '1 December');
same(span('2026-12-31'), [2026, '2026-01-01', '2026-12-31'], '31 December');
same(span('2027-01-01'), [2026, '2026-01-01', '2026-12-31'], '1 January');
same(span('2027-01-31'), [2026, '2026-01-01', '2026-12-31'], '31 January');
same(span('2027-02-01'), [null, '2026-02-02', '2027-02-01'], '1 February');
bad(filmPeriod({ today: '2027-06-01', calendar: [] }) !== null, 'an empty calendar has days');

// A year with known answers: { day: count }, every other day is 0.
const secret = 'top-secret-repo';
const year = (today, days, more = {}) => ({
  username: 'someone', followers: 0, contributions: 0, stargazers: [], last_year: null,
  calendar: Array.from({ length: 365 }, (_, k) => { const date = back(today, 364 - k); return { date, count: days[date] || 0 }; }),
  repos: [
    { name: 'old', stars: 0, size_kb: 900, created_at: '2024-01-01T00:00:00Z', pushed_at: '2026-03-03T00:00:00Z', commit_days: [['2026-03-03', 2], ['2025-12-30', 900]] },
    { name: 'spring', stars: 0, size_kb: 400, language: 'Python', created_at: '2026-04-10T09:00:00Z', pushed_at: '2026-05-05T00:00:00Z', commit_days: [['2026-05-05', 6]] },
    { name: 'someone', profile: true, stars: 0, size_kb: 10, created_at: '2026-04-11T00:00:00Z', pushed_at: today + 'T00:00:00Z', commit_days: [['2026-05-05', 99]] },
  ],
  private_towers: [{ id: 'p1', size_kb: 800, stars: 0, open_issues: 0, created_at: '2026-04-20T00:00:00Z', pushed_at: '2026-05-01T00:00:00Z', commit_days: [['2026-05-01', 50]] }],
  ...more,
});
const winter = THEMES.find((t) => t.name === 'winter-night');
function told(raw, today, count) {
  const data = derive(raw, { todayISO: today }), [y, m] = today.split('-').map(Number), stops = [];
  const stop = (date, d, file) => { render(winter, d); stops.push({ date, data: d, file, signs: lastLayout.filter((q) => q.kind === 'sign') }); };
  for (let k = 12; k >= 1; k--) { const last = new Date(Date.UTC(y, m - k, 0)).toISOString().slice(0, 10), p = filmPeriod(data); if (last >= p.from && last <= p.to) stop(last, derive(rawAsOf(raw, last), { todayISO: last }), last.slice(0, 7)); }
  if (filmPeriod(data).to === today) stop(today, data, 'now');
  const film = filmStory(data, stops);
  if (film && count) bad(film.months.length !== count, `${film.months.length} months on ${today}`);
  return { film, data };
}
const days = { '2025-12-31': 40, '2026-01-05': 1, '2026-02-02': 1, '2026-03-03': 2, '2026-03-04': 9, '2026-03-05': 1, '2026-05-05': 9, '2026-12-19': 1, '2026-12-20': 1 };
for (const [today, count] of [['2026-12-20', 12], ['2027-01-20', 12]]) {
  const raw = year(today, days, { last_year: { year: 2026, total: 24, days: Object.entries(days).map(([date, n]) => ({ date, count: n })) } }), { film: f, data } = told(raw, today, count), text = JSON.stringify(cityMap(data, null, null, f));
  same([f.total, f.active, f.first], [25, 8, '2026-01-05'], `the total on ${today}`);
  same(f.best, { date: '2026-05-05', count: 9 }, 'the busiest day (a tie goes to the later one)');
  same(f.streak, { days: 3, from: '2026-03-03', to: '2026-03-05' }, 'the longest streak');
  same(f.top, { name: 'spring', commits: 6 }, 'the most active public repo (this year only, never the profile or a private one)');
  same([f.repos, f.months[3].repos.map((r) => [r.name, r.created, !!r.box]), f.months[3].more], [1, [['spring', '2026-04-10', true]], 1], "April's new buildings");
  same(f.months.map((m) => m.count), [1, 1, 12, 0, 9, 0, 0, 0, 0, 0, 0, 2], 'the months');
  bad(f.months.at(-1).total !== f.total, 'the months do not add up');
  bad(!text.includes('"film"') || /p1|2026-04-20|2026-05-01/.test(JSON.stringify(f)), 'a private repo shows in it');
  for (const m of f.months) for (const k of Object.keys(m)) bad(!['month', 'file', 'phone', 'count', 'total', 'buildings', 'span', 'signs', 'repos', 'more'].includes(k), `unknown field ${k}`);
}
// A streak over New Year's Eve counts only its days in the film.
same(told(year('2026-12-10', { '2025-12-30': 1, '2025-12-31': 1, '2026-01-01': 1, '2026-01-02': 1 }), '2026-12-10').film.streak.days, 2, 'a streak over New Year');
bad(told(year('2026-12-10', {}), '2026-12-10').film !== null, 'a year without contributions still has a film');
bad('film' in cityMap(derive(year('2026-12-10', {}), { todayISO: '2026-12-10' }), null, null, null), 'city.json has an empty film');
bad(told({ ...year('2026-12-10', { '2026-05-05': 1 }), repos: [], private_towers: [] }, '2026-12-10').film?.months.some((m) => m.span), 'an empty street has a span');
{ const raw = year('2026-12-10', { '2026-05-05': 1 }); raw.repos.push({ ...raw.repos[1], name: secret, private: true }); bad(JSON.stringify(told(raw, '2026-12-10').film).includes(secret), 'it names a private repo'); }

// The scenes: in order, nothing empty, each moment once, and one for a quiet year.
const T = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => { bad(!(k in v), `no value for {${k}} in "${s}"`); return v[k]; }), say = { date: (d) => d, range: (a, b) => `${a} - ${b}`, month: (m) => m.month };
{
  const { film } = told(year('2026-12-20', days), '2026-12-20'), list = scenes(film, T, say), kinds = list.map((s) => s.kind);
  bad(kinds[0] !== 'title' || kinds.at(-1) !== 'end' || kinds.filter((k) => k === 'streak').length !== 1 || kinds.filter((k) => k === 'best').length !== 1 || kinds.filter((k) => k === 'repo').length !== 1, 'scenes ' + kinds);
  bad(list.some((s, i) => !s.big || /undefined|null|NaN/.test(s.kicker + s.big + s.sub) || (i && s.at < list[i - 1].at)), 'a scene is empty or out of order');
  bad(!list.some((s) => s.big === '1 contribution') || list.some((s) => /\b1 (contributions|new buildings)/.test(s.big + s.sub)), 'one is written as many');
  bad(new Set(list.map((s) => s.at)).size !== 12, 'a month has no scene');
  const busy = told(year('2026-12-20', Object.fromEntries(Array.from({ length: 354 }, (_, k) => [back('2026-12-20', k), 1]))), '2026-12-20').film;
  bad(scenes(busy, T, say).reduce((a, s) => a + s.len, 0) > 75000, 'the film is too long');
  bad(scenes(busy, T, say).some((s) => /first lights/.test(s.sub)), 'the first lights come on although they never went out');
}

// The camera stays inside the picture, and never stops with a name cut in two.
const SCREENS = [[1200, 560], [1440, 640], [1920, 820], [1024, 520], [768, 720], [390, 520], [375, 400], [412, 620], [500, 375], [320, 300]];
let shots = 0;
for (const [w, h] of SCREENS) for (const want of [{ x: -50, y: 0 }, { x: 5000, y: 900, s: 99 }, { x: 450, y: 180, s: 0.01 }]) {
  const v = camera(want, w, h, 340), hw = w / v.s / 2, hh = h / v.s / 2;
  bad(!(v.x - hw > 3.9 && v.x + hw < 896.1 && v.y - hh > 29.9 && v.y + hh < 336.1), `the camera leaves the picture at ${w}x${h}`);
}
for (const day of ['2026-12-23', '2027-07-05']) {
  const d = cityFor({ today: day }); render(winter, d);
  const signs = lastLayout.filter((q) => q.kind === 'sign').map((q) => [q.x0, q.y0 + 80, q.x1, q.y1 + 80]);
  bad(signs.length < 5, 'no signs to look at');
  for (const [w, h] of SCREENS) for (const b of layoutCity(d).filter((x) => !x.repo.private)) {
    const y = b.y + 80, top = Math.max(30, y - 62), v = settle({ x: b.x + b.w / 2, y: (top + 340) / 2, s: Math.min(w / Math.max(170, b.w + 90), h / (340 - top)) }, w, h, 340, signs), hw = w / v.s / 2;
    shots++;
    bad(v.cut > 0, `${v.cut} names cut around ${b.repo.name} at ${w}x${h}`);
    bad(b.x + b.w / 2 < v.x - hw || b.x + b.w / 2 > v.x + hw, `${b.repo.name} is out of its own shot at ${w}x${h}`);
  }
}
console.log(`film of the year checked: ${shots} close-ups`);
process.exit(fails ? 1 : 0);
