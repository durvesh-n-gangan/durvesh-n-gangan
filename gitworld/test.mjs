#!/usr/bin/env node
// Renders every theme against three very different accounts and checks the
// output. Run: node gitworld/test.mjs
import { readFileSync, existsSync } from 'node:fs';
import { THEMES } from './src/themes.mjs';
import { render } from './src/render.mjs';
import { derive } from './src/data.mjs';
import { demoRaw } from './src/demo.mjs';
import { checkSvg } from './src/check.mjs';
import { selectThemes } from './src/select.mjs';
import { repoCard, weekCard, badge } from './src/extras.mjs';
import { streetStrip } from './src/render.mjs';
import { cityMap } from './src/summary.mjs';
import { cityFor } from './pieces.cases.mjs';
import { clashes, startPieceChecks } from './test.pieces.mjs';

const pieces = startPieceChecks(); // run beside the rest
const anyone = startPieceChecks(1, new URL('./test.public.mjs', import.meta.url).pathname); // a city for any GitHub user
const three = startPieceChecks(1, new URL('./test.three.mjs', import.meta.url).pathname); // the city in 3D
const film = startPieceChecks(1, new URL('./test.film.mjs', import.meta.url).pathname); // the film of the year
const night = startPieceChecks(1, new URL('./test.backlund.mjs', import.meta.url).pathname); // Backlund, the realistic street

const today = '2026-11-16';
const days = (n, f) => Array.from({ length: n }, (_, k) => {
  const date = new Date(Date.parse(today) - (n - 1 - k) * 86400000).toISOString().slice(0, 10);
  const count = f(k);
  return { date, count, level: count ? Math.min(4, 1 + (count % 4)) : 0 };
});

const fixtures = {
  demo: demoRaw(today),
  // Brand-new account: nothing at all.
  empty: { username: 'nullbyte', followers: 0, contributions: 0, calendar: [], repos: [], recent_commits: [] },
  // Busy account with awkward names.
  heavy: {
    username: 'a&b<c>"d\'',
    followers: 9000,
    contributions: 5000,
    calendar: days(365, (k) => (k * 7) % 23),
    repos: Array.from({ length: 100 }, (_, i) => ({
      name: i % 3 ? `repo-${i}-with-a-very-long-name-that-keeps-going` : `<&> émoji 🚀 ${i}`,
      fork: i % 5 === 0, stars: i * 13, size_kb: i * 900, pushed_at: '2026-11-15T10:00:00Z',
      language: i % 4 ? 'TypeScript' : null, language_color: i % 4 ? '#3178c6' : null,
      open_issues: 3, open_prs: 2, last_release_at: '2026-11-10T00:00:00Z', last_starred_at: '2026-11-15T00:00:00Z',
    })),
    recent_commits: ['fix: handle <script> & "quotes"', 'feat: 🚀 launch ünïcödé support\n\nlong body here', 'x'.repeat(300)],
  },
};

let fails = 0;
for (const [name, raw] of Object.entries(fixtures)) {
  const data = derive(raw, { todayISO: today });
  let ok = 0;
  for (const t of THEMES) {
    try { checkSvg(`${name}/${t.name}`, render(t, data)); ok++; } catch (e) { fails++; console.error('FAIL', e.message); }
  }
  console.log(`${name}: ${ok}/${THEMES.length} themes ok`);
}

// A repo keeps its building when another repo is hidden or deleted, and no
// theme draws a billboard.
{
  const { layoutCity } = await import('./src/render.mjs');
  const repo = (name, size_kb) => ({ name, fork: false, stars: 0, size_kb, pushed_at: '2026-11-15T00:00:00Z' });
  const all = ['NL2SQL', 'AWS_Route53_Clone', 'AnimeRecommender', 'Floating-Timer', 'Everyday-Object-Catalog'].map((n, i) => repo(n, 500 + i * 400));
  // One tower per repo, up to the window size, and hiding a repo never
  // reorders the others.
  const layout = (repos, priv = []) => layoutCity({ username: 'durvesh-n-gangan', repos, private_towers: priv });
  const order = (repos, priv = []) => layout(repos, priv).map((b) => b.repo.name);
  const before = order(all), after = order(all.filter((r) => r.name !== 'AnimeRecommender'));
  if (before.length !== all.length) { fails++; console.error(`FAIL expected ${all.length} towers, got ${before.length}`); }
  if (after.join() !== before.filter((n) => n !== 'AnimeRecommender').join()) { fails++; console.error(`FAIL towers reordered: ${before} -> ${after}`); }
  const fifteen = order([...all, repo('durvesh-n-gangan', 50)], Array.from({ length: 9 }, (_, i) => ({ id: 'p' + i, size_kb: 100 * i, stars: 0, open_issues: 0 })));
  if (fifteen.length !== 14) { fails++; console.error(`FAIL 6 public + 9 private should give a 14-building window, got ${fifteen.length}`); }
  if (layout(all).some((b) => b.small)) { fails++; console.error('FAIL the street should have towers only, no houses'); }
  for (const n of [0, 1, 7, 10, 15, 33, 60]) {
    const got = layout(Array.from({ length: n }, (_, i) => repo('r' + i, 100 * i))).length;
    if (got !== Math.min(n, 14)) { fails++; console.error(`FAIL ${n} repos gave ${got} towers`); }
    const big = layoutCity({ username: 'durvesh-n-gangan', city_size: 60, repos: Array.from({ length: n }, (_, i) => repo('r' + i, 100 * i)) }).length;
    if (big !== n) { fails++; console.error(`FAIL with a 60-building window, ${n} repos gave ${big} towers`); }
  }
  // The window keeps your most recently pushed repos, public or private; the
  // profile repo (pushed by the bot every hour) only gets a leftover spot.
  {
    const at = (d) => `2026-${d}T00:00:00Z`;
    const pubs = Array.from({ length: 8 }, (_, i) => ({ ...repo('pub' + i, 500), pushed_at: at(`0${i + 1}-15`), created_at: at('01-01') }));
    const privs = Array.from({ length: 6 }, (_, i) => ({ id: 'priv' + i, size_kb: 500, stars: 0, open_issues: 0, pushed_at: at(`0${i + 1}-20`), created_at: at('01-02') }));
    const prof = { ...repo('durvesh-n-gangan', 9000), profile: true, pushed_at: at('12-16'), created_at: at('01-03') };
    const kept = layoutCity({ username: 'durvesh-n-gangan', city_size: 10, repos: [...pubs, prof], private_towers: privs }).map((b) => b.repo.name).sort().join();
    const want = ['pub2', 'pub3', 'pub4', 'pub5', 'pub6', 'pub7', 'priv2', 'priv3', 'priv4', 'priv5'].sort().join();
    if (kept !== want) { fails++; console.error(`FAIL window should keep the 10 latest pushes, got ${kept}`); }
    const few = layout([pubs[0], prof]).map((b) => b.repo.name).join();
    if (few !== 'pub0,durvesh-n-gangan') { fails++; console.error(`FAIL profile repo should fill a spare spot, got ${few}`); }
  }
  // The profile repo is a tower but never gets a name sign.
  const withProfile = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 5, calendar: [], repos: [...all, { ...repo('durvesh-n-gangan', 300), profile: true }], recent_commits: [] }, { todayISO: today });
  withProfile.city_name = 'Testville'; // the city gate would say the username
  for (const t of THEMES) if (/>durvesh-n[^<&'@]*</.test(render(t, withProfile).replace(/<title>[\s\S]*?<\/title>/, '').replace(/ aria-label="[^"]*"/, ''))) { fails++; console.error(`FAIL ${t.name}: profile repo got a name sign`); }
  // No theme shows a billboard or commit messages, even if the data has them.
  const data = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 5, calendar: [], repos: all,
    recent_commits: [{ repo: 'Floating-Timer', msg: 'SECRETMSG license' }] }, { todayISO: today });
  for (const t of THEMES) if (render(t, data).includes('SECRETMSG')) { fails++; console.error(`FAIL ${t.name}: commit message drawn`); }
  console.log('stable towers and no billboard checked');

  // Antennas only on repos with open issues; more issues blink faster; no
  // issue text anywhere.
  const quiet = render(THEMES.find((t) => t.name === 'classic-blue'), data);
  if (quiet.includes('tw beacon')) { fails++; console.error('FAIL antenna shown with no open issues'); }
  const withIssues = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 5, calendar: [],
    repos: all.map((r) => (r.name === 'NL2SQL' ? { ...r, open_issues: 1 } : r.name === 'Floating-Timer' ? { ...r, open_issues: 5 } : r)), recent_commits: [] }, { todayISO: today });
  for (const t of THEMES) {
    const svg = render(t, withIssues);
    const speeds = [...svg.matchAll(/tw beacon" style="animation-duration:([\d.]+)s/g)].map((m) => Number(m[1])).sort((a, b) => a - b);
    if (speeds.length !== 2 || !(speeds[0] < speeds[1])) { fails++; console.error(`FAIL ${t.name}: expected 2 antennas, faster for more issues, got ${speeds}`); }
    if (/open issue|issues?:/.test(svg.replace(/<title>[\s\S]*?<\/title>/, '').replace(/ aria-label="[^"]*"/, '').replace(/ghosts = open issues/, ''))) { fails++; console.error(`FAIL ${t.name}: issue text still drawn`); }
  }
  console.log('issue antennas and blink speed checked in every theme');

  // Name signs stand above the roofs: every public repo gets one (even when
  // the street is crowded), and no sign covers any tower or another sign.
  const crowd = Array.from({ length: 22 }, (_, i) => ({ ...repo(['Everyday-Object-Catalog', 'AWS_Route53_Clone', 'AnimeRecommender', 'x', 'Github_repo_rebuild'][i % 5] + i, 300 + ((i * 7919) % 40) * 900), open_issues: i % 3 }));
  for (const [label, repos] of [['roomy', all], ['crowded', crowd]]) {
    const d = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 5, calendar: [], repos, recent_commits: [], languages: [] }, { todayISO: today });
    const towers = layoutCity(d);
    for (const t of THEMES) {
      const svg = render(t, d);
      // (a long name wraps onto two lines: a 28px sign with two texts)
      const signs = [...svg.matchAll(/<rect x="([\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="(16|28)" rx="3"[^>]*\/>((?:<text[^>]*>[^<]*<\/text>)+)/g)]
        .map((m) => ({ x0: +m[1], y0: +m[2], x1: +m[1] + +m[3], y1: +m[2] + +m[4], text: m[5].replace(/<[^>]+>/g, '') }));
      if (signs.length !== towers.length) { fails++; console.error(`FAIL ${t.name} ${label}: ${towers.length} public towers but ${signs.length} signs`); }
      const over = (a, b) => a.x0 < b.x1 - 0.5 && a.x1 > b.x0 + 0.5 && a.y0 < b.y1 - 0.5 && a.y1 > b.y0 + 0.5;
      for (const s of signs) {
        if (towers.some((b) => over(s, { x0: b.x, x1: b.x + b.w, y0: b.y, y1: 210 }))) { fails++; console.error(`FAIL ${t.name} ${label}: sign "${s.text}" covers a tower`); }
        if (signs.some((o) => o !== s && over(s, o))) { fails++; console.error(`FAIL ${t.name} ${label}: sign "${s.text}" overlaps another sign`); }
      }
    }
  }
  console.log('name signs checked in every theme: one per public repo, above the roofs, no overlaps');
}

// Private repos: unnamed towers with issue antennas; their names never
// leave the fetch step and never reach the picture.
{
  const { fetchRaw } = await import('./src/data.mjs');
  const realFetch = globalThis.fetch;
  const ok = (b) => ({ ok: true, json: async () => b });
  const pub = (name, issues) => ({ name, isFork: false, stargazerCount: 0, diskUsage: 800, pushedAt: '2026-11-15T00:00:00Z', primaryLanguage: null, issues: { totalCount: issues }, pullRequests: { totalCount: 0 }, releases: { nodes: [] } });
  globalThis.fetch = async (url, o) => {
    if (url.endsWith('/graphql')) {
      const q = JSON.parse(o.body).query;
      if (q.includes('commitContributionsByRepository')) return ok({ data: { viewer: { contributionsCollection: { commitContributionsByRepository: [
        { repository: { name: 'SECRET-diary' }, contributions: { nodes: [{ occurredAt: today + 'T10:00:00Z', commitCount: 7 }] } }] } },
        user: { contributionsCollection: { commitContributionsByRepository: [{ repository: { name: 'NL2SQL' }, contributions: { nodes: [{ occurredAt: today + 'T09:00:00Z', commitCount: 2 }] } }] } } } });
      if (q.includes('viewer')) return ok({ data: { viewer: { login: 'durvesh-n-gangan', repositories: { nodes: [
        { name: 'SECRET-diary', isFork: false, diskUsage: 5000, stargazerCount: 0, issues: { totalCount: 4 } },
        { name: 'SECRET-startup', isFork: false, diskUsage: 900, stargazerCount: 0, issues: { totalCount: 0 } }] } } } });
      if (q.includes('stargazers')) return ok({ data: null });
      return ok({ data: { user: { login: 'durvesh-n-gangan', followers: { totalCount: 1 }, repositories: { nodes: [pub('NL2SQL', 0), pub('Floating-Timer', 0)] },
        contributionsCollection: { contributionCalendar: { totalContributions: 3, weeks: [] } } } } });
    }
    if (url.includes('SECRET')) throw new Error('fetched a private repo by name: ' + url);
    return ok([{ commit: { author: { date: '2026-11-15' }, message: 'public commit' } }]);
  };
  try {
    const raw = await fetchRaw('durvesh-n-gangan', 'x', { privateToken: 'y' });
    const d = derive(raw, { todayISO: today });
    if (JSON.stringify(raw).includes('SECRET')) { fails++; console.error('FAIL private repo name kept in fetched data'); }
    if (raw.private_towers.length !== 2) { fails++; console.error('FAIL expected 2 private towers'); }
    if (d.private_towers.find((p) => p.size_kb === 5000)?.day_counts?.[today] !== 7) { fails++; console.error('FAIL private repo history should count 7 commits today'); }
    if (d.repos.find((r) => r.name === 'NL2SQL')?.day_counts?.[today] !== 2) { fails++; console.error('FAIL public repo history should count 2 commits today'); }
    if (d.repo_count !== 2) { fails++; console.error('FAIL repo count should only include public repos'); }
    for (const t of THEMES) {
      const svg = render(t, d);
      if (svg.includes('SECRET') || raw.private_towers.some((p) => svg.includes(p.id))) { fails++; console.error(`FAIL ${t.name}: private repo leaked into picture`); }
      if ((svg.match(/tw beacon/g) || []).length !== 1) { fails++; console.error(`FAIL ${t.name}: private repo with issues should have one antenna`); }
    }
    const noKey = await (async () => { globalThis.fetch = async (url, o) => (url.endsWith('/graphql') && JSON.parse(o.body).query.includes('viewer') ? ok({ errors: [{ message: 'Resource not accessible by integration' }] }) : realFetch === undefined ? ok([]) : ok({ data: { user: { login: 'durvesh-n-gangan', followers: { totalCount: 1 }, repositories: { nodes: [pub('NL2SQL', 0)] }, contributionsCollection: { contributionCalendar: { totalContributions: 0, weeks: [] } } } } })); return fetchRaw('durvesh-n-gangan', 'x', { privateToken: 'expired' }); })();
    if (noKey.private_towers.length !== 0) { fails++; console.error('FAIL without a personal key there should be no private towers'); }
  } finally { globalThis.fetch = realFetch; }
  console.log('private repos checked: unnamed, issue antennas, no leaks');
}

// Windows: lights fill each building as high as its repo is recent.
{
  const t = THEMES.find((x) => x.name === 'classic-blue');
  const at = (iso) => derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 5, calendar: [],
    repos: ['a', 'b', 'c', 'd', 'e'].map((n) => ({ name: n, fork: false, stars: 0, size_kb: 2000, pushed_at: iso })), recent_commits: [] }, { todayISO: today });
  const litCount = (svg) => t.win.reduce((n, c) => n + (svg.split(`fill="${c}"`).length - 1), 0);
  const fresh = litCount(render(t, at(today + 'T08:00:00Z'))), month = litCount(render(t, at('2026-10-16T08:00:00Z'))), old = litCount(render(t, at('2025-06-01T08:00:00Z')));
  if (!(fresh > month && month > old && old > 0)) { fails++; console.error(`FAIL lit windows should drop with age: today ${fresh}, month ${month}, old ${old}`); }
  console.log(`windows by recency: today ${fresh} lit, a month ago ${month}, over a year ${old}`);
}

