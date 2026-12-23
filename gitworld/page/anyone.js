// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// city.html: any GitHub user as a city. It asks GitHub's public API for what
// everyone may see (no key, nothing is sent anywhere else) and draws the city
// right here with the same code the workflow uses (../src).
import { publicCity, isUsername, EVENTS_PAGE, EVENTS_PAGES } from '../src/public.mjs';
import { render, PHONE } from '../src/render.mjs';
import { THEMES } from '../src/themes.mjs';
import { atPhase, phaseAt } from '../src/daynight.mjs';
import { selectThemes, localDate, localMinutes } from '../src/select.mjs';
import { setBackdrop, hasBackdrop } from '../src/backdrops.mjs';
import { cityMap } from '../src/summary.mjs';
import { wallColours } from '../src/scene3d.mjs';

const $ = (id) => document.getElementById(id);
const saved = (k) => { try { return JSON.parse(localStorage.getItem('gitworld-' + k)); } catch { return null; } };
const lang = ['hi', 'mr'].includes(saved('lang')) ? saved('lang') : 'en', words = (window.GitWorldWords || {})[lang] || {};
const T = (s, v = {}) => (words[s] || s).replace(/\{(\w+)\}/g, (all, k) => (k in v ? v[k] : all));
document.documentElement.lang = lang;
const calm = !!saved('hc');
document.documentElement.classList.toggle('hc', calm);
for (const e of document.querySelectorAll('[data-t]')) e.textContent = T(e.textContent);
for (const id of ['prev', 'next', 'to3d']) { $(id).title = T($(id).title); $(id).setAttribute('aria-label', $(id).title); }

let timezone = 'UTC';
try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { /* keep UTC */ }
const narrow = matchMedia('(max-width: 600px)');

// ---- What GitHub says about someone. Kept for this tab for 10 minutes, so
// trying themes or going back costs no more questions.
class Problem extends Error {}
async function ask(path) {
  let r;
  try { r = await fetch('https://api.github.com' + path, { headers: { Accept: 'application/vnd.github+json' } }); } catch { throw new Problem(T('Could not reach GitHub. Check your connection and try again.')); }
  if (r.ok) return r.json();
  if (r.status === 404) throw new Problem(T('GitHub has no user with that name.'));
  if (r.headers.get('x-ratelimit-remaining') === '0' || r.status === 429) {
    const reset = Number(r.headers.get('x-ratelimit-reset')) * 1000, time = reset > Date.now() ? new Date(reset).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    throw new Problem(time ? T('GitHub lets you look up about 20 cities an hour. Try again at {time}.', { time }) : T('GitHub is busy. Try again in a few minutes.'));
  }
  throw new Problem(T('GitHub is busy. Try again in a few minutes.'));
}
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o?.[k] ?? null]));
async function lookUp(name) {
  const key = 'gitworld-anyone:' + name.toLowerCase();
  try { const c = JSON.parse(sessionStorage.getItem(key)); if (c && Date.now() - c.at < 6e5) return c; } catch { /* ask again */ }
  const u = '/users/' + encodeURIComponent(name), page = (n) => ask(`${u}/events/public?per_page=${EVENTS_PAGE}&page=${n}`);
  const user = await ask(u); // first, so a wrong name costs one question
  const latest = async () => { // back a week at least, for the street lamps
    const all = [];
    for (let n = 1; n <= EVENTS_PAGES; n++) {
      const got = await page(n); all.push(...got);
      if (got.length < EVENTS_PAGE) return { events: all, more: false };
      if (Date.now() - Date.parse(got.at(-1).created_at) > 8 * 864e5) break;
    }
    return { events: all, more: true };
  };
  const [repos, seen] = await Promise.all([ask(`${u}/repos?type=owner&sort=pushed&per_page=100`), latest().catch(() => ({ events: null, more: false }))]);
  const answers = {
    at: Date.now(), user: pick(user, ['login', 'created_at', 'followers', 'public_repos']), more: seen.more,
    repos: repos.map((r) => pick(r, ['name', 'full_name', 'fork', 'private', 'stargazers_count', 'size', 'pushed_at', 'created_at', 'language', 'archived', 'homepage', 'default_branch'])),
    events: seen.events && seen.events.map((e) => ({ type: e.type, created_at: e.created_at, repo: { name: e.repo?.name }, payload: { ...pick(e.payload, ['action', 'ref_type']), release: { tag_name: e.payload?.release?.tag_name || null } } })),
  };
  try { sessionStorage.setItem(key, JSON.stringify(answers)); } catch { /* no room: ask again next time */ }
  return answers;
}

