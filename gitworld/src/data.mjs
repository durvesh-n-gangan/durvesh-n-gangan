import { createHash } from 'node:crypto';
// Fetches real GitHub data (inside the GitHub Action, using GITHUB_TOKEN)
// and turns it into the numbers the renderer uses.

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

// Star dates are asked for separately: if the token isn't allowed to read
// them, GitHub blanks out each whole repo, not just that one field.
const STARS_QUERY = `query($login:String!){ user(login:$login){ repositories(first:100, ownerAffiliations:OWNER, privacy:PUBLIC){ nodes{ name stargazers(last:1){ edges{ starredAt } } } } } }`;

// Who starred your public repos lately, for the visitors who walk in. Also
// asked for separately, so a "no" costs nothing but the visitors.
const STARGAZERS_QUERY = `query($login:String!){ user(login:$login){ repositories(first:100, ownerAffiliations:OWNER, privacy:PUBLIC){ nodes{ name stargazers(first:20, orderBy:{field:STARRED_AT, direction:DESC}){ edges{ starredAt node{ login } } } } } } }`;
// [{ login, repo, at }], or null when GitHub didn't let this key read them.
export function stargazersOf(json) {
  const nodes = json?.data?.user?.repositories?.nodes;
  if (!Array.isArray(nodes) || (nodes.length && nodes.every((n) => !n?.stargazers))) return null;
  return nodes.flatMap((n) => (n?.stargazers?.edges || []).filter((e) => e?.starredAt && /^[a-z0-9][a-z0-9_-]{0,38}$/i.test(e.node?.login || '')).map((e) => ({ login: e.node.login, repo: n.name, at: e.starredAt })));
}

// Private repos: only readable with a personal key (the GITWORLD_TOKEN
// secret). Asked for as the key's owner ("viewer"), and only the size and
// open-issue count are kept: names never leave this file.
const PRIVATE_QUERY = `query{ viewer{ login repositories(first:100, ownerAffiliations:OWNER, privacy:PRIVATE, orderBy:{field:PUSHED_AT, direction:DESC}){ nodes{ name isFork diskUsage stargazerCount pushedAt createdAt issues(states:OPEN){ totalCount } } } } }`;

// Each repo's latest check result: the combined state of the checks (such
// as GitHub Actions) on the newest commit of its default branch. Asked for
// separately, like star dates, so a token that can't read checks costs only
// the traffic lights.
const CHECKS = `nodes{ name defaultBranchRef{ target{ ... on Commit{ statusCheckRollup{ state } } } } }`;
const CHECKS_QUERY = `query($login:String!){ user(login:$login){ repositories(first:100, ownerAffiliations:OWNER, privacy:PUBLIC){ ${CHECKS} } } }`;
const PRIVATE_CHECKS_QUERY = `query{ viewer{ repositories(first:100, ownerAffiliations:OWNER, privacy:PRIVATE){ ${CHECKS} } } }`;
// Archived repos, live sites and recently closed issues, also asked for
// separately: if this answer fails, only those details are missing.
const EXTRA_QUERY = `query($login:String!){ user(login:$login){ repositories(first:100, ownerAffiliations:OWNER, privacy:PUBLIC){ nodes{ name isArchived homepageUrl issues(states:CLOSED, first:20, orderBy:{field:UPDATED_AT, direction:DESC}){ nodes{ closedAt } } } } } }`;
export function addExtras(repos, nodes) {
  for (const n of (nodes || []).filter(Boolean)) {
    const r = repos.find((x) => x.name === n.name);
    if (!r) continue;
    r.archived = !!n.isArchived;
    r.site = /^https?:\/\//i.test(n.homepageUrl || '');
    r.closed_at = (n.issues?.nodes || []).map((i) => i?.closedAt).filter(Boolean);
  }
}
// How many commits each repo has ever had (on its main branch), for the
// spire. Also asked for separately.
const TOTALS = `nodes{ name defaultBranchRef{ target{ ... on Commit{ history{ totalCount } } } } }`;
const TOTALS_QUERY = `query($login:String!){ user(login:$login){ repositories(first:100, ownerAffiliations:OWNER, privacy:PUBLIC){ ${TOTALS} } } }`;
const PRIVATE_TOTALS_QUERY = `query{ viewer{ repositories(first:100, ownerAffiliations:OWNER, privacy:PRIVATE){ ${TOTALS} } } }`;
const totalsMap = (nodes) => new Map((nodes || []).filter(Boolean).map((n) => [n.name, n.defaultBranchRef?.target?.history?.totalCount ?? null]));
const CI = { SUCCESS: 'pass', FAILURE: 'fail', ERROR: 'fail', PENDING: 'running', EXPECTED: 'running' };
const ciOf = (n) => CI[n?.defaultBranchRef?.target?.statusCheckRollup?.state] || null;
const checksMap = (nodes) => new Map((nodes || []).filter(Boolean).map((n) => [n.name, ciOf(n)]));

