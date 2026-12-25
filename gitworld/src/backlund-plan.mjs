// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Backlund: who lives in which shop, which lights are on, and the street in words.
const HOUSES = 5, LAMPS = 6, OPEN_DAYS = 7, WINDOW_DAYS = 30;
// The house each repo lives in (0 is on the left). The first one has a clock
// over its door, so it belongs to the timer. A repo that isn't listed here
// takes the first house that is free.
const HOME = { 'Floating-Timer': 0, 'Everyday-Object-Catalog': 1, AWS_Route53_Clone: 2, AIFlow: 3, 'guarded-nl2sql': 4 };

const ago = (today, day) => Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(day + 'T12:00:00Z')) / 864e5);
function commits(repo, today, days) {
  // no history to read: the last push counts as one commit
  if (!repo.day_counts) return repo.days_since_push != null && repo.days_since_push < days ? 1 : 0;
  return Object.entries(repo.day_counts).reduce((n, [d, c]) => { const k = ago(today, d); return n + (k >= 0 && k < days ? c : 0); }, 0);
}

// Who lives where and which lights are on. Private repos never get this far.
export function backlundPlan(data) {
  const repos = (data.repos || []).filter((r) => !r.private && !r.profile && !r.fork)
    .sort((a, b) => String(b.pushed_at || '').localeCompare(String(a.pushed_at || '')) || a.name.localeCompare(b.name)).slice(0, HOUSES);
  const homes = Array(HOUSES).fill(null);
  for (const r of repos) if (Object.hasOwn(HOME, r.name)) homes[HOME[r.name]] = r;
  for (const r of repos) if (!homes.includes(r)) homes[homes.indexOf(null)] = r;
  const byDay = new Map((data.calendar || []).map((d) => [d.date, d.count]));
  return {
    houses: homes.map((r) => (r ? { name: r.name, open: commits(r, data.today, OPEN_DAYS) > 0, commits: commits(r, data.today, WINDOW_DAYS) } : null)),
    lamps: Array.from({ length: LAMPS }, (_, k) => (byDay.get(new Date(Date.parse(data.today + 'T12:00:00Z') - (LAMPS - 1 - k) * 864e5).toISOString().slice(0, 10)) || 0) > 0),
  };
}

// The picture in words, for screen readers.
export function backlundWords(data) {
  const { houses, lamps } = backlundPlan(data), n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
  const shops = houses.filter(Boolean).map((h) => `${h.name} (${h.open ? 'open' : 'closed'}, ${n(h.commits, 'commit')} in 30 days)`);
  return `Backlund, a moving night street under a crimson moon: carriages and people pass the shops, factories smoke behind them, and a steam train runs under the road in weeks with contributions. ` +
    (shops.length ? `Each shop is one of ${data.username}'s public repositories: ${shops.join(', ')}. ` : 'No shops yet. ') +
    `${lamps.filter(Boolean).length} of 6 street lamps are lit, one for each of the last 6 days with contributions.`;
}
