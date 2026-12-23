// A test case for each piece in src/pieces.mjs: the day it shows ("on"), a
// day it must not ("off"), and the words the description must then have.
// cityFor() builds a city like a real one: 14 towers, 5 of them public.
import { derive } from './src/data.mjs';

export function cityFor({ today, count = 6, streak = 5, tweak, hour = 15 }) {
  const at = (k) => new Date(Date.parse(today + 'T08:00:00Z') - k * 864e5).toISOString(), dd = (k) => at(k).slice(0, 10);
  const pub = { 148: ['Floating-Timer', 18, 120, 5], 142.5: ['Everyday-Object-Catalog', 283979, 130, 1], 41: ['AWS_Route53_Clone', 1818, 42, 19], 35: ['AIFlow', 318, 2, 27], 17: ['guarded-nl2sql', 287, 0, 25] };
  const priv = [[524, 5000, 200], [253, 800, 200], [142, 20000, 120], [136, 900, 120], [134.6, 1200, 110], [134, 40000, 1], [133, 1000, 100], [124, 700, 95], [121, 9000, 100]];
  const calendar = [];
  for (let k = 364; k >= 0; k--) calendar.push({ date: dd(k), count: k === 0 ? count : k < streak ? 1 + ((k * 7) % 5) : k === streak ? 0 : k < 60 ? (k * 3) % 5 : 0, level: 1 });
  const cd = (p, c) => [[dd(p), c], [dd(p + 1), 2], [dd(p + 3), 3]];
  const raw = { username: 'durvesh-n-gangan', followers: 0, contributions: 231, calendar, languages: [], last_year: { year: +today.slice(0, 4) - 1, total: 0 },
    repos: Object.entries(pub).map(([a, [name, size_kb, p, total_commits]]) => ({ name, fork: false, stars: 0, size_kb, pushed_at: at(p), created_at: at(+a), language: name === 'AIFlow' ? 'TypeScript' : 'Python', language_color: name === 'AIFlow' ? '#3178c6' : '#3572A5', open_issues: 0, open_prs: 0, commit_days: cd(p, p ? 2 : count), ci: ['AWS_Route53_Clone', 'AIFlow'].includes(name) ? 'pass' : null, total_commits })),
    private_towers: priv.map(([a, size_kb, p], i) => ({ id: 'p' + i, size_kb, stars: 0, open_issues: 0, pushed_at: at(p), created_at: at(a), commit_days: cd(p, 5), total_commits: 5 })) };
  tweak?.(raw, at);
  const d = Object.assign(derive(raw, { todayISO: today }), { hour, weekly_goal: 30, timezone: 'Asia/Kolkata' });
  return d;
}

export const CASES = {
  xtree: { on: { today: '2026-12-24' }, off: { today: '2026-12-27' }, words: /Christmas tree/ },
  sankranti: { on: { today: '2027-01-14', tweak: (raw, at) => raw.private_towers.slice(0, 3).forEach((r, i) => { r.pushed_at = at(3 + i); }) }, off: { today: '2027-01-16' }, words: /Makar Sankranti/, min: 16 },
  tricolour: { on: { today: '2027-01-26' }, off: { today: '2027-01-27' }, words: /Republic Day/ },
  dragondance: { on: { today: '2027-02-06' }, off: [{ today: '2027-02-08' }, { today: '2031-02-06' }], words: /A dragon dances/ },
  ganesh: { on: { today: '2027-09-06' }, off: [{ today: '2027-09-15' }, { today: '2027-09-03' }], words: /Ganesha sits/ },
  garba: { on: { today: '2027-10-01' }, off: { today: '2027-10-09' }, words: /garba/ },
  durga: { on: { today: '2027-10-07' }, off: { today: '2027-10-10' }, words: /Durga Puja/ },
  rakhi: { on: { today: '2027-08-17' }, off: { today: '2027-08-18' }, words: /rakhis? (is|are) tied/, min: 16 },
  eid: { on: { today: '2027-03-10' }, off: [{ today: '2027-03-12' }, { today: '2031-03-10' }], words: /Eid lanterns/ },
  pongal: { on: { today: '2027-01-15' }, off: { today: '2027-01-18' }, words: /pot of pongal/ },
  onam: { on: { today: '2027-09-12' }, off: { today: '2027-09-14' }, words: /Onam/ },
  hearts: { on: { today: '2027-02-14' }, off: { today: '2027-02-15' }, words: /Valentine/ },
  duck: { on: { today: '2027-04-01' }, off: { today: '2027-04-02' }, words: /rubber duck/ },
  pie: { on: { today: '2027-03-14' }, off: { today: '2027-03-15' }, words: /Pi Day/, min: 14 },
  binary: { on: { today: '2027-09-13', count: 11 }, off: { today: '2027-09-14' }, words: /in binary: 00001011/ },
  earthday: { on: { today: '2027-04-22' }, off: { today: '2027-04-23' }, words: /Earth Day/ },
  patch: { on: { today: '2027-10-28' }, off: { today: '2027-11-02' }, words: /pumpkins? ha/ },
};
