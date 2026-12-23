// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Scene renderer: turns (theme, data) into one standalone animated SVG.
import { E, anim, pick, rng, hash, textW, twinkle, clamp, esc, r1, view, sx, TOP, HEIGHT } from './svg.mjs';
import { FEATURES, GROUNDS, SIGN, roofTaken, CRANE_SLOT, heatParts, billboardSpot } from './features.mjs';
import { backdrop } from './backdrops.mjs';
import { PIECES } from './pieces.mjs';
import { guestPlan, sayGuests, goldWindows, drawGuests, drawGuestNames } from './guests.mjs';

export const H = HEIGHT, GY = 210;
let W = 900; // the picture's width while render() runs (see view in svg.mjs)
// Where each placed piece landed (its kind and box), kept from the last
// render for the overlap check in the tests: pieces placed in free space
// must never cover one another.
export let lastLayout = [];
const mark = (ctx, kind, x0, y0, x1, y1) => (ctx.placed ||= []).push({ kind, x0: r1(x0), y0: r1(y0), x1: r1(x1), y1: r1(y1) });
let GOAL_ON = false; // whether this render has a weekly goal board (pavement spots keep clear of it)
// The phone version: narrower, with fewer buildings, so the city and its
// signs stay big enough to read on a phone screen.
export const PHONE = { width: 420, buildings: 6 };
const EVENTS = ['tram', 'subway', 'kaiju', 'dragon', 'crane', 'heatmap', 'ivy'];

// Blend two hex colours: t = 0 gives a, t = 1 gives b.
function mixHex(a, b, t) {
  const rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const [x, y] = [rgb(a), rgb(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

const CSS = `
@media (prefers-reduced-motion:reduce){*{animation-play-state:paused!important}[style*="neon"]{animation:none!important}}
#still:target *{animation-play-state:paused!important}
#still:target [style*="neon"]{animation:none!important}
.fb{transform-box:fill-box;transform-origin:center}
.tw{animation:tw 3s ease-in-out infinite}
@keyframes tw{50%{opacity:.2}}
@keyframes neon{0%,46%,54%,100%{opacity:1}48%{opacity:.35}50%{opacity:.9}52%{opacity:.4}}
@keyframes carL{from{transform:translateX(-80px)}to{transform:translateX(980px)}}
@keyframes carR{from{transform:translateX(980px)}to{transform:translateX(-80px)}}
@keyframes leg{from{transform:rotate(-25deg)}to{transform:rotate(25deg)}}
@keyframes vane{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}
@keyframes nap{50%{transform:scaleY(1.09)}}
@keyframes bob{50%{transform:translateY(-3px)}}
@keyframes step{50%{transform:translateY(-1.2px)}}
@keyframes arm{from{transform:rotate(-34deg)}to{transform:rotate(34deg)}}
@keyframes knee{0%{transform:rotate(0)}60%{transform:rotate(8deg)}100%{transform:rotate(42deg)}}
@keyframes paraA{from{transform:translateX(-5px) scale(1.025)}to{transform:translateX(5px) scale(1.025)}}
@keyframes paraB{from{transform:translateX(8px) scale(1.03)}to{transform:translateX(-8px) scale(1.03)}}
@keyframes peck{0%,78%,100%{transform:rotate(0)}84%{transform:rotate(28deg)}90%{transform:rotate(0)}94%{transform:rotate(22deg)}}
@keyframes wag{from{transform:rotate(-30deg)}to{transform:rotate(20deg)}}
@keyframes wave{0%,100%{transform:skewY(0) scaleX(1)}25%{transform:skewY(7deg) scaleX(.92)}50%{transform:skewY(-2deg) scaleX(1)}75%{transform:skewY(-6deg) scaleX(.95)}}
@keyframes drift{from{transform:translateX(-260px)}to{transform:translateX(1160px)}}
@keyframes rain{from{transform:translate(0,0)}to{transform:translate(-72px,360px)}}
@keyframes ripple{0%{transform:scale(.15);opacity:0}8%{opacity:1}100%{transform:scale(1.5);opacity:0}}
@keyframes crown{0%{transform:scaleY(.2);opacity:0}6%{opacity:1}22%{transform:scaleY(1);opacity:0}100%{opacity:0}}
@keyframes flash{0%,86%,100%{opacity:0}87%{opacity:.32}88%{opacity:.04}89.5%{opacity:.24}92%{opacity:0}}
@keyframes wob{from{transform:translateX(-1.5px)}to{transform:translateX(1.5px)}}
@keyframes snow{from{transform:translate(0,-10px)}to{transform:translate(24px,350px)}}
@keyframes drop{from{transform:translate(0,-10px) rotate(0deg)}to{transform:translate(-86px,350px) rotate(640deg)}}
@keyframes crain{from{transform:translateY(0)}to{transform:translateY(500px)}}
@keyframes rise{from{transform:translateY(0);opacity:.9}to{transform:translateY(-220px);opacity:0}}
@keyframes burst{0%{transform:scale(.1);opacity:0}10%{opacity:1}60%{opacity:1}100%{transform:scale(1);opacity:0}}
@keyframes flick{50%{transform:scaleY(.7);opacity:.75}}
@keyframes shoot{0%,85%{transform:translate(0,0);opacity:0}87%{opacity:1}100%{transform:translate(-240px,100px);opacity:0}}
@keyframes grid{to{transform:translateY(12px)}}
@keyframes puff{0%{transform:translate(0,0) scale(.5);opacity:.8}100%{transform:translate(-14px,-30px) scale(1.6);opacity:0}}
@keyframes coin{0%,70%{transform:translateY(0);opacity:0}75%{opacity:1}100%{transform:translateY(-22px);opacity:0}}
@keyframes launch{0%,45%{transform:translateY(0)}100%{transform:translateY(-360px)}}
@keyframes flame{50%{transform:scaleY(1.5)}}
@keyframes sway{50%{transform:rotate(7deg)}}
@keyframes ray{50%{opacity:.02}}
@keyframes flap{50%{transform:scaleY(.35)}}
@keyframes sweep{from{transform:rotate(-24deg)}to{transform:rotate(24deg)}}
@keyframes auro{from{transform:translateX(-20px) skewX(6deg)}to{transform:translateX(30px) skewX(-8deg)}}
@keyframes fogm{from{transform:translateX(-120px)}to{transform:translateX(160px)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes tram{from{transform:translateX(920px)}to{transform:translateX(-200px)}}
@keyframes steam{0%{transform:translate(0,0) scale(.6);opacity:.75}100%{transform:translate(1.5px,-7px) scale(1.5);opacity:0}}
@keyframes stomp{from{transform:translateX(-10px)}to{transform:translateX(10px)}}
@keyframes spray{0%,100%{transform:scaleY(.88)}50%{transform:scaleY(1.06)}}
@keyframes note{0%{transform:translate(0,0);opacity:0}15%{opacity:1}100%{transform:translate(4px,-12px);opacity:0}}
@keyframes kite{0%,100%{transform:rotate(0)}50%{transform:rotate(-5deg)}}
@keyframes strum{50%{transform:rotate(-14deg)}}
`;

const DEFAULTS = {
  mode: 'dark',
  stars: null,
  dwin: null,
  lit: 0.4,
  roof: null,
  smallRoof: 'tri',
  domeColor: null,
  topDome: null,
  outline: null,
  antenna: '#8b949e',
  beacon: '#ff5c5c',
  windowSize: 3.5,
  windowGap: 7,
  windowMode: 'palette',
  crisp: false,
  road: true,
  lane: '#ffffff',
  lamp: '#ffe08a',
  lampPole: null,
  hero: '#f0f6fc',
  heroStyle: 'walker',
  monster: '#da3633',
  monsterStyle: 'blob',
  features: [],
  left: "{user}'s gitworld · {contributions} contributions",
  right: '{streak}d streak',
};
const REQUIRED = ['name', 'label', 'sky', 'far', 'buildings', 'win', 'ground', 'pill'];

export function resolveTheme(theme) {
  const t = { ...DEFAULTS, ...theme };
  const missing = REQUIRED.filter((k) => t[k] === undefined || t[k] === null);
  if (missing.length) throw new Error(`theme "${t.name}" is missing: ${missing.join(', ')}`);
  if (!Array.isArray(t.sky) || !t.sky.length) throw new Error(`theme "${t.name}": sky must be a non-empty array`);
  if (!Array.isArray(t.win) || !t.win.length) throw new Error(`theme "${t.name}": win must be a non-empty array`);
  if (!GROUNDS[t.ground.type]) throw new Error(`theme "${t.name}": unknown ground type "${t.ground.type}"`);
  for (const f of t.features) {
    const name = Array.isArray(f) ? f[0] : f;
    if (!FEATURES[name]) throw new Error(`theme "${t.name}": unknown feature "${name}"`);
  }
  return t;
}

const repoScore = (r) => Math.log2(1 + (r.stars || 0) * 4 + (r.commits || 0) + (r.size_kb || 0) / 200);

// One tower for each of your most recently pushed repos (public with a name
// sign, private and your profile repo without): a rolling window of
// CITY_SIZE buildings, so the street never gets cramped as you add repos.
// The top label still counts all of your repos. Towers stand left to right
// in the order the repos were created (oldest left), and a tower's height
// comes from that repo's own size and stars.
export const CITY_SIZE = 14;
export const MAX_TOWERS = 60; // more than this can't fit in 900px
// The bot pushes to your profile repo every hour, so its push date says
// nothing about your work: it only gets a building when there is room left.
const pushedAt = (r) => {
  const t = Date.parse(r.pushed_at);
  return r.profile || Number.isNaN(t) ? -Infinity : t;
};
export function layoutCity(data) {
  const size = clamp(Math.round(Number(data.city_size) || CITY_SIZE), 1, MAX_TOWERS);
  const towers = [
    ...(data.repos || []).map((r) => ({ key: 'pub:' + r.name, repo: r })),
    ...(data.private_towers || []).map((p) => ({ key: 'priv:' + p.id, repo: { name: p.id, private: true, size_kb: p.size_kb, stars: p.stars, open_issues: p.open_issues, days_since_push: p.days_since_push, day_counts: p.day_counts, created_at: p.created_at, pushed_at: p.pushed_at, ci: p.ci ?? null, total_commits: p.total_commits ?? null } })),
  ];
  // Newest push first; ties go to the bigger repo, then a fixed order.
  // (repos on your "pin" list always get one)
  const pins = new Set((data.pin || []).map((n) => String(n).toLowerCase())), pinned = (r) => (pins.has(String(r.name).toLowerCase()) ? 1 : 0);
  const shown = towers.sort((a, b) => pinned(b.repo) - pinned(a.repo) || pushedAt(b.repo) - pushedAt(a.repo) || repoScore(b.repo) - repoScore(a.repo) || hash('pick:' + a.key) - hash('pick:' + b.key)).slice(0, size)
    // Left to right in the order you created the repos: oldest on the left,
    // newest on the right, so a new repo always appears at the right end.
    // (Repos without a known date go last, in a fixed order.)
    .sort((a, b) => {
      const ta = Date.parse(a.repo.created_at), tb = Date.parse(b.repo.created_at);
      const ka = Number.isNaN(ta) ? Infinity : ta, kb = Number.isNaN(tb) ? Infinity : tb;
      return ka - kb || hash('tower:' + a.key) - hash('tower:' + b.key);
    });
  if (!shown.length) return [];
  // Each tower's width comes from its own hash, so adding or removing a repo
  // only nudges the spacing and never reorders the skyline.
  const frac = (key) => (hash(key + ':' + data.username) % 1000) / 1000;
  const span = (data.width || 900) - 24, gap = shown.length > 40 ? 2 : 4, avail = span - gap * (shown.length - 1);
  const weights = shown.map((it) => 0.8 + frac('w:' + it.key) * 0.4);
  const unit = Math.min(avail / weights.reduce((s, w) => s + w, 0), 80);
  const used = weights.reduce((s, w) => s + w * unit, 0) + gap * (shown.length - 1);
  let x = 12 + (span - used) / 2;
  // The phone city's towers are a little shorter, leaving room above the
  // tallest one for a two-line name sign under the top labels.
  const [lo, rise] = span < 876 ? [74, 86] : [86, 104];
  const slots = shown.map((it, i) => {
    const w = weights[i] * unit;
    const s = { x, w, h: lo + rise * clamp(repoScore(it.repo) / 10, 0, 1), small: false, repo: it.repo, seed: frac('s:' + it.key) };
    x += w + gap;
    return s;
  });
  for (const s of slots) s.y = GY - s.h;
  return slots;
}

// Alt text: the city in words, from counts only (never a private repo's
// name), for screen readers and for the README image.
// What a picture had room for (and its theme allows), so that its words never
// mention a piece it doesn't show. Kept per data and theme for the README.
let SCENE = {};
const SCENES = new WeakMap();
export function describe(data, label, scene = SCENES.get(data)?.get(label) || {}) {
  const n = layoutCity(data).length, total = data.total_repos ?? data.repo_count ?? n;
  const week = (data.calendar || []).slice(-7).filter((d) => d.count > 0).length;
  const plural = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
  if (data.public_only) return `${data.username}'s GitWorld${label ? ` (${label})` : ''}: an animated city drawn from their public GitHub repositories. ` +
    (n ? `${plural(n, 'building')} for the ${n === total ? '' : `${n} most recently pushed of `}${plural(total, 'public repository', 'public repositories')}. ` : 'No public repositories yet, so no buildings. ') +
    'Private repositories and yearly contributions are not included.';
  return `${data.username}'s GitWorld${label ? ` (${label})` : ''}: an animated city drawn from their GitHub activity. ` +
    `${plural(n, 'building')} for the ${n === total ? '' : `${n} most recently pushed of `}${plural(total, 'repository', 'repositories')}. ` +
    `${plural(data.contributions || 0, 'contribution')} in the last year, a ${data.streak || 0}-day streak, and contributions on ${week} of the last 7 days (${plural((data.calendar || []).slice(-LAMP_XS.length).filter((d) => d.count > 0).length, 'streetlamp')} lit). ` +
    `${plural(data.issues || 0, 'open issue')}, ${plural(data.prs || 0, 'open pull request')}.` +
    ((data.calendar || []).find((d) => d.date === data.today)?.count ? '' : ' The lights are dimmed until the first contribution of the day.') +
    extras(data, scene);
}

// The rest of what the city shows, in words: only the parts on screen today.
// Private repos are counted, never named.
function extras(data, scene = {}) {
  const off = offDuty(data), out = [], y = (data.today || '').slice(0, 4), todayN = (data.calendar || []).find((d) => d.date === data.today)?.count || 0;
  const plural = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
  const rec = data.today ? yearRecap(data) : null;
  if (rec) out.push(`A banner sums up ${rec.year}: ${plural(rec.total, 'contribution')}, a best streak of ${rec.best} days${rec.created ? `, ${plural(rec.created, 'new repo')}` : ''}${rec.top ? `, busiest repo ${rec.top}` : ''}.`);
  if (todayN >= 10) out.push(`A finish-line banner celebrates ${todayN} contributions today.`);
  const st = data.today ? streakText(data) : null;
  if (st) out.push(`A blimp shows the best streak this year: ${st.best} days.`);
  const made = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.profile && !r.fork && (r.created_at || '').startsWith(y)).length;
  if (made) out.push(`A Ferris wheel has ${plural(Math.min(16, made), 'cabin')}, one per repo created this year.`);
  const last = data.last_year;
  if (last && last.year === +y - 1) {
    const now = (data.calendar || []).filter((d) => d.date.startsWith(y)).reduce((a, d) => a + (d.count || 0), 0);
    out.push(`A stadium scoreboard reads ${y}: ${now}, ${last.year}: ${last.total}.`);
  }
  const lp = lastPushTime(data);
  if (lp) out.push(`A clock tower is stopped at ${String(lp.h).padStart(2, '0')}:${String(lp.m).padStart(2, '0')}, the time of the last push.`);
  const w = weekProgress(data);
  if (w) out.push(`This week: ${w.done} of a ${w.goal}-contribution goal${w.met ? ' (met)' : ''}.`);
  if (quietGap(data) >= 3) out.push('A rainbow marks the first contribution after a quiet spell.');
  const T = Date.parse((data.today || '2000-01-01') + 'T12:00:00Z');
  const fresh = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.profile && !r.fork && r.created_at && T - Date.parse(r.created_at) <= 7.5 * 864e5).length;
  if (fresh) out.push(`A neon NEW sign hangs on ${plural(fresh, 'repo')} created this week.`);
  const mb = missedRepo(layoutCity(data), yearRecap(data) || todayN >= 10 ? 133 : 155);
  if (mb) out.push(`A sign on ${mb.repo.private ? 'a private repo' : mb.repo.name} says it misses you: no push for ${mb.repo.days_since_push} days.`);
  if (todayN) out.push(`A chai stall has poured ${plural(chaiCups(data), 'cup')}, one per contribution today.`);
  if (cometDay(data)) out.push('A comet crosses the sky: today is the busiest day of the month so far.');
  const city0 = layoutCity(data), tr = trophyRepo(city0, data);
  if (tr) out.push(`A gold trophy stands on ${tr.b.repo.private ? 'a private repo' : tr.b.repo.name}, the repo with the most commits this year (${tr.n}).`);
  const lb = lastPushed(city0), lv = cleanerLevel(lb, data.today);
  if (lv) out.push(`A window cleaner is at work on ${lb.repo.private ? 'a private repo' : lb.repo.name}, ${plural(lv, 'step')} up for today's commits.`);
  const ms = nextMilestone(data);
  const nyb = newYear(data);
  if (nyb) out.push(nyb.h ? `A board on a street lamp counts down the hours to ${nyb.year}: ${nyb.h <= 1 ? 'less than one' : nyb.h} to go.` : `A board on a street lamp says hello to ${nyb.year}, under fireworks.`);
  else out.push(`A board on a street lamp counts down to the next milestone: ${ms.left} to ${ms.next} contributions this year.`);
  const open = city0.filter((b) => b.repo && openAllWeek(b.repo, data.today) && b.w >= 30);
  if (open.length) out.push(`${open.length === 1 ? 'An OPEN 24/7 sign hangs on ' + (open[0].repo.private ? 'a private repo' : open[0].repo.name) : `OPEN 24/7 signs hang on ${open.length} repos`}, committed to 7 days running.`);
  if (!off.has('newspaper') && scene.news !== false) out.push(`The newspaper headline reads "${headline(data)}".`);
  const bw = busiestThisWeek(city0, data.today);
  if (bw) out.push(`An elevator runs up ${bw.b.repo.private ? 'a private repo' : bw.b.repo.name}, the busiest this week (${plural(bw.n, 'commit')}).`);
  if (foggy(data)) out.push('Morning fog hangs over the city until the first contribution of the day.');
  const born = bornToday(city0, data.today);
  if (born.length) out.push(`Fireworks go up over ${born.map((b) => (b.repo.private ? 'a private repo' : b.repo.name)).join(' and ')}, made today.`);
  const pl = repoPlaque(data);
  out.push(`A town sign at the edge of the city reads "POP. ${nextMilestone(data).total}", the contributions this year${pl ? `, with a ${pl.m}+ repos plaque${pl.unveil ? ' being unveiled' : ''}` : ''}.`);
  const sm = snowman(data);
  if (sm) out.push(`A snowman stands on the pavement for the ${data.streak}-day streak${sm.k >= 7 ? ', in a top hat' : ''}.`);
  const fw = fountainWeek(data);
  if (!off.has('fountain')) out.push(fw ? `A fountain sprays for the ${plural(fw, 'contribution')} of the last 7 days.` : 'The fountain is still after a quiet week.');
  if ((data.streak || 0) > 0 && !off.has('busker')) out.push(`A busker plays guitar, with ${plural(Math.min(data.streak, 10), 'coin')} in the case.`);
  const nr = newestRepo(city0);
  if (nr) out.push(`A kite flies from ${nr.repo.private ? 'a private repo' : nr.repo.name}, the newest repo.`);
  const dz = scene.rain === false ? 0 : drizzle(data);
  if (dz) out.push(`A light rain falls after ${dz + 1} quiet days; the next contribution brings a rainbow.`);
  const cc = cloudCover(data);
  if (scene.weather !== false) out.push(cc === 5 ? 'The sky is overcast.' : cc ? `${plural(cc, 'cloud')} drift${cc === 1 ? 's' : ''} by; a busier week clears them.` : 'The sky is clear after a busy week.');
  const ic = iceCream(data);
  if (ic) out.push(`An ice-cream van with ${plural(ic.scoops, 'scoop')} on its cone parks on the street for last weekend's ${plural(ic.n, 'contribution')}.`);
  const sd = sameDayPairs(city0);
  if (sd.length) out.push(`${sd.length === 1 ? 'A string of lights hangs' : `${sd.length} strings of lights hang`} between neighbouring repos last pushed on the same day.`);
  const uw = underWork(city0, data.today);
  if (uw.length) out.push(`Scaffolding goes up on ${uw.length === 1 ? (uw[0].repo.private ? 'a private repo' : uw[0].repo.name) : `${uw.length} repos`}, committed to in the last 3 days.`);
  const ld = laundry(city0);
  if (ld.length) { const k = ld.reduce((a, q) => a + q.n, 0); out.push(`${ld.length === 1 ? 'A washing line hangs' : `${ld.length} washing lines hang`} out ${plural(k, 'shirt')}, one for each open pull request.`); }
  const sl = sinceLastPush(data);
  if (sl != null && !off.has('busstop')) out.push(`The bus stop timetable shows the last push ${sl === 0 ? 'today' : sl === 1 ? 'yesterday' : `${sl} days ago`}.`);
  const oi = openIssues(data);
  if (!off.has('bins')) out.push(oi ? `The bins hold ${plural(oi, 'open issue')}${oi >= 10 ? ' and are overflowing' : ''}.` : 'The bins are empty: no open issues.');
  const shopsLit = city0.filter((b) => b.repo && !b.small && shopLit(b.repo, data.today)).length;
  out.push(`Each tower has a shop on its ground floor under an awning in its language colour${shopsLit ? `; ${plural(shopsLit, 'shop is', 'shops are')} lit for repos committed to today` : ''}.`);
  const pc = parcels(city0, data.today);
  if (pc.length) out.push(`Parcels are stacked by the door of ${plural(pc.length, 'repo')} committed to this week.`);
  const gd = oldButActive(city0, data.today);
  if (gd.length) out.push(`A rooftop garden grows on ${gd.length === 1 ? (gd[0].repo.private ? 'a private repo' : gd[0].repo.name) : `${gd.length} repos`} over a year old and still worked on.`);
  const od = oldestRepo(city0);
  if (od && scene.rose !== false) out.push(`A stained-glass window shines on ${od.repo.private ? 'a private repo' : od.repo.name}, the oldest repo.`);
  const wl = scene.weather === false ? 0 : windLevel(data);
  if (wl) out.push(`${['', 'A breeze stirs', 'A wind blows through', 'A strong wind blows through'][wl]} the city for the ${plural(todayN, 'contribution')} today.`);
  if (scene.eclipse) out.push('The sun is eclipsed until the first contribution of the day.');
  const ir = scene.weather === false ? [] : idleRoofs(city0);
  if (ir.length) out.push(`Snow piles up on the ${ir.length === 1 ? 'roof of a repo' : `roofs of ${ir.length} repos`} not pushed to for 90 days or more.`);
  const mc = scene.spire === false ? null : mostCommits(city0);
  if (mc) out.push(`A spire tops ${mc.b.repo.private ? 'a private repo' : mc.b.repo.name}, the repo with the most commits ${mc.ever ? 'ever' : 'in the past year'} (${mc.n}).`);
  const xl = xmasLights(data, city0);
  if (xl) out.push(`Christmas lights hang on ${xl.roofs.length === 1 ? 'the roof' : `all ${xl.roofs.length} roofs`}${xl.live.length ? `, twinkling on ${plural(xl.live.length, 'repo')} pushed to in the last 30 days` : ''}.`);
  const cp = cablePair(city0, data.today), nm = (b) => (b.repo.private ? 'a private repo' : b.repo.name);
  if (cp) out.push(`A cable car links ${cp.every((q) => q.b.repo.private) ? 'two private repos' : cp.map((q) => nm(q.b)).join(' and ')}, the two most active of the last 30 days.`);
  const vb = scene.vane === false ? null : monthsBest(city0, data.today);
  if (vb) out.push(`A weather vane on the clock tower points at ${nm(vb.b)}, the busiest repo this month (${plural(vb.n, 'commit')}).`);
  const hg = scene.glow === false ? 0 : horizonGlow(data);
  if (hg) out.push(`The horizon glows ${hg >= 1 ? 'its warmest' : 'warmer'} for today's ${plural(todayN, 'contribution')}.`);
  if (scene.aurora ?? streakAurora(data)) out.push(`Northern lights shine for the ${data.streak}-day streak.`);
  if (perfectWeek(data)) out.push('Gold ribbons are tied to the streetlamps for a perfect week: contributions 7 days running.');
  if (scene.watch ?? watchman(data)) out.push('A night watchman walks the pavement with a torch until the first contribution of the day.');
  const sk = scene.chimneys ?? smoking(city0, data.today).length;
  if (sk) out.push(`Smoke rises from the ${sk === 1 ? 'chimney of a repo' : `chimneys of ${sk} repos`} committed to today.`);
  const tk = tankLevel(data);
  if (scene.tank !== false) out.push(`A rooftop water tank is ${Math.round(tk.k * 100)}% full: ${plural(tk.n, 'contribution')} this week of ${tk.full}.`);
  if (scene.stars) out.push(`The initials ${initials(data.username)} shine as a constellation.`);
  if (scene.cat) out.push(`A cat naps on the roof of ${scene.cat.name}, not pushed to for ${scene.cat.days} days.`);
  const cy = cyclists(data);
  if (cy) out.push(`${cy === 1 ? 'A cyclist rides' : `${cy} cyclists ride`} along the kerb, for today's contributions after the first 4.`);
  if (scene.cricket ?? cricketDay(data)) out.push('Kids play cricket on the pavement: a weekend day with contributions.');
  if (scene.monument !== false && founded(data) && !off.has('monument')) out.push(`A stone monument reads ${founded(data)}, the year of the first repo.`);
  const lh = scene.lighthouse === false ? null : lighthouse(data);
  if (lh) out.push(lh.lit ? 'A lighthouse sweeps its beam for the first contribution of the new year.' : 'A dark lighthouse waits for the first contribution of the new year.');
  // the special-day pieces, only the ones this picture has room for
  for (const p of PIECES) {
    const q = off.has(p.id) ? null : scene.pieces ? scene.pieces[p.id] : p.when(data, city0);
    if (q) out.push(p.say(q));
  }
  if (scene.guests) out.push(sayGuests(scene.guests));
  const jg = joggers(data);
  if (jg) out.push(`${jg.n === 1 ? 'A jogger runs' : `${jg.n} joggers run`} along the pavement for the ${data.streak}-day streak.`);
  // a city without a street (underwater) has nothing standing on it
  const shown = scene.road === false ? out.filter((x) => !/street lamp|chai stall|newspaper|town sign|snowman|fountain|busker|ice-cream|bus stop|The bins|jogger|streetlamps for|watchman|cyclist|cricket|monument|^This week:|^A .*banner/.test(x)) : out;
  return shown.length ? ' ' + shown.join(' ') : '';
}

function fmt(tpl, d) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => {
    const v = {
      user: d.username, contributions: d.contributions, streak: d.streak, repos: d.total_repos ?? d.repo_count, stars: d.stars_total,
      followers: d.followers, issues: d.issues, prs: d.prs, week: d.week, lang: d.languages?.[0]?.name?.toLowerCase() ?? 'code',
      year: d.year, month: d.month, last: d.days_since_last == null ? '?' : d.days_since_last === 0 ? 'today' : `${d.days_since_last}d ago`,
    }[k];
    return v === undefined || v === null ? '?' : String(v);
  });
}

function pill(x, y, text, bg, fg) {
  const w = textW(text) + 16;
  return { w, svg: E('rect', { x, y, width: w, height: 18, rx: 5, fill: bg, opacity: 0.88 }) + E('text', { x: x + 8, y: y + 13, 'font-family': 'monospace', 'font-size': 11, fill: fg }, esc(text)) };
}

// Commits that day -> light level 0-4 (1, 2-3, 4-6, 7+), as in the windows.
const levelOf = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);

// Streetlamps: one per day of the last 6 days, oldest on the left and today
// on the right. A lamp is lit if you contributed that day, brighter the more
// you contributed; today's lit lamp glows gently. They stand evenly spaced
// and centred, so the middle gap (where the banners hang and the zebra
// crossing is) is the middle of the picture.
export const LAMP_XS = [100, 240, 380, 520, 660, 800];
function drawLamps(t, ctx) {
  const n = LAMP_XS.length, days = (ctx.data.calendar || []).slice(-n);
  while (days.length < n) days.unshift({ count: 0 });
  const light = t.lamp, pole = t.lampPole || mixHex(t.antenna, '#000000', t.mode === 'light' ? 0.35 : 0.1);
  const dark = mixHex(pole, '#000000', 0.45), cap = mixHex(pole, '#ffffff', 0.15);
  ctx.defs.push(E('radialGradient', { id: 'lampglow' }, E('stop', { offset: 0, 'stop-color': light, 'stop-opacity': 1 }) + E('stop', { offset: 1, 'stop-color': light, 'stop-opacity': 0 })));
  const halo = t.mode === 'light' ? [0, 0.35, 0.45, 0.55, 0.65] : [0, 0.45, 0.6, 0.75, 0.9];
  return LAMP_XS.map(sx).map((x, i) => {
    const lv = levelOf(days[i].count || 0), today = i === n - 1, gy = 180; // gy: centre of the lantern glass
    let s = '';
    if (lv) {
      s += E('ellipse', { cx: x, cy: 222, rx: 8 + 3 * lv, ry: 2.6, fill: light, opacity: r1(halo[lv] * 0.4) });
      s += E('circle', { cx: x, cy: gy, r: 9 + 3 * lv, fill: 'url(#lampglow)', opacity: halo[lv], ...(today ? { class: 'tw', style: 'animation-duration:2.4s' } : {}) });
    }
    s += E('rect', { x: x - 1.1, y: gy + 5, width: 2.2, height: 216 - gy, fill: pole });
    s += E('path', { d: `M${x - 3} 222v-3q0-2 2-2h2q2 0 2 2v3z`, fill: pole });
    s += E('rect', { x: x - 2.6, y: gy + 4, width: 5.2, height: 2, rx: 0.6, fill: pole });
    s += E('rect', { x: x - 3, y: gy - 4.5, width: 6, height: 8.5, rx: 1, fill: lv ? light : dark });
    s += E('path', { d: `M${x - 4.6} ${gy - 4.5}h9.2l-2.6-3.6h-4z`, fill: cap });
    s += E('path', { d: `M${x - 0.6} ${gy - 10}h1.2v2h-1.2z`, fill: cap });
    mark(ctx, 'lamp', x - 4.6, 170, x + 4.6, 222);
    return E('g', { class: 'lamp', 'data-day': n - 1 - i, 'data-level': lv }, s);
  }).join('');
}

// Traffic lights: a small signal on the pavement in front of each building
// whose repo has checks (such as GitHub Actions) on its newest commit:
// green when they passed, red when they failed, amber blinking while they
// run. Repos without checks get none.
// The pavement's front edge: a raised kerb with a lit top, a darker face
// and a soft shadow on the road, plus faint paving joints.
function drawKerb(t, ctx) {
  const light = t.mode === 'light';
  let s = E('rect', { x: 0, y: 220.2, width: W, height: 1, fill: '#ffffff', opacity: light ? 0.55 : 0.16 }) +
    E('rect', { x: 0, y: 221.2, width: W, height: 1.4, fill: '#000000', opacity: light ? 0.16 : 0.3 }) +
    E('rect', { x: 0, y: 222.6, width: W, height: 1.6, fill: '#000000', opacity: light ? 0.07 : 0.14 });
  let j = '';
  for (let x = 14; x < W; x += 28) j += `M${x} 214.5v5.6`;
  s += E('path', { d: j + `M0 214.5h${W}`, stroke: light ? '#000000' : '#ffffff', 'stroke-width': 0.5, opacity: light ? 0.06 : 0.05 });
  return E('g', { class: 'kerb' }, s);
}