// Windows are days: the top-right window is today, each lit window is a day
// with commits, and more commits that day = a stronger colour.
{
  const { layoutCity } = await import('./src/render.mjs');
  const back = (k) => new Date(Date.parse(today + 'T12:00:00Z') - k * 86400000).toISOString().slice(0, 10);
  const mk = (days) => derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 5, calendar: [],
    repos: [{ name: 'solo', fork: false, stars: 0, size_kb: 3000, pushed_at: today + 'T08:00:00Z', commit_days: days }], recent_commits: [] }, { todayISO: today });
  for (const t of THEMES) {
    const d = mk([[back(0), 10], [back(1), 1], [back(5), 3], [back(900), 50]]);
    const svg = render(t, d), bld = layoutCity(d)[0];
    // windows are single rects (twinkling ones) or boxes inside a path per colour
    const all = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="(#[0-9a-f]+)"( class="tw")?/g)]
      .map((m) => ({ x: +m[1], y: +m[2], w: +m[3], h: +m[4], f: m[5], tw: !!m[6] }));
    for (const m of svg.matchAll(/<path d="((?:M[\d.]+ [\d.]+h[\d.]+v[\d.]+h-[\d.]+z)+)" fill="(#[0-9a-f]+)"(?: opacity="0.5")?\/>/g))
      for (const q of m[1].matchAll(/M([\d.]+) ([\d.]+)h([\d.]+)v([\d.]+)/g)) all.push({ x: +q[1], y: +q[2], w: +q[3], h: +q[4], f: m[2], tw: false });
    const wins = all.filter((m) => m.w >= 2.5 && m.w <= 6 && m.h <= 8 && m.x >= bld.x && m.x < bld.x + bld.w && m.y > bld.y && m.y < 204);
    // (dwin 'wall': unlit windows are a shade of each of the theme's walls)
    const dims = t.dwin === 'wall' ? t.buildings.map((c) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.76).toString(16).padStart(2, '0')).join('')) : [(t.dwin || '').toLowerCase(), t.dwin];
    const lit = wins.filter((w) => !dims.includes(w.f));
    const top = wins.reduce((a, w) => (w.y < a.y || (w.y === a.y && w.x > a.x) ? w : a), wins[0]);
    if (lit.length !== 3) { fails++; console.error(`FAIL ${t.name}: expected 3 lit day-windows, got ${lit.length}`); continue; }
    if (!top || !top.tw || !lit.includes(top)) { fails++; console.error(`FAIL ${t.name}: today's window (top-right) should be lit and flicker`); }
    if (new Set(lit.map((w) => w.f)).size !== 3) { fails++; console.error(`FAIL ${t.name}: 10, 1 and 3 commits should give 3 different intensities`); }
  }
  console.log('day windows checked in every theme: today top-right, 3 intensities, old days not shown');
}

// Streetlamps: 6 per street, one per day of the last 6 days, lit on days
// with contributions; the walker goes into the last-pushed repo (never the
// profile repo); the alt text gives counts and never a private repo's name.
{
  const { layoutCity, describe, LAMP_XS } = await import('./src/render.mjs');
  const day = (back) => new Date(Date.UTC(2026, 10, 15) - back * 864e5).toISOString().slice(0, 10);
  const counts = [0, 2, 1, 0, 5, 9, 3];
  const calendar = counts.map((count, i) => ({ date: day(6 - i), count }));
  const repos = [
    { name: 'older', fork: false, stars: 0, size_kb: 500, pushed_at: '2026-11-10T00:00:00Z', created_at: '2025-01-01T00:00:00Z' },
    { name: 'newest-push', fork: false, stars: 0, size_kb: 500, pushed_at: '2026-11-14T00:00:00Z', created_at: '2025-02-01T00:00:00Z' },
    { name: 'durvesh-n-gangan', profile: true, fork: false, stars: 0, size_kb: 500, pushed_at: '2026-11-15T09:00:00Z', created_at: '2025-03-01T00:00:00Z' },
  ];
  const d = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 20, calendar, repos, recent_commits: [], languages: [],
    private_towers: [{ id: 'abc123', size_kb: 100, stars: 0, open_issues: 0, pushed_at: '2026-11-01T00:00:00Z', created_at: '2024-01-01T00:00:00Z' }] }, { todayISO: day(0) });
  const target = layoutCity(d).find((b) => b.repo.name === 'newest-push');
  for (const t of THEMES) {
    const svg = render(t, d);
    if (t.road === false) continue;
    const lv = [...svg.matchAll(/class="lamp" data-day="(\d)" data-level="(\d)"/g)].map((m) => +m[2]);
    if (lv.length !== LAMP_XS.length || lv.join() !== '2,1,0,3,4,2') { fails++; console.error(`FAIL ${t.name}: lamps should be 2,1,0,3,4,2, got ${lv}`); }
    // one car per contribution today (3 in this fixture), up to 4
    const cars = (svg.match(/class="car"/g) || []).length;
    if (cars !== 3) { fails++; console.error(`FAIL ${t.name}: expected 3 cars for 3 contributions today, got ${cars}`); }
    const cal = d.calendar.map((x) => ({ ...x }));
    cal[cal.length - 1].count = 0;
    if (/class="car"/.test(render(t, { ...d, calendar: cal }))) { fails++; console.error(`FAIL ${t.name}: cars on the road before today's first contribution`); }
    cal[cal.length - 1].count = 9;
    const busy = render(t, { ...d, calendar: cal, prs: 2 });
    if ((busy.match(/class="car"/g) || []).length !== 4) { fails++; console.error(`FAIL ${t.name}: cars should stop at 4`); }
    if (t.events?.tram !== false && /class="car" style="animation:carR/.test(busy)) { fails++; console.error(`FAIL ${t.name}: a car is in the tram's lane`); }
    // Round 9: turning wheels, the crossing light, a walker with knees, rickshaws in Indian themes
    if (!/class="spin"/.test(svg)) { fails++; console.error(`FAIL ${t.name}: car wheels don't turn`); }
    if (!/class="crossing" data-walk="green"/.test(svg)) { fails++; console.error(`FAIL ${t.name}: crossing should be green after today's first contribution`); }
    if (!/class="crossing" data-walk="red"/.test(render(t, { ...d, calendar: cal.map((x, i) => (i === cal.length - 1 ? { ...x, count: 0 } : x)) }))) { fails++; console.error(`FAIL ${t.name}: crossing should be red before today's first contribution`); }
    if (t.hero && !/animation:knee/.test(svg)) { fails++; console.error(`FAIL ${t.name}: walker has no knees`); }
    const rick = /auto-rickshaw|#1f9d55/.test(svg);
    if (rick !== !!t.rickshaws) { fails++; console.error(`FAIL ${t.name}: rickshaws ${rick ? 'shown' : 'missing'}`); }
    // Round 10: a dog for a streak of 2+ days, a flower per day contributed this month, a kerb, a waving flag
    if (t.hero && !/class="dog"/.test(svg)) { fails++; console.error(`FAIL ${t.name}: no dog during a 3-day streak`); }
    const noStreak = cal.map((x, i) => (i >= cal.length - 2 ? { ...x, count: 0 } : x));
    if (/class="dog"/.test(render(t, { ...d, calendar: noStreak, streak: 0 }))) { fails++; console.error(`FAIL ${t.name}: dog without a streak`); }
    const fl = svg.match(/class="flowers" data-flowers="(\d+)" data-days="(\d+)"/);
    if (!fl || fl[1] !== '5' || fl[2] !== '7') { fails++; console.error(`FAIL ${t.name}: expected 5 flowers over 7 days, got ${fl && fl.slice(1)}`); }
    if (['road', 'bands', 'reflect'].includes(t.ground.type) !== /class="kerb"/.test(svg)) { fails++; console.error(`FAIL ${t.name}: kerb shown on the wrong ground`); }
    if (!/class="flag"/.test(svg)) { fails++; console.error(`FAIL ${t.name}: no flag on the largest public repo`); }
    const stop = svg.match(/@keyframes walk\{[^}]*\}([\d.]+)%,([\d.]+)%\{transform:translateX\(([\d.-]+)px\)/);
    if (!stop || Math.abs(+stop[3] - (target.x + target.w / 2 - 1)) > 1) { fails++; console.error(`FAIL ${t.name}: walker should stop at newest-push's door, got ${stop && stop[3]}`); }
  }
  const alt = describe(d, 'Classic blue');
  for (const want of ['4 buildings', '20 contributions', 'contributions on 5 of the last 7 days', '0 open issues']) if (!alt.includes(want)) { fails++; console.error(`FAIL alt text missing "${want}": ${alt}`); }
  if (alt.includes('abc123')) { fails++; console.error('FAIL alt text leaks a private repo id'); }
  console.log('streetlamps, walker and alt text checked in every theme');
}

// Round 2: cranes on repos created in the last 30 days, windows dimmed until
// today's first contribution, hills from the year, and a commit message that
// says what changed without naming private repos.
{
  const { layoutCity } = await import('./src/render.mjs');
  const { cityState, commitMessage } = await import('./src/summary.mjs');
  const today = '2026-11-15', day = (back) => new Date(Date.parse(today + 'T12:00:00Z') - back * 864e5).toISOString().slice(0, 10);
  const cal = (todayCount) => Array.from({ length: 120 }, (_, i) => ({ date: day(119 - i), count: i === 119 ? todayCount : i % 4 }));
  const repo = (name, created, pushed) => ({ name, fork: false, stars: 0, size_kb: 800, created_at: created + 'T00:00:00Z', pushed_at: pushed + 'T00:00:00Z' });
  const repos = [repo('old-one', '2025-01-01', '2026-11-01'), repo('brand-new', '2026-11-01', '2026-11-14')];
  const priv = [{ id: 'secret99', size_kb: 900, stars: 0, open_issues: 0, created_at: '2026-11-10T00:00:00Z', pushed_at: '2026-11-12T00:00:00Z' }];
  const mk = (todayCount) => derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 50, calendar: cal(todayCount), repos, recent_commits: [], languages: [], private_towers: priv }, { todayISO: today });
  const awake = mk(2), asleep = mk(0);
  for (const t of THEMES) {
    const a = render(t, awake), z = render(t, asleep);
    const cranes = (a.match(/class="crane"/g) || []).length;
    if (cranes !== 2) { fails++; console.error(`FAIL ${t.name}: expected cranes on brand-new and the new private repo, got ${cranes}`); }
    if (!/class="hills"/.test(a)) { fails++; console.error(`FAIL ${t.name}: no hills`); }
    const winDim = /width="\d(\.\d)?" height="\d(\.\d)?" fill="#[0-9a-f]+"( class="tw" style="[^"]*")? opacity="0.5"\/>/g;
    const dim = (z.match(winDim) || []).length;
    if (!dim || winDim.test(a)) { fails++; console.error(`FAIL ${t.name}: windows should dim only before today's first contribution (${dim})`); }
  }
  const s0 = cityState(asleep), s1 = cityState({ ...awake, contributions: 53, streak: 4 });
  const msg = commitMessage({ ...s0, named: ['old-one'], cranes: [] }, s1);
  for (const want of ['+3 contributions', 'lights on', '4-day streak', 'brand-new joined the street', 'crane up on brand-new']) if (!msg.includes(want)) { fails++; console.error(`FAIL commit message missing "${want}": ${msg}`); }
  if (/secret99/.test(msg + JSON.stringify(s1))) { fails++; console.error('FAIL commit message or saved state names a private repo'); }
  if (!msg.split('\n')[0].startsWith('chore(city): ') || msg.split('\n')[0].length > 74) { fails++; console.error(`FAIL bad subject line: ${msg.split('\n')[0]}`); }
  if (commitMessage(null, s1) !== 'chore: redraw gitworld city' || commitMessage(s1, s1) !== 'chore: redraw gitworld city') { fails++; console.error('FAIL unchanged city should keep the plain message'); }
  console.log('cranes, dimmed lights, hills and commit messages checked');
}

// Round 3: traffic lights for each repo's checks, and a "hide" list.
{
  const { layoutCity } = await import('./src/render.mjs');
  const { privateCode } = await import('./src/data.mjs');
  const today = '2026-11-15';
  const repo = (name, ci, back) => ({ name, fork: false, stars: 0, size_kb: 800, created_at: '2025-01-01T00:00:00Z', pushed_at: new Date(Date.parse(today) - back * 864e5).toISOString(), ci });
  const repos = [repo('green-one', 'pass', 1), repo('red-one', 'fail', 2), repo('busy-one', 'running', 3), repo('no-ci', null, 4)];
  const priv = [{ id: privateCode('secret-thing'), size_kb: 900, stars: 0, open_issues: 0, created_at: '2025-01-01T00:00:00Z', pushed_at: '2026-11-10T00:00:00Z', ci: 'pass' }];
  const base = { username: 'durvesh-n-gangan', followers: 1, contributions: 5, calendar: [], recent_commits: [], languages: [], repos, private_towers: priv };
  const data = derive(base, { todayISO: today });
  for (const t of THEMES) {
    if (!t.road) continue;
    const svg = render(t, data), got = (svg.match(/data-ci="(\w+)"/g) || []).map((m) => m.slice(9, -1)).sort().join(',');
    if (got !== 'fail,pass,pass,running') { fails++; console.error(`FAIL ${t.name}: traffic lights ${got}`); }
  }
  // hide: a public repo by name, a private one by code; the next repo takes the spot
  const hid = derive({ ...base, repos: [...repos, repo('waiting', null, 9)] }, { todayISO: today, hide: ['Red-One', privateCode('secret-thing')], });
  const names = layoutCity({ ...hid, city_size: 4 }).map((b) => b.repo.name).sort().join(',');
  if (names !== 'busy-one,green-one,no-ci,waiting') { fails++; console.error(`FAIL hide: city is ${names}`); }
  if (hid.total_repos !== 4) { fails++; console.error(`FAIL hide: hidden repos still counted (${hid.total_repos})`); }
  if (privateCode('secret-thing') !== privateCode('secret-thing') || /secret/.test(privateCode('secret-thing'))) { fails++; console.error('FAIL private code'); }
  console.log('traffic lights and hide checked');
}

// Round 4: city.json for hover cards and links, and past days for the time-lapse.
{
  const { cityMap } = await import('./src/summary.mjs');
  const { rawAsOf, privateCode } = await import('./src/data.mjs');
  const today = '2026-11-15';
  const raw = {
    username: 'durvesh-n-gangan', followers: 1, contributions: 9, recent_commits: [], languages: [],
    calendar: [{ date: '2026-03-01', count: 4 }, { date: '2026-11-14', count: 5 }],
    repos: [
      { name: 'old-repo', fork: false, stars: 3, size_kb: 900, language: 'Python', created_at: '2025-06-01T00:00:00Z', pushed_at: '2026-11-14T00:00:00Z', open_issues: 2, ci: 'pass', commit_days: [['2026-03-01', 4], ['2026-11-14', 5]] },
      { name: 'new-repo', fork: false, stars: 0, size_kb: 300, created_at: '2026-10-01T00:00:00Z', pushed_at: '2026-10-02T00:00:00Z', commit_days: [['2026-10-02', 1]] },
    ],
    private_towers: [{ id: privateCode('top-secret'), size_kb: 800, stars: 0, open_issues: 1, created_at: '2025-01-01T00:00:00Z', pushed_at: '2026-11-01T00:00:00Z', commit_days: [] }],
  };
  const map = cityMap(derive(raw, { todayISO: today }), null), text = JSON.stringify(map);
  if (map.buildings.length !== 3) { fails++; console.error(`FAIL city.json has ${map.buildings.length} buildings`); }
  if (/top-secret/.test(text) || map.buildings.some((b) => b.private && Object.keys(b).some((k) => !['x', 'y', 'w', 'h', 'private'].includes(k)))) { fails++; console.error('FAIL city.json gives away a private repo'); }
  const o = map.buildings.find((b) => b.name === 'old-repo');
  if (!o || o.url !== 'https://github.com/durvesh-n-gangan/old-repo' || o.stars !== 3 || o.pushed !== '2026-11-14' || !(o.h > 0)) { fails++; console.error('FAIL city.json details for old-repo: ' + JSON.stringify(o)); }
  // off the street: public repos only, newest push first, for the page's search
  const small = cityMap({ ...derive(raw, { todayISO: today }), city_size: 1 }, null);
  if (small.others.map((x) => x.name).join() !== 'new-repo' || /top-secret|private/.test(JSON.stringify(small.others))) { fails++; console.error('FAIL city.json others: ' + JSON.stringify(small.others)); }
  if (map.others.length) { fails++; console.error('FAIL city.json lists a repo that is on the street as off it'); }
  // the end of April: new-repo didn't exist, old-repo's last push was 1 March, no issues or checks
  const past = rawAsOf(raw, '2026-04-30');
  const pr = past.repos.map((r) => r.name).join(',');
  if (pr !== 'old-repo') { fails++; console.error(`FAIL time-lapse April repos: ${pr}`); }
  if (past.repos[0].pushed_at.slice(0, 10) !== '2026-03-01' || past.repos[0].open_issues || past.repos[0].ci) { fails++; console.error('FAIL time-lapse April details: ' + JSON.stringify(past.repos[0])); }
  if (past.contributions !== 4 || past.calendar.length !== 1) { fails++; console.error('FAIL time-lapse April calendar'); }
  for (const t of THEMES) render(t, derive(past, { todayISO: '2026-04-30' }));
  console.log('city map and time-lapse checked');
}

