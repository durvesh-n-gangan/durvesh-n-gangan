// Turns raw GitHub data into the fields the themes and features read. No Node
// here: city.html runs this same file in a visitor's browser.

// Colors GitHub uses for common languages, for when only the REST API answers.
export const LANG_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Java: '#b07219', 'C++': '#f34b7d', C: '#555555',
  'C#': '#178600', Go: '#00ADD8', Rust: '#dea584', HTML: '#e34c26', CSS: '#663399', 'Jupyter Notebook': '#DA5B0B',
  Shell: '#89e051', Kotlin: '#A97BFF', Swift: '#F05138', Dart: '#00B4AB', Ruby: '#701516', PHP: '#4F5D95', SCSS: '#c6538c', Vue: '#41b883',
  Lua: '#000080', R: '#198CE7', Julia: '#a270ba', Haskell: '#5e5086', Elixir: '#6e4a7e', Zig: '#ec915c', Nix: '#7e7eff', Svelte: '#ff3e00',
  'Vim Script': '#199f4b', Perl: '#0298c3', Scala: '#c22d40', Clojure: '#db5855', 'Objective-C': '#438eff', Makefile: '#427819',
  Dockerfile: '#384d54', TeX: '#3D6117', Astro: '#ff5a03', Assembly: '#6E4C13', PowerShell: '#012456',
};

const DAY = 86400000;
const daysSince = (iso, today) => (iso ? Math.max(0, Math.floor((today - Date.parse(iso)) / DAY)) : null);
const minOf = (arr) => { const v = arr.filter((x) => x != null); return v.length ? Math.min(...v) : null; };

// Turn raw data into the fields themes and features read.
export function derive(raw0, { todayISO, learning = '', hide = [] }) {
  // Repos on your "hide" list are left out of everything: no building, and
  // not counted. Public repos are listed by name, private ones by code.
  const hidden = new Set((hide || []).map((h) => String(h).toLowerCase()));
  const raw = { ...raw0, repos: (raw0.repos || []).filter((r) => !hidden.has(String(r.name).toLowerCase())), private_towers: (raw0.private_towers || []).filter((r) => !hidden.has(String(r.id).toLowerCase())),
    stargazers: (raw0.stargazers || []).filter((g) => !hidden.has(String(g.repo).toLowerCase())) };
  const today = Date.parse(todayISO + 'T23:59:59Z');
  const cal = [...(raw.calendar || [])].filter((d) => d.date <= todayISO).sort((a, b) => a.date.localeCompare(b.date));
  const last7 = cal.slice(-7);
  let streak = 0;
  let i = cal.length - 1;
  if (i >= 0 && cal[i].count === 0) i--; // today not counted yet is fine
  for (; i >= 0 && cal[i].count > 0; i--) streak++;
  const lastActive = [...cal].reverse().find((d) => d.count > 0);
  const own = (raw.repos || []).filter((r) => !r.fork && !r.profile);
  const langs = {};
  for (const r of own) if (r.language) (langs[r.language] ||= { name: r.language, color: r.language_color, repos: 0 }).repos++;
  const month = new Date(todayISO + 'T12:00:00Z').getUTCMonth();
  const year = Number(todayISO.slice(0, 4));
  // Each repo's days since its last push: drives how many of its windows are lit.
  // Commits per day for each repo ({ 'YYYY-MM-DD': count }), or null when
  // the history couldn't be read.
  const dayCounts = (days) => {
    if (!Array.isArray(days)) return null;
    const m = {};
    for (const [d, n] of days) m[d] = (m[d] || 0) + n;
    return m;
  };
  const withAge = (r) => ({ ...r, days_since_push: daysSince(r.pushed_at, today), day_counts: dayCounts(r.commit_days) });
  return {
    ...raw,
    today: todayISO,
    repos: (raw.repos || []).map(withAge),
    private_towers: (raw.private_towers || []).map(withAge),
    calendar: cal,
    week: last7.reduce((s, d) => s + d.count, 0),
    streak,
    days_since_last: lastActive ? daysSince(lastActive.date + 'T12:00:00Z', today) : null,
    languages: Object.values(langs).sort((a, b) => b.repos - a.repos),
    repo_count: own.length,
    // Every repository you own (public + private when the key allows), the
    // same number as the towers.
    total_repos: (raw.repos || []).length + (raw.private_towers || []).length,
    stars_total: own.reduce((s, r) => s + (r.stars || 0), 0),
    issues: own.reduce((s, r) => s + (r.open_issues || 0), 0),
    prs: own.reduce((s, r) => s + (r.open_prs || 0), 0),
    new_star_days: minOf(own.map((r) => daysSince(r.last_starred_at, today))),
    release_days: minOf(own.map((r) => daysSince(r.last_release_at, today))),
    last_push_days: minOf(own.map((r) => daysSince(r.pushed_at, today))),
    learning,
    month: ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'][month],
    year: month === 11 ? year + 1 : year,
  };
}

// The city as it stood at the end of a past day, for the time-lapse: only
// repos that existed then, each "last pushed" on its last commit up to that
// day, and the contribution calendar cut off there. Details GitHub keeps no
// history of (open issues, pull requests, checks) are left out of past days;
// stars and languages are today's.
export function rawAsOf(raw, dayISO) {
  const end = Date.parse(dayISO + 'T23:59:59Z');
  const by = (iso) => !!iso && Date.parse(iso) <= end;
  const shape = (r) => {
    const days = Array.isArray(r.commit_days) ? r.commit_days.filter(([d]) => d <= dayISO) : r.commit_days;
    const last = Array.isArray(days) ? days.reduce((m, [d]) => (d > m ? d : m), '') : '';
    const pushed = by(r.pushed_at) ? r.pushed_at : last ? last + 'T12:00:00Z' : r.created_at || null;
    return { ...r, commit_days: days, pushed_at: pushed, open_issues: 0, open_prs: 0, ci: null, total_commits: null, archived: false, closed_at: (r.closed_at || []).filter(by),
      last_release_at: by(r.last_release_at) ? r.last_release_at : null, last_starred_at: by(r.last_starred_at) ? r.last_starred_at : null };
  };
  const existed = (r) => !r.created_at || by(r.created_at);
  const calendar = (raw.calendar || []).filter((d) => d.date <= dayISO);
  return {
    ...raw,
    repos: (raw.repos || []).filter(existed).map(shape),
    private_towers: (raw.private_towers || []).filter(existed).map(shape),
    stargazers: (raw.stargazers || []).filter((g) => by(g.at)),
    calendar,
    contributions: calendar.reduce((a, d) => a + (d.count || 0), 0),
  };
}
