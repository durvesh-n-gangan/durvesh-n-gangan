// A city for any GitHub user, from what GitHub shows everyone: their public
// repos and their latest public activity. city.html runs this in a visitor's
// browser, so nothing here may need Node.
//
// GitHub doesn't show a visitor the yearly contribution count, private work,
// or how many commits a push held. So these cities are marked "public_only":
// render.mjs then leaves out every piece that would need those numbers
// (PUBLIC_OFF there) instead of drawing a zero that isn't true.
import { derive, LANG_COLORS } from './derive.mjs';
import { localDate } from './select.mjs';

// What a GitHub username can look like. Checked before anything is asked.
export const isUsername = (s) => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(s);

export const EVENTS_PAGE = 100, EVENTS_PAGES = 3, EVENT_DAYS = 30; // GitHub keeps about 30 days of public events

// One public action each: a push, a new repo, an opened issue or pull
// request, a review, a release.
const acts = (e) => ({ PushEvent: true, CreateEvent: e.payload?.ref_type === 'repository', PullRequestEvent: e.payload?.action === 'opened', IssuesEvent: e.payload?.action === 'opened',
  PullRequestReviewEvent: true, ReleaseEvent: e.payload?.action === 'published' }[e.type] === true);

// user, repos and events as GitHub's public API answers them (events null when
// they couldn't be read). `more`: older events exist that weren't asked for.
export function publicRaw({ user, repos, events, more = false }, { todayISO, timezone }) {
  const list = (events || []).filter((e) => e?.created_at), day = (e) => localDate(timezone, new Date(e.created_at));
  const back = (k) => new Date(Date.parse(todayISO + 'T12:00:00Z') - k * 86400000).toISOString().slice(0, 10);
  // the days these events tell about: a day without any is a quiet day only
  // inside that stretch
  let from = events ? back(EVENT_DAYS - 1) : null;
  if (from && more && list.length) { const old = list.map(day).sort()[0]; if (old > from) from = old; }
  const counts = {}, released = new Map();
  for (const e of list) {
    if (acts(e)) counts[day(e)] = (counts[day(e)] || 0) + 1;
    if (e.type === 'ReleaseEvent' && e.payload?.action === 'published' && !released.has(e.repo?.name)) released.set(e.repo?.name, { at: e.created_at, tag: e.payload.release?.tag_name || null });
  }
  const calendar = [];
  if (from) for (let k = EVENT_DAYS - 1; k >= 0; k--) { const date = back(k); if (date >= from) calendar.push({ date, count: counts[date] || 0 }); }
  return {
    username: user.login,
    joined: user.created_at || null,
    followers: user.followers ?? null,
    contributions: 0, // unknown; never shown for a public_only city
    calendar,
    repos: (repos || []).filter((r) => r && !r.private).map((r) => ({
      name: r.name, fork: !!r.fork, stars: r.stargazers_count || 0, size_kb: r.size || 0, pushed_at: r.pushed_at || null, created_at: r.created_at || null,
      language: r.language || null, language_color: LANG_COLORS[r.language] || (r.language ? '#8b949e' : null),
      // (GitHub's public count mixes issues with pull requests, so neither is known)
      open_issues: null, open_prs: null, last_starred_at: null, archived: !!r.archived, site: /^https?:\/\//i.test(r.homepage || ''),
      last_release_at: released.get(r.full_name)?.at || null, last_release_tag: released.get(r.full_name)?.tag || null,
      ...(r.name.toLowerCase() === user.login.toLowerCase() ? { profile: true } : {}),
    })),
    private_towers: [],
    stargazers: [],
  };
}

// The city's data: `data` for the wide picture. public_repos counts them all,
// also past the 100 most recently pushed that were asked for.
export function publicCity(answers, { now = new Date(), timezone = 'UTC' } = {}) {
  const todayISO = localDate(timezone, now), raw = publicRaw(answers, { todayISO, timezone });
  const d = derive(raw, { todayISO });
  return { ...d, public_only: true, total_repos: Math.max(answers.user.public_repos || 0, d.repos.length), streak: 0, days_since_last: null, timezone, street: 'calm', covered: raw.calendar.length };
}
