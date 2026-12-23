// The special-day pieces (src/pieces.mjs): each one shows on its day in most
// themes, is gone when its reason is gone, is in the description only when
// it's in the picture, and covers nothing. test.mjs runs this in several
// processes at once; on its own: node gitworld/test.pieces.mjs [part/parts]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { THEMES } from './src/themes.mjs';
import * as R from './src/render.mjs';
import { checkSvg } from './src/check.mjs';

// Pairs of placed pieces whose boxes overlap in the last render.
export function clashes(L) {
  const ownSign = (a, b) => a.kind === 'sign' && b.kind === 'rod' && b.x0 >= a.x0 && b.x1 <= a.x1 && Math.abs(b.y0 - a.y1) < 2, out = [];
  const DISC = new Set(['sun', 'moon', 'planet', 'earth']), DEPTH = new Set(['language', 'greenhouse', 'records', 'closed', 'ticks', 'dish', 'pie', 'party', 'solar', 'star plate', 'version', 'release banner', 'ribbon', 'rakhi', 'cricket', 'monument', 'chimney', 'water tank', 'cat', 'spire', 'rose window', 'scaffold', 'laundry', 'kite', 'snowman', 'fountain', 'busker', 'lamp', 'house no', 'new sign', 'misses you', 'chai', 'initials', 'cleaner', 'elevator', 'open sign', 'countdown', 'newspaper', 'recap', 'finish', 'rod', 'signal', 'stall', 'walk light', 'meter', 'goal', 'goal post', 'scooter']);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j];
    if (ownSign(a, b) || ownSign(b, a)) continue;
    if ((DISC.has(a.kind) && DEPTH.has(b.kind)) || (DISC.has(b.kind) && DEPTH.has(a.kind))) continue; // the disc is far behind
    if ([a, b].some((q) => ['spire', 'chimney', 'water tank', 'cat', 'greenhouse', 'dish', 'pie', 'party', 'solar', 'trophy'].includes(q.kind)) && [a, b].some((q) => q.kind === 'wheel' || q.kind === 'stadium' || q.kind === 'lighthouse')) continue; // both stand behind the buildings
    const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if (ox > 0.4 && oy > 0.4) out.push([[a.kind, b.kind].sort().join(' × '), `${a.kind} ${a.x0}-${a.x1},${a.y0}-${a.y1} vs ${b.kind} ${b.x0}-${b.x1},${b.y0}-${b.y1}`]);
  }
  return out;
}

const ME = fileURLToPath(import.meta.url);

// Starts the checks in `n` processes; resolves to what each one said.
export function startPieceChecks(n = 4, file = ME) {
  return Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok) => {
    const p = spawn(process.execPath, [file, `${i}/${n}`]);
    let out = '', err = '';
    p.stdout.on('data', (b) => { out += b; });
    p.stderr.on('data', (b) => { err += b; });
    p.on('error', (e) => ok({ code: 1, out, err: err + e.message }));
    p.on('close', (code) => ok({ code: code ?? 1, out, err }));
  })));
}

if (process.argv[1] === ME) {
  const [part, parts] = (process.argv[2] || '0/1').split('/').map(Number);
  const { PIECES } = await import('./src/pieces.mjs'), { CASES, cityFor } = await import('./pieces.cases.mjs');
  const { render } = R, shown = [];
  let fails = 0;
  const bad = (cond, msg) => { if (cond) { fails++; console.error('FAIL ' + msg); } };
  for (const p of PIECES.filter((_, i) => i % parts === part)) {
    const cs = CASES[p.id];
    if (!cs) { bad(true, `piece ${p.id} has no test case`); shown.push(`${p.id} none`); continue; }
    let big = 0, small = 0;
    const d = cityFor(cs.on);
    for (const off of [].concat(cs.off)) { const o = cityFor(off); bad(render(THEMES[0], o).includes(`pc-${p.id}"`), `piece ${p.id} still shows after its reason is gone (${off.today})`); }
    for (const t of THEMES) for (const width of [900, 420]) {
      const svg = render(t, d, width === 900 ? {} : { width }), has = svg.includes(`class="pc-${p.id}"`), say = svg.match(/<title[^>]*>([^<]*)/)?.[1] || '', at = `${p.id} in ${t.name} ${width}`;
      bad(has !== cs.words.test(say), `picture and words disagree: ${at}`);
      if (has) width === 900 ? big++ : small++;
      for (const [key, what] of clashes(R.lastLayout)) bad(true, `overlap of ${key} on the day of ${at} (${what})`);
      try { checkSvg(at, svg); } catch (e) { bad(true, e.message); }
    }
    bad(big < (cs.min ?? 18), `piece ${p.id} shows in only ${big} themes`);
    shown.push(`${p.id} ${big}+${small}`);
  }
  console.log(`checked ${shown.join(', ')}`);
  if (fails) process.exitCode = 1;
}