// A flower bed along the foot of the buildings: one spot for each day of
// this month so far, and a flower on every day you contributed. Days you
// missed stay bare soil, so the bed reads like a small calendar.
function drawFlowers(t, ctx) {
  const today = ctx.data.today || '';
  const days = (ctx.data.calendar || []).filter((d) => d.date.slice(0, 7) === today.slice(0, 7) && d.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  if (!days.length) return '';
  const gap = (W - 24) / 30, soil = mixHex(t.ground.colors?.[0] || t.ground.base || '#3a2a1a', '#2a1a0c', 0.55), leaf = t.mode === 'light' ? '#3c9a4a' : '#2f7d3c';
  // real flower colours, except in pixel themes that keep to their own palette
  const petals = t.crisp ? [...t.win, t.beacon].filter(Boolean) : ['#ff6b8a', '#ffd166', '#ff9ff3', '#ffffff', '#ff8a5c', '#c39bff'];
  let s = E('rect', { x: 8, y: 211.8, width: r1(W - 16), height: 2, rx: 1, fill: soil, opacity: 0.85 });
  let n = 0;
  days.forEach((d) => {
    const i = +d.date.slice(8, 10) - 1, x = r1(12 + i * gap);
    if (!(d.count > 0)) return;
    n++;
    const c = petals[(i * 5 + 2) % petals.length], h = r1(4.5 + (i % 3) * 1.1);
    s += E('path', { d: `M${x} 212.6v${-h}`, stroke: leaf, 'stroke-width': 0.8, 'stroke-linecap': 'round' }) +
      E('path', { d: `M${x} ${r1(212.6 - h * 0.4)}q1.8 -0.2 2.2 -1.8q-1.8 0 -2.2 1.8zM${x} ${r1(212.6 - h * 0.25)}q-1.8 -0.2 -2.2 -1.6q1.8 0 2.2 1.6z`, fill: leaf }) +
      [0, 72, 144, 216, 288].map((a) => E('circle', { cx: r1(x + 1.25 * Math.sin((a * Math.PI) / 180)), cy: r1(212.6 - h - 1.25 * Math.cos((a * Math.PI) / 180)), r: 1.05, fill: c })).join('') +
      E('circle', { cx: x, cy: r1(212.6 - h), r: 0.7, fill: c === '#ffd166' ? '#c8691c' : '#ffe08a' });
  });
  const k = Math.tan((LEAN[ctx.wind || 0] * 2 * Math.PI) / 180); // they lean over in the wind
  return E('g', { class: 'flowers', 'data-flowers': n, 'data-days': days.length }, ctx.wind ? E('g', { transform: `matrix(1 0 ${-k.toFixed(3)} 1 ${r1(212.6 * k)} 0)` }, s) : s);
}

// A flag waves on the roof of your most-starred public repo (your largest
// public repo while none has a star yet).
function drawFlag(t, ctx) {
  const b = (ctx.city || []).filter((q) => q.repo && !q.repo.private && !q.repo.profile && q.w >= 16)
    .sort((a, q) => (q.repo.stars || 0) - (a.repo.stars || 0) || (q.repo.size_kb || 0) - (a.repo.size_kb || 0))[0];
  if (!b || roofTaken(ctx, b)) return '';
  // as tall as 12, shorter if a name sign hangs low over this roof
  const x = r1(b.x + 3.5), base = r1(b.y - (b.small ? 2 : 1));
  const over = (ctx.signBoxes || []).filter((q) => q.x1 > x - 2 && q.x0 < x + 11 && q.y0 < base).map((q) => q.y1);
  const h = Math.min(12, ...over.map((y) => base - y - 2));
  const pole = mixHex(t.antenna || '#9aa4b2', '#ffffff', 0.2), cloth = t.beacon || '#ff4d4d';
// a sign's pole on the same roof: a narrower flag, clear of it
  const rod = Math.min(...(ctx.signPoles || []).filter((q) => q.x1 > x && q.x0 < x + 9.4 && q.y1 > base - h && q.y0 < base).map((q) => q.x0 - x - 1), 8.2), fw = r1(rod);
  if (h < 8 || fw < 4.5) {
    // no room on the roof: a flag on a short pole out from the wall instead,
    // flying to the left
    const wx = r1(b.x + 1.5), wy = r1(b.y + 9), tx = r1(wx - 6), ty = r1(wy - 6);
    mark(ctx, 'flag', tx - 8.4, ty, wx + 0.8, wy + 0.8);
    return E('g', { class: 'flag', 'data-stars': b.repo.stars, 'data-on': 'wall' },
      E('line', { x1: wx, y1: wy, x2: tx, y2: ty, stroke: pole, 'stroke-width': 0.8 }) + E('circle', { cx: wx, cy: wy, r: 0.8, fill: pole }) +
      E('g', { style: `transform-box:fill-box;transform-origin:right center;animation:wave ${r1(2.4 - 0.55 * (ctx.wind || 0))}s ease-in-out infinite` },
        E('path', { d: `M${tx - 0.2} ${ty}h-8.2l1.6 2.6l-1.6 2.6h8.2z`, fill: cloth }) +
        E('path', { d: `M${tx - 0.2} ${r1(ty + 2.6)}h-6.6`, stroke: mixHex(cloth, '#000000', 0.3), 'stroke-width': 0.5 })));
  }
  const top = r1(base - h);
  mark(ctx, 'flag', x - 0.6, top - 1, x + fw + 0.4, base);
  return E('g', { class: 'flag', 'data-stars': b.repo.stars, 'data-on': 'roof' },
    E('line', { x1: x, y1: base, x2: x, y2: top, stroke: pole, 'stroke-width': 0.8 }) + E('circle', { cx: x, cy: top - 0.4, r: 0.6, fill: pole }) +
    E('g', { style: `transform-box:fill-box;transform-origin:left center;animation:wave ${r1(2.4 - 0.55 * (ctx.wind || 0))}s ease-in-out infinite` },
      E('path', { d: `M${x + 0.4} ${top + 0.2}h${fw}l-1.6 2.6l1.6 2.6h${-fw}z`, fill: cloth }) +
      E('path', { d: `M${x + 0.4} ${top + 2.8}h${r1(fw - 1.6)}`, stroke: mixHex(cloth, "#000000", 0.3), "stroke-width": 0.5 })));
}

// The zebra crossing sits between the third and fourth streetlamps. Its
// "walk" light is red until your first contribution of the day, then green.
export const crossX = () => r1(sx((LAMP_XS[2] + LAMP_XS[3]) / 2));
function drawCrossing(t, ctx) {
  const x = crossX(), pole = t.lampPole || mixHex(t.antenna, '#000000', t.mode === 'light' ? 0.35 : 0.1);
  const today = (ctx.data.calendar || []).find((d) => d.date === ctx.data.today)?.count || 0, go = today > 0;
  const paint = t.mode === 'light' ? '#ffffff' : mixHex(t.lane || '#ffffff', '#ffffff', 0.5);
  // stripes in your top languages' GitHub colours (up to 3), or plain paint
  // in pixel themes and when no language is known
  const langs = t.crisp ? [] : (ctx.data.languages || []).filter((l) => /^#[0-9a-f]{6}$/i.test(l.color || '')).slice(0, 3);
  let s = [223.5, 228, 232.5, 237, 241.5].map((y, i) => langs.length
    // a light edge around each coloured stripe, so it shows on any road
    ? E('rect', { x: x - 7.4, y: y - 0.4, width: 14.8, height: 3.2, rx: 0.6, fill: '#ffffff', opacity: t.mode === 'light' ? 0.9 : 0.55 }) +
      E('rect', { x: x - 6.8, y: y + 0.2, width: 13.6, height: 2, rx: 0.3, fill: langs[i % langs.length].color })
    : E('rect', { x: x - 7, y, width: 14, height: 2.4, rx: 0.4, fill: paint, opacity: t.mode === 'light' ? 0.85 : 0.5 })).join('');
  // the light: a pole at the kerb with a box showing a red standing figure
  // or a green walking one
  const px = r1(x + 10), box = mixHex(pole, '#000000', 0.35), top = 194;
  mark(ctx, 'walk light', px - 3.6, top, px + 3.6, 221);
  s += E('rect', { x: px - 0.9, y: top + 14, width: 1.8, height: 221 - top - 14, fill: pole }) +
    E('path', { d: `M${px - 2.6} 221v-1.6q0-1.3 1.3-1.3h2.6q1.3 0 1.3 1.3v1.6z`, fill: pole }) +
    E('rect', { x: px - 3.6, y: top, width: 7.2, height: 14, rx: 1.4, fill: box });
  const col = go ? '#3ddc84' : '#ff4d4d', cy = go ? top + 10.4 : top + 3.6, off = mixHex(box, '#ffffff', 0.12);
  s += E('rect', { x: px - 2.6, y: top + 1, width: 5.2, height: 5.4, rx: 0.8, fill: go ? off : '#2a0d0d' }) +
    E('rect', { x: px - 2.6, y: top + 7.6, width: 5.2, height: 5.4, rx: 0.8, fill: go ? '#0d2a18' : off });
  s += E('circle', { cx: px, cy, r: 6, fill: col, opacity: 0.3 });
  s += go
    ? E('path', { d: `M${px} ${cy - 1.2}l-1 1.6l-0.9 1.8M${px} ${cy - 1.2}l0.3 1.7l1.2 1.5M${px - 0.1} ${cy - 1}l-1.1 0.7M${px - 0.1} ${cy - 1}l1.2 0.4`, stroke: col, 'stroke-width': 0.75, 'stroke-linecap': 'round', fill: 'none' }) + E('circle', { cx: px + 0.2, cy: cy - 2.1, r: 0.75, fill: col })
    : E('path', { d: `M${px} ${cy - 1}v1.8M${px - 0.5} ${cy + 0.8}v1.6M${px + 0.5} ${cy + 0.8}v1.6M${px - 1.1} ${cy - 0.9}v1.6M${px + 1.1} ${cy - 0.9}v1.6`, stroke: col, 'stroke-width': 0.75, 'stroke-linecap': 'round' }) + E('circle', { cx: px, cy: cy - 1.9, r: 0.75, fill: col });
  return E('g', { class: 'crossing', 'data-walk': go ? 'green' : 'red', 'data-langs': langs.map((l) => l.name).join(',') || undefined }, s);
}

// A Ferris wheel behind the city: one lit cabin for each repo you created
// this year (up to 16). It stands where the skyline is lowest, away from the
// sun or moon, and turns slowly while the cabins hang upright.
const WHEEL_SLOT = '<g class="wheel-slot"/>';
const BLIMP_SLOT = '<g class="blimp-slot"/>';
const KITE_SLOT = '<g class="kite-slot"/>';
const SPIRE_SLOT = '<g class="spire-slot"/>';
const STAR_SLOT = '<g class="star-slot"/>';
// The spot behind the city where the skyline is lowest, for something
// `half` wide that rises `up` above the roofs: clear of name signs, the sun
// or moon, and anything already placed there.
// Where the sun, moon or planet actually landed (with their glow).
const discs = (ctx) => Object.entries(ctx.spots || {}).filter(([, q]) => q && !q.none && q.r).map(([k, q]) => ({ x: q.x, y: q.y, r: q.r * (k === 'planet' ? 2.8 : 1.9) + 4 }));
function lowSpot(t, ctx, half, up) {
  const ds = discs(ctx), hb = billboardSpot(ctx);
  const board = hb ? [{ x0: hb.x, x1: hb.x + hb.pw, y0: hb.y, y1: GY }] : [];
  const cup = (ctx.placed || []).filter((q) => q.kind === 'trophy');
  // only where buildings stand in front of it, never out on the street
  const left = Math.min(...ctx.city.map((b) => b.x)), right = Math.max(...ctx.city.map((b) => b.x + b.w));
  let best = null;
  for (let cx = Math.max(half + 20, left + half + 2); cx <= Math.min(W - half - 20, right - half - 2); cx += 6) {
    if (ds.some((q) => Math.abs(cx - q.x) < half + q.r)) continue;
    if ((ctx.backSpots || []).some(([a, b]) => cx + half > a - 8 && cx - half < b + 8)) continue;
    const top = Math.min(...ctx.city.filter((b) => b.x < cx + half && b.x + b.w > cx - half).map((b) => b.y), GY);
    if ([...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...board, ...cup].some((q) => q.x1 > cx - half - 2 && q.x0 < cx + half + 2 && q.y1 > top - up - 2 && q.y0 < top)) continue;
    if (top >= GY) continue;
    if (!best || top > best.top) best = { cx, top };
  }
  return best;
}

// A rainbow over the city on the day you contribute again after 3 or more
// quiet days (a pale moonbow in night themes). Only on that one day.
export function quietGap(data) {
  const cal = data.calendar || [], i = cal.findIndex((d) => d.date === data.today);
  if (i < 0 || !(cal[i].count > 0)) return 0;
  let gap = 0;
  for (let j = i - 1; j >= 0 && !(cal[j].count > 0); j--) gap++;
  return gap;
}
function drawRainbow(t, ctx) {
  const gap = quietGap(ctx.data);
  if (gap < 3) return '';
  const night = t.mode !== 'light', cx = r1(W * 0.6), cy = GY + 50, r0 = W < 900 ? 196 : 272, bw = W < 900 ? 2.6 : 3.2;
  const bands = t.crisp ? t.win.slice(0, 4) : ['#ff5a5a', '#ffa64d', '#ffe066', '#6fdc6f', '#5aa9ff', '#9b7bff'].map((c) => (night ? mixHex(c, '#ffffff', 0.6) : c));
  let s = '';
  bands.forEach((c, k) => { const r = r0 - k * bw; s += E('path', { d: `M${r1(cx - r)} ${cy}A${r} ${r} 0 0 1 ${r1(cx + r)} ${cy}`, stroke: c, 'stroke-width': bw + 0.2, fill: 'none' }); });
  return E('g', { class: 'rainbow', 'data-gap': gap, opacity: t.crisp ? 0.5 : night ? 0.16 : 0.34 }, s);
}

// Your weekly goal ("weekly_goal" in the config): a small board on a post,
// its bar filling with this week's contributions (Monday to today).
export function weekProgress(data) {
  const goal = +data.weekly_goal || 0;
  if (!(goal > 0)) return null;
  const T = Date.parse(data.today + 'T12:00:00Z'), dow = (new Date(T).getUTCDay() + 6) % 7, mon = new Date(T - dow * 864e5).toISOString().slice(0, 10);
  const done = (data.calendar || []).filter((d) => d.date >= mon && d.date <= data.today).reduce((a, d) => a + (d.count || 0), 0);
  return { goal, done, met: done >= goal };
}
function drawGoal(t, ctx) {
  const w = weekProgress(ctx.data);
  if (!w) return '';
  const text = w.met ? `goal met ${w.done}/${w.goal}` : `week ${w.done}/${w.goal}`, k = Math.min(1, w.done / w.goal), fs = 4.4;
  const x = goalX(), bw = r1(Math.min(2 * GOAL_HALF, Math.max(32, text.length * fs * 0.6 + 6))), bx = r1(x - bw / 2), by = 184, fillC = w.met ? '#3fb950' : t.lamp || '#ffb02e';
  const pole = t.lampPole || mixHex(t.antenna, '#000000', t.mode === 'light' ? 0.35 : 0.1);
  mark(ctx, 'goal', bx, by, bx + bw, by + 12); mark(ctx, 'goal post', x - 1, by + 12, x + 1, 216);
  return E('g', { class: 'goal', 'data-done': w.done, 'data-goal': w.goal },
    E('rect', { x: x - 0.8, y: by + 11, width: 1.6, height: 216 - by - 11, fill: pole }) +
    E('rect', { x: bx, y: by, width: bw, height: 12, rx: 1.4, fill: '#161b22', stroke: pole, 'stroke-width': 0.6 }) +
    E('text', { x, y: by + 5.6, 'font-family': 'monospace', 'font-size': fs, fill: '#f0f3f6', 'text-anchor': 'middle' }, text) +
    E('rect', { x: bx + 3, y: by + 7.6, width: bw - 6, height: 2.2, rx: 1, fill: '#3a3f47' }) +
    (k > 0 ? E('rect', { x: bx + 3, y: by + 7.6, width: r1((bw - 6) * k), height: 2.2, rx: 1, fill: fillC }) : ''));
}

// Banners hung between two streetlamps, above the pavement: a year-end recap
// on 31 December, and a chequered finish line on a day of 10 or more
// contributions. Each takes the most central lamps whose stretch of sky is
// clear of name signs and their rods; with none, it's left out.
const BANNER_SLOT = '<g class="banner-slot"/>';
export function yearRecap(data) {
  if (data.public_only || !(data.today || '').endsWith('-12-31')) return null;
  const y = data.today.slice(0, 4);
  const total = (data.calendar || []).filter((d) => d.date.startsWith(y)).reduce((a, d) => a + (d.count || 0), 0);
  const all = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.fork && !r.profile);
  const created = all.filter((r) => (r.created_at || '').startsWith(y)).length;
  const sum = (r) => Object.entries(r.day_counts || {}).reduce((a, [d, n]) => a + (d.startsWith(y) ? n : 0), 0);
  const top = (data.repos || []).filter((r) => !r.fork && !r.profile && !r.private && sum(r) > 0).sort((a, b) => sum(b) - sum(a))[0];
  return { year: y, total, best: bestStreak(data), created, top: top?.name || null };
}
function yearEndFireworks(t, ctx) {
  if (!(yearRecap(ctx.data) || newYear(ctx.data)) || t.features.some((f) => (Array.isArray(f) ? f[0] : f) === 'fireworks')) return '';
  const R0 = ctx.R;
  ctx.R = rng(hash('nye:' + ctx.data.today));
  const s = FEATURES.fireworks.draw(ctx, { count: 4 });
  ctx.R = R0;
  return s;
}
function drawBanners(t, ctx) {
  const L = LAMP_XS.map(sx), used = [], keep = [...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.boards || []), ...(ctx.placed || []).filter((q) => q.kind === 'initials')];
  const span = (gaps, prefer, y0, h) => {
    for (const i of prefer) {
      if (i + gaps >= L.length || used.some(([a, b]) => i < b && i + gaps > a)) continue;
      const x0 = L[i] + 4, x1 = L[i + gaps] - 4;
      if (keep.some((q) => q.x1 > x0 - 2 && q.x0 < x1 + 2 && q.y1 > y0 - 6 && q.y0 < y0 + h + 2)) continue;
      used.push([i, i + gaps]);
      return { i, x0, x1, xa: L[i], xb: L[i + gaps] };
    }
    return null;
  };
  const ropes = (sp, y) => E('path', { d: `M${r1(sp.xa)} 170L${r1(sp.x0 + 2)} ${y}M${r1(sp.xb)} 170L${r1(sp.x1 - 2)} ${y}`, stroke: mixHex(t.antenna, '#000000', 0.2), 'stroke-width': 0.6 });
  let s = '';
  const rec = yearRecap(ctx.data), todayN = (ctx.data.calendar || []).find((d) => d.date === ctx.data.today)?.count || 0;
  if (rec) {
    const sp = span(3, [1, 0, 2], 146, 22) || span(1, [2, 1, 3, 0, 4], 146, 22);
    if (sp) {
      const w = sp.x1 - sp.x0, fs = 5.6, items = [`${rec.total} contributions`, `best streak ${rec.best}`, ...(rec.created ? [`${rec.created} new repo${rec.created === 1 ? '' : 's'}`] : []), ...(rec.top ? [`top: ${rec.top.slice(0, 18)}`] : [])];
      let line = '';
      for (const it of items) { const nx = line ? `${line} · ${it}` : it; if (nx.length * fs * 0.6 <= w - 8) line = nx; }
      const gold = '#e6b84a', y = 146, h = 22;
      mark(ctx, 'recap', sp.x0 - 5, y, sp.x1 + 5, y + h);
      s += ropes(sp, y + h) + E('g', { class: 'recap', 'data-year': rec.year, 'data-total': rec.total },
        E('path', { d: `M${r1(sp.x0 - 5)} ${y + 2}h7v${h - 4}h-7l2.5 ${-(h - 4) / 2}zM${r1(sp.x1 + 5)} ${y + 2}h-7v${h - 4}h7l-2.5 ${-(h - 4) / 2}z`, fill: '#8a2b2b' }) +
        E('rect', { x: r1(sp.x0), y, width: r1(w), height: h, rx: 1.5, fill: '#14181f', stroke: gold, 'stroke-width': 0.8 }) +
        E('text', { x: r1((sp.x0 + sp.x1) / 2), y: y + 9, 'font-family': 'monospace', 'font-size': 7.4, 'font-weight': 700, fill: gold, 'text-anchor': 'middle' }, `${rec.year} wrapped`) +
        E('text', { x: r1((sp.x0 + sp.x1) / 2), y: y + 17.6, 'font-family': 'monospace', 'font-size': fs, fill: '#f0f3f6', 'text-anchor': 'middle' }, esc(line)));
    }
  }
  if (todayN >= 10) {
    const sp = span(1, [2, 1, 3, 0, 4], 154, 13);
    if (sp) {
      if (!ctx.chq) { ctx.chq = true; ctx.defs.push(E('pattern', { id: 'chq', width: 4, height: 4, patternUnits: 'userSpaceOnUse' }, E('rect', { width: 4, height: 4, fill: '#ffffff' }) + E('path', { d: 'M0 0h2v2h-2zM2 2h2v2h-2z', fill: '#111111' }))); }
      const y = 154, h = 13, w = sp.x1 - sp.x0;
      mark(ctx, 'finish', sp.x0, y, sp.x1, y + h);
      s += ropes(sp, y + h) + E('g', { class: 'finish', 'data-today': todayN },
        E('rect', { x: r1(sp.x0), y, width: r1(w), height: h, fill: '#ffffff', stroke: '#111111', 'stroke-width': 0.5 }) +
        E('rect', { x: r1(sp.x0), y, width: r1(w), height: 3, fill: 'url(#chq)' }) + E('rect', { x: r1(sp.x0), y: y + h - 3, width: r1(w), height: 3, fill: 'url(#chq)' }) +
        E('text', { x: r1((sp.x0 + sp.x1) / 2), y: y + 8.3, 'font-family': 'monospace', 'font-size': 5, 'font-weight': 700, fill: '#111111', 'text-anchor': 'middle' }, [`FINISH · ${todayN} today`, `FINISH · ${todayN}`, 'FINISH'].find((x) => x.length * 3.1 <= w - 4) || 'FINISH'));
    }
  }
  return s;
}

// A clock tower behind the city, its hands stopped at the time of your last
// push (in your timezone). Pushes to the profile repo don't count.
export function lastPushTime(data) {
  const all = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.fork && !r.profile && r.pushed_at);
  if (!all.length) return null;
  const at = new Date(Math.max(...all.map((r) => Date.parse(r.pushed_at))));
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: data.timezone || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at).split(':').map(Number);
  return { h, m };
}
function drawClock(t, ctx) {
  const tm = lastPushTime(ctx.data);
  if (!tm || !ctx.city?.length) return '';
  const k = W < 900 ? 0.85 : 1, half = 7 * k, vane = monthsBest(ctx.city, ctx.data.today) && lowSpot(t, ctx, half + 3, 45 * k + 8), spot = vane || lowSpot(t, ctx, half, 44 * k);
  if (!spot) return '';
  claimBack(ctx, spot, vane ? half + 3 : half, vane ? 45 * k + 8 : 46 * k, 'clock');
  if (vane) ctx.vaneAt = { x: spot.cx, y: spot.top - 45 * k };
  const { cx, top } = spot, night = t.mode !== 'light';
  const body = night ? mixHex(t.far, '#ffffff', 0.16) : mixHex(t.far, '#000000', 0.14), edge = mixHex(body, '#ffffff', 0.25), ink = '#2a2f38';
  const y0 = top - 30 * k, fy = top - 21 * k, fr = 5 * k, face = night ? (t.lamp ? mixHex(t.lamp, '#ffffff', 0.55) : '#fff3c4') : '#f6f2e6';
  const hand = (deg, len, w) => { const a = (deg - 90) * Math.PI / 180; return E('path', { d: `M${r1(cx)} ${r1(fy)}l${r1(Math.cos(a) * len)} ${r1(Math.sin(a) * len)}`, stroke: ink, 'stroke-width': w, 'stroke-linecap': 'round' }); };
  let s = E('rect', { x: r1(cx - 6 * k), y: r1(y0), width: r1(12 * k), height: r1(top - y0 + 8), fill: body }) +
    E('rect', { x: r1(cx - 7 * k), y: r1(y0 - 1.5 * k), width: r1(14 * k), height: r1(2 * k), rx: 0.4, fill: edge }) +
    E('path', { d: `M${r1(cx - 6 * k)} ${r1(y0 - 1.5 * k)}L${r1(cx)} ${r1(y0 - 12 * k)}L${r1(cx + 6 * k)} ${r1(y0 - 1.5 * k)}z`, fill: edge }) +
    E('path', { d: `M${r1(cx)} ${r1(y0 - 12 * k)}v${r1(-3 * k)}`, stroke: edge, 'stroke-width': 0.7 }) +
    E('path', { d: `M${r1(cx - 2.2 * k)} ${r1(top - 10 * k)}h${r1(4.4 * k)}v${r1(6 * k)}h${r1(-4.4 * k)}z`, fill: mixHex(body, '#000000', 0.3) });
  if (night) s += E('circle', { cx, cy: r1(fy), r: r1(fr + 2.4), fill: face, opacity: 0.18 });
  s += E('circle', { cx, cy: r1(fy), r: r1(fr), fill: face, stroke: edge, 'stroke-width': 0.8 });
  for (let q = 0; q < 12; q += 3) { const a = q * 30 * Math.PI / 180; s += E('path', { d: `M${r1(cx + Math.sin(a) * fr * 0.78)} ${r1(fy - Math.cos(a) * fr * 0.78)}L${r1(cx + Math.sin(a) * fr * 0.95)} ${r1(fy - Math.cos(a) * fr * 0.95)}`, stroke: ink, 'stroke-width': 0.5 }); }
  s += hand(((tm.h % 12) + tm.m / 60) * 30, fr * 0.52, 0.9) + hand(tm.m * 6, fr * 0.8, 0.6) + E('circle', { cx, cy: r1(fy), r: 0.5, fill: ink });
  const hh = String(tm.h).padStart(2, '0'), mm = String(tm.m).padStart(2, '0');
  return E('g', { class: 'clock', 'data-time': `${hh}:${mm}` }, s);
}

// A blimp in the sky with your streak and your best streak this year. It
// waits in a patch of sky clear of the name signs, the labels and the moon,
// and bobs gently. No contributions this year, no blimp.
export function bestStreak(data) {
  const y = (data.today || '').slice(0, 4);
  let best = 0, run = 0;
  for (const d of data.calendar || []) { if (!d.date.startsWith(y)) continue; run = d.count > 0 ? run + 1 : 0; best = Math.max(best, run); }
  return best;
}
export function streakText(data) {
  if (data.public_only) return null;
  const best = bestStreak(data), now = data.streak || 0;
  return best || now ? { now, best: Math.max(best, now), text: now ? `streak ${now} · best ${Math.max(best, now)}` : `best streak ${best}` } : null;
}
function drawBlimp(t, ctx) {
  // themes that already fly a blimp carry the streak on it instead
  const st = streakText(ctx.data);
  if (!st || t.features.some((f) => (Array.isArray(f) ? f[0] : f) === 'blimp')) return '';
  const best = st.best, now = st.now, text = st.text;
  const k = W < 900 ? 0.82 : 1;
  const fs = 4.8 * k, rx = Math.max(30 * k, (text.length * fs * 0.6 + 12) / 2 + 5), ry = 7.5 * k, ds = discs(ctx);
  const bb = ctx.billboard ? [{ x0: ctx.billboard.x, x1: ctx.billboard.x + ctx.billboard.pw, y0: ctx.billboard.y, y1: GY }] : [];
  const keep = [...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.keepOut || []), ...(ctx.boards || []), ...bb];
  // It flies across the whole sky, right to left, again and again, far off
  // behind the city: it slips behind the towers and name signs and comes
  // out the other side, and passes in front of the moon or sun. Its lane
  // keeps below the top labels and clear of anything else in the top row
  // (like the colour legend). With no such lane it bobs in the open patch of
  // sky that suits it best, in front, instead.
  const top = (ctx.placed || []).filter((q) => q.kind === 'label').concat((ctx.keepOut || []).filter((q) => q.y0 < TOP + 60 && q.y1 - q.y0 < 20));
  let lane = null;
  for (let cy = TOP + 44; cy <= TOP + 80; cy += 2) {
    const y0 = cy - ry - 2, y1 = cy + ry + 3.2 * k + 2;
    if (!top.some((q) => q.y1 > y0 && q.y0 < y1)) { lane = cy; break; }
  }
  let best0 = null;
  if (lane != null) best0 = { cx: r1(W / 2), cy: lane, fly: true };
  else for (let cy = TOP + 44; cy <= TOP + 120; cy += 4) for (let cx = rx + 30; cx <= W - rx - 30; cx += 6) {
    const x0 = cx - rx - 14, x1 = cx + rx + 14, y0 = cy - ry - 4, y1 = cy + ry + 7;
    if (ds.some((q) => Math.max(x0 - q.x, 0, q.x - x1) ** 2 + Math.max(y0 - q.y, 0, q.y - y1) ** 2 < q.r ** 2)) continue;
    if (keep.some((q) => q.x1 > x0 && q.x0 < x1 && q.y1 > y0 && q.y0 < y1)) continue;
    if ((ctx.city || []).some((b) => b.x < x1 && b.x + b.w > x0 && b.y - 26 < y1)) continue;
    const score = cy * 4 + Math.abs(cx - W * 0.42) / 8;
    if (!best0 || score < best0.score) best0 = { cx, cy, score };
  }
  if (!best0) return '';
  const { cx, cy, fly } = best0, night = t.mode !== 'light';
  if (fly) ctx.blimpLane = [cy - ry - 2, cy + ry + 3.2 * k + 2];
  else mark(ctx, 'blimp', cx - rx - 1, cy - ry - 1, cx + rx + 9 * k, cy + ry + 3.2 * k);
  const hull = t.crisp ? t.win[0] : night ? '#c9ced8' : '#eef0f4', shade = mixHex(hull, '#000000', 0.25), band = t.crisp ? t.win[t.win.length - 1] : '#d6453d';
  let s = E('path', { d: `M${r1(cx + rx - 4)} ${r1(cy)}l${r1(9 * k)} ${r1(-6 * k)}v${r1(12 * k)}z`, fill: shade }) +
    E('ellipse', { cx, cy, rx: r1(rx), ry: r1(ry), fill: hull }) +
    E('path', { d: `M${r1(cx - rx + 3)} ${r1(cy + ry * 0.45)}q${r1(rx - 3)} ${r1(ry * 0.8)} ${r1(2 * rx - 6)} 0`, stroke: shade, 'stroke-width': 0.8, fill: 'none' }) +
    E('rect', { x: r1(cx - rx + 5), y: r1(cy - 3.6 * k), width: r1(2 * rx - 10), height: r1(7.2 * k), rx: 1, fill: band }) +
    E('text', { x: cx, y: r1(cy + 1.7 * k), 'font-family': 'monospace', 'font-size': r1(fs), fill: '#ffffff', 'text-anchor': 'middle' }, text) +
    E('rect', { x: r1(cx - 5 * k), y: r1(cy + ry - 0.4), width: r1(10 * k), height: r1(3.2 * k), rx: 1, fill: shade });
  if (night) s += E('circle', { cx: r1(cx - rx + 2), cy, r: 0.8, fill: '#ff5a5a', class: 'tw', style: 'animation-duration:2s' });
  const bob = E('g', { class: 'blimp', 'data-streak': now, 'data-best': best, 'data-fly': fly ? 1 : undefined, style: anim('bob', 7, { timing: 'ease-in-out' }) }, s);
  if (!fly) return bob;
  // about 17 units a second: a minute to cross the desktop city
  const d = r1(W / 2 + rx + 14), dur = r1((2 * d) / 17);
  ctx.css.push(`@keyframes fly{from{transform:translateX(${d}px)}to{transform:translateX(-${d}px)}}`);
  return E('g', { style: anim('fly', dur, { delay: r1(dur * 0.5) }) }, bob);
}

// A stadium behind the city with a scoreboard: your contributions so far
// this year against last year's total. Needs last year's total from GitHub;
// without it there's no stadium.
function drawStadium(t, ctx) {
  const year = +(ctx.data.today || '').slice(0, 4), last = ctx.data.last_year;
  if (!last || last.year !== year - 1 || !ctx.city?.length) return '';
  const now = (ctx.data.calendar || []).filter((d) => d.date.startsWith(String(year))).reduce((a, d) => a + (d.count || 0), 0);
  const half = 27, spot = lowSpot(t, ctx, half, 40);
  // No clear gap in the skyline: the scoreboard alone stands on a named roof,
  // above its name sign (see drawSignBoards).
  if (!spot) { ctx.scoreLater = { year, now, last: last.total }; return ''; }
  claimBack(ctx, spot, half, 40, 'stadium');
  const { cx } = spot, top = spot.top, night = t.mode !== 'light';
  const shell = night ? mixHex(t.far, '#ffffff', 0.18) : mixHex(t.far, '#000000', 0.12), rim = mixHex(shell, '#ffffff', 0.3);
  // the bowl's upper rim with its stands, and two floodlight masts
  let s = E('path', { d: `M${cx - half} ${top + 6}v-9q0 -9 ${half} -10q${half} 1 ${half} 10v9z`, fill: shell });
  // rows of seats along the stands, and the rim
  for (const k of [3, 7]) s += E('path', { d: `M${cx - half + 2} ${top - k + 4}q${half - 2} -${11 - k} ${2 * half - 4} 0`, stroke: mixHex(shell, '#000000', 0.25), 'stroke-width': 0.6, fill: 'none', opacity: 0.7 });
  s += E('path', { d: `M${cx - half} ${top - 3}q0 -9 ${half} -10q${half} 1 ${half} 10`, stroke: rim, 'stroke-width': 0.9, fill: 'none' });
  for (const mx of [cx - half + 4, cx + half - 4]) {
    s += E('path', { d: `M${mx} ${top - 4}v-20`, stroke: rim, 'stroke-width': 1 }) + E('rect', { x: mx - 3, y: top - 27, width: 6, height: 3, rx: 0.6, fill: rim });
    if (night) s += E('path', { d: `M${mx - 3} ${top - 24}l-6 20h18l-6 -20z`, fill: t.lamp || '#ffe08a', opacity: 0.1 }) + E('rect', { x: mx - 2.4, y: top - 26.4, width: 4.8, height: 1.8, fill: t.lamp || '#ffe08a' });
  }
  // the scoreboard on legs: this year in the theme's light colour, last year dimmer
  const bw = 40, bx = cx - bw / 2, by = top - 38;
  s += E('path', { d: `M${cx - 8} ${by + 15}v${top - by - 15}M${cx + 8} ${by + 15}v${top - by - 15}`, stroke: shell, 'stroke-width': 1 }) + scorePanel(t, bx, by, year, now, last.total, rim);
  return E('g', { class: 'stadium', 'data-now': now, 'data-last': last.total }, s);
}

// The scoreboard itself: this year in the theme's light colour, last year dimmer.
function scorePanel(t, bx, by, year, now, last, rim) {
  const bw = 40, led = t.lamp || '#ffb02e', dim = mixHex(led, '#0b0d10', 0.45);
  return E('rect', { x: bx, y: by, width: bw, height: 15, rx: 1.2, fill: '#0b0d10', stroke: rim, 'stroke-width': 0.6 }) +
    E('text', { x: bx + 3, y: by + 6.4, 'font-family': 'monospace', 'font-size': 5.6, fill: led }, `${year}`) + E('text', { x: bx + bw - 3, y: by + 6.4, 'font-family': 'monospace', 'font-size': 5.6, fill: led, 'text-anchor': 'end' }, `${now}`) +
    E('text', { x: bx + 3, y: by + 12.6, 'font-family': 'monospace', 'font-size': 5.6, fill: dim }, `${year - 1}`) + E('text', { x: bx + bw - 3, y: by + 12.6, 'font-family': 'monospace', 'font-size': 5.6, fill: dim, 'text-anchor': 'end' }, `${last}`);
}

// Something placed behind the city: its x range for lowSpot, and its box.
function claimBack(ctx, spot, half, up, kind) {
  (ctx.backSpots ||= []).push([spot.cx - half, spot.cx + half]);
  (ctx.boards ||= []).push({ x0: spot.cx - half, x1: spot.cx + half, y0: spot.top - up, y1: spot.top, back: true });
  mark(ctx, kind, spot.cx - half, spot.top - up, spot.cx + half, spot.top - 6); // the part above the roofs
}

// When the contribution billboard finds no unnamed roof, or the scoreboard
// no gap in the skyline, each stands on a named roof instead: the panel
// above that repo's name sign (the sign keeps its size and place), its legs
// running down behind the sign to the roof. The lowest spot that is clear of
// other signs, the top labels, the sun or moon and anything else up there
// wins; with none, it's left out.
const SIGN_LEGS = '<g class="sign-legs"/>';
function overSign(ctx, bw, bh) {
  const ds = discs(ctx), keep = [...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.keepOut || []), ...(ctx.boards || [])];
  let best = null;
  for (const sp of ctx.signs || []) {
    const cx = (sp.box.x0 + sp.box.x1) / 2, x0 = cx - bw / 2, x1 = cx + bw / 2, y1 = sp.box.y0 - 3, y0 = y1 - bh;
    if (y0 < TOP + 32 || x0 < 8 || x1 > W - 8) continue;
    if (keep.some((q) => q !== sp.box && q !== sp.pole && q.x1 > x0 - 2 && q.x0 < x1 + 2 && q.y1 > y0 - 2 && q.y0 < y1 + 1)) continue;
    if (ds.some((q) => Math.max(x0 - q.x, 0, q.x - x1) ** 2 + Math.max(y0 - q.y, 0, q.y - y1) ** 2 < q.r ** 2)) continue;
    if (!best || y1 > best.y1) best = { sp, cx, x0, x1, y0, y1, roof: sp.b.y };
  }
  if (best) (ctx.boards ||= []).push({ x0: best.x0, x1: best.x1, y0: best.y0, y1: best.y1 });
  return best;
}
function drawSignBoards(t, ctx) {
  let legs = '', panels = '';
  const cal = ctx.data.calendar || [];
  if (ctx.heatOn && !billboardSpot(ctx) && cal.length >= 7 && ctx.signs?.length) {
    for (const weeks of [12, 10, 8]) {
      const pw = r1(weeks * 3.4 + 3.4), ph = r1(7 * 3.4 + 3.4), at = overSign(ctx, pw + 4, ph);
      if (!at) continue;
      const q = heatParts(ctx, { x: r1(at.cx - pw / 2), y: r1(at.y0), pw, ph, weeks, legY: at.roof });
      legs += E('g', { class: 'heatmap-legs' }, q.legs);
      panels += E('g', { class: 'heatmap', 'data-on': 'sign' }, q.board);
      ctx.billboard = { x: r1(at.cx - pw / 2), y: at.y0, pw };
      mark(ctx, 'billboard', at.cx - pw / 2, at.y0, at.cx + pw / 2, at.y1);
      break;
    }
  }
  const sc = ctx.scoreLater;
  if (sc && ctx.signs?.length) {
    const at = overSign(ctx, 44, 15);
    if (at) {
      const night = t.mode !== 'light', rim = night ? mixHex(t.far, '#ffffff', 0.48) : mixHex(t.far, '#000000', 0.05);
      legs += E('path', { class: 'score-legs', d: `M${r1(at.cx - 9)} ${r1(at.y1)}V${r1(at.roof)}M${r1(at.cx + 9)} ${r1(at.y1)}V${r1(at.roof)}`, stroke: night ? mixHex(t.far, '#ffffff', 0.3) : mixHex(t.far, '#000000', 0.2), 'stroke-width': 1.1 });
      mark(ctx, 'scoreboard', at.cx - 20, at.y0, at.cx + 20, at.y0 + 15);
      panels += E('g', { class: 'stadium', 'data-on': 'sign', 'data-now': sc.now, 'data-last': sc.last }, scorePanel(t, r1(at.cx - 20), r1(at.y0), sc.year, sc.now, sc.last, rim));
    }
  }
  return { legs, panels };
}