// Round 5: heatmap billboard on an unnamed roof, ivy on repos idle 180+ days,
// and a still city for visitors who ask for less motion.
{
  const today = '2026-11-15', iso = (back) => new Date(Date.parse(today + 'T12:00:00Z') - back * 864e5).toISOString().slice(0, 10);
  const calendar = Array.from({ length: 140 }, (_, i) => ({ date: iso(139 - i), count: i % 3, level: i % 3 }));
  const repo = (name, back) => ({ name, fork: false, stars: 0, size_kb: 900, created_at: '2025-01-01T00:00:00Z', pushed_at: iso(back) + 'T09:00:00Z' });
  const priv = [{ id: 'abc', size_kb: 2000, stars: 0, open_issues: 0, created_at: '2025-01-01T00:00:00Z', pushed_at: iso(5) + 'T00:00:00Z' }];
  const data = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 50, calendar, repos: [repo('fresh', 3), repo('sleepy', 200), repo('mid', 150)], recent_commits: [], languages: [], private_towers: priv }, { todayISO: today });
  for (const t of THEMES) {
    const svg = render(t, data);
    const board = svg.match(/<g class="heatmap">([\s\S]*?)<\/g>/);
    if (!board) { fails++; console.error(`FAIL ${t.name}: no heatmap billboard`); continue; }
    const cells = (board[1].match(/width="2.6"/g) || []).length + (board[1].match(/h2\.6v2\.6/g) || []).length;
    if (cells < 50 || cells > 112) { fails++; console.error(`FAIL ${t.name}: billboard has ${cells} day squares`); }
    const ivy = [...svg.matchAll(/class="ivy" data-days="(\d+)"/g)].map((m) => +m[1]);
    if (ivy.join() !== '200') { fails++; console.error(`FAIL ${t.name}: ivy on ${ivy.join() || 'nothing'}, expected only the repo idle 200 days`); }
    if (!svg.includes('prefers-reduced-motion:reduce')) { fails++; console.error(`FAIL ${t.name}: no reduced-motion rule`); }
  }
  // no unnamed roof free: no billboard, and nothing breaks
  const named = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 50, calendar, repos: [repo('fresh', 3)], recent_commits: [], languages: [], private_towers: [] }, { todayISO: today });
  let onSign = 0;
  // ...so it stands above a name sign instead: the panel over the sign,
  // drawn after it, and its legs drawn before it (behind the name).
  for (const t of THEMES) {
    const svg = render(t, named), m = svg.match(/<g class="heatmap"( data-on="sign")?><rect x="([\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)"/);
    if (!m) continue;
    onSign++;
    if (!m[1]) { fails++; console.error(`FAIL ${t.name}: billboard on a named roof without standing above its sign`); continue; }
    const [bx, by, bw, bh] = m.slice(2).map(Number), cx = bx + bw / 2, at = svg.indexOf('<g class="heatmap" data-on="sign">');
    const sign = [...svg.matchAll(/<rect x="([\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)]
      .find((r) => +r[1] < cx && +r[1] + +r[3] > cx && +r[2] >= by + bh && +r[2] <= by + bh + 6 && r.index !== at);
    if (!sign) { fails++; console.error(`FAIL ${t.name}: no name sign right under the billboard`); continue; }
    const legs = svg.indexOf('class="heatmap-legs"');
    if (!(legs >= 0 && legs < sign.index && sign.index < at)) { fails++; console.error(`FAIL ${t.name}: billboard legs must be behind the sign and the panel in front`); }
  }
  if (onSign < THEMES.length / 2) { fails++; console.error(`FAIL billboard stood above a sign in only ${onSign} themes`); }
  console.log('heatmap billboard, ivy and reduced motion checked');
}

// Buildings stand in creation order: oldest left, newest right, public and
// private mixed by date; a new repo appears at the right end.
{
  const { layoutCity } = await import('./src/render.mjs');
  const pubR = (name, created) => ({ name, fork: false, stars: 0, size_kb: 500, pushed_at: '2026-11-01T00:00:00Z', created_at: created });
  const repos = [pubR('third', '2025-03-01T00:00:00Z'), pubR('first', '2023-01-10T00:00:00Z'), pubR('fifth', '2026-09-09T00:00:00Z')];
  const priv = [{ id: 'second', size_kb: 900, stars: 0, open_issues: 0, created_at: '2024-06-01T00:00:00Z' }, { id: 'fourth', size_kb: 100, stars: 0, open_issues: 0, created_at: '2026-01-01T00:00:00Z' }];
  const names = (r, p) => layoutCity({ username: 'durvesh-n-gangan', repos: r, private_towers: p }).map((b) => b.repo.name).join(',');
  const got = names(repos, priv);
  if (got !== 'first,second,third,fourth,fifth') { fails++; console.error(`FAIL buildings should be in creation order, got ${got}`); }
  const withNew = names([...repos, pubR('brand-new', '2026-11-15T00:00:00Z')], priv);
  if (withNew !== got + ',brand-new') { fails++; console.error(`FAIL a new repo should appear at the right end, got ${withNew}`); }
  const xs = layoutCity({ username: 'durvesh-n-gangan', repos, private_towers: priv }).map((b) => b.x);
  if (xs.some((x, i) => i && x <= xs[i - 1])) { fails++; console.error('FAIL buildings should run left to right'); }
  console.log('creation order checked: oldest left, newest right, new repos join on the right');
}

// Round 8: the subway, one carriage per repo pushed in the last 7 days.
{
  const day = (n) => new Date(Date.parse(today + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10) + 'T09:00:00Z';
  const rp = (name, ago, extra = {}) => ({ name, fork: false, stars: 0, size_kb: 400, created_at: '2025-01-01T00:00:00Z', pushed_at: day(ago), commit_days: [], ...extra });
  const cal = (perDay) => Array.from({ length: 30 }, (_, i) => ({ date: day(29 - i).slice(0, 10), count: perDay }));
  const mk = (repos, perDay, priv = []) => derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 50, calendar: cal(perDay), repos, recent_commits: [], languages: [], private_towers: priv }, { todayISO: today });
  const busy = mk([rp('a', 0), rp('b', 3), rp('c', 6), rp('old', 9), rp('durvesh-n-gangan', 0, { profile: true })], 4, [{ id: 'p1', size_kb: 300, stars: 0, open_issues: 0, created_at: '2025-01-01T00:00:00Z', pushed_at: day(1), commit_days: [] }]);
  const calm = mk([rp('a', 0), rp('b', 3), rp('c', 6), rp('old', 9)], 0);
  const dur = (svg) => +(svg.match(/animation:subway ([\d.]+)s/) || [])[1];
  for (const t of THEMES) {
    const svg = render(t, busy), cars = (svg.match(/class="subway" data-cars="(\d+)"/) || [])[1];
    if (cars !== '4') { fails++; console.error(`FAIL ${t.name}: subway should have 4 cars (a, b, c and the private repo), got ${cars}`); }
    if (!(dur(svg) < dur(render(t, calm)))) { fails++; console.error(`FAIL ${t.name}: a busier week should run the subway faster`); }
    if (/class="subway"/.test(render(t, mk([rp('old', 9)], 2)))) { fails++; console.error(`FAIL ${t.name}: no pushes this week should mean no subway`); }
    // Round 11: the departure board names public repos pushed today, counts private ones, never names them
    const withPriv = mk([rp('a', 0), rp('b', 3)], 4, [{ id: 'secret-tower', size_kb: 300, stars: 0, open_issues: 0, created_at: '2025-01-01T00:00:00Z', pushed_at: day(0), commit_days: [] }]);
    const board = (render(t, withPriv).match(/class="departures"[^]*?<\/g>/) || [''])[0];
    if (!/>a · \+1 private</.test(board) || /secret/.test(board)) { fails++; console.error(`FAIL ${t.name}: departure board should read "a · +1 private", got ${board.replace(/<[^>]+>/g, ' ')}`); }
    if (!/none yet today/.test(render(t, mk([rp('b', 3)], 2)))) { fails++; console.error(`FAIL ${t.name}: board should say none yet today`); }
  }
  const many = mk(Array.from({ length: 12 }, (_, i) => rp('r' + i, 1)), 2);
  if ((render(THEMES[0], many).match(/class="subway" data-cars="(\d+)"/) || [])[1] !== '8') { fails++; console.error('FAIL subway should stop at 8 cars'); }
  console.log('subway checked');
}

// Round 6: the narrow phone version and the link preview card.
// Round 11: smaller files: windows merged into paths, no long decimals,
// stars with varied sizes, crossing stripes in your language colours.
{
  const repos = ['one', 'two', 'three'].map((name, i) => ({ name, fork: false, stars: 0, size_kb: 3000 * (i + 1), language: i ? 'Python' : 'JavaScript', language_color: i ? '#3572A5' : '#f1e05a',
    pushed_at: today + 'T08:00:00Z', created_at: '2025-0' + (i + 1) + '-01T00:00:00Z' }));
  const d = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 5, calendar: [{ date: today, count: 2 }], repos, recent_commits: [] }, { todayISO: today });
  for (const t of THEMES) {
    const svg = render(t, d);
    if (/\d\.\d{3,}/.test(svg.replace(/href="data:[^"]*"/g, ''))) { fails++; console.error(`FAIL ${t.name}: long decimals left in the file`); }
    const rects = (svg.match(/<rect/g) || []).length;
    if (rects > 400) { fails++; console.error(`FAIL ${t.name}: ${rects} rects; windows should be merged into paths`); }
    if (t.stars && t.mode !== 'light') {
      const radii = new Set([...(svg.match(/<g class="stars"[^>]*>[^]*?<\/g>(?=<(?!circle|g class="tw"))/) || [''])[0].matchAll(/<circle[^>]* r="([\d.]+)"/g)].map((m) => m[1]));
      if (radii.size < 3) { fails++; console.error(`FAIL ${t.name}: stars should come in several sizes, got ${[...radii]}`); }
    }
    const cross = svg.match(/class="crossing"[^>]*/)?.[0] || '';
    if (t.road && !t.crisp && !/data-langs="Python,JavaScript"/.test(cross)) { fails++; console.error(`FAIL ${t.name}: crossing should use Python and JavaScript colours, got ${cross}`); }
  }
  console.log('round 11 checked: merged windows, tidy numbers, star sizes, language crossing');
}

// Round 12: a weekend market (one stall per 3 weekend contributions, up to 4,
// clear of traffic lights), daytime shadows, layered trees, legend halo.
{
  const { lastWeekend } = await import('./src/render.mjs');
  const wed = '2026-12-16';
  if (lastWeekend({ today: wed, calendar: [] }).days.join() !== '2026-12-12,2026-12-13') { fails++; console.error('FAIL last weekend from a Wednesday'); }
  if (lastWeekend({ today: '2026-12-19', calendar: [] }).days.join() !== '2026-12-19') { fails++; console.error('FAIL last weekend on a Saturday'); }
  if (lastWeekend({ today: '2026-12-20', calendar: [] }).days.join() !== '2026-12-19,2026-12-20') { fails++; console.error('FAIL last weekend on a Sunday'); }
  const repos = ['one', 'two', 'three', 'four'].map((name, i) => ({ name, fork: false, stars: 0, size_kb: 3000 * (i + 1), ci: 'pass',
    pushed_at: wed + 'T08:00:00Z', created_at: '2025-0' + (i + 1) + '-01T00:00:00Z' }));
  const mk = (sat, sun) => derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 5, repos, recent_commits: [],
    calendar: [{ date: '2026-12-12', count: sat }, { date: '2026-12-13', count: sun }, { date: wed, count: 1 }] }, { todayISO: wed });
  for (const t of THEMES) {
    if (!t.road) continue;
    const svg = render(t, mk(7, 6)), m = svg.match(/class="market" data-stalls="(\d+)" data-weekend="(\d+)"/);
    if (!m || m[1] !== '4' || m[2] !== '13') { fails++; console.error(`FAIL ${t.name}: 13 weekend contributions should give 4 stalls, got ${m && m.slice(1)}`); }
    const two = render(t, mk(2, 2)).match(/data-stalls="(\d+)"/)?.[1];
    if (two !== '2') { fails++; console.error(`FAIL ${t.name}: 4 weekend contributions should give 2 stalls, got ${two}`); }
    if (/class="market"/.test(render(t, mk(0, 0)))) { fails++; console.error(`FAIL ${t.name}: market without weekend coding`); }
    const sig = [...svg.matchAll(/class="signal" data-ci="\w+"><rect x="([\d.]+)"/g)].map((q) => +q[1] + 1);
    const stalls = [...(svg.match(/class="market"[^]*?<\/g>/)?.[0] || '').matchAll(/<rect x="([\d.]+)" y="212.4" width="1"/g)].filter((_, i) => i % 2 === 0).map((q) => +q[1] + 7.2);
    if (stalls.some((x) => sig.some((g) => Math.abs(g - x) < 11))) { fails++; console.error(`FAIL ${t.name}: a stall stands on a traffic light`); }
    if ((t.mode === 'light' && !t.crisp) !== /class="shadows"/.test(svg)) { fails++; console.error(`FAIL ${t.name}: shadows should show only in daytime themes`); }
  }
  const gl = THEMES.find((t) => t.name === 'github-light'), svg = render(gl, mk(1, 0));
  if (!/paint-order="stroke"[^>]*>less</.test(svg)) { fails++; console.error('FAIL github-light: legend text should have a halo'); }
  console.log('round 12 checked: weekend market, shadows, legend halo');
}

