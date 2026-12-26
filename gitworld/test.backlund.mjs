#!/usr/bin/env node
// Checks of Backlund, the realistic street (src/backlund.mjs).
import { backlund, backlundPlan, backlundWords } from './src/backlund.mjs';
import { split, rooms } from './src/backlund-split.mjs';
import { derive } from './src/derive.mjs';
import { demoRaw } from './src/demo.mjs';
import { checkSvg } from './src/check.mjs';
import { readFileSync } from 'node:fs';

const today = '2026-12-24', day = (k) => new Date(Date.parse(today + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
const NAMES = ['Floating-Timer', 'Everyday-Object-Catalog', 'AWS_Route53_Clone', 'AIFlow', 'guarded-nl2sql'];
let fails = 0;
const bad = (c, m) => { if (c) { fails++; console.error('FAIL ' + m); } };
let made = 0; const repo = (name, commit_days, more = {}) => ({ name, created_at: `2020-01-01T00:${String(Math.floor(made / 60)).padStart(2, '0')}:${String(made++ % 60).padStart(2, '0')}Z`, pushed_at: (commit_days?.[0]?.[0] || day(200)) + 'T10:00:00Z', commit_days, stars: 0, size_kb: 10, ...more });
const city = (repos, lamps = [1, 0, 0, 2, 4, 4], extra = {}) => derive({ username: 'me', contributions: 9, calendar: lamps.map((count, k) => ({ date: day(5 - k), count })), repos, private_towers: [], ...extra }, { todayISO: today });
const places = JSON.parse(readFileSync(new URL('./art/backlund/places.json', import.meta.url), 'utf8'));
const windowsOf = (i) => places.wide.windows.filter((w) => w.house === i).length;
const panes = (svg, kind) => (svg.match(new RegExp(`<use href="#i-${kind}(-w)?-win"`, 'g')) || []).length;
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
  bad(panes(wide, 'wide') !== want.reduce((a, b) => a + b), `lit windows on a computer: ${panes(wide, 'wide')}, not ${want}`);
  bad(panes(phone, 'a') !== want[0] + want[1] || panes(phone, 'b') !== want[2] + want[3] + want[4], 'lit windows on a phone');
  bad((wide.match(/class="f f/g) || []).length !== 4 || (phone.match(/class="f f/g) || []).length !== 4, 'lit lamps');
  for (const s of [wide, phone]) for (const x of NAMES) bad(s.split(`>${x}</text>`).length !== 2, `${x} is not written once`);
  // one more commit adds a light and moves none
  const lights = (k) => new Set(backlund(city([repo('AIFlow', [[day(1), k]])])).match(/<svg x="[^>]*><use href="#i-wide(-w)?-win"/g) || []);
  bad(lights(3).size !== 3, 'three commits, three lit windows');
  bad([...lights(2)].some((r) => !lights(3).has(r)), 'a new commit moved a light');
}
// the edges of 7 and 30 days
for (const [k, open, n] of [[0, true, 1], [6, true, 1], [7, false, 1], [29, false, 1], [30, false, 0]]) {
  const h = backlundPlan(city([repo('AIFlow', [[day(k), 1]])])).houses[0];
  bad(h.open !== open || h.commits !== n, `a commit ${k} days ago: open ${h.open}, windows ${h.commits}`);
}
// the five newest repos, oldest left and newest right; a new one moves everyone one house to the left; forks, private and profile repos stay out
{
  const made = (name, k, more) => repo(name, [[day(1), 1]], { created_at: day(k) + 'T10:00:00Z', ...more }), five = NAMES.map((x, i) => made(x, 90 - i * 10)), houses = (r) => backlundPlan(city(r)).houses.map((h) => h?.name || '-').join();
  bad(houses([...five].reverse()) !== NAMES.join(), 'the shops do not stand from old to new');
  bad(houses([...five, made('new', 0)]) !== 'Everyday-Object-Catalog,AWS_Route53_Clone,AIFlow,guarded-nl2sql,new', 'a new repo moves everyone one house to the left');
  bad(houses([made('Floating-Timer', 90, { pushed_at: today + 'T11:00:00Z' }), ...five.slice(1), made('new', 0)]).includes('Timer'), 'a push must not bring an old repo back');
  bad(houses(five.slice(1)) !== [...NAMES.slice(1), '-'].join(), 'with four repos the last house is empty');
  bad(houses([repo('a', [[day(1), 1]], { fork: true }), repo('me', [[day(1), 1]], { profile: true }), repo('p', [[day(1), 1]], { private: true })]) !== '-,-,-,-,-', 'forks, private or profile repos got a shop');
  // sign and cocoon go with the repo
  const d6 = city([...five, made('<Zeta>', 0)]), svg = draw(d6, 'six repos')[0], pods = rooms(backlundPlan(d6).houses.map((h) => h?.name));
  bad(!svg.includes('>Z</text>'), 'a new repo has no letter on its sign'); bad(!pods['pods-5'].includes('&lt;Zeta&gt;') || /Floating-Timer/.test(JSON.stringify(pods)), 'the cocoons carry other names than the shops');
}
{
  const d = city([repo('AIFlow', [[day(1), 1]])], undefined, { private_towers: [{ id: 'priv-secret', name: 'secret-name', pushed_at: day(0), commit_days: [[day(0), 3]] }] });
  for (const s of [...draw(d, 'private'), backlundWords(d)]) bad(/secret/.test(s), 'a private repo shows up');
}
// strange accounts still draw
draw(derive(demoRaw(today), { todayISO: today }), 'demo');
draw(city([], []), 'empty');
draw(city([repo('<&> "x"', null, { pushed_at: day(2) }), repo('a-very-long-repository-name-that-keeps-going-and-going-on', [[day(1), 2]])]), 'awkward');
bad(backlund(city([])) !== backlund(city([])), 'the same day draws two pictures');
// a whole year, busy and quiet, on both screens: nothing that makes a browser work hard, no idea fails, not too big, never a private name
{
  const warn = console.warn; let left = ''; console.warn = (m) => (left ||= m);
  const heavy = /<filter|filter[:=]|mask="|mix-blend-mode|<pattern|<script|<foreignObject|https?:\/\/(?!www\.w3\.org)/;
  for (let k = 0; k < 366; k += 13) {
    const now = new Date(Date.parse(today + 'T12:00:00Z') + k * 864e5).toISOString().slice(0, 10), at = (q) => new Date(Date.parse(now + 'T12:00:00Z') - q * 864e5).toISOString().slice(0, 10), busy = k % 2;
    const repos = NAMES.map((x, i) => ({ name: x, pushed_at: at(i * 3 + (busy ? 0 : 9)) + 'T10:00:00Z', created_at: at(300 - i * 50) + 'T10:00:00Z', commit_days: Array.from({ length: 20 }, (_, q) => [at(i * 3 + q * 2 + (busy ? 0 : 9)), 1 + (q % 4)]), stars: i * 7, size_kb: 900 * i, language: ['JavaScript', 'Python', 'TypeScript', 'Rust', 'CSS'][i], open_issues: i, open_prs: busy, ci: ['pass', 'fail', 'running', null, 'pass'][i], last_release_at: busy ? at(2) + 'T10:00:00Z' : null, closed_at: [at(1) + 'T10:00:00Z'] }));
    const d = derive({ username: 'me', joined: '2023-05-01T00:00:00Z', followers: 30, contributions: 400, calendar: Array.from({ length: 366 }, (_, q) => ({ date: at(365 - q), count: q > 356 && !busy ? 0 : (q * 7) % 5 })), repos, private_towers: [{ id: 'priv-secret', name: 'secret-name', pushed_at: at(0) + 'T10:00:00Z', commit_days: [[at(0), 3]] }] }, { todayISO: now });
    for (const s of draw(d, now)) { const h = s.replace(/base64,[A-Za-z0-9+/=]+/g, '').match(heavy); bad(h, `${now}: ${h?.[0]} makes the picture heavy`); bad(s.length > 1e6, `${now}: ${Math.round(s.length / 1024)} KB`); bad(/secret/.test(s), `${now}: a private repo shows up`); bad(/NaN|undefined|Infinity/.test(s.replace(/base64,[A-Za-z0-9+/=]+/g, '')), `${now}: a broken number`); }
  }
  console.warn = warn; bad(left, left);
}
// the three pieces around the castle: summer and winter, both screens; whole, small, and every picture a piece asks for is in it
for (const now of ['2026-12-24', '2026-06-10']) {
  const d = derive({ username: 'me', contributions: 9, calendar: [{ date: now, count: 3 }], repos: NAMES.map((x) => ({ name: x, pushed_at: now + 'T10:00:00Z', commit_days: [[now, 9]], stars: 0, size_kb: 10 })), private_towers: [] }, { todayISO: now });
  for (const phone of [false, true]) {
    const p = split(backlund(d, { phone }), { phone }); bad(!p, `${now}: the street can't be cut (phone: ${phone})`); let sum = 0;
    for (const [k, s] of Object.entries(p || {})) { sum += s.length; try { checkSvg(k, s); } catch (e) { bad(true, e.message); } const ids = new Set([...s.matchAll(/ id="([\w-]+)"/g)].map((m) => m[1])), gone = [...s.matchAll(/(?:href="|url\()#([\w-]+)/g)].find((m) => !ids.has(m[1])); bad(gone, `${now} ${k}: ${gone?.[1]} is missing`); bad(/<filter|mask="/.test(s), `${k} is heavy`); }
    bad(sum > 1.25e6, `${now}: the pieces weigh ${Math.round(sum / 1024)} KB`);
  }
}
// the same street in the light of each hour: another picture, no moon by day, the castle of that hour, nothing missing, and the night stays the night
{
  const { HOURS, SKY } = await import('./src/backlund.mjs'), heavy = /<filter|filter[:=]|mask="|mix-blend-mode|<pattern|<script|<foreignObject|https?:\/\/(?!www\.w3\.org)/, words = new Set();
  for (const [now, busy] of [['2026-12-24', 1], ['2027-01-20', 0], ['2027-04-10', 1], ['2026-07-10', 0], ['2026-10-20', 1]]) {
    const at = (q) => new Date(Date.parse(now + 'T12:00:00Z') - q * 864e5).toISOString().slice(0, 10);
    const d = derive({ username: 'me', contributions: 90, followers: 12, joined: '2023-05-01T00:00:00Z', calendar: Array.from({ length: 200 }, (_, q) => ({ date: at(199 - q), count: q === 199 && !busy ? 0 : (q * 7) % 5 })), repos: NAMES.map((x, i) => ({ name: x, pushed_at: at(i) + 'T10:00:00Z', commit_days: [[at(i), 9]], stars: i, size_kb: 10 })), private_towers: [{ id: 'priv-secret', name: 'secret-name', pushed_at: at(0) + 'T10:00:00Z', commit_days: [[at(0), 3]] }] }, { todayISO: now });
    for (const phone of [false, true]) {
      const was = backlund(d, { phone }), seen = new Set();
      for (const [phase, hour] of Object.entries(HOURS)) {
        const svg = backlund(d, { phone, phase }), p = split(svg, { phone, hour }), say = `${now} ${phase}${phone ? ' (phone)' : ''}`; bad(!p, `${say}: the street can't be cut`); let sum = 0; words.add(backlundWords(d, phase)); bad(!SKY[phase], `no words for the sky at ${phase}`);
        bad((phase === 'night') !== svg.includes('id="i-moon"'), `${say}: the moon`);
        for (const [k, s] of Object.entries(p || {})) { sum += s.length; seen.add(s); try { checkSvg(k, s); } catch (e) { bad(true, e.message); } const t = s.replace(/base64,[A-Za-z0-9+/=]+/g, ''), ids = new Set([...t.matchAll(/ id="([\w-]+)"/g)].map((m) => m[1])), gone = [...t.matchAll(/(?:href="|url\()#([\w-]+)/g)].find((m) => !ids.has(m[1])); bad(gone, `${say} ${k}: ${gone?.[1]} is missing`); bad(heavy.test(t), `${say} ${k} is heavy`); bad(/NaN|undefined|Infinity|secret/.test(t), `${say} ${k}: a hole or a private name`); }
        bad(sum > 1.5e6, `${say}: the pieces weigh ${Math.round(sum / 1024)} KB`); const castle = p?.castle.match(/animation:cf[^>]*><image href="([^"]{400})/)?.[1]; bad(!castle || seen.has(castle), `${say}: the castle of this hour`); seen.add(castle);
      }
      bad(seen.size !== 16, `${now}: two hours look the same`); bad(backlund(d, { phone }) !== was, `${now}: the night changed after a day was drawn`);
    }
  }
  // stars, fireworks and the full moon walk wait for the night; the other guests come at any hour, as many as at night
  const { draw } = await import('./src/backlund/city.mjs'), { NIGHT_ONLY } = await import('./src/backlund/choice.mjs'); bad(NIGHT_ONLY.size < 10, 'the night guests');
  for (let q = 0; q < 365; q += 26) {
    const now = new Date(Date.parse('2026-12-26T12:00:00Z') + q * 864e5).toISOString().slice(0, 10), at = (k) => new Date(Date.parse(now + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
    const d = derive({ username: 'me', contributions: 900, followers: 30, joined: '2023-05-01T00:00:00Z', calendar: Array.from({ length: 365 }, (_, k) => ({ date: at(364 - k), count: (k * 7) % 5 })), repos: NAMES.map((x, i) => ({ name: x, pushed_at: at(i % 2) + 'T10:00:00Z', commit_days: [[at(i), 9], [at(i + 1), 2]], stars: 2 * i, size_kb: 10 })), private_towers: [] }, { todayISO: now });
    for (const phone of [false, true]) { const lists = ['night', 'morning', 'afternoon', 'evening'].map((phase) => draw(d, { phone, live: true, phase }).list); bad(lists.slice(1).some((l) => l.some((k) => NIGHT_ONLY.has(+k))), `${now}: a night guest by day`); bad(new Set(lists.map((l) => l.length)).size > 1, `${now}: fewer guests in one light (${lists.map((l) => l.length)})`); }
  }
  bad(words.size < 8, 'the words do not follow the hour'); bad(backlundWords(city([])) !== backlundWords(city([]), null), 'without an hour it is night');
}
for (const [k, s] of Object.entries(rooms())) checkSvg(k, s);
// the page behind the picture: only public names, code that parses, and every picture it asks for is there
{
  const { backlundPage } = await import('./src/backlund-page.mjs'), { cityMap } = await import('./src/summary.mjs'), { existsSync, readFileSync } = await import('node:fs'), at = (f) => new URL('../backlund/' + f, import.meta.url);
  const d = city([...NAMES.map((n, i) => repo(n, [[day(i), 2]])), repo('a-fork', [[day(0), 3]], { fork: true })], undefined, { private_towers: [{ id: 'priv-secret', name: 'secret-name', pushed_at: day(0) + 'T10:00:00Z', commit_days: [[day(0), 3]] }] });
  const { html, files } = backlundPage(d, { map: cityMap(d, null, null, null), svg: '../x.svg', site: 'https://me.github.io/me/backlund/', version: '1' }), all = html + Object.values(files).join('');
  bad(/secret|a-fork/.test(all), 'the page names a private repo or a fork'); bad(!NAMES.every((n) => html.includes(n)), 'the page knows every shop'); bad(/undefined|NaN/.test(all), 'the page has a hole in its facts');
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(m[1]);
  const app = readFileSync(at('app.js'), 'utf8'); new Function(app);
  for (const [, f] of app.matchAll(/"(art\/[\w-]+\.(?:webp|svg))"/g)) bad(!existsSync(at(f)), 'missing ' + f);
}
if (fails) { console.error(`${fails} Backlund failure(s)`); process.exit(1); }
console.log('Backlund checked');
