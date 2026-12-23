// Round 58: a city for any GitHub user (city.html), from public data only.
// test.mjs runs this beside its own checks; on its own: node gitworld/test.public.mjs
import { readFileSync } from 'node:fs';
import { THEMES } from './src/themes.mjs';
import * as RR from './src/render.mjs';
import { checkSvg } from './src/check.mjs';
import { clashes } from './test.pieces.mjs';

const { render, PUBLIC_OFF } = RR;
let fails = 0;
const { publicCity, publicRaw, isUsername } = await import('./src/public.mjs');
const { cityMap } = await import('./src/summary.mjs');
const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
const user = { login: 'some-one', created_at: '2015-03-01T00:00:00Z', followers: 9, public_repos: 130 };
const at = (day, k) => new Date(Date.parse(day + 'T06:00:00Z') - k * 864e5).toISOString();
const repos = (day) => ['some-one', 'alpha', 'beta-with-a-long-name', 'gamma', 'delta', 'eps', 'zeta', 'eta'].map((name, i) => ({ name, full_name: 'some-one/' + name, fork: i === 6, private: false, stargazers_count: [0, 3, 250, 0, 12, 1, 0, 7][i], size: 300 * i, pushed_at: at(day, [0, 0, 1, 5, 40, 200, 500, 95][i]), created_at: at(day, 900 - i * 120), language: ['HTML', 'Rust', 'COBOL', null, 'Python', 'Go', 'C', 'TypeScript'][i], archived: i === 5, homepage: i === 1 ? 'https://x.example' : 'javascript:x' }));
const ev = (type, day, k, payload = {}, repo = 'some-one/alpha') => ({ type, created_at: at(day, k), repo: { name: repo }, payload });
const events = (day) => [...Array.from({ length: 12 }, () => ev('PushEvent', day, 0)), ev('ReleaseEvent', day, 1, { action: 'published', release: { tag_name: 'v2.1' } }), ev('IssuesEvent', day, 2, { action: 'opened' }), ev('IssuesEvent', day, 2, { action: 'closed' }), ev('WatchEvent', day, 3), ev('CreateEvent', day, 4, { ref_type: 'branch' }), ...Array.from({ length: 9 }, (_, i) => ev('PushEvent', day, i))];
// what is read, and how far back it can speak
const d0 = '2026-12-23', raw = (e, more) => publicRaw({ user, repos: [...repos(d0), { ...repos(d0)[1], name: 'secret', private: true }], events: e, more }, { todayISO: d0, timezone: 'UTC' });
const full = raw(events(d0));
bad(full.repos.some((r) => r.name === 'secret'), 'public city: a private repo got in');
bad(full.calendar.length !== 30 || full.calendar.at(-1).count !== 13 || full.calendar.at(-3).count !== 2 || full.calendar.at(-4).count !== 1, 'public city: public actions are miscounted');
bad(raw(events(d0), true).calendar.length !== 9, 'public city: it speaks of days it did not read');
bad(raw(null).calendar.length !== 0, 'public city: unread activity is not a quiet month');
bad(full.repos.find((r) => r.name === 'alpha').last_release_tag !== 'v2.1' || full.repos.some((r) => r.open_issues != null || r.commit_days) || full.repos[2].site, 'public city: repo details are wrong');
for (const [n, ok] of [['octocat', 1], ['a-b-c', 1], ['-a', 0], ['a-', 0], ['a--b', 0], ['a/b', 0], ['<b>', 0], ['', 0], ['a'.repeat(39), 1], ['a'.repeat(40), 0]]) bad(isUsername(n) !== !!ok, `public city: "${n}" as a username`);
// no picture claims what a visitor can't know
const never = [...PUBLIC_OFF.filter((k) => !['hills', 'heatmap', 'contribLegend'].includes(k)).map((k) => `class="pc-${k}"`), 'class="hills"', 'class="heatmap', 'class="blimp"', 'class="meter"', 'class="town"', 'class="lighthouse"', 'class="newspaper"', 'class="bins"', 'class="monument"', 'class="busker"', 'class="goal"', 'class="morningfog"', 'class="drizzle"', 'class="guest'];
let n = 0;
const cases = [['2026-12-23', 'busy'], ['2026-12-31', 'busy'], ['2027-01-03', 'quiet'], ['2026-10-29', 'unread'], ['2026-07-04', 'empty'], ['2026-12-24', 'rushed'], ['2026-11-02', 'long']];
for (const [day, kind] of cases) {
  const now = new Date(day + 'T08:00:00Z');
  const d = publicCity({ user: kind === 'empty' ? { ...user, public_repos: 0 } : kind === 'long' ? { ...user, login: 'a-very-long-username-with-39-characters' } : user, repos: kind === 'empty' ? [] : repos(day), events: kind === 'rushed' ? events(day).filter((e) => Date.parse(e.created_at) > Date.parse(day) - 864e5) : kind === 'busy' || kind === 'long' ? events(day) : kind === 'unread' ? null : [], more: kind === 'rushed' }, { now, timezone: 'Asia/Kolkata' });
  const phone = { ...d, city_size: RR.PHONE.buildings, width: 420 };
  for (const t of THEMES) for (const [data, opt] of [[d, {}], [phone, { width: 420 }]]) {
    n++;
    const where = `${t.name} ${opt.width || 900} on a ${kind} ${day}`;
    let svg;
    try { svg = render(t, data, opt); checkSvg(where, svg); } catch (e) { bad(true, `public city: ${where}: ${e.message}`); continue; }
    for (const [key, what] of clashes(RR.lastLayout)) bad(true, `public city: overlap of ${key} in ${where} (${what})`);
    if (kind === 'rushed' && t.road !== false) bad(!svg.includes('url(#lampglow)'), `public city: today's lamp is dark in ${where}`);
    const title = svg.match(/<title[^>]*>([^<]*)/)?.[1] || '', seen = svg.replace(/<style[\s\S]*?<\/style>|<title[\s\S]*?<\/title>/g, '').match(/<(?:text|tspan)[^>]*>[^<]*/g)?.map((x) => x.replace(/.*>/, '')).join('|') || '';
    bad(/contribution|streak|\d+d\b|climb|doubloon|undefined|\?/i.test(seen.replace(/misses you\|\d+ days/g, '')), `public city: words it can't know in ${where}: ${seen.match(/[^|]*(?:contribution|streak|\d+d\b|climb|doubloon|undefined|\?)[^|]*/i)?.[0]}`);
    bad(!seen.includes(kind === 'empty' ? '0 public repos' : '130 public repos'), `public city: it doesn't say public repos in ${where}`);
    bad(!title.includes('Private repositories and yearly contributions are not included.') || /streak|in the last year|open issue/.test(title), `public city: its description is wrong in ${where}`);
    const wrong = never.find((k) => svg.includes(k));
    bad(wrong, `public city: ${wrong} in ${where}`);
    if (kind === 'quiet') bad(/opacity="0.5"[^>]*class="tw"|class="watchman"/.test(svg), `public city: it sleeps though nobody knows in ${where}`);
  }
  if (kind === 'rushed') bad(d.covered !== 2, `public city: it read 2 days but says ${d.covered}`);
  if (kind === 'long') bad(d.username.length !== 39, 'public city: the long name is not 39 long');
  const map = cityMap(d, null, phone);
  bad(map.buildings.some((b) => b.private) || (kind !== 'empty') !== map.buildings.length > 0, `public city: the map is wrong on a ${kind} ${day}`);
}
// everything city.html loads runs without Node
const seenFiles = new Set(), walk = (url) => {
  if (seenFiles.has(url.href)) return;
  seenFiles.add(url.href);
  const code = readFileSync(url, 'utf8');
  bad(/^\s*(?:import|export)[^;]*from 'node:/m.test(code), `${url.pathname.split('/').pop()} needs Node, but city.html loads it`);
  for (const [, f] of code.matchAll(/^(?:import|export)[^;]*from '(\.[^']+)'/gm)) walk(new URL(f, url));
};
walk(new URL('./page/anyone.js', import.meta.url));
bad(seenFiles.size < 10, `city.html: only ${seenFiles.size} files found`);
// the set-up: a stranger's repo gets the code, a config and the picture, once
const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), { spawnSync } = await import('node:child_process');
const yml = readFileSync(new URL('./page/starter.yml', import.meta.url), 'utf8'), dir = mkdtempSync(join(tmpdir(), 'gitworld-new-'));
bad(!yml.includes('"__THEME__"') || !yml.includes('"__TIMEZONE__"') || encodeURIComponent(yml).length > 6000, 'starter: the file for others is wrong or too long for a link');
const run = (cwd, args, env = {}) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_REPOSITORY_OWNER: 'some-one', GITHUB_REPOSITORY: 'some-one/some-one', ...env } });
const setup = new URL('./setup.mjs', import.meta.url).pathname, read = (f) => readFileSync(join(dir, f), 'utf8');
writeFileSync(join(dir, 'README.md'), '# Hello\n');
const first = run(dir, [setup, dir], { START_THEME: 'noir', TIMEZONE: 'Europe/Paris' });
bad(first.status !== 0, 'starter: ' + first.stderr);
const cfg2 = JSON.parse(read('gitworld.config.json')), top = read('README.md');
bad(cfg2.username !== 'some-one' || cfg2.theme !== 'noir' || cfg2.auto.seasons || cfg2.timezone !== 'Europe/Paris', 'starter: the config is wrong');
bad(!top.endsWith('\n\n# Hello\n') || !top.includes('city.html#user=some-one'), 'starter: the README lost something');
bad(/og:(title|url|image|description)" content="[^"]/.test(read('index.html').replace(/og:image:[^>]*>/g, '')), "starter: the page keeps someone else's link preview");
bad(run(dir, ['gitworld/setup.mjs', '--theme', 'seasons']).status !== 0 || !JSON.parse(read('gitworld.config.json')).auto.seasons || run(dir, ['gitworld/setup.mjs', '--theme', 'nope']).status === 0, 'starter: changing the theme');
const drawn = run(dir, ['gitworld/generate.mjs', '--demo', '--date', '2026-12-23']);
bad(drawn.status !== 0 || !/live\/gitworld-dark-[0-9a-f]{10}\.svg/.test(read('README.md')), 'starter: the first drawing failed: ' + drawn.stderr);
run(dir, [setup, dir]);
bad(read('README.md').match(/<picture>/g).length !== 1 || !JSON.parse(read('gitworld.config.json')).auto.seasons, 'starter: a second run changed something');
rmSync(dir, { recursive: true, force: true }); // (the temporary folder made above)
console.log(`round 58 checked: a city for anyone, ${n} pictures, ${seenFiles.size} files, set-up`);
if (fails) process.exitCode = 1;