// A private repo's code: what stands in for its name everywhere public
// (its building's id, and the "hide" list in your config).
export const privateCode = (name) => createHash('sha1').update('private:' + name).digest('hex').slice(0, 12);

// Your commits per repo per day over the past year (GitHub's own
// contribution data). Only dates and counts are kept.
const HISTORY = `commitContributionsByRepository(maxRepositories:100){ repository{ name } contributions(first:100){ nodes{ occurredAt commitCount } } }`;
// Last calendar year's total, for the stadium scoreboard.
const LAST_YEAR_QUERY = `query($login:String!,$from:DateTime!,$to:DateTime!){ user(login:$login){ contributionsCollection(from:$from,to:$to){ contributionCalendar{ totalContributions } } } }`;
const PUBLIC_HISTORY_QUERY = `query($login:String!){ user(login:$login){ contributionsCollection{ ${HISTORY} } } }`;
const PRIVATE_HISTORY_QUERY = `query{ viewer{ contributionsCollection{ ${HISTORY} } } }`;
const historyMap = (cc) => {
  const m = new Map();
  for (const r of cc?.commitContributionsByRepository || []) {
    if (!r?.repository) continue;
    m.set(r.repository.name, (r.contributions?.nodes || []).filter(Boolean).map((n) => [String(n.occurredAt).slice(0, 10), n.commitCount || 0]));
  }
  return m;
};

const QUERY = `query($login:String!){
  user(login:$login){
    login createdAt
    followers{ totalCount }
    contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount contributionLevel } } } }
    repositories(first:100, ownerAffiliations:OWNER, privacy:PUBLIC, orderBy:{field:PUSHED_AT, direction:DESC}){
      nodes{
        name isFork stargazerCount diskUsage pushedAt createdAt
        primaryLanguage{ name color }
        issues(states:OPEN){ totalCount }
        pullRequests(states:OPEN){ totalCount }
        releases(last:1){ nodes{ publishedAt tagName } }
      }
    }
  }
}`;

async function gh(url, token, body) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'gitworld-generator' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

// Colors GitHub uses for common languages, for when only the REST API answers.
const LANG_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Java: '#b07219', 'C++': '#f34b7d', C: '#555555',
  'C#': '#178600', Go: '#00ADD8', Rust: '#dea584', HTML: '#e34c26', CSS: '#663399', 'Jupyter Notebook': '#DA5B0B',
  Shell: '#89e051', Kotlin: '#A97BFF', Swift: '#F05138', Dart: '#00B4AB', Ruby: '#701516', PHP: '#4F5D95', SCSS: '#c6538c', Vue: '#41b883',
};

const warn = (msg) => console.warn(process.env.GITHUB_ACTIONS ? `::warning title=GitWorld::${msg}` : `warning: ${msg}`);

