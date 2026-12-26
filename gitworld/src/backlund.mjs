// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// Backlund: a moving street, made in Blender, that follows your GitHub. It is morning,
// afternoon, evening or night in it, like where you live.
//
// The engine and its ideas live in backlund/, the pictures in art/backlund/.
// backlund-plan.mjs says who lives where. This file hands the engine only the
// facts it may draw. Private repos are a number, never a name.
import { draw } from './backlund/city.mjs';
export { backlundPlan, backlundWords, SKY } from './backlund-plan.mjs';

// The facts the street is drawn from: only these, so nothing else can slip into the picture.
export function backlundFacts(data) {
  const last = (l) => (l || []).filter(Boolean).sort().at(-1) || null;
  const own = (data.repos || []).filter((r) => !r.fork && !r.profile);
  return {
    username: data.username, today: data.today, calendar: data.calendar || [], contributions: data.contributions, followers: data.followers, account_created_at: data.joined || null,
    repos: own.filter((r) => !r.private).map((r) => ({ name: r.name, pushed_at: r.pushed_at, created_at: r.created_at, language: r.language, stars: r.stars || 0, size_kb: r.size_kb || 0, day_counts: r.day_counts, days_since_push: r.days_since_push,
      commits: r.total_commits ?? Object.values(r.day_counts || {}).reduce((a, b) => a + b, 0), ci: r.ci === 'running' ? 'pending' : r.ci || null, open_issues: r.open_issues || 0, open_prs: r.open_prs || 0,
      last_release_at: r.last_release_at || null, last_starred_at: r.last_starred_at || null, last_issue_closed_at: last(r.closed_at), archived: !!r.archived, homepage: r.site ? 'yes' : '' })),
    private_towers: [...(data.private_towers || []), ...own.filter((r) => r.private)].map((r) => ({ day_counts: r.day_counts, days_since_push: r.days_since_push })),
  };
}

// The parts of the day (daynight.mjs) and the light the street has in them.
export const HOURS = { dawn: 'morning', day: 'afternoon', dusk: 'evening', night: 'night' };

export function backlund(data, { phone = false, phase = 'night' } = {}) {
  return draw(backlundFacts(data), { phone, live: true, phase: HOURS[phase] || 'night' }).svg;
}