// Round 13: Ferris wheel cabins = repos created this year; the parking meter's
// states; birds on the latest-pushed roof; the drifting background.
{
  const { meterState } = await import('./src/render.mjs');
  const { localHour } = await import('./src/select.mjs');
  const h = localHour('Asia/Kolkata');
  if (!(Number.isInteger(h) && h >= 0 && h <= 23)) { fails++; console.error(`FAIL localHour gave ${h}`); }
  if (localHour('UTC', new Date('2026-12-17T21:30:00Z')) !== 21 || localHour('Asia/Kolkata', new Date('2026-12-17T21:30:00Z')) !== 3) { fails++; console.error('FAIL localHour time zones'); }
  const day = '2026-12-17', cal = (n) => [{ date: day, count: n }];
  const cases = [[{ today: day, calendar: cal(2), streak: 3, hour: 23 }, 'paid', null], [{ today: day, calendar: cal(0), streak: 0, hour: 9 }, 'expired', null],
    [{ today: day, calendar: cal(0), streak: 4, hour: 8 }, 'waiting', 4], [{ today: day, calendar: cal(0), streak: 4, hour: 20 }, 'waiting', 2],
    [{ today: day, calendar: cal(0), streak: 4, hour: 22 }, 'urgent', 1], [{ today: day, calendar: cal(0), streak: 4 }, 'waiting', 4]];
  for (const [d, state, left] of cases) { const m = meterState(d); if (m.state !== state || m.left !== left) { fails++; console.error(`FAIL meter ${JSON.stringify(d)}: got ${JSON.stringify(m)}`); } }
  const rp = (name, created, pushed) => ({ name, fork: false, stars: 0, size_kb: 2000, created_at: created + 'T00:00:00Z', pushed_at: pushed + 'T09:00:00Z' });
  const repos = [rp('old', '2025-03-01', '2026-11-01'), rp('new1', '2026-02-01', '2026-12-10'), rp('new2', '2026-06-01', '2026-12-16'), rp('durvesh-n-gangan', '2026-01-01', day)];
  repos[3].profile = true;
  const priv = [{ id: 'pz', size_kb: 900, stars: 0, open_issues: 0, created_at: '2026-09-01T00:00:00Z', pushed_at: '2026-12-01T00:00:00Z' }];
  const d = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 9, calendar: cal(1), repos, private_towers: priv, recent_commits: [] }, { todayISO: day });
  for (const t of THEMES) {
    const svg = render(t, d);
    const cab = svg.match(/class="wheel" data-cabins="(\d+)"/)?.[1];
    if (cab !== '3') { fails++; console.error(`FAIL ${t.name}: wheel should have 3 cabins (new1, new2, the private one), got ${cab}`); }
    if (t.road && !/class="meter" data-state="paid"/.test(svg)) { fails++; console.error(`FAIL ${t.name}: meter should read paid`); }
    if (!/class="drift"/.test(svg)) { fails++; console.error(`FAIL ${t.name}: nothing drifts`); }
  }
  const none = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 9, calendar: cal(1), repos: [repos[0]], recent_commits: [] }, { todayISO: day });
  if (/class="wheel"/.test(render(THEMES[0], none))) { fails++; console.error('FAIL no repos created this year should mean no wheel'); }
  const birds = THEMES.filter((t) => /class="birds"/.test(render(t, d))).length;
  if (birds < THEMES.length - 4) { fails++; console.error(`FAIL birds missing in ${THEMES.length - birds} themes`); }
  console.log('round 13 checked: wheel cabins, parking meter, birds, drift');
}

// Round 14: scooters outside repos committed to yesterday, the stadium
// scoreboard (this year so far against last year), window glints.
{
  const day = '2026-12-17', yday = '2026-12-16';
  const rp = (name, days, x = {}) => ({ name, fork: false, stars: 0, size_kb: 3000, created_at: '2025-02-01T00:00:00Z', pushed_at: '2026-12-16T09:00:00Z', commit_days: days, ...x });
  const repos = [rp('alpha', [[yday, 2]]), rp('beta', [['2026-12-10', 1]]), rp('gamma', [[yday, 1], [day, 1]]), rp('durvesh-n-gangan', [[yday, 5]], { profile: true })];
  const priv = [{ id: 'p9', size_kb: 2000, stars: 0, open_issues: 0, created_at: '2025-01-01T00:00:00Z', pushed_at: '2026-12-16T09:00:00Z', commit_days: [[yday, 3]] }];
  const calendar = [{ date: '2025-12-30', count: 40 }, { date: '2026-01-02', count: 5 }, { date: '2026-06-01', count: 7 }, { date: day, count: 1 }];
  const mk = (last) => derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 53, calendar, repos, private_towers: priv, recent_commits: [], last_year: last }, { todayISO: day });
  const d = mk({ year: 2025, total: 321 });
  for (const t of THEMES) {
    const svg = render(t, d);
    const st = svg.match(/class="stadium" data-now="(\d+)" data-last="(\d+)"/);
    if (!st || st[1] !== '13' || st[2] !== '321') { fails++; console.error(`FAIL ${t.name}: scoreboard should read 13 against 321, got ${st && st.slice(1)}`); }
    if (t.road) {
      const sc = svg.match(/class="scooters" data-count="(\d+)"/)?.[1];
      if (sc !== '3') { fails++; console.error(`FAIL ${t.name}: 3 scooters (alpha, gamma, the private repo) expected, got ${sc}`); }
    }
    if (t.dwin && !t.crisp && !/<pattern id="glint"/.test(svg)) { fails++; console.error(`FAIL ${t.name}: windows have no glint`); }
  }
  if (/class="stadium"/.test(render(THEMES[0], mk(null))) || /class="stadium"/.test(render(THEMES[0], mk({ year: 2023, total: 5 })))) { fails++; console.error('FAIL stadium without last year\'s total'); }
  console.log('round 14 checked: scooters, scoreboard, glints');
}

// Round 15: the streak blimp, the clock tower, people at work in today's
// windows, and a rainbow after a quiet spell.
{
  const { quietGap, lastPushTime, bestStreak } = await import('./src/render.mjs');
  const day = '2026-12-17', D = (n) => new Date(Date.parse(day) - n * 864e5).toISOString().slice(0, 10);
  const cal = (counts) => counts.map((c, i) => ({ date: D(counts.length - 1 - i), count: c }));
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  bad(quietGap({ today: day, calendar: cal([1, 0, 0, 0, 2]) }) !== 3, 'quiet gap of 3 days');
  bad(quietGap({ today: day, calendar: cal([1, 0, 0, 0, 0]) }) !== 0, 'no rainbow before today\'s contribution');
  bad(quietGap({ today: day, calendar: cal([1, 0, 0, 2]) }) !== 2, 'quiet gap of 2 days');
  bad(bestStreak({ today: day, calendar: [{ date: '2025-12-30', count: 5 }, { date: '2025-12-31', count: 5 }, { date: '2026-01-01', count: 1 }, ...cal([1, 1, 0, 1, 1, 1, 0, 1])] }) !== 3, 'best streak counts this year only');
  const rp = (name, pushed, x = {}) => ({ name, fork: false, stars: 0, size_kb: 3000, created_at: '2025-02-01T00:00:00Z', pushed_at: pushed, ...x });
  const t1 = lastPushTime({ timezone: 'Asia/Kolkata', repos: [rp('a', '2026-12-16T09:00:00Z'), rp('me', '2026-12-16T20:00:00Z', { profile: true })], private_towers: [{ id: 'p', pushed_at: '2026-12-16T03:00:00Z' }] });
  bad(!t1 || t1.h !== 14 || t1.m !== 30, `last push time in Kolkata should be 14:30, got ${JSON.stringify(t1)}`);
  bad(lastPushTime({ timezone: 'UTC', repos: [rp('me', '2026-12-16T20:00:00Z', { profile: true })], private_towers: [] }) !== null, 'profile pushes alone stop no clock');

  const repos = [rp('alpha', '2026-12-17T08:10:00Z', { commit_days: [[day, 2], [D(1), 1]] }), rp('beta', '2026-12-10T09:00:00Z', { commit_days: [[D(7), 1]] }),
    rp('gamma', '2026-12-16T09:00:00Z', { commit_days: [[D(1), 4]] }), rp('durvesh-n-gangan', '2026-12-17T10:00:00Z', { profile: true, commit_days: [[day, 6]] })];
  const priv = [{ id: 'p9', size_kb: 2000, stars: 0, open_issues: 0, created_at: '2025-01-01T00:00:00Z', pushed_at: '2026-12-15T09:00:00Z', commit_days: [[D(2), 3]] }];
  const mk = (counts) => { const d = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 50, calendar: cal(counts), repos, private_towers: priv, recent_commits: [] }, { todayISO: day }); d.timezone = 'Asia/Kolkata'; return d; };
  const d = mk([1, 1, 1, 1, 0, 0, 0, 0, 2]);
  let blimps = 0;
  for (const t of THEMES) {
    const svg = render(t, d);
    const w = [...svg.matchAll(/class="workers" data-n="(\d)"/g)].map((m) => m[1]);
    bad(w.join() !== '2', `${t.name}: 2 workers for alpha's 2 commits today (and none for the profile repo), got ${w}`);
    bad(!/class="rainbow" data-gap="4"/.test(svg), `${t.name}: rainbow after 4 quiet days`);
    const c = svg.match(/class="clock" data-time="([\d:]+)"/)?.[1];
    bad(c && c !== '13:40', `${t.name}: clock should read 13:40, got ${c}`);
    if (c) blimps += 0;
    const b = svg.match(/class="blimp" data-streak="(\d+)" data-best="(\d+)"/);
    if (b) { blimps++; bad(b[1] !== '1' || b[2] !== '4', `${t.name}: blimp should read streak 1, best 4, got ${b.slice(1)}`); }
  }
  bad(blimps < THEMES.length - 4, `blimp missing in too many themes (${blimps}/${THEMES.length})`);
  bad(/class="rainbow"/.test(render(THEMES[0], mk([1, 0, 0, 1, 2]))), 'no rainbow after only 1 quiet day');
  bad(/class="blimp"/.test(render(THEMES[0], mk([0, 0, 0]))), 'no blimp with no contributions this year');
  console.log('round 15 checked: blimp, clock tower, workers, rainbow');
}

// Pieces placed in free space never cover one another: every theme, desktop
// and phone, on an ordinary day, a busy 31 December with everything switched
// on, and a city where every building has a name. Each piece records its box
// as it lands (lastLayout); a disc far behind the city may sit behind the
// things on the street.
{
  const R = await import('./src/render.mjs');
  const D = (end, k) => new Date(Date.parse(end) - k * 864e5).toISOString().slice(0, 10);
  const scen = {};
  // demo data on an ordinary day, and a busy version with everything switched on
  scen.demo = derive(demoRaw('2026-12-17'), { todayISO: '2026-12-17' });
  {
    const raw = demoRaw('2026-12-31');
    raw.calendar.at(-1).count = 14; raw.calendar.at(-5).count = 6; raw.calendar.at(-4).count = 7; // weekend + a big day
    raw.repos = raw.repos.map((r, i) => ({ ...r, ci: ['pass', 'fail', 'running'][i % 3], created_at: i % 2 ? '2026-05-01T00:00:00Z' : '2025-03-01T00:00:00Z', commit_days: [[D('2026-12-31', 1), 2], [D('2026-12-31', 0), i + 1], ...(i === 1 ? [2, 3, 4, 5, 6].map((k) => [D('2026-12-31', k), 1]) : [])] }));
    raw.private_towers = [{ id: 'p1', size_kb: 5000, stars: 0, open_issues: 2, created_at: '2026-02-01T00:00:00Z', pushed_at: '2026-12-31T05:00:00Z', commit_days: [[D('2026-12-31', 1), 3], [D('2026-12-31', 0), 4]] }];
    raw.last_year = { year: 2025, total: 140 };
    const d = derive(raw, { todayISO: '2026-12-31' }); d.weekly_goal = 30; d.timezone = 'Asia/Kolkata';
    scen.busyNYE = d;
  }
  // every building a public repo with a long name
  {
    const names = ['alpha-service-platform', 'beta', 'gamma-ui-kit', 'delta', 'epsilon-lab', 'zeta-data-pipeline', 'eta-notes', 'theta', 'iota-api', 'kappa-mobile-app', 'lambda-x', 'mu', 'nu-tools', 'xi'];
    const raw = demoRaw('2026-12-17');
    raw.repos = names.map((name, i) => ({ name, stars: i, size_kb: 1500 + i * 900, pushed_at: D('2026-12-17', i) + 'T09:00:00Z', created_at: i % 4 ? '2026-0' + (1 + (i % 9)) + '-01T00:00:00Z' : D('2026-12-17', i % 8) + 'T00:00:00Z', language: 'Python', language_color: '#3572A5', open_issues: i % 3, ci: i % 2 ? 'pass' : null, commit_days: [[D('2026-12-17', 1), 1], ...(i === 0 ? [[D('2026-12-17', 0), 5]] : [])] }));
    raw.last_year = { year: 2025, total: 99 };
    const d = derive(raw, { todayISO: '2026-12-17' }); d.weekly_goal = 20;
    scen.allPublic = d;
  }
  const found = new Map();
  for (const [sn, data] of Object.entries(scen)) for (const width of [900, 420]) for (const t of THEMES) {
    R.render(t, data, width === 900 ? {} : { width });
    for (const [key, what] of clashes(R.lastLayout)) { const list = found.get(key) || []; list.push(`${sn}/${width}/${t.name} (${what})`); found.set(key, list); }
  }
  for (const [k, v] of found) { fails++; console.error(`FAIL ${v.length} overlaps of ${k}, e.g. ${v[0]}`); }
  console.log('overlaps checked: ' + Object.keys(scen).length * 2 * THEMES.length + ' renders');
}

// Round 16: the year-end recap, the finish-line banner, the weekly goal and
// house numbers.
{
  const { weekProgress, yearRecap } = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const cal = (end, counts) => counts.map((c, i) => ({ date: new Date(Date.parse(end) - (counts.length - 1 - i) * 864e5).toISOString().slice(0, 10), count: c }));
  // Thursday 17 Dec: the week is Monday 14 to today; Sunday 13 doesn't count
  const w = weekProgress({ weekly_goal: 10, today: '2026-12-17', calendar: cal('2026-12-17', [9, 4, 0, 2, 5]) });
  bad(!w || w.done !== 11 || !w.met, `week progress Monday to Thursday should be 11 and met, got ${JSON.stringify(w)}`);
  bad(weekProgress({ today: '2026-12-17', calendar: [] }) !== null, 'no goal in the config, no goal board');
  const rp = (name, created, days, x = {}) => ({ name, fork: false, stars: 0, size_kb: 3000, created_at: created + 'T00:00:00Z', pushed_at: '2026-12-30T09:00:00Z', commit_days: days, ...x });
  const repos = [rp('older', '2025-03-01', [['2026-05-01', 3]]), rp('busy', '2026-02-01', [['2026-06-01', 9], ['2026-12-31', 4]]), rp('durvesh-n-gangan', '2026-01-05', [['2026-12-31', 40]], { profile: true })];
  const priv = [{ id: 'secretid', size_kb: 2000, stars: 0, open_issues: 0, created_at: '2026-04-01T00:00:00Z', pushed_at: '2026-12-31T09:00:00Z', commit_days: [['2026-07-01', 99]] }];
  const mk = (day, counts, goal) => { const d = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 50, calendar: cal(day, counts), repos, private_towers: priv, recent_commits: [] }, { todayISO: day }); d.timezone = 'UTC'; if (goal) d.weekly_goal = goal; return d; };
  const nye = mk('2026-12-31', [1, 2, 3, 0, 12], 30);
  const rec = yearRecap(nye);
  bad(!rec || rec.total !== 18 || rec.created !== 2 || rec.top !== 'busy', `recap should count 18, 2 new repos, top busy (never the private one), got ${JSON.stringify(rec)}`);
  bad(yearRecap(mk('2026-12-30', [1], 0)) !== null, 'no recap before 31 December');
  let recaps = 0, finishes = 0;
  for (const t of THEMES) {
    const svg = render(t, nye);
    if (/class="recap" data-year="2026"/.test(svg)) recaps++;
    if (/class="finish" data-today="12"/.test(svg)) finishes++;
    bad(svg.includes('secretid'), `${t.name}: a private repo's id leaked`);
    if (svg.includes('class="lamp"')) bad(!/class="goal" data-done="17" data-goal="30"/.test(svg), `${t.name}: weekly goal board should read 17/30 (Monday 28th to Thursday 31st)`);
    bad(!/class="houseno" data-age="333"/.test(svg), `${t.name}: busy is 333 days old on 31 December`);
  }
  bad(recaps < THEMES.length - 2 || finishes < THEMES.length - 2, `recap in ${recaps} themes, finish banner in ${finishes} of ${THEMES.length}`);
  const plain = render(THEMES[0], mk('2026-12-17', [1, 2, 9], 0));
  bad(/class="recap"|class="finish"|class="goal"/.test(plain), 'no banners or goal board on an ordinary day without a goal');
  // traffic lights keep clear of the whole goal board, and its text fits
  {
    const many = Array.from({ length: 12 }, (_, i) => rp('ci' + i, '2025-06-01', [['2026-12-' + String(10 + i).padStart(2, '0'), 2]], { ci: 'pass', size_kb: 400 + i * 700 }));
    const d = derive({ username: 'durvesh-n-gangan', followers: 1, contributions: 80, calendar: cal('2026-12-17', [9, 8, 9, 37, 11]), repos: many, private_towers: [], recent_commits: [] }, { todayISO: '2026-12-17' });
    d.weekly_goal = 30;
    for (const t of THEMES) {
      const svg = render(t, d), g = svg.match(/<g class="goal"[^>]*><rect[^>]*><rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*><text[^>]*font-size="([\d.]+)"[^>]*>([^<]*)</);
      if (!g) continue;
      const [gx, gw, fs] = g.slice(1, 4).map(Number);
      bad(g[4].length * fs * 0.6 > gw - 2, `${t.name}: goal text "${g[4]}" is wider than its board`);
      for (const m of svg.matchAll(/<g class="signal"[^>]*><rect x="([\d.]+)"/g)) {
        const x = +m[1] + 1;
        bad(x + 4 > gx && x - 4 < gx + gw, `${t.name}: a traffic light at ${x} stands in front of the goal board (${gx} to ${gx + gw})`);
      }
    }
  }
  {
    const { describe } = await import('./src/render.mjs');
    const alt = describe(nye, 'x');
    for (const want of ['A banner sums up 2026: 18 contributions', 'busiest repo busy', 'finish-line banner celebrates 12 contributions', 'This week: 17 of a 30-contribution goal', 'clock tower is stopped at']) bad(!alt.includes(want), `alt text should mention "${want}": ${alt}`);
    bad(alt.includes('secretid'), 'alt text names a private repo');
  }
  console.log('round 16 checked: recap, finish line, weekly goal, house numbers');
}

