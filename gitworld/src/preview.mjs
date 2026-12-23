// The link preview: a 1200×630 picture of the live city with your name on
// it. Sites like WhatsApp, LinkedIn and X show it when someone shares the
// city page. They can't show SVG, so headless Chrome takes a picture
// (GitHub's runners have Chrome; with no Chrome the preview is skipped).
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HEIGHT } from './svg.mjs';

const CITY_H = Math.round((1120 * HEIGHT) / 900);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function findChrome() {
  const names = [process.env.CHROME_PATH, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  for (const n of names) {
    if (n.includes('/') ? existsSync(n) : spawnSync('which', [n]).status === 0) return n;
  }
  return null;
}

// The card: your name and a line of numbers over the city, in the theme's
// own colours. Every animation is stopped a few seconds in, so the walker
// and the lights are mid-scene.
export function previewHtml(svg, theme, data) {
  const light = theme.mode === 'light';
  const fg = light ? '#1f2328' : '#f0f6fc', muted = light ? '#3d444d' : '#c9d1d9';
  const repos = data.total_repos ?? data.repo_count ?? 0;
  const line = `${data.contributions || 0} contributions in the last year · ${repos} repos as buildings`;
  const still = svg.replace('<style>', '<style>*{animation-play-state:paused!important;animation-delay:-10s!important}')
    .replace(/ width="\d+" height="\d+"/, ` width="1120" height="${CITY_H}"`);
  return `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{background:linear-gradient(${esc(theme.sky[0])},${esc(theme.sky.at(-1))});font-family:-apple-system,"Segoe UI","Noto Sans","DejaVu Sans",Helvetica,Arial,sans-serif;color:${fg}}
h1{position:absolute;left:44px;top:24px;margin:0;font-size:60px;font-weight:700;letter-spacing:-1px}
p{position:absolute;left:46px;top:106px;margin:0;font-size:28px;color:${muted}}
.city{position:absolute;left:40px;top:166px;width:1120px;height:${CITY_H}px;border-radius:14px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.35)}
.city svg{display:block}
</style><h1>${esc(data.username)}'s GitWorld</h1><p>${esc(line)}</p><div class="city">${still}</div>`;
}

// Returns true when the picture was written.
export function writePreview(file, svg, theme, data) {
  const chrome = findChrome();
  if (!chrome) return false;
  const dir = mkdtempSync(join(process.env.RUNNER_TEMP || tmpdir(), 'gitworld-'));
  const page = join(dir, 'preview.html');
  writeFileSync(page, previewHtml(svg, theme, data));
  const r = spawnSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=1200,630', `--screenshot=${file}`, 'file://' + page], { stdio: 'ignore', timeout: 60000 });
  return r.status === 0 && existsSync(file);
}
