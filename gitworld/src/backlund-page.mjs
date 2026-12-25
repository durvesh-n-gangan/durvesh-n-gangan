// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The page behind the Backlund picture: backlund/index.html, a street you can click.
//
// app.js, page.css and the pictures in backlund/art/ stay the same from day to
// day. Only the facts change: they stand in index.html, and the street itself is
// the same drawing as on the profile. Private repos are a number, never a name.
import { readFileSync } from 'node:fs';
import { backlundFacts, backlundPlan } from './backlund.mjs';
import { ALWAYS, draw } from './backlund/city.mjs';
import { plates } from './backlund-split.mjs';
import { earned } from './backlund/group14.mjs';
import { P, facts } from './backlund/kit.mjs';
import { THEMES } from './themes.mjs';
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const { book, off, cards } = JSON.parse(read('./backlund-words.json'));
const TEXTS = new Function(read('./backlund-texts.js') + ';return TEXTS')();
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const attr = (v) => String(v).replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c]));

// map: the same facts as city.json; diary: the lines of earlier nights; svg: the address of the street, seen from backlund/
export function backlundPage(data, { map, diary = {}, svg, site, version }) {
  const d = backlundFacts(data), f = facts(d), { list } = draw(d, { live: true }), film = map.film || {}, w = P.wide;
  const city = {
    user: d.username, date: d.today, year: d.contributions, week: map.week, lamps: map.street.lamps, train: map.street.train,
    best: film.streak?.days || 0, active: film.active || 0, bestDay: film.best || null, streakDates: film.streak || null,
    privates: d.private_towers.length, privWeek: f.weekPrivate.length, cards: earned({ f, data: d }), cardMeans: cards, off,
    homes: backlundPlan(d).houses.map((h) => h?.name || null), plates: plates(backlundPlan(d).houses.map((h) => h?.name)),
    repos: d.repos.map((r) => ({ name: r.name, url: `https://github.com/${d.username}/${r.name}`, language: r.language, pushed: String(r.pushed_at || r.created_at || d.today).slice(0, 10), created: String(r.created_at || r.pushed_at || d.today).slice(0, 10), stars: r.stars, ci: r.ci, kb: r.size_kb, commits: r.commits, days: r.day_counts || {} })),
    places: { shops: w.shops, boards: w.boards, windows: w.windows, back: w.back, lamps: w.lamps, posts: w.posts, stacks: w.stacks, moon: P.moon },
    themes: THEMES.map((t) => [t.name, t.label]), tonight: list.filter((k) => book[k] && !ALWAYS.has(k)).map((k) => [k, ...book[k]]), site: '../',
  };
  const line = TEXTS({ ...city, diary: null }).diary(city.date).replace(/The train carried .*$/, `The train carried ${NUM[city.train] ?? city.train} ${city.train === 1 ? 'carriage' : 'carriages'}.`);
  city.diary = { ...diary, [city.date]: line };
  const t = TEXTS(city), say = attr(t.sentence().trim()), json = JSON.stringify(city).replace(/</g, '\\u003c');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="dark">
<title>Backlund · ${attr(d.username)}</title><meta name="description" content="${say}">
<meta property="og:type" content="website"><meta property="og:title" content="Backlund, the city of ${attr(d.username)}"><meta property="og:description" content="${say}"><meta property="og:url" content="${attr(site)}"><meta property="og:image" content="${attr(site)}files/chat.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="The Backlund Weekly" href="files/news.xml"><link rel="preload" as="fetch" crossorigin href="${attr(svg)}"><link rel="stylesheet" href="page.css?v=${version}"></head><body>
<div id="first" aria-hidden="true"><i></i></div>
<main id="stage" aria-label="Backlund, the street"><div id="world"><div id="city"></div></div></main>
<noscript><img src="${attr(svg)}" alt="${say}" style="width:100%"></noscript>
<script>window.CITY=${json};
fetch(${JSON.stringify(svg)}).then((r)=>{if(!r.ok)throw new Error(r.status);return r.text()}).then((s)=>{document.getElementById('city').innerHTML=s.replace('<svg ','<svg id="citysvg" ');const a=document.createElement('script');a.src='app.js?v=${version}';document.body.append(a)}).catch(()=>{document.body.innerHTML='<p style="padding:40px;color:#e8d2a8;font:18px Georgia,serif">The street did not load. <a style="color:inherit" href="">Try again</a></p>'});</script>
</body></html>
`;
  return { html, files: { 'diary.json': JSON.stringify(city.diary, null, 1) + '\n', 'news.xml': t.feed(site), 'backlund.txt': t.ansi() } };
}