// ---- The theme: the season's, in the light of the hour where the visitor
// is, until they pick one.
const season = () => selectThemes({ theme: 'winter-night', light_theme: 'same', timezone, auto: { festivals: true, seasons: true, between: 'pastel-day' } }, localDate(timezone)).dark;
let picked = null, now = null, turn = 0, url = null;
const themeName = () => picked || season();
const look = () => { const t = THEMES.find((x) => x.name === themeName()); return picked ? t : atPhase(t, phaseAt(localMinutes(timezone))); };
$('theme').append(new Option(T('Season and time of day'), ''), ...THEMES.map((t) => new Option(t.label, t.name)));

async function painting(name) {
  if (!name || hasBackdrop(name)) return;
  const r = await fetch(new URL(`../art/${name}.jpg`, import.meta.url));
  if (!r.ok) throw new Problem(T('Could not load this theme. Try refreshing.'));
  const blob = await r.blob();
  setBackdrop(name, await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(blob); }));
}

async function paint() {
  const mine = ++turn, t = look(), { data, phone } = now;
  $('theme').value = picked || '';
  hash();
  try { await painting(t.backdrop); } catch (e) { say(e.message, true); return; }
  if (mine !== turn) return; // they already chose something else
  const small = narrow.matches, svg = small ? render(t, phone, { width: PHONE.width }) : render(t, data);
  // As an image, so nothing in someone's repo names can ever run on this page.
  const next = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), old = url;
  url = next;
  $('city').onload = () => { if (old) URL.revokeObjectURL(old); };
  $('city').src = next + (calm ? '#still' : '');
  $('city').alt = new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('title')?.textContent || '';
  $('stage').classList.toggle('phone', small);
  spots(small);
  lastSvg = svg;
  if (three) three.setTheme(t, wallColours(svg, now.map3)); else if (want3d) open3d();
}

// ---- Buildings to hover, focus and click.
const ago = (iso) => {
  const d = Math.round((Date.parse(now.map.date) - Date.parse(iso)) / 864e5);
  return d <= 0 ? T('today') : d === 1 ? T('yesterday') : d < 45 ? T('{n} days ago', { n: d }) : d < 600 ? T('{n} months ago', { n: Math.round(d / 30) }) : T('{n} years ago', { n: Math.round(d / 365) });
};
const address = (b) => `https://github.com/${encodeURIComponent(now.data.username)}/${encodeURIComponent(b.name)}`;
const factsOf = (b) => [[b.language, b.stars === 1 ? T('1 star') : T('{n} stars', { n: b.stars })].filter(Boolean).join(' · '), b.pushed && T('Last push {when}', { when: ago(b.pushed) })].filter(Boolean);
function card(b, el) {
  const tip = $('tip'), name = document.createElement('b');
  name.textContent = b.name;
  tip.replaceChildren(name, ...factsOf(b).map((f) => { const d = document.createElement('div'); d.textContent = f; return d; }));
  tip.hidden = false;
  const wrap = tip.parentElement.getBoundingClientRect(), r = el.getBoundingClientRect(), half = tip.offsetWidth / 2;
  tip.style.left = Math.min(Math.max(r.left - wrap.left + r.width / 2, half), wrap.width - half) + 'px';
  tip.style.top = r.top - wrap.top + 'px';
}
const noCard = () => { $('tip').hidden = true; };
function spots(small) {
  noCard();
  const map = small ? now.map.phone : { width: 900, buildings: now.map.buildings }, k = map.width / 100, v = now.map.height / 100;
  $('hot').replaceChildren(...map.buildings.map((b) => {
    const a = document.createElement('a');
    a.href = address(b); a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('aria-label', [b.name, ...factsOf(b)].join(', '));
    Object.assign(a.style, { left: b.x / k + '%', top: b.y / v + '%', width: b.w / k + '%', height: b.h / v + '%' });
    a.onmouseenter = a.onfocus = () => card(b, a); a.onmouseleave = a.onblur = noCard;
    return a;
  }));
}

