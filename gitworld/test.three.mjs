// The city in 3D (src/scene3d.mjs, page/city3d.js): the same street as the flat
// picture, nothing private in it, every moving thing for a reason.
// test.mjs runs this beside its own checks; on its own: node gitworld/test.three.mjs
import { readFileSync } from 'node:fs';
import { THEMES } from './src/themes.mjs';
import { atPhase, PHASES } from './src/daynight.mjs';
import { render, PHONE } from './src/render.mjs';
import { cityMap } from './src/summary.mjs';
import { scene, wallColours, rgb, STREET } from './src/scene3d.mjs';
import { WALK, lens, onto, look, setOut, stand, stopAt, facing, shopSign, beyond } from './src/walk3d.mjs';

let fails = 0, n = 0;
const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
const today = '2026-12-23', back = (k) => new Date(Date.parse(today + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
const repo = (name, i, more = {}) => ({ name, private: false, stars: 0, language: 'Python', language_color: '#3572A5', pushed_at: back(i) + 'T08:00:00Z', days_since_push: i, created_at: back(400 + i) + 'T08:00:00Z', size_kb: 500 * (i + 1), day_counts: { [back(i)]: 2, [back(i + 3)]: 7 }, commit_days: [], ...more });
const SECRET = 'top-secret-thing';
const data = {
  username: 'some-one', today, contributions: 300, timezone: 'UTC', followers: 1, stars_received: 0, streak: 2,
  calendar: Array.from({ length: 30 }, (_, i) => ({ date: back(29 - i), count: [0, 1, 3, 6, 12][i % 5] })),
  repos: [repo('alpha', 0), repo('beta', 2, { stars: 150 }), repo('gamma', 5, { created_at: back(6) + 'T08:00:00Z' }), repo('delta', 90)],
  private_towers: [0, 3, 40].map((d, i) => ({ id: 'p' + i, name: SECRET, size_kb: 900 * (i + 1), stars: 500, open_issues: 0, days_since_push: d, day_counts: { [back(0)]: 9 }, created_at: back(3), pushed_at: back(d) })),
};
const map = cityMap(data, null, { ...data, city_size: PHONE.buildings, width: PHONE.width });
const days = new Map(map.buildings.map((b) => [b.name, b.days]));
const wide = { width: 900, buildings: map.buildings, street: map.street };
const small = { width: map.phone.width, buildings: map.phone.buildings.map((b) => (b.private ? b : { ...b, days: days.get(b.name) })), street: map.street };

// ---- What city.json says about the street
const st = map.street;
bad(Object.keys(st).sort().join() !== 'asleep,cars,lamps,train', `3D: the street says more than it should: ${Object.keys(st)}`);
bad(st.lamps.join() !== '4,0,1,2,3,4', `3D: wrong lamps ${st.lamps}`);
bad(st.cars !== 4 || st.asleep, '3D: today has 12 contributions, so 4 cars and nobody asleep');
bad(st.train !== 5, `3D: 5 repos were pushed this week, the train has ${st.train} carriages`);
const quiet = cityMap({ ...data, calendar: data.calendar.map((d) => ({ ...d, count: 0 })), repos: data.repos.map((r) => ({ ...r, days_since_push: 8 })), private_towers: [] }).street;
bad(quiet.cars || quiet.train || quiet.lamps.some(Boolean) || !quiet.asleep, '3D: a quiet week still has traffic or light');
bad(JSON.stringify(map).includes(SECRET), '3D: a private name is in city.json');
for (const b of [...map.buildings, ...map.phone.buildings]) if (b.private) bad(Object.keys(b).some((k) => !['x', 'y', 'w', 'h', 'private'].includes(k)), `3D: a private building says ${Object.keys(b)}`);
bad(!map.buildings.some((b) => b.private) || !map.buildings.some((b) => b.name === 'alpha'), '3D: the test street is not mixed');

// ---- Every theme, both widths, in every light: whole numbers, right places
const looks = THEMES.flatMap((t) => [t, ...PHASES.map((p) => atPhase(t, p)).filter((x) => x !== t)]);
for (const m of [wide, small]) for (const t of looks) {
  const s = scene(m, t, { today, week: 20 }), at = `3D ${t.name} ${m.width}`; n++;
  for (const [k, v] of Object.entries({ solid: s.solid, sheds: s.sheds, cars: s.cars.flatMap((c) => c.v), train: s.train?.v || [] })) bad(!v.length || v.length % 30 || v.some((x) => !Number.isFinite(x)), `${at}: broken shapes in ${k}`);
  bad(s.lines.some((x) => !Number.isFinite(x)) || s.lines.length % 6, `${at}: broken lines`);
  bad(s.towers.length !== m.buildings.length, `${at}: ${s.towers.length} of ${m.buildings.length} buildings`);
  s.towers.forEach((q, i) => {
    const b = m.buildings[i], [x0, y0, z0, x1, y1, z1] = q.box;
    bad(Math.abs(x0 + m.width / 2 - b.x) > 0.11 || Math.abs(x1 - x0 - b.w) > 0.11 || y0 !== 0 || Math.abs(y1 - 3 - b.h) > 0.11, `${at}: building ${i} is not where the flat picture has it`);
    bad(z1 > STREET.path || z0 < STREET.back, `${at}: building ${i} stands on the pavement or off the ground`);
    bad(!!b.private !== (q.name === null) || (b.private && (q.lit.length || q.crane || q.gold)), `${at}: a private building shows something`);
  });
  const got = (name) => s.towers.find((q) => q.name === name);
  if (got('alpha')) bad(got('alpha').lit.map((l) => l.day + l.level).sort().join() !== [back(3) + 4, back(0) + 2].sort().join(), `${at}: alpha's windows are ${JSON.stringify(got('alpha').lit)}`);
  if (got('beta')) bad(!got('beta').gold, `${at}: 150 stars and no gold`);
  if (got('gamma')) bad(!got('gamma').crane, `${at}: a new repo and no crane`);
  if (got('delta')) bad(got('delta').crane || got('delta').gold, `${at}: an old repo has a crane or gold`);
  bad(s.lamps.map((l) => l.level).join() !== st.lamps.join() || s.halos.length !== (s.night ? st.lamps.filter(Boolean).length : 0), `${at}: the lamps don't match the days`);
  bad(s.cars.length !== 4 || s.train?.cars !== 5, `${at}: ${s.cars.length} cars, ${s.train?.cars} carriages`);
  if (s.train) for (let i = 0; i < s.train.v.length; i += 10) if (s.train.v[i + 1] < s.tunnel.y0 || s.train.v[i + 1] > s.tunnel.y1 || s.train.v[i + 2] < s.tunnel.z || s.train.v[i + 2] > STREET.front) { bad(true, `${at}: the train sticks out of its tunnel`); break; }
}
const none = scene({ ...wide, street: { lamps: [0, 0, 0, 0, 0, 0], cars: 0, train: 0 } }, THEMES[0], { today });
bad(none.cars.length || none.train || none.halos.length || none.lamps.length !== 6, '3D: no work, but there is traffic or light');
bad(scene({ width: 900, buildings: [] }, THEMES[0], { today }).towers.length, '3D: an empty street has buildings'); // (and a city.json from before "street" still opens)

// ---- A car: the long end with the headlights goes first, the short end brakes
const lights = (v, test) => { const xs = []; for (let i = 0; i < v.length; i += 10) if (v[i + 9] === 1 && test(v[i + 6], v[i + 7], v[i + 8])) xs.push(v[i]); return xs; };
const s0 = scene(wide, THEMES[0], { today, week: 20 }), sides = [];
for (const c of s0.cars) {
  const front = lights(c.v, (r, g) => g > 0.9), rear = lights(c.v, (r, g) => r > 0.9 && g < 0.3), top = [];
  for (let i = 0; i < c.v.length; i += 10) if (c.v[i + 1] > 12.5) top.push(c.v[i]);
  bad(!front.length || !rear.length || Math.min(...front) < c.len - 1 || Math.max(...rear) > 1, '3D: a car has its lights at the wrong end');
  bad(c.len - Math.max(...top) <= Math.min(...top), '3D: the bonnet is not the long end'); sides.push(c.dir + ':' + c.z);
  bad(c.z - 8 < STREET.road || c.z + 8 > STREET.far, '3D: a car drives on the pavement');
}
bad(new Set(sides).size !== 2, '3D: cars should drive both ways, each on its own side');
bad(Math.min(...lights(s0.train.v, (r, g, b) => r === 1 && g === 1 && b === 1)) < s0.train.len - 2 || Math.max(...lights(s0.train.v, (r, g) => r === 1 && g === 0.25)) > 1, '3D: the train has its lights at the wrong end');

// ---- Someone else's city: only the last push is known, fresher is brighter
const pub = (k) => scene({ width: 900, street: st, buildings: [{ x: 100, y: 80, w: 60, h: 150, name: 'one', stars: 0, pushed: back(k), days: null }] }, THEMES[0], { today }).towers[0].lit.length;
bad(!(pub(0) > pub(20) && pub(20) > pub(300)), `3D: fresher is not brighter (${pub(0)}, ${pub(20)}, ${pub(300)})`);

// ---- The walls take the flat picture's own colours
for (const t of THEMES.slice(0, 6)) { const f = wallColours(render(t, data), wide); bad(f.some((c) => !c || rgb(c).some(Number.isNaN)), `3D ${t.name}: ${f.filter((c) => !c).length} walls not found in the flat picture`); }

// ---- The walk: you can get to every building and read its name there
bad(WALK.z < STREET.far + 9, 'walk: you walk on the road');
let stops = 0;
for (const m of [wide, small]) for (const aspect of [2, 1.5, 0.95, 0.7]) {
  const s = scene(m, THEMES[0], { today, week: 20 }), turn = setOut(aspect), at = `walk ${m.width} ${aspect}`, xs = s.towers.map((t) => stopAt(t, turn));
  bad(xs.some((x, i) => i && x <= xs[i - 1]), `${at}: the stops are out of order`);
  s.towers.forEach((t, i) => {
    stops++; bad(facing(s.towers, xs[i], turn) !== i, `${at}: stop ${i} faces building ${facing(s.towers, xs[i], turn)}`);
    const sign = shopSign(t), [x, y, far] = onto(lens(stand(xs[i], turn), aspect).m, sign);
    bad(!(far > 4 && Math.abs(x) < 0.45 && y < 0.1 && y > -0.75), `${at}: the sign of building ${i} is at ${x.toFixed(2)}, ${y.toFixed(2)}`);
    bad(sign[1] < 11.6 || sign[1] > 15.5 || sign[2] < t.box[5] + 5.5, `${at}: a sign hangs in the awning or the windows`);
  });
}
// whichever way you look: never upside down, under the ground or turned round
for (const yaw of [-9, -1.25, 0, 1.25, 9]) for (const pitch of [-9, -0.3, 0.12, 9]) { const p = stand(0, { ...look({ yaw, pitch, fov: 9 }) }), v = lens(p, 1.4); bad(v.u[1] <= 0 || v.eye[1] < 5 || [...v.m].some((q) => !Number.isFinite(q)) || Math.abs(p.yaw) > 1.25, `walk: a wrong view at ${yaw}, ${pitch}`); }
// the ground that goes on past the city never lies over the street itself
for (const t of looks) {
  const s = scene(wide, t, { today }), v = beyond(s); let over = false;
  for (let i = 0; i < v.length; i += 30) { const mx = (v[i] + v[i + 10] + v[i + 20]) / 3, mz = (v[i + 2] + v[i + 12] + v[i + 22]) / 3; if (Math.abs(mx) < s.wide && mz > STREET.back && mz < STREET.far) over = true; }
  // every spot beside the city has ground at the very bottom, or the sky shows through
  for (const z of [STREET.path, STREET.road - 0.7, STREET.far + 0.7, STREET.front - 1]) {
    let under = false;
    for (let i = 0; i < v.length; i += 60) { const xs = [0, 10, 20, 30, 40, 50].map((k) => v[i + k]), zs = [2, 12, 22, 32, 42, 52].map((k) => v[i + k]); if (v[i + 1] === 0 && Math.max(...xs) > s.wide + 99 && Math.min(...xs) < s.wide + 99 && Math.min(...zs) < z && Math.max(...zs) > z) under = true; }
    bad(!under, `walk ${t.name}: no ground under the street at ${z}`);
  }
  bad(over || !v.length || v.length % 30 || v.some((x) => !Number.isFinite(x)), `walk ${t.name}: the ground is broken or covers the street`);
}

// ---- The page part: from this repo alone, and names go in as plain text
const view = readFileSync(new URL('./page/city3d.js', import.meta.url), 'utf8'), shapes = readFileSync(new URL('./src/scene3d.mjs', import.meta.url), 'utf8') + readFileSync(new URL('./src/walk3d.mjs', import.meta.url), 'utf8');
bad(/https?:\/\//.test(view + shapes), '3D: it loads something from elsewhere');
bad(/\b(document|window|location|process)\b\./.test(shapes), '3D: scene3d.mjs touches the page');
bad(/innerHTML|insertAdjacentHTML/.test(view), '3D: names must go in as text');

console.log(`3D city checked: ${n} streets, ${s0.solid.length / 10} points, ${stops} stops on the walk`);
if (fails) process.exitCode = 1;
