// Puts GitWorld into someone's profile repo. The starter workflow
// (page/starter.yml, offered on city.html) runs this once, from a fresh copy
// of this repo:
//
//   node gitworld/setup.mjs <their repo folder>   copy the code, write a config, add the picture to README.md
//   node gitworld/setup.mjs --theme <name>        later, in their own repo: change the theme
//
// It never overwrites a config, and touches README.md only to add the picture
// at the top when there is none.
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_NAMES } from './src/themes.mjs';

const here = resolve(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const stop = (msg) => { console.error(msg); process.exit(1); };
const themed = (cfg, theme) => {
  if (!['seasons', 'rotate', 'random', ...THEME_NAMES].includes(theme)) stop(`Unknown theme "${theme}". Options: seasons, rotate, random, ${THEME_NAMES.join(', ')}`);
  const seasons = theme === 'seasons';
  return { ...cfg, theme: seasons ? cfg.theme || 'winter-night' : theme, light_theme: 'same', auto: { ...cfg.auto, seasons } };
};
const save = (file, cfg) => writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');

if (args[0] === '--theme') {
  const file = join(here, 'gitworld.config.json');
  save(file, themed(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, args[1]));
} else {
  if (!args[0] || !existsSync(args[0])) stop('usage: node gitworld/setup.mjs <profile repo folder>');
  const to = resolve(args[0]), user = process.env.GITHUB_REPOSITORY_OWNER || '';
  if (to === here) stop('This is already a GitWorld repo.');
  if (!/^[a-z\d-]{1,39}$/i.test(user)) stop('GITHUB_REPOSITORY_OWNER (your GitHub username) is not set.');
  // the code
  cpSync(join(here, 'gitworld'), join(to, 'gitworld'), { recursive: true });
  // the two pages, without this city's link preview
  for (const f of ['index.html', 'city.html']) if (!existsSync(join(to, f))) writeFileSync(join(to, f), readFileSync(join(here, f), 'utf8').replace(/(<meta property="og:(?:title|description|url|image)" content=")[^"]*(">)/g, '$1$2'));
  // the settings: theme and timezone as chosen on city.html
  const cfg = join(to, 'gitworld.config.json');
  let zone = process.env.TIMEZONE || 'UTC';
  try { new Intl.DateTimeFormat('en', { timeZone: zone }); } catch { zone = 'UTC'; }
  if (!existsSync(cfg)) save(cfg, { username: user, ...themed({ auto: { festivals: true, between: 'pastel-day', daynight: true } }, process.env.START_THEME || 'seasons'), timezone: zone, output_dir: 'assets/gitworld', buildings: 14, hide: [] });
  // the picture, at the top of the profile
  const readme = join(to, 'README.md'), old = existsSync(readme) ? readFileSync(readme, 'utf8') : '', p = './assets/gitworld/gitworld-';
  if (!old.includes('assets/gitworld/')) writeFileSync(readme, `<a href="https://durvesh-n-gangan.github.io/durvesh-n-gangan/city.html#user=${user}">
<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: light)" srcset="${p}light-phone.svg">
  <source media="(max-width: 600px)" srcset="${p}dark-phone.svg">
  <source media="(prefers-color-scheme: light)" srcset="${p}light.svg">
  <img alt="${user}'s GitWorld city" src="${p}dark.svg" width="100%">
</picture>
</a>

${old}`);
  console.log(`GitWorld is set up for ${user}.`);
}