// The workflow's built-in token may not read every detail of your other
// repos. GraphQL then returns what it can and marks the rest as errors, so
// keep the partial answer, fill gaps from the public REST API, and leave out
// anything still unknown (the city simply skips that detail).
// token: the workflow's built-in key (public data). privateToken: your own
// GITWORLD_TOKEN key, used only to count private repos. If it is missing or
// stops working (expired, deleted), the city still draws your public repos.
export async function fetchRaw(username, token, { includePrivate = true, privateToken = '', hide = [] } = {}) {
  const hidden = new Set((hide || []).map((h) => String(h).toLowerCase()));
  if (!token) throw new Error('GITHUB_TOKEN is not set. Use --demo to render with sample data.');
  const json = await gh('https://api.github.com/graphql', token, { query: QUERY, variables: { login: username } });
  const u = json.data?.user;
  if (json.errors?.length) {
    const where = [...new Set(json.errors.map((e) => (e.path || []).filter((p) => typeof p === 'string').slice(1).join('.') || e.message))];
    if (!u) throw new Error('GraphQL: ' + json.errors.map((e) => e.message).join('; '));
    warn(`some details could not be read with this token and were left out: ${where.join(', ')}`);
  }
  if (!u) throw new Error(`GitHub user "${username}" not found`);

  let repos = (u.repositories?.nodes || []).filter(Boolean).map((r) => ({
    name: r.name,
    fork: r.isFork,
    stars: r.stargazerCount ?? 0,
    size_kb: r.diskUsage || 0,
    pushed_at: r.pushedAt,
    created_at: r.createdAt || null,
    language: r.primaryLanguage?.name || null,
    language_color: r.primaryLanguage?.color || null,
    open_issues: r.issues?.totalCount ?? null,
    open_prs: r.pullRequests?.totalCount ?? null,
    last_release_at: r.releases?.nodes?.[0]?.publishedAt || null,
    last_release_tag: r.releases?.nodes?.[0]?.tagName || null,
    last_starred_at: null,
  }));
  // Fill in any repos GraphQL left blank from the public REST list.
  if (!u.repositories || u.repositories.nodes?.some((n) => !n)) {
    const rest = await gh(`https://api.github.com/users/${username}/repos?type=owner&sort=pushed&per_page=100`, token);
    const have = new Set(repos.map((r) => r.name));
    repos = repos.concat(rest.filter((r) => !have.has(r.name) && !r.private).map((r) => ({
      name: r.name, fork: r.fork, stars: r.stargazers_count, size_kb: r.size || 0, pushed_at: r.pushed_at, created_at: r.created_at || null,
      language: r.language || null, language_color: LANG_COLORS[r.language] || (r.language ? '#8b949e' : null),
      open_issues: null, open_prs: null, last_release_at: null, last_starred_at: null,
    })));
  }
  try {
    const sj = await gh('https://api.github.com/graphql', token, { query: STARS_QUERY, variables: { login: username } });
    for (const n of sj.data?.user?.repositories?.nodes || []) {
      const r = n && repos.find((x) => x.name === n.name);
      if (r) r.last_starred_at = n.stargazers?.edges?.[0]?.starredAt || null;
    }
  } catch { /* star dates are optional */ }
  // (the built-in key first; your own key, if there is one, when it may not)
  let stargazers = null;
  for (const key of [token, privateToken].filter(Boolean)) {
    try { stargazers = stargazersOf(await gh('https://api.github.com/graphql', key, { query: STARGAZERS_QUERY, variables: { login: username } })); } catch { /* visitors are optional */ }
    if (stargazers) break;
  }
  if (!stargazers) warn('the people who starred your repos could not be read, so no visitors walk in');
  try {
    const cj = await gh('https://api.github.com/graphql', token, { query: CHECKS_QUERY, variables: { login: username } });
    const m = checksMap(cj.data?.user?.repositories?.nodes);
    for (const r of repos) r.ci = m.get(r.name) ?? null;
  } catch { /* traffic lights are optional */ }
  try {
    const m = totalsMap((await gh('https://api.github.com/graphql', token, { query: TOTALS_QUERY, variables: { login: username } })).data?.user?.repositories?.nodes);
    for (const r of repos) r.total_commits = m.get(r.name) ?? null;
  } catch { /* the spire then goes by the past year's commits */ }
  try {
    addExtras(repos, (await gh('https://api.github.com/graphql', token, { query: EXTRA_QUERY, variables: { login: username } })).data?.user?.repositories?.nodes);
  } catch { /* optional */ }
  let last_year = null;
  try {
    const y = new Date().getUTCFullYear() - 1;
    const lj = await gh('https://api.github.com/graphql', token, { query: LAST_YEAR_QUERY, variables: { login: username, from: `${y}-01-01T00:00:00Z`, to: `${y}-12-31T23:59:59Z` } });
    const total = lj.data?.user?.contributionsCollection?.contributionCalendar?.totalContributions;
    if (Number.isFinite(total)) last_year = { year: y, total };
  } catch { /* the scoreboard is optional */ }
  // Your profile repo (named like you) holds this city. It still counts as
  // one of your repos (it gets a tower), but no name sign.
  for (const r of repos) if (r.name.toLowerCase() === username.toLowerCase()) r.profile = true;

  // Private repos become unnamed towers. Each gets an opaque id (a hash of
  // its name) so it keeps the same building; the name itself is dropped.
  let private_towers = [];
  if (includePrivate && privateToken) {
    try {
      const pj = await gh('https://api.github.com/graphql', privateToken, { query: PRIVATE_QUERY });
      const v = pj.data?.viewer;
      if (!v) throw new Error(pj.errors?.map((e) => e.message).join('; ') || 'no data');
      if (v.login.toLowerCase() !== username.toLowerCase()) warn(`the GITWORLD_TOKEN key belongs to ${v.login}, not ${username}, so private repos were left out`);
      else {
        let hist = null;
        try {
          const cc = (await gh('https://api.github.com/graphql', privateToken, { query: PRIVATE_HISTORY_QUERY })).data?.viewer?.contributionsCollection;
          if (cc) hist = historyMap(cc);
        } catch { /* history is optional */ }
        let nodes = (v.repositories?.nodes || []).filter(Boolean);
        // Hidden private repos are dropped here, by code (or by name, though
        // a name in the public config file gives it away).
        if (nodes.some((n) => hidden.has(n.name.toLowerCase()))) warn('the "hide" list names a private repo, and your config file is public. Replace the name with its code: run  node gitworld/generate.mjs --hide-code <repo name>  on your computer.');
        nodes = nodes.filter((n) => !hidden.has(n.name.toLowerCase()) && !hidden.has(privateCode(n.name)));
        let checks = new Map();
        try { checks = checksMap((await gh('https://api.github.com/graphql', privateToken, { query: PRIVATE_CHECKS_QUERY })).data?.viewer?.repositories?.nodes); } catch { /* optional */ }
        let totals = new Map();
        try { totals = totalsMap((await gh('https://api.github.com/graphql', privateToken, { query: PRIVATE_TOTALS_QUERY })).data?.viewer?.repositories?.nodes); } catch { /* optional */ }
        // If the key can't see private commit history at all (no private repo
        // appears in it although some were pushed this year), don't draw them
        // dark: fall back to lighting by last push.
        const yearAgo = Date.now() - 365 * 86400000;
        if (hist && !nodes.some((n) => hist.has(n.name)) && nodes.some((n) => Date.parse(n.pushedAt) > yearAgo)) hist = null;
        private_towers = nodes.map((n) => ({
          id: privateCode(n.name),
          size_kb: n.diskUsage || 0, stars: n.stargazerCount || 0, open_issues: n.issues?.totalCount ?? 0, pushed_at: n.pushedAt || null, created_at: n.createdAt || null,
          commit_days: hist ? hist.get(n.name) || [] : null,
          ci: checks.get(n.name) ?? null,
          total_commits: totals.get(n.name) ?? null,
        }));
      }
    } catch (e) {
      warn(`your GITWORLD_TOKEN key did not work (${String(e.message).slice(0, 120)}). It may have expired: create a new one and replace the secret. Private repos were left out this time.`);
    }
  }

  // Public repos' commit history (the built-in key can read this).
  try {
    const hist = historyMap((await gh('https://api.github.com/graphql', token, { query: PUBLIC_HISTORY_QUERY, variables: { login: username } })).data?.user?.contributionsCollection);
    for (const r of repos) r.commit_days = hist.get(r.name) || [];
  } catch { /* fall back to lighting by last push */ }

  let followers = u.followers?.totalCount ?? null;
  if (followers == null) {
    try { followers = (await gh(`https://api.github.com/users/${username}`, token)).followers ?? null; } catch { /* leave unknown */ }
  }

  const cc = u.contributionsCollection?.contributionCalendar;
  const calendar = (cc?.weeks || []).flatMap((w) =>
    w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 })));

  return {
    username: u.login,
    joined: u.createdAt || null,
    followers,
    contributions: cc?.totalContributions ?? 0,
    calendar,
    repos,
    private_towers,
    last_year,
    stargazers: stargazers || [],
  };
}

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
