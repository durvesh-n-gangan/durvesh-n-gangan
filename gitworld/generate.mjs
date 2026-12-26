#!/usr/bin/env node
// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// GitWorld generator.
//
//   node gitworld/generate.mjs                 real data (needs GITHUB_TOKEN), config theme
//   node gitworld/generate.mjs --demo          sample data, no token needed
//   node gitworld/generate.mjs --theme noir    force a theme (or rotate / random)
//   node gitworld/generate.mjs --date 2026-11-08   pretend it's that date (test auto themes)
//   node gitworld/generate.mjs --phase dusk    pretend it's that time of day (dawn, day, dusk, night)
//
// Writes:
//   <output_dir>/gitworld-dark.svg    the live city for dark-mode visitors
//   <output_dir>/gitworld-light.svg   the live city for light-mode visitors
//   <output_dir>/themes/<name>.svg    every theme, for browsing and switching
//   <output_dir>/themes/sky/<phase>.svg   the live theme at every time of day, for the city page
//   <output_dir>/themes/phone/<name>.svg  the narrow phone version of each theme
//   <output_dir>/preview.png          the link preview picture (needs Chrome; once a week)
//   <output_dir>/live/gitworld-<mode>-<hash>.svg  the same live city under a
//                                     name that changes whenever the picture does;
//                                     README.md points here so browsers never
//                                     show a stale copy (and gitworld-<mode>-phone-<hash>.svg,
//                                     the phone version, for small screens)
//   <output_dir>/film/<month>.svg     the same months in their own season, for the film of the year
//   <output_dir>/cards/<repo>.svg     a card for each public repo
//   <output_dir>/backlund.svg, backlund-phone.svg   the moving street at night (src/backlund.mjs), for the
//                                     page behind the picture. When "front" is "backlund" in the config, the
//                                     profile shows the same street in the light of the hour, in pieces
//   <output_dir>/week.svg, badge.svg, strip.svg  the weekly card, the weather badge, the street on its own
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from './src/themes.mjs';
import { render, describe, layoutCity, streetStrip, lastLayout, PHONE } from './src/render.mjs';
import { fetchRaw, derive, privateCode, rawAsOf } from './src/data.mjs';
import { demoRaw } from './src/demo.mjs';
import { selectThemes, localDate, localHour, localMinutes } from './src/select.mjs';
import { PHASES, phaseAt, untilNext, hasSky, atPhase, ownLight } from './src/daynight.mjs';
import { checkSvg } from './src/check.mjs';
import { cityState, commitMessage, cityMap } from './src/summary.mjs';
import { filmPeriod, filmStory } from './src/film.mjs';
import { writePreview } from './src/preview.mjs';
import { repoCard, weekCard, badge } from './src/extras.mjs';
import { backlund, backlundPlan, backlundWords, HOURS, SKY } from './src/backlund.mjs';
import { split, rooms, block } from './src/backlund-split.mjs';
import { backlundPage } from './src/backlund-page.mjs';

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
// --until-next: how many minutes until the next part of the day begins where you live (for .github/workflows/light.yml).
if (flag('--until-next')) { console.log(untilNext(localMinutes(cfg.timezone || 'Asia/Kolkata'))); process.exit(0); }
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
// Visitors you'd rather not show ("hide_visitors": ["name"] in the config).
const noVisit = new Set((Array.isArray(cfg.hide_visitors) ? cfg.hide_visitors : []).map((s) => String(s).toLowerCase()));
raw.stargazers = cfg.visitors === false ? [] : (raw.stargazers || []).filter((g) => !noVisit.has(g.login.toLowerCase()));
const data = derive(raw, { todayISO: today, learning: cfg.learning || '', hide });
// How many buildings stand in the city: your most recently pushed repos.
if (cfg.buildings) data.city_size = cfg.buildings;
// The hour where you live (not for a --date run), so the parking meter can
// count down to midnight while your streak waits for today's contribution.
if (!opt('--date')) data.hour = localHour(cfg.timezone || 'Asia/Kolkata');
data.timezone = cfg.timezone || 'Asia/Kolkata';
if (cfg.weekly_goal) data.weekly_goal = cfg.weekly_goal;
if (cfg.festival_dates) data.festival_dates = cfg.festival_dates;
// Your own touches: the gate's name and motto, your birthday (MM-DD), repos
// that always get a building, and what the walker wears.
for (const k of ['city_name', 'motto', 'birthday', 'pin', 'walker']) if (cfg[k]) data[k] = cfg[k];
// The everyday things on the pavement take turns unless you ask for them all.
data.street = cfg.street === 'full' ? 'full' : 'calm';
const out = join(root, cfg.output_dir || 'assets/gitworld');
const rel = (cfg.output_dir || 'assets/gitworld').replace(/^\.?\/*/, ''); // as written in links
mkdirSync(join(out, 'themes', 'phone'), { recursive: true });
// The phone version shows your most recently pushed few repos.
const phoneData = { ...data, city_size: cfg.phone_buildings || Math.min(PHONE.buildings, data.city_size || PHONE.buildings), width: PHONE.width };

const pick = selectThemes(cfg, today, override);
// The time of day over the live city ("daynight" in the config). light.yml asks
// for a redraw a few minutes before the light changes, so look a little ahead of the clock.
const phase = !cfg.auto?.daynight ? null : PHASES.includes(opt('--phase')) ? opt('--phase') : opt('--date') ? null : phaseAt(localMinutes(data.timezone), 10);
const lit = (t) => (phase && (t.name === pick.dark || t.name === pick.light) ? atPhase(t, phase) : t);
const themes = THEMES.map(lit);
const rendered = {};
const failures = [];
for (const t of themes) {
  try {
    const svg = render(t, data);
    checkSvg(t.name, svg);
    writeFileSync(join(out, 'themes', `${t.name}.svg`), svg);
    rendered[t.name] = svg;
    const small = render(t, phoneData, { width: PHONE.width });
    checkSvg(`${t.name} (phone)`, small);
    writeFileSync(join(out, 'themes', 'phone', `${t.name}.svg`), small);
    rendered[t.name + ':phone'] = small;
  } catch (e) {
    failures.push(`${t.name}: ${e.message}`);
  }
}

// The live theme at the other times of day, so the city page can show the
// right sky by its own clock, however long ago this ran.
const skyDir = join(out, 'themes', 'sky');
mkdirSync(join(skyDir, 'phone'), { recursive: true });
const skies = phase && hasSky(pick.dark) ? {} : null;
for (const p of PHASES) {
  const files = [join(skyDir, `${p}.svg`), join(skyDir, 'phone', `${p}.svg`)];
  if (!skies) { for (const f of files) if (existsSync(f)) unlinkSync(f); continue; }
  const t = atPhase(THEMES.find((x) => x.name === pick.dark), p);
  try {
    const pair = p === phase ? [rendered[t.name], rendered[t.name + ':phone']] : [render(t, data), render(t, phoneData, { width: PHONE.width })];
    pair.forEach((svg, i) => { checkSvg(`${t.name} at ${p}`, svg); writeFileSync(files[i], svg); });
    skies[p] = { label: t.label, mode: t.mode || 'dark' };
  } catch (e) { failures.push(`${pick.dark} at ${p}: ${e.message}`); }
}
const liveDir = join(out, 'live');
mkdirSync(liveDir, { recursive: true });
const liveFiles = {};
for (const [mode, name] of [['dark', pick.dark], ['light', pick.light]]) {
  for (const [kind, key] of [['', name], ['-phone', name + ':phone']]) {
    if (!rendered[key]) { failures.push(`live ${mode}${kind} theme "${name}" did not render`); continue; }
    writeFileSync(join(out, `gitworld-${mode}${kind}.svg`), rendered[key]);
    const file = `gitworld-${mode}${kind}-${createHash('sha1').update(rendered[key]).digest('hex').slice(0, 10)}.svg`;
    writeFileSync(join(liveDir, file), rendered[key]);
    liveFiles[mode + kind] = file;
  }
}
// The pictures that go with the city, in the live theme: a card for each
// public repo, a weekly card, a weather badge and the street on its own.
// The badge and the strip can sit in README.md too, so they also get a name
// that changes with the picture.
const liveTheme = themes.find((t) => t.name === pick.dark);
const cardDir = join(out, 'cards');
mkdirSync(cardDir, { recursive: true });
const cards = [], extra = (file, draw) => {
  try { const svg = draw(); checkSvg(file, svg); writeFileSync(join(out, file), svg); return svg; } catch (e) { failures.push(`${file}: ${e.message}`); return null; }
};
for (const r of data.repos || []) {
  if (r.private || r.profile || !/^[\w.-]+$/.test(r.name)) continue;
  if (extra(`cards/${r.name}.svg`, () => repoCard(liveTheme, r, data))) cards.push(`${r.name}.svg`);
}
for (const f of readdirSync(cardDir)) if (!cards.includes(f)) unlinkSync(join(cardDir, f));
extra('week.svg', () => weekCard(liveTheme, data));
for (const [name, svg] of [['badge', extra('badge.svg', () => badge(liveTheme, data))], ['strip', extra('strip.svg', () => streetStrip(liveTheme, data))]]) {
  if (!svg) continue;
  liveFiles[name] = `${name}-${createHash('sha1').update(svg).digest('hex').slice(0, 10)}.svg`;
  writeFileSync(join(liveDir, liveFiles[name]), svg);
}
// Backlund, the realistic street, for dark and light mode. These two are always the night: the page behind the picture is built on them.
for (const [name, svg] of [['backlund', extra('backlund.svg', () => backlund(data))], ['backlund-phone', extra('backlund-phone.svg', () => backlund(data, { phone: true }))]]) {
  if (!svg) continue;
  liveFiles[name] = `${name}-${createHash('sha1').update(svg).digest('hex').slice(0, 10)}.svg`;
  writeFileSync(join(liveDir, liveFiles[name]), svg);
}
// The same street in three pieces, so the castle in its corner can have a click
// of its own, and the halls that take the city's place. They stand in the light of the
// hour. If anything here fails, the profile shows the night in one piece.
let pieces = false;
if (liveFiles.backlund && liveFiles['backlund-phone']) {
  try {
    const [wide, phone] = [false, true].map((small) => split(backlund(data, { phone: small, phase }), { phone: small, hour: HOURS[phase] }));
    if (!wide || !phone) throw new Error('the street has another shape today');
    const all = { ...rooms(backlundPlan(data).houses.map((h) => h?.name)), ...Object.fromEntries(Object.entries(wide)), ...Object.fromEntries(Object.entries(phone).map(([k, v]) => [`${k}-phone`, v])) };
    for (const [k, svg] of Object.entries(all)) checkSvg(`backlund ${k}`, svg);
    for (const [k, svg] of Object.entries(all)) {
      // the code stands in the middle, because git compares files with the same ending: so it keeps only what is new since the last morning, not the whole picture again
      liveFiles[`corner-${k}`] = `corner-${createHash('sha1').update(svg).digest('hex').slice(0, 10)}-${k}${/^(sky|castle|street)/.test(k) ? `-${HOURS[phase] || 'night'}` : ''}.svg`;
      writeFileSync(join(liveDir, liveFiles[`corner-${k}`]), svg);
    }
    pieces = true;
  } catch (e) { console.warn(`Backlund stays in one piece: ${e.message}`); }
}
// Keep only the current versions.
// GitHub and browsers go on showing the page they saved for some minutes after
// a redraw, so the pictures of the last 3 redraws stay: an old page never
// points at a file that is gone. last.json lists them, newest first.
const lastFile = join(liveDir, 'last.json'), nowLive = Object.values(liveFiles).sort();
let last = [readdirSync(liveDir).filter((f) => f.endsWith('.svg') && !nowLive.includes(f))];
try { last = JSON.parse(readFileSync(lastFile, 'utf8')); } catch { /* the first time */ }
last = [nowLive, ...last.filter((l) => l.length && String(l) !== String(nowLive))].slice(0, 4);
writeFileSync(lastFile, JSON.stringify(last, null, 1) + '\n');
for (const f of readdirSync(liveDir)) if (f !== 'last.json' && !last.flat().includes(f)) unlinkSync(join(liveDir, f));
// The time-lapse: the city at the end of each of the last 12 months, in
// your configured theme (festivals aside, so past months don't redraw when
// a festival starts). Past months come out the same every run, so only the
// newest frames change in git.
const tlTheme = THEMES.find((t) => t.name === cfg.theme) || THEMES.find((t) => t.name === pick.dark) || THEMES[0];
const tlDir = join(out, 'timelapse');
mkdirSync(tlDir, { recursive: true });
const frames = [], pastOf = new Map();
for (let k = 12; k >= 1; k--) {
  const [y, m] = today.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - k, 0)).toISOString().slice(0, 10); // last day of that month
  const past = derive(rawAsOf(raw, last), { todayISO: last, learning: cfg.learning || '', hide });
  if (cfg.buildings) past.city_size = cfg.buildings;
  pastOf.set(last, past);
  try {
    const svg = render(tlTheme, past);
    checkSvg(`timelapse ${last}`, svg);
    const file = `${last.slice(0, 7)}.svg`;
    writeFileSync(join(tlDir, file), svg);
    frames.push({ month: last.slice(0, 7), date: last, file, buildings: layoutCity(past).length, contributions: past.contributions });
  } catch (e) { failures.push(`timelapse ${last}: ${e.message}`); }
}
for (const f of readdirSync(tlDir)) if (!frames.some((x) => x.file === f)) unlinkSync(join(tlDir, f));