// ---- The same city in 3D (city3d.js), once someone asks for it.
let three = null, want3d = false, lastSvg = '', asking = 0;
const touch = matchMedia('(hover: none)').matches;
const hint = () => { $('hint').textContent = !three ? '' : three.walking() ? (touch ? T('Swipe sideways to look around, tap a building for its details. ‹ and › go to the next building.') : T('Drag to look around, click a building to open it on GitHub. ‹ and › go to the next building.')) : touch ? T('Swipe sideways to turn the city, pinch to zoom, tap a building for its details.') : T('Drag to turn the city, click a building to open it on GitHub. The buttons on the picture zoom.'); };
$('to3d').hidden = !window.WebGLRenderingContext;
let place; // the building you stood at, when the page turns from wide to narrow
function leave3d() { asking++; if (three) { const keep = want3d; place = three.walking(); three.close(); want3d = keep; } }
async function open3d(focus) {
  const mine = ++asking; want3d = want3d || '3d'; // '3d' from above, 'walk' on the street
  try {
    const { open3d: start } = await import('./city3d.js');
    if (mine !== asking || three || !now) return;
    const { map } = now; now.map3 = { width: narrow.matches ? map.phone.width : 900, buildings: narrow.matches ? map.phone.buildings : map.buildings, street: map.street };
    three = start({ stage: $('stage'), map: now.map3, theme: look(), fills: wallColours(lastSvg, now.map3), today: map.date, week: map.week, T, href: address, facts: factsOf, onWalk: (on) => { want3d = on ? 'walk' : '3d'; hint(); hash(); }, tip: card, untip: noCard,
      still: () => calm || matchMedia('(prefers-reduced-motion: reduce)').matches,
      onClose: (inside) => { three = null; want3d = false; $('hot').hidden = false; hint(); hash(); if (inside) $('to3d').focus({ preventScroll: true }); } });
    if (!three) { want3d = false; say(T("This browser can't show the city in 3D."), true); return; }
    $('hot').hidden = true; noCard(); hint(); hash();
    if (want3d === 'walk') three.walk(typeof place === 'string' ? place : undefined);
    place = null;
    if (focus) three.focus();
  } catch (e) { console.error(e); want3d = false; say(T("The 3D city didn't load. Try refreshing."), true); }
}
$('to3d').onclick = () => open3d(true);

// ---- Looking someone up.
const say = (text, bad) => { $('status').textContent = text; $('status').hidden = !text; $('status').classList.toggle('err', !!bad); };
let asked = 0;
async function visit(name) {
  const mine = ++asked;
  name = name.trim().replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
  $('user').value = name;
  if (!name) { say(T('Type a GitHub username first.'), true); return; }
  if (!isUsername(name)) { say(T('That is not a GitHub username. Use letters, numbers and single hyphens.'), true); return; }
  $('go').disabled = true; say(T('Building the city…'));
  try {
    const answers = await lookUp(name);
    if (mine !== asked) return;
    const data = publicCity(answers, { timezone }), phone = { ...data, city_size: PHONE.buildings, width: PHONE.width };
    leave3d(); // another street: the 3D one is built again from it
    now = { answers, data, phone, map: cityMap(data, null, phone) };
    const user = data.username;
    $('title').textContent = T("{user}'s city", { user }); document.title = $('title').textContent + ' · GitWorld';
    $('avatar').src = `https://github.com/${encodeURIComponent(user)}.png?size=64`; $('avatar').hidden = false;
    $('user').value = user;
    $('hot').setAttribute('aria-label', $('title').textContent);
    const n = data.repos.length, more = data.total_repos > now.map.buildings.length;
    $('note').textContent = (!n ? T('No public repos yet, so the street is empty.') : more ? T('The {n} most recently pushed of {all} public repos stand here.', { n: now.map.buildings.length, all: data.total_repos }) : T('Every public repo stands here.')) + ' ' +
      (data.covered ? T('Cars, lamps and the train go by public activity GitHub still lists (the last {n} days).', { n: data.covered }) : T('Recent activity could not be read this time.')) + ' ' + T('Private repos and yearly contributions are never shown here.');
    $('view').hidden = false;
    say('');
    await paint();
  } catch (e) {
    if (mine !== asked) return;
    if (!(e instanceof Problem)) console.error(e);
    say(e instanceof Problem ? e.message : T('Something went wrong while drawing. Try refreshing.'), true);
  } finally { if (mine === asked) $('go').disabled = false; }
}

const flash = (b, text) => { const was = b.dataset.was || (b.dataset.was = b.textContent); b.textContent = text; setTimeout(() => { b.textContent = was; }, 1800); };
async function copy(b, text, done) { try { await navigator.clipboard.writeText(text); flash(b, done); } catch { window.prompt(b.textContent, text); } }

// ---- The address holds the view: #user=octocat&theme=noir
function hash() {
  const p = new URLSearchParams({ user: now.data.username });
  if (picked) p.set('theme', picked);
  if (want3d) p.set('view', want3d);
  history.replaceState(null, '', '#' + p);
}
function open() {
  const p = new URLSearchParams(location.hash.slice(1));
  picked = THEMES.some((t) => t.name === p.get('theme')) ? p.get('theme') : null;
  want3d = /^(3d|walk)$/.test(p.get('view')) && p.get('view');
  if (p.get('user')) visit(p.get('user')); else $('user').focus();
}
const step = (d) => { const i = THEMES.findIndex((t) => t.name === themeName()); picked = THEMES[(i + d + THEMES.length) % THEMES.length].name; paint(); };
$('form').onsubmit = (e) => { e.preventDefault(); visit($('user').value); };
$('theme').onchange = (e) => { picked = e.target.value || null; paint(); };
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('copy').onclick = () => copy($('copy'), location.href, T('Link copied'));
narrow.addEventListener('change', () => { if (now) { leave3d(); paint(); } });
window.addEventListener('hashchange', open);
open();
