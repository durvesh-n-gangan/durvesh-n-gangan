// A test case for each piece in src/pieces.mjs: the day it shows ("on"), a
// day it must not ("off"), and the words the description must then have.
// cityFor() builds a city like a real one: 14 towers, 5 of them public.
import { derive } from './src/data.mjs';

export function cityFor({ today, count = 6, streak = 5, tweak, extra, hour = 15 }) {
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
  const d = Object.assign(derive(raw, { todayISO: today }), { hour, weekly_goal: 30, timezone: 'Asia/Kolkata', ...extra });
  return d;
}

const setDays = (raw, f) => raw.calendar.forEach((d, i) => { d.count = f(d, raw.calendar.length - 1 - i, d.count); });
const stars = (raw) => { raw.repos[1].stars = 120; raw.repos[2].stars = 7; raw.repos[0].stars = 2; };
const release = (k) => (raw, at) => { raw.repos[0].last_release_at = at(k); raw.repos[0].last_release_tag = 'v1.2.0'; raw.repos[2].last_release_at = at(200); raw.repos[2].last_release_tag = 'v0.9'; };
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
  plane: { on: { today: '2027-06-10', count: 9, tweak: (raw) => setDays(raw, (d, k, n) => (k > 60 && k < 100 && d.date >= '2027' ? 3 : n)) }, off: { today: '2027-06-10', count: 0 }, words: /a plane tows a banner/ },
  meteors: { on: { today: '2027-06-10', count: 9, tweak: (raw) => { let left = 495; setDays(raw, (d, k, n) => { if (k === 0) return n; if (k < 6 || d.date < '2027' || !left) return 0; const c = Math.min(left, 8); left -= c; return c; }); } }, off: { today: '2027-06-10' }, words: /Meteors/ },
  arch: { on: { today: '2027-06-10', streak: 104 }, off: { today: '2027-06-10', streak: 99 }, words: /victory arch reads 100 days/ },
  sunrise: { on: { today: '2027-06-10', tweak: (raw) => raw.calendar.unshift({ date: '2026-06-10', count: 30, level: 4 }) }, off: { today: '2027-06-11' }, words: /Golden rays/ },
  ribbon: { on: { today: '2027-06-10', tweak: (raw) => { raw.repos[0].commit_days = [['2027-06-10', 3]]; } }, off: { today: '2027-06-10' }, words: /ribbon is cut/, min: 16 },
  lorry: { on: { today: '2027-06-10', tweak: (raw, at) => { raw.repos[4].created_at = at(1); } }, off: { today: '2027-06-10' }, words: /A lorry drives in/ },
  band: { on: { today: '2027-06-10', tweak: (raw) => { raw.joined = '2023-06-10T04:00:00Z'; } }, off: { today: '2027-06-10', tweak: (raw) => { raw.joined = '2023-06-11T04:00:00Z'; } }, words: /band marches/ },
  party: { on: { today: '2027-06-10', count: 12, tweak: (raw) => { raw.repos[3].commit_days.push(['2027-06-09', 8]); } }, off: { today: '2027-06-10', count: 1, streak: 1 }, words: /A party is on/, min: 12 },
  hero: { on: { today: '2027-06-10', count: 14 }, off: { today: '2027-06-10', count: 4 }, words: /superhero/ },
  tumble: { on: { today: '2027-06-10', count: 0, streak: 0, tweak: (raw) => setDays(raw, (d, k, n) => (k < 32 ? 0 : n)) }, off: { today: '2027-06-10' }, words: /Tumbleweeds/ },
  ufo: { on: { today: '2027-08-13' }, off: [{ today: '2027-08-13', count: 0 }, { today: '2027-07-13' }], words: /flying saucer/, min: 14 },
  stars: { on: { today: '2027-06-10', tweak: stars }, off: { today: '2027-06-10' }, words: /Star plates/ },
  solar: { on: { today: '2027-06-10', tweak: stars }, off: { today: '2027-06-10' }, words: /Solar panels/, min: 14 },
  gold: { on: { today: '2027-06-10', tweak: stars }, off: { today: '2027-06-10' }, words: /gold, with 100 stars/ },
  version: { on: { today: '2027-06-10', tweak: release(1) }, off: { today: '2027-06-10' }, words: /Version plates/ },
  skylanterns: { on: { today: '2027-06-10', tweak: release(1) }, off: { today: '2027-06-10', tweak: release(5) }, words: /Paper lanterns/ },
  gate: { on: { today: '2027-06-10', tweak: (raw) => setDays(raw, (d, k, n) => (k < 9 ? n || 1 : k % 30 === 5 ? 1 : n)) }, off: [], words: /The city gate reads .*durvesh-n-gangan.*bronze medal.*golden key/ },
  birthday: { on: { today: '2027-06-10', extra: { birthday: '06-10' } }, off: [{ today: '2027-06-11', extra: { birthday: '06-10' } }, { today: '2027-06-10' }], words: /happy birthday/ },
  records: { on: { today: '2027-06-10' }, off: { today: '2027-06-10', count: 0, tweak: (raw) => setDays(raw, () => 0) }, words: /hall of fame/ },
  under: { on: { today: '2027-06-10', tweak: (raw, at) => [...raw.repos, ...raw.private_towers].forEach((r) => { r.pushed_at = at(9); }) }, off: { today: '2027-06-10' }, words: /Under the street/, min: 12 },
  closed: { on: { today: '2027-06-10', tweak: (raw) => { raw.repos[2].archived = true; } }, off: { today: '2027-06-10' }, words: /closed sign/ },
  dish: { on: { today: '2027-06-10', tweak: (raw) => { raw.repos[1].site = true; raw.repos[3].site = true; } }, off: { today: '2027-06-10' }, words: /satellite dish/, min: 16 },
  ticks: { on: { today: '2027-06-10', tweak: (raw, at) => { raw.repos[1].closed_at = [at(1), at(2), at(3)]; } }, off: { today: '2027-06-10', tweak: (raw, at) => { raw.repos[1].closed_at = [at(9)]; } }, words: /3 on AIFlow/ },
  fireengine: { on: { today: '2027-06-10', tweak: (raw) => { raw.repos[1].ci = 'fail'; } }, off: { today: '2027-06-10' }, words: /fire engine/ },
  glyph: { on: { today: '2027-06-10' }, off: { today: '2027-06-10', tweak: (raw) => raw.repos.forEach((r) => { r.language = null; }) }, words: /Language plates:.*is TypeScript/ },
  greenhouse: { on: { today: '2027-06-10', tweak: (raw) => { raw.repos[4].language = 'Jupyter Notebook'; raw.repos[2].language = 'Jupyter Notebook'; } }, off: { today: '2027-06-10' }, words: /greenhouse grows/, min: 14 },
  mascot: { on: { today: '2027-02-20' }, off: { today: '2027-02-20', tweak: (raw) => raw.repos.forEach((r) => { r.language = null; }) }, words: /mascot of the most-used language, Python/ },
  pets: { on: { today: '2027-02-20' }, off: { today: '2027-02-20', tweak: (raw) => { raw.repos = raw.repos.slice(0, 1); } }, words: /[Dd]og sits near|cat near/ },
  juggler: { on: { today: '2027-02-20', tweak: (raw) => { for (const r of raw.repos.slice(0, 3)) r.commit_days = [['2027-02-20', 2]]; } }, off: { today: '2027-02-20', count: 0, tweak: (raw) => [...raw.repos, ...raw.private_towers].forEach((r) => { r.commit_days = []; }) }, words: /juggler keeps/ },
  builders: { on: { today: '2027-02-20' }, off: { today: '2027-02-20', count: 1 }, words: /Two builders/ },
  lemonade: { on: { today: '2027-05-20' }, off: { today: '2027-07-20' }, words: /lemonade stand/ },
  blossom: { on: { today: '2027-03-25', streak: 15 }, off: { today: '2027-05-02' }, words: /cherry tree/ },
  puddles: { on: { today: '2027-07-20', streak: 3 }, off: { today: '2027-10-20', streak: 3 }, words: /monsoon puddles?/ },
};
