#!/usr/bin/env node
// Checks of Backlund, the realistic street (src/backlund.mjs).
import { backlund, backlundPlan, backlundWords } from './src/backlund.mjs';
import { derive } from './src/derive.mjs';
import { demoRaw } from './src/demo.mjs';
import { checkSvg } from './src/check.mjs';
import { readFileSync } from 'node:fs';

const today = '2026-12-24', day = (k) => new Date(Date.parse(today + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
const NAMES = ['Floating-Timer', 'Everyday-Object-Catalog', 'AWS_Route53_Clone', 'AIFlow', 'guarded-nl2sql'];
let fails = 0;
const bad = (c, m) => { if (c) { fails++; console.error('FAIL ' + m); } };
const repo = (name, commit_days, more = {}) => ({ name, pushed_at: (commit_days?.[0]?.[0] || day(200)) + 'T10:00:00Z', commit_days, stars: 0, size_kb: 10, ...more });
const city = (repos, lamps = [1, 0, 0, 2, 4, 4], extra = {}) => derive({ username: 'me', contributions: 9, calendar: lamps.map((count, k) => ({ date: day(5 - k), count })), repos, private_towers: [], ...extra }, { todayISO: today });
const places = JSON.parse(readFileSync(new URL('./art/backlund/places.json', import.meta.url), 'utf8'));
const windowsOf = (i) => places.wide.windows.filter((w) => w.house === i).length;
// the lit windows only: the dark ones are cut out of the glow in a group of their own
const lit = (svg) => svg.replace(/<g class="shut".*?<\/g><\/g>/g, ''), shut = (svg) => (svg.match(/<g class="shut".*?<\/g><\/g>/g) || []).join('').split('<rect').length - 1;
const inMask = (full, id) => ((svg) => svg.match(new RegExp(`<g filter="url\\(#${id}w\\)">(.*?)</g>`))?.[1].match(/<rect/g) || [])(lit(full)).length;
const draw = (d, what) => [false, true].map((phone) => { const svg = backlund(d, { phone }); try { checkSvg(what, svg); } catch (e) { bad(true, `${what}: ${e.message}`); } return svg; });

// the five shops: counts, windows and lamps say what the data says
{
  const n = [1, 14, 0, 19, 117], d = city(NAMES.map((x, i) => repo(x, n[i] ? [[day(i === 3 ? 12 : 1), n[i]]] : [[day(40), 5]])));
  const plan = backlundPlan(d);
  bad(plan.houses.map((h) => h.name).join() !== NAMES.join(), 'the shops are not in their own houses');
  bad(plan.houses.map((h) => +h.open).join('') !== '11001', `open shops: ${plan.houses.map((h) => +h.open).join('')}`);
  bad(plan.houses.map((h) => h.commits).join() !== n.join(), 'commits in 30 days');
  bad(plan.lamps.map(Number).join('') !== '100111', 'lamps');
  const want = n.map((k, i) => Math.min(k, windowsOf(i))), [wide, phone] = draw(d, 'five shops');
  bad(inMask(wide, 'w') !== want.reduce((a, b) => a + b), `lit windows on a computer: ${inMask(wide, 'w')}, not ${want}`);
  bad(inMask(phone, 'a') !== want[0] + want[1] || inMask(phone, 'b') !== want[2] + want[3] + want[4], 'lit windows on a phone');
  bad((wide.match(/class="f f/g) || []).length !== 4 || (phone.match(/class="f f/g) || []).length !== 4, 'lit lamps');
  for (const s of [wide, phone]) for (const x of NAMES) bad(s.split(`>${x}</text>`).length !== 2, `${x} is not written once`);
  for (const s of [wide, phone]) bad(shut(s) !== 49 - want.reduce((a, b) => a + b), `dark windows: ${shut(s)}`);
  // one more commit adds a light and moves none
  const lights = (k) => new Set([...lit(backlund(city([repo('AIFlow', [[day(1), k]])]))).match(/<g filter="url\(#ww\)">(.*?)<\/g>/)[1].matchAll(/<rect[^>]*>/g)].map((m) => m[0]));
  bad([...lights(2)].some((r) => !lights(3).has(r)), 'a new commit moved a light');
}
// the edges of 7 and 30 days
for (const [k, open, n] of [[0, true, 1], [6, true, 1], [7, false, 1], [29, false, 1], [30, false, 0]]) {
  const h = backlundPlan(city([repo('AIFlow', [[day(k), 1]])])).houses[3];
  bad(h.open !== open || h.commits !== n, `a commit ${k} days ago: open ${h.open}, windows ${h.commits}`);
}
// new, renamed, deleted and too many repos; forks, private and profile repos stay out
{
  const houses = (r, extra) => backlundPlan(city(r, undefined, extra)).houses.map((h) => h?.name || '-').join();
  bad(houses([repo('AIFlow', [[day(1), 1]]), repo('new', [[day(0), 1]])]) !== 'new,-,-,AIFlow,-', 'a new repo takes the first free house');
  bad(houses([...NAMES.map((x, i) => repo(x, [[day(i + 2), 1]])), repo('new', [[day(0), 1]])]) !== 'Floating-Timer,Everyday-Object-Catalog,AWS_Route53_Clone,AIFlow,new', 'the quietest repo makes room');
  bad(houses([repo('a', [[day(1), 1]], { fork: true }), repo('me', [[day(1), 1]], { profile: true }), repo('p', [[day(1), 1]], { private: true })]) !== '-,-,-,-,-', 'forks, private or profile repos got a shop');
  const d = city([repo('AIFlow', [[day(1), 1]])], undefined, { private_towers: [{ id: 'priv-secret', name: 'secret-name', pushed_at: day(0), commit_days: [[day(0), 3]] }] });
  for (const s of [...draw(d, 'private'), backlundWords(d)]) bad(/secret/.test(s), 'a private repo shows up');
}
// strange accounts still draw
draw(derive(demoRaw(today), { todayISO: today }), 'demo');
draw(city([], []), 'empty');
draw(city([repo('<&> "x"', null, { pushed_at: day(2) }), repo('a-very-long-repository-name-that-keeps-going-and-going-on', [[day(1), 2]])]), 'awkward');
bad(backlund(city([])) !== backlund(city([])), 'the same day draws two pictures');
{ // a commit that lights nothing new must not change the file, or the repo's history grows for nothing
  const at = (n) => backlund(city([repo('AIFlow', [[day(1), n]])])); bad(at(40) !== at(41), 'the picture changed though no light did'); bad(at(1) === at(2), 'a new light did not change the picture');
}
if (fails) { console.error(`${fails} Backlund failure(s)`); process.exit(1); }
console.log('Backlund checked');
