// All city themes. A theme is only settings: colors, ground type and a list
// of features from features.mjs. Add a new theme by copying one below.
//
// backdrop: '<name>' paints gitworld/art/<name>.jpg behind the city.
// depth: { dx, dy } draws towers as 3D blocks. rich: false keeps it flat.
// events: { tram: false } switches a big moment off (tram, kaiju, dragon, rocket).
// Label placeholders: {user} {contributions} {streak} {repos} {stars}
// {followers} {issues} {prs} {week} {lang} {year} {month} {last}

const NEON = ['#ff4fd8', '#36e2ff', '#ffd36b', '#7ee787', '#ffa657', '#a371f7'];

export const THEMES = [
  // ------------------------------------------------------------ originals
  {
    name: 'classic-blue', label: 'Classic blue', mode: 'dark', backdrop: 'classic-blue',
    sky: ['#020510', '#050a18', '#081022', '#0a142b', '#0d1a33'], stars: '#58a6ff', far: '#0f2147',
    buildings: ['#2f6bc4', '#3b7bd8', '#4a8ae6'], win: ['#cfe3ff', '#9cc8ff', '#ffffff'], lit: 0.45, dwin: '#24508f',
    ground: { type: 'bands', colors: ['#1f6feb', '#1958c4', '#14449c', '#0f3375', '#0a2040'] },
    features: [['moon', { x: 250, y: 58 }], 'shootingStar', ['clouds', { color: '#16264a', count: 2, y: 30, speed: 90 }],
      ['signs', { colors: ['#79c0ff', '#a5d6ff', '#7ee787', '#d2a8ff'], bg: '#0d1117' }]],
    pill: { bg: '#0d1117', fg: '#58a6ff' },
  },
  {
    name: 'synthwave', label: 'Synthwave', mode: 'dark', backdrop: 'synthwave',
    sky: ['#1a0b3b', '#2c0f52', '#4a1268', '#71187a', '#a3207e', '#d8327a'], stars: '#ffb3f0', far: '#3a1257',
    buildings: 'language', fillers: ['#4b2275', '#5a2a86', '#3f1d66'], win: ['#ffe1fb', '#a8f0ff'], beacon: '#a8f0ff', lit: 0.35, dwin: '#2a1040',
    roof: '#ff4fd8', antenna: '#ff4fd8', hero: '#ffe1fb', monster: '#ff4fd8', lane: '#ff4fd8',
    ground: { type: 'grid', base: '#150628', h: '#ff4fd8', v: '#36e2ff' },
    features: ['retroSun', ['langLegend', { fg: '#ffe1fb' }], ['signs', { colors: ['#ff8be6', '#a8f0ff', '#ffe1fb'], bg: '#1a0b3b' }]],
    pill: { bg: '#1a0b3b', fg: '#ff8be6' }, right: 'synthwave · {lang} district',
  },
  {
    // Redesigned: lighter indigo sky, brighter signs, light drizzle, real
    // mirrored reflections instead of the muddy version.
    name: 'neon-rain', label: 'Neon rain', mode: 'dark', backdrop: 'neon-rain',
    sky: ['#0d1030', '#141a42', '#1c2152', '#252760', '#30296c'], far: '#20244f',
    buildings: ['#1b2140', '#212850', '#283060'], win: ['#ffb86b', '#7ef0ff', '#ff7ad9', '#fff3c4'], beacon: '#7ef0ff', lit: 0.34, dwin: '#262d55',
    hero: '#e6edf3', heroStyle: 'umbrella', monster: '#a371f7', lane: '#7ef0ff',
    ground: { type: 'reflect', base: '#0b0e26', opacity: 0.45, shimmer: true },
    features: [['lightning', { x: 640 }], ['signs', { colors: NEON }], ['fog', { color: '#9fb4ff', opacity: 0.05 }], ['rain', { color: '#b7c4ff', count: 110, opacity: 0.32, splash: '#cfd8ff' }]],
    pill: { bg: '#0b0e26', fg: '#9fb4ff' }, right: 'drizzle · {week} contributions this week',
  },
  {
    name: 'winter-night', label: 'Winter night', mode: 'dark', backdrop: 'winter-night',
    sky: ['#0b1530', '#0f1c3d', '#13244b', '#182c58', '#1d3566'], stars: '#dbe7ff', far: '#1a2a4f',
    buildings: ['#2b3a63', '#33456f', '#3b4f7c'], win: ['#ffcf7a', '#ffe3a8'], beacon: '#ff7b72', lit: 0.4, dwin: '#24345a', roof: '#e8eef8',
    hero: '#ff7b72', monster: '#79c0ff', lane: '#c3ccdb',
    ground: { type: 'road', base: '#e8eef8', road: '#9aa7bd' },
    features: [['moon', { x: 690, y: 52, r: 13, color: '#f2f5ff' }], 'snowCaps', 'chimneySmoke', 'snowfall', ['signs', { colors: ['#ffcf7a', '#dbe7ff', '#9fd0ff'], bg: '#0b1530' }]],
    pill: { bg: '#0b1530', fg: '#dbe7ff' }, right: '{month} · winter',
  },
  {
    name: 'diwali', label: 'Diwali night', mode: 'dark', backdrop: 'diwali',
    sky: ['#120a26', '#1a0e33', '#231240', '#2d164c', '#3a1b57'], stars: '#ffd8a8', far: '#2a1442',
    buildings: ['#3a2350', '#45295e', '#4f2f69'], win: ['#ffb347', '#ffd27a', '#ff8a5c'], beacon: '#ffd27a', lit: 0.5, dwin: '#2c1a40',
    hero: '#ffd27a', monster: '#ff6b9a', lane: '#ffb347',
    ground: { type: 'bands', colors: ['#2a1640', '#1f1030', '#180c26'] },
    features: ['lanterns', 'diyas', ['fireworks', { count: 4 }], ['signs', { colors: ['#ffd27a', '#ffb347', '#ff8fd0'], bg: '#120a26' }]],
    pill: { bg: '#120a26', fg: '#ffd27a' }, left: "happy diwali · {user}'s gitworld", right: 'festival mode',
  },
  {
    name: 'pastel-day', label: 'Pastel day', mode: 'light', backdrop: 'pastel-day',
    sky: ['#9bd3ff', '#a8d9ff', '#b6dfff', '#c4e6ff', '#d3ecff'], far: '#c2dcf2',
    buildings: ['#ffc2d1', '#ffe59a', '#c5f2d2', '#d6c4ff', '#9cc3ff', '#ffd3b0'], win: ['#ffffff', '#e6f4ff'], beacon: '#ff6b9a', lit: 0.55, dwin: '#c9d3e6',
    // Day-window intensity (1, 2-3, 4-6, 7+ commits): sunny yellow to orange.
    levels: ['#ffd36b', '#ffb938', '#ff9b1f', '#f3722c'],
    hero: '#2b2140', monster: '#ff6b6b', antenna: '#6b7280',
    ground: { type: 'road', base: '#8fd18a', road: '#7b8494' },
    features: [['sun', { x: 120, y: 50 }], ['clouds', { count: 3, speed: 70 }], ['birds', { color: '#2b2140', y: 84 }], 'blimp', ['signs', { colors: ['#2b2140', '#6b4fa0', '#2f6f9f'], bg: '#ffffff', issue: '#cf222e' }]],
    pill: { bg: '#ffffff', fg: '#2b2140' }, right: 'day mode · last commit {last}',
  },
  {
    // Fixed: the old preview crashed here. Windows now replay your real
    // contribution calendar in GitHub's own greens.
    name: 'github-light', label: 'GitHub light', mode: 'light', backdrop: 'github-light',
    sky: ['#ddf4ff', '#e6f6ff', '#eef9ff', '#f4fbff', '#f8fcff'], far: '#d8e2ec',
    buildings: ['#8c959f', '#9aa3ad', '#a8b1bb'], win: ['#9be9a8', '#40c463', '#30a14e', '#216e39'], windowMode: 'contrib', dwin: '#eef1f4',
    roof: '#6e7781', antenna: '#57606a', beacon: '#cf222e', hero: '#24292f', monster: '#cf222e', cars: ['#0969da', '#8250df', '#bf3989'],
    ground: { type: 'road', base: '#d2f4d7', road: '#afb8c1', edge: '#40c463' },
    features: [['sun', { x: 140, y: 56, r: 16, color: '#ffd33d', glow: 0.25 }], ['clouds', { count: 3, stroke: '#d0d7de', speed: 80 }],
      ['trees', { trunk: '#57606a', canopy: ['#40c463', '#30a14e', '#9be9a8', '#216e39'], spacing: 96 }], 'contribLegend', ['signs', { colors: ['#0969da', '#8250df', '#1a7f37'], bg: '#ffffff', issue: '#cf222e' }]],
    pill: { bg: '#ffffff', fg: '#24292f' }, right: 'windows = your contribution graph',
  },
  {
    name: 'sakura-dusk', label: 'Sakura dusk', mode: 'dark', backdrop: 'sakura-dusk',
    sky: ['#2b2350', '#43306c', '#663e80', '#93508b', '#c76a95', '#ee93a3'], stars: '#ffe1ec', far: '#55396f',
    buildings: ['#3d2f5c', '#46356a', '#503c75'], win: ['#ffd6a5', '#ffc2d1', '#fff1d6'], lit: 0.42, dwin: '#35284f', beacon: '#ffd6a5',
    hero: '#ffe1ec', monster: '#ff8fb1', lane: '#ffc2d1',
    ground: { type: 'road', base: '#2a2040', road: '#3a2f55', edge: '#4a3a66' },
    features: [['moon', { x: 700, y: 60, r: 14, color: '#fff1d6' }], ['trees', { canopy: ['#ffb7cf', '#ff9ec0', '#ffd1e0'], bloom: 'streak' }], 'petals', ['signs', { colors: ['#ffc2d1', '#ffd6a5', '#fff1d6'], bg: '#2b2350' }]],
    pill: { bg: '#2b2350', fg: '#ffc2d1' }, right: '{streak}d streak · trees bloom as it grows',
  },
  {
    name: 'golden-hour', label: 'Golden hour', mode: 'dark', backdrop: 'golden-hour',
    sky: ['#4b2a6b', '#7a3a7a', '#a8487a', '#d45d72', '#f17d63', '#ffa95a'], far: '#6e2f5c',
    buildings: ['#2c1630', '#33193a', '#3a1c40'], win: ['#ffd27a', '#ffb35c'], lit: 0.16, roof: '#2c1630', antenna: '#2c1630', beacon: '#ffd27a',
    hero: '#ffd27a', monster: '#ff6b6b', lane: '#ffb35c',
    ground: { type: 'bands', colors: ['#24112a', '#1f0e24', '#1a0b1f'] },
    features: ['glare', ['birds', { color: '#2c1630', y: 60 }], ['signs', { colors: ['#ffd27a', '#ffb35c', '#ffe3a3'], bg: '#2c1630' }]],
    pill: { bg: '#2c1630', fg: '#ffd27a' }, right: '{followers} followers flying by',
  },
  {
    name: 'gameboy', label: 'Game Boy 8-bit', mode: 'light', backdrop: 'gameboy', crisp: true, windowSize: 5, windowGap: 9,
    sky: ['#9bbc0f'], far: '#8bac0f', buildings: ['#306230'], win: ['#9bbc0f', '#8bac0f'], lit: 0.5, dwin: '#0f380f',
    roof: '#0f380f', antenna: '#0f380f', beacon: '#9bbc0f', dragon: '#0f380f', hero: '#9bbc0f', monster: '#8bac0f', lane: '#306230', cars: ['#9bbc0f', '#8bac0f'],
    ground: { type: 'road', base: '#0f380f', edge: '#306230' },
    features: [['clouds', { color: '#8bac0f', pixel: true, count: 4, speed: 60, y: 22 }], 'coins', ['signs', { colors: ['#9bbc0f', '#8bac0f'], bg: '#0f380f', issue: '#9bbc0f' }]],
    pill: { bg: '#0f380f', fg: '#9bbc0f' }, left: 'hi-score {contributions}', right: '{week} contributions this week',
  },
  {
    name: 'mars-colony', label: 'Mars colony', mode: 'dark', backdrop: 'mars-colony', events: { rocket: false },
    sky: ['#1a0a08', '#2e120c', '#4a1c12', '#6b2a17', '#8f3b1d', '#b5532a'], stars: '#ffd2b8', far: '#7a3018',
    buildings: ['#5a2a1c', '#6b3322', '#7a3b27'], win: ['#ffb38a', '#fff1d6'], lit: 0.35, dwin: '#4a2216',
    smallRoof: 'dome', domeColor: '#ffcfa8', topDome: '#ffcfa8', antenna: '#c9d1d9', beacon: '#7ee787',
    hero: '#f4f6fb', heroStyle: 'astronaut', monster: '#7ee787', lane: '#ffb38a', cars: ['#c9d1d9'], carStyle: 'rover',
    ground: { type: 'road', base: '#9c4a24', road: '#7a3a1c', dots: '#b55a2c' },
    features: ['twoMoons', 'rocket', ['signs', { colors: ['#ffb38a', '#fff1d6', '#7ee787'], bg: '#1a0a08' }]],
    pill: { bg: '#1a0a08', fg: '#ffb38a' }, right: 'last push {last} · rocket flies if < 7d',
  },
  {
    name: 'underwater', label: 'Underwater city', mode: 'dark', backdrop: 'underwater', road: false, events: { dragon: false, tram: false },
    sky: ['#021b2e', '#03263f', '#043252', '#053e66', '#064a79'], far: '#06405f',
    buildings: ['#0f4c5c', '#12606f', '#0d5566'], win: ['#7fdbff', '#b3f0ff'], lit: 0.38, dwin: '#0a3a48',
    smallRoof: 'dome', domeColor: '#7fdbff', topDome: '#7fdbff', antenna: '#5fb3c7', beacon: '#7fdbff',
    ground: { type: 'sand' },
    features: ['lightRays', 'kelp', 'bubbles', 'fish', 'submarine', ['signs', { colors: ['#7fdbff', '#b3f0ff'], bg: '#021b2e' }]],
    pill: { bg: '#021b2e', fg: '#7fdbff' }, right: 'bubbles = {week} contributions this week',
  },

  // ------------------------------------------------------------ new
  {
    name: 'matrix', label: 'Matrix terminal', mode: 'dark', backdrop: 'matrix',
    sky: ['#000000', '#010602', '#020a04', '#030e06'], far: '#03140a',
    buildings: ['#04200f', '#062a14', '#053018'], win: ['#00ff66', '#22ff88', '#0b8f3a'], lit: 0.4, dwin: '#06240f',
    antenna: '#0b8f3a', beacon: '#00ff66', hero: '#00ff66', monster: '#ff3b3b', lane: '#00ff66', cars: ['#00cc55', '#00aa44'],
    ground: { type: 'bands', colors: ['#00331a', '#002611', '#001a0b'] },
    features: ['codeRain', ['signs', { colors: ['#00ff66', '#22ff88'], bg: '#000000', issue: '#ff3b3b' }]],
    pill: { bg: '#000000', fg: '#00ff66' }, left: '{user}@gitworld:~$ {contributions} contributions', right: 'uptime {streak}d',
  },
  {
    name: 'aurora', label: 'Aurora night', mode: 'dark', backdrop: 'aurora',
    sky: ['#020814', '#041021', '#06182e', '#08203a', '#0a2944'], stars: '#cfe8ff', far: '#0b2238',
    buildings: ['#132f4a', '#173857', '#1b4063'], win: ['#ffe7a8', '#c6f6ff'], beacon: '#9fffd8', lit: 0.35, dwin: '#122a42', roof: '#dfe9f5',
    hero: '#ffd27a', monster: '#b38aff', lane: '#c3ccdb',
    ground: { type: 'road', base: '#dfe9f5', road: '#7d8ca3' },
    features: ['aurora', 'snowCaps', ['signs', { colors: ['#9fffd8', '#c6f6ff', '#ffe7a8'], bg: '#020814' }]],
    pill: { bg: '#020814', fg: '#9fffd8' }, right: 'aurora brightens with activity',
  },
  {
    name: 'cyberpunk', label: 'Cyberpunk', mode: 'dark', backdrop: 'cyberpunk',
    sky: ['#0a0614', '#140a24', '#1f0d33', '#2e1240', '#47184a', '#6b2347'], far: '#1c1430',
    buildings: ['#0f1c26', '#122431', '#16303f'], win: ['#ff9e3d', '#2de2e6', '#ffd166'], lit: 0.4, dwin: '#13222e',
    antenna: '#2de2e6', beacon: '#ff9e3d', hero: '#2de2e6', monster: '#ff9e3d', lane: '#ff9e3d', cars: ['#2de2e6', '#ff9e3d', '#ff4fd8'],
    ground: { type: 'reflect', base: '#08070f', opacity: 0.35 },
    features: [['moon', { x: 130, y: 50, r: 16, color: '#ff8fb1' }], 'flyingCars', ['signs', { colors: ['#ff9e3d', '#2de2e6', '#ff4fd8'] }]],
    pill: { bg: '#08070f', fg: '#2de2e6' }, right: 'night city · {repos} districts',
  },
  {
    name: 'autumn', label: 'Autumn evening', mode: 'dark', backdrop: 'autumn',
    sky: ['#3b2a4f', '#5a3557', '#82445a', '#b0585a', '#d8785a', '#eea05f'], far: '#4f2f45',
    buildings: ['#4a3340', '#553a48', '#5f4150'], win: ['#ffd27a', '#ffb35c'], lit: 0.45, dwin: '#3f2c38', beacon: '#ffd27a',
    hero: '#ffd27a', monster: '#c8452c', lane: '#eea05f',
    ground: { type: 'road', base: '#6b4a2c', road: '#4a4250', edge: '#8a5a32' },
    features: [['sun', { x: 760, y: 150, r: 22, color: '#ffcf7a', glow: 0.22 }], ['trees', { trunk: '#4a2e1c', canopy: ['#e8743b', '#f2a541', '#c8452c', '#d9902f'] }], 'leaves', ['signs', { colors: ['#ffcf7a', '#eea05f', '#ffd27a'], bg: '#3b2a4f' }]],
    pill: { bg: '#3b2a4f', fg: '#ffcf7a' }, right: 'autumn · {repos} repos',
  },
  {
    name: 'halloween', label: 'Halloween', mode: 'dark', backdrop: 'halloween',
    sky: ['#0d0618', '#170a26', '#211035', '#2b1443', '#351850'], stars: '#ffcf99', far: '#1f0f30',
    buildings: ['#1d1029', '#24132f', '#2b1736'], win: ['#ff9a1f', '#ffd166', '#a6ff4d'], beacon: '#a6ff4d', lit: 0.3, dwin: '#21122d',
    hero: '#ffd166', monster: '#e8e0ff', monsterStyle: 'ghost', lane: '#ff9a1f',
    ground: { type: 'road', base: '#140a1f', road: '#2a1d33' },
    features: [['moon', { x: 720, y: 60, r: 22, color: '#ffb347', phase: false }], 'pumpkins', 'bats', ['signs', { colors: ['#ffb347', '#a6ff4d', '#ffd166'], bg: '#0d0618' }]],
    pill: { bg: '#0d0618', fg: '#ffb347' }, right: 'spooky season · {repos} repos',
  },
  {
    name: 'new-year', label: 'New Year', mode: 'dark', backdrop: 'new-year',
    sky: ['#03061a', '#060b24', '#0a102e', '#0e1638', '#121c42'], stars: '#ffe8a3', far: '#141d3d',
    buildings: ['#1b2440', '#212c4d', '#28345a'], win: ['#ffe08a', '#fff4cf'], beacon: '#ffe08a', lit: 0.5, dwin: '#1a2240',
    hero: '#ffe08a', monster: '#ff7b72', lane: '#ffe08a',
    ground: { type: 'bands', colors: ['#1a2448', '#141c3a', '#0f152c'] },
    features: [['fireworks', { count: 5 }], 'confetti', 'greeting', ['signs', { colors: ['#ffe08a', '#fff4cf', '#a5d6ff'], bg: '#03061a' }]],
    pill: { bg: '#03061a', fg: '#ffe08a' }, right: '{contributions} contributions last year',
  },
  {
    name: 'holi', label: 'Holi', mode: 'light', backdrop: 'holi',
    sky: ['#bfe9ff', '#cdeeff', '#dbf3ff', '#e8f8ff'], far: '#d3e6f5',
    buildings: ['#fff4e6', '#ffe8f0', '#e8f7ff', '#f0ffe8'], win: ['#ff5fa2', '#ffb000', '#2ec4b6', '#7b5cff'], beacon: '#ff5fa2', lit: 0.5, dwin: '#dcdcec',
    roof: '#ff9fb1', antenna: '#7b8494', hero: '#2b2140', monster: '#7b5cff',
    ground: { type: 'road', base: '#f2e6d9', road: '#b8b0c4' },
    features: [['sun', { x: 110, y: 50, color: '#ffcc33' }], 'splashes', 'powderBursts', ['signs', { colors: ['#7b2cbf', '#d6336c', '#1c7c74'], bg: '#ffffff', issue: '#cf222e' }]],
    pill: { bg: '#ffffff', fg: '#7b2cbf' }, left: "happy holi · {user}'s gitworld", right: 'festival mode',
  },
  {
    name: 'noir', label: 'Film noir', mode: 'dark', backdrop: 'noir',
    sky: ['#0b0b0c', '#121214', '#19191c', '#202024', '#27272c'], far: '#1a1a1d',
    buildings: ['#0f0f11', '#141417', '#18181b'], win: ['#ffd84d'], lit: 0.18, dwin: '#202024',
    antenna: '#555555', beacon: '#ffd84d', hero: '#e6e6e6', monster: '#888888', lane: '#888888', cars: ['#e6e6e6', '#ffd84d', '#999999'],
    ground: { type: 'reflect', base: '#0a0a0b', opacity: 0.35 },
    features: ['searchlights', ['moon', { x: 640, y: 50, r: 13, color: '#e6e6e6' }], 'fog', ['signs', { colors: ['#ffd84d', '#e6e6e6'], bg: '#0a0a0b' }]],
    pill: { bg: '#0a0a0b', fg: '#ffd84d' }, right: 'case file: {repos} repos',
  },
  {
    name: 'desert-oasis', label: 'Desert oasis', mode: 'light', backdrop: 'desert-oasis',
    sky: ['#ffd9a0', '#ffc98a', '#ffb77a', '#ffa46e', '#f79066'], far: '#e8a06a',
    buildings: ['#d9a066', '#c98f5a', '#e0b07a'], win: ['#5a3a2a', '#3b6e8f'], lit: 0.5, dwin: '#b07a48',
    smallRoof: 'dome', domeColor: '#2f8f9d', topDome: '#2f8f9d', antenna: '#7a4e2c', beacon: '#d62828', hero: '#5a3a2a', monster: '#7a4e2c', lane: '#fff3d6',
    ground: { type: 'dunes' },
    features: [['sun', { x: 760, y: 70, r: 30, color: '#fff1c9', glow: 0.3 }], 'palms', ['signs', { colors: ['#7a4e2c', '#2f6f7d'], bg: '#fff3d6', issue: '#c0392b' }]],
    pill: { bg: '#fff3d6', fg: '#7a4e2c' }, right: 'oasis · {stars} stars collected',
  },
  {
    name: 'lunar-base', label: 'Lunar base', mode: 'dark', backdrop: 'lunar-base',
    sky: ['#000002', '#02030a', '#04060f'], stars: '#ffffff', far: '#14161c',
    buildings: ['#5c6370', '#6b7280', '#7a8290'], win: ['#cfe8ff', '#ffffff'], lit: 0.45, dwin: '#3a3f4a',
    smallRoof: 'dome', domeColor: '#a9d8ff', topDome: '#a9d8ff', antenna: '#c9d1d9', beacon: '#ff5c5c',
    hero: '#f4f6fb', heroStyle: 'astronaut', monster: '#7ee787', lane: '#9aa0aa', cars: ['#e6e6e6'], carStyle: 'rover',
    ground: { type: 'lunar' },
    features: ['earth', ['signs', { colors: ['#cfe8ff', '#ffffff', '#a9d8ff'], bg: '#000002' }]],
    pill: { bg: '#000002', fg: '#cfe8ff' }, right: '{repos} modules online',
  },
  // ------------------------------------------------------------ 3D
  {
    // Same city, drawn as solid blocks: each tower gets a lit roof, a shaded
    // side and a shadow on the plaza. Fronts stay flat, so every day-window
    // still shows.
    name: '3d-city', label: '3D city', mode: 'dark', backdrop: '3d-city', depth: { dx: 9, dy: 6 },
    sky: ['#0a0f2c', '#1a1a4a', '#3b2566', '#6d2f78', '#b2457a', '#f07a5f', '#ffb36b'], stars: '#ffe9d6', far: '#2a2152',
    buildings: ['#24365f', '#2b4170', '#314a7d', '#283c69', '#3a3f78'], win: ['#ffd27a', '#ffe9b0', '#8fe8ff'], lit: 0.35,
    antenna: '#9aa4c8', beacon: '#ff5c8a', hero: '#ffd27a', monster: '#ff6b9a', lane: '#ffd27a', cars: ['#ff6b9a', '#8fe8ff', '#ffd27a'],
    ground: { type: 'plaza' },
    features: [['moon', { x: 150, y: 46, r: 12, color: '#ffe9c7' }], 'flyingCars', ['signs', { colors: NEON, bg: '#0a0f2c' }]],
    pill: { bg: '#0a0f2c', fg: '#ffd27a' }, right: '{repos} towers · {stars} stars',
  },
];

export const THEME_NAMES = THEMES.map((t) => t.name);
export const getTheme = (name) => THEMES.find((t) => t.name === name);
