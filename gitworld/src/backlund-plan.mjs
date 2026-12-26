// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Backlund: who lives in which shop, which lights are on, and the street in words.
const HOUSES = 5, LAMPS = 6, OPEN_DAYS = 7, WINDOW_DAYS = 30;
const ago = (today, day) => Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(day + 'T12:00:00Z')) / 864e5);
function commits(repo, today, days) {
  // no history to read: the last push counts as one commit
  if (!repo.day_counts) return repo.days_since_push != null && repo.days_since_push < days ? 1 : 0;
  return Object.entries(repo.day_counts).reduce((n, [d, c]) => { const k = ago(today, d); return n + (k >= 0 && k < days ? c : 0); }, 0);
}

// Who lives where and which lights are on. Private repos never get this far.
export function backlundPlan(data) {
  // the five newest repos in the order they were made: the oldest on the left, the newest on the right.
  // A new repo comes in on the right, everyone moves one house to the left, and the oldest leaves the street
  const made = (r) => String(r.created_at || r.pushed_at || ''), repos = (data.repos || []).filter((r) => !r.private && !r.profile && !r.fork)
    .sort((a, b) => made(a).localeCompare(made(b)) || a.name.localeCompare(b.name)).slice(-HOUSES);
  const homes = Array.from({ length: HOUSES }, (_, i) => repos[i] || null);
  const byDay = new Map((data.calendar || []).map((d) => [d.date, d.count]));
  return {
    houses: homes.map((r) => (r ? { name: r.name, open: commits(r, data.today, OPEN_DAYS) > 0, commits: commits(r, data.today, WINDOW_DAYS) } : null)),
    lamps: Array.from({ length: LAMPS }, (_, k) => (byDay.get(new Date(Date.parse(data.today + 'T12:00:00Z') - (LAMPS - 1 - k) * 864e5).toISOString().slice(0, 10)) || 0) > 0),
  };
}

// The picture in words, for screen readers, in each part of the day (daynight.mjs).
const LIGHT = { dawn: 'street in the golden light of the morning', day: 'street on a clear afternoon', dusk: 'street at sunset', night: 'night street under a crimson moon' };
export const SKY = { dawn: 'The morning sky over Backlund.', day: 'The afternoon sky over Backlund.', dusk: 'The evening sky over Backlund.', night: 'The night sky over Backlund, with a crimson moon.' };
export function backlundWords(data, phase = 'night') {
  const { houses, lamps } = backlundPlan(data), n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
  const shops = houses.filter(Boolean).map((h) => `${h.name} (${h.open ? 'open' : 'closed'}, ${n(h.commits, 'commit')} in 30 days)`);
  return `Backlund, a moving ${LIGHT[phase] || LIGHT.night}: carriages and people pass the shops, factories smoke behind them, and a steam train runs under the road in weeks with contributions. ` +
    (shops.length ? `Each shop is one of ${data.username}'s public repositories: ${shops.join(', ')}. ` : 'No shops yet. ') +
    `${lamps.filter(Boolean).length} of 6 street lamps are lit, one for each of the last 6 days with contributions.`;
}