function drawWheel(t, ctx) {
  const year = (ctx.data.today || '').slice(0, 4);
  const made = [...(ctx.data.repos || []), ...(ctx.data.private_towers || [])].filter((r) => !r.profile && !r.fork && (r.created_at || '').slice(0, 4) === year).length;
  const n = Math.min(16, made);
  if (!n || !ctx.city?.length) return '';
  const R0 = W < 900 ? 24 : 32;
  const best = lowSpot(t, ctx, R0, R0 + 8);
  if (!best) return '';
  claimBack(ctx, best, R0, R0 + 8, 'wheel');
  const cx = best.cx, cy = r1(best.top - 4), night = t.mode !== 'light';
  const steel = night ? mixHex(t.far, '#ffffff', 0.32) : mixHex(t.far, '#000000', 0.25), lampC = t.lamp || '#ffe08a';
  let legs = E('path', { d: `M${r1(cx - R0 * 0.55)} ${GY}L${cx} ${cy}L${r1(cx + R0 * 0.55)} ${GY}`, stroke: steel, 'stroke-width': 1.6, fill: 'none' });
  let spokes = '';
  for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; spokes += `M${cx} ${cy}L${r1(cx + Math.cos(a) * R0)} ${r1(cy + Math.sin(a) * R0)}`; }
  let rot = E('circle', { cx, cy, r: R0, fill: 'none', stroke: steel, 'stroke-width': 1.2 }) + E('circle', { cx, cy, r: r1(R0 * 0.82), fill: 'none', stroke: steel, 'stroke-width': 0.5, opacity: 0.7 }) +
    E('path', { d: spokes, stroke: steel, 'stroke-width': 0.5, opacity: 0.8 });
  if (night) for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12; rot += E('circle', { cx: r1(cx + Math.cos(a) * R0), cy: r1(cy + Math.sin(a) * R0), r: 0.5, fill: lampC }); }
  const cabinCols = [...t.win, t.beacon].filter(Boolean);
  for (let k = 0; k < n; k++) {
    const a = (k * 2 * Math.PI) / n - Math.PI / 2, px = r1(cx + Math.cos(a) * R0), py = r1(cy + Math.sin(a) * R0), c = cabinCols[k % cabinCols.length];
    rot += E('g', { style: 'transform-box:fill-box;transform-origin:50% 0;animation:spin 80s linear infinite reverse' },
      E('path', { d: `M${px} ${py}v1.2`, stroke: steel, 'stroke-width': 0.5 }) +
      E('rect', { x: r1(px - 2.6), y: r1(py + 1.2), width: 5.2, height: 4, rx: 1.2, fill: mixHex(c, '#000000', night ? 0.25 : 0.1) }) +
      E('rect', { x: r1(px - 1.8), y: r1(py + 2), width: 3.6, height: 1.6, rx: 0.5, fill: night ? lampC : '#ffffff', opacity: 0.9 }));
  }
  const wheel = E('g', { style: `transform-box:view-box;transform-origin:${cx}px ${cy}px;animation:spin 80s linear infinite` }, rot);
  return E('g', { class: 'wheel', 'data-cabins': n }, legs + wheel + E('circle', { cx, cy, r: 2, fill: steel }));
}

// A parking meter on the pavement for your streak. Once you've contributed
// today it reads "paid" (green). While your streak waits for today's first
// contribution, its needle counts down to midnight where you live, in four
// steps (so the picture changes a few times a day, not every hour), going
// red in the last 3 hours. With no streak at all its red flag is up.
export const meterX = () => r1(sx(128));
export const goalX = () => r1(sx(746));
const GOAL_HALF = 22; // the goal board is at most 44 wide
export function meterState(data) {
  const today = (data.calendar || []).find((d) => d.date === data.today)?.count || 0;
  if (today > 0) return { state: 'paid', left: null };
  if (!(data.streak > 0)) return { state: 'expired', left: null };
  const left = data.hour == null ? 24 : 24 - data.hour;
  return { state: left <= 3 ? 'urgent' : 'waiting', left: left > 12 ? 4 : left > 6 ? 3 : left > 3 ? 2 : 1 };
}
function drawMeter(t, ctx) {
  const x = meterX(), { state, left } = meterState(ctx.data);
  const pole = t.lampPole || mixHex(t.antenna, '#000000', t.mode === 'light' ? 0.35 : 0.1), head = mixHex(pole, '#ffffff', 0.15);
  const col = state === 'paid' ? '#3ddc84' : state === 'waiting' ? '#ffb02e' : '#ff4d4d';
  let s = E('rect', { x: x - 0.7, y: 211, width: 1.4, height: 10, fill: pole }) + E('path', { d: `M${x - 2.2} 221v-1q0-1 1-1h2.4q1 0 1 1v1z`, fill: pole }) +
    E('path', { d: `M${x - 3.6} 211v-6.4q0-3.4 3.6-3.4t3.6 3.4v6.4z`, fill: head }) +
    E('circle', { cx: x, cy: 205.4, r: 2.5, fill: '#f4f1e8' }) + E('path', { d: `M${x - 2.5} 205.4a2.5 2.5 0 0 1 5 0`, fill: 'none', stroke: mixHex(col, '#000000', 0.1), 'stroke-width': 0.6 });
  // needle: full on the right (lots of time or paid), down to the left as midnight nears
  const frac = state === 'paid' ? 1 : state === 'expired' ? 0 : left / 4, a = Math.PI * (1 - frac);
  s += E('path', { d: `M${x} 205.4l${r1(Math.cos(a) * 2.1)} ${r1(-Math.sin(a) * 2.1)}`, stroke: '#1b1f24', 'stroke-width': 0.5, 'stroke-linecap': 'round' }) + E('circle', { cx: x, cy: 205.4, r: 0.4, fill: '#1b1f24' });
  s += E('rect', { x: x - 2.4, y: 208.6, width: 4.8, height: 1.6, rx: 0.4, fill: col, ...(state === 'urgent' ? { class: 'tw', style: 'animation-duration:1s' } : {}) });
  if (state === 'expired') s += E('path', { d: `M${x + 3.4} 203.4v-4.2h3.2l-0.8 1.1l0.8 1.1h-3.2`, fill: '#ff4d4d', stroke: pole, 'stroke-width': 0.4 });
  mark(ctx, 'meter', x - 3.6, 199, x + (state === 'expired' ? 6.6 : 3.6), 221);
  return E('g', { class: 'meter', 'data-state': state, 'data-left': left ?? undefined }, s);
}

// A scooter parked outside every repo you committed to yesterday, beside its
// building and clear of lamps, traffic lights, the crossing, the meter and
// the market.
function drawScooters(t, ctx) {
  const T = Date.parse((ctx.data.today || '2000-01-01') + 'T12:00:00Z'), y = new Date(T - 864e5).toISOString().slice(0, 10);
  const blocked = [...LAMP_XS.map(sx).map((x) => [x, 6]), [crossX() + 10, 6], [meterX(), 7], ...(GOAL_ON ? [[goalX(), GOAL_HALF]] : []), ...(ctx.city || []).map(signalX).filter((x) => x != null).map((x) => [x, 6])];
  const market = ctx.svgMarket || [];
  const cols = ['#e5484d', '#3b82f6', '#f59e0b', '#2f9e5b', '#c39bff'];
  let s = '', n = 0;
  for (const b of ctx.city || []) {
    const r = b.repo;
    if (!r || r.profile) continue;
    const did = r.day_counts ? (r.day_counts[y] || 0) > 0 : (r.pushed_at || '').slice(0, 10) === y;
    if (!did) continue;
    const mid = b.x + b.w / 2;
    const x = [mid, mid - 9, mid + 9, b.x + 7, b.x + b.w - 7].map(r1).find((c) => c > b.x + 3 && c < b.x + b.w - 3 &&
      !blocked.some(([q, w]) => Math.abs(q - c) < w + 4) && !market.some((q) => Math.abs(q - c) < 13));
    if (x == null) continue;
    n++;
    const c = t.crisp ? t.win[n % t.win.length] : cols[hash('scooter:' + (r.name || b.key)) % cols.length], tyre = '#1b1f24', g0 = 220.6;
    // a little moped facing left: wheels, a curved body, seat, handlebar, headlight
    mark(ctx, 'scooter', x - 5, g0 - 6.6, x + 6.6, g0);
    s += E('g', { class: 'scooter' },
      E('circle', { cx: x - 3, cy: g0 - 1.3, r: 1.3, fill: tyre }) + E('circle', { cx: x + 3.2, cy: g0 - 1.3, r: 1.3, fill: tyre }) +
      E('path', { d: `M${r1(x - 3.6)} ${r1(g0 - 2.6)}h4.4q1.6 0 2.4 -2.2h1.2q0.4 2.8 -1.2 3.6h-6.6z`, fill: c }) +
      E('rect', { x: r1(x + 1.4), y: r1(g0 - 6.2), width: 3, height: 1, rx: 0.5, fill: '#2b2f36' }) +
      E('path', { d: `M${r1(x - 3.4)} ${r1(g0 - 2.6)}l-0.6 -3.8M${r1(x - 4.6)} ${r1(g0 - 6.4)}h2`, stroke: mixHex(c, '#000000', 0.4), 'stroke-width': 0.6, 'stroke-linecap': 'round' }) +
      E('circle', { cx: r1(x - 4.4), cy: r1(g0 - 4.6), r: 0.5, fill: t.lamp || '#fff6c2' }) +
      E('path', { d: `M${r1(x + 0.6)} ${r1(g0 - 0.8)}l0.8 0.8`, stroke: tyre, 'stroke-width': 0.4 }));
  }
  return n ? E('g', { class: 'scooters', 'data-count': n }, s) : '';
}

// Birds perch on the roof of the repo you pushed to most recently (not the
// profile repo), pecking now and then; they keep clear of the sign rod, a
// crane, the flag and any name sign hanging low over the roof.
function drawBirds(t, ctx) {
  const b = lastPushed(ctx.city || []);
  if (!b || b.w < 20) return '';
  const base = r1(b.y - (b.small ? 3 : 2)), mid = b.x + b.w / 2, crane = roofTaken(ctx, b);
  const ink = t.mode === 'light' ? '#3a3f47' : mixHex(t.far, '#ffffff', 0.62);
  const spots = [-11, -6.5, 6.5, 11].map((d) => r1(mid + d)).filter((x) => x > b.x + 15 && x < b.x + b.w - (crane ? 14 : 4))
    .filter((x) => !(ctx.signBoxes || []).some((q) => q.x1 > x - 3 && q.x0 < x + 3 && q.y1 > base - 5 && q.y0 < base)).slice(0, 3);
  if (!spots.length) return '';
  for (const x of spots) mark(ctx, 'bird', x - 2.2, base - 4, x + 2.2, base);
  const s = spots.map((x, i) => {
    const f = i % 2 ? -1 : 1; // facing
    const bird = E('ellipse', { cx: x, cy: base - 1.6, rx: 1.7, ry: 1.1, fill: ink }) + E('circle', { cx: r1(x + 1.3 * f), cy: base - 2.8, r: 0.85, fill: ink }) +
      E('path', { d: `M${r1(x + 2 * f)} ${base - 2.9}l${0.9 * f} 0.25l${-0.9 * f} 0.3z`, fill: '#f0a63a' }) + E('path', { d: `M${r1(x - 1.4 * f)} ${base - 1.6}l${-1.4 * f} -0.6`, stroke: ink, 'stroke-width': 0.6 }) +
      E('path', { d: `M${r1(x - 0.4)} ${base - 0.6}v0.6M${r1(x + 0.4)} ${base - 0.6}v0.6`, stroke: ink, 'stroke-width': 0.3 });
    return E('g', { style: `transform-box:fill-box;transform-origin:50% 100%;animation:peck ${r1(4 + i * 1.3)}s ease-in-out infinite;animation-delay:-${r1(i * 1.7)}s` }, bird);
  }).join('');
  return E('g', { class: 'birds', 'data-count': spots.length }, s);
}

// Where a repo's CI traffic light stands: the right end of its building,
// or its left end if a lamp or the crossing light is in the way.
const SIGNAL_CI = new Set(['fail', 'running', 'pass']);
function signalX(b) {
  if (!SIGNAL_CI.has(b.repo?.ci) || b.repo.profile || b.w < 14) return null;
  // things on the pavement and how far a light keeps from each
  const keep = [...LAMP_XS.map(sx).map((l) => [l, 10]), [crossX() + 10, 10], [meterX(), 10], ...(GOAL_ON ? [[goalX(), GOAL_HALF + 4]] : [])];
  const hit = (x) => keep.some(([l, d]) => Math.abs(l - x) < d);
  let x = r1(b.x + b.w - 6);
  if (hit(x)) x = r1(b.x + 6);
  return hit(x) ? null : x;
}

// A street market sets up if you coded last weekend: one stall for every
// 3 contributions that Saturday and Sunday (up to 4). It stays until the next
// weekend. Stalls stand between the lamps, clear of traffic lights.
export function lastWeekend(data) {
  const today = data.today || '', T = Date.parse(today + 'T12:00:00Z'), dow = new Date(T).getUTCDay();
  const iso = (k) => new Date(T - k * 864e5).toISOString().slice(0, 10);
  const days = dow === 6 ? [iso(0)] : dow === 0 ? [iso(1), iso(0)] : [iso(dow + 1), iso(dow)];
  const n = (data.calendar || []).filter((d) => days.includes(d.date)).reduce((a, d) => a + (d.count || 0), 0);
  return { days, n };
}
function drawMarket(t, ctx) {
  const { n } = lastWeekend(ctx.data);
  const want = n > 0 ? clamp(Math.ceil(n / 3), 1, 4) : 0;
  if (!want) return '';
  const blocked = [...LAMP_XS.map(sx), crossX() + 10, meterX(), ...(GOAL_ON ? [goalX() - 14, goalX(), goalX() + 14] : []), ...(ctx.city || []).map(signalX).filter((x) => x != null)];
  const spots = [];
  for (let x = sx(452); x < W - 14 && spots.length < want; x += 19) {
    if (blocked.some((b) => Math.abs(b - x) < 14)) continue;
    spots.push(r1(x));
  }
  ctx.svgMarket = spots;
  const cols = t.crisp ? t.win : ['#e5484d', '#2f9e5b', '#3b82f6', '#f59e0b'], wood = t.crisp ? mixHex(t.win[0], '#000000', 0.5) : '#7a5232';
  const goods = t.crisp ? t.win : ['#ff6b6b', '#ffd166', '#7bd389', '#ff9f43', '#c39bff'];
  const s = spots.map((x, i) => {
    const c = cols[i % cols.length];
    mark(ctx, 'stall', x - 8.8, 203, x + 8.8, 220.6);
    let g = E('rect', { x: x - 7.2, y: 212.4, width: 1, height: 8.2, fill: wood }) + E('rect', { x: x + 6.2, y: 212.4, width: 1, height: 8.2, fill: wood });
    g += E('rect', { x: x - 7.6, y: 216.4, width: 15.2, height: 4, rx: 0.5, fill: wood }) + E('rect', { x: x - 7.6, y: 216.4, width: 15.2, height: 0.8, fill: mixHex(wood, '#ffffff', 0.3) });
    for (let k = 0; k < 5; k++) g += E('circle', { cx: r1(x - 5.6 + k * 2.8), cy: 215.5, r: 1.05, fill: goods[(i * 2 + k) % goods.length] });
    // a striped awning with a scalloped edge
    for (let k = 0; k < 6; k++) g += E('rect', { x: r1(x - 8.4 + k * 2.8), y: 209.8, width: 2.8, height: 2.6, fill: k % 2 ? '#ffffff' : c });
    let sc = '';
    for (let k = 0; k < 6; k++) sc += `M${r1(x - 8.4 + k * 2.8)} 212.4a1.4 1.4 0 0 0 2.8 0z`;
    g += E('path', { d: sc, fill: c }) + E('path', { d: `M${r1(x - 8.8)} 209.8h17.6`, stroke: mixHex(c, '#000000', 0.3), 'stroke-width': 0.6 });
    if (t.mode !== 'light') g += E('circle', { cx: x, cy: 213.6, r: 5, fill: t.lamp || '#ffe08a', opacity: 0.18 }) + E('circle', { cx: x, cy: 213.4, r: 0.7, fill: t.lamp || '#ffe08a' });
    return g;
  }).join('');
  return E('g', { class: 'market', 'data-stalls': spots.length, 'data-weekend': n }, s);
}

// In daytime themes the buildings cast soft shadows across the pavement,
// away from the sun.
function drawShadows(t, ctx) {
  if (t.mode !== 'light' || t.crisp) return '';
  const sun = t.features.find((f) => (Array.isArray(f) ? f[0] : f) === 'sun');
  const sunX = sx((Array.isArray(sun) && sun[1]?.x) || 120), lean = (b) => (b.x + b.w / 2 < sunX ? -7 : 7);
  let d = '';
  for (const b of ctx.city || []) d += `M${r1(b.x)} 210.2h${r1(b.w)}l${lean(b)} 10.4h${r1(-b.w)}z`;
  return E('path', { class: 'shadows', d, fill: '#1b1f24', opacity: 0.15 });
}

function drawSignals(t, ctx) {
  const pole = t.lampPole || mixHex(t.antenna, '#000000', t.mode === 'light' ? 0.35 : 0.1);
  const box = mixHex(pole, '#000000', 0.35), off = mixHex(box, '#ffffff', 0.12);
  const COL = { fail: '#ff4d4d', running: '#ffb02e', pass: '#3ddc84' }, ROW = { fail: 0, running: 1, pass: 2 };
  return (ctx.city || []).map((b) => {
    const ci = b.repo?.ci;
    if (!COL[ci] || b.repo.profile || b.w < 14) return '';
    const x = signalX(b);
    if (x == null) return '';
    const top = 186, H = 19;
    let s = E('rect', { x: x - 1, y: top + H, width: 2, height: 221 - top - H, fill: pole });
    s += E('path', { d: `M${x - 3} 221v-2q0-1.5 1.5-1.5h3q1.5 0 1.5 1.5v2z`, fill: pole });
    s += E('rect', { x: x - 3.6, y: top, width: 7.2, height: H, rx: 1.6, fill: box });
    const blink = ci === 'running' ? { class: 'tw', style: 'animation-duration:1.2s' } : {};
    for (const [k, row] of Object.entries(ROW)) {
      const cy = top + 3.6 + row * 5.9, lit = k === ci;
      if (lit) s += E('circle', { cx: x, cy, r: 7, fill: COL[k], opacity: 0.35, ...blink });
      s += E('circle', { cx: x, cy, r: 2.1, fill: lit ? COL[k] : off, ...(lit ? blink : {}) });
    }
    mark(ctx, 'signal', x - 3.6, top, x + 3.6, 221);
    return E('g', { class: 'signal', 'data-ci': ci }, s);
  }).join('');
}

// A repo you'd been working on that has gone quiet for 3 weeks or more (but
// not yet the 6 months that bring ivy): the busiest such repo of the past
// year gets a little sign on its wall, "misses you", with the days since
// your last push. Only one, so it reads as a nudge rather than a scolding.
export function missedRepo(city, top = 155) {
  let best = null, bn = 0;
  for (const b of city) {
    const r = b.repo, d = r?.days_since_push;
    if (!r || r.profile || r.fork || b.small || b.w < 24 || b.y > top - 16 || d == null || d < 21 || d >= 180) continue;
    const n = r.day_counts ? Object.values(r.day_counts).reduce((a, c) => a + c, 0) : 3;
    if (n < 3) continue;
    if (n > bn || (n === bn && d < best.repo.days_since_push)) { best = b; bn = n; }
  }
  return best;
}

// A chai stall on the pavement pours one cup for every contribution you've
// made today (up to 8); its kettle steams once you've made one. It stands in
// a free stretch of pavement, clear of everything already there.
const monsterXs = (t, ctx) => {
  if (!t.monster) return [];
  const R = rng(hash('mon:' + ctx.data.username));
  return Array.from({ length: Math.min(6, ctx.data.issues || 0) }, (_, m) => { const x = r1(sx(60 + m * 140 + R() * 60)); R(); return x; });
};
export function chaiCups(data) {
  return Math.min(8, (data.calendar || []).find((d) => d.date === data.today)?.count || 0);
}
function drawChai(t, ctx) {
  const busy = (ctx.placed || []).filter((q) => STREET_KINDS.has(q.kind) && q.y1 > 200).map((q) => [q.x0 - 3, q.x1 + 3]);
  for (const m of monsterXs(t, ctx)) busy.push([m - 9, m + 9]);
  const want = W * 0.42;
  let x = null;
  for (let d = 0; d < W && x == null; d += 4) for (const c of [want - d, want + d]) {
    if (c < 14 || c > W - 14) continue;
    if (!busy.some(([a, b]) => c + 13.5 > a && c - 13.5 < b)) { x = r1(c); break; }
  }
  if (x == null) return '';
  const cups = chaiCups(ctx.data), tyre = '#1b1f24';
  const cart = t.crisp ? t.win[0] : t.mode === 'light' ? '#1f8a7a' : '#2a9d8f', wood = t.crisp ? mixHex(t.win[0], '#000000', 0.5) : '#7a5232', metal = '#c3c9d2';
  let s = E('rect', { x: x - 9, y: 213.4, width: 18, height: 5.4, rx: 0.6, fill: cart }) +
    E('text', { x, y: 217.5, 'font-family': 'monospace', 'font-size': 3.6, 'font-weight': 700, fill: '#fff6e0', 'text-anchor': 'middle' }, 'chai') +
    E('rect', { x: x - 9.6, y: 212.5, width: 19.2, height: 1, rx: 0.3, fill: wood }) +
    E('circle', { cx: x - 6, cy: 219.3, r: 1.3, fill: tyre }) + E('circle', { cx: x + 6, cy: 219.3, r: 1.3, fill: tyre }) +
    // a stove with the kettle on it
    E('rect', { x: x - 8.2, y: 211.3, width: 4.8, height: 1.2, fill: '#3a3f47' }) +
    E('path', { d: `M${r1(x - 8)} 211.3q0-3.2 2.2-3.2t2.2 3.2zM${r1(x - 3.9)} 209.9l1.5-1.6`, fill: metal, stroke: metal, 'stroke-width': 0.6 }) +
    E('circle', { cx: r1(x - 5.8), cy: 207.8, r: 0.45, fill: metal });
  if (cups) {
    let cup = '', tea = '';
    for (let k = 0; k < cups; k++) { const cx = r1(x - 1.2 + k * 1.35); cup += `M${cx} 212.5v-1.5h1v1.5z`; tea += `M${cx} 211h1v0.35h-1z`; }
    s += E('path', { d: cup, fill: '#f4efe6' }) + E('path', { d: tea, fill: '#b5743c' });
    if (t.mode !== 'light') s += E('rect', { x: x - 8.2, y: 211.9, width: 4.8, height: 0.5, fill: '#ff8a3d', opacity: 0.9 });
    for (let k = 0; k < 3; k++) s += E('circle', { cx: r1(x - 2.2 + k * 0.6), cy: 207.4, r: 0.9, fill: '#ffffff', opacity: 0.6, style: `transform-box:fill-box;transform-origin:center;animation:steam 2.2s ease-out infinite;animation-delay:-${r1(k * 0.73)}s` });
  }
  // drawn at 1.35 times its plan size, standing on the pavement
  mark(ctx, 'chai', x - 13.5, 192, x + 13.5, 221);
  return E('g', { class: 'chai', 'data-cups': cups, transform: `translate(${r1(x * -0.35)} ${r1(220.6 * -0.35)}) scale(1.35)` }, s);
}

// A free spot on the pavement near `want`, clear of the lamps, signals,
// stalls and the rest; L and R are how far the piece reaches left and right.
const STREET_KINDS = new Set(['lamp', 'signal', 'walk light', 'meter', 'stall', 'scooter', 'goal', 'goal post', 'chai', 'countdown', 'newspaper', 'town sign', 'fountain', 'busker', 'snowman', 'ice cream', 'bus stop', 'bins', 'parcels', 'cricket', 'monument']);
function streetSpot(t, ctx, want, L, R) {
  const busy = (ctx.placed || []).filter((q) => STREET_KINDS.has(q.kind) && q.y1 > 186).map((q) => [q.x0 - 3, q.x1 + 3]);
  for (const m of monsterXs(t, ctx)) busy.push([m - 9, m + 9]);
  for (let d = 0; d < W; d += 3) for (const c of [want + d, want - d]) {
    if (c - L < 4 || c + R > W - 4) continue;
    if (!busy.some(([a, b]) => c + R > a && c - L < b)) return r1(c);
  }
  return null;
}

const atScale = (x, k) => `translate(${r1(x * (1 - k))} ${r1(221 * (1 - k))}) scale(${k})`;
const up = (y, k) => r1(221 - (221 - y) * k);

// A snowman in winter (December to February) while your streak lasts,
// bigger the longer it runs; from a week it gets a hat.
export function snowman(data) {
  const m = +(data.today || '').slice(5, 7), k = data.streak || 0;
  return [12, 1, 2].includes(m) && k > 0 ? { k, scale: r1(0.8 + Math.min(k, 20) * 0.06) } : null;
}
function drawSnowman(t, ctx) {
  const sm = snowman(ctx.data);
  if (!sm) return '';
  const k = sm.scale, w = 4.6 * k, x = streetSpot(t, ctx, W * 0.2, w + 1, w + 3 * k);
  if (x == null) return '';
  const snow = t.mode === 'light' ? '#ffffff' : '#e8eef8', edge = t.mode === 'light' ? '#b8c4d4' : '#9aa8c0', r0 = 4 * k, r1_ = 3 * k, r2 = 2.2 * k;
  const y0 = 221 - r0, y1 = y0 - r0 - r1_ * 0.75, y2 = y1 - r1_ - r2 * 0.75;
  let g = E('path', { d: `M${r1(x - r1_ * 0.8)} ${r1(y1)}l${r1(-3.6 * k)} ${r1(-2.6 * k)}M${r1(x + r1_ * 0.8)} ${r1(y1)}l${r1(3.6 * k)} ${r1(-3 * k)}`, stroke: '#6b4a2b', 'stroke-width': r1(0.5 * k), 'stroke-linecap': 'round' }) +
    [[y0, r0], [y1, r1_], [y2, r2]].map(([cy, r]) => E('circle', { cx: x, cy: r1(cy), r: r1(r), fill: snow, stroke: edge, 'stroke-width': 0.4 })).join('') +
    E('path', { d: `M${r1(x - r2 * 0.95)} ${r1(y2 + r2 * 0.7)}h${r1(r2 * 1.9)}v${r1(0.9 * k)}h${r1(-r2 * 1.9)}zM${r1(x + r2 * 0.4)} ${r1(y2 + r2 * 0.9)}l${r1(0.4 * k)} ${r1(2.4 * k)}h${r1(0.9 * k)}l${r1(-0.3 * k)} ${r1(-2.4 * k)}z`, fill: '#d64545' }) +
    E('path', { d: `M${x} ${r1(y2 + 0.1 * k)}l${r1(1.9 * k)} ${r1(0.4 * k)}l${r1(-1.9 * k)} ${r1(0.4 * k)}z`, fill: '#ff8c1a' }) +
    E('path', { d: [[-0.8, -0.7], [0.8, -0.7], [0, y1 - y2 - 0.5 * k], [0, y1 - y2 + 1 * k], [0, y0 - y2 - 1.2 * k]].map(([a, b]) => `M${r1(x + a * k)} ${r1(y2 + b * (Math.abs(b) < 1 ? k : 1))}m-0.35 0a0.35 0.35 0 1 0 0.7 0a0.35 0.35 0 1 0-0.7 0`).join(''), fill: '#20242b' });
  let top = y2 - r2;
  if (sm.k >= 7) {
    g += E('path', { d: `M${r1(x - r2 * 1.1)} ${r1(y2 - r2 * 0.8)}h${r1(r2 * 2.2)}v${r1(0.6 * k)}h${r1(-r2 * 2.2)}zM${r1(x - r2 * 0.7)} ${r1(y2 - r2 * 0.8)}v${r1(-2.4 * k)}h${r1(r2 * 1.4)}v${r1(2.4 * k)}z`, fill: '#1e2229' });
    top = y2 - r2 * 0.8 - 2.4 * k;
  }
  mark(ctx, 'snowman', x - w - 1, top - 0.5, x + w + 3 * k, 221);
  return E('g', { class: 'snowman', 'data-streak': sm.k, 'data-scale': k }, g);
}

// A fountain on the pavement: the more you contributed over the last 7 days,
// the higher it sprays. A quiet week leaves still water.
export function fountainWeek(data) {
  const from = new Date(Date.parse(data.today + 'T12:00:00Z') - 6 * 864e5).toISOString().slice(0, 10);
  return (data.calendar || []).filter((d) => d.date >= from && d.date <= data.today).reduce((a, d) => a + (d.count || 0), 0);
}
function drawFountain(t, ctx) {
  const n = fountainWeek(ctx.data), h = n ? r1(3 + Math.min(n, 40) * 0.3) : 0, F = 1.35, x = streetSpot(t, ctx, W * 0.8, 10 * F, 10 * F);
  if (x == null) return '';
  const stone = t.crisp ? mixHex(t.win[0], '#000000', 0.3) : t.mode === 'light' ? '#b9b2a6' : '#7d7a85', dark = mixHex(stone, '#000000', 0.3), water = t.mode === 'light' ? '#6cc4f0' : '#5aa9e6';
  let g = E('path', { d: `M${x - 9} 215.4h18l-1.2 5.6h-15.6z`, fill: stone }) + E('rect', { x: x - 9.6, y: 214.6, width: 19.2, height: 1.2, rx: 0.5, fill: dark }) +
    E('rect', { x: x - 8.4, y: 215.8, width: 16.8, height: 0.9, fill: water, opacity: 0.85 }) +
    E('rect', { x: x - 0.9, y: 209.4, width: 1.8, height: 5.4, fill: stone }) + E('path', { d: `M${x - 3.8} 209.4h7.6l-1.2 1.6h-5.2z`, fill: dark });
  if (h) {
    const top = r1(209 - h), sp = `M${x} 209.2Q${x} ${top} ${r1(x - 5)} ${r1(209 + 1)}M${x} 209.2Q${x} ${top} ${r1(x + 5)} ${r1(209 + 1)}M${x} 209.2V${r1(top + 1)}` +
      `M${r1(x - 3.4)} 210.6Q${r1(x - 6)} ${r1(209 - h * 0.25)} ${r1(x - 7.6)} 215.4M${r1(x + 3.4)} 210.6Q${r1(x + 6)} ${r1(209 - h * 0.25)} ${r1(x + 7.6)} 215.4`;
    g += E('path', { d: sp, fill: 'none', stroke: water, 'stroke-width': 0.8, 'stroke-linecap': 'round', opacity: 0.9, style: `transform-box:fill-box;transform-origin:50% 100%;animation:spray 1.6s ease-in-out infinite` });
    mark(ctx, 'fountain', x - 10 * F, up(top - 1, F), x + 10 * F, 221);
  } else mark(ctx, 'fountain', x - 10 * F, up(208, F), x + 10 * F, 221);
  return E('g', { class: 'fountain', 'data-week': n, 'data-height': h, transform: atScale(x, F) }, g);
}

// A busker plays guitar on the pavement while your streak lasts, with a coin
// in the open case for each day of it (up to 10).
function drawBusker(t, ctx) {
  const k = ctx.data.streak || 0;
  if (!(k > 0)) return '';
  const F = 1.35, x = streetSpot(t, ctx, W * 0.58, 4 * F, 11 * F);
  if (x == null) return '';
  const skin = '#c68a5a', shirt = t.crisp ? t.win[t.win.length - 1] : '#7b5cd6', pants = '#2c3442', wood = '#c27a35';
  let g = E('path', { d: `M${x - 0.8} 221v-5.6M${x + 0.8} 221v-5.6`, stroke: pants, 'stroke-width': 1.1 }) +
    E('rect', { x: x - 1.6, y: 209.8, width: 3.2, height: 6, rx: 1, fill: shirt }) + E('circle', { cx: x, cy: 208.2, r: 1.4, fill: skin }) +
    E('path', { d: `M${x - 1.5} 207.6q1.5-2 3 0`, fill: '#2b211a' }) +
    E('g', { style: `transform-box:fill-box;transform-origin:20% 60%;animation:strum .5s ease-in-out infinite` }, E('path', { d: `M${x + 1.4} 212.2l3 -1.6`, stroke: skin, 'stroke-width': 0.8, 'stroke-linecap': 'round' })) +
    E('ellipse', { cx: x + 0.6, cy: 213.6, rx: 2, ry: 1.5, fill: wood, transform: `rotate(-24 ${x + 0.6} 213.6)` }) +
    E('path', { d: `M${x + 1.8} 212.9l4.2-2.6`, stroke: '#5b3a1e', 'stroke-width': 0.6 });
  const cx0 = x + 5;
  g += E('path', { d: `M${cx0} 221h6l-0.6-1.6h-4.8z`, fill: '#3b2a1c' });
  const coins = Math.min(k, 10);
  g += E('path', { d: Array.from({ length: coins }, (_, i) => `M${r1(cx0 + 1 + (i % 5) * 0.95)} ${r1(220.4 - Math.floor(i / 5) * 0.6)}h0.7v0.4h-0.7z`).join(''), fill: '#f2c94c' });
  g += ['♪', '♫', '♪'].map((n, i) => E('text', { x: x + 3 + i, y: 207, 'font-size': 3.4, fill: t.mode === 'light' ? '#5a3ea8' : '#ffd166', style: `animation:note 2.4s linear infinite;animation-delay:-${r1(i * 0.8)}s` }, n)).join('');
  mark(ctx, 'busker', x - 2 * F, up(197, F), x + 11 * F, 221);
  return E('g', { class: 'busker', 'data-streak': k, transform: atScale(x, F) }, g);
}

// A kite flies from the roof of your newest repo, its string tied to the
// roof's edge.
export function newestRepo(city) {
  return city.filter((b) => b.repo && !b.repo.profile && b.w >= 24 && b.repo.created_at).sort((a, b) => Date.parse(b.repo.created_at) - Date.parse(a.repo.created_at))[0] || null;
}
function drawKite(t, ctx) {
  const b = newestRepo(ctx.city || []);
  if (!b) return '';
  const keep = [...(ctx.placed || []), ...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.keepOut || []), ...(ctx.boards || []), ...(ctx.lightBoxes || [])].filter((q) => q.kind !== 'blimp');
  // It is drawn in front of the buildings but behind the name signs, so its
  // string may pass behind a sign; the kite itself keeps clear of them (it
  // may fly in front of the far-off sun or moon).
  const hit = (x0, y0, x1, y1) => keep.some((q) => q.x1 > x0 && q.x0 < x1 && q.y1 > y0 && q.y0 < y1);
  let best = null;
  for (const side of [1, -1]) {
    const ax = r1(side > 0 ? b.x + b.w - 2 : b.x + 2), ay = b.y;
    for (let dy = 26; dy <= 80 && !best; dy += 4) for (let dx = 10; dx <= 64 && !best; dx += 4) {
      const kx = r1(ax + side * dx), ky = r1(ay - dy);
      if (kx < 10 || kx > W - 10 || ky < TOP + 34) continue;
      if (hit(kx - 5.5, ky - 6.5, kx + 5.5, ky + 17.5)) continue;
      best = { ax, ay, kx, ky, side };
    }
    if (best) break;
  }
  if (!best) return '';
  const { ax, ay, kx, ky } = best, c1 = '#ff5a5f', c2 = '#ffd166';
  const g = E('path', { d: `M${ax} ${ay}Q${r1((ax + kx) / 2)} ${r1((ay + ky) / 2 + 8)} ${kx} ${r1(ky + 5)}`, fill: 'none', stroke: t.mode === 'light' ? '#59606b' : '#c9d1d9', 'stroke-width': 0.35, opacity: 0.8 }) +
    E('path', { d: `M${kx} ${ky - 5}l4 5l-4 6l-4-6z`, fill: c1 }) + E('path', { d: `M${kx} ${ky - 5}l4 5h-8z`, fill: c2 }) +
    E('path', { d: `M${kx} ${ky - 5}v11M${kx - 4} ${ky}h8`, stroke: '#7a2a2a', 'stroke-width': 0.3 }) +
    E('path', { d: `M${kx} ${ky + 6}q-2 3 0 5t0 5`, fill: 'none', stroke: c2, 'stroke-width': 0.4 }) +
    E('path', { d: `M${kx - 1} ${ky + 9}h2l-1 0.8zM${kx - 1} ${ky + 13}h2l-1 0.8z`, fill: c1 });
  mark(ctx, 'kite', kx - 5, ky - 6, kx + 5, ky + 17);
  return E('g', { class: 'kite', 'data-repo': b.repo.private ? 'private' : b.repo.name, style: `transform-origin:${ax}px ${ay}px;animation:kite 5s ease-in-out infinite` }, g);
}

