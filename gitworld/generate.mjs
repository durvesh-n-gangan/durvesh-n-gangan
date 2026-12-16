#!/usr/bin/env node
// GitWorld generator.
//
//   node gitworld/generate.mjs                 real data (needs GITHUB_TOKEN), config theme
//   node gitworld/generate.mjs --demo          sample data, no token needed
//   node gitworld/generate.mjs --theme noir    force a theme (or rotate / random)
//   node gitworld/generate.mjs --date 2026-11-08   pretend it's that date (test auto themes)
//
// Writes:
//   <output_dir>/gitworld-dark.svg    the live city for dark-mode visitors
//   <output_dir>/gitworld-light.svg   the live city for light-mode visitors
//   <output_dir>/themes/<name>.svg    every theme, for browsing and switching
//   <output_dir>/live/gitworld-<mode>-<hash>.svg  the same live city under a
//                                     name that changes whenever the picture does;
//                                     README.md points here so browsers never
//                                     show a stale copy
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from './src/themes.mjs';
import { render, describe } from './src/render.mjs';
import { fetchRaw, derive, privateCode } from './src/data.mjs';
import { demoRaw } from './src/demo.mjs';
import { selectThemes, localDate } from './src/select.mjs';
import { checkSvg } from './src/check.mjs';
import { cityState, commitMessage } from './src/summary.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };

// --hide-code <name>: print the code to put in "hide" for a private repo,
// so its name never has to appear in your public config file.
if (flag('--hide-code')) {
  const name = opt('--hide-code');
  if (!name) { console.error('usage: node gitworld/generate.mjs --hide-code <private repo name>'); process.exit(1); }
  console.log(privateCode(name));
  process.exit(0);
}

const cfgPath = join(root, 'gitworld.config.json');
const cfg = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')) : {};
const today = opt('--date') || localDate(cfg.timezone || 'Asia/Kolkata');
const override = opt('--theme') || process.env.GITWORLD_THEME || '';
// Username: the config value, or (inside GitHub Actions) the repo owner,
// which for a profile repo is you. CI never falls back to sample data.
const inCI = !!process.env.GITHUB_ACTIONS;
// Inside GitHub Actions, "::error::" lines show up on the run's summary page,
// so a failed run says why without digging through the logs.
const fail = (msg) => {
  console.error(inCI ? `::error title=GitWorld::${String(msg).replace(/\r?\n/g, '%0A')}` : msg);
  process.exit(1);
};
process.on('uncaughtException', (e) => fail(e.message));
process.on('unhandledRejection', (e) => fail(e?.message || e));
const cfgUser = cfg.username && cfg.username !== 'YOUR_GITHUB_USERNAME' ? cfg.username : '';
const username = cfgUser || (inCI ? process.env.GITHUB_REPOSITORY_OWNER || '' : '');
const useDemo = flag('--demo') || (!username && !inCI);
if (!useDemo && !username) fail('No username: set "username" in gitworld.config.json.');

const hide = Array.isArray(cfg.hide) ? cfg.hide : [];
const raw = useDemo ? demoRaw(today) : await fetchRaw(username, process.env.GITHUB_TOKEN, { includePrivate: cfg.private_repos !== false, privateToken: process.env.GITWORLD_TOKEN || '', hide });
const data = derive(raw, { todayISO: today, learning: cfg.learning || '', hide });
// How many buildings stand in the city: your most recently pushed repos.
if (cfg.buildings) data.city_size = cfg.buildings;
const out = join(root, cfg.output_dir || 'assets/gitworld');
mkdirSync(join(out, 'themes'), { recursive: true });

const rendered = {};
const failures = [];
for (const t of THEMES) {
  try {
    const svg = render(t, data);
    checkSvg(t.name, svg);
    writeFileSync(join(out, 'themes', `${t.name}.svg`), svg);
    rendered[t.name] = svg;
  } catch (e) {
    failures.push(`${t.name}: ${e.message}`);
  }
}