// The film of the year: the same past months, each in the theme of its own
// season (the middle of the month decides), then today's city. A month whose
// season is the time-lapse's theme uses that picture, so nothing is saved twice.
const filmDir = join(out, 'film'), filmFiles = [];
mkdirSync(filmDir, { recursive: true });
let film = null;
try {
  const span = filmPeriod(data), themeOf = (day) => THEMES.find((t) => t.name === selectThemes({ ...cfg, theme: tlTheme.name, auto: { ...cfg.auto, festivals: false } }, day.slice(0, 8) + '15').dark);
  const signs = () => lastLayout.filter((q) => q.kind === 'sign'); // of the picture drawn last
  const draw = (file, t, d, opts) => { const svg = render(t, d, opts); checkSvg(`film ${file}`, svg); writeFileSync(join(filmDir, file), svg); filmFiles.push(file); return `film/${file}`; };
  const stops = frames.filter((f) => span && f.date >= span.from && f.date <= span.to).map((f) => {
    const t = themeOf(f.date), past = pastOf.get(f.date);
    const same = t.name === tlTheme.name; if (same) render(t, past);
    return { date: f.date, data: past, file: same ? `timelapse/${f.file}` : draw(f.file, t, past), signs: signs() };
  });
  const small = phoneData.city_size;
  if (span?.to === today) {
    const t = themeOf(today), own = ownLight(t.name), at = (kind) => (skies && t.name === pick.dark ? `themes/sky/${kind}${own}.svg` : `themes/${kind}${t.name}.svg`);
    render(t, data);
    stops.push({ date: today, data, file: at(''), phone: at('phone/'), signs: signs() });
  } else if (stops.length) { // January: the year ends with December's picture
    const end = stops.at(-1);
    end.phone = draw(`${end.date.slice(0, 7)}-phone.svg`, themeOf(end.date), { ...end.data, city_size: small, width: PHONE.width }, { width: PHONE.width });
  }
  film = filmStory(data, stops);
} catch (e) { failures.push(`film: ${e.message}`); }
for (const f of readdirSync(filmDir)) if (!filmFiles.includes(f)) unlinkSync(join(filmDir, f));