// Light rain on the 4th quiet day in a row (today and the 3 days before it
// without a contribution). Your next contribution stops it, and the rainbow
// for a quiet spell comes out instead. Returns the quiet days before today.
export function drizzle(data) {
  if (data.public_only) return 0;
  const cal = data.calendar || [], i = cal.findIndex((d) => d.date === data.today);
  if (i < 0 || cal[i].count > 0) return 0;
  let k = 0;
  for (let j = i - 1; j >= 0 && !(cal[j].count > 0); j--) k++;
  return k >= 3 ? k : 0;
}
// Themes with weather of their own (rain, snow) or none at all (space,
// underwater) leave the data rain out.
const ownWeather = (t) => t.weather === false || t.features.some((f) => ['rain', 'snowfall'].includes(Array.isArray(f) ? f[0] : f));
function drawDrizzle(t, ctx) {
  const k = drizzle(ctx.data);
  if (!k || ownWeather(t)) return '';
  const color = t.crisp ? t.dwin || t.win[0] : t.mode === 'light' ? '#6f86ad' : '#a9b8ff';
  const rain = FEATURES.rain.draw({ ...ctx, R: rng(hash('drizzle:' + ctx.data.username)) }, { color, count: 55, opacity: t.mode === 'light' ? 0.34 : 0.3, ripples: 12 });
  return E('g', { class: 'drizzle', 'data-quiet': k }, rain);
}

// Clouds that clear as your week gets busier: 4 over a week without a
// contribution, 3 from one, 2 from 7, 1 from 14 and a clear sky from 28 in
// the last 7 days. On a rainy day the sky is overcast (5 darker clouds).
// Themes with clouds of their own draw these instead, in their own style.
export function cloudCover(data) {
  if (data.public_only) return 2; // just weather
  if (drizzle(data)) return 5;
  const n = fountainWeek(data);
  return n >= 28 ? 0 : n >= 14 ? 1 : n >= 7 ? 2 : n >= 1 ? 3 : 4;
}
function drawWeatherClouds(t, ctx, own) {
  if (t.weather === false) return '';
  const n = cloudCover(ctx.data);
  if (!n) return '';
  const rain = n === 5, o = own || {}, sky = ctx.skyAt(50);
  const color = o.color && !rain ? o.color : t.crisp ? (rain ? mixHex(t.dwin || t.win[0], sky, 0.35) : t.win[t.win.length - 1]) : t.mode === 'light' ? mixHex(sky, rain ? '#7d8796' : '#ffffff', rain ? 0.6 : 0.75) : mixHex(sky, rain ? '#8a93a6' : '#b9c2d6', rain ? 0.4 : 0.3);
  const R = rng(hash('clouds:' + ctx.data.username + ':' + t.name)), speed = o.speed || 80, y = TOP + Math.max(38, o.y ?? 44);
  let s = '';
  for (let i = 0; i < n; i++) {
    const cy = r1(y + R() * 62), cx = r1(R() * 200), k = 0.85 + R() * 0.4;
    const c = o.pixel || t.crisp
      ? E('rect', { x: cx, y: cy, width: 40, height: 9, fill: color }) + E('rect', { x: cx + 9, y: cy - 8, width: 20, height: 9, fill: color })
      : E('g', { transform: `translate(${cx} ${cy}) scale(${r1(k)})`, fill: color, stroke: o.stroke || undefined, 'stroke-width': o.stroke ? 1 : undefined },
        E('path', { d: 'M-26 6a8 8 0 0 1 4-13a10 10 0 0 1 16-7a13 13 0 0 1 23 2a9 9 0 0 1 9 12q0 6-6 6h-40q-6 0-6-6z' }));
    s += E('g', { style: anim('drift', speed, { delay: (i * speed) / n + R() * 4 }) }, c);
  }
  return E('g', { class: 'clouds', 'data-n': n, opacity: rain ? 0.95 : 0.88 }, s);
}

// An ice-cream van parks on the pavement after you coded on the weekend,
// and stays until the next one: a cone on its roof with one scoop for each
// contribution that weekend (up to 3).
export function iceCream(data) {
  const { n } = lastWeekend(data);
  return n > 0 ? { n, scoops: Math.min(3, n) } : null;
}
function drawIceCream(t, ctx) {
  const ic = iceCream(ctx.data);
  if (!ic) return '';
  const F = 1.15, x = streetSpot(t, ctx, W * 0.3, 14 * F, 16 * F);
  if (x == null) return '';
  const body = t.crisp ? t.win[t.win.length - 1] : '#f6c1d6', dark = t.crisp ? t.win[0] : '#c25b86', glass = t.crisp ? t.win[0] : '#2b3a4f', tyre = '#1b1f24';
  const scoopC = t.crisp ? t.win : ['#fff3c4', '#ff9ec4', '#8a5a3c'];
  let g = E('rect', { x: x - 14, y: 207, width: 25, height: 11.6, rx: 1.6, fill: body }) +
    E('path', { d: `M${x + 11} 208.6h2.2l2.6 4.6v5.4h-4.8z`, fill: body }) + E('path', { d: `M${x + 11.6} 209.4h1.3l2 3.6h-3.3z`, fill: glass }) +
    E('rect', { x: x - 11, y: 209.2, width: 13, height: 4.6, rx: 0.4, fill: glass });
  for (let k = 0; k < 6; k++) g += E('rect', { x: r1(x - 11.6 + k * 2.37), y: 207.8, width: 2.37, height: 1.4, fill: k % 2 ? '#ffffff' : dark });
  g += E('rect', { x: x - 11.8, y: 213.8, width: 14.6, height: 0.8, fill: dark }) +
    E('text', { x: x - 4.5, y: 217.4, 'font-family': 'monospace', 'font-size': 2.5, 'font-weight': 700, fill: dark, 'text-anchor': 'middle' }, 'ICE CREAM') +
    E('rect', { x: x - 14, y: 217.6, width: 29.8, height: 1, fill: mixHex(body, '#000000', 0.25) }) +
    E('circle', { cx: x - 8, cy: 219, r: 2, fill: tyre }) + E('circle', { cx: x + 10, cy: 219, r: 2, fill: tyre }) +
    E('circle', { cx: x - 8, cy: 219, r: 0.8, fill: '#a7b0bd' }) + E('circle', { cx: x + 10, cy: 219, r: 0.8, fill: '#a7b0bd' });
  // the cone on the roof, its scoops stacked on top
  g += E('rect', { x: x - 3.2, y: 205.8, width: 2.4, height: 1.2, fill: dark }) + E('path', { d: `M${x - 4.6} 201.4h5.2l-2.6 4.6z`, fill: t.crisp ? t.win[1] || dark : '#d9a05b' });
  for (let k = 0; k < ic.scoops; k++) g += E('circle', { cx: x - 2, cy: r1(200.6 - k * 2.5), r: 2.4, fill: scoopC[k % scoopC.length] });
  if (t.mode !== 'light') g += E('rect', { x: x - 11, y: 209.2, width: 13, height: 4.6, fill: t.lamp || '#ffe08a', opacity: 0.22 });
  for (let k = 0; k < 2; k++) g += E('text', { x: r1(x - 8 + k * 5), y: 207, 'font-size': 3.4, fill: t.mode === 'light' ? '#59606b' : '#e6edf3', style: anim('note', 2.6, { delay: k * 1.3 }) }, '♪');
  const top = 200.6 - (ic.scoops - 1) * 2.5 - 2.4 - 6;
  mark(ctx, 'ice cream', x - 14 * F, up(top, F), x + 16 * F, 221);
  return E('g', { class: 'icecream', 'data-scoops': ic.scoops, transform: atScale(x, F) }, g);
}

// Strings of lights between neighbouring towers whose repos you last pushed
// on the same day (up to 3 strings), hung from little posts on their roofs.
export function sameDayPairs(city) {
  const day = (b) => (b.repo && !b.repo.profile && !b.small ? (b.repo.pushed_at || '').slice(0, 10) : '');
  const out = [];
  for (let i = 0; i + 1 < city.length && out.length < 3; i++) if (day(city[i]) && day(city[i]) === day(city[i + 1])) out.push([city[i], city[i + 1]]);
  return out;
}
function drawLights(t, ctx) {
  const pairs = sameDayPairs(ctx.city || []).filter(([a, b]) => !roofTaken(ctx, a) && !roofTaken(ctx, b));
  if (!pairs.length) return '';
  const cols = t.crisp ? t.win : ['#ff5a5a', '#ffd166', '#7ee787', '#79c0ff', '#ff9de2'], wire = t.mode === 'light' ? '#59606b' : '#8b949e', post = t.antenna || '#8b949e';
  ctx.lightBoxes = [];
  let s = '';
  for (const [A, B] of pairs) {
    // Roofs of about the same height: a post on each, the string dipping
    // over the gap. Otherwise it ties to the taller roof's near corner and
    // hangs over the lower roof, clear of the taller one's windows.
    const even = Math.abs(A.y - B.y) <= 8, aHigh = A.y < B.y;
    const ax = r1(even ? A.x + A.w * 0.72 : aHigh ? A.x + A.w - 2 : A.x + A.w * 0.55), bx = r1(even ? B.x + B.w * 0.3 : aHigh ? B.x + B.w * 0.45 : B.x + 2);
    const ay = r1(A.y - 7), by = r1(B.y - 7), span = bx - ax, sag = r1(3.5 + span * 0.05);
    const cx = r1((ax + bx) / 2), cy = r1(Math.max(ay, by) + (even ? sag * 2 : sag));
    s += E('path', { d: `M${ax} ${r1(A.y)}V${ay}M${bx} ${r1(B.y)}V${by}`, stroke: post, 'stroke-width': 0.9 }) +
      E('path', { d: `M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`, fill: 'none', stroke: wire, 'stroke-width': 0.4 });
    const n = Math.max(4, Math.floor(span / 5));
    for (let k = 1; k < n; k++) {
      const u = k / n, px = r1((1 - u) ** 2 * ax + 2 * u * (1 - u) * cx + u * u * bx), py = r1((1 - u) ** 2 * ay + 2 * u * (1 - u) * cy + u * u * by + 1);
      const c = cols[k % cols.length], tw = `animation-duration:${r1(1.4 + (k % 3) * 0.5)}s;animation-delay:-${r1((k * 0.37) % 2)}s`;
      if (t.mode !== 'light' && !t.crisp) s += E('circle', { cx: px, cy: py, r: 2.2, fill: c, opacity: 0.25 });
      s += t.crisp ? E('rect', { x: px - 1, y: py - 1, width: 2, height: 2, fill: c, class: 'tw', style: tw }) : E('circle', { cx: px, cy: py, r: 1, fill: c, class: 'tw', style: tw });
    }
    ctx.lightBoxes.push({ x0: ax - 2, y0: Math.min(ay, by) - 2, x1: bx + 2, y1: Math.max(ay, by) + sag + 3 });
  }
  return E('g', { class: 'lights', 'data-n': pairs.length }, s);
}

// Scaffolding up the side of each repo you committed to in the last 3 days
// (today and the 2 days before; up to 3 repos, the most recently pushed
// first). It climbs as high as the side is free of other things on the wall.
export function underWork(city, today) {
  const T = Date.parse((today || '2000-01-01') + 'T12:00:00Z'), days = [0, 1, 2].map((k) => new Date(T - k * 864e5).toISOString().slice(0, 10));
  return city.filter((b) => b.repo && !b.repo.profile && !b.small && (b.repo.day_counts ? days.some((d) => (b.repo.day_counts[d] || 0) > 0) : b.repo.days_since_push != null && b.repo.days_since_push <= 2))
    .sort((a, b) => Date.parse(b.repo.pushed_at || 0) - Date.parse(a.repo.pushed_at || 0)).slice(0, 3);
}
function drawScaffold(t, ctx, low) {
  const list = underWork(ctx.city || [], ctx.data.today);
  if (!list.length) return '';
  const keep = () => [...(ctx.placed || []), ...(ctx.keepOut || [])], SW = 10;
  const pole = t.crisp ? t.win[0] : t.mode === 'light' ? '#7d8590' : '#aab3bf', plank = t.crisp ? t.win[t.win.length - 1] : '#c08a4a';
  let s = '', n = 0;
  for (const b of list) {
    let got = null;
    for (const x0 of [r1(b.x + b.w - SW - 1.5), r1(b.x + 1)]) {
      for (let top = r1(Math.max(b.y + 4, Math.min(b.y + 12, low - 18), GY - b.h * 0.65)); top <= low - 8 && !got; top = r1(top + 2)) {
        if (!keep().some((q) => q.x1 > x0 - 0.5 && q.x0 < x0 + SW + 0.5 && q.y1 > top - 7 && q.y0 < low)) got = { x0, top };
      }
      if (got) break;
    }
    if (!got) continue;
    const { x0, top } = got, x1 = r1(x0 + SW);
    // Planks stop above the street lamps and banners; below them the frame
    // goes on down to the ground, behind the street.
    const levels = [];
    for (let y = r1(low); y >= top - 0.1; y = r1(y - 8)) levels.push(y);
    if (levels[levels.length - 1] - top > 3) levels.push(top);
    let fr = `M${r1(x0 + 0.5)} ${GY}V${r1(top - 1)}M${r1(x1 - 0.5)} ${GY}V${r1(top - 1)}`, br = '', pl = '';
    for (let y = GY; y > low + 4; y = r1(y - 8)) br += `M${r1(x0 + 0.5)} ${y}L${r1(x1 - 0.5)} ${r1(Math.max(low, y - 8))}M${r1(x1 - 0.5)} ${y}L${r1(x0 + 0.5)} ${r1(Math.max(low, y - 8))}`;
    for (let k = 0; k < levels.length; k++) {
      const y = levels[k];
      pl += `M${r1(x0 - 0.4)} ${y}h${SW + 0.8}v1.1h-${SW + 0.8}z`;
      if (k + 1 < levels.length) br += `M${r1(x0 + 0.5)} ${y}L${r1(x1 - 0.5)} ${levels[k + 1]}`;
    }
    fr += `M${r1(x0 + 0.5)} ${r1(top + 3)}h${SW - 1}`; // a guard rail on the top level
    let g = E('path', { d: fr, stroke: pole, 'stroke-width': 0.8, fill: 'none' }) + E('path', { d: br, stroke: pole, 'stroke-width': 0.4, opacity: 0.75 }) + E('path', { d: pl, fill: plank });
    // a worker on the top plank, with a hard hat
    g += E('circle', { cx: r1(x0 + 4), cy: r1(top - 4.8), r: 1.1, fill: '#c68642' }) + E('path', { d: `M${r1(x0 + 2.8)} ${r1(top - 5.2)}a1.2 1.2 0 0 1 2.4 0z`, fill: '#ffd43b' }) +
      E('rect', { x: r1(x0 + 3), y: r1(top - 3.7), width: 2, height: 3.7, rx: 0.5, fill: '#f59e0b' });
    mark(ctx, 'scaffold', x0 - 0.5, top - 6.2, x1 + 0.5, low + 1.2);
    s += g; n++;
  }
  return n ? E('g', { class: 'scaffold', 'data-n': n }, s) : '';
}

// Washing lines between towers: one for each public repo with open pull
// requests (up to 3), with one shirt on the line per open pull request
// (up to 5), strung from that tower across to its neighbour.
export function laundry(city) {
  return city.map((b, i) => ({ b, i, n: Math.min(5, b.repo && !b.repo.private && !b.repo.profile ? b.repo.open_prs || 0 : 0) })).filter((q) => q.n > 0).slice(0, 3);
}
function drawLaundry(t, ctx, low) {
  const city = ctx.city || [], list = laundry(city);
  if (!list.length) return '';
  const keep = () => [...(ctx.placed || []), ...(ctx.keepOut || [])];
  const cols = t.crisp ? t.win : ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#f783ac'], line = t.mode === 'light' ? '#59606b' : '#c9d1d9';
  let s = '', k = 0;
  for (const { b, i, n } of list) {
    const span = 4.6 * n + 3;
    let got = null;
    for (const j of [i + 1, i - 1]) {
      const o = city[j];
      if (!o || o.small) continue;
      const [A, B] = j > i ? [b, o] : [o, b];
      const x0 = r1(A.x + A.w - Math.max(6, (span - (B.x - A.x - A.w)) / 2)), x1 = r1(x0 + span);
      if (x0 < A.x + 4 || x1 > B.x + B.w - 4) continue;
      for (let y = r1(Math.max(A.y, B.y) + 14); y + 7 <= low && !got; y = r1(y + 5)) {
        if (!keep().some((q) => q.x1 > x0 && q.x0 < x1 && q.y1 > y - 1 && q.y0 < y + 7)) got = { x0, x1, y };
      }
      if (got) break;
    }
    if (!got) continue;
    const { x0, x1, y } = got;
    let g = E('path', { d: `M${x0} ${y}Q${r1((x0 + x1) / 2)} ${r1(y + 3)} ${x1} ${y}`, fill: 'none', stroke: line, 'stroke-width': 0.35 }) +
      E('path', { d: `M${x0} ${r1(y - 1)}v2M${x1} ${r1(y - 1)}v2`, stroke: line, 'stroke-width': 0.8 });
    for (let m = 0; m < n; m++) {
      const u = (m + 0.5) / n, sx0 = r1(x0 + 1.5 + u * (span - 3)), sy = r1(y + 4 * u * (1 - u) * 1.5 + 0.2), c = cols[(k + m) % cols.length];
      g += E('path', { d: `M${r1(sx0 - 1.9)} ${sy}h3.8l1 1.4-0.9 0.6-0.5-0.5v3.4h-3l0-3.4-0.5 0.5-0.9-0.6z`, fill: c, class: 'fb', style: `transform-origin:50% 0;animation:${ctx.wind ? 'flutter' : 'sway'} ${r1((2.2 + m * 0.3) * (1 - 0.2 * (ctx.wind || 0)))}s ease-in-out infinite;animation-delay:-${r1(m * 0.5)}s` });
    }
    mark(ctx, 'laundry', x0, y - 1, x1, y + 7);
    s += g; k += n;
  }
  return k ? E('g', { class: 'laundry', 'data-shirts': k }, s) : '';
}

// A bus stop whose timetable shows how long since your last push, and a
// pair of bins that fill up with your open issues: lids shut with none,
// full from 1, bags on top from 5, spilling onto the pavement from 10.
export function sinceLastPush(data) {
  const all = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.fork && !r.profile && r.pushed_at);
  if (!all.length) return null;
  const at = Math.max(...all.map((r) => Date.parse(r.pushed_at)));
  return Math.max(0, Math.floor((Date.parse((data.today || '') + 'T23:59:59Z') - at) / 864e5));
}
export function openIssues(data) {
  return [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.fork).reduce((a, r) => a + (r.open_issues || 0), 0);
}
function drawBusStop(t, ctx) {
  const d = sinceLastPush(ctx.data);
  if (d == null) return '';
  // (on a narrow pavement just the pole, with its sign and timetable)
  const F = W < 900 ? 1.2 : 1.45, slim = W < 900, x = slim ? streetSpot(t, ctx, W * 0.1, 3.6 * F, 3.6 * F) : streetSpot(t, ctx, W * 0.1, 8.5 * F, 11 * F);
  if (x == null) return '';
  const frame = t.crisp ? t.win[0] : t.mode === 'light' ? '#59606b' : '#8b949e', glass = t.mode === 'light' ? '#cfe3f3' : '#9fd3ff', red = t.crisp ? t.win[t.win.length - 1] : '#e5484d';
  const when = d === 0 ? 'today' : `${d}d ago`;
  const px = slim ? x : r1(x + 8);
  let g = slim ? '' : E('rect', { x: x - 8.5, y: 203.6, width: 14, height: 1.3, rx: 0.4, fill: frame }) +
    E('rect', { x: x - 7.8, y: 204.9, width: 12.6, height: 12.2, fill: glass, opacity: 0.3 }) +
    E('path', { d: `M${x - 7.8} 204.9V221M${r1(x + 4.8)} 204.9V221`, stroke: frame, 'stroke-width': 0.8 }) +
    E('rect', { x: x - 6.6, y: 214.4, width: 9, height: 1, rx: 0.3, fill: frame }) + E('path', { d: `M${x - 5.6} 215.4v2.6M${r1(x + 1.4)} 215.4v2.6`, stroke: frame, 'stroke-width': 0.6 });
  // the stop's pole, sign and timetable
  g +=
    E('path', { d: `M${px} 221V197`, stroke: frame, 'stroke-width': 0.8 }) +
    E('circle', { cx: px, cy: 196.6, r: 2.6, fill: red }) + E('text', { x: px, y: 197.9, 'font-family': 'monospace', 'font-size': 3.2, 'font-weight': 700, fill: '#ffffff', 'text-anchor': 'middle' }, 'B') +
    E('rect', { x: r1(px - 3.5), y: 201, width: 7, height: 7.4, rx: 0.5, fill: '#f4efe6', stroke: frame, 'stroke-width': 0.3 }) +
    E('text', { x: px, y: 203.6, 'font-family': 'monospace', 'font-size': 1.7, fill: '#3a2a1a', 'text-anchor': 'middle' }, 'pushed') +
    E('text', { x: px, y: 206.6, 'font-family': 'monospace', 'font-size': r1(Math.min(2.4, 6.4 / (when.length * 0.62))), 'font-weight': 700, fill: '#c0392b', 'text-anchor': 'middle' }, when);
  mark(ctx, 'bus stop', slim ? x - 3.6 * F : x - 8.5 * F, up(194, F), x + (slim ? 3.6 : 11) * F, 221);
  return E('g', { class: 'busstop', 'data-days': d, transform: atScale(x, F) }, g);
}
function drawBins(t, ctx) {
  const n = openIssues(ctx.data), F = 1.2, lvl = n >= 10 ? 3 : n >= 5 ? 2 : n >= 1 ? 1 : 0, L = lvl === 3 ? 10 : 6, Rr = lvl === 3 ? 11 : 6;
  const x = streetSpot(t, ctx, W * 0.68, L * F, Rr * F);
  if (x == null) return '';
  const cols = t.crisp ? [t.win[0], t.win[t.win.length - 1]] : ['#2f9e5b', '#3b6fb6'], bag = t.crisp ? t.win[0] : '#2b2f36';
  let g = '';
  [x - 3, x + 3].forEach((cx, i) => {
    const c = cols[i], lid = mixHex(c, '#000000', 0.3);
    g += E('path', { d: `M${r1(cx - 2.6)} 213.2h5.2l-0.5 6.6h-4.2z`, fill: c }) + E('circle', { cx: r1(cx - 1.6), cy: 220, r: 0.8, fill: '#1b1f24' }) + E('circle', { cx: r1(cx + 1.6), cy: 220, r: 0.8, fill: '#1b1f24' });
    if (lvl >= 2) g += E('path', { d: `M${r1(cx - 2.2)} 213.2q0-2.6 2.2-2.6t2.2 2.6z`, fill: bag }) + E('path', { d: `M${r1(cx - 2.9)} 213.2l-1.6-4.6h1z`, fill: lid });
    else g += E('rect', { x: r1(cx - 2.9), y: lvl ? 211.9 : 212.4, width: 5.8, height: 0.9, rx: 0.3, fill: lid, transform: lvl ? `rotate(-12 ${r1(cx - 2.9)} 213)` : undefined });
  });
  if (lvl === 3) {
    g += E('path', { d: `M${r1(x + 6)} 221q0-3 2.2-3t2.2 3zM${r1(x - 9.8)} 221q0-2.6 1.9-2.6t1.9 2.6z`, fill: bag }) + E('path', { d: `M${r1(x - 1)} 210.6q1-2 2-0.4`, stroke: bag, 'stroke-width': 0.9, fill: 'none' });
    for (let k = 0; k < 3; k++) g += E('circle', { cx: r1(x - 2 + k * 2), cy: 207.4, r: 0.35, fill: t.mode === 'light' ? '#2b2f36' : '#c9d1d9', class: 'fb', style: anim('wob', 0.3 + k * 0.1, { timing: 'ease-in-out', dir: 'alternate', delay: k * 0.2 }) });
  }
  mark(ctx, 'bins', x - L * F, up(lvl === 3 ? 206.6 : 208.4, F), x + Rr * F, 221);
  return E('g', { class: 'bins', 'data-issues': n, 'data-level': lvl, transform: atScale(x, F) }, g);
}

// Shops on the ground floor of each tower: an awning in the repo's language
// colour (grey for a private repo), and a shop window that is lit if you
// committed to the repo today.
const shopColour = (b) => (b.repo?.private ? '#8b949e' : b.repo?.language_color || '#8b949e');
export function shopLit(repo, today) {
  return !!repo && (repo.day_counts ? (repo.day_counts[today] || 0) > 0 : repo.days_since_push === 0);
}
function drawShop(t, ctx, b) {
  const x0 = r1(b.x + 2), x1 = r1(b.x + b.w - (ctx.rich ? Math.min(5, b.w * 0.12) : 0) - 1.5), w = r1(x1 - x0);
  if (w < 14) return '';
  const lit = shopLit(b.repo, ctx.data.today), c = t.crisp ? t.win[0] : shopColour(b), white = t.crisp ? t.win[t.win.length - 1] : '#f4efe6';
  const frame = mixHex(b.fill, '#000000', 0.3), dx = r1(x1 - 6.5);
  const glass = lit ? (t.lamp || '#ffe08a') : mixHex(b.fill, '#0b1020', 0.6);
  let s = E('rect', { x: x0, y: GY - 12, width: w, height: 12, fill: frame }) +
    E('rect', { x: r1(x0 + 1.5), y: GY - 8.6, width: r1(dx - x0 - 3), height: 7, fill: glass, opacity: lit ? 0.9 : 1 }) +
    E('rect', { x: dx, y: GY - 8.6, width: 4.5, height: 8.6, fill: lit ? mixHex(glass, '#000000', 0.25) : mixHex(frame, '#000000', 0.35) });
  if (lit) s += E('path', { d: `M${r1(x0 + 3)} ${GY - 3.4}h${r1((dx - x0 - 6) * 0.4)}M${r1(x0 + 4 + (dx - x0 - 6) * 0.55)} ${GY - 3.4}h${r1((dx - x0 - 6) * 0.35)}`, stroke: mixHex(glass, '#000000', 0.45), 'stroke-width': 1.4 });
  let st = '';
  for (let x = x0, k = 0; x < x1 - 0.1; x = r1(x + 3), k++) if (k % 2 === 0) st += `M${x} ${GY - 12.6}h${r1(Math.min(3, x1 - x))}v2.8H${x}Z`;
  s += E('rect', { x: x0, y: GY - 12.6, width: w, height: 2.8, fill: white }) + E('path', { d: st, fill: c }) + E('path', { d: `M${x0} ${GY - 9.8}h${w}`, stroke: mixHex(c, '#000000', 0.35), 'stroke-width': 0.5 });
  return E('g', { class: 'shop', 'data-lit': lit ? 1 : 0 }, s);
}

// Parcels stacked by the shop door of each repo you committed to this week
// (up to 3 repos, the busiest first): one box for every 2 commits in the
// last 7 days, up to 6.
export function parcels(city, today) {
  const T = Date.parse((today || '2000-01-01') + 'T12:00:00Z'), days = Array.from({ length: 7 }, (_, k) => new Date(T - k * 864e5).toISOString().slice(0, 10));
  return city.filter((b) => b.repo && !b.repo.profile && !b.small && b.w >= 24)
    .map((b) => ({ b, n: b.repo.day_counts ? days.reduce((a, d) => a + (b.repo.day_counts[d] || 0), 0) : b.repo.days_since_push != null && b.repo.days_since_push <= 6 ? 1 : 0 }))
    .filter((q) => q.n > 0).sort((a, c) => c.n - a.n).slice(0, 3).map((q) => ({ ...q, boxes: Math.min(6, Math.ceil(q.n / 2)) }));
}
function drawParcels(t, ctx) {
  const list = parcels(ctx.city || [], ctx.data.today);
  const card = t.crisp ? t.win[t.win.length - 1] : '#c8955a', tape = t.crisp ? t.win[0] : '#8a5a2b', F = 1.3;
  let s = '', k = 0;
  for (const { b, boxes } of list) {
    const want = b.x + b.w - 8, x = streetSpot(t, ctx, want, 5.6 * F, 5.6 * F);
    if (x == null || Math.abs(x - want) > b.w / 2) continue;
    const rows = boxes >= 6 ? [3, 2, 1] : boxes >= 3 ? [boxes - 1, 1].filter(Boolean) : [boxes];
    if (boxes === 3) rows.splice(0, 2, 2, 1);
    if (boxes === 4) rows.splice(0, 2, 3, 1);
    if (boxes === 5) rows.splice(0, 2, 3, 2);
    let g = '';
    rows.forEach((n, r) => {
      for (let i = 0; i < n; i++) {
        const bx = r1(x - (n * 3.6) / 2 + i * 3.6), by = r1(221 - (r + 1) * 3.1);
        g += E('rect', { x: bx, y: by, width: 3.4, height: 3, fill: card, stroke: mixHex(card, '#000000', 0.3), 'stroke-width': 0.25 }) + E('rect', { x: r1(bx + 1.45), y: by, width: 0.5, height: 3, fill: tape });
      }
    });
    mark(ctx, 'parcels', x - 5.6 * F, up(221 - rows.length * 3.1, F), x + 5.6 * F, 221);
    s += E('g', { transform: atScale(x, F) }, g); k += boxes;
  }
  return k ? E('g', { class: 'parcels', 'data-boxes': k }, s) : '';
}

// A rooftop garden on each old repo you still work on: made a year or more
// ago and committed to in the last 30 days (up to 3, the most recently
// pushed first). It grows on the right half of the roof.
export function oldButActive(city, today) {
  const T = Date.parse((today || '2000-01-01') + 'T12:00:00Z'), days = Array.from({ length: 30 }, (_, k) => new Date(T - k * 864e5).toISOString().slice(0, 10));
  return city.filter((b) => b.repo && !b.repo.profile && !b.small && b.w >= 30 && b.repo.created_at && T - Date.parse(b.repo.created_at) >= 365 * 864e5 &&
    (b.repo.day_counts ? days.some((d) => (b.repo.day_counts[d] || 0) > 0) : b.repo.days_since_push != null && b.repo.days_since_push <= 30))
    .sort((a, c) => Date.parse(c.repo.pushed_at || 0) - Date.parse(a.repo.pushed_at || 0)).slice(0, 3);
}
function drawGardens(t, ctx) {
  const list = oldButActive(ctx.city || [], ctx.data.today).filter((b) => !roofTaken(ctx, b));
  if (!list.length) return '';
  const leaf = t.crisp ? [t.win[0], t.win[t.win.length - 1]] : ['#2f9e44', '#40c057', '#37b24d'], petals = t.crisp ? t.win : ['#ff6b6b', '#ffd43b', '#f783ac', '#ffffff'], wood = t.crisp ? mixHex(t.win[0], '#000000', 0.4) : '#8a5a2b';
  let s = '';
  for (const b of list) {
    const x0 = r1(b.x + b.w / 2 + 3), x1 = r1(b.x + b.w - 8), y = r1(b.y - 2);
    if (x1 - x0 < 8) continue;
    let g = E('rect', { x: x0, y: r1(y - 2.2), width: r1(x1 - x0), height: 2.2, rx: 0.4, fill: wood });
    const n = Math.floor((x1 - x0) / 3.2);
    for (let i = 0; i < n; i++) {
      const cx = r1(x0 + 1.6 + i * 3.2), h = [2.6, 3.6, 2.2, 3.1][i % 4];
      g += E('circle', { cx, cy: r1(y - 2.2 - h * 0.55), r: r1(1.2 + h * 0.18), fill: leaf[i % leaf.length] });
      if (i % 2 === 1) g += E('circle', { cx: r1(cx + 0.5), cy: r1(y - 2.4 - h), r: 0.6, fill: petals[(i >> 1) % petals.length] });
    }
    s += g;
  }
  return s ? E('g', { class: 'garden', 'data-n': list.length }, s) : '';
}

// A round stained-glass window high on your oldest repo (by creation date).
export function oldestRepo(city) {
  return city.filter((b) => b.repo && !b.repo.profile && !b.small && b.w >= 24 && b.repo.created_at).sort((a, c) => Date.parse(a.repo.created_at) - Date.parse(c.repo.created_at))[0] || null;
}
function drawRose(t, ctx, low) {
  const b = oldestRepo(ctx.city || []);
  if (!b) return '';
  const r = r1(clamp(b.w * 0.15, 5, 8)), cx = r1(b.x + b.w / 2 - (ctx.rich ? Math.min(5, b.w * 0.12) / 2 : 0));
  // It may sit lower than the other things on the walls, down to the
  // traffic lights' height, as long as it keeps clear of the lamps and of
  // the banners hung between them.
  const banners = low < 150 ? [{ x0: sx(LAMP_XS[0]), x1: sx(LAMP_XS[LAMP_XS.length - 1]), y0: 140, y1: 170 }] : [];
  const keep = [...(ctx.placed || []), ...(ctx.keepOut || []), ...LAMP_XS.map(sx).map((x) => ({ x0: x - 5, x1: x + 5, y0: 168, y1: 222 })), ...banners];
  let cy = null;
  for (let y = r1(b.y + 9 + r); y + r <= 184 && cy == null; y = r1(y + 2)) if (!keep.some((q) => q.x1 > cx - r - 1 && q.x0 < cx + r + 1 && q.y1 > y - r - 1 && q.y0 < y + r + 1)) cy = y;
  if (cy == null) { SCENE.rose = false; return ''; }
  const cols = t.crisp ? t.win : ['#e03131', '#1c7ed6', '#f59f00', '#2f9e44', '#9c36b5', '#1c7ed6', '#f59f00', '#e03131'], lead = mixHex(b.fill, '#000000', 0.55);
  let s = t.mode !== 'light' && !t.crisp ? E('circle', { cx, cy, r: r1(r + 2.5), fill: '#ffd8a8', opacity: 0.16 }) : '';
  s += E('circle', { cx, cy, r: r1(r + 0.8), fill: lead });
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * 2 * Math.PI, a1 = ((k + 1) / 8) * 2 * Math.PI, p = (a, rr) => `${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`;
    s += E('path', { d: `M${p(a0, r * 0.4)}L${p(a0, r)}A${r} ${r} 0 0 1 ${p(a1, r)}L${p(a1, r * 0.4)}z`, fill: cols[k % cols.length], stroke: lead, 'stroke-width': 0.45 });
  }
  s += E('circle', { cx, cy, r: r1(r * 0.4), fill: t.crisp ? t.win[0] : '#ffd43b', stroke: lead, 'stroke-width': 0.45 }) + E('circle', { cx, cy, r: r1(r * 0.14), fill: lead });
  mark(ctx, 'rose window', cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1);
  return E('g', { class: 'rose', 'data-repo': b.repo.private ? 'private' : b.repo.name }, s);
}

// Wind that picks up with today's contributions: none before the first, a
// breeze from 1, a wind from 4 and a strong wind from 10. Trees lean, flags
// beat faster, washing and flowers bend, and gusts cross the sky.
export function windLevel(data) {
  const n = (data.calendar || []).find((d) => d.date === data.today)?.count || 0;
  return n >= 10 ? 3 : n >= 4 ? 2 : n >= 1 ? 1 : 0;
}
const LEAN = [0, 5, 9, 14]; // degrees at each level
function drawGusts(t, ctx) {
  const lv = ctx.wind;
  if (!lv) return '';
  const R = rng(hash('wind:' + ctx.data.username)), color = t.crisp ? t.dwin || t.win[0] : t.mode === 'light' ? '#6f8fb5' : '#dbe7ff', n = lv * 2, dur = 13 - lv * 2.5;
  ctx.css.push(`@keyframes gust{0%{transform:translateX(-110px);opacity:0}12%,80%{opacity:1}100%{transform:translateX(${W + 40}px);opacity:0}}`);
  let s = '';
  for (let i = 0; i < n; i++) {
    const y = r1(TOP + 50 + ((i + R() * 0.8) / n) * 130), len = r1(34 + R() * 26), up = i % 2 ? 1 : -1;
    s += E('path', { d: `M0 ${y}h${len}q8 0 8 ${5 * up}t-6 ${3 * up}t-3 ${-4 * up}M${r1(len * 0.3)} ${r1(y + 5 * -up)}h${r1(len * 0.55)}`, style: anim('gust', dur + R() * 3, { delay: ((i + R() * 0.5) / n) * dur }) });
  }
  return E('g', { class: 'wind', 'data-level': lv, fill: 'none', stroke: color, 'stroke-width': 1, 'stroke-linecap': 'round', opacity: t.mode === 'light' ? 0.6 : 0.42 }, s);
}

