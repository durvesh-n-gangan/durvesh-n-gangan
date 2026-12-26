// The time of day: the season themes have a dawn, a day, a dusk and a night,
// so the sky over the city follows the clock where you live ("daynight" in
// the config). Only the light changes. A theme keeps its name in every
// light, so the same towers stand in the same places all day long.
export const PHASES = ['dawn', 'day', 'dusk', 'night'];
const STARTS = [[6, 'dawn'], [8, 'day'], [17, 'dusk'], [19, 'night']];

// The part of the day at a local time in minutes since midnight. A picture
// stays up until the next redraw, so the generator looks a little ahead: one
// drawn just before sunset already shows the sunset.
export function phaseAt(minutes, ahead = 0) {
  const h = (((minutes + ahead) % 1440) + 1440) % 1440 / 60;
  let now = 'night';
  for (const [from, name] of STARTS) if (h >= from) now = name;
  return now;
}

// How many minutes until the next part of the day begins. One that begins
// within the lead is as good as here, so the one after it counts.
export const LEAD = 4;
export function untilNext(minutes, lead = LEAD) {
  const m = (minutes + lead) % 1440, next = STARTS.map(([h]) => h * 60).find((s) => s > m);
  return (next ?? STARTS[0][0] * 60 + 1440) - m + lead;
}

const DAY_LEVELS = ['#ffd36b', '#ffb938', '#ff9b1f', '#f3722c'];
const signs = (colors, bg, issue) => ['signs', { colors, bg, ...(issue ? { issue } : {}) }];