// city.json: where each building stands, for the page's hover cards and
// links. Public repos only get details; a private building is just a shape.
const map = cityMap(data, { theme: tlTheme.name, label: tlTheme.label, frames }, phoneData, film);
writeFileSync(join(out, 'city.json'), JSON.stringify(map, null, 1));

// backlund/: the street you can click, behind the picture on the profile.
const streetDir = join(root, 'backlund');
let streetPage = false;
if (existsSync(join(streetDir, 'app.js')) && liveFiles.backlund) {
  try {
    const hashOf = (f) => createHash('sha1').update(readFileSync(join(streetDir, f))).digest('hex'), at = (f) => join(streetDir, 'files', f), user = data.username.toLowerCase();
    let diary = {}; try { diary = useDemo ? {} : JSON.parse(readFileSync(at('diary.json'), 'utf8')); } catch { /* the first night */ }
    const { html, files } = backlundPage(data, { map, diary, svg: `../${rel}/backlund.svg?v=${liveFiles.backlund.slice(9, 19)}`, site: `https://${user}.github.io/${user}/backlund/`, version: (hashOf('app.js') + hashOf('page.css')).replace(/^(.{5}).{35}(.{5}).*$/, '$1$2') });
    mkdirSync(join(streetDir, 'files'), { recursive: true });
    writeFileSync(join(streetDir, 'index.html'), html);
    for (const [f, text] of Object.entries(files)) writeFileSync(at(f), text);
    streetPage = true;
  } catch (e) { failures.push(`backlund page: ${e.message}`); }
}