const pick = selectThemes(cfg, today, override);
const liveDir = join(out, 'live');
mkdirSync(liveDir, { recursive: true });
const liveFiles = {};
for (const [mode, name] of [['dark', pick.dark], ['light', pick.light]]) {
  if (!rendered[name]) { failures.push(`live ${mode} theme "${name}" did not render`); continue; }
  writeFileSync(join(out, `gitworld-${mode}.svg`), rendered[name]);
  const file = `gitworld-${mode}-${createHash('sha1').update(rendered[name]).digest('hex').slice(0, 10)}.svg`;
  writeFileSync(join(liveDir, file), rendered[name]);
  liveFiles[mode] = file;
}
// Keep only the current versions.
for (const f of readdirSync(liveDir)) if (!Object.values(liveFiles).includes(f)) unlinkSync(join(liveDir, f));
// What changed since the last redraw, for the bot's commit message.
const statePath = join(out, 'themes.json');
let prevState = null;
try { prevState = JSON.parse(readFileSync(statePath, 'utf8')).state || null; } catch {}
const state = useDemo ? null : cityState(data);
if (state && process.env.RUNNER_TEMP) writeFileSync(join(process.env.RUNNER_TEMP, 'gitworld-commit.txt'), commitMessage(prevState, state));
writeFileSync(statePath, JSON.stringify({ user: data.username, date: today, live: pick, themes: THEMES.map((t) => ({ name: t.name, label: t.label, mode: t.mode || 'dark' })), ...(state ? { state } : {}) }, null, 2));

// THEMES.md: a gallery page anyone can browse on GitHub, kept in sync with the code.
const rel = (cfg.output_dir || 'assets/gitworld').replace(/^\.?\/*/, '');
const md = ['# GitWorld themes', '', `Every theme below is drawn from the same data. To switch, set \`"theme"\` in \`gitworld.config.json\` (or run the **GitWorld city** workflow by hand and pick one).`, '',
  `Live right now: **${pick.dark}** for dark mode, **${pick.light}** for light mode (${pick.reason}).`, ''];
for (const t of THEMES) md.push(`### ${t.label}`, '', `\`"theme": "${t.name}"\``, '', `<img src="./${rel}/themes/${t.name}.svg" alt="${t.label} GitWorld city" width="100%">`, '');
writeFileSync(join(root, 'THEMES.md'), md.join('\n'));

// Point README.md at the current versions (only the image paths change).
const readmePath = join(root, 'README.md');
if (existsSync(readmePath) && liveFiles.dark && liveFiles.light) {
  const readme = readFileSync(readmePath, 'utf8');
  const esc = rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const next = readme.replace(new RegExp(`\\./${esc}/(?:live/)?gitworld-(dark|light)(?:-[0-9a-f]{10})?\\.svg`, 'g'),
    (_, mode) => `./${rel}/live/${liveFiles[mode]}`);
  // The image's alt text describes the live city in words.
  const alt = describe(data, THEMES.find((t) => t.name === pick.dark)?.label) + ' Click to try other themes.';
  const next2 = next.replace(new RegExp(`(<img alt=")[^"]*(" src="\\./${esc}/live/gitworld-dark)`), (_, a, b) => a + alt.replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c])) + b);
  if (next2 !== readme) writeFileSync(readmePath, next2);
}

// One-line summary on the run's page: what the city was built from.
if (!useDemo) {
  const pubN = (data.repos || []).length, privN = (data.private_towers || []).length;
  const withHist = [...(data.repos || []), ...(data.private_towers || [])].filter((r) => r.day_counts != null).length;
  const issues = [...(data.repos || []), ...(data.private_towers || [])].reduce((a, r) => a + (r.open_issues || 0), 0);
  const msg = `${pubN + privN} buildings (${pubN} public, ${privN} private) · commit history read for ${withHist} of them · open issues: ${issues}`;
  console.log(inCI ? `::notice title=GitWorld::${msg}` : msg);
}

console.log(`${useDemo ? 'demo data' : '@' + data.username} · ${today} · live: dark=${pick.dark}, light=${pick.light} (${pick.reason})`);
console.log(`rendered ${Object.keys(rendered).length}/${THEMES.length} themes into ${out}`);
if (failures.length) fail('FAILED:\n  ' + failures.join('\n  '));