// What changes in each light. `own` is the light the theme itself is drawn
// in. `with` swaps features by name; `drop` leaves some out. The lists of
// building colours stay as long as the theme's own, so every tower keeps its
// place in the palette.
const LIGHT = {
  'winter-night': {
    own: 'night', label: 'Winter',
    dawn: {
      sky: ['#5269b0', '#8f8fc6', '#e0aebf', '#ffc9ad', '#ffe4bd'], starsFade: 0.2, far: '#77759f', buildings: ['#4c5a8c', '#58679b', '#6473a8'], dwin: '#3d4a78', hero: '#ff8f6b',
      ground: { type: 'road', base: '#efe6f2', road: '#9d9cbd' }, with: { moon: ['sun', { x: 690, y: 78, r: 17, color: '#ffe6a8', glow: 0.35 }], signs: signs(['#ffd9a0', '#ffe9dc', '#cfe0ff'], '#27315c') }, pill: { bg: '#27315c', fg: '#ffe9dc' },
    },
    day: {
      mode: 'light', sky: ['#5e9fdc', '#7fb4e6', '#96c6ee', '#cfe5f8', '#eef6fd'], far: '#a9c4e0', buildings: ['#8ba0cc', '#9bb0d8', '#abbfe2'], win: ['#ffd36b', '#ffb938'], levels: DAY_LEVELS, dwin: '#dce7f6', hero: '#c8374a', antenna: '#53627c',
      ground: { type: 'road', base: '#f6f9fd', road: '#a3b1c6' }, with: { moon: ['sun', { x: 690, y: 52, r: 17, color: '#ffdf7e', glow: 0.3 }], signs: signs(['#1f3f77', '#8a3b12', '#2f5f9f'], '#ffffff', '#cf222e'), snowfall: ['snowfall', { colors: ['#ffffff', '#f2f8ff'] }] }, pill: { bg: '#ffffff', fg: '#1f3f77' },
    },
    dusk: {
      sky: ['#1a1d4c', '#443474', '#93508a', '#e97e76', '#ffb774'], starsFade: 0.55, far: '#453663', buildings: ['#343a68', '#3e4576', '#485084'], dwin: '#282d57',
      ground: { type: 'road', base: '#d9cfe4', road: '#8380a4' }, with: { moon: ['sun', { x: 690, y: 88, r: 18, color: '#ffb46a', glow: 0.32 }], signs: signs(['#ffcf7a', '#ffd9e2', '#c4ccff'], '#1c1d45') }, pill: { bg: '#1c1d45', fg: '#ffd9c2' },
    },
  },
  autumn: {
    own: 'dusk', label: 'Autumn',
    dawn: {
      sky: ['#43508a', '#6f6a9a', '#b98ea4', '#eeb29a', '#ffd6a2', '#ffe2b4'], far: '#96656a', buildings: ['#6d4d58', '#7a5a62', '#87666c'], dwin: '#5a404c',
      ground: { type: 'road', base: '#8a6238', road: '#67606f', edge: '#a8713c' }, with: { sun: ['sun', { x: 120, y: 82, r: 18, color: '#ffe2a0', glow: 0.32 }], signs: signs(['#ffdf9a', '#ffc99a', '#ffe9c8'], '#47334f') }, pill: { bg: '#47334f', fg: '#ffe2b4' },
    },
    day: {
      mode: 'light', sky: ['#5fa8e0', '#84bfe9', '#a6d2ef', '#cbe5f0', '#e6eee4', '#f8efd6'], far: '#dcb88c', buildings: ['#c98a5e', '#bd7a5c', '#d8a676'], win: ['#fff0b8', '#ffe07a'], levels: ['#ffe9b0', '#ffdc7a', '#ffcb3d', '#fff6cf'], dwin: 'wall', hero: '#8a2f1c', antenna: '#6b5344', roof: '#8a4a30',
      ground: { type: 'road', base: '#b98d4e', road: '#8b8690', edge: '#cf9a4e' }, with: { sun: ['sun', { x: 760, y: 50, r: 18, color: '#ffd968', glow: 0.3 }], signs: signs(['#8a3b12', '#a4302a', '#6b4a12'], '#fffaf0', '#c0392b') }, pill: { bg: '#fffaf0', fg: '#6b3a12' },
    },
    night: {
      sky: ['#0c0b22', '#141230', '#1f1a3e', '#2b2148', '#3b2a50', '#4a3254'], skyStars: '#ffe9d6', far: '#2a1f38', buildings: ['#35283c', '#3e2f45', '#47374d'], dwin: '#281d30',
      ground: { type: 'road', base: '#3f2c22', road: '#2c2834', edge: '#553926' }, with: { sun: ['moon', { x: 760, y: 52, r: 14, color: '#ffe9c4' }], trees: ['trees', { trunk: '#33211a', canopy: ['#a8502c', '#b0742f', '#8f3324', '#9a6424'] }], signs: signs(['#ffcf7a', '#eea05f', '#ffd27a'], '#17122b') }, pill: { bg: '#17122b', fg: '#ffcf7a' },
    },
  },
  'sakura-dusk': {
    own: 'dusk', label: 'Sakura',
    dawn: {
      sky: ['#4c5596', '#7f74ac', '#b792b6', '#e6a9b8', '#fcc8b4', '#ffe8c6'], starsFade: 0.2, far: '#8a7099', buildings: ['#5e4f7c', '#6a5a8a', '#766698'], dwin: '#4d4069',
      ground: { type: 'road', base: '#55456f', road: '#5d517a', edge: '#6e5b8c' }, with: { moon: ['sun', { x: 700, y: 76, r: 17, color: '#ffe6b0', glow: 0.34 }], signs: signs(['#ffd2de', '#ffe0b8', '#fff1d6'], '#3a3160') }, pill: { bg: '#3a3160', fg: '#ffd9e2' },
    },
    day: {
      mode: 'light', sky: ['#6db3ea', '#8cc6f0', '#a6d3f4', '#c9e1f6', '#e6ebf6', '#fde6ee'], far: '#c9b6d6', buildings: ['#e9b6cb', '#d3bfe8', '#bcc8ee'], win: ['#ffffff', '#fff4e0', '#ffe9f0'], levels: DAY_LEVELS, dwin: '#f6eaf4', hero: '#7a2f55', antenna: '#6f6484',
      ground: { type: 'road', base: '#a5d294', road: '#8a8798', edge: '#8cc27c' }, with: { moon: ['sun', { x: 700, y: 54, r: 17, color: '#ffe07e', glow: 0.3 }], signs: signs(['#a02c5e', '#5b3c98', '#8a4b12'], '#fffafc', '#cf222e') }, pill: { bg: '#fffafc', fg: '#8a2c58' },
    },
    night: {
      sky: ['#0b0a22', '#120f30', '#1a1540', '#231b4e', '#33265e', '#4a3270'], far: '#241c44', buildings: ['#2b2249', '#332955', '#3b3061'], dwin: '#211a3a',
      ground: { type: 'road', base: '#1d1634', road: '#2b2344', edge: '#392e58' }, with: { trees: ['trees', { canopy: ['#d890ae', '#c87aa0', '#e0a8c0'], bloom: 'streak' }], signs: signs(['#ffc2d1', '#ffd6a5', '#fff1d6'], '#120f2c') }, pill: { bg: '#120f2c', fg: '#ffc2d1' },
    },
  },
  monsoon: {
    own: 'dusk', label: 'Mumbai monsoon',
    dawn: {
      sky: ['#46586a', '#74848c', '#b3a99c', '#dcc3a0'], far: '#5a6c76', buildings: ['#42565f', '#4d626b', '#586d76'], dwin: '#35474f',
      ground: { type: 'reflect', base: '#3a4a50', opacity: 0.42, shimmer: true }, with: { signs: signs(['#ffe0a0', '#c4ece0', '#fff0c8'], '#24343d') }, pill: { bg: '#24343d', fg: '#f0e6d2' },
    },
    day: {
      mode: 'light', sky: ['#7f96a4', '#a0b4bc', '#c3cfce', '#d9e0da'], far: '#8ea2a9', buildings: ['#74909a', '#829da5', '#91abb0'], win: ['#ffd27a', '#ffe9b0', '#ffb86b'], levels: ['#ffe9b0', '#ffd27a', '#ffbf57', '#ffa23d'], dwin: '#5c7681', hero: '#b3541e', antenna: '#47575f',
      ground: { type: 'reflect', base: '#6b828a', opacity: 0.35, shimmer: true }, with: { signs: signs(['#8a4b12', '#0f6b5c', '#7a3b2a'], '#f7fbfa', '#c0392b'), rain: ['rain', { color: '#eaf4f7', count: 120, opacity: 0.42, splash: '#f4fafa' }] }, pill: { bg: '#f7fbfa', fg: '#24404a' },
    },
    night: {
      sky: ['#080f16', '#121e27', '#1d2f38', '#2b4048'], far: '#15222b', buildings: ['#1e2e38', '#253843', '#2c414c'], dwin: '#16232c',
      ground: { type: 'reflect', base: '#0c151b', opacity: 0.5, shimmer: true }, with: { signs: signs(['#ffd27a', '#9fe0d0', '#ffe9b0'], '#0a1218') }, pill: { bg: '#0a1218', fg: '#cfe6e6' },
    },
  },
  'pastel-day': {
    own: 'day', label: 'Pastel', right: 'last commit {last}',
    dawn: {
      sky: ['#7e97de', '#a5a3e4', '#d3b5dc', '#f8c4d0', '#ffe6bf'], far: '#c7b6d8', buildings: ['#f2b3c6', '#f6d794', '#b5e3c8', '#c8b8f0', '#96b6ee', '#f6c6a6'], ground: { type: 'road', base: '#9cc894', road: '#837f96' },
      with: { sun: ['sun', { x: 120, y: 78, r: 18, color: '#ffe3a0', glow: 0.35 }], signs: signs(['#4a2f6b', '#7a3b5c', '#2f5f8f'], '#fffaf6', '#cf222e') }, pill: { bg: '#fffaf6', fg: '#4a2f6b' },
    },
    dusk: {
      mode: 'dark', sky: ['#34327a', '#6a4f98', '#b8669c', '#ee8488', '#ffd095'], far: '#62446f', buildings: ['#84506f', '#8a7050', '#4f7565', '#64568f', '#4a6397', '#8c6250'], win: ['#ffd27a', '#ffe9b0'], levels: null, lit: 0.45, dwin: '#3f3a5e', hero: '#ffe3b0', antenna: '#a79cc0', lane: '#ffe3c0',
      ground: { type: 'road', base: '#4f6a56', road: '#544f68' }, with: { sun: ['sun', { x: 760, y: 88, r: 19, color: '#ffbb70', glow: 0.32 }], birds: ['birds', { color: '#2a1a40', y: 84 }], signs: signs(['#ffd27a', '#ffc4d6', '#c9d4ff'], '#2b2450') }, pill: { bg: '#2b2450', fg: '#ffd9c2' },
    },
    night: {
      mode: 'dark', sky: ['#080d2a', '#0f163a', '#182150', '#232e60', '#2f3c70'], skyStars: '#e6ecff', far: '#1d2750', buildings: ['#4d3658', '#4c4655', '#2f4a53', '#3a3568', '#293f70', '#4f3f55'], win: ['#ffd27a', '#ffe9b0'], levels: null, lit: 0.45, dwin: '#1f2546', hero: '#ffe3b0', antenna: '#8b94b8', lane: '#c9d4ff',
      ground: { type: 'road', base: '#24413a', road: '#2b3048' }, with: { sun: ['moon', { x: 120, y: 54, r: 14, color: '#f6f1de' }], birds: ['birds', { color: '#8c98c8', y: 84 }], signs: signs(['#ffd27a', '#ffb3cc', '#a9c4ff'], '#0d1330') }, pill: { bg: '#0d1330', fg: '#e6ecff' },
    },
  },
};
const NAMES = { dawn: 'dawn', day: 'day', dusk: 'evening', night: 'night' };

export const hasSky = (name) => Object.hasOwn(LIGHT, name);
// the light a theme itself is drawn in
export const ownLight = (name) => LIGHT[name]?.own || null;

// The theme in the light of that part of the day. Themes without lights of
// their own come back unchanged.
export function atPhase(theme, phase) {
  const set = LIGHT[theme.name];
  if (!set || !PHASES.includes(phase)) return theme;
  const label = `${set.label} ${NAMES[phase]}`, common = { label, phase, ...(set.right ? { right: set.right } : {}) };
  if (phase === set.own) return { ...theme, ...common };
  const { with: swap = {}, ...look } = set[phase];
  const features = theme.features.map((f) => swap[Array.isArray(f) ? f[0] : f] || f);
  return { ...theme, ...look, features, ...common, backdrop: `${theme.backdrop}-${phase}` };
}