// What changed since the last redraw, for the bot's commit message.
const statePath = join(out, 'themes.json');
let prevInfo = {};
try { prevInfo = JSON.parse(readFileSync(statePath, 'utf8')); } catch {}
const prevState = prevInfo.state || null;
const state = useDemo ? null : cityState(data);
if (state && process.env.RUNNER_TEMP) writeFileSync(join(process.env.RUNNER_TEMP, 'gitworld-commit.txt'), commitMessage(prevState, state));
// The link preview picture, redrawn once a week or when the live theme
// changes: a picture can't be saved as small changes the way the SVGs are,
// so redrawing it every hour would make the repo grow fast.
let preview = prevInfo.preview || null;
const previewFile = join(out, 'preview.png');
const weekOld = !preview?.date || Date.parse(today) - Date.parse(preview.date) >= 7 * 864e5;
if (rendered[pick.dark] && (!existsSync(previewFile) || weekOld || preview?.theme !== pick.dark)) {
  if (writePreview(previewFile, rendered[pick.dark], liveTheme, data)) preview = { date: today, theme: pick.dark };
  else console.log(inCI ? '::warning title=GitWorld::Could not draw the link preview picture (Chrome not found).' : 'link preview skipped: Chrome not found');
}
writeFileSync(statePath, JSON.stringify({ user: data.username, date: today, live: pick, ...(cfg.front ? { front: cfg.front } : {}), ...(skies ? { sky: { theme: pick.dark, now: phase, timezone: data.timezone, lights: skies } } : {}), themes: themes.map((t) => ({ name: t.name, label: t.label, mode: t.mode || 'dark' })), ...(state ? { state } : {}), ...(preview ? { preview } : {}) }, null, 2));

