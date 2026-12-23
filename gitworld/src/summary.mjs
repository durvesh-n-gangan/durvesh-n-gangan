// What changed in the city since the last redraw, for the bot's commit
// message. Built from public facts only: public repo names and counts,
// never a private repo's name or id.
import { layoutCity, lastPushed } from './render.mjs';
import { hasCrane } from './features.mjs';
import { TOP, HEIGHT } from './svg.mjs';

export function cityState(data) {
  const city = layoutCity(data), pub = (b) => !b.repo.private && !b.repo.profile;
  const cal = data.calendar || [], today = cal.find((d) => d.date === data.today)?.count || 0;
  const visit = lastPushed(city);
  return {
    contributions: data.contributions || 0,
    streak: data.streak || 0,
    lamps: cal.slice(-6).filter((d) => d.count > 0).length,
    awake: today > 0,
    named: city.filter(pub).map((b) => b.repo.name).sort(),
    unnamed: city.filter((b) => !pub(b)).length,
    cranes: city.filter((b) => pub(b) && hasCrane(b, data.today)).map((b) => b.repo.name).sort(),
    privateCranes: city.filter((b) => !pub(b) && hasCrane(b, data.today)).length,
    visit: visit ? (pub(visit) ? visit.repo.name : 'a private repo') : null,
    issues: data.issues || 0,
    prs: data.prs || 0,
  };
}

const list = (names) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

export function commitMessage(prev, next) {
  const fallback = 'chore: redraw gitworld city';
  if (!prev) return fallback;
  const out = [];
  const d = next.contributions - (prev.contributions || 0);
  if (d > 0) out.push(`+${d} contribution${d === 1 ? '' : 's'}`);
  if (!prev.awake && next.awake) out.push('lights on');
  if (next.streak !== prev.streak) out.push(next.streak === 0 ? 'streak ended' : `${next.streak}-day streak`);
  if (next.lamps !== prev.lamps) out.push(`${next.lamps} lamp${next.lamps === 1 ? '' : 's'} lit`);
  const joined = next.named.filter((n) => !(prev.named || []).includes(n)), left = (prev.named || []).filter((n) => !next.named.includes(n));
  if (joined.length) out.push(`${list(joined)} joined the street`);
  if (left.length) out.push(`${list(left)} left the street`);
  const up = next.cranes.filter((n) => !(prev.cranes || []).includes(n)), down = (prev.cranes || []).filter((n) => !next.cranes.includes(n) && next.named.includes(n));
  if (up.length) out.push(`crane up on ${list(up)}`);
  if (down.length) out.push(`crane down on ${list(down)}`);
  if (next.privateCranes > (prev.privateCranes || 0)) out.push('crane up on a private repo');
  if (next.visit && next.visit !== prev.visit) out.push(`walker visits ${next.visit}`);
  if (next.issues !== (prev.issues || 0)) out.push(`${next.issues} open issue${next.issues === 1 ? '' : 's'}`);
  if (next.prs !== (prev.prs || 0)) out.push(`${next.prs} open pull request${next.prs === 1 ? '' : 's'}`);
  if (!out.length) return fallback;
  let subject = 'chore(city): ';
  for (const [i, part] of out.entries()) {
    const add = (i ? ', ' : '') + part;
    if ((subject + add).length > 72) { subject += ', …'; break; }
    subject += add;
  }
  return out.length > 1 ? `${subject}\n\n${out.map((x) => `- ${x}`).join('\n')}\n` : subject + '\n';
}

// city.json: where each building stands, for the page's hover cards and
// links, in the finished picture's own units (y = 0 is its top edge).
// Public repos get details; a private building is only a shape.
const r1 = (v) => Math.round(v * 10) / 10, levelOf = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
export function cityMap(data, timelapse, phone, film) {
  // The last 26 weeks of commits, day by day, for the page's repo card.
  const from = new Date(Date.parse(data.today + 'T12:00:00Z') - 181 * 864e5).toISOString().slice(0, 10);
  const days = (r) => Object.fromEntries(Object.entries(r.day_counts || {}).filter(([d, n]) => n > 0 && d >= from && d <= data.today).sort());
  const info = (r, small) => r.private ? { private: true } : {
    name: r.name, url: `https://github.com/${data.username}/${r.name}`, language: r.language || null, stars: r.stars || 0,
    pushed: r.pushed_at ? r.pushed_at.slice(0, 10) : null, issues: r.open_issues || 0, ci: r.ci || null,
    created: r.created_at ? r.created_at.slice(0, 10) : null, kb: r.size_kb || 0, commits: Object.values(r.day_counts || {}).reduce((a, n) => a + n, 0), ...(small ? {} : { days: r.day_counts ? days(r) : null }), color: r.language_color || null, ...(r.profile ? { profile: true } : {}),
  };
  // What the street shows in 3D: the lamps' levels for the last 6 days, the
  // cars and the train's carriages. The flat picture shows the same counts.
  const cal = (data.calendar || []).filter((d) => d.date <= data.today), now = cal.find((d) => d.date === data.today)?.count || 0;
  const lamps = cal.slice(-6).map((d) => levelOf(d.count || 0)); while (lamps.length < 6) lamps.unshift(0);
  const street = { lamps, cars: Math.min(4, now), train: Math.min(8, [...(data.repos || []), ...(data.private_towers || [])].filter((r) => !r.profile && r.days_since_push != null && r.days_since_push < 7).length), asleep: !data.public_only && now === 0 };
  const shown = new Set(layoutCity(data).filter((b) => !b.repo.private).map((b) => b.repo.name));
  return {
    height: HEIGHT, user: data.username, date: data.today, contributions: data.contributions || 0, week: (data.calendar || []).filter((d) => d.date <= data.today).slice(-7).reduce((n, d) => n + (d.count || 0), 0),
    street,
    buildings: layoutCity(data).map((b) => ({ x: r1(b.x), y: r1(b.y - TOP), w: r1(b.w), h: r1(210 - b.y), ...info(b.repo) })),
    // Public repos not on the street right now, so the page's search can
    // still say where they are (never a private repo).
    others: (data.repos || []).filter((r) => !r.private && !shown.has(r.name)).sort((p, q) => String(q.pushed_at).localeCompare(String(p.pushed_at)))
      .map((r) => ({ name: r.name, url: `https://github.com/${data.username}/${r.name}`, pushed: r.pushed_at ? r.pushed_at.slice(0, 10) : null, ...(r.profile ? { profile: true } : {}) })),
    // The phone version: fewer buildings across a narrower picture.
    ...(phone ? { phone: { width: phone.width, buildings: layoutCity(phone).map((b) => ({ x: r1(b.x), y: r1(b.y - TOP), w: r1(b.w), h: r1(210 - b.y), ...info(b.repo, true) })) } } : {}),
    timelapse,
    // the year as a short story, for the page's film (src/film.mjs)
    ...(film ? { film } : {}),
  };
}