// Snow piles up on the roof of each repo you haven't pushed to for 90 days,
// deeper the longer it's left (up to about a year), with icicles.
export function idleRoofs(city) {
  return city.filter((b) => b.repo && !b.repo.profile && !b.small && b.w >= 16 && b.repo.days_since_push != null && b.repo.days_since_push >= 90)
    .map((b) => ({ b, h: r1(clamp(3.5 + (b.repo.days_since_push - 90) / 60, 3.5, 8)) }));
}
function drawIdleSnow(t, ctx) {
  const list = t.weather === false ? [] : idleRoofs(ctx.city || []);
  if (!list.length) return '';
  const snow = t.crisp ? t.win[0] : '#f7faff', shade = t.crisp ? t.dwin || '#000000' : '#b7c8e0';
  const s = list.map(({ b, h }) => {
    const R = rng(hash('drift:' + b.repo.name)), x0 = r1(b.x - 1.5), x1 = r1(b.x + b.w + 1.5), y = r1(b.y + 1.5), n = Math.max(2, Math.round(b.w / 14)), sw = (x1 - x0) / n;
    let d = `M${x0} ${y}`;
    for (let i = 0; i < n; i++) {
      const top = r1(y - (h + 1.5) * (0.75 + R() * 0.45)), a = x0 + i * sw;
      d += `C${r1(a + sw * 0.1)} ${top} ${r1(a + sw * 0.9)} ${top} ${r1(a + sw)} ${r1(i === n - 1 ? y : y - h * 0.55)}`;
    }
    // icicles along the eave, clear of the house number on the left
    let ice = '';
    for (let x = b.x + 24; x < b.x + b.w - 3; x += 5 + R() * 5) ice += `M${r1(x)} ${y}h1.8l-0.9 ${r1(2 + R() * 2.6)}z`;
    return E('path', { d: d + 'z', fill: snow, stroke: shade, 'stroke-width': 0.4 }) + (ice ? E('path', { d: ice, fill: t.crisp ? snow : '#dcebff', stroke: shade, 'stroke-width': 0.2 }) : '');
  }).join('');
  return E('g', { class: 'drifts', 'data-n': list.length }, s);
}

// A solar eclipse on a day without contributions, once the morning fog has
// lifted (from noon); your first contribution brings the sun back. Drawn by
// the sun itself, in themes that have one.
export function eclipse(data) {
  return !data.public_only && !!(data.calendar || []).length && windLevel(data) === 0 && !foggy(data);
}

// A spire on the repo with the most commits ever (all of them, on its main
// branch). If the totals couldn't be read, the past year's commits decide.
export function mostCommits(city) {
  const all = city.filter((b) => b.repo && !b.repo.profile && !b.repo.fork && !b.small && b.w >= 20);
  const year = (b) => Object.values(b.repo.day_counts || {}).reduce((a, c) => a + c, 0);
  // "ever" only when no repo with commits is missing its total
  const known = all.some((b) => b.repo.total_commits != null) && all.every((b) => b.repo.total_commits != null || !year(b));
  const best = all.map((b) => ({ b, n: known ? b.repo.total_commits || 0 : year(b) })).sort((a, c) => c.n - a.n)[0];
  return best && best.n > 0 ? { ...best, ever: known } : null;
}
function drawSpire(t, ctx) {
  const top = mostCommits(ctx.city || []);
  SCENE.spire = false;
  if (!top) return '';
  const { b, n } = top, base = r1(b.y - 1), keep = [...(ctx.placed || []), ...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.keepOut || []), ...(ctx.boards || []), ...(ctx.lightBoxes || [])];
  let at = null;
  // in the open if it can; else in front of the Ferris wheel or the stadium,
  // which stand behind the buildings; at least 10 tall under a low sign
  const front = keep.filter((q) => !q.back && !['wheel', 'stadium', 'lighthouse'].includes(q.kind));
  for (const [list, lo] of [[keep, 16], [front, 10]]) for (let h = 30; h >= lo && !at; h -= 1) for (const f of [0.8, 0.7, 0.62, 0.9, 0.3, 0.38, 0.2, 0.1]) {
    const x = r1(b.x + b.w * f);
    if (x - 4 < b.x || x + 4 > b.x + b.w || list.some((q) => q.x1 > x - 4.5 && q.x0 < x + 4.5 && q.y1 > base - h - 1 && q.y0 < base - 0.5)) continue;
    at = { x, h }; break;
  }
  if (!at) return '';
  SCENE.spire = true;
  const { x, h } = at, steel = t.crisp ? t.dwin || t.win[0] : t.mode === 'light' ? '#8c97a6' : '#c3ccd8', lite = t.crisp ? t.win[0] : mixHex(steel, '#ffffff', 0.5), dark = t.crisp ? steel : mixHex(steel, '#000000', 0.35), gold = t.crisp ? t.win[0] : '#f2c14e';
  const y1 = r1(base - h * 0.2), y2 = r1(base - h * 0.38), tip = r1(base - h + 1.6);
  mark(ctx, 'spire', x - 4, base - h, x + 4, base);
  return E('g', { class: 'spire', 'data-commits': n, 'data-ever': top.ever ? 1 : 0 },
    E('path', { d: `M${r1(x - 4)} ${base}V${y1}h8V${base}zM${r1(x - 2.6)} ${y1}V${y2}h5.2V${y1}z`, fill: steel }) +
    E('path', { d: `M${r1(x - 1.8)} ${y2}L${x} ${tip}L${r1(x + 1.8)} ${y2}z`, fill: lite }) + E('path', { d: `M${x} ${y2}V${tip}L${r1(x + 1.8)} ${y2}z`, fill: dark }) +
    E('path', { d: `M${r1(x - 4.4)} ${y1}h8.8M${r1(x - 3)} ${y2}h6`, stroke: gold, 'stroke-width': 0.9 }) +
    E('circle', { cx: x, cy: tip, r: 1.3, fill: gold, class: 'tw', style: 'animation-duration:2.8s' }));
}

// Christmas lights along every roof in December. They twinkle on the repos
// you pushed to in the last 30 days and glow steadily on the rest.
export function xmasLights(data, city) {
  if (!/-12-\d\d$/.test(data.today || '')) return null;
  const roofs = city.filter((b) => b.repo && !b.small);
  return roofs.length ? { roofs, live: roofs.filter((b) => b.repo.days_since_push != null && b.repo.days_since_push <= 30) } : null;
}
function drawXmas(t, ctx) {
  const x = xmasLights(ctx.data, ctx.city || []);
  if (!x) return '';
  const cols = t.crisp ? [t.win[0], t.win[t.win.length - 1], t.beacon || t.win[0]] : ['#ff4d4d', '#ffd166', '#3ddc84', '#4dabf7'];
  // scallops of wire under the edge of the roof
  const wire = (b) => { const n = Math.max(2, Math.round(b.w / 12)), sw = b.w / n; return `M${r1(b.x)} ${r1(b.y - 0.8)}` + `q${r1(sw / 2)} 3.4 ${r1(sw)} 0`.repeat(n); };
  const gap = 5, strings = (roofs, live) => {
    if (!roofs.length) return '';
    const d = roofs.map(wire).join('');
    // the bulbs are the dots of one dashed line per colour
    const dots = (w, op) => cols.map((c, k) => E('path', { d, fill: 'none', stroke: c, 'stroke-width': w, opacity: op, ...(t.crisp ? { 'stroke-dasharray': `2 ${gap * cols.length - 2}` } : { 'stroke-linecap': 'round', 'stroke-dasharray': `0 ${gap * cols.length}` }), 'stroke-dashoffset': -(k * gap + 2),
      ...(live ? { class: 'tw', style: `animation-duration:${r1(1.7 + k * 0.45)}s;animation-delay:-${r1(k * 0.6)}s` } : {}) })).join('');
    return E('path', { d, fill: 'none', stroke: t.mode === 'light' ? '#3f7d4e' : '#1f4a2c', 'stroke-width': 0.5 }) + (t.mode !== 'light' && !t.crisp ? E('g', { opacity: 0.28 }, dots(4.4)) : '') + dots(1.9);
  };
  return E('g', { class: 'xmas', 'data-n': x.roofs.length, 'data-live': x.live.length }, strings(x.roofs.filter((b) => !x.live.includes(b)), false) + strings(x.live, true));
}

// New Year's Eve: the countdown board on the street lamp counts the hours to
// midnight where you live, and greets the new year the day after.
export function newYear(data) {
  const y = +(data.today || '').slice(0, 4), md = (data.today || '').slice(5);
  if (md === '12-31' && data.hour != null) { const h = 24 - data.hour; return { year: y + 1, h, text: h <= 1 ? `${y + 1} in <1h` : `${y + 1} in ${h}h` }; }
  return md === '01-01' ? { year: y, h: 0, text: `hello ${y}` } : null;
}

const commitsSince = (repo, todayISO, days) => {
  const end = Date.parse(todayISO + 'T12:00:00Z');
  return Object.entries(repo?.day_counts || {}).reduce((a, [d, n]) => { const k = Math.round((end - Date.parse(d + 'T12:00:00Z')) / 864e5); return a + (k >= 0 && k < days ? n : 0); }, 0);
};
// A cable car between your two most active repos of the last 30 days. The
// cable runs behind the city, so taller towers in between hide it.
export function cablePair(city, todayISO) {
  const top = city.filter((b) => b.repo && !b.repo.profile && !b.small && b.w >= 16).map((b) => ({ b, n: commitsSince(b.repo, todayISO, 30) })).filter((q) => q.n > 0).sort((a, c) => c.n - a.n).slice(0, 2);
  return top.length === 2 ? top.sort((a, c) => a.b.x - c.b.x) : null;
}
function drawCable(t, ctx) {
  const pair = cablePair(ctx.city || [], ctx.data.today);
  if (!pair) return '';
  const [A, B] = pair.map((q) => q.b), night = t.mode !== 'light', steel = night ? mixHex(t.far, '#ffffff', 0.45) : mixHex(t.far, '#000000', 0.4);
  // pylons near the far ends of the two roofs, just lower than a name sign
  const ax = r1(A.x + A.w * 0.3), bx = r1(B.x + B.w * 0.7), ay = r1(A.y - 12), by = r1(B.y - 12), mx = (ax + bx) / 2, my = (ay + by) / 2 + Math.min(12, (bx - ax) * 0.06);
  const at = (u) => [r1((1 - u) ** 2 * ax + 2 * u * (1 - u) * mx + u * u * bx), r1((1 - u) ** 2 * ay + 2 * u * (1 - u) * my + u * u * by)];
  const steps = Array.from({ length: 9 }, (_, k) => k / 8), span = bx - ax, dur = r1(clamp(span / 9, 12, 60));
  ctx.css.push(`@keyframes cable{${steps.map((u) => { const [x, y] = at(0.02 + u * 0.96); return `${r1(u * 100)}%{transform:translate(${x}px,${y}px)}`; }).join('')}}`);
  const pylon = (x, y, roof) => E('path', { d: `M${r1(x - 2.4)} ${r1(roof + 2)}L${x} ${y}L${r1(x + 2.4)} ${r1(roof + 2)}M${r1(x - 3)} ${y}h6`, stroke: steel, 'stroke-width': 1, fill: 'none' }) + E('circle', { cx: x, cy: y, r: 1.2, fill: steel });
  const glass = night ? t.lamp || '#ffe08a' : '#eaf6ff', cabs = t.crisp ? [t.win[0], t.win[t.win.length - 1]] : ['#e5484d', '#3b82f6'];
  const cab = (c, k) => E('g', { style: anim('cable', dur, { timing: 'linear', dir: k ? 'alternate-reverse' : 'alternate', delay: r1(dur * 0.35) }) },
    E('path', { d: 'M0 0v3', stroke: steel, 'stroke-width': 0.7 }) + E('rect', { x: -4, y: 3, width: 8, height: 6, rx: 1.5, fill: c }) + E('path', { d: 'M-3 4.2h2.6v2h-2.6zM0.4 4.2h2.6v2h-2.6z', fill: glass }));
  return E('g', { class: 'cable', 'data-commits': pair.map((q) => q.n).join() }, E('path', { d: `M${ax} ${ay}Q${r1(mx)} ${r1(my)} ${bx} ${by}`, stroke: steel, 'stroke-width': 0.8, fill: 'none' }) + pylon(ax, ay, A.y) + pylon(bx, by, B.y) + cabs.map(cab).join(''));
}

// A golden weather vane on the clock tower, its arrow pointing at the repo
// with the most commits this month.
export function monthsBest(city, todayISO) {
  const top = city.filter((b) => b.repo && !b.repo.profile).map((b) => ({ b, n: commitsSince(b.repo, todayISO, +(todayISO || '').slice(8, 10)) })).sort((a, c) => c.n - a.n)[0];
  return top?.n > 0 ? top : null;
}
function drawVane(t, ctx) {
  const top = monthsBest(ctx.city || [], ctx.data.today), at = ctx.vaneAt;
  SCENE.vane = !!(top && at);
  if (!SCENE.vane) return '';
  const { x, y } = at, gold = t.crisp ? t.win[0] : t.mode === 'light' ? '#c98a12' : '#ffd166', tx = top.b.x + top.b.w / 2, py = r1(y - 4.5);
  const deg = Math.round((Math.atan2(top.b.y - py, tx - x) * 180) / Math.PI);
  return E('g', { class: 'vane', 'data-deg': deg, 'data-commits': top.n }, E('path', { d: `M${r1(x)} ${r1(y)}V${py}`, stroke: gold, 'stroke-width': 0.9 }) +
    E('g', { transform: `rotate(${deg} ${r1(x)} ${py})` }, E('g', { style: 'transform-box:fill-box;transform-origin:50% 50%;animation:vane 5s ease-in-out infinite' },
      E('path', { d: `M${r1(x - 8)} ${py}h13`, stroke: gold, 'stroke-width': 1.1 }) + E('path', { d: `M${r1(x + 9)} ${py}l-5 -2.6v5.2zM${r1(x - 9)} ${r1(py - 2.4)}h3l1.6 2.4l-1.6 2.4h-3l1.2 -2.4z`, fill: gold }))));
}

// A warm glow along the horizon, stronger the more you've contributed today
// (full at 10).
export const horizonGlow = (data) => { const n = (data.calendar || []).find((d) => d.date === data.today)?.count || 0; return n ? r1(0.25 + 0.75 * Math.min(1, n / 10)) : 0; };
function drawGlow(t, ctx) {
  const k = t.weather === false || t.crisp ? 0 : horizonGlow(ctx.data);
  SCENE.glow = k > 0;
  if (!k) return '';
  const light = t.mode === 'light';
  let c = light ? '#ff9a5c' : '#ff7a3d', top = light ? '#ffd2a1' : '#ff4f7b';
  if (t.warm) [top, c] = t.warm; // drawn styles glow in their own ink
  ctx.defs.push(E('linearGradient', { id: 'warm', x1: 0, y1: 0, x2: 0, y2: 1 }, E('stop', { offset: 0, 'stop-color': top, 'stop-opacity': 0 }) + E('stop', { offset: 0.55, 'stop-color': top, 'stop-opacity': 0.35 }) + E('stop', { offset: 1, 'stop-color': c, 'stop-opacity': 0.95 })));
  return E('rect', { class: 'warm', 'data-k': k, x: 0, y: 0, width: W, height: GY, fill: 'url(#warm)', opacity: r1(k * (light ? 0.8 : 0.9) * 100) / 100 });
}

// Northern lights in every night theme once your streak reaches 30 days.
export const streakAurora = (data) => (data.streak || 0) >= 30;
function drawStreakAurora(t, ctx) {
  const own = t.features.some((f) => (Array.isArray(f) ? f[0] : f) === 'aurora');
  SCENE.aurora = streakAurora(ctx.data) && t.mode !== 'light' && t.weather !== false && !t.crisp && !own;
  if (!SCENE.aurora) return '';
  // (its own random stream, so the rest of the city stays as it was)
  return E('g', { class: 'northern', opacity: 0.4 }, FEATURES.aurora.draw({ ...ctx, R: rng(hash('northern:' + ctx.data.username)) }, {}));
}

// A gold ribbon on every streetlamp in a perfect week: a contribution on
// each of 7 days running, up to today (or yesterday, until today's first).
export function perfectWeek(data) {
  const cal = data.calendar || [], end = cal.length && cal[cal.length - 1].count > 0 ? cal.length : cal.length - 1;
  return end >= 7 && cal.slice(end - 7, end).every((d) => d.count > 0);
}
function drawRibbons(t, ctx) {
  if (!perfectWeek(ctx.data)) return '';
  const gold = t.crisp ? t.win[0] : '#ffc83d', deep = t.crisp ? t.win[0] : '#d9861a', y = 193;
  return E('g', { class: 'ribbons' }, LAMP_XS.map(sx).map((x) =>
    E('path', { d: `M${r1(x - 0.6)} ${y + 1}l-2.4 7l1.7 -0.9l1 1.5l1.3 -6.6zM${r1(x + 0.6)} ${y + 1}l2.4 7l-1.7 -0.9l-1 1.5l-1.3 -6.6z`, fill: deep }) +
    E('path', { d: `M${x} ${y}q-5.6 -4.4 -5.6 -0.2t5.6 1.4q5.6 2.8 5.6 -1.4t-5.6 0.2z`, fill: gold }) + E('circle', { cx: x, cy: r1(y + 0.4), r: 1.4, fill: deep })).join(''));
}

// A night watchman walks the pavement with a torch from 6 pm where you live,
// until your first contribution of the day.
export function watchman(data) {
  const n = (data.calendar || []).find((d) => d.date === data.today)?.count || 0;
  return !data.public_only && data.hour != null && data.hour >= 18 && n === 0;
}
function drawWatchman(t, ctx) {
  SCENE.watch = watchman(ctx.data) && !!t.hero;
  if (!SCENE.watch) return '';
  const coat = t.crisp ? mixHex(t.hero, '#000000', 0.35) : '#2f4468', skin = t.heroStyle === 'astronaut' ? '#e6ebf2' : '#c68642', beam = t.crisp ? t.win[0] : '#ffe9a8', dark = mixHex(coat, '#000000', 0.45);
  const leg = (dir) => E('g', { style: `transform-box:view-box;transform-origin:0px 212px;animation:leg .7s ease-in-out infinite alternate${dir ? '-reverse' : ''}` }, E('path', { d: 'M0 212v7.6h2', stroke: dir ? dark : coat, 'stroke-width': 2.1, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  const fig = E('path', { d: 'M6 208.2L40 203v17.5z', fill: beam, opacity: t.mode === 'light' ? 0.5 : 0.3 }) + E('ellipse', { cx: 36, cy: 220.4, rx: 9, ry: 1.5, fill: beam, opacity: 0.45 }) + leg(1) + leg(0) +
    E('path', { d: 'M-2.8 205.2q0 -2.6 2.6 -2.6h0.9q2.5 0 2.5 2.6l0.5 9h-6.9z', fill: coat }) + E('path', { d: 'M-3 210.6h6.4', stroke: dark, 'stroke-width': 0.8 }) +
    E('circle', { cx: 0.5, cy: 199.8, r: 2.6, fill: skin }) + E('path', { d: 'M-2.4 199.2q0.2 -3.2 2.9 -3.2t2.9 2.6h1.6v0.8z', fill: dark }) +
    E('path', { d: 'M0.6 205.6l1.6 2.6h2.4', stroke: coat, 'stroke-width': 1.7, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) + E('rect', { x: 4.2, y: 207.4, width: 3, height: 1.6, rx: 0.5, fill: '#aeb7c4' });
  return E('g', { class: 'watchman', style: anim('carL', 46, { delay: 21 }) }, fig);
}

// A free place on a roof for something `half` wide either side and `hs[0]`
// down to `hs[1]` tall: clear of signs, antennas, rooftop kit and whatever
// already stands there. The Ferris wheel and stadium are behind the roofs.
function roofX(ctx, b, half, [hi, lo], fracs) {
  const base = b.y - 1, kit = [];
  if (b.deco > 2) kit.push({ x0: b.x + 2, x1: b.x + 14, y0: b.y - b.deco, y1: b.y });
  if (b.repo?.open_issues > 0) kit.push({ x0: b.x + b.w - 8, x1: b.x + b.w, y0: b.y - 12, y1: b.y });
  const list = [...(ctx.placed || []), ...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.keepOut || []), ...(ctx.boards || []), ...(ctx.lightBoxes || []), ...kit].filter((q) => !q.back && !['wheel', 'stadium', 'lighthouse'].includes(q.kind));
  for (let h = hi; h >= lo; h -= 1) for (const f of fracs) {
    const x = r1(b.x + b.w * f);
    if (x - half < b.x || x + half > b.x + b.w) continue;
    if (!list.some((q) => q.x1 > x - half - 0.5 && q.x0 < x + half + 0.5 && q.y1 > base - h - 1 && q.y0 < base - 0.5)) return { x, h, base: r1(base) };
  }
  return null;
}
const ROOF_FRACS = [0.8, 0.7, 0.62, 0.88, 0.3, 0.38, 0.22, 0.14];

// Chimneys smoke on the repos you've committed to today (up to 4): one puff
// per commit, up to 6, and bigger puffs the more you commit.
export function smoking(city, todayISO) {
  return city.filter((b) => b.repo && !b.repo.profile && !b.small && b.w >= 16).map((b) => ({ b, n: b.repo.day_counts?.[todayISO] || 0 })).filter((q) => q.n > 0).sort((a, c) => c.n - a.n).slice(0, 4);
}
function drawChimneys(t, ctx) {
  let s = '', k = 0;
  for (const { b, n } of smoking(ctx.city || [], ctx.data.today)) {
    if (roofTaken(ctx, b)) continue;
    const at = roofX(ctx, b, 3, [9, 6], [...ROOF_FRACS].reverse());
    if (!at) continue;
    const { x, h, base } = at, brick = t.crisp ? t.dwin || t.win[0] : t.mode === 'light' ? '#a65b45' : '#8a4a3c', cap = t.crisp ? t.win[0] : mixHex(brick, '#ffffff', 0.25), smoke = t.crisp ? t.win[t.win.length - 1] : t.mode === 'light' ? '#9aa5b4' : '#cfd9ea';
    const puffs = Math.min(6, n), r = r1(2 + Math.min(10, n) * 0.18);
    mark(ctx, 'chimney', x - 3, base - h, x + 3, base);
    s += E('g', { class: 'chimney', 'data-commits': n, 'data-puffs': puffs },
      Array.from({ length: puffs }, (_, i) => E('circle', { cx: x, cy: r1(base - h - 1), r, fill: smoke, class: 'fb', opacity: 0, style: anim('puff', 4, { timing: 'ease-out', delay: r1((i * 4) / puffs + k * 0.7) }) })).join('') +
      E('rect', { x: r1(x - 2.2), y: r1(base - h), width: 4.4, height: h, fill: brick }) + E('path', { d: `M${r1(x - 2.2)} ${r1(base - h * 0.55)}h4.4M${r1(x - 2.2)} ${r1(base - h * 0.28)}h4.4`, stroke: mixHex(brick, '#000000', 0.3), 'stroke-width': 0.4 }) +
      E('rect', { x: r1(x - 3), y: r1(base - h - 0.8), width: 6, height: 1.6, rx: 0.3, fill: cap }));
    k++;
  }
  SCENE.chimneys = k;
  return s;
}

// A glass water tank on a roof fills with this week's contributions, Monday
// to today: full at your weekly goal (or at 30 without one).
export function tankLevel(data) {
  const today = Date.parse((data.today || '2000-01-01') + 'T12:00:00Z'), dow = (new Date(today).getUTCDay() + 6) % 7;
  const n = (data.calendar || []).filter((d) => { const k = Math.round((today - Date.parse(d.date + 'T12:00:00Z')) / 864e5); return k >= 0 && k <= dow; }).reduce((a, d) => a + (d.count || 0), 0);
  const full = Number(data.weekly_goal) > 0 ? Number(data.weekly_goal) : 30;
  return { n, full, k: Math.min(1, n / full) };
}
function drawTank(t, ctx) {
  SCENE.tank = false;
  let b = null, at = null;
  for (const [hi, lo] of [[20, 17], [16, 12]]) for (const c of [...(ctx.city || [])].filter((q) => q.repo && !q.small && q.w >= 24 && !roofTaken(ctx, q)).sort((p, q) => q.w - p.w || p.x - q.x)) if (!at && (at = roofX(ctx, c, 6.5, [hi, lo], ROOF_FRACS))) b = c;
  if (!at) return '';
  SCENE.tank = true;
  const { x, h, base } = at, lv = tankLevel(ctx.data), night = t.mode !== 'light', steel = t.crisp ? t.dwin || t.win[0] : night ? '#8fa0b8' : '#66748a', glass = t.crisp ? t.win[0] : night ? '#17263f' : '#eef6fd', water = t.crisp ? t.win[t.win.length - 1] : '#38a3ff';
  const top = base - h + 3, bot = base - 4, th = bot - top, wh = r1((th - 1) * lv.k), wy = r1(bot - 0.5 - wh);
  mark(ctx, 'water tank', x - 6.5, base - h, x + 6.5, base);
  let s = E('path', { d: `M${r1(x - 4.4)} ${base}V${r1(bot)}M${r1(x + 4.4)} ${base}V${r1(bot)}M${r1(x - 4.4)} ${base}L${r1(x + 4.4)} ${r1(bot)}M${r1(x + 4.4)} ${base}L${r1(x - 4.4)} ${r1(bot)}`, stroke: steel, 'stroke-width': 0.8, fill: 'none' }) +
    E('rect', { x: r1(x - 5.5), y: r1(top), width: 11, height: r1(th), rx: 1.2, fill: glass, opacity: 0.9 });
  if (wh > 0) s += E('rect', { x: r1(x - 5), y: wy, width: 10, height: wh, rx: 0.8, fill: water }) + E('path', { d: `M${r1(x - 5)} ${r1(wy + 0.4)}q1.25 -1 2.5 0t2.5 0t2.5 0t2.5 0`, stroke: mixHex(water, '#ffffff', 0.55), 'stroke-width': 0.7, fill: 'none', class: 'tw', style: 'animation-duration:3s' });
  // marks at a quarter, half and three quarters
  s += E('path', { d: [0.25, 0.5, 0.75].map((q) => `M${r1(x + 5.5)} ${r1(bot - th * q)}h-2`).join(''), stroke: steel, 'stroke-width': 0.5 }) +
    E('rect', { x: r1(x - 5.5), y: r1(top), width: 11, height: r1(th), rx: 1.2, fill: 'none', stroke: steel, 'stroke-width': 0.8 }) + E('path', { d: `M${r1(x - 6.3)} ${r1(top)}L${x} ${r1(top - 3)}L${r1(x + 6.3)} ${r1(top)}z`, fill: steel });
  return E('g', { class: 'tank', 'data-week': lv.n, 'data-full': lv.full }, s);
}

// Your initials as a constellation in the night themes, where the sky has
// room for them.
const STAR_LETTERS = { A: '0,6 2,0 4,6|1,3.6 3,3.6', B: '0,6 0,0 3,1 3,2.4 0,3 3.6,4.4 3,6 0,6', C: '4,1 2,0 0,2 0,4 2,6 4,5', D: '0,6 0,0 3,1 4,3 3,5 0,6', E: '4,0 0,0 0,6 4,6|0,3 3,3', F: '4,0 0,0 0,6|0,3 3,3', G: '4,1 2,0 0,2 0,4 2,6 4,5 4,3 2.4,3', H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '2,0 2,6', J: '4,0 4,4.6 2,6 0,5', K: '0,0 0,6|4,0 0,3.4 4,6', L: '0,0 0,6 4,6', M: '0,6 0,0 2,3 4,0 4,6', N: '0,6 0,0 4,6 4,0', O: '2,0 0,2 0,4 2,6 4,4 4,2 2,0', P: '0,6 0,0 4,0.8 4,2.6 0,3.4', Q: '2,0 0,2 0,4 2,6 4,4 4,2 2,0|2.6,4 4.4,6.4', R: '0,6 0,0 4,0.8 4,2.6 0,3.4 4,6', S: '4,0.6 1.6,0 0,1.6 4,4.2 2.4,6 0,5.2', T: '0,0 4,0|2,0 2,6', U: '0,0 0,4.6 2,6 4,4.6 4,0', V: '0,0 2,6 4,0', W: '0,0 1,6 2,3 3,6 4,0', X: '0,0 4,6|4,0 0,6', Y: '0,0 2,3 4,0|2,3 2,6', Z: '0,0 4,0 0,6 4,6' };
// A free place in the sky for a w x h box, as near x = want as possible:
// clear of the sun and moon, signs, boards, the top labels and the towers.
function skySpot(t, ctx, w, h, want, ys = [34, 40, 46, 52, 58, 66, 74, 84, 94]) {
  const ds = discs(ctx), tr = ctx.topRow, bl = ctx.billboard ? [{ x0: ctx.billboard.x, x1: ctx.billboard.x + ctx.billboard.pw, y0: ctx.billboard.y, y1: ctx.billboard.y + 27 }] : [];
  const keep = [...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.keepOut || []), ...(ctx.boards || []), ...bl, ...(ctx.placed || []).filter((q) => q.y0 < 150 && !(q.kind === 'blimp' && ctx.blimpLane)), ...(ctx.city || []).map((b) => ({ x0: b.x, x1: b.x + b.w, y0: b.y - 14, y1: GY }))];
  for (const y of ys.map((v) => TOP + v)) for (let d = 0; d < W; d += 6) for (const cx of [want + d, want - d]) {
    const x = cx - w / 2, box = { x0: x - 6, x1: x + w + 6, y0: y - 3, y1: y + h + 3 };
    if (box.x0 < 8 || box.x1 > W - 8 || (box.y0 < TOP + 28 && (box.x0 < tr.left || box.x1 > tr.right))) continue;
    if (keep.some((q) => q.x1 > box.x0 && q.x0 < box.x1 && q.y1 > box.y0 && q.y0 < box.y1) || ds.some((q) => q.x + q.r > box.x0 && q.x - q.r < box.x1 && q.y + q.r > box.y0 && q.y - q.r < box.y1)) continue;
    return { x: r1(x), y };
  }
  return null;
}

// A free place on a tower's front for something w x h, near the middle and
// no lower than `low` (above the street lamps).
function wallSpot(ctx, b, w, h, low = 150) {
  const list = [...(ctx.placed || []), ...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.boards || []).filter((q) => !q.back)];
  for (let y = b.y + 10; y + h <= low; y += 3) for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) {
    const x = r1(b.x + (b.w - w) * f);
    if (x < b.x + 1 || x + w > b.x + b.w - 1) continue;
    if (!list.some((q) => q.x1 > x - 1 && q.x0 < x + w + 1 && q.y1 > y - 1 && q.y0 < y + h + 1)) return { x, y: r1(y) };
  }
  return null;
}

// The special-day pieces (pieces.mjs) of one layer.
const HELP = { get W() { return W; }, GY, streetSpot, lowSpot, claimBack, roofX, skySpot, wallSpot, discs, roofTaken, GOAL: () => GOAL_ON,
  // (anything standing on the pavement joins the list the others keep clear of)
  mark(ctx, kind, x0, y0, x1, y1) { if (y1 > 200) STREET_KINDS.add(kind); mark(ctx, kind, x0, y0, x1, y1); },
  atScale: (x, k) => atScale(x, k), up: (y, k) => up(y, k), mix: (a, b, k) => mixHex(a, b, k) };

// A calm street: the things that stand there every day (none of them about
// today) take turns, one group a day, so each has room to be seen. Something
// with news stays whatever the day: a new star, or open issues. "street": "full" in the config shows everyone every day.
const SHIFTS = [['gate', 'fountain', 'newspaper', 'pets'], ['busstop', 'monument', 'busker', 'bins', 'mascot']];
// A city drawn from public data only (src/public.mjs) doesn't know the year's
// contributions, the streak, open issues or whether today was really quiet.
// Every piece that would say something about those stays away.
export const PUBLIC_OFF = ['newspaper', 'bins', 'monument', 'busker', 'meter', 'town', 'lighthouse', 'hills', 'heatmap', 'contribLegend',
  'plane', 'meteors', 'arch', 'sunrise', 'party', 'hero', 'tumble', 'records', 'patch', 'puddles'];
export function offDuty(data) {
  if (data.public_only) return new Set([...PUBLIC_OFF, ...(data.today ? SHIFTS[(Math.round(Date.parse(data.today) / 864e5) + 1) % 2] : [])]);
  if (data.street !== 'calm' || !data.today) return new Set();
  const off = new Set(SHIFTS[(Math.round(Date.parse(data.today) / 864e5) + 1) % 2]);
  if (data.new_star_days != null && data.new_star_days <= 14) off.delete('newspaper');
  if (openIssues(data)) off.delete('bins');
  return off;
}

function drawPieces(t, ctx, layer) {
  let s = '';
  for (const p of [...PIECES].sort((a, b) => !!b.first - !!a.first)) {
    if (p.layer !== layer || (['street', 'late', 'moving', 'under'].includes(layer) && !t.road) || ctx.off.has(p.id)) continue;
    const q = p.when(ctx.data, ctx.city || []), out = q && p.draw(t, ctx, q, HELP);
    if (!out) continue;
    SCENE.pieces[p.id] = q;
    s += E('g', { class: 'pc-' + p.id }, out);
  }
  return s;
}

function drawConstellation(t, ctx) {
  SCENE.stars = false;
  const name = [...initials(ctx.data.username)].filter((c) => STAR_LETTERS[c]).join('');
  if (!name || t.mode === 'light' || t.crisp || !t.stars) return '';
  const K = W < 900 ? 2.6 : 3.4, lw = 4 * K, gap = 2.4 * K, w = name.length * (lw + gap) - gap, h = 6 * K;
  const at = skySpot(t, ctx, w, h, W * 0.62, [70, 76, 84, 94, 62, 54, 46, 40, 34]);
  if (!at) return '';
  SCENE.stars = true;
  const R = rng(hash('constellation:' + name)), dots = new Map();
  let d = '';
  [...name].forEach((c, i) => STAR_LETTERS[c].split('|').forEach((line) => {
    d += 'M' + line.split(' ').map((q) => { const [a, b] = q.split(',').map(Number), x = r1(at.x + i * (lw + gap) + a * K), y = r1(at.y + b * K); dots.set(`${x},${y}`, [x, y]); return `${x} ${y}`; }).join('L');
  }));
  mark(ctx, 'constellation', at.x - 2, at.y - 2, at.x + w + 2, at.y + h + 2);
  return E('g', { class: 'constellation', 'data-name': name, fill: '#ffffff' }, E('path', { d, fill: 'none', stroke: t.stars, 'stroke-width': 0.5, opacity: 0.45 }) +
    [...dots.values()].map(([x, y]) => E('circle', { cx: x, cy: y, r: r1(0.9 + R() * 0.6), class: 'tw', style: twinkle(R, 2.5, 3) })).join(''));
}

// A cat naps on the roof of the repo you've left alone the longest (30 days
// or more), or the next one if that roof is full.
export const quietRoofs = (city) => city.filter((b) => b.repo && !b.repo.profile && !b.small && b.w >= 16 && b.repo.days_since_push >= 30).sort((a, c) => c.repo.days_since_push - a.repo.days_since_push || a.x - c.x);
function drawCat(t, ctx) {
  SCENE.cat = null;
  for (const b of quietRoofs(ctx.city || [])) {
    if (roofTaken(ctx, b)) continue;
    const at = roofX(ctx, b, 6, [8, 8], [0.68, 0.76, 0.6, 0.84, 0.3, 0.38, 0.22]);
    if (!at) continue;
    SCENE.cat = { name: b.repo.private ? 'a private repo' : b.repo.name, days: b.repo.days_since_push };
    const { x } = at, y = r1(b.y - 2.4), fur = t.crisp ? t.win[0] : t.mode === 'light' ? '#e08a3c' : '#f0a050', dark = mixHex(fur, '#000000', 0.35), ink = '#2a2018';
    mark(ctx, 'cat', x - 6, y - 5.6, x + 6, y);
    return E('g', { class: 'cat', 'data-days': b.repo.days_since_push },
      E('path', { d: `M${r1(x + 4)} ${r1(y - 1)}q2.6 0.4 1.6 -2.2`, stroke: fur, 'stroke-width': 1.3, fill: 'none', 'stroke-linecap': 'round', style: `transform-box:view-box;transform-origin:${r1(x + 4)}px ${r1(y - 1)}px;animation:sway 2.8s ease-in-out infinite` }) +
      E('g', { style: `transform-box:fill-box;transform-origin:50% 100%;animation:nap 3.6s ease-in-out infinite` }, E('path', { d: `M${r1(x - 3.4)} ${y}q-0.6 -4.2 3.6 -4.4q4.8 0 4.8 4.4z`, fill: fur }) + E('path', { d: `M${r1(x + 0.4)} ${r1(y - 4.2)}l0.3 1.6M${r1(x + 2.2)} ${r1(y - 3.9)}l0 1.5M${r1(x + 3.7)} ${r1(y - 2.9)}l-0.4 1.2`, stroke: dark, 'stroke-width': 0.6 })) +
      E('path', { d: `M${r1(x - 5.4)} ${r1(y - 3.3)}l0 -2l1.3 0.9h1.4l1.3 -0.9v2z`, fill: fur }) + E('ellipse', { cx: r1(x - 3.4), cy: r1(y - 2.1), rx: 2.2, ry: 1.9, fill: fur }) +
      E('path', { d: `M${r1(x - 4.7)} ${r1(y - 2.3)}q0.4 0.5 0.8 0M${r1(x - 3)} ${r1(y - 2.3)}q0.4 0.5 0.8 0`, stroke: ink, 'stroke-width': 0.35, fill: 'none' }));
  }
  return '';
}