// The city page's link preview tags: crawlers need full addresses, so fill
// in the GitHub Pages address of this repo (your profile repo by default).
const pagePath = join(root, 'index.html');
const slug = process.env.GITHUB_REPOSITORY || (data.username ? `${data.username}/${data.username}` : '');
if (existsSync(pagePath) && slug && preview && !useDemo) {
  const [owner, repo] = slug.split('/');
  const site = repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? `https://${owner.toLowerCase()}.github.io/` : `https://${owner.toLowerCase()}.github.io/${repo}/`;
  const attr = (v) => String(v).replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c]));
  const tags = {
    'og:title': `${data.username}'s GitWorld city`,
    'og:description': describe(data, liveTheme?.label),
    'og:url': site,
    'og:image': `${site}${rel}/preview.png?v=${preview.date}`,
  };
  const page = readFileSync(pagePath, 'utf8');
  let next = page;
  for (const [k, v] of Object.entries(tags)) next = next.replace(new RegExp(`(<meta property="${k}" content=")[^"]*(">)`), (_, a, b) => a + attr(v) + b);
  if (next !== page) writeFileSync(pagePath, next);
}

// THEMES.md: a gallery page anyone can browse on GitHub, kept in sync with the code.
const md = ['# GitWorld themes', '', `Every theme below is drawn from the same data. To switch, set \`"theme"\` in \`gitworld.config.json\` (or run the **GitWorld city** workflow by hand and pick one).`, '',
  `Live right now: **${pick.dark}** for dark mode, **${pick.light}** for light mode (${pick.reason}).`, ''];
for (const t of THEMES) md.push(`### ${t.label}`, '', `\`"theme": "${t.name}"\``, '', `<img src="./${rel}/themes/${t.name}.svg" alt="${t.label} GitWorld city" width="100%">`, '');
writeFileSync(join(root, 'THEMES.md'), md.join('\n'));