{
  const { layoutCity, PHONE } = await import('./src/render.mjs');
  const { cityMap } = await import('./src/summary.mjs');
  const { previewHtml } = await import('./src/preview.mjs');
  const data = derive(demoRaw(today), { todayISO: today });
  const phone = { ...data, city_size: PHONE.buildings, width: PHONE.width };
  const shown = layoutCity(phone);
  if (shown.length > PHONE.buildings) { fails++; console.error(`FAIL phone city has ${shown.length} buildings`); }
  if (shown.some((b) => b.x < 0 || b.x + b.w > PHONE.width - 10)) { fails++; console.error('FAIL a phone building sticks out of the picture'); }
  for (const t of THEMES) {
    const wide = render(t, data);
    const svg = render(t, phone, { width: PHONE.width });
    try { checkSvg(`${t.name} (phone)`, svg); } catch (e) { fails++; console.error('FAIL ' + e.message); }
    if (!svg.includes('viewBox="0 0 420 340"')) { fails++; console.error(`FAIL ${t.name}: phone picture is not 420 wide`); }
    // the two top labels both fit, side by side
    const pills = [...svg.matchAll(/<rect x="([\d.]+)" y="-72" width="([\d.]+)" height="18" rx="5"/g)].map((m) => [+m[1], +m[2]]);
    if (pills.length < 2 || pills[0][0] + pills[0][1] > pills[1][0] || pills[1][0] + pills[1][1] > PHONE.width) { fails++; console.error(`FAIL ${t.name}: phone top labels overlap or spill out`); }
    // drawing the phone version leaves the normal city untouched
    if (render(t, data) !== wide) { fails++; console.error(`FAIL ${t.name}: the wide city changed after drawing the phone one`); }
  }
  const map = cityMap(data, null, phone);
  if (!map.phone || map.phone.width !== PHONE.width || map.phone.buildings.length !== shown.length) { fails++; console.error('FAIL city.json has no phone layout'); }
  if (map.phone?.buildings.some((b) => b.private && Object.keys(b).some((k) => !['x', 'y', 'w', 'h', 'private'].includes(k)))) { fails++; console.error('FAIL city.json phone layout leaks private repo details'); }
  const card = previewHtml(render(THEMES[0], data), THEMES[0], { ...data, username: 'a<b' });
  if (!card.includes("a&lt;b's GitWorld") || card.includes('a<b')) { fails++; console.error('FAIL preview card does not escape the name'); }
  if (!card.includes('width="1120" height="423"') || !card.includes('animation-play-state:paused')) { fails++; console.error('FAIL preview card city is not sized and stilled'); }
  console.log('phone version and link preview card checked');
}

// Round 18: a NEW sign on repos created this week, one "misses you" sign on
// the busiest repo gone quiet for 3 weeks, a chai stall with a cup per
// contribution today, joggers while the streak lasts.
{
  const R18 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const raw = demoRaw('2026-12-17');
  const ago = (k) => new Date(Date.parse('2026-12-17T12:00:00Z') - k * 864e5).toISOString();
  raw.repos[0].created_at = ago(3);
  raw.repos[1].created_at = ago(30);
  // web-app (40 days quiet) and cli-tool (70 days quiet): the busier one gets the sign
  raw.repos[4].commit_days = [[ago(45).slice(0, 10), 5], [ago(41).slice(0, 10), 4]];
  raw.repos[5].commit_days = [[ago(75).slice(0, 10), 2], [ago(71).slice(0, 10), 2]];
  raw.calendar.at(-1).count = 11;
  const d = derive(raw, { todayISO: '2026-12-17' });
  const city = R18.layoutCity(d);
  bad(R18.missedRepo(city)?.repo.name !== 'web-app', 'misses-you should pick web-app, got ' + R18.missedRepo(city)?.repo.name);
  bad(R18.chaiCups(d) !== 8, 'chai cups cap at 8');
  bad(R18.chaiCups({ ...d, calendar: d.calendar.map((c) => (c.date === d.today ? { ...c, count: 0 } : c)) }) !== 0, 'no cups before the first contribution');
  bad(JSON.stringify(R18.joggers({ streak: 0 })) !== 'null' || R18.joggers({ streak: 3 }).n !== 1 || R18.joggers({ streak: 9 }).n !== 2 || R18.joggers({ streak: 20 }).n !== 3, 'jogger count by streak');
  bad(!(R18.joggers({ streak: 20 }).dur < R18.joggers({ streak: 2 }).dur), 'joggers run faster on a longer streak');
  let news = 0, missed = 0, chai = 0, jog = 0;
  for (const t of THEMES) for (const opts of [{}, { width: 420 }]) {
    const svg = render(t, d, opts);
    if (/class="newsign"/.test(svg)) news++;
    const m = svg.match(/class="missed" data-days="(\d+)"/);
    if (m) { missed++; bad(m[1] !== '40', `${t.name}: misses-you days ${m[1]}`); }
    bad((svg.match(/class="newsign"/g) || []).length > 1, `${t.name}: only portfolio is new`);
    const c = svg.match(/class="chai" data-cups="(\d+)"/);
    if (c) { chai++; bad(c[1] !== '8', `${t.name}: chai cups ${c[1]}`); }
    if (/class="joggers" data-n="1"/.test(svg)) jog++;
  }
  const N = THEMES.length * 2;
  bad(news < N - 4, `NEW sign in only ${news}/${N}`);
  // (the phone city keeps only the most recently pushed repos, so a quiet one is often not on it)
  bad(missed < THEMES.length - 2, `misses-you sign in only ${missed}/${N}`);
  bad(chai < THEMES.filter((t) => t.road !== false).length, `chai stall in only ${chai}`);
  bad(jog < N - 6, `joggers in only ${jog}/${N}`);
  console.log(`round 18 checked: NEW ${news}, misses you ${missed}, chai ${chai}, joggers ${jog} of ${N}`);
}

// Round 19: a comet on the month's best day so far, a trophy on the repo with
// the most commits this year, a window cleaner rising with today's commits on
// the last-pushed repo, your initials in the windows on New Year's Eve.
{
  const R19 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const cal = (counts, end) => counts.map((c, i) => ({ date: new Date(Date.parse(end + 'T12:00:00Z') - (counts.length - 1 - i) * 864e5).toISOString().slice(0, 10), count: c }));
  bad(!R19.cometDay({ today: '2026-12-05', calendar: cal([9, 0, 2, 3, 4, 4], '2026-12-05') }), 'comet: today ties the best of the month (the 9 was in November)');
  bad(R19.cometDay({ today: '2026-12-05', calendar: cal([0, 5, 2, 3, 4], '2026-12-05') }), 'comet: a busier day earlier this month');
  bad(R19.cometDay({ today: '2026-12-05', calendar: cal([0, 0, 0, 0, 0], '2026-12-05') }), 'comet: nothing today');
  const city = [
    { x: 0, w: 40, y: 100, repo: { name: 'a', day_counts: { '2026-03-01': 9, '2025-12-30': 50 } } },
    { x: 50, w: 40, y: 100, repo: { name: 'b', day_counts: { '2026-05-01': 12 } } },
    { x: 100, w: 40, y: 100, repo: { name: 'me', profile: true, day_counts: { '2026-05-01': 99 } } },
  ];
  bad(R19.trophyRepo(city, { today: '2026-12-17' })?.b.repo.name !== 'b', 'trophy goes to the most commits this year, not last year or the profile');
  const b = { w: 40, repo: { day_counts: { '2026-12-17': 11 } } };
  bad(R19.cleanerLevel(b, '2026-12-17') !== 8 || R19.cleanerLevel({ w: 40, repo: { day_counts: {} } }, '2026-12-17') !== 0, 'cleaner level: 1 per commit today, up to 8, none without');
  bad(R19.initials('durvesh-n-gangan') !== 'DNG' || R19.initials('torvalds') !== 'T' || R19.initials('a_b.c-d') !== 'ABC', 'initials from the username');
  // in the 31 December city: letters D and U in the windows, never behind the
  // year-end banner; no letters on other days
  const raw = demoRaw('2026-12-31');
  const nye = derive(raw, { todayISO: '2026-12-31' });
  let letters = 0;
  for (const t of THEMES) {
    const svg = render(t, nye);
    const got = [...svg.matchAll(/class="initial" data-letter="(\w+)"/g)].map((m) => m[1]).join('');
    if (got) { letters++; bad(got !== 'DU', `${t.name}: initials ${got}`); }
  }
  bad(letters < THEMES.length - 2, `initials in only ${letters}/${THEMES.length}`);
  bad(/class="initial"/.test(render(THEMES[0], derive(demoRaw('2026-12-30'), { todayISO: '2026-12-30' }))), 'initials only on 31 December');
  console.log(`round 19 checked: comet, trophy, cleaner, initials (${letters} themes)`);
}

// Round 20: a countdown to the next milestone, OPEN 24/7 signs on repos
// committed to 7 days running, a newspaper with yesterday's news, an elevator
// on this week's busiest repo.
{
  const R20 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const cal = [{ date: '2025-12-30', count: 40 }, { date: '2026-02-01', count: 200 }, { date: '2026-12-16', count: 16 }, { date: '2026-12-17', count: 0 }];
  const m = R20.nextMilestone({ today: '2026-12-17', calendar: cal });
  bad(m.total !== 216 || m.next !== 250 || m.left !== 34, 'milestone: 216 this year (last year not counted) is 34 to 250, got ' + JSON.stringify(m));
  bad(R20.nextMilestone({ today: '2026-12-17', calendar: [{ date: '2026-01-01', count: 250 }] }).next !== 300, 'a milestone reached moves on to the next');
  bad(R20.headline({ today: '2026-12-17', calendar: cal }) !== '16 yesterday', 'headline: yesterday\'s count');
  bad(R20.headline({ today: '2026-12-17', calendar: cal, new_star_days: 3 }) !== '★ new star!', 'headline: a new star leads');
  bad(R20.headline({ today: '2026-12-18', calendar: cal }) !== '0 yesterday', 'headline: nothing yesterday');
  const run = (days, from = 0) => Object.fromEntries(Array.from({ length: days }, (_, k) => [new Date(Date.parse('2026-12-17T12:00:00Z') - (k + from) * 864e5).toISOString().slice(0, 10), 1]));
  bad(!R20.openAllWeek({ day_counts: run(7) }, '2026-12-17'), 'open 24/7: 7 days to today');
  bad(!R20.openAllWeek({ day_counts: run(7, 1) }, '2026-12-17'), 'open 24/7: 7 days to yesterday (nothing yet today)');
  bad(R20.openAllWeek({ day_counts: run(6) }, '2026-12-17') || R20.openAllWeek({ profile: true, day_counts: run(9) }, '2026-12-17'), 'open 24/7: 6 days, or the profile repo, is not enough');
  const city = [{ x: 0, w: 40, y: 100, repo: { name: 'a', day_counts: run(3) } }, { x: 50, w: 40, y: 100, repo: { name: 'b', day_counts: { ...run(2), '2026-12-01': 50 } } }, { x: 100, w: 40, y: 100, repo: { name: 'me', profile: true, day_counts: run(7) } }];
  bad(R20.busiestThisWeek(city, '2026-12-17')?.b.repo.name !== 'a', 'elevator: the most commits in the last 7 days, not earlier or the profile');
  const raw = demoRaw('2026-12-17');
  raw.repos[0].commit_days = Object.entries(run(9)).map(([d, c]) => [d, c + 1]);
  const d = derive(raw, { todayISO: '2026-12-17' });
  let all = 0;
  for (const t of THEMES) {
    const svg = render(t, d);
    if (['countdown', 'open247', 'newspaper', 'elevator'].every((k) => svg.includes(`class="${k}"`))) all++;
  }
  bad(all < THEMES.length - 3, `all four round 20 pieces in only ${all}/${THEMES.length}`);
  console.log(`round 20 checked: countdown, open 24/7, newspaper, elevator (${all} themes)`);
}

// Round 21: morning fog before the first commit, fireworks over a repo made
// today, the town sign's population and the repo-count plaque.
{
  const R21 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const cal = (n) => [{ date: '2026-12-17', count: n }];
  bad(!R21.foggy({ today: '2026-12-17', hour: 8, calendar: cal(0) }), 'fog: 8am, nothing yet');
  bad(R21.foggy({ today: '2026-12-17', hour: 8, calendar: cal(2) }) || R21.foggy({ today: '2026-12-17', hour: 13, calendar: cal(0) }) || R21.foggy({ today: '2026-12-17', calendar: cal(0) }), 'no fog after a commit, after noon, or with no hour');
  const city = [{ repo: { name: 'a', created_at: '2026-12-17T03:00:00Z' } }, { repo: { name: 'b', created_at: '2026-12-16T03:00:00Z' } }, { repo: { name: 'me', profile: true, created_at: '2026-12-17T01:00:00Z' } }];
  bad(R21.bornToday(city, '2026-12-17').map((b) => b.repo.name).join() !== 'a', 'fireworks: only a repo made today, not the profile');
  bad(R21.repoPlaque({ total_repos: 9 }) !== null, 'no plaque under 10 repos');
  const pl = R21.repoPlaque({ total_repos: 25, today: '2026-12-17', repos: [{ created_at: '2026-12-15T00:00:00Z' }] });
  bad(pl.m !== 25 || !pl.unveil, 'plaque: 25 just passed this week is unveiled, got ' + JSON.stringify(pl));
  bad(R21.repoPlaque({ total_repos: 26, today: '2026-12-17', repos: [{ created_at: '2026-12-15T00:00:00Z' }] }).unveil, 'plaque: passed earlier is not unveiled again');
  const raw = demoRaw('2026-12-17');
  raw.repos[2].created_at = '2026-12-17T09:00:00Z';
  const d = derive(raw, { todayISO: '2026-12-17' });
  d.hour = 8; d.calendar = d.calendar.map((c) => (c.date === d.today ? { ...c, count: 0 } : c));
  let all = 0;
  for (const t of THEMES) {
    const svg = render(t, d);
    if (['morningfog', 'birthday', 'town'].every((k) => svg.includes(`class="${k}"`))) all++;
  }
  bad(all < THEMES.length - 2, `all round 21 pieces in only ${all}/${THEMES.length}`);
  console.log(`round 21 checked: fog, birthday fireworks, town sign (${all} themes)`);
}

// Round 22: a winter snowman growing with the streak, a fountain spraying
// with the week, a busker during a streak, a kite on the newest repo.
{
  const R22 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  bad(R22.snowman({ today: '2026-12-17', streak: 0 }) !== null || R22.snowman({ today: '2026-06-17', streak: 5 }) !== null, 'no snowman without a streak or outside winter');
  const a = R22.snowman({ today: '2026-01-05', streak: 2 }), b = R22.snowman({ today: '2026-02-05', streak: 15 });
  bad(!a || !b || !(b.scale > a.scale), 'snowman grows with the streak');
  bad(R22.fountainWeek({ today: '2026-12-17', calendar: [{ date: '2026-12-09', count: 50 }, { date: '2026-12-11', count: 3 }, { date: '2026-12-17', count: 4 }, { date: '2026-12-18', count: 9 }] }) !== 7, 'fountain: the last 7 days only');
  const city = [{ w: 40, repo: { name: 'old', created_at: '2025-01-01T00:00:00Z' } }, { w: 40, repo: { name: 'me', profile: true, created_at: '2026-12-01T00:00:00Z' } }, { w: 40, repo: { name: 'fresh', created_at: '2026-11-01T00:00:00Z' } }, { w: 12, repo: { name: 'tiny', created_at: '2026-12-10T00:00:00Z' } }];
  bad(R22.newestRepo(city)?.repo.name !== 'fresh', 'kite: the newest repo, not the profile or a tiny one');
  const raw = demoRaw('2026-12-17');
  raw.repos.forEach((r, i) => { r.created_at = new Date(Date.parse('2026-12-10T00:00:00Z') - i * 40 * 864e5).toISOString(); });
  const d = derive(raw, { todayISO: '2026-12-17' });
  let all = 0;
  for (const t of THEMES) {
    const svg = render(t, d);
    if (['snowman', 'fountain', 'busker', 'kite'].every((k) => svg.includes(`class="${k}"`))) all++;
  }
  bad(all < THEMES.length - 3, `all round 22 pieces in only ${all}/${THEMES.length}`);
  console.log(`round 22 checked: snowman, fountain, busker, kite (${all} themes)`);
}