// Cyclists ride along the kerb on busy days. The cars stand for your first 4
// contributions of the day; each one after that, up to the 9th, is a cyclist
// (the 10th brings the finish banner).
export function cyclists(data) {
  const n = (data.calendar || []).find((d) => d.date === data.today)?.count || 0;
  return clamp(n - 4, 0, 5);
}
function drawCyclists(t, ctx) {
  const n = cyclists(ctx.data);
  if (!n) return '';
  const cols = t.crisp ? t.win : ['#e5484d', '#ffd43b', '#3ddc84', '#4dabf7', '#b38aff'], skins = ['#8d5524', '#c68642', '#e0ac69'], tyre = t.mode === 'light' ? '#2b2f36' : '#0d1117', rim = '#aeb7c4', dur = 19;
  ctx.css.push('@keyframes pedal{to{transform:rotate(360deg)}}');
  let s = '';
  for (let i = 0; i < n; i++) {
    const c = cols[i % cols.length], skin = skins[i % 3], y = 225.5, r = 3.1;
    const wheel = (x) => E('circle', { cx: x, cy: y - r, r, fill: 'none', stroke: tyre, 'stroke-width': 1 }) + E('g', { style: `transform-box:view-box;transform-origin:${x}px ${r1(y - r)}px;animation:pedal .7s linear infinite` }, E('path', { d: `M${r1(x - r + 0.5)} ${r1(y - r)}h${r1(2 * r - 1)}M${x} ${r1(y - 2 * r + 0.5)}v${r1(2 * r - 1)}`, stroke: rim, 'stroke-width': 0.4 }));
    const leg = (dir, col) => E('g', { style: `transform-box:view-box;transform-origin:-1.2px 215.4px;animation:leg .35s ease-in-out infinite alternate${dir ? '-reverse' : ''}` }, E('path', { d: 'M-1.2 215.4l2.4 2.8l-1.2 3.6', stroke: col, 'stroke-width': 1.4, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    const fig = leg(1, mixHex(skin, '#000000', 0.3)) + wheel(-5) + wheel(5) +
      E('path', { d: 'M-5 222.4L-1.6 217.4H3.6L0.4 222.4zM0.4 222.4L-2 216M5 222.4L3.2 215.4l1.8 -0.4M-3.2 215.8h2.4', stroke: c, 'stroke-width': 0.9, fill: 'none', 'stroke-linejoin': 'round' }) + leg(0, skin) +
      E('path', { d: 'M-1.4 215.6L0.8 210.4', stroke: c, 'stroke-width': 3, 'stroke-linecap': 'round' }) + E('path', { d: 'M1 210.8l1.6 2.8l2 1.4', stroke: skin, 'stroke-width': 1.1, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) +
      E('circle', { cx: 2, cy: 207.2, r: 2, fill: skin }) + E('path', { d: 'M-0.4 206.8a2.5 2.5 0 0 1 4.9 -0.5z', fill: c });
    s += E('g', { style: anim('carL', dur, { delay: r1((i * dur) / 5 + 1.4 + (i % 2) * 0.8) }) }, fig);
  }
  return E('g', { class: 'cyclists', 'data-n': n }, s);
}

// Kids play cricket on the pavement on a Saturday or Sunday you contribute.
export function cricketDay(data) {
  const wd = new Date((data.today || '2000-01-03') + 'T12:00:00Z').getUTCDay();
  return (wd === 0 || wd === 6) && ((data.calendar || []).find((d) => d.date === data.today)?.count || 0) > 0;
}
function drawCricket(t, ctx) {
  SCENE.cricket = false;
  if (!cricketDay(ctx.data)) return '';
  // the pitch is shorter where the pavement is crowded
  let x = null, half = 0;
  for (half of [23, 19, 16]) if ((x = streetSpot(t, ctx, W * 0.86, half, half)) != null) break;
  if (x == null) return '';
  SCENE.cricket = true;
  const wood = t.crisp ? t.win[0] : '#e3b878', shirts = t.crisp ? [t.win[0], t.win[t.win.length - 1]] : ['#ffffff', '#4dabf7'], skin = ['#8d5524', '#c68642'], shorts = '#2b3a55', hair = '#1b1410', L = r1(x - half + 5), Rr = r1(x + half - 5), run = r1(Rr - L - 9);
  ctx.css.push(`@keyframes ball{0%{transform:translate(0,0)}22%{transform:translate(${r1(-run * 0.55)}px,8px)}34%{transform:translate(${-run}px,4px)}37%{transform:translate(${-run}px,3px);opacity:1}62%{transform:translate(${r1(-run * 0.2)}px,-26px);opacity:1}70%,100%{transform:translate(${r1(run * 0.2)}px,-32px);opacity:0}}@keyframes bat{0%,30%{transform:rotate(38deg)}38%,60%{transform:rotate(-62deg)}100%{transform:rotate(38deg)}}@keyframes bowl{0%{transform:rotate(-20deg)}30%{transform:rotate(70deg)}100%{transform:rotate(-200deg)}}`);
  const kid = (cx, shirt, sk, f) => E('path', { d: `M${r1(cx - 1)} 215.6v5.2h${1.2 * f}M${r1(cx + 1)} 215.6v5.2h${1.2 * f}`, stroke: sk, 'stroke-width': 1.2, fill: 'none', 'stroke-linecap': 'round' }) + E('rect', { x: r1(cx - 1.9), y: 214, width: 3.8, height: 2.6, rx: 0.5, fill: shorts }) +
    E('rect', { x: r1(cx - 2), y: 209.6, width: 4, height: 5.2, rx: 1.1, fill: shirt }) + E('circle', { cx, cy: 207.2, r: 2.1, fill: sk }) + E('path', { d: `M${r1(cx - 2.2)} 207a2.2 2.2 0 0 1 4.4 0q-2.2 -1.2 -4.4 0z`, fill: hair });
  const swing = (cx, cy, name, inner) => E('g', { style: `transform-box:view-box;transform-origin:${cx}px ${cy}px;animation:${name} 3.2s ease-in-out infinite` }, inner);
  const s = E('path', { d: `M${r1(L - 4.4)} 221v-7M${r1(L - 3)} 221v-7M${r1(L - 1.6)} 221v-7M${r1(L - 4.8)} 213.8h3.6`, stroke: wood, 'stroke-width': 0.7 }) +
    kid(r1(L + 3), shirts[0], skin[0], 1) + swing(r1(L + 4), 211, 'bat', E('path', { d: `M${r1(L + 4)} 211v2.6`, stroke: skin[0], 'stroke-width': 1.1, 'stroke-linecap': 'round' }) + E('rect', { x: r1(L + 3.1), y: 213.4, width: 1.8, height: 5.8, rx: 0.6, fill: wood })) +
    kid(Rr, shirts[1], skin[1], -1) + swing(Rr, 210.6, 'bowl', E('path', { d: `M${Rr} 210.6v-4.6`, stroke: skin[1], 'stroke-width': 1.1, 'stroke-linecap': 'round' })) +
    E('circle', { cx: r1(Rr - 1), cy: 207, r: 0.9, fill: t.crisp ? t.win[0] : '#e5484d', style: 'animation:ball 3.2s linear infinite' });
  mark(ctx, 'cricket', x - half, 204, x + half, 221.5);
  return E('g', { class: 'cricket' }, s);
}

// A stone monument with the year you founded your city: your first repo.
export function founded(data) {
  const made = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.fork && r.created_at).map((r) => r.created_at.slice(0, 10)).sort();
  return made.length ? +made[0].slice(0, 4) : null;
}
function drawMonument(t, ctx) {
  const y = founded(ctx.data);
  SCENE.monument = false;
  if (!y) return '';
  const x = streetSpot(t, ctx, W * 0.45, 8, 8);
  if (x == null) return '';
  SCENE.monument = true;
  const stone = t.crisp ? t.dwin || t.win[0] : t.mode === 'light' ? '#b9b2a4' : '#a39d92', lite = t.crisp ? t.win[t.win.length - 1] : mixHex(stone, '#ffffff', 0.35), dark = mixHex(stone, '#000000', 0.35), plate = t.crisp ? t.win[0] : '#3a2e1c', ink = t.crisp ? t.win[t.win.length - 1] : '#ffd166';
  mark(ctx, 'monument', x - 8, 192, x + 8, 221.5);
  return E('g', { class: 'monument', 'data-year': y },
    E('path', { d: `M${r1(x - 7.5)} 221.4v-2.4h15v2.4zM${r1(x - 6.4)} 219v-7.6h12.8v7.6z`, fill: stone }) + E('path', { d: `M${r1(x - 7)} 211.4h14v-1.4h-14z`, fill: lite }) +
    E('path', { d: `M${r1(x - 2.8)} 210L${r1(x - 1.8)} 195.6L${x} 192.6L${r1(x + 1.8)} 195.6L${r1(x + 2.8)} 210z`, fill: stone }) + E('path', { d: `M${x} 210V192.6L${r1(x + 1.8)} 195.6L${r1(x + 2.8)} 210z`, fill: dark, opacity: 0.6 }) +
    E('rect', { x: r1(x - 5.6), y: 212.4, width: 11.2, height: 5.4, rx: 0.5, fill: plate }) + E('text', { x, y: 216.8, 'font-family': 'monospace', 'font-size': 4.6, 'font-weight': 700, fill: ink, 'text-anchor': 'middle' }, `${y}`));
}

// A lighthouse stands behind the city in January. Its beam comes on with
// your first contribution of the new year.
export function lighthouse(data) {
  const day = data.today || '';
  if (day.slice(5, 7) !== '01') return null;
  return { lit: (data.calendar || []).some((d) => d.count > 0 && d.date <= day && d.date.slice(0, 7) === day.slice(0, 7)) };
}
function drawLighthouse(t, ctx) {
  const lh = lighthouse(ctx.data);
  SCENE.lighthouse = false;
  if (!lh || !ctx.city?.length) return '';
  const k = W < 900 ? 0.85 : 1, half = 8 * k, spot = lowSpot(t, ctx, half, 46 * k);
  if (!spot) return '';
  SCENE.lighthouse = true;
  claimBack(ctx, spot, half, 46 * k, 'lighthouse');
  const { cx, top } = spot, night = t.mode !== 'light', white = t.crisp ? t.win[t.win.length - 1] : night ? '#d5dbe6' : '#ffffff', red = t.crisp ? t.dwin || t.win[0] : night ? '#b8383d' : '#e5484d', lamp = t.crisp ? t.win[0] : '#ffe9a0', dark = '#2b3340';
  const X = (v) => r1(cx + v * k), Y = (v) => r1(top - v * k);
  // the tower narrows upwards, in red and white bands
  const wide = (v) => 5.4 - (v / 32) * 2.2;
  let s = '';
  for (let i = 0; i < 5; i++) { const a = i ? i * 6.4 : -10, b = (i + 1) * 6.4; s += E('path', { d: `M${X(-wide(a))} ${Y(a)}L${X(-wide(b))} ${Y(b)}H${X(wide(b))}L${X(wide(a))} ${Y(a)}z`, fill: i % 2 ? red : white }); }
  s += E('rect', { x: X(-4.6), y: Y(33.4), width: r1(9.2 * k), height: r1(1.6 * k), fill: dark }) + E('rect', { x: X(-2.6), y: Y(39), width: r1(5.2 * k), height: r1(5.6 * k), fill: lh.lit ? lamp : '#59626f' }) +
    E('path', { d: `M${X(-3.6)} ${Y(39)}L${X(0)} ${Y(43.4)}L${X(3.6)} ${Y(39)}zM${X(0)} ${Y(43)}V${Y(45.4)}`, fill: red, stroke: red, 'stroke-width': 0.5 });
  let beam = '';
  if (lh.lit) {
    const len = 130 * k;
    ctx.css.push('@keyframes beam{0%,100%{transform:scaleX(1)}50%{transform:scaleX(-1)}}');
    ctx.defs.push(E('linearGradient', { id: 'lhbeam', x1: 0, y1: 0, x2: 1, y2: 0 }, E('stop', { offset: 0, 'stop-color': lamp, 'stop-opacity': night ? 0.6 : 0.75 }) + E('stop', { offset: 1, 'stop-color': lamp, 'stop-opacity': 0 })));
    beam = E('path', { d: `M${X(0)} ${Y(36.8)}L${r1(cx + len)} ${Y(48)}V${Y(25.6)}L${X(0)} ${Y(35.6)}z`, fill: 'url(#lhbeam)', style: `transform-box:view-box;transform-origin:${r1(cx)}px ${Y(36)}px;animation:beam 9s ease-in-out infinite` }) + E('circle', { cx: r1(cx), cy: Y(36.2), r: r1(6 * k), fill: lamp, opacity: 0.35 });
  }
  return E('g', { class: 'lighthouse', 'data-lit': lh.lit ? 1 : 0 }, beam + s);
}

// Joggers run along the pavement while your streak lasts: one for a streak
// of a day or more, two from a week, three from two weeks. The longer the
// streak, the faster they run. They run the other way from you.
export function joggers(data) {
  const k = data.streak || 0;
  return k > 0 ? { n: k >= 14 ? 3 : k >= 7 ? 2 : 1, dur: r1(clamp(34 - k, 14, 33)) } : null;
}
function drawJoggers(t, ctx) {
  const j = joggers(ctx.data);
  if (!j || !t.hero) return '';
  const shirts = t.crisp ? t.win : ['#ff6b6b', '#4dabf7', '#ffd43b'], skins = t.heroStyle === 'astronaut' ? ['#e6ebf2'] : ['#8d5524', '#c68642', '#e0ac69'];
  let s = '';
  for (let i = 0; i < j.n; i++) {
    const shirt = shirts[(i + 1) % shirts.length], skin = skins[i % skins.length], shorts = '#2b2f36', shoe = '#f4f6fb', back = mixHex(skin, '#000000', 0.25);
    const sw = (o, name, dir, inner) => E('g', { style: `transform-box:view-box;transform-origin:0.2px ${o}px;animation:${name} .28s ease-in-out infinite alternate${dir ? '-reverse' : ''}` }, inner);
    const leg = (col, dir) => sw(211.6, 'leg', dir, E('path', { d: 'M0.2 211.6l2 3.6l-2 3.9h1.8', stroke: col, 'stroke-width': 1.7, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) +
      E('path', { d: 'M-0.4 220.2h2.6', stroke: shoe, 'stroke-width': 1.2, 'stroke-linecap': 'round' }));
    const arm = (col, dir) => sw(205.4, 'arm', dir, E('path', { d: 'M0.6 205.4l-1.2 2.8l2.9 -0.9', stroke: col, 'stroke-width': 1.3, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    // leaning into the run from the hips
    const upper = E('path', { d: 'M-1.8 205.8q0.4-2.6 2.6-2.4h0.8q2 0.3 1.8 2.6l-0.8 5h-4.6z', fill: shirt }) +
      E('circle', { cx: 1.6, cy: 200.6, r: 2.4, fill: skin }) + E('path', { d: 'M-0.8 200.6a2.4 2.4 0 0 1 4.7 -0.7q-2.4 -0.4 -4.7 0.7z', fill: shorts }) +
      E('circle', { cx: 3, cy: 200.3, r: 0.3, fill: shorts });
    let f = leg(back, 1) + E('g', { transform: 'rotate(12 0.2 211)' }, arm(back, 0) + upper + arm(skin, 1)) +
      E('rect', { x: -2.4, y: 210.2, width: 4.8, height: 2.4, rx: 0.6, fill: shorts }) + leg(skin, 0);
    // drawn facing right, flipped to run left
    f = E('g', { transform: 'scale(-1 1)' }, E('g', { style: anim('step', 0.28, { timing: 'ease-in-out' }) }, f));
    s += E('g', { style: anim('carR', j.dur, { delay: r1((i * j.dur) / j.n + 2.3) }) }, f);
  }
  return E('g', { class: 'joggers', 'data-n': j.n, 'data-dur': j.dur }, s);
}

// A comet crosses the sky on your best day of the month so far: a day with
// at least one contribution and none busier earlier this month.
export function cometDay(data) {
  const today = data.today || '', cal = (data.calendar || []).filter((d) => d.date.slice(0, 7) === today.slice(0, 7) && d.date <= today);
  const n = cal.find((d) => d.date === today)?.count || 0;
  return n > 0 && cal.every((d) => d.date === today || (d.count || 0) <= n);
}
function drawComet(t, ctx) {
  if (!cometDay(ctx.data)) return '';
  const w = 44, h = 16, ds = discs(ctx);
  const keep = [...(ctx.placed || []), ...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.keepOut || []), ...(ctx.boards || [])];
  let best = null;
  for (let y0 = TOP + 30; y0 <= TOP + 120; y0 += 4) for (let x0 = 12; x0 + w <= W - 12; x0 += 6) {
    const x1 = x0 + w, y1 = y0 + h;
    if (ds.some((q) => Math.max(x0 - q.x, 0, q.x - x1) ** 2 + Math.max(y0 - q.y, 0, q.y - y1) ** 2 < (q.r + 4) ** 2)) continue;
    if (keep.some((q) => q.x1 > x0 - 3 && q.x0 < x1 + 3 && q.y1 > y0 - 3 && q.y0 < y1 + 3)) continue;
    if (ctx.blimpLane && y1 > ctx.blimpLane[0] && y0 < ctx.blimpLane[1]) continue;
    if ((ctx.city || []).some((b) => b.x < x1 && b.x + b.w > x0 && b.y - 30 < y1)) continue;
    const score = y0 + Math.abs(x0 + w / 2 - W * 0.7) / 6;
    if (!best || score < best.score) best = { x0, y0, score };
  }
  if (!best) return '';
  const { x0, y0 } = best, hx = x0 + 4, hy = y0 + h - 4, night = t.mode !== 'light';
  const core = night ? '#ffffff' : '#fff7d6', tail = night ? '#bfe3ff' : '#6f9fd6';
  if (!ctx.cometDef) {
    ctx.cometDef = true;
    ctx.defs.push(E('linearGradient', { id: 'comet', x1: 0, y1: 1, x2: 1, y2: 0 }, E('stop', { offset: 0, 'stop-color': tail, 'stop-opacity': night ? 0.85 : 0.95 }) + E('stop', { offset: 1, 'stop-color': tail, 'stop-opacity': 0 })));
  }
  mark(ctx, 'comet', x0, y0, x0 + w, y0 + h);
  const dx = w - 6, dy = h - 6;
  return E('g', { class: 'comet', 'data-today': (ctx.data.calendar || []).find((d) => d.date === ctx.data.today)?.count },
    E('path', { d: `M${r1(hx - 1)} ${r1(hy + 2.2)}L${r1(hx + dx)} ${r1(hy - dy)}L${r1(hx + 2)} ${r1(hy - 1.6)}z`, fill: 'url(#comet)' }) +
    E('path', { d: `M${r1(hx)} ${r1(hy)}L${r1(hx + dx * 0.7)} ${r1(hy - dy - 1)}`, stroke: 'url(#comet)', 'stroke-width': 0.6 }) +
    E('circle', { cx: r1(hx), cy: r1(hy), r: 4, fill: tail, opacity: night ? 0.3 : 0.5 }) +
    E('circle', { cx: r1(hx), cy: r1(hy), r: 1.9, fill: core, class: 'tw', style: 'animation-duration:2.6s' }) +
    (night ? '' : E('circle', { cx: r1(hx), cy: r1(hy), r: 1.9, fill: 'none', stroke: '#e0a43a', 'stroke-width': 0.6 })));
}

// A gold trophy on the roof of the repo with the most commits this year,
// beside whatever else is up there.
export function trophyRepo(city, data) {
  const y = (data.today || '').slice(0, 4);
  let best = null, bn = 0;
  for (const b of city) {
    if (!b.repo?.day_counts || b.repo.profile || b.small || b.w < 20) continue;
    const n = Object.entries(b.repo.day_counts).reduce((a, [d, c]) => a + (d.startsWith(y) ? c : 0), 0);
    if (n > bn) { best = b; bn = n; }
  }
  return best && { b: best, n: bn };
}
function drawTrophy(t, ctx) {
  const tr = trophyRepo(ctx.city || [], ctx.data);
  if (!tr || roofTaken(ctx, tr.b)) return '';
  const b = tr.b, base = r1(b.y - 1), mid = b.x + b.w / 2, x0 = b.x + 3, tw = 8, th = 10;
  const ant = b.repo.open_issues > 0 ? b.x + b.w - Math.min(5, b.w / 4) : null;
  const keep = [...(ctx.signBoxes || []), ...(ctx.signPoles || []), ...(ctx.placed || []).filter((q) => ['flag', 'bird', 'billboard', 'scoreboard'].includes(q.kind))];
  const xs = [b.deco > 2 ? x0 + 13 : x0, mid + 5, mid - 5 - tw, b.x + b.w - tw - 8];
  const x = xs.map(r1).find((c) => c >= b.x + 1 && c + tw <= b.x + b.w - 1 && (ant == null || c + tw < ant - 2 || c > ant + 3) &&
    !keep.some((q) => q.x1 > c - 1 && q.x0 < c + tw + 1 && q.y1 > base - th - 1 && q.y0 < base));
  if (x == null) return '';
  const gold = t.crisp ? t.win[t.win.length - 1] : '#f2c14e', deep = mixHex(gold, '#7a4a00', 0.45), lite = mixHex(gold, '#ffffff', 0.55), wood = t.crisp ? t.win[0] : '#5a3a22';
  const c = x + tw / 2;
  mark(ctx, 'trophy', x, base - th, x + tw, base);
  return E('g', { class: 'trophy', 'data-commits': tr.n },
    E('rect', { x: r1(c - 3), y: r1(base - 2), width: 6, height: 2, rx: 0.4, fill: wood }) +
    E('path', { d: `M${r1(c - 1.8)} ${r1(base - 2)}h3.6l-0.8 -1.2h-2z M${r1(c - 0.5)} ${r1(base - 3.2)}h1v-1.8h-1z`, fill: deep }) +
    E('path', { d: `M${r1(c - 3)} ${r1(base - 9.6)}h6q0 4.6 -3 4.6t-3 -4.6z`, fill: gold }) +
    E('path', { d: `M${r1(c - 3)} ${r1(base - 8.8)}q-2 0 -1.6 1.6q0.4 1.2 2 1.2M${r1(c + 3)} ${r1(base - 8.8)}q2 0 1.6 1.6q-0.4 1.2 -2 1.2`, stroke: gold, 'stroke-width': 0.7, fill: 'none' }) +
    E('path', { d: `M${r1(c - 1.9)} ${r1(base - 9)}q0.2 2.6 1.2 3.2`, stroke: lite, 'stroke-width': 0.6, fill: 'none' }) +
    E('circle', { cx: r1(c + 1.6), cy: r1(base - 9.4), r: 0.5, fill: '#ffffff', class: 'tw', style: 'animation-duration:2.2s' }));
}

// A window cleaner's cradle hangs on the repo you pushed to last, once you've
// committed to it today: it starts just above the street lamps and climbs a
// step higher with each commit today (the top at 8).
export function cleanerLevel(b, today) {
  if (!b?.repo || b.small || b.w < 24) return 0;
  const n = b.repo.day_counts ? b.repo.day_counts[today] || 0 : b.repo.days_since_push === 0 ? 1 : 0;
  return Math.min(8, n);
}
function drawCleaner(t, ctx, low) {
  const b = lastPushed(ctx.city || []), n = cleanerLevel(b, ctx.data.today);
  if (!n) return '';
  const top = b.y + 32;
  if (top > low) return '';
  const yb = r1(low - ((low - top) * (n - 1)) / 7), cx = r1(b.x + b.w * 0.66), hw = 6.5;
  const rope = mixHex(t.antenna || '#9aa4b2', '#ffffff', 0.25), metal = t.crisp ? t.win[0] : '#9aa4b2', suit = t.crisp ? t.win[t.win.length - 1] : '#f59e0b';
  const skin = '#c68642', dark = '#2b2f36';
  let s = E('path', { d: `M${r1(cx - hw + 1)} ${r1(b.y + 0.5)}V${r1(yb - 4)}M${r1(cx + hw - 1)} ${r1(b.y + 0.5)}V${r1(yb - 4)}`, stroke: rope, 'stroke-width': 0.4 }) +
    E('path', { d: `M${r1(cx - hw + 1)} ${r1(b.y + 0.5)}v-2.6h-1.6M${r1(cx + hw - 1)} ${r1(b.y + 0.5)}v-2.6h-1.6`, stroke: metal, 'stroke-width': 0.8, fill: 'none' });
  // the worker, wiping the glass with a squeegee
  s += E('circle', { cx: r1(cx - 1.5), cy: r1(yb - 9.6), r: 1.4, fill: skin }) + E('path', { d: `M${r1(cx - 3)} ${r1(yb - 10.2)}a1.5 1.5 0 0 1 3 0z`, fill: '#ffd43b' }) +
    E('rect', { x: r1(cx - 2.8), y: r1(yb - 8.2), width: 2.6, height: 4.6, rx: 0.6, fill: suit }) +
    E('g', { style: `transform-box:view-box;transform-origin:${r1(cx - 0.6)}px ${r1(yb - 7.6)}px;animation:sweep 1.6s ease-in-out infinite alternate` },
      E('path', { d: `M${r1(cx - 0.6)} ${r1(yb - 7.6)}l2.6 -2.2`, stroke: skin, 'stroke-width': 0.8, 'stroke-linecap': 'round' }) + E('path', { d: `M${r1(cx + 1.4)} ${r1(yb - 11.2)}l1.4 1.6`, stroke: dark, 'stroke-width': 0.9 }));
  // the cradle: a rail and a platform, with a bucket
  s += E('path', { d: `M${r1(cx - hw)} ${r1(yb - 4)}h${r1(hw * 2)}M${r1(cx - hw)} ${r1(yb - 4)}v4M${r1(cx + hw)} ${r1(yb - 4)}v4M${r1(cx)} ${r1(yb - 4)}v4`, stroke: metal, 'stroke-width': 0.6 }) +
    E('rect', { x: r1(cx - hw - 0.4), y: r1(yb - 0.6), width: r1(hw * 2 + 0.8), height: 1.6, rx: 0.3, fill: mixHex(metal, '#000000', 0.25) }) +
    E('path', { d: `M${r1(cx + 1.6)} ${r1(yb - 0.6)}l0.3 -2.2h2.6l0.3 2.2z`, fill: '#3b82f6' });
  mark(ctx, 'cleaner', cx - hw - 0.4, yb - 11.4, cx + hw + 0.4, yb + 1);
  return E('g', { class: 'cleaner', 'data-level': n }, s);
}

// On New Year's Eve, lit windows spell your initials (3 x 5 windows a letter).
export function initials(username) {
  return (username || '').split(/[-_.\s]+/).filter(Boolean).map((w) => w[0].toUpperCase()).filter((c) => FONT3[c]).slice(0, 3).join('');
}
const LETTER_SLOT = '<g class="letter-slot"/>';
function drawInitials(t, ctx, letters, skip) {
  const gold = t.crisp ? t.win[t.win.length - 1] : '#ffd166', gx = t.windowGap, lim = 166;
  // Where n letters (3 windows wide, 1 apart, 5 rows) fit on a building: a
  // dark panel a window wider all round (as far as the building and the
  // street lamps allow), so they stand clear of the lit windows. It must not
  // cover anything already placed; columns are tried from the middle out.
  const fit = (b, n) => {
    const g = b.wgrid;
    if (!g || skip.includes(b) || !b.repo || b.repo.profile || b.repo.days_since_push >= 180) return null;
    const { xs, ys, ws } = g, sy = ws + 4.5, r0 = g.isNew ? 1 : 0, span = 4 * n - 1;
    if (xs.length < span || ys[r0 + 4] == null || ys[r0 + 4] + ws * 1.25 > lim) return null;
    const bot = ys[r0 + 5] != null && ys[r0 + 5] + ws * 1.25 <= lim ? sy : 2, mid = Math.floor((xs.length - span) / 2);
    for (let d = 0; d <= xs.length; d++) for (const c0 of [mid - d, mid + d]) for (const under of [bot, 1.5]) {
      if (c0 < 0 || c0 + span > xs.length) continue;
      const box = { x0: r1(Math.max(b.x + 1, xs[c0] - gx + ws / 2 - 2)), x1: r1(Math.min(b.x + b.w - 1, xs[c0 + span - 1] + gx + ws / 2 + 2)), y0: r1(Math.max(b.y + 8, ys[r0] - (r0 > 0 ? sy : 2))), y1: r1(ys[r0 + 4] + ws * 1.25 + under) };
      if (!(ctx.placed || []).some((q) => q.x1 > box.x0 && q.x0 < box.x1 && q.y1 > box.y0 && q.y0 < box.y1)) return { b, c0, r0, box };
    }
    return null;
  };
  const city = [...(ctx.city || [])].sort((a, c) => a.x - c.x);
  // all the letters on one building, the rightmost with room; else from the
  // right, as many of the remaining letters as each building has room for
  let groups = null;
  const one = city.map((b) => fit(b, letters.length)).filter(Boolean).pop();
  if (one) groups = [{ ...one, text: letters }];
  else {
    let left = letters;
    groups = [];
    for (const b of [...city].reverse()) {
      if (!left) break;
      for (let k = left.length; k >= 1; k--) {
        const f = fit(b, k);
        if (f) { groups.unshift({ ...f, text: left.slice(-k) }); left = left.slice(0, -k); break; }
      }
    }
    if (left) return '';
  }
  let s = '', glow = '';
  for (const { b, c0, r0, box, text } of groups) {
    const { xs, ys, ws } = b.wgrid;
    let on = '', dim = '';
    [...text].forEach((ch, n) => [...FONT3[ch]].forEach((bit, i) => {
      const wx = r1(xs[c0 + 4 * n + (i % 3)]), wy = r1(ys[r0 + Math.floor(i / 3)]), d = `M${wx} ${wy}h${r1(ws)}v${r1(ws * 1.25)}h${r1(-ws)}z`;
      if (bit === '1') on += d; else dim += d;
    }));
    mark(ctx, 'initials', box.x0, box.y0, box.x1, box.y1);
    glow += on;
    s += E('g', { class: 'initial', 'data-letter': text }, E('rect', { x: box.x0, y: box.y0, width: r1(box.x1 - box.x0), height: r1(box.y1 - box.y0), rx: 1, fill: mixHex(b.fill, '#000000', 0.5) }) +
      E('path', { d: dim, fill: (t.dwin !== 'wall' && t.dwin) || mixHex(b.fill, '#000000', 0.35), opacity: 0.6 }) + E('path', { d: on, fill: gold }));
  }
  if (ctx.rich && t.mode !== 'light') {
    if (!ctx.defs.some((d) => d.includes('id="wglow"'))) ctx.defs.push(E('filter', { id: 'wglow', x: -0.1, y: -0.1, width: 1.2, height: 1.2 }, E('feGaussianBlur', { stdDeviation: 2.2 })));
    s += E('path', { d: glow, fill: gold, opacity: 0.6, filter: 'url(#wglow)' });
  }
  return s;
}
const FONT3 = Object.fromEntries(Object.entries({
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011',
  H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101',
  O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111',
  V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110',
  6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
}));

// A small board hanging from a street lamp counts down to your next
// milestone of contributions this year: "34 to 250".
const MILESTONES = [25, 50, 100, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000];
export function nextMilestone(data) {
  const y = (data.today || '').slice(0, 4), total = (data.calendar || []).filter((d) => d.date.startsWith(y)).reduce((a, d) => a + (d.count || 0), 0);
  const next = MILESTONES.find((m) => m > total) ?? Math.ceil((total + 1) / 5000) * 5000;
  return { total, next, left: next - total };
}
function drawCountdown(t, ctx) {
  const ny = newYear(ctx.data);
  if (ctx.data.public_only && !ny) return '';
  const { next, left } = nextMilestone(ctx.data), text = ny ? ny.text : `${left} to ${next}`, bw = r1(text.length * 2.7 + 5), bh = 8.5, y0 = 179;
  const others = (x) => (ctx.placed || []).filter((q) => !(q.kind === 'lamp' && Math.abs((q.x0 + q.x1) / 2 - x) < 1));
  let at = null;
  for (const i of [1, 4, 3, 2, 5, 0]) {
    const lx = sx(LAMP_XS[i]);
    for (const side of [1, -1]) {
      const x0 = r1(side > 0 ? lx + 5 : lx - 5 - bw), x1 = x0 + bw;
      if (x0 < 4 || x1 > W - 4) continue;
      if (others(lx).some((q) => q.x1 > x0 - 1 && q.x0 < x1 + 1 && q.y1 > y0 - 3 && q.y0 < y0 + bh + 1)) continue;
      at = { lx, x0, side };
      break;
    }
    if (at) break;
  }
  if (!at) return '';
  const { lx, x0, side } = at, pole = t.lampPole || mixHex(t.antenna, '#000000', t.mode === 'light' ? 0.35 : 0.1);
  const arm = side > 0 ? `M${r1(lx + 0.8)} ${y0 - 2.5}h${r1(bw / 2 + 2)}` : `M${r1(lx - 0.8)} ${y0 - 2.5}h${r1(-bw / 2 - 2)}`, hx = r1(x0 + bw / 2);
  mark(ctx, 'countdown', x0, y0 - 3, x0 + bw, y0 + bh);
  return E('g', { class: 'countdown', 'data-next': next, 'data-left': left, ...(ny ? { 'data-year': ny.year } : {}), style: `transform-box:fill-box;transform-origin:50% 0;animation:sway 3.6s ease-in-out infinite` },
    E('path', { d: `${arm}M${r1(hx - 3)} ${y0 - 2.5}v2.5M${r1(hx + 3)} ${y0 - 2.5}v2.5`, stroke: pole, 'stroke-width': 0.6 }) +
    E('rect', { x: x0, y: y0, width: bw, height: bh, rx: 1, fill: t.mode === 'light' ? '#1f2937' : '#0e1726', stroke: '#e6b84a', 'stroke-width': 0.6 }) +
    E('text', { x: hx, y: r1(y0 + 6.1), 'font-family': 'monospace', 'font-size': 4.4, 'font-weight': 700, fill: '#ffd166', 'text-anchor': 'middle' }, text));
}

// A newspaper box on the pavement with yesterday's news: a new star in the
// last 14 days if there was one, else how many contributions you made
// yesterday.
export function headline(data) {
  if (data.new_star_days != null && data.new_star_days <= 14) return '★ new star!';
  const T = Date.parse((data.today || '2000-01-01') + 'T12:00:00Z'), y = new Date(T - 864e5).toISOString().slice(0, 10);
  const n = (data.calendar || []).find((d) => d.date === y)?.count || 0;
  return `${n} yesterday`;
}
function drawNewspaper(t, ctx) {
  const busy = (ctx.placed || []).filter((q) => STREET_KINDS.has(q.kind) && q.y1 > 190).map((q) => [q.x0 - 3, q.x1 + 3]);
  for (const m of monsterXs(t, ctx)) busy.push([m - 9, m + 9]);
  // the box, with the headline board mounted on top of it
  SCENE.news = false;
  const text = headline(ctx.data), bw = r1(Math.max(14, text.length * 2.2 + 3)), hw = bw / 2, want = W * 0.62;
  let x = null;
  for (let d = 0; d < W && x == null; d += 4) for (const c of [want + d, want - d]) {
    if (c - hw < 4 || c + hw > W - 4) continue;
    if (!busy.some(([a, b]) => c + hw > a && c - hw < b)) { x = r1(c); break; }
  }
  if (x == null) return '';
  SCENE.news = true;
  const box = t.crisp ? t.win[0] : '#2f6fdb', dark = mixHex(box, '#000000', 0.4), bx = r1(x - hw);
  let s = E('path', { d: `M${x - 3.6} 221v-3M${x + 3.6} 221v-3`, stroke: dark, 'stroke-width': 0.8 }) +
    E('rect', { x: x - 4.6, y: 208.6, width: 9.2, height: 9.6, rx: 0.8, fill: box }) +
    E('rect', { x: x - 3.4, y: 210, width: 6.8, height: 4, rx: 0.4, fill: '#eef1f5' }) +
    E('path', { d: `M${x - 2.6} 211h5.2M${x - 2.6} 212.1h3.6M${x - 2.6} 213.1h4.4`, stroke: '#7d8590', 'stroke-width': 0.4 }) +
    E('rect', { x: x - 1, y: 215.6, width: 2, height: 0.6, fill: dark }) +
    E('path', { d: `M${x - 2} 208.6v-1.6M${x + 2} 208.6v-1.6`, stroke: dark, 'stroke-width': 0.6 }) +
    E('rect', { x: bx, y: 197.4, width: bw, height: 9.6, rx: 0.6, fill: '#f6f1e3', stroke: '#2b2f36', 'stroke-width': 0.4 }) +
    E('text', { x, y: 200.5, 'font-family': 'serif', 'font-size': 2.6, 'font-weight': 700, fill: '#2b2f36', 'text-anchor': 'middle' }, 'DAILY COMMIT') +
    E('path', { d: `M${r1(bx + 1.5)} 201.4h${r1(bw - 3)}`, stroke: '#2b2f36', 'stroke-width': 0.3 }) +
    E('text', { x, y: 205.3, 'font-family': 'monospace', 'font-size': 3.6, 'font-weight': 700, fill: '#c0392b', 'text-anchor': 'middle' }, text);
  mark(ctx, 'newspaper', bx, 197.4, bx + bw, 221);
  return E('g', { class: 'newspaper', 'data-headline': text }, s);
}

// Repos you've committed to 7 days running (today or up to yesterday) get a
// neon "OPEN 24/7" sign.
export function openAllWeek(repo, today) {
  const c = repo?.day_counts;
  if (!c || repo.profile) return false;
  const T = Date.parse((today || '2000-01-01') + 'T12:00:00Z'), day = (k) => new Date(T - k * 864e5).toISOString().slice(0, 10);
  const from = c[day(0)] ? 0 : 1;
  for (let k = from; k < from + 7; k++) if (!c[day(k)]) return false;
  return true;
}

// An elevator runs up and down the side of your busiest repo this week, in a
// glass shaft; the busier the week, the faster it goes.
export function busiestThisWeek(city, today) {
  const T = Date.parse((today || '2000-01-01') + 'T12:00:00Z'), days = Array.from({ length: 7 }, (_, k) => new Date(T - k * 864e5).toISOString().slice(0, 10));
  let best = null, bn = 0;
  for (const b of city) {
    const c = b.repo?.day_counts;
    if (!c || b.repo.profile || b.small || b.w < 24) continue;
    const n = days.reduce((a, d) => a + (c[d] || 0), 0);
    if (n > bn) { best = b; bn = n; }
  }
  return best && { b: best, n: bn };
}
function drawElevator(t, ctx, low) {
  const bw = busiestThisWeek(ctx.city || [], ctx.data.today);
  if (!bw) return '';
  const { b, n } = bw, top = r1(b.y + 9), bot = r1(Math.min(low, GY - 8));
  if (bot - top < 20) return '';
  const free = (x0) => !(ctx.placed || []).some((q) => q.x1 > x0 - 0.5 && q.x0 < x0 + 6.5 && q.y1 > top && q.y0 < bot);
  const x0 = [r1(b.x + b.w - 8.5), r1(b.x + 2)].find(free);
  if (x0 == null) return '';
  const glass = t.mode === 'light' ? '#cfe3f3' : mixHex(b.fill, '#9fd3ff', 0.22), rail = mixHex(b.fill, t.mode === 'light' ? '#000000' : '#ffffff', 0.4), car = t.crisp ? t.win[t.win.length - 1] : '#ffd166';
  const dur = r1(clamp(14 - n * 0.4, 4, 14)), travel = r1(bot - top - 7);
  ctx.css.push(`@keyframes lift${Math.round(travel)}{0%,12%{transform:translateY(0)}50%,62%{transform:translateY(-${travel}px)}100%{transform:translateY(0)}}`);
  mark(ctx, 'elevator', x0, top, x0 + 6, bot);
  return E('g', { class: 'elevator', 'data-week': n, 'data-dur': dur },
    E('rect', { x: x0, y: top, width: 6, height: r1(bot - top), fill: glass, opacity: 0.85 }) +
    E('path', { d: `M${x0} ${top}v${r1(bot - top)}M${r1(x0 + 6)} ${top}v${r1(bot - top)}M${x0} ${top}h6`, stroke: rail, 'stroke-width': 0.6 }) +
    E('g', { style: `animation:lift${Math.round(travel)} ${dur}s ease-in-out infinite` },
      E('path', { d: `M${r1(x0 + 3)} ${top}V${r1(bot - 7)}`, stroke: rail, 'stroke-width': 0.3 }) +
      E('rect', { x: r1(x0 + 0.8), y: r1(bot - 7), width: 4.4, height: 6.4, rx: 0.4, fill: car }) +
      E('rect', { x: r1(x0 + 1.5), y: r1(bot - 6.2), width: 3, height: 2.4, rx: 0.3, fill: mixHex(car, '#000000', 0.35) })));
}

// Morning fog hangs over the city until your first contribution of the day,
// in the morning (before noon, your time).
export function foggy(data) {
  const n = (data.calendar || []).find((d) => d.date === data.today)?.count || 0;
  return !data.public_only && data.hour != null && data.hour < 12 && n === 0;
}
function drawFog(t, ctx) {
  if (!foggy(ctx.data)) return '';
  const light = t.mode === 'light', c = light ? '#ffffff' : mixHex(ctx.skyAt(150), '#c8d2e6', 0.7), op = light ? 0.5 : 0.42;
  if (!ctx.defs.some((d) => d.includes('id="fogblur"'))) ctx.defs.push(E('filter', { id: 'fogblur', x: -0.1, y: -0.5, width: 1.2, height: 2 }, E('feGaussianBlur', { stdDeviation: 4 })));
  const bands = [[126, 14], [150, 18], [174, 20], [196, 14]];
  return E('g', { class: 'morningfog', 'data-hour': ctx.data.hour, filter: 'url(#fogblur)' },
    bands.map(([y, h], i) => E('rect', { x: -300, y, width: W + 600, height: h, rx: h / 2, fill: c, opacity: r1(op * (i % 2 ? 0.8 : 1)), style: anim('fogm', 26 + i * 9, { timing: 'ease-in-out', dir: 'alternate', delay: i * 5 }) })).join(''));
}

// Fireworks go up over a repo on the day you create it, above its sign.
export function bornToday(city, today) {
  return city.filter((b) => b.repo && !b.repo.profile && (b.repo.created_at || '').slice(0, 10) === today);
}
function drawBirthFireworks(t, ctx) {
  const born = bornToday(ctx.city || [], ctx.data.today);
  if (!born.length) return '';
  const colors = ['#ffd166', '#ff7ad9', '#7ee787', '#79c0ff', '#ff9f43'], R = rng(hash('born:' + ctx.data.today));
  let s = '';
  born.slice(0, 3).forEach((b, j) => {
    const mid = b.x + b.w / 2, sign = (ctx.signBoxes || []).filter((q) => q.x1 > mid - 4 && q.x0 < mid + 4 && q.y1 <= b.y + 1);
    const top = Math.min(b.y - 16, ...sign.map((q) => q.y0 - 4));
    for (let i = 0; i < 3; i++) {
      const fx = r1(mid + (i - 1) * 14 + (R() - 0.5) * 6), rad = 14 + R() * 6, fy = r1(Math.max(TOP + 32 + rad, top - rad - R() * 10)), c = colors[(i + j * 2) % colors.length];
      let g = '';
      for (let a = 0; a < 14; a++) {
        const an = (a / 14) * Math.PI * 2;
        g += `M${r1(fx + Math.cos(an) * 4)} ${r1(fy + Math.sin(an) * 4)}L${r1(fx + Math.cos(an) * rad)} ${r1(fy + Math.sin(an) * rad)}`;
      }
      s += E('g', { class: 'fb', style: anim('burst', 2.6, { timing: 'ease-out', delay: r1(i * 0.87 + j * 0.4) }) }, E('path', { d: g, stroke: c, 'stroke-width': 1.7, 'stroke-linecap': 'round' }));
    }
  });
  return E('g', { class: 'birthday', 'data-repos': born.length }, s);
}

// A town sign at the edge of the city: its population is your contributions
// this year. Under it, a plaque for the most repos you've passed (10 bronze,
// 25 silver, 50 gold, 100 platinum), being unveiled the week a new repo
// takes you past it.
export function repoPlaque(data) {
  const total = data.total_repos ?? data.repo_count ?? (data.repos || []).length;
  const m = [100, 50, 25, 10].find((x) => total >= x);
  if (!m) return null;
  const T = Date.parse((data.today || '2000-01-01') + 'T12:00:00Z');
  const fresh = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.fork && r.created_at && T - Date.parse(r.created_at) <= 7.5 * 864e5).length;
  return { m, total, metal: { 10: '#c2814a', 25: '#c9d0d8', 50: '#e6b84a', 100: '#dff3ff' }[m], unveil: fresh > 0 && total - fresh < m };
}
function drawTown(t, ctx) {
  const busy = (ctx.placed || []).filter((q) => STREET_KINDS.has(q.kind) && q.y1 > 186).map((q) => [q.x0 - 3, q.x1 + 3]);
  for (const m of monsterXs(t, ctx)) busy.push([m - 9, m + 9]);
  const pop = nextMilestone(ctx.data).total, bw = r1(Math.max(30, String(pop).length * 3.4 + 20)), want = W - bw - 14;
  let x0 = null;
  for (let d = 0; d < W && x0 == null; d += 3) for (const c of [want + d, want - d]) {
    if (c < 4 || c + bw > W - 4) continue;
    if (!busy.some(([a, b]) => c + bw > a && c < b)) { x0 = r1(c); break; }
  }
  if (x0 == null) return '';
  const green = t.crisp ? t.win[0] : '#1f6f43', post = t.lampPole || mixHex(t.antenna, '#000000', t.mode === 'light' ? 0.35 : 0.1), cx = r1(x0 + bw / 2);
  let s = E('path', { d: `M${r1(x0 + 4)} 221V188M${r1(x0 + bw - 4)} 221V188`, stroke: post, 'stroke-width': 1.2 }) +
    E('rect', { x: x0, y: 184.4, width: bw, height: 13.6, rx: 1.2, fill: green, stroke: '#ffffff', 'stroke-width': 0.6 }) +
    E('text', { x: cx, y: 189.6, 'font-family': 'monospace', 'font-size': 3.2, fill: '#ffffff', 'text-anchor': 'middle', 'letter-spacing': 0.6 }, 'GITWORLD') +
    E('text', { x: cx, y: 196.2, 'font-family': 'monospace', 'font-size': 5.4, 'font-weight': 700, fill: '#ffffff', 'text-anchor': 'middle' }, `POP. ${pop}`);
  const pl = repoPlaque(ctx.data);
  if (pl) {
    const pw = 20, px = r1(cx - pw / 2), ink = mixHex(pl.metal, '#000000', 0.62);
    s += E('rect', { x: px, y: 200, width: pw, height: 7, rx: 1, fill: pl.metal, stroke: mixHex(pl.metal, '#000000', 0.3), 'stroke-width': 0.5 }) +
      E('text', { x: cx, y: 204.9, 'font-family': 'monospace', 'font-size': 3.4, 'font-weight': 700, fill: ink, 'text-anchor': 'middle' }, `${pl.m}+ REPOS`);
    if (pl.unveil) {
      // the red cloth just pulled back to one side, and a few sparkles
      s += E('path', { d: `M${r1(px + pw - 0.5)} 199.4q4.5 0.5 4 5q-0.3 3.5 1.4 5.2q-3.6 0.2 -4.4 -3.4q-0.5 -3 -1 -6.8z`, fill: '#c0392b' }) +
        [[px - 2, 200], [px + pw + 1, 198], [px + 3, 209]].map(([a, b], i) => E('circle', { cx: r1(a), cy: b, r: 0.7, fill: '#ffd166', class: 'tw', style: `animation-duration:${1 + i * 0.3}s` })).join('');
    }
  }
  mark(ctx, 'town sign', x0 - 1, 184, x0 + bw + (pl?.unveil ? 7 : 1), 221);
  return E('g', { class: 'town', 'data-pop': pop, 'data-plaque': pl?.m, 'data-unveil': pl?.unveil ? 1 : undefined }, s);
}

// The walker is you: they stroll in from the left, go into the building of
// the repo you pushed to most recently (its door lights up while you're
// inside), come back out and walk off to the right. Your profile repo is
// skipped: the bot pushes to it every hour.
export function lastPushed(city) {
  let best = null, bt = -Infinity;
  for (const b of city) {
    const ts = Date.parse(b.repo?.pushed_at);
    if (b.repo?.profile || Number.isNaN(ts)) continue;
    if (ts > bt) { bt = ts; best = b; }
  }
  return best;
}
// What the walker wears: "walker" in the config ({ "shirt": "#e03131", "hat":
// "cap" | "beanie" | "none" }), or a hat for the season where you live.
export function outfit(data) {
  const w = data.walker || {}, m = +(data.today || '').slice(5, 7), india = /Kolkata|Calcutta/.test(data.timezone || '');
  const season = [12, 1, 2].includes(m) ? 'beanie' : (india ? [4, 5, 6] : [6, 7, 8]).includes(m) ? 'cap' : 'none';
  return { shirt: /^#[0-9a-f]{6}$/i.test(w.shirt || '') ? w.shirt : null, hat: ['cap', 'beanie', 'none'].includes(w.hat) ? w.hat : season };
}
function drawWalker(t, ctx) {
  if (!t.hero) return '';
  const wear = outfit(ctx.data), c = (!t.crisp && wear.shirt) || t.hero, back = mixHex(c, '#000000', 0.3), style = t.heroStyle;
  // limbs swing from the hip and shoulder; knees bend as a leg goes back
  const joint = (origin, name, dir, inner) => E('g', { style: `transform-box:view-box;transform-origin:0.2px ${origin}px;animation:${name} .45s ease-in-out infinite alternate${dir ? '-reverse' : ''}` }, inner);
  const seg = (y1, y2, col, w) => E('line', { x1: 0.2, y1, x2: 0.2, y2, stroke: col, 'stroke-width': w, 'stroke-linecap': 'round' });
  const shoe = mixHex(c, '#000000', 0.62), skin = style === 'astronaut' ? c : !t.crisp && wear.shirt ? '#c68642' : mixHex(c, '#000000', 0.12);
  const leg = (col, dir) => joint(212, 'leg', dir, seg(212, 216.3, col, 2.3) + joint(216.3, 'knee', dir, seg(216.3, 220, col, 2) +
    E('path', { d: 'M-0.6 220.3h2.9', stroke: shoe, 'stroke-width': 1.5, 'stroke-linecap': 'round' })));
  const arm = (col, dir) => joint(205, 'arm', dir, seg(205, 208.3, col, 1.6) +
    E('g', { transform: 'rotate(-28 0.2 208.3)' }, seg(208.3, 211, col, 1.45) + E('circle', { cx: 0.2, cy: 211.4, r: 0.85, fill: skin })));
  let body = leg(back, 1) + arm(back, 0);
  if (style === 'astronaut') body += E('rect', { x: -4.4, y: 203.5, width: 3, height: 7, rx: 1, fill: '#c9d1d9' });
  body += E('path', { d: 'M-2.4 205.4q0-2.4 2.3-2.4h1.4q2.3 0 2.3 2.4l-0.3 6.9h-5.4z', fill: c }) + // torso with shoulders
    E('path', { d: 'M-2.3 211.2h5.2', stroke: back, 'stroke-width': 0.9 }); // belt
  body += leg(c, 0) + arm(c, 1);
  if (style === 'astronaut') body += E('circle', { cx: 0.4, cy: 199, r: 4.2, fill: c }) + E('rect', { x: 0.6, y: 197.3, width: 3.6, height: 2.8, rx: 1.4, fill: '#79c0ff' });
  else body += E('rect', { x: -0.3, y: 201.6, width: 1.4, height: 1.8, fill: skin }) + E('circle', { cx: 0.5, cy: 199.4, r: 2.9, fill: skin }) +
    E('path', { d: 'M-2.4 199.6a2.9 2.9 0 0 1 5.7 -0.8q-1.6 -0.9 -3.4 -0.4q-0.9 0.3 -1.2 1.6z', fill: shoe }) + // hair
    E('circle', { cx: 2.6, cy: 199.2, r: 0.35, fill: shoe }); // eye, looking where they walk
  if (style !== 'astronaut') {
    const hat = t.crisp ? shoe : wear.hat === 'cap' ? '#ffd43b' : '#e03131', trim = t.crisp ? c : mixHex(hat, '#ffffff', 0.45);
    if (wear.hat === 'cap') body += E('path', { class: 'hat', d: 'M-2.6 198.4a3 3 0 0 1 5.8 -0.7l2.4 0.4q0.5 0.6 -0.4 0.8z', fill: hat });
    if (wear.hat === 'beanie') body += E('path', { class: 'hat', d: 'M-2.7 198.6q0 -3.4 3.1 -3.5q3.1 0.1 3.1 3.5z', fill: hat }) + E('path', { d: 'M-2.8 198.7h6.4', stroke: trim, 'stroke-width': 1.1, 'stroke-linecap': 'round' }) + E('circle', { cx: 0.4, cy: 194.8, r: 1, fill: trim }) +
      E('path', { d: 'M-1.9 203h4.2M-1.2 203.2l-0.6 3.4', stroke: hat, 'stroke-width': 1.4, 'stroke-linecap': 'round' }); // and a scarf
  }
  if (style === 'umbrella') body += E('line', { x1: 2.4, y1: 192, x2: 2.4, y2: 207, stroke: '#ff4fd8', 'stroke-width': 0.9 }) + E('path', { d: 'M-7.6 193q10-12 20 0z', fill: '#ff4fd8' });
  // A street dog trots behind you while your streak lasts (2 days or more).
  let dog = '';
  if ((ctx.data.streak || 0) >= 2) {
    const fur = style === 'astronaut' ? '#c9d1d9' : t.crisp ? mixHex(c, '#000000', 0.35) : t.mode === 'light' ? '#8a5a35' : '#c89462', dark = mixHex(fur, '#000000', 0.4);
    const paw = (x, dir) => E('line', { x1: x, y1: 216.2, x2: x, y2: 220.4, stroke: dir ? dark : fur, 'stroke-width': 1.1, 'stroke-linecap': 'round',
      style: `transform-box:view-box;transform-origin:${x}px 216.2px;animation:leg .3s ease-in-out infinite alternate${dir ? '-reverse' : ''}` });
    dog = E('g', { class: 'dog', transform: 'translate(-12 0)' },
      paw(-3.2, 1) + paw(1.6, 1) +
      E('path', { d: 'M-4.6 214.4q0-1.6 1.8-1.8h4.4q1.6 0 1.8 1.6l0.2 1.8q0 1-1.2 1.1h-5.6q-1.4 0-1.4-1.2z', fill: fur }) + // body
      E('path', { d: 'M2.2 213.4l0.4-2.4q0.4-1.4 1.8-1.4h1.4l1.4 1.2q0.4 0.6-0.2 1l-1.6 0.6l-0.4 1.4z', fill: fur }) + // head and snout
      E('path', { d: 'M3.4 209.8l-0.6-1.6l1.4 0.8z', fill: dark }) + E('circle', { cx: 5, cy: 211, r: 0.3, fill: '#111' }) +
      E('line', { x1: -4.4, y1: 213.4, x2: -6.6, y2: 211.2, stroke: fur, 'stroke-width': 1, 'stroke-linecap': 'round', style: 'transform-box:view-box;transform-origin:-4.4px 213.4px;animation:wag .25s ease-in-out infinite alternate' }) +
      paw(-3.8, 0) + paw(1, 0));
  }
  const fig = E('g', { style: anim('step', 0.45, { timing: 'ease-in-out' }) }, body) + dog;

  // Timing: walk at 24px/s; stop at the door, go in for 5s, come back out.
  const v = 24, x0 = -30, x1 = W + 30, b = lastPushed(ctx.city);
  if (!b) {
    ctx.css.push(`@keyframes walk{from{transform:translateX(${x0}px)}to{transform:translateX(${x1}px)}}`);
    return E('g', { class: 'walker', style: anim('walk', r1((x1 - x0) / v)) }, fig);
  }
  const dx = r1(b.x + b.w / 2 - 1), tin = (dx - x0) / v, stop = 0.5, fade = 0.4, inside = 5, tout = (x1 - dx) / v, rest = 3;
  const T = tin + stop + 2 * fade + inside + tout + rest, P = (s) => r1((s / T) * 100);
  const k1 = P(tin), k2 = P(tin + stop), k3 = P(tin + stop + fade), k4 = P(tin + stop + fade + inside), k5 = P(tin + stop + 2 * fade + inside), k6 = P(T - rest);
  ctx.css.push(`@keyframes walk{0%{transform:translateX(${x0}px);opacity:1}${k1}%,${k2}%{transform:translateX(${dx}px);opacity:1}${k3}%,${k4}%{transform:translateX(${dx}px);opacity:0}${k5}%{transform:translateX(${dx}px);opacity:1}${k6}%,100%{transform:translateX(${x1}px);opacity:1}}` +
    `@keyframes door{0%,${k2}%{opacity:0}${k3}%,${k4}%{opacity:1}${k5}%,100%{opacity:0}}`);
  const door = E('rect', { class: 'door', x: r1(dx - 3.5), y: 201, width: 7, height: 9, rx: 1, fill: t.lamp, opacity: 0, style: anim('door', r1(T)) });
  return door + E('g', { class: 'walker', style: anim('walk', r1(T)) }, fig);
}

// Cars: one for each contribution you made today (up to 4), so the road
// is empty in the morning and fills up as you work. They drive in two
// lanes; when the tram is out (open pull requests) they keep to the top
// lane and leave the tram its track.
function drawCars(t, ctx) {
  const today = (ctx.data.calendar || []).find((d) => d.date === ctx.data.today)?.count || 0;
  const n = Math.min(4, today);
  if (!n) return '';
  const tram = (ctx.data.prs || 0) > 0 && t.events !== false && t.events?.tram !== false;
  const colors = [t.beacon, ...t.win].filter(Boolean);
  const night = t.mode !== 'light', light = t.lamp || '#ffe08a', tyre = '#1b1f24', hub = '#a7b0bd';
  const lanes = { top: { b: 233.5, anim: 'carL', dur: 11 }, low: { b: 247, anim: 'carR', dur: 13 } };
  const cars = Array.from({ length: n }, (_, k) => (tram || k % 2 === 0 ? 'top' : 'low'));
  const left = { top: cars.filter((l) => l === 'top').length, low: cars.filter((l) => l === 'low').length }, seen = { top: 0, low: 0 };
  const y = (b, d) => r1(b - d); // a height above the road
  return cars.map((lane, k) => {
    const { b, anim: name, dur } = lanes[lane], i = seen[lane]++;
    const body = colors[(k * 3 + 1) % colors.length], dark = mixHex(body, '#000000', 0.5), glass = mixHex(body, '#0b1020', 0.72), shine = mixHex(body, '#ffffff', 0.3);
    // wheels turn at the speed the car drives: one turn per 2πr of road
    const spin = r1((2 * Math.PI * 2.9 * dur) / (W + 160) * 100) / 100;
    const wheel = (cx, r) => E('circle', { cx, cy: y(b, r), r, fill: tyre }) + E('circle', { cx, cy: y(b, r), r: r1(r * 0.55), fill: hub }) +
      E('g', { class: 'spin', style: `transform-box:fill-box;transform-origin:center;animation:spin ${spin}s linear infinite` },
        E('path', { d: `M${cx - r * 0.55} ${y(b, r)}h${r1(r * 1.1)}M${cx} ${r1(b - r - r * 0.55)}v${r1(r * 1.1)}`, stroke: tyre, 'stroke-width': 0.45 })) +
      E('circle', { cx, cy: y(b, r), r: 0.45, fill: tyre });
    let g;
    if (t.rickshaws && k % 2 === 0) {
      // an auto-rickshaw, nose to the right: a green body with a yellow
      // canopy, an open side with the driver and a passenger, three wheels
      // (two seen from the side)
      const green = '#1f9d55', yellow = '#ffcc33', canvas = '#22252b';
      g = E('path', { d: `M1 ${y(b, 3)}V${y(b, 8.6)}Q1 ${y(b, 9.4)} 1.8 ${y(b, 9.4)}H19.6L22.6 ${y(b, 8.4)}Q26.4 ${y(b, 7.2)} 27 ${y(b, 4.4)}V${y(b, 3)}H25.6A2.8 2.8 0 0 0 20 ${y(b, 3)}H10.2A2.8 2.8 0 0 0 4.6 ${y(b, 3)}Z`, fill: green }) +
        E('path', { d: `M1.4 ${y(b, 9.4)}V${y(b, 15.4)}Q1.4 ${y(b, 17)} 3.2 ${y(b, 17)}H18.8Q20.6 ${y(b, 17)} 21.2 ${y(b, 15.6)}L23 ${y(b, 8.6)}H20.6L19.6 ${y(b, 14.2)}H3.6V${y(b, 9.4)}Z`, fill: yellow }) +
        E('path', { d: `M2.6 ${y(b, 17)}H19`, stroke: canvas, 'stroke-width': 1.3, 'stroke-linecap': 'round' }) +
        E('rect', { x: 3.6, y: y(b, 14.2), width: 16, height: 4.8, fill: glass }) +
        E('circle', { cx: 7.4, cy: y(b, 12.4), r: 1.25, fill: shine }) + E('rect', { x: 6.2, y: y(b, 11.2), width: 2.4, height: 2, rx: 0.6, fill: shine }) + // passenger
        E('circle', { cx: 16.6, cy: y(b, 12.6), r: 1.15, fill: shine }) + E('rect', { x: 15.5, y: y(b, 11.4), width: 2.2, height: 2.2, rx: 0.6, fill: shine }) + // driver
        E('path', { d: `M19.4 ${y(b, 10.4)}l1.8 -0.6`, stroke: canvas, 'stroke-width': 0.6 }) + // handlebar
        E('path', { d: `M20.8 ${y(b, 14.4)}L19.8 ${y(b, 9.6)}`, stroke: mixHex(yellow, '#000000', 0.3), 'stroke-width': 0.5 }) +
        E('rect', { x: 25.6, y: y(b, 7.4), width: 1.4, height: 1.4, rx: 0.4, fill: light }) + E('rect', { x: 0.7, y: y(b, 8.2), width: 0.9, height: 1.6, rx: 0.3, fill: '#ff4d4d' }) +
        (night ? E('path', { d: `M27.2 ${y(b, 6.7)}l16 -3v6.4z`, fill: light, opacity: 0.18 }) : '') +
        wheel(7.4, 2.4) + wheel(22.8, 2.4);
    } else if (t.heroStyle === 'astronaut') {
      // a moon or Mars rover: a cabin on three big wheels, with a dish
      g = E('rect', { x: 2, y: y(b, 14), width: 28, height: 8, rx: 2, fill: body }) + E('rect', { x: 18, y: y(b, 12.6), width: 9, height: 4, rx: 1, fill: glass }) +
        E('rect', { x: 2, y: y(b, 7.4), width: 28, height: 1.2, fill: dark }) + E('line', { x1: 8, y1: y(b, 14), x2: 6, y2: y(b, 21), stroke: dark, 'stroke-width': 1.1 }) +
        E('path', { d: `M2.6 ${y(b, 21.6)}q3.6 4 7.4 -1z`, fill: shine }) + E('rect', { x: 29.4, y: y(b, 11.6), width: 1.6, height: 1.8, fill: light }) +
        [6, 16, 26].map((wx) => wheel(wx, 3.4)).join('');
    } else {
      // a car seen from the side, nose to the right: a long bonnet in front
      // with the headlight, the cabin set back, a short boot behind with the
      // brake light; wheels in their arches, two doors
      const shell = `M0.8 ${y(b, 3)}V${y(b, 8.2)}Q0.8 ${y(b, 9.6)} 2.2 ${y(b, 9.8)}L4.6 ${y(b, 10)}L7.6 ${y(b, 13.6)}Q8.1 ${y(b, 14.2)} 8.9 ${y(b, 14.2)}H17.4Q18.2 ${y(b, 14.2)} 18.8 ${y(b, 13.6)}` +
        `L22.6 ${y(b, 9.8)}L31.6 ${y(b, 9)}Q33.4 ${y(b, 8.7)} 33.4 ${y(b, 7)}V${y(b, 3)}H30.3A3.8 3.8 0 0 0 22.7 ${y(b, 3)}H11.3A3.8 3.8 0 0 0 3.7 ${y(b, 3)}Z`;
      g = E('path', { d: shell, fill: body }) +
        E('path', { d: `M8.5 ${y(b, 9.8)}L10.6 ${y(b, 13.1)}H13.6V${y(b, 9.8)}Z`, fill: glass }) +
        E('path', { d: `M14.6 ${y(b, 9.8)}V${y(b, 13.1)}H17.9L21.2 ${y(b, 9.8)}Z`, fill: glass }) +
        E('path', { d: `M9.2 ${y(b, 14.1)}H17`, stroke: shine, 'stroke-width': 0.6 }) +
        E('path', { d: `M7.9 ${y(b, 9.6)}V${y(b, 6.8)}M14.1 ${y(b, 9.8)}V${y(b, 3.2)}M22.4 ${y(b, 9.7)}V${y(b, 4.4)}M1 ${y(b, 4.4)}H3.6M11.4 ${y(b, 3.6)}H22.6M30.4 ${y(b, 4.4)}H33.2`, stroke: dark, 'stroke-width': 0.45, fill: 'none' }) +
        E('rect', { x: 11.4, y: y(b, 8.6), width: 1.6, height: 0.5, rx: 0.25, fill: dark }) + E('rect', { x: 19.4, y: y(b, 8.6), width: 1.6, height: 0.5, rx: 0.25, fill: dark }) +
        E('rect', { x: 21.3, y: y(b, 10.6), width: 1.6, height: 1.1, rx: 0.4, fill: dark }) +
        E('rect', { x: 32.1, y: y(b, 8.2), width: 1.3, height: 1.5, rx: 0.3, fill: light }) + E('rect', { x: 0.8, y: y(b, 8.6), width: 1, height: 1.8, rx: 0.3, fill: '#ff4d4d' }) +
        (night ? E('path', { d: `M33.6 ${y(b, 7.4)}l18 -3.4v7z`, fill: light, opacity: 0.18 }) : '') +
        [7.5, 26.5].map((cx) => E('path', { d: `M${cx - 3.7} ${y(b, 3)}A3.7 3.7 0 0 1 ${cx + 3.7} ${y(b, 3)}Z`, fill: '#0d1117', opacity: 0.75 })).join('') + // dark wheel arches
        wheel(7.5, 2.9) + wheel(26.5, 2.9);
    }
    // cars in the bottom lane drive the other way
    if (lane === 'low') g = E('g', { transform: 'translate(34 0) scale(-1 1)' }, g);
    return E('g', { class: 'car', style: anim(name, dur, { delay: r1((i * dur) / left[lane] + k * 0.7) }) }, g);
  }).join('');
}

// Monsters = your open issues (max 6). No open issues, no monsters.
function drawMonsters(t, ctx) {
  if (!t.monster) return '';
  const n = Math.min(6, ctx.data.issues || 0);
  const R = rng(hash('mon:' + ctx.data.username));
  let s = '';
  for (let m = 0; m < n; m++) {
    const mx = r1(sx(60 + m * 140 + R() * 60)), c = t.monster;
    let body;
    if (t.monsterStyle === 'ghost') body = E('path', { d: `M${mx - 6} 220v-8a6 6 0 0 1 12 0v8l-2-2-2 2-2-2-2 2-2-2z`, fill: c });
    else body = E('path', { d: `M${mx - 6} 218q0-12 6-12t6 12z`, fill: c });
    s += E('g', { style: anim('bob', 1 + R(), { timing: 'ease-in-out' }) }, body + E('circle', { cx: mx - 2, cy: 212, r: 1.4, fill: t.monsterStyle === 'ghost' ? '#1a1030' : '#ffffff' }) + E('circle', { cx: mx + 2, cy: 212, r: 1.4, fill: t.monsterStyle === 'ghost' ? '#1a1030' : '#ffffff' }));
  }
  return s;
}

// The street on its own, to close the bottom of a README: this month's
// flowers, and today's cars and cyclists on the theme's road.
export function streetStrip(themeIn, data) {
  const t = resolveTheme(themeIn), keep = SCENE;
  SCENE = { pieces: {} };
  W = view.W = 900;
  const ctx = { t, R: rng(hash('strip:' + data.username)), data, city: [], windows: [], defs: [], css: [], placed: [], keepOut: [], off: offDuty(data) };
  let s = GROUNDS[t.ground.type](ctx, t.ground);
  if (t.road && ['road', 'bands', 'reflect'].includes(t.ground.type)) s += drawKerb(t, ctx);
  if (t.road) s += drawFlowers(t, ctx) + (t.lane ? E('path', { d: `M0 236h${W}`, stroke: t.lane, 'stroke-width': 1.5, 'stroke-dasharray': '14 12', opacity: 0.4 }) : '') + drawCyclists(t, ctx) + drawCars(t, ctx);
  SCENE = keep;
  const today = (data.calendar || []).find((d) => d.date === data.today)?.count || 0, title = `The street below ${data.username}'s GitWorld: ${today} contribution${today === 1 ? '' : 's'} today.`;
  const tidy = (str) => str.replace(/(-?\d+\.\d\d)\d+/g, (m) => String(Math.round(+m * 100) / 100));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 203 900 48" width="900" height="48" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>${CSS.split('\n').filter((l) => !l.startsWith('@keyframes') || /^@keyframes (carL|carR|spin)\{/.test(l)).join('\n') + ctx.css.join('')}</style>` +
    E('clipPath', { id: 'frame' }, E('path', { d: 'M0 203H900V239A12 12 0 0 1 888 251H12A12 12 0 0 1 0 239Z' })) + `<g clip-path="url(#frame)">${s.replace(/<[^>]+>/g, tidy)}</g></svg>`;
}

// opts.width: draw the city that wide (the phone version is narrower); the
// height stays the same.
export function render(themeIn, data, opts = {}) {
  W = view.W = opts.width || 900;
  try { return draw(themeIn, opts.width ? { ...data, width: W } : data); } finally { W = view.W = 900; }
}
function draw(themeIn, data) {
  lastLayout = [];
  const t = resolveTheme(themeIn);
  SCENE = { weather: t.weather !== false, rain: !ownWeather(t), road: !!t.road, pieces: {} };
  const R = rng(hash(data.username + ':' + t.name));
  GOAL_ON = !!weekProgress(data);
  const city = layoutCity(data).map((b) => ({ ...b }));
  // Things that cross the whole picture travel the narrower width too.
  const css0 = W === 900 ? [] : [`@keyframes tram{from{transform:translateX(${W + 20}px)}to{transform:translateX(-200px)}}`, `@keyframes drift{from{transform:translateX(-260px)}to{transform:translateX(${W + 260}px)}}`, `@keyframes carL{from{transform:translateX(-80px)}to{transform:translateX(${W + 80}px)}}`, `@keyframes carR{from{transform:translateX(${W + 80}px)}to{transform:translateX(-80px)}}`];
  const ctx = { t, R, data, city, windows: [], defs: [], css: css0, skyAt: (y) => t.sky[clamp(Math.floor(((y - TOP) / (GY - TOP)) * t.sky.length), 0, t.sky.length - 1)] };
  ctx.streakBlimp = streakText(data);
  ctx.off = offDuty(data);
  ctx.guests = SCENE.guests = t.road ? guestPlan(data, city, W) : null;
  const duty = (name, draw) => (ctx.off.has(name) ? '' : draw(t, ctx)); // see SHIFTS
  ctx.wind = t.weather === false ? 0 : windLevel(data);
  ctx.spireOn = mostCommits(ctx.city || [])?.b;
  // (not over a sky that follows the time of day: that one stays true to the clock)
  ctx.eclipse = t.weather !== false && !t.phase && eclipse(data);
  if (ctx.wind) { const a = LEAN[ctx.wind]; ctx.css.push(`@keyframes bend{0%,100%{transform:skewX(-${a}deg)}50%{transform:skewX(-${r1(a * 0.4)}deg)}}@keyframes flutter{0%,100%{transform:rotate(-${a * 2}deg)}50%{transform:rotate(-${r1(a * 0.7)}deg)}}`); }
  const feats = t.features.map((f) => (Array.isArray(f) ? { name: f[0], opts: f[1] || {} } : { name: f, opts: {} })).filter((f) => !data.public_only || !ctx.off.has(f.name));
  // Data events every theme shows unless it switches them off.
  const on = (e) => t.events !== false && t.events?.[e] !== false;
  for (const e of EVENTS) if (on(e)) feats.push({ name: e, opts: {} });
  ctx.heatOn = !ctx.off.has('heatmap') && feats.some((f) => f.name === 'heatmap');
  // (Smoking chimneys mean commits today in every theme: see drawChimneys.)
  // (A theme's own clouds still draw, so the random stream stays the same,
  // but the weather clouds below take their place.)
  const layer = (name) => feats.filter((f) => FEATURES[f.name].layer === name).map((f) => { const out = FEATURES[f.name].draw(ctx, f.opts); return (f.name === 'clouds' && t.weather !== false) || f.name === 'chimneySmoke' ? '' : out; }).join('');
  const p = [];

  // The two top labels, measured first so ui features can sit between them
  // and name signs can keep out of everything the ui layer will cover.
  // On a narrow city the labels get shorter until both fit: first the
  // left one, then the right one falls back to the streak.
  const fits = (l, r) => 10 + textW(l) + 16 + 8 + textW(r) + 16 + 10 <= W;
  // (a public-only city says so, whatever the theme's own labels are)
  const lefts = (data.public_only ? ["{user}'s gitworld", '{user}', data.username.slice(0, 16) + '…'] : [t.left, '{user} · {contributions} contributions', '{contributions} contributions']).map((x) => fmt(x, data));
  const rights = (data.public_only ? [`{repos} public repo${data.total_repos === 1 ? '' : 's'}`] : [t.right, '{streak}d streak']).map((x) => fmt(x, data));
  const [lt, rt] = rights.flatMap((r) => lefts.map((l) => [l, r])).find(([l, r]) => fits(l, r)) || [lefts[2], rights.at(-1)];
  const rw = textW(rt) + 16;
  const L = pill(10, TOP + 8, lt, t.pill.bg, t.pill.fg);
  const Rp = pill(W - rw - 10, TOP + 8, rt, t.pill.bg, t.pill.fg);
  ctx.topRow = { left: 10 + L.w, right: W - Rp.w - 10 };
  mark(ctx, 'label', 10, TOP + 8, 10 + L.w, TOP + 26); mark(ctx, 'label', W - Rp.w - 10, TOP + 8, W - 10, TOP + 26);
  ctx.keepOut = feats.flatMap((f) => FEATURES[f.name].reserve?.(ctx, f.opts) || []);

  // Richer drawing (gradient sky, deeper skyline, glow, shading, rooftop
  // details) in every theme except pixel-art ones. Decoration only: none of
  // it stands for data, and it draws from its own random stream so the
  // data-driven parts of the city stay exactly as before.
  const rich = (ctx.rich = t.rich !== false && !t.crisp);
  const DR = rng(hash('deco:' + data.username + ':' + t.name));

  // sky: one smooth gradient through the theme's colours (flat bands in
  // pixel themes), or a painted backdrop for themes that have one.
  const n = t.sky.length;
  if (rich && n > 1) {
    ctx.skyAt = (y) => { const f = clamp((y - TOP) / (GY - TOP), 0, 1) * (n - 1), i = Math.min(Math.floor(f), n - 2); return mixHex(t.sky[i], t.sky[i + 1], f - i); };
    ctx.defs.push(E('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, t.sky.map((c, i) => E('stop', { offset: r1(i / (n - 1)), 'stop-color': c })).join('')));
    p.push(E('rect', { x: 0, y: TOP, width: W, height: GY - TOP + 1, fill: 'url(#sky)' }));
  } else t.sky.forEach((c, i) => p.push(E('rect', { x: 0, y: TOP + (i * (GY - TOP)) / n, width: W, height: (GY - TOP) / n + 1, fill: c })));
  if (t.backdrop) p.push(E('image', { href: backdrop(t.backdrop), x: 0, y: TOP, width: W, height: GY - TOP + 1, preserveAspectRatio: 'xMidYMax slice', ...(t.crisp ? { style: 'image-rendering:pixelated' } : {}) }));
  // (Stars come from the same random stream as the windows: keep the calls
  // even when a painted backdrop has its own stars, so nothing reshuffles.)
  // Stars come in four sizes and twinkle at their own speeds; the brightest
  // few get a small sparkle. Over a painted sky they keep to its upper part
  // (clear of painted hills) and are a little fainter. Their own sizes and
  // speeds use a separate random stream.
  // (skyStars: a theme's night light adds stars its own sky doesn't have, from
  // a stream of their own, so nothing else moves.)
  if (t.stars || t.skyStars) {
    const tint = t.stars || t.skyStars, S = t.stars ? R : rng(hash('nightsky:' + t.name)), SR = rng(hash('stars:' + t.name)), stars = [];
    for (let i = 0; i < 60; i++) {
      const fx = S(), fy = S(), big = S() < 0.15; twinkle(S, 2, 3);
      const k = SR(), r = big ? (k < 0.4 ? 1.6 : 1.2) : k < 0.35 ? 0.45 : 0.8, spd = r1(1.2 + SR() * (r > 1 ? 5 : 3.5)), del = r1(SR() * 6);
      const cx = r1(fx * W), cy = r1(TOP + fy * (t.backdrop ? 150 : 220));
      // colour and fade come from the group; a star with a sparkle twinkles
      // as a pair, the rest carry their own timing
      const tw = { class: 'tw', style: `animation-duration:${spd}s;animation-delay:-${del}s` };
      if (r >= 1.6) stars.push(E('g', tw, E('circle', { cx, cy, r }) + E('path', { d: `M${cx - 3.2} ${cy}h6.4M${cx} ${r1(cy - 3.2)}v6.4`, stroke: tint, 'stroke-width': 0.4, opacity: 0.7 })));
      else stars.push(E('circle', { ...tw, cx, cy, r }));
    }
    if (t.mode !== 'light') p.push(E('g', { class: 'stars', fill: tint, opacity: t.backdrop ? r1(0.8 * (t.starsFade ?? 1)) : undefined }, stars.join('')));
  }
  // Hills from your year of contributions sit behind the sun, moon and city.
  // The hills and the far skyline drift slowly from side to side (a little
  // enlarged, so their edges never show).
  const drift = (name, dur, inner) => (inner ? E('g', { class: 'drift', style: `transform-box:fill-box;transform-origin:50% 100%;animation:${name} ${dur}s ease-in-out infinite alternate` }, inner) : '');
  if (on('hills') && !ctx.off.has('hills')) p.push(drift('paraA', 60, FEATURES.hills.draw(ctx)));
  p.push(drawStreakAurora(t, ctx), layer('sky'), drawRainbow(t, ctx), drawWeatherClouds(t, ctx, feats.find((f) => f.name === 'clouds')?.opts), drawGlow(t, ctx), STAR_SLOT, drawGusts(t, ctx));

  // far skyline (same shape in every theme), with a fainter, taller layer
  // behind it and a haze over the horizon in rich themes
  let farther = '', far = '';
  if (rich && !t.backdrop) {
    const XR = rng(hash('farther:' + data.username)), col = mixHex(t.far, ctx.skyAt(GY - 70), 0.55);
    for (let fx = -6; fx < W;) { const w = 12 + XR() * 24, h = 75 + XR() * 120; farther += E('rect', { x: fx, y: GY - h, width: w, height: h, fill: col }); fx += w + XR() * 2; }
  }
  const FR = rng(hash('far:' + data.username));
  for (let fx = 0; fx < W;) {
    const w = 18 + FR() * 30, h = 42 + FR() * 92;
    far += E('rect', { x: fx, y: GY - h, width: w, height: h, fill: t.far });
    fx += w;
  }
  p.push(drift('paraA', 75, farther), drift('paraB', 50, far));
  if (rich) {
    ctx.defs.push(E('linearGradient', { id: 'haze', x1: 0, y1: 0, x2: 0, y2: 1 }, E('stop', { offset: 0, 'stop-color': ctx.skyAt(GY), 'stop-opacity': 0 }) + E('stop', { offset: 1, 'stop-color': ctx.skyAt(GY), 'stop-opacity': t.mode === 'light' ? 0.35 : 0.5 })));
    p.push(E('rect', { x: 0, y: 80, width: W, height: GY - 80, fill: 'url(#haze)' }));
  }
  p.push(layer('back'));
  p.push(BLIMP_SLOT, WHEEL_SLOT); // filled in once the name signs are placed

  // buildings + windows
  // Every window is one day of that repo's life. Read a building like a
  // calendar: the bottom-left window is the oldest day, then left to right
  // along each floor, floor by floor up; the top-right window is today. A day
  // you committed to the repo lights its window, brighter the more commits
  // (4 levels: 1, 2-3, 4-6, 7+), in the theme's own colours. Today's window
  // flickers if you committed today. Bigger buildings show more days.
  // A repo whose daily history can't be read lights from the ground up as
  // high as it is recent instead.
  const DAY = 86400000, todayMs = Date.parse((data.today || '2000-01-01') + 'T12:00:00Z');
  const dayISO = (back) => new Date(todayMs - back * DAY).toISOString().slice(0, 10);
  const fill = (days) => (days == null ? 0.35 : clamp(1 - (Math.log10(1 + days) / Math.log10(401)) * 0.95, 0.05, 1));
  const density = clamp(t.lit * 1.9, 0.35, 0.95);
  const released = (r) => on('rocket') && r?.last_release_at && (todayMs - Date.parse(r.last_release_at)) / DAY <= 7.5;
  const glow = {}; // lit windows that glow, by colour (dark rich themes)
  // The city sleeps until your first contribution of the day: lit windows
  // stay dimmed and don't glow; once you contribute, every light comes on.
  const todayN = (data.calendar || []).find((d) => d.date === data.today)?.count || 0;
  const asleep = (ctx.asleep = on('lights') && !data.public_only && todayN === 0);
  // the plaque hangs above the street lamps' heads, and above the street
  // banners on days they're up
  const plaqueTop = yearRecap(data) || todayN >= 10 ? 133 : 155, missed = missedRepo(city, plaqueTop);
  const cleanB = cleanerLevel(lastPushed(city), data.today) ? lastPushed(city) : null;
  const letters = (data.today || '').endsWith('-12-31') ? initials(data.username) : '';
  const born0 = (b) => b.repo?.created_at && todayMs - Date.parse(b.repo.created_at) <= 7.5 * DAY;
  for (const b of city) {
    b.fill = t.buildings === 'language' ? (b.repo?.language_color || pick(R, t.fillers)) : pick(R, t.buildings);
    p.push(E('rect', { x: b.x, y: b.y, width: b.w, height: b.h, fill: b.fill, ...(t.outline ? { stroke: t.outline, 'stroke-width': 1.2, class: 'inked' } : {}) }));
    // Shade the right edge so towers read as solid blocks.
    if (rich) p.push(E('rect', { x: b.x + b.w - Math.min(5, b.w * 0.12), y: b.y, width: Math.min(5, b.w * 0.12), height: b.h, fill: '#000000', opacity: 0.16 }));
    if (!b.small) {
      const ws = t.windowSize, step = ws + 4.5;
      const counts = b.repo?.day_counts;
      // This building's 4 light levels: GitHub-light uses GitHub's greens;
      // other themes fade one theme colour (picked per repo) from dim to full.
      // Unlit windows: one colour, or (dwin 'wall') a darker shade of each wall.
      const dim = t.dwin === 'wall' ? mixHex(b.fill, '#000000', 0.24) : t.dwin;
      const dark = dim || mixHex(b.fill, '#000000', 0.35);
      const hue = t.win[hash('hue:' + (b.repo?.name || '')) % t.win.length];
      const levels = t.levels || (t.windowMode === 'contrib' ? t.win.slice(0, 4) : (t.mode === 'light' ? [0.6, 0.75, 0.88, 1] : [0.4, 0.62, 0.82, 1]).map((k) => mixHex(dark, hue, k)));
      const grid = [];
      // (the ground floor is a shop, so the windows stop above it)
      for (let wy = b.y + 8; wy < GY - 14; wy += step) for (let wx = b.x + 4; wx < b.x + b.w - ws - 2; wx += t.windowGap) grid.push([wx, wy]);
      // Calendar order: bottom row first, left to right.
      grid.sort((a, c) => c[1] - a[1] || a[0] - c[0]);
      const days = b.repo?.days_since_push, level = fill(days), late = days != null && days <= 1;
      // Windows of one colour are drawn as one path per building (much
      // smaller than a rect each); only twinkling windows stay separate.
      const wins = new Map(), box = (wx, wy) => `M${r1(wx)} ${r1(wy)}h${r1(ws)}v${r1(ws * 1.25)}h${r1(-ws)}z`;
      const addWin = (c, d) => wins.set(c, (wins.get(c) || '') + d);
      const lit = [];
      grid.forEach(([wx, wy], i) => {
        let c = null, flick = false;
        if (counts) {
          const back = grid.length - 1 - i, n = counts[dayISO(back)] || 0, lv = levelOf(n);
          if (lv) { c = levels[lv - 1]; flick = back === 0; }
        } else {
          const floor = (GY - wy) / b.h;
          if (floor <= level + (R() - 0.5) * 0.18 && R() < density) { c = pick(R, t.win); flick = late && floor > 0.7 && R() < 0.6; }
        }
        if (c) {
          if (flick) p.push(E('rect', { x: wx, y: wy, width: ws, height: ws * 1.25, fill: c, class: 'tw', style: 'animation-duration:1.6s', opacity: asleep ? 0.5 : undefined }));
          else addWin(c, box(wx, wy));
          ctx.windows.push({ x: wx, y: wy, s: ws, c });
          lit.push([wx, wy, i, c]);
          if (rich && t.mode !== 'light' && !flick && !asleep) glow[c] = (glow[c] || '') + `M${r1(wx)} ${r1(wy)}h${r1(ws)}v${r1(ws * 1.25)}h${r1(-ws)}z`;
        } else if (dim) addWin('dark:' + dim, box(wx, wy));
      });
      for (const [c, d] of wins) p.push(c.startsWith('dark:') ? E('path', { d, fill: c.slice(5) }) : E('path', { d, fill: c, opacity: asleep ? 0.5 : undefined }));
      // (kept for the New Year's Eve letters, placed once the banners are up)
      if (letters) b.wgrid = { xs: [...new Set(grid.map((g) => g[0]))].sort((a, c) => a - c), ys: [...new Set(grid.map((g) => g[1]))].sort((a, c) => a - c), ws, isNew: !!born0(b) };
      // Someone is at work in this repo today: one small figure at a desk
      // per commit today (up to 3), in the newest lit windows.
      const workers = b.repo && !b.repo.profile ? (counts ? Math.min(3, counts[data.today] || 0) : days === 0 ? 1 : 0) : 0;
      if (workers && lit.length) {
        const who = [...lit].sort((a, c) => c[2] - a[2]).slice(0, workers);
        let d = '';
        for (const [wx, wy] of who) {
          const hx = wx + ws * 0.5, hy = wy + ws * 0.6, hr = ws * 0.17;
          d += `M${r1(hx - hr)} ${r1(hy)}a${r1(hr)} ${r1(hr)} 0 1 0 ${r1(2 * hr)} 0a${r1(hr)} ${r1(hr)} 0 1 0 ${r1(-2 * hr)} 0` +
            `M${r1(wx + ws * 0.2)} ${r1(wy + ws * 1.25)}a${r1(ws * 0.3)} ${r1(ws * 0.4)} 0 0 1 ${r1(ws * 0.6)} 0z`;
        }
        p.push(E('path', { class: 'workers', 'data-n': who.length, d, fill: mixHex(who[0][3], '#000000', 0.62), opacity: 0.85 }));
      }
      // The sky shows faintly in the glass: a small diagonal glint in the top
      // corner of every window, drawn as one repeating pattern laid over the
      // building's window grid (a few bytes, however many windows).
      if (t.dwin && !t.crisp && grid.length) {
        if (!ctx.glint) {
          ctx.glint = true;
          ctx.defs.push(E('pattern', { id: 'glint', width: t.windowGap, height: r1(ws + 4.5), patternUnits: 'userSpaceOnUse' },
            E('path', { d: `M0 0h${r1(ws * 0.7)}l${r1(-ws * 0.7)} ${r1(ws * 0.9)}z`, fill: mixHex(ctx.skyAt(110), '#ffffff', t.mode === 'light' ? 0.55 : 0.3) })));
        }
        const xs = grid.map((g) => g[0]), ys = grid.map((g) => g[1]), gx = Math.min(...xs), gy = Math.min(...ys);
        p.push(E('rect', { class: 'glint', transform: `translate(${r1(gx)} ${r1(gy)})`, width: r1(Math.max(...xs) - gx + ws), height: r1(Math.max(...ys) - gy + ws), fill: 'url(#glint)', opacity: t.mode === 'light' ? 0.22 : 0.28 }));
      }
      if (ctx.guests && grid.length) {
        const xs = grid.map((g) => g[0]), ys = grid.map((g) => g[1]), gx = Math.min(...xs), gy = Math.min(...ys);
        p.push(goldWindows(t, ctx, b, { x: gx, y: gy, w: Math.max(...xs) - gx + ws, h: Math.max(...ys) - gy + ws * 1.25, ws, step }));
      }
      if (b.repo) p.push(drawShop(t, ctx, b));
      // A house number just under the roof: the repo's age in days.
      const born = b.repo?.created_at && Date.parse(b.repo.created_at);
      if (born && b.w >= 18) {
        const age = String(Math.max(0, Math.floor((todayMs - born) / DAY))), pw = r1(age.length * 3 + 3), px = r1(b.x + 3);
        const plate = t.crisp ? t.win[t.win.length - 1] : mixHex(b.fill, '#000000', t.mode === 'light' ? 0.5 : 0.55), ink = t.crisp ? t.win[0] : mixHex(b.fill, '#ffffff', 0.8);
        mark(ctx, 'house no', px, b.y + 2, px + pw, b.y + 7.4);
        p.push(E('g', { class: 'houseno', 'data-age': age }, E('rect', { x: px, y: r1(b.y + 2), width: pw, height: 5.4, rx: 0.8, fill: plate }) +
          E('text', { x: r1(px + pw / 2), y: r1(b.y + 6.3), 'font-family': 'monospace', 'font-size': 5, fill: ink, 'text-anchor': 'middle' }, age)));
      }
      // A neon NEW sign on a repo created in the last 7 days, top right of
      // its front (under the house number if the building is narrow).
      if (born && b.repo && !b.repo.profile && !b.repo.fork && todayMs - born <= 7.5 * DAY && b.w >= 18) {
        // (just below the roof line, clear of snow on the roof and the house number)
        const nw = 17, nx = r1(Math.max(b.x + 2, b.x + b.w - 4 - nw)), ny = r1(b.y + 9);
        const neon = t.mode === 'light' ? '#e5484d' : t.crisp ? t.beacon || t.win[0] : '#ff4fd8';
        mark(ctx, 'new sign', nx, ny, nx + nw, ny + 8);
        p.push(E('g', { class: 'newsign', ...(t.mode === 'light' ? {} : { style: anim('neon', 4.2, { delay: DR() * 4 }) }) },
          E('rect', { x: nx, y: ny, width: nw, height: 8, rx: 1.2, fill: t.mode === 'light' ? '#ffffff' : '#140a1e', stroke: neon, 'stroke-width': 0.7 }) +
          E('text', { x: r1(nx + nw / 2), y: r1(ny + 6.1), 'font-family': 'monospace', 'font-size': 6, 'font-weight': 700, fill: neon, 'text-anchor': 'middle' }, 'NEW')));
      }
      if (b.repo && openAllWeek(b.repo, data.today) && b.w >= 30) {
        // (under the house number, below the NEW sign's row if both)
        const ow = 26, ox = r1(b.x + 3), oy = r1(born0(b) && b.w < 52 ? b.y + 19 : b.y + 9), neon = t.mode === 'light' ? '#e5484d' : t.crisp ? t.beacon || t.win[0] : '#ff5a3d', ink = t.mode === 'light' ? '#2f9e5b' : '#3ddc84';
        mark(ctx, 'open sign', ox, oy, ox + ow, oy + 8);
        p.push(E('g', { class: 'open247', ...(t.mode === 'light' ? {} : { style: anim('neon', 5.4, { delay: DR() * 5 }) }) },
          E('rect', { x: ox, y: oy, width: ow, height: 8, rx: 1.2, fill: t.mode === 'light' ? '#ffffff' : '#140a1e', stroke: neon, 'stroke-width': 0.7 }) +
          E('text', { x: r1(ox + 2), y: r1(oy + 5.9), 'font-family': 'monospace', 'font-size': 4.6, 'font-weight': 700, fill: neon }, 'OPEN') +
          E('text', { x: r1(ox + ow - 2), y: r1(oy + 5.9), 'font-family': 'monospace', 'font-size': 4.6, 'font-weight': 700, fill: ink, 'text-anchor': 'end' }, '24/7')));
      }
      if (b === missed) {
        const d = b.repo.days_since_push, mw = Math.min(30, b.w - 4), fs = r1(Math.min(4.2, (mw - 3) / 6)), mh = r1(fs * 2.6), cx = r1(b.x + b.w / 2), my = r1(clamp(b.y + (GY - b.y) * 0.35, b.y + 16, plaqueTop));
        const paper = t.crisp ? t.win[t.win.length - 1] : '#f4efe6', ink = t.crisp ? t.win[0] : '#3a2a1a', nail = mixHex(b.fill, '#000000', 0.5);
        mark(ctx, 'misses you', cx - mw / 2, my - 5, cx + mw / 2, my + mh);
        p.push(E('g', { class: 'missed', 'data-days': d },
          E('path', { d: `M${r1(cx - mw / 2 + 4)} ${my}L${cx} ${r1(my - 4.4)}L${r1(cx + mw / 2 - 4)} ${my}`, stroke: nail, 'stroke-width': 0.4, fill: 'none' }) + E('circle', { cx, cy: r1(my - 4.4), r: 0.6, fill: nail }) +
          E('rect', { x: r1(cx - mw / 2), y: my, width: mw, height: mh, rx: 1, fill: paper, stroke: mixHex(paper, '#000000', 0.3), 'stroke-width': 0.4 }) +
          E('text', { x: cx, y: r1(my + fs * 1.1), 'font-family': 'monospace', 'font-size': fs, fill: ink, 'text-anchor': 'middle' }, 'misses you') +
          E('text', { x: cx, y: r1(my + fs * 2.2), 'font-family': 'monospace', 'font-size': fs, 'font-weight': 700, fill: '#c0392b', 'text-anchor': 'middle' }, `${d} days`)));
      }
      if (rich || released(b.repo)) {
        // A ledge along the roof, and maybe a water tank, AC units or a
        // stair hut on the roof's left side (the centre holds the name sign's
        // rod, the right corner the issue antenna).
        if (rich) p.push(E('rect', { x: b.x - 1, y: b.y - 2, width: b.w + 2, height: 3, fill: mixHex(b.fill, '#ffffff', 0.2) }));
        b.deco = 2;
        const kind0 = rich && b.w >= 24 ? Math.floor(DR() * 4) : 0, kind = roofTaken(ctx, b) ? 0 : kind0, x0 = b.x + 3, ink = mixHex(b.fill, '#000000', 0.35), lite = mixHex(b.fill, '#ffffff', 0.25);
        if (released(b.repo)) {
          // This repo published a release in the last 7 days: a rocket
          // launches from its roof, again and again.
          const rk = E('path', { d: `M${r1(x0)} ${r1(b.y - 3)}v-7q0-5 3-8q3 3 3 8v7z`, fill: '#f4f6fb' }) + E('path', { d: `M${r1(x0)} ${r1(b.y - 6)}l-2 4h2zM${r1(x0 + 6)} ${r1(b.y - 6)}l2 4h-2z`, fill: '#e2484f' }) +
            E('path', { d: `M${r1(x0 + 1)} ${r1(b.y - 3)}q2 7 4 0z`, fill: '#ffb347', class: 'fb', style: 'transform-origin:top;' + anim('flame', 0.2, { timing: 'ease-in-out' }) });
          p.push(E('rect', { x: x0 - 2, y: b.y - 3, width: 10, height: 1.5, fill: ink }) + E('g', { style: anim('launch', 7, { timing: 'ease-in', delay: DR() * 7 }) }, rk));
          b.deco = 21;
        } else if (kind === 1) {
          // a wooden water tank on legs: rounded staves with two hoops and a cone roof
          p.push(E('path', { d: `M${r1(x0 + 1)} ${r1(b.y - 2)}l0.5 -3.4M${r1(x0 + 6)} ${r1(b.y - 2)}l-0.5 -3.4M${r1(x0 + 3.5)} ${r1(b.y - 2)}v-3.4M${r1(x0 + 1.2)} ${r1(b.y - 3.6)}h4.6`, stroke: ink, 'stroke-width': 0.8 }) +
            E('path', { d: `M${r1(x0 + 0.2)} ${r1(b.y - 5.4)}v-4.4q0 -0.8 0.8 -0.8h5q0.8 0 0.8 0.8v4.4q-3.3 1.2 -6.6 0z`, fill: ink }) +
            E('path', { d: `M${r1(x0 + 0.2)} ${r1(b.y - 6.6)}q3.3 0.9 6.6 0M${r1(x0 + 0.2)} ${r1(b.y - 8.9)}q3.3 0.9 6.6 0`, stroke: lite, 'stroke-width': 0.5, fill: 'none' }) +
            E('path', { d: `M${r1(x0 - 0.4)} ${r1(b.y - 10.4)}q3.9 -3 7.8 0z`, fill: lite }));
          b.deco = 13;
        } else if (kind === 2) {
          // two AC units: one with a round fan grille, one with vent slats and a pipe
          p.push(E('rect', { x: x0, y: b.y - 5.2, width: 5.2, height: 3.4, rx: 0.5, fill: lite }) + E('circle', { cx: r1(x0 + 2.6), cy: r1(b.y - 3.5), r: 1.2, fill: ink }) +
            E('path', { d: `M${r1(x0 + 1.6)} ${r1(b.y - 3.5)}h2M${r1(x0 + 2.6)} ${r1(b.y - 4.5)}v2`, stroke: lite, 'stroke-width': 0.3 }) +
            E('rect', { x: x0 + 6, y: b.y - 6, width: 4, height: 4.2, rx: 0.5, fill: ink }) +
            E('path', { d: `M${r1(x0 + 6.6)} ${r1(b.y - 5)}h2.8M${r1(x0 + 6.6)} ${r1(b.y - 4)}h2.8M${r1(x0 + 6.6)} ${r1(b.y - 3)}h2.8M${r1(x0 + 10)} ${r1(b.y - 3)}h1q0.6 0 0.6 0.6v1.2`, stroke: lite, 'stroke-width': 0.4, fill: 'none' }));
          b.deco = 6;
        } else if (kind === 3) {
          // a stair hut with a roof slab, a door with a lamp over it, and a vent pipe
          p.push(E('rect', { x: x0, y: b.y - 8, width: 8, height: 6, fill: ink }) + E('rect', { x: x0 - 0.5, y: b.y - 8.8, width: 9, height: 1, rx: 0.3, fill: lite }) +
            E('rect', { x: x0 + 4.6, y: b.y - 6, width: 2.2, height: 4, rx: 0.3, fill: lite }) + E('circle', { cx: r1(x0 + 5.7), cy: r1(b.y - 6.8), r: 0.45, fill: t.mode === 'light' ? lite : t.lamp || '#ffe08a' }) +
            E('path', { d: `M${r1(x0 + 1.6)} ${r1(b.y - 8.8)}v-1.8h1.2`, stroke: ink, 'stroke-width': 0.8, fill: 'none' }));
          b.deco = 9;
        }
      }
      if (t.topDome && R() < 0.4) p.push(E('path', { d: `M${r1(b.x + 2)} ${r1(b.y)}a${r1(b.w / 2 - 2)} ${r1(b.w / 2 - 2)} 0 0 1 ${r1(b.w - 4)} 0z`, fill: t.topDome, opacity: 0.4 }));
      // An antenna with a blinking light (in the theme's beacon colour) means
      // exactly one thing: this repo has open issues. More issues, faster
      // blink: 1 issue every 1.6s, down to 0.4s at 6 or more. No issues, no
      // antenna. It stands near the roof's right corner and stays shorter than
      // the rod of the name sign above the roof's centre, so the sign never
      // hides the light.
      const issues = b.repo?.open_issues || 0;
      if (issues > 0) {
        const cx = b.x + b.w - Math.min(5, b.w / 4), tip = b.y - (SIGN.rod - 6);
        const speed = r1(Math.max(0.4, 1.6 - (Math.min(issues, 6) - 1) * 0.24));
        p.push(E('line', { x1: cx, y1: b.y, x2: cx, y2: tip, stroke: t.antenna, 'stroke-width': 1.5 }) +
          E('circle', { cx, cy: tip - 1, r: 2.4, fill: t.beacon, class: 'tw beacon', style: `animation-duration:${speed}s` }));
      }
    } else {
      const door = t.windowMode === 'contrib' ? t.win[1] : t.win[0];
      if (t.smallRoof === 'dome') p.push(E('path', { d: `M${r1(b.x)} ${r1(b.y)}a${r1(b.w / 2)} ${r1(b.w / 2)} 0 0 1 ${r1(b.w)} 0z`, fill: t.domeColor || b.fill, opacity: t.domeColor ? 0.6 : 1 }));
      else if (t.smallRoof === 'tri') p.push(E('polygon', { points: `${r1(b.x - 2)},${r1(b.y)} ${r1(b.x + b.w / 2)},${r1(b.y - 10)} ${r1(b.x + b.w + 2)},${r1(b.y)}`, fill: t.roof || b.fill }));
      p.push(E('rect', { x: b.x + b.w / 2 - 3, y: b.y + b.h - 9, width: 6, height: 9, fill: door }));
    }
  }
  // Lit windows glow softly into the night (one blurred layer, static).
  const glowPaths = Object.entries(glow).map(([c, d]) => E('path', { d, fill: c })).join('');
  if (glowPaths) {
    ctx.defs.push(E('filter', { id: 'wglow', x: -0.1, y: -0.1, width: 1.2, height: 1.2 }, E('feGaussianBlur', { stdDeviation: 2.2 })));
    p.push(E('g', { filter: 'url(#wglow)', opacity: 0.75 }, glowPaths));
  }
  p.push(LETTER_SLOT, KITE_SLOT, layer('mid'), drawIdleSnow(t, ctx), drawXmas(t, ctx), drawCleaner(t, ctx, plaqueTop - 3), drawElevator(t, ctx, plaqueTop + 11), drawScaffold(t, ctx, plaqueTop + 11), drawLaundry(t, ctx, plaqueTop + 11), drawRose(t, ctx, plaqueTop + 11), drawGardens(t, ctx), drawFog(t, ctx));

  // ground, street, traffic
  p.push(GROUNDS[t.ground.type](ctx, t.ground));
  if (t.road && ['road', 'bands', 'reflect'].includes(t.ground.type)) p.push(drawKerb(t, ctx));
  if (t.road) p.push(drawShadows(t, ctx), drawFlowers(t, ctx));
  p.push(layer('street'));
  if (t.road) {
    if (t.lane) p.push(E('path', { d: `M0 236h${W}`, stroke: t.lane, 'stroke-width': 1.5, 'stroke-dasharray': '14 12', opacity: 0.4 }));
    p.push(drawCrossing(t, ctx), drawMarket(t, ctx), duty('meter', drawMeter), drawGoal(t, ctx), drawScooters(t, ctx), drawLamps(t, ctx), drawRibbons(t, ctx), drawSignals(t, ctx), drawPieces(t, ctx, 'street'), drawChai(t, ctx), drawCountdown(t, ctx), duty('town', drawTown), duty('newspaper', drawNewspaper), duty('fountain', drawFountain), duty('busker', drawBusker), drawSnowman(t, ctx), drawIceCream(t, ctx), duty('busstop', drawBusStop), duty('bins', drawBins), drawParcels(t, ctx), drawCricket(t, ctx), duty('monument', drawMonument), drawWalker(t, ctx), drawJoggers(t, ctx), drawWatchman(t, ctx), drawMonsters(t, ctx), drawPieces(t, ctx, 'moving'), drawGuests(t, ctx, W), drawCyclists(t, ctx), drawCars(t, ctx));
  }
  if (t.road && !p.some((q) => typeof q === 'string' && q.includes('class="subway"'))) p.push(drawPieces(t, ctx, 'under'));
  if (t.road) p.push(drawPieces(t, ctx, 'late'));
  p.push(layer('front'), drawDrizzle(t, ctx));
  p.push(yearEndFireworks(t, ctx), BANNER_SLOT); // street banners go in once the signs are placed
  p.push(SIGN_LEGS); // legs of boards standing above a name sign, behind it
  p.push(layer('over')); // name signs, above everything that moves
  p.push(drawFlag(t, ctx), drawBirds(t, ctx), drawTrophy(t, ctx)); // after the signs, so they can keep out of their way
  // Cranes are sized by where the name signs landed, so they're drawn now,
  // into the spot their layer kept for them.
  const wi = p.indexOf(WHEEL_SLOT);
  if (wi >= 0) p[wi] = drawCable(t, ctx) + drawWheel(t, ctx) + drawStadium(t, ctx) + drawClock(t, ctx) + drawVane(t, ctx) + duty('lighthouse', drawLighthouse) + drawPieces(t, ctx, 'back');
  const sb = drawSignBoards(t, ctx), li = p.indexOf(SIGN_LEGS);
  if (li >= 0) p[li] = sb.legs;
  const bi = p.indexOf(BANNER_SLOT);
  if (bi >= 0) p[bi] = drawBanners(t, ctx);
  const lsi = p.indexOf(LETTER_SLOT);
  if (lsi >= 0) p[lsi] = letters ? drawInitials(t, ctx, letters, [missed, cleanB]) : '';
  const blimp = drawBlimp(t, ctx), bsi = p.indexOf(BLIMP_SLOT);
  // a flying blimp goes in behind the city; one bobbing in place stays in front
  p[bsi] = (ctx.blimpLane ? blimp : '') + drawPieces(t, ctx, 'fly');
  p.push(sb.panels, ctx.blimpLane ? '' : blimp, SPIRE_SLOT, drawComet(t, ctx), drawBirthFireworks(t, ctx));
  const lights = drawLights(t, ctx);
  // (special-day pieces get their roof before the everyday tank and cat)
  const spire = drawSpire(t, ctx), roofPieces = drawPieces(t, ctx, 'roof'), chimneys = drawChimneys(t, ctx);
  p[p.indexOf(SPIRE_SLOT)] = spire + drawTank(t, ctx) + drawCat(t, ctx) + roofPieces;
  p[p.indexOf(KITE_SLOT)] = chimneys + lights + drawKite(t, ctx) + drawPieces(t, ctx, 'front');
  const skyPieces = drawPieces(t, ctx, 'sky');
  p[p.indexOf(STAR_SLOT)] = skyPieces + drawConstellation(t, ctx);
  const ci = p.findIndex((x) => x.includes(CRANE_SLOT));
  if (ci >= 0) p[ci] = p[ci].replace(CRANE_SLOT, FEATURES.crane.paint(ctx));

  // labels
  p.push(drawGuestNames(t, ctx, W), L.svg, Rp.svg, layer('ui'));

  SCENE.eclipse = !!ctx.eclipsed;
  if (W === 900) { if (!SCENES.has(data)) SCENES.set(data, new Map()); SCENES.get(data).set(t.label, SCENE); }
  const title = describe(data, t.label, SCENE);
  // tidy long decimals (from sums like 0.1 + 0.2) inside tags and the styles
  const tidy = (str) => str.replace(/(-?\d+\.\d\d)\d+/g, (m) => String(Math.round(+m * 100) / 100));
  const body = p.join('').replace(/<[^>]+>/g, tidy), css = tidy(CSS + ctx.css.join(''));
  for (const sp of ctx.signs || []) { mark(ctx, 'sign', sp.box.x0, sp.box.y0, sp.box.x1, sp.box.y1); mark(ctx, 'rod', sp.pole.x0, sp.pole.y0, sp.pole.x1, sp.pole.y1); }
  for (const [k, q] of Object.entries(ctx.spots || {})) if (q && !q.none && q.r) mark(ctx, k, q.x - q.r, q.y - q.r, q.x + q.r, q.y + q.r);
  const hb = billboardSpot(ctx);
  if (hb) mark(ctx, 'billboard', hb.x, hb.y, hb.x + hb.pw, hb.y + hb.ph);
  lastLayout = ctx.placed || [];
  return `<svg id="still" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title)}"${t.crisp ? ' shape-rendering="crispEdges"' : ''}>` +
    `<title>${esc(title)}</title><style>${css}</style>` +
    (ctx.defs.length ? `<defs>${ctx.defs.join('')}</defs>` : '') +
    E('clipPath', { id: 'frame' }, E('rect', { width: W, height: H, rx: 12 })) +
    `<g clip-path="url(#frame)"><g transform="translate(0 ${-TOP})">${body}</g></g></svg>`;
}