// Point README.md at the current versions (only the image paths change).
const readmePath = join(root, 'README.md');
if (existsSync(readmePath) && liveFiles.dark && liveFiles.light && liveFiles['dark-phone'] && liveFiles['light-phone']) {
  const old = readFileSync(readmePath, 'utf8');
  // "front" in the config picks the picture at the top: "backlund" (the night street) or "city".
  const L = (k) => `./${rel}/live/${liveFiles[k]}`, top = /<div>\s*(?:<su[bp]>)+<details name="backlund"[\s\S]*?<\/su[bp]>\s*<\/div>|(?:<a href="[^"]*">\s*)?<picture>(?:(?!<\/picture>)[\s\S])*?\/live\/(?:gitworld-dark|backlund)-[\s\S]*?<\/picture>(?:\s*<\/a>)?/;
  const home = old.match(/href="(https:\/\/[\w-]+\.github\.io\/[\w.-]+\/)/)?.[1], linked = (s) => (home ? `<a href="${home}">${s}</a>` : s);
  const fronts = {
    castle: () => block({ src: (k) => L(`corner-${k}`), page: `${home}backlund/`, home: home + (streetPage ? 'backlund/' : ''), houses: backlundPlan(data).houses.map((h) => h?.name), user: data.username, sky: SKY[phase] }),
    backlund: () => linked(`\n<picture>\n  <source media="(max-width: 600px)" srcset="${L('backlund-phone')}">\n  <img alt="" src="${L('backlund')}" width="100%">\n</picture>\n`),
    city: () => linked(`\n<picture>\n  <source media="(max-width: 600px) and (prefers-color-scheme: light)" srcset="${L('light-phone')}">\n  <source media="(max-width: 600px)" srcset="${L('dark-phone')}">\n  <source media="(prefers-color-scheme: light)" srcset="${L('light')}">\n  <img alt="" src="${L('dark')}" width="100%">\n</picture>\n`),
  };
  const front = cfg.front === 'backlund' && liveFiles.backlund && liveFiles['backlund-phone'] ? 'backlund' : 'city'; // without a street, the city steps in
  const readme = cfg.front ? old.replace(top, fronts[front === 'backlund' && pieces && home ? 'castle' : front]) : old;
  const esc = rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const next = readme.replace(new RegExp(`\\./${esc}/(?:live/)?gitworld-(dark|light)(-phone)?(?:-[0-9a-f]{10})?\\.svg`, 'g'),
    (_, mode, kind) => `./${rel}/live/${liveFiles[mode + (kind || '')]}`)
    .replace(new RegExp(`\\./${esc}/(?:live/)?(badge|strip|backlund(?:-phone)?)(?:-[0-9a-f]{10})?\\.svg`, 'g'), (all, name) => (liveFiles[name] ? `./${rel}/live/${liveFiles[name]}` : all));
  // The image's alt text describes the live city in words.
  const alt = describe(data, liveTheme?.label) + ' Click to explore it and try other themes.';
  const next2 = next.replace(new RegExp(`(<img alt=")[^"]*(" src="\\./${esc}/live/gitworld-dark)`), (_, a, b) => a + alt.replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c])) + b);
  // Backlund describes itself, when it is on the profile.
  const next3 = next2.replace(new RegExp(`(<img alt=")[^"]*(" src="\\./${esc}/live/(?:backlund-|corner-[0-9a-f]{10}-street-))`), (_, a, b) => a + (backlundWords(data, pieces ? phase : 'night') + ' Click to walk into the street.').replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c])) + b);
  // The picture at the top opens the page of the same city.
  const next4 = next3.replace(/href="(https:\/\/[\w-]+\.github\.io\/[\w.-]+\/)(?:backlund\/)?"/g, (_, a) => `href="${a}${front === 'backlund' && streetPage ? 'backlund/' : ''}"`);
  if (next4 !== old) writeFileSync(readmePath, next4);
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
console.log(`rendered ${Object.keys(rendered).filter((k) => !k.endsWith(':phone')).length}/${THEMES.length} themes (and their phone versions) into ${out}`);
if (failures.length) fail('FAILED:\n  ' + failures.join('\n  '));