// Round 23: light rain after quiet days, clouds that clear with a busy
// week, an ice-cream van after weekend commits, strings of lights between
// repos pushed on the same day.
{
  const R23 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const cal = (...n) => n.map((count, i) => ({ date: `2026-12-${String(17 - n.length + 1 + i).padStart(2, '0')}`, count }));
  bad(R23.drizzle({ today: '2026-12-17', calendar: cal(5, 0, 0, 0, 0) }) !== 3, 'rain: today and 3 days before it quiet');
  bad(R23.drizzle({ today: '2026-12-17', calendar: cal(5, 0, 0, 0) }) || R23.drizzle({ today: '2026-12-17', calendar: cal(0, 0, 0, 0, 2) }), 'no rain after 2 quiet days, or once you commit');
  bad(R23.cloudCover({ today: '2026-12-17', calendar: cal(5, 0, 0, 0, 0) }) !== 5, 'overcast while it rains');
  const cover = (n) => R23.cloudCover({ today: '2026-12-17', calendar: cal(n, 0, 0, 0, 0, 0, 1) });
  const seen = [R23.cloudCover({ today: '2026-12-17', calendar: cal(0, 0) }), cover(0), cover(6), cover(13), cover(27)];
  bad(seen.join() !== '4,3,2,1,0', 'clouds clear as the week gets busier, got ' + seen);
  bad(R23.iceCream({ today: '2026-12-17', calendar: cal(0, 0, 0, 0) }) !== null, 'no van without weekend commits');
  bad(R23.iceCream({ today: '2026-12-17', calendar: [{ date: '2026-12-12', count: 1 }, { date: '2026-12-13', count: 4 }] })?.scoops !== 3, 'van: up to 3 scoops');
  const b = (name, day, extra = {}) => ({ repo: { name, pushed_at: day + 'T10:00:00Z', ...extra } });
  const pairs = R23.sameDayPairs([b('a', '2026-12-10'), b('b', '2026-12-10'), b('c', '2026-12-11'), b('me', '2026-12-11', { profile: true }), b('d', '2026-12-12'), b('e', '2026-12-12')]);
  bad(pairs.map(([x, y]) => x.repo.name + y.repo.name).join() !== 'ab,de', 'lights: neighbours pushed the same day, not the profile, got ' + pairs.map(([x, y]) => x.repo.name + y.repo.name));
  const raw = demoRaw('2026-12-17');
  const day = (k) => new Date(Date.parse('2026-12-17T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
  raw.repos.forEach((r, i) => { r.created_at = new Date(Date.parse('2026-12-10T00:00:00Z') - i * 40 * 864e5).toISOString(); });
  raw.repos[1].pushed_at = raw.repos[2].pushed_at = day(2) + 'T10:00:00Z';
  for (const c of raw.calendar) if (c.date >= day(6)) c.count = { [day(4)]: 2, [day(5)]: 1, [day(0)]: 2 }[c.date] || 0;
  const busy = derive(structuredClone(raw), { todayISO: '2026-12-17' });
  for (const c of raw.calendar) if (c.date >= day(5)) c.count = 0;
  const quiet = derive(raw, { todayISO: '2026-12-17' });
  let all = 0, rain = 0;
  for (const t of THEMES) {
    const svg = render(t, busy);
    if (['clouds', 'icecream', 'lights'].every((k) => svg.includes(`class="${k}"`))) all++;
    if (render(t, quiet).includes('class="drizzle"')) rain++;
  }
  bad(all < THEMES.length - 4, `all round 23 pieces in only ${all}/${THEMES.length}`);
  bad(rain !== THEMES.filter((t) => t.weather !== false && !t.features.some((f) => ['rain', 'snowfall'].includes(Array.isArray(f) ? f[0] : f))).length, `rain in ${rain}/${THEMES.length} (all but the space, underwater, rain and snow themes)`);
  console.log(`round 23 checked: clouds, ice-cream van, lights (${all} themes), rain (${rain} themes)`);
}

// Round 24: scaffolding on repos committed to in the last 3 days, a bus
// stop timetable, washing lines for open pull requests, bins for issues.
{
  const R24 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const b = (name, extra) => ({ w: 50, repo: { name, pushed_at: '2026-12-10T00:00:00Z', ...extra } });
  const work = R24.underWork([b('a', { day_counts: { '2026-12-15': 2 } }), b('b', { day_counts: { '2026-12-14': 2 } }), b('c', { days_since_push: 1 }), b('me', { profile: true, day_counts: { '2026-12-17': 1 } }), { small: true, ...b('s', { day_counts: { '2026-12-17': 1 } }) }], '2026-12-17');
  bad(work.map((q) => q.repo.name).join() !== 'a,c', 'scaffold: committed in the last 3 days, not the profile or a small house, got ' + work.map((q) => q.repo.name));
  const ld = R24.laundry([b('a', { open_prs: 2 }), b('p', { private: true, open_prs: 3 }), b('c', { open_prs: 9 }), b('d', {})]);
  bad(ld.map((q) => q.b.repo.name + q.n).join() !== 'a2,c5', 'laundry: public repos with open PRs, up to 5 shirts');
  bad(R24.sinceLastPush({ today: '2026-12-17', repos: [{ pushed_at: '2026-12-14T09:00:00Z' }, { profile: true, pushed_at: '2026-12-17T09:00:00Z' }] }) !== 3, 'bus stop: days since the last push, not the profile');
  bad(R24.openIssues({ repos: [{ open_issues: 2 }, { fork: true, open_issues: 5 }], private_towers: [{ open_issues: 4 }] }) !== 6, 'bins: open issues in your own repos, private too');
  const raw = demoRaw('2026-12-17');
  raw.repos[1].open_prs = 3; raw.repos[0].commit_days = [['2026-12-17', 2]];
  const d = derive(raw, { todayISO: '2026-12-17' });
  let all = 0, phone = 0;
  for (const t of THEMES) {
    if (['scaffold', 'busstop', 'bins', 'laundry'].every((k) => render(t, d).includes(`class="${k}"`))) all++;
    if (['scaffold', 'laundry'].every((k) => render(t, d, { width: 420 }).includes(`class="${k}"`))) phone++;
  }
  bad(all < THEMES.length - 2, `all round 24 pieces in only ${all}/${THEMES.length}`);
  bad(phone < THEMES.length - 2, `scaffold and washing line on the phone in only ${phone}/${THEMES.length}`);
  console.log(`round 24 checked: scaffold, bus stop, bins, washing line (${all} themes; ${phone} on the phone)`);
}

// Round 25: ground-floor shops lit by today's commits, parcels for this
// week's commits, rooftop gardens on old repos still worked on, a
// stained-glass window on the oldest repo.
{
  const R25 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  bad(!R25.shopLit({ day_counts: { '2026-12-17': 1 } }, '2026-12-17') || R25.shopLit({ day_counts: { '2026-12-16': 4 } }, '2026-12-17') || !R25.shopLit({ days_since_push: 0 }, '2026-12-17'), 'shop lit only for a commit today');
  const b = (name, extra) => ({ w: 50, repo: { name, pushed_at: '2026-12-10T00:00:00Z', ...extra } });
  const pc = R25.parcels([b('a', { day_counts: { '2026-12-17': 3, '2026-12-12': 9, '2026-12-01': 50 } }), b('b', { day_counts: { '2026-12-16': 1 } }), b('me', { profile: true, day_counts: { '2026-12-17': 9 } }), b('c', { day_counts: { '2026-12-02': 5 } })], '2026-12-17');
  bad(pc.map((q) => q.b.repo.name + q.boxes).join() !== 'a6,b1', 'parcels: this week only, a box per 2 commits up to 6, got ' + pc.map((q) => q.b.repo.name + q.boxes));
  const gd = R25.oldButActive([b('old', { created_at: '2025-01-01T00:00:00Z', day_counts: { '2026-12-01': 1 } }), b('young', { created_at: '2026-06-01T00:00:00Z', day_counts: { '2026-12-17': 1 } }), b('idle', { created_at: '2024-01-01T00:00:00Z', day_counts: { '2026-10-01': 1 } })], '2026-12-17');
  bad(gd.map((q) => q.repo.name).join() !== 'old', 'garden: a year old and committed to in the last 30 days');
  bad(R25.oldestRepo([b('new', { created_at: '2026-01-01T00:00:00Z' }), b('me', { profile: true, created_at: '2020-01-01T00:00:00Z' }), b('first', { created_at: '2023-01-01T00:00:00Z' })])?.repo.name !== 'first', 'rose window: the oldest repo, not the profile');
  const day = (k) => new Date(Date.parse('2026-12-17T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
  const raw = demoRaw('2026-12-17');
  raw.repos.forEach((r, i) => { r.created_at = new Date(Date.parse('2026-12-10T00:00:00Z') - i * 120 * 864e5).toISOString(); });
  raw.repos[0].commit_days = [[day(0), 3], [day(2), 4]];
  raw.repos[4].commit_days = [[day(0), 1]]; raw.repos[4].pushed_at = day(0) + 'T09:00:00Z';
  const d = derive(raw, { todayISO: '2026-12-17' });
  let all = 0;
  for (const t of THEMES) {
    const svg = render(t, d);
    if (['shop', 'parcels', 'garden', 'rose'].every((k) => svg.includes(`class="${k}"`))) all++;
  }
  bad(all < THEMES.length - 2, `all round 25 pieces in only ${all}/${THEMES.length}`);
  console.log(`round 25 checked: shops, parcels, rooftop garden, rose window (${all} themes)`);
}

// Round 26: wind with today's contributions, snow on roofs left alone for 90
// days, an eclipse until the first contribution, a spire on the repo with
// the most commits ever.
{
  const R26 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const T = '2026-12-23', on = (n, hour) => ({ today: T, hour, calendar: [{ date: T, count: n }] });
  bad([0, 1, 3, 4, 9, 10].map((n) => R26.windLevel(on(n))).join() !== '0,1,1,2,2,3', 'wind levels start at 1, 4 and 10');
  bad(!R26.eclipse(on(0, 15)) || R26.eclipse(on(1, 15)) || R26.eclipse(on(0, 8)) || R26.eclipse({ today: T, calendar: [] }), 'eclipse: only a day at 0, and not in the morning fog');
  const b = (name, extra) => ({ w: 50, repo: { name, ...extra } });
  const idle = R26.idleRoofs([b('a', { days_since_push: 89 }), b('b', { days_since_push: 90 }), b('c', { days_since_push: 900 }), b('me', { profile: true, days_since_push: 200 }), b('d', {})]);
  bad(idle.map((q) => q.b.repo.name + q.h).join() !== 'b3.5,c8', 'idle snow from 90 days, deeper with time, got ' + idle.map((q) => q.b.repo.name + q.h));
  const top = R26.mostCommits([b('a', { total_commits: 40 }), b('b', { total_commits: 90 }), b('me', { profile: true, total_commits: 999 }), b('f', { fork: true, total_commits: 5000 })]);
  bad(top?.b.repo.name !== 'b' || top.n !== 90 || !top.ever, 'spire: the most commits ever, not the profile or a fork');
  // one repo's total is missing: go by the past year, and don't say "ever"
  const part = R26.mostCommits([b('a', { total_commits: 40, day_counts: { [T]: 1 } }), b('b', { total_commits: null, day_counts: { [T]: 5 } })]);
  bad(part?.b.repo.name !== 'b' || part.n !== 5 || part.ever, 'spire falls back to the past year');
  bad(R26.mostCommits([b('a', {}), b('b', { total_commits: 0 })]) !== null, 'no commits, no spire');

  const make = (n, hour) => {
    const raw = demoRaw(T);
    raw.repos.forEach((r, i) => { r.total_commits = [40, 12, 210, 33, 5, 60, 8][i]; });
    raw.calendar.find((d) => d.date === T).count = n;
    return { ...derive(raw, { todayISO: T }), hour };
  };
  const words = (svg) => svg.match(/<title[^>]*>([^<]*)/)?.[1] || '';
  let spires = 0, eclipses = 0;
  for (const [n, hour] of [[12, 15], [0, 15], [0, 8]]) {
    const d = make(n, hour);
    for (const t of THEMES) for (const width of [undefined, 420]) {
      const svg = render(t, d, width ? { width } : {}), say = words(svg), at = `${t.name} ${width || 900} with ${n} today at ${hour}:00`, dry = t.weather === false;
      const has = (k) => svg.includes(`class="${k}"`);
      bad(has('wind') !== (n > 0 && !dry), `wind in ${at}`);
      bad(has('drifts') === dry, `idle snow in ${at}`);
      bad(has('eclipse') && (n > 0 || hour < 12 || dry), `eclipse in ${at}`);
      // the words never mention a piece this picture leaves out
      for (const [k, w] of [['wind', 'wind blows'], ['drifts', 'Snow piles up'], ['eclipse', 'sun is eclipsed'], ['spire', 'A spire tops']]) bad(has(k) !== say.includes(w), `${k} and its words disagree in ${at}`);
      if (has('spire') && !width) spires++;
      if (has('eclipse') && !width) eclipses++;
    }
  }
  bad(spires < THEMES.length * 3 - 6, `spire in only ${spires}/${THEMES.length * 3}`);
  bad(eclipses < 5, `eclipse in only ${eclipses} themes`);
  // a private repo's spire never gives its name away
  const pd = make(12, 15); pd.private_towers = [{ id: 'abc123def456', size_kb: 4000, stars: 0, open_issues: 0, days_since_push: 1, pushed_at: T + 'T09:00:00Z', created_at: '2025-03-01T00:00:00Z', day_counts: { [T]: 2 }, total_commits: 9999 }];
  const ps = words(render(THEMES[0], pd));
  bad(ps.includes('abc123def456') || (ps.includes('A spire') && !ps.includes('A spire tops a private repo')), 'private spire names nothing');
  // whichever private tower leads, the billboard, wheel and stadium leave its roof to the spire
  for (let k = 0; k < 6; k++) {
    const d = make(12, 15);
    d.last_year = { year: 2025, total: 9 };
    d.private_towers = Array.from({ length: 6 }, (_, i) => ({ id: 'p' + i, size_kb: 900 * (i + 1), stars: 0, open_issues: 0, days_since_push: 1, pushed_at: T + 'T09:00:00Z', created_at: `2025-0${i + 1}-01T00:00:00Z`, day_counts: {}, total_commits: i === k ? 9999 : 3 }));
    bad(!render(THEMES[0], d).includes('class="spire" data-commits="9999"'), `no spire on private tower ${k}`);
  }
  console.log(`round 26 checked: wind, idle snow, eclipse (${eclipses} themes), spire (${spires}/${THEMES.length * 3})`);
}

// Round 27: Christmas lights in December, New Year's Eve hours on the lamp's
// board, a cable car between the two most active repos, a weather vane.
{
  const R27 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const b = (name, x, extra) => ({ x, y: 100, w: 50, h: 110, repo: { name, ...extra } });
  const x = R27.xmasLights({ today: '2026-12-01' }, [b('a', 0, { days_since_push: 30 }), b('b', 60, { days_since_push: 31 }), b('c', 120, {})]);
  bad(x?.roofs.length !== 3 || x.live.length !== 1 || R27.xmasLights({ today: '2026-11-30' }, [b('a', 0, {})]) || R27.xmasLights({ today: '2027-01-01' }, [b('a', 0, {})]), 'Christmas lights: December only, twinkling to 30 days');
  const ny = (today, hour) => R27.newYear({ today, hour })?.text;
  bad(ny('2026-12-31', 19) !== '2027 in 5h' || ny('2026-12-31', 23) !== '2027 in <1h' || ny('2027-01-01', 3) !== 'hello 2027' || ny('2026-12-30', 23) || ny('2026-12-31'), 'New Year board');
  const c3 = [b('a', 0, { day_counts: { '2026-12-01': 9 } }), b('b', 60, { day_counts: { '2026-11-01': 50, '2026-12-20': 1 } }), b('c', 120, { day_counts: { '2026-11-28': 4 } }), b('me', 180, { profile: true, day_counts: { '2026-12-20': 99 } })];
  bad(R27.cablePair(c3, '2026-12-20')?.map((q) => q.b.repo.name + q.n).join() !== 'a9,c4', 'cable car: the two busiest in 30 days, left to right');
  bad(R27.cablePair(c3.slice(0, 1), '2026-12-20') !== null, 'no cable car with one active repo');
  bad(R27.monthsBest(c3, '2026-12-20')?.b.repo.name !== 'a' || R27.monthsBest(c3, '2026-11-29')?.b.repo.name !== 'b' || R27.monthsBest([], '2026-12-20') !== null, "weather vane: this month's busiest repo");
  const day = (T, k) => new Date(Date.parse(T + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
  let vanes = 0;
  for (const [T, hour] of [['2026-12-23', 15], ['2026-12-31', 20], ['2026-06-10', 15]]) {
    const raw = demoRaw(T);
    raw.repos[0].commit_days = [[day(T, 1), 6]]; raw.repos[4].commit_days = [[day(T, 3), 4]];
    const d = { ...derive(raw, { todayISO: T }), hour };
    for (const t of THEMES) for (const width of [undefined, 420]) {
      const svg = render(t, d, width ? { width } : {}), say = svg.match(/<title[^>]*>([^<]*)/)?.[1] || '', at = `${t.name} ${width || 900} on ${T}`, has = (k) => svg.includes(`class="${k}"`);
      bad(has('xmas') !== T.includes('-12-') || has('xmas') !== say.includes('Christmas lights'), `Christmas lights in ${at}`);
      bad(!has('cable') || !say.includes('A cable car links'), `cable car in ${at}`);
      bad(has('vane') !== say.includes('weather vane'), `vane and its words disagree in ${at}`);
      bad(svg.includes('data-year="2027"') !== (T.endsWith('12-31') && t.name !== 'underwater'), `New Year board in ${at}`);
      if (has('vane') && !width) vanes++;
    }
  }
  bad(vanes < THEMES.length * 2, `vane in only ${vanes}/${THEMES.length * 3}`);
  console.log(`round 27 checked: Christmas lights, New Year board, cable car, weather vane (${vanes}/${THEMES.length * 3})`);
}

// Round 28: a warmer horizon with today's contributions, northern lights at
// a 30-day streak, ribbons for a perfect week, a night watchman.
{
  const R28 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const T = '2027-02-10', cal = (counts) => counts.map((count, i) => ({ date: new Date(Date.parse(T) - (counts.length - 1 - i) * 864e5).toISOString().slice(0, 10), count }));
  const glow = (n) => R28.horizonGlow({ today: T, calendar: cal([n]) });
  bad(glow(0) !== 0 || !(glow(1) > 0 && glow(1) < glow(5) && glow(5) < glow(10)) || glow(10) !== 1 || glow(50) !== 1, 'horizon glow grows to 10');
  bad(R28.streakAurora({ streak: 29 }) || !R28.streakAurora({ streak: 30 }), 'northern lights from 30 days');
  const pw = (...c) => R28.perfectWeek({ calendar: cal(c) });
  bad(!pw(1, 1, 1, 1, 1, 1, 1) || !pw(1, 1, 1, 1, 1, 1, 1, 0) || pw(1, 1, 1, 0, 1, 1, 1, 1) || pw(1, 1, 1, 1, 1, 1, 0) || pw(), 'perfect week');
  const wm = (n, hour) => R28.watchman({ today: T, hour, calendar: cal([n]) });
  bad(!wm(0, 18) || wm(0, 17) || wm(1, 20) || wm(0), 'watchman from 6 pm until the first contribution');
  const seen = {};
  for (const [n, hour, len] of [[6, 15, 35], [0, 21, 35], [0, 21, 3], [2, 9, 3]]) {
    const raw = demoRaw(T); raw.calendar.forEach((d, i, a) => { const k = a.length - 1 - i; d.count = k === 0 ? n : k < len ? 2 : k === len ? 0 : d.count; });
    const d = { ...derive(raw, { todayISO: T }), hour };
    for (const t of THEMES) for (const width of [undefined, 420]) {
      const svg = render(t, d, width ? { width } : {}), say = svg.match(/<title[^>]*>([^<]*)/)?.[1] || '', at = `${t.name} ${width || 900}, ${n} today at ${hour}:00, streak ${d.streak}`;
      for (const [k, w, ok] of [['warm', 'horizon glows', n > 0], ['northern', 'Northern lights', d.streak >= 30], ['ribbons', 'Gold ribbons', d.streak >= 7], ['watchman', 'night watchman', n === 0 && hour >= 18]]) {
        const has = svg.includes(`class="${k}"`);
        bad(has !== say.includes(w), `${k} and its words disagree in ${at}`);
        bad(has && !ok, `${k} shouldn't show in ${at}`);
        if (has) (seen[k] ||= new Set()).add(t.name);
      }
    }
  }
  bad(!(seen.warm?.size >= 17 && seen.northern?.size >= 10 && seen.ribbons?.size >= 20 && seen.watchman?.size >= 12), `round 28 pieces missing: ${Object.entries(seen).map(([k, v]) => k + ' ' + v.size)}`);
  console.log(`round 28 checked: ${Object.entries(seen).map(([k, v]) => `${k} (${v.size} themes)`).join(', ')}`);
}

// Round 29: chimneys smoking for today's commits, a water tank filling with
// the week, the initials as a constellation, a cat on a quiet roof.
{
  const R29 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const T = '2027-02-10', b = (name, extra) => ({ w: 50, repo: { name, ...extra } }); // a Wednesday
  const sm = R29.smoking([b('a', { day_counts: { [T]: 2 } }), b('b', { day_counts: { [T]: 7 } }), b('c', { day_counts: { '2027-02-09': 7 } }), b('me', { profile: true, day_counts: { [T]: 9 } })], T);
  bad(sm.map((q) => q.b.repo.name + q.n).join() !== 'b7,a2', "chimneys: today's repos, busiest first");
  const cal = [['2027-02-07', 50], ['2027-02-08', 5], ['2027-02-09', 0], [T, 10]].map(([date, count]) => ({ date, count }));
  const lv = R29.tankLevel({ today: T, calendar: cal }), lg = R29.tankLevel({ today: T, calendar: cal, weekly_goal: 10 });
  bad(lv.n !== 15 || lv.k !== 0.5 || lg.k !== 1, 'water tank: Monday to today, against the goal or 30');
  bad(R29.quietRoofs([b('a', { days_since_push: 29 }), b('b', { days_since_push: 30 }), b('c', { days_since_push: 400 }), b('me', { profile: true, days_since_push: 900 })]).map((q) => q.repo.name).join() !== 'c,b', 'cat: the longest-quiet repos from 30 days');
  const seen = {};
  for (const n of [0, 7]) {
    const raw = demoRaw(T); raw.calendar.at(-1).count = n; raw.repos[0].commit_days = n ? [[T, n]] : [];
    const d = derive(raw, { todayISO: T });
    for (const t of THEMES) for (const width of [undefined, 420]) {
      const svg = render(t, d, width ? { width } : {}), say = svg.match(/<title[^>]*>([^<]*)/)?.[1] || '', at = `${t.name} ${width || 900} with ${n} today`;
      for (const [k, w] of [['chimney', 'Smoke rises'], ['tank', 'water tank'], ['constellation', 'constellation'], ['cat', 'cat naps']]) {
        const has = svg.includes(`class="${k}"`);
        bad(has !== say.includes(w), `${k} and its words disagree in ${at}`);
        bad(has && ((k === 'chimney' && !n) || (k === 'constellation' && t.mode === 'light')), `${k} shouldn't show in ${at}`);
        if (has) (seen[k] ||= new Set()).add(t.name);
      }
    }
  }
  bad(!(seen.chimney?.size >= 20 && seen.tank?.size >= 20 && seen.constellation?.size >= 8 && seen.cat?.size >= 20), `round 29 pieces missing: ${Object.entries(seen).map(([k, v]) => k + ' ' + v.size)}`);
  console.log(`round 29 checked: ${Object.entries(seen).map(([k, v]) => `${k} (${v.size} themes)`).join(', ')}`);
}

// Round 30: cyclists on busy days, weekend cricket, a founding monument, a
// lighthouse in January.
{
  const R30 = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const on = (today, count, more = []) => ({ today, calendar: [...more, { date: today, count }] });
  bad([0, 4, 5, 9, 30].map((n) => R30.cyclists(on('2027-01-16', n))).join() !== '0,0,1,5,5', 'cyclists: contributions 5 to 9');
  bad(!R30.cricketDay(on('2027-01-16', 1)) || !R30.cricketDay(on('2027-01-17', 2)) || R30.cricketDay(on('2027-01-16', 0)) || R30.cricketDay(on('2027-01-15', 5)), 'cricket: weekends with contributions');
  bad(R30.founded({ repos: [{ created_at: '2025-07-16T00:00:00Z' }, { created_at: '2020-01-01T00:00:00Z', fork: true }], private_towers: [{ created_at: '2024-02-01T00:00:00Z' }] }) !== 2024 || R30.founded({ repos: [] }) !== null, 'monument: the year of your first own repo');
  const last = [{ date: '2026-12-31', count: 9 }];
  bad(R30.lighthouse(on('2027-01-02', 0, last))?.lit !== false || R30.lighthouse(on('2027-01-02', 1, last))?.lit !== true || R30.lighthouse(on('2027-02-02', 1)) !== null, "lighthouse: January, lit by the new year's first contribution");
  const seen = {};
  for (const [T, n] of [['2027-01-16', 8], ['2027-01-13', 0], ['2027-05-04', 6]]) {
    const raw = demoRaw(T); raw.calendar.at(-1).count = n;
    raw.repos.forEach((r, i) => { r.created_at = `202${5 - (i % 3)}-03-01T00:00:00Z`; });
    const d = derive(raw, { todayISO: T });
    for (const t of THEMES) for (const width of [undefined, 420]) {
      const svg = render(t, d, width ? { width } : {}), say = svg.match(/<title[^>]*>([^<]*)/)?.[1] || '', at = `${t.name} ${width || 900} on ${T}`;
      for (const [k, w, ok] of [['cyclists', 'cyclist', n > 4], ['cricket', 'cricket', T === '2027-01-16'], ['monument', 'monument', true], ['lighthouse', 'lighthouse', T.includes('-01-')]]) {
        const has = svg.includes(`class="${k}"`);
        bad(has !== say.includes(w), `${k} and its words disagree in ${at}`);
        bad(has && !ok, `${k} shouldn't show in ${at}`);
        if (has) (seen[k] ||= new Set()).add(t.name);
      }
    }
  }
  bad(!(seen.cyclists?.size >= 20 && seen.cricket?.size >= 18 && seen.monument?.size >= 18 && seen.lighthouse?.size >= 18), `round 30 pieces missing: ${Object.entries(seen).map(([k, v]) => k + ' ' + v.size)}`);
  console.log(`round 30 checked: ${Object.entries(seen).map(([k, v]) => `${k} (${v.size} themes)`).join(', ')}`);
}

// The special-day pieces are checked in test.pieces.mjs, by the helpers
// started at the top; one that crashes or skips a piece is a failure.
{
  const { PIECES } = await import('./src/pieces.mjs'), done = [];
  for (const { code, out, err } of await pieces) {
    if (err) console.error(err.trimEnd());
    const m = out.match(/^checked (.*)$/m);
    if (m) done.push(...m[1].split(', ')); else { fails++; console.error('FAIL a piece check stopped early'); }
    if (code) fails++;
  }
  const missing = PIECES.filter((p) => !done.some((q) => q.startsWith(p.id + ' ')));
  if (missing.length) { fails++; console.error(`FAIL pieces not checked: ${missing.map((p) => p.id).join(', ')}`); }
  console.log(`round 31+ checked, pieces (themes on desktop + phone): ${done.join(', ')}`);
}

const cfg = { theme: 'classic-blue', light_theme: 'github-light', auto: { festivals: true, seasons: true } };
const expect = { '2026-11-08': 'diwali', '2026-03-04': 'holi', '2026-12-31': 'new-year', '2026-10-28': 'halloween', '2026-12-15': 'winter-night', '2026-04-01': 'sakura-dusk', '2026-10-05': 'autumn', '2026-07-01': 'classic-blue' };
for (const [d, want] of Object.entries(expect)) {
  const got = selectThemes(cfg, d).dark;
  if (got !== want) { fails++; console.error(`FAIL theme on ${d}: got ${got}, want ${want}`); }
}
{
  // Between the seasons: the theme named for it, never on a festival or in a season.
  const c2 = { ...cfg, timezone: 'Asia/Kolkata', auto: { ...cfg.auto, between: 'pastel-day' } };
  for (const [d, want] of Object.entries({ '2026-02-15': 'winter-night', '2026-02-16': 'pastel-day', '2026-03-04': 'holi', '2026-03-14': 'pastel-day', '2026-03-15': 'sakura-dusk', '2026-04-30': 'sakura-dusk', '2026-05-01': 'pastel-day', '2026-06-30': 'pastel-day', '2026-07-01': 'monsoon', '2026-09-15': 'monsoon', '2026-09-16': 'pastel-day', '2026-10-01': 'autumn', '2026-11-25': 'autumn', '2026-11-26': 'pastel-day', '2026-12-01': 'winter-night' })) {
    const got = selectThemes(c2, d).dark;
    if (got !== want) { fails++; console.error(`FAIL theme on ${d} with a between theme: got ${got}, want ${want}`); }
  }
  if (selectThemes({ ...c2, auto: { ...c2.auto, seasons: false } }, '2026-05-01').dark !== 'classic-blue') { fails++; console.error('FAIL without seasons the theme you picked should stay'); }
  if (selectThemes(c2, '2026-05-01', 'noir').dark !== 'noir') { fails++; console.error('FAIL a theme picked by hand should win'); }
}
{
  // The time of day: the same city in four lights, for every season theme.
  const { PHASES, phaseAt, untilNext, LEAD, hasSky, atPhase } = await import('./src/daynight.mjs'), { PHONE } = await import('./src/render.mjs'), bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  for (const [m, want] of [[0, 'night'], [359, 'night'], [360, 'dawn'], [479, 'dawn'], [480, 'day'], [1019, 'day'], [1020, 'dusk'], [1139, 'dusk'], [1140, 'night'], [1439, 'night']]) bad(phaseAt(m) !== want, `the sky at minute ${m} should be ${want}, not ${phaseAt(m)}`);
  bad(phaseAt(1410, 45) !== 'night' || phaseAt(320, 45) !== 'dawn' || phaseAt(980, 45) !== 'dusk', 'looking ahead of the clock');
  // light.yml sleeps until LEAD minutes before the next light, and the redraw it starts (looking 10 minutes ahead) must already see it
  for (let m = 0; m < 1440; m++) { const left = untilNext(m), wake = m + left - LEAD; bad(left < LEAD || left > 660 + LEAD, `the next light at minute ${m} is ${left} minutes away`); bad(phaseAt(wake, 10) !== phaseAt(m + left), `woken at minute ${wake % 1440}, the redraw draws the old light`); bad(phaseAt(m + left - 1) === phaseAt(m + left), `nothing changes ${left} minutes after minute ${m}`); }
  { const light = readFileSync(new URL('../.github/workflows/light.yml', import.meta.url), 'utf8'), run = readFileSync(new URL('../.github/workflows/gitworld.yml', import.meta.url), 'utf8'); bad(!light.includes(`(left - ${LEAD}) * 60`) || !light.includes('gh workflow run gitworld.yml'), 'light.yml wakes at another minute'); bad(!run.includes('gh workflow run light.yml') || !/actions: write/.test(run), 'the city run does not start light.yml'); bad(+light.match(/timeout-minutes: (\d+)/)?.[1] < 245, 'light.yml is stopped before it can wake'); }
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const d = cityFor({ today: '2026-12-23' }), at = (svg) => [...svg.matchAll(/<rect x="([\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="(16|28)" rx="3"/g)].map((m) => m.slice(1, 5).join()).join(' ');
  let n = 0;
  for (const t of THEMES) {
    if (!hasSky(t.name)) { bad(PHASES.some((p) => atPhase(t, p) !== t), `${t.name} has no lights of its own and should stay as it is`); continue; }
    const looks = PHASES.map((p) => atPhase(t, p));
    bad(new Set(looks.map((q) => q.label)).size !== 4 || new Set(looks.map((q) => q.backdrop)).size !== 4, `${t.name}: four times of day need four names and four paintings`);
    for (const q of looks) {
      const where = `${t.name} at ${q.phase}`, sign = q.features.find((f) => Array.isArray(f) && f[0] === 'signs')?.[1];
      bad(q.name !== t.name || q.buildings.length !== t.buildings.length || q.features.length !== t.features.length, `${where}: only the light may change`);
      bad(!existsSync(new URL(`./art/${q.backdrop}.jpg`, import.meta.url)), `${where}: its painting is missing`);
      bad(q.pill && ratio(q.pill.bg, q.pill.fg) < 4.5, `${where}: the top labels are hard to read`);
      for (const c of sign?.colors || []) bad(ratio(c, sign.bg) < 4.5, `${where}: the ${c} name sign is hard to read`);
      for (const width of [undefined, 420]) {
        const dd = width ? { ...d, city_size: PHONE.buildings } : d, svg = render(q, dd, width ? { width } : {});
        try { checkSvg(where, svg); } catch (e) { bad(true, e.message); }
        bad(at(svg) !== at(render(t, dd, width ? { width } : {})), `${where} ${width || 900}: the name signs moved`);
        bad(/class="stars"/.test(svg) && q.mode === 'light', `${where}: stars in daylight`);
        n++;
      }
    }
  }
  // a day without contributions doesn't darken the sky that follows the clock
  const idle = { ...cityFor({ today: '2026-05-10', count: 0, streak: 0 }), hour: 14 }, pastel = THEMES.find((t) => t.name === 'pastel-day');
  bad(!render(pastel, idle).includes('class="eclipse"') || PHASES.some((p) => render(atPhase(pastel, p), idle).includes('class="eclipse"')), 'the eclipse belongs to the plain themes, not to the time-of-day sky');
  bad(n !== 40, `expected 40 skies, drew ${n}`);
  console.log(`time of day checked: ${n} skies, four lights in five season themes`);
}
const wet = selectThemes({ ...cfg, timezone: 'Asia/Kolkata' }, '2026-07-20').dark, dry = selectThemes({ ...cfg, timezone: 'Europe/Paris' }, '2026-07-20').dark;
if (wet !== 'monsoon' || dry !== 'classic-blue') { fails++; console.error(`FAIL monsoon season: India got ${wet}, Paris got ${dry}`); }
{
  // Every theme can be picked in the workflow and is listed in the docs.
  const yml = readFileSync(new URL('../.github/workflows/gitworld.yml', import.meta.url), 'utf8'), doc = readFileSync(new URL('./README.md', import.meta.url), 'utf8');
  for (const t of THEMES) {
    if (!yml.includes(`          - ${t.name}\n`)) { fails++; console.error(`FAIL ${t.name} is missing from the workflow's theme list`); }
    if (!doc.includes('`' + t.name + '`')) { fails++; console.error(`FAIL ${t.name} is missing from gitworld/README.md`); }
  }
}
{
  // The cards, the badge and the street strip: valid in every theme, no
  // broken values, all text inside, and nothing about private repos.
  const secret = 'top-secret-repo', bad = (what) => { fails++; console.error(`FAIL ${what}`); };
  const days = [cityFor({ today: '2026-12-23' }), cityFor({ today: '2027-07-05', streak: 0, count: 0, tweak: (raw) => { raw.repos[0].name = 'a-very-long-repository-name-that-goes-on-and-on-and-on'; raw.repos[1].language = null; raw.repos[1].commit_days = []; } })];
  let n = 0;
  for (const d of days) {
    d.repos.push({ ...d.repos[0], name: secret, private: true });
    for (const t of THEMES) {
      const all = { week: [weekCard(t, d), 420], badge: [badge(t, d), 0], strip: [streetStrip(t, d), 900] };
      for (const r of d.repos.filter((x) => !x.private)) all['card ' + r.name] = [repoCard(t, r, d), 420];
      for (const [what, [svg, wide]] of Object.entries(all)) {
        n++;
        try { checkSvg(what, svg); } catch (e) { bad(`${t.name} ${what}: ${e.message}`); }
        if (/NaN|undefined|null|0-day streak/.test(svg.replace(/data:[^"]*/g, ''))) bad(`${t.name} ${what}: broken value`);
        if (svg.includes(secret)) bad(`${t.name} ${what} names a private repo`);
        if (what === 'strip') continue;
        const width = wide || +svg.match(/viewBox="0 0 ([\d.]+)/)[1];
        for (const [, x, size, anchor, s] of [...svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map((m) => [0, +(m[1].match(/(?:^| )x="([\d.]+)/) || [])[1], +(m[1].match(/font-size="([\d.]+)/) || [])[1], (m[1].match(/text-anchor="(\w+)/) || [])[1], m[2].replace(/&#?\w+;/g, '&')])) {
          const w = s.length * size * 0.6, end = anchor === 'end' ? x : anchor === 'middle' ? x + w / 2 : x + w;
          if (end > width - 4) bad(`${t.name} ${what}: "${s}" runs off the edge (${Math.round(end)} of ${width})`);
        }
      }
    }
    const map = JSON.stringify(cityMap(d, null, d)); if (map.includes(secret)) bad('city.json names a private repo');
  }
  console.log(`cards, badge and strip checked: ${n}`);
  // The page: every translation keeps the {blanks} of its English line, both
  // languages have the same lines, and each line is really used.
  const win = {}; new Function('window', readFileSync(new URL('./page/words.js', import.meta.url), 'utf8'))(win);
  const { hi, mr } = win.GitWorldWords, page = readFileSync(new URL('../index.html', import.meta.url), 'utf8') + readFileSync(new URL('./page/extras.js', import.meta.url), 'utf8') + readFileSync(new URL('../city.html', import.meta.url), 'utf8') + readFileSync(new URL('./page/anyone.js', import.meta.url), 'utf8') + readFileSync(new URL('./page/city3d.js', import.meta.url), 'utf8') + readFileSync(new URL('./page/film.js', import.meta.url), 'utf8'), blanks = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k of new Set([...Object.keys(hi), ...Object.keys(mr)])) {
    if (!hi[k] || !mr[k]) bad(`page words: "${k}" is missing in ${hi[k] ? 'Marathi' : 'Hindi'}`);
    else if (blanks(hi[k]) !== blanks(k) || blanks(mr[k]) !== blanks(k)) bad(`page words: "${k}" has different blanks`);
    if (!page.includes(k) && !page.includes(k.replace(/'/g, "\\'"))) bad(`page words: "${k}" is not on the page any more`);
  }
  for (const [, k] of page.matchAll(/\bT\('((?:[^'\\]|\\.)+)'/g)) if (!hi[k.replace(/\\'/g, "'")]) bad(`page words: "${k}" has no translation`);
  for (const [, k] of page.matchAll(/\bdata-t(?: [^>]*)?>([^<]+)</g)) if (!hi[k]) bad(`page words: "${k}" has no translation`);
}
// A calm street: the everyday things take turns, half one day and half the
// next, in the picture and in its words; nothing overlaps on either day.
{
  const R55 = await import('./src/render.mjs'), { clashes } = await import('./test.pieces.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const KEYS = { gate: ['pc-gate', 'city gate'], fountain: ['fountain', 'fountain'], newspaper: ['newspaper', 'newspaper'], pets: ['pc-pets', 'the biggest public repo, and'], busstop: ['busstop', 'bus stop'], monument: ['monument', 'monument'], busker: ['busker', 'busker'], bins: ['bins', 'The bins'], mascot: ['pc-mascot', 'the mascot of'] };
  const seen = new Set();
  let shown = 0;
  for (const day of ['2026-12-23', '2026-12-24', '2026-12-31', '2027-01-01', '2027-04-10']) {
    const raw = demoRaw(day); raw.repos.forEach((r, i) => { r.open_issues = 0; r.created_at = `202${5 - (i % 3)}-03-01T00:00:00Z`; });
    for (const r of raw.private || []) r.open_issues = 0;
    const d = derive(raw, { todayISO: day }); d.street = 'calm'; d.new_star_days = null;
    const off = R55.offDuty(d);
    for (const t of THEMES) for (const width of [undefined, 420]) {
      const svg = render(t, d, width ? { width } : {}), say = svg.match(/<title[^>]*>([^<]*)/)?.[1] || '', at = `${t.name} ${width || 900} on ${day}`;
      for (const [k, [cls, w]] of Object.entries(KEYS)) {
        const has = svg.includes(`class="${cls}"`);
        bad(off.has(k) && (has || say.includes(w)), `${k} is off duty but shows in ${at}`);
        if (k === 'newspaper') bad(has !== say.includes(w), `newspaper and its words disagree in ${at}`);
        if (has) { seen.add(k); shown++; }
      }
      for (const [key, what] of clashes(R55.lastLayout)) bad(true, `overlap of ${key} on a calm street in ${at} (${what})`);
    }
    bad(![4, 5].includes(off.size) && !openCount(d), `calm street: ${off.size} off on ${day}`);
    const next = new Date(Date.parse(day) + 864e5).toISOString().slice(0, 10), other = R55.offDuty({ ...d, today: next });
    bad(!openCount(d) && Object.keys(KEYS).some((k) => off.has(k) === other.has(k)), `calm street: they don't take turns after ${day}`);
    bad(R55.offDuty({ ...d, today: day, new_star_days: 2 }).has('newspaper') || R55.offDuty({ ...d, today: next, new_star_days: 2 }).has('newspaper'), 'a new star keeps the newspaper out');
    bad(R55.offDuty({ ...d, street: 'full' }).size, 'a full street shows everyone');
  }
  function openCount(d) { return R55.openIssues(d); }
  bad(seen.size < Object.keys(KEYS).length, `calm street: only ${[...seen]} ever show`);
  console.log(`round 55 checked: a calm street, ${shown} pieces in turns`);
}
// Visitors: whoever starred a repo walks in, one name at a time.
{
  const { guestPlan, shortName, MAX_GUESTS } = await import('./src/guests.mjs'), { stargazersOf, rawAsOf } = await import('./src/data.mjs'), RR = await import('./src/render.mjs');
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  const day = '2026-12-23', raw = demoRaw(day), G = (login, repo, at) => ({ login, repo, at: `2026-12-${at}T10:00:00Z` });
  const city = (stargazers, extra = {}) => ({ ...derive({ ...raw, stargazers }, { todayISO: day, ...extra }), street: 'calm' });
  const five = [G('one', 'web-app', '01'), G('two', raw.username, '02'), G('a-very-long-user-name-indeed', 'ml-notebooks', '03'), G('four', 'gone-repo', '04'), G('five', 'portfolio', '05'), G('six', 'dsa-practice', '06'), G('FIVE', 'web-app', '07'), G(raw.username, 'web-app', '08')];
  // GitHub's answer, a refusal, and odd names
  const nodes = [{ name: 'a', stargazers: { edges: [{ starredAt: '2026-12-01T00:00:00Z', node: { login: 'x-1' } }, { starredAt: '2026-12-01T00:00:00Z', node: { login: '"><b>' } }, null, { starredAt: null, node: null }] } }, null, { name: 'b', stargazers: null }];
  bad(JSON.stringify(stargazersOf({ data: { user: { repositories: { nodes } } } })) !== '[{"login":"x-1","repo":"a","at":"2026-12-01T00:00:00Z"}]', 'visitors: GitHub\'s answer is misread');
  for (const no of [null, {}, { data: null }, { data: { user: { repositories: { nodes: [null, { name: 'a', stargazers: null }] } } } }]) bad(stargazersOf(no) !== null, 'visitors: a refusal is not seen as one');
  bad(stargazersOf({ data: { user: { repositories: { nodes: [{ name: 'a', stargazers: { edges: [] } }] } } } })?.length !== 0, 'visitors: no stars is not a refusal');
  bad(shortName('exactly-14-abc') !== 'exactly-14-abc' || [...shortName('a-very-long-user-name-indeed')].length !== 14, 'visitors: long names are not shortened');
  bad(city(five, { hide: ['portfolio', 'dsa-practice'] }).stargazers.some((g) => ['portfolio', 'dsa-practice'].includes(g.repo)), 'visitors: a hidden repo still has some');
  bad(rawAsOf({ ...raw, stargazers: five }, '2026-12-03').stargazers.length !== 3, 'visitors: they come before they starred');
  let shown = 0;
  for (const t of THEMES) for (const width of [undefined, 420]) {
    const opt = width ? { width } : {}, at = `${t.name} ${width || 900}`, none = render(t, city([]), opt);
    bad(/guest|goldwin/.test(none) || none !== render(t, { ...city([]), stargazers: undefined }, opt), `visitors without stars in ${at}`);
    const svg = render(t, city(five), opt), say = svg.match(/<title[^>]*>([^<]*)/)?.[1] || '', n = (svg.match(/class="guestname"/g) || []).length;
    try { checkSvg(at, svg); } catch (e) { bad(true, e.message); }
    bad(n !== (t.road === false ? 0 : MAX_GUESTS) || say.includes('visitors who starred') !== !!n, `${n} visitors in ${at}, or the words disagree`);
    bad(n && (!/guestname.*?>five</i.test(svg.replace(/\n/g, '')) || svg.includes(`>${raw.username}</text></g><g class="guestname"`)), `visitors: the wrong people in ${at}`);
    // no name covers a repo's name sign or leaves the picture
    const signs = RR.lastLayout.filter((q) => q.kind === 'sign');
    for (const [, x, y, w, h] of svg.matchAll(/class="guestname".*?<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
      shown++;
      bad(+x < 0 || +x + +w > (width || 900), `a visitor's name leaves the picture in ${at}`);
      bad(signs.some((q) => Math.min(q.x1, +x + +w) - Math.max(q.x0, +x) > 0 && Math.min(q.y1, +y + +h) - Math.max(q.y0, +y) > 0), `a visitor's name covers a name sign in ${at}`);
    }
    // one name at a time: their turns never overlap
    const turns = [...svg.matchAll(/@keyframes gn\d\{0%\{opacity:0\}([\d.]+)%\{opacity:0\}.*?([\d.]+)%\{opacity:0\}100%/g)].map((m) => [+m[1], +m[2]]).sort((a, b) => a[0] - b[0]);
    bad(turns.length !== n || turns.some((q, i) => i && q[0] < turns[i - 1][1]), `two visitors' names at once in ${at}`);
  }
  const plan = guestPlan(city(five), [], 900);
  bad(plan.guests.map((g) => g.login).join() !== 'FIVE,six,four,a-very-long-user-name-indeed,two', `visitors: ${plan.guests.map((g) => g.login)}`);
  console.log(`round 57 checked: visitors who starred a repo, ${shown} names`);
}
for (const { code, out, err } of await anyone) {
  if (err) console.error(err.trimEnd());
  console.log(out.trimEnd());
  if (code || !out.includes('round 58 checked')) { fails++; console.error('FAIL the checks of a city for any GitHub user (test.public.mjs)'); }
}
for (const { code, out, err } of await three) {
  if (err) console.error(err.trimEnd());
  console.log(out.trimEnd());
  if (code || !out.includes('3D city checked')) { fails++; console.error('FAIL the checks of the 3D city (test.three.mjs)'); }
}
for (const { code, out, err } of await film) {
  if (err) console.error(err.trimEnd());
  console.log(out.trimEnd());
  if (code || !out.includes('film of the year checked')) { fails++; console.error('FAIL the checks of the film (test.film.mjs)'); }
}
for (const { code, out, err } of await night) {
  if (err) console.error(err.trimEnd());
  console.log(out.trimEnd());
  if (code || !out.includes('Backlund checked')) { fails++; console.error('FAIL the checks of Backlund (test.backlund.mjs)'); }
}
console.log(`auto theme dates checked: ${Object.keys(expect).length}`);
if (fails) { console.error(`${fails} failure(s)`); process.exit(1); }
console.log('all good');
