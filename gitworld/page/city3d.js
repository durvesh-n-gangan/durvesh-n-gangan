// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The city in 3D, over the flat picture: drag to turn it, zoom, click a
// building. index.html and city.html load this when someone presses "3D".
// src/scene3d.mjs says what stands where; this file draws it with WebGL, which
// every browser has built in, so nothing is downloaded from anywhere else.
import { scene, STREET } from '../src/scene3d.mjs';

const CSS = `
.stage.three { aspect-ratio: 900 / 450; } .stage.three.phone { aspect-ratio: 420 / 440; }
.stage.three > .zoombar { display: none; }
.three-layer { position: absolute; inset: 0; z-index: 3; overflow: hidden; touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none; }
.three-layer.drag { cursor: grabbing; } .three-layer.over { cursor: pointer; }
.three-layer canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.three-layer:focus-visible { outline: 2px solid var(--accent); outline-offset: -3px; }
.three-layer .sign { position: absolute; left: 0; top: 0; padding: 2px 7px; border-radius: 4px; border: 1.5px solid currentColor; font: 600 12px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace; text-decoration: none; white-space: nowrap; will-change: transform; }
.three-layer .sign:focus-visible, .three-layer .sign:hover, .three-layer .sign.sel { outline: 2px solid var(--accent); outline-offset: 2px; }
.three-layer .rod { position: absolute; left: 0; top: 0; width: 1.5px; transform-origin: 0 0; pointer-events: none; }
.three-layer .spot { position: absolute; left: 0; top: 0; width: 1px; height: 1px; pointer-events: none; }
.bar3 { position: absolute; right: 10px; bottom: 10px; z-index: 5; display: flex; gap: 4px; }
.bar3 button { min-width: 32px; height: 32px; padding: 0 8px; border-radius: 6px; border: 1px solid var(--line); background: var(--raised); color: var(--text); font: inherit; font-weight: 600; line-height: 1; cursor: pointer; opacity: 0.92; }
.bar3 button:hover { opacity: 1; border-color: var(--accent); } .bar3 button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 600px) { .three-layer .sign { font-size: 11px; padding: 1px 5px; } }
`;

const SOLID = [`
attribute vec3 p; attribute vec3 n; attribute vec3 c; attribute float g;
uniform mat4 m; uniform vec3 off; uniform float dir; uniform float shade;
varying vec3 w; varying vec4 col;
void main() {
  w = vec3(p.x * dir, p.y, p.z * dir) + off;
  if (shade > 0.0) { w.xz += vec2(0.30, 0.34) * w.y; w.y = 0.7; }
  vec3 q = vec3(n.x * dir, n.y, n.z * dir);
  float k = 0.8 + 0.2 * max(q.z, 0.0) - 0.05 * max(-q.z, 0.0) + 0.22 * max(q.y, 0.0) - 0.4 * max(-q.y, 0.0) - 0.13 * max(q.x, 0.0) - 0.03 * max(-q.x, 0.0);
  k *= mix(0.84, 1.0, clamp(w.y / 45.0 + step(w.y, 0.9), 0.0, 1.0));
  col = vec4(mix(c * k, c, g), 1.0);
  gl_Position = m * vec4(w, 1.0);
}`, `
precision mediump float;
uniform vec3 clip; uniform float dark; varying vec3 w; varying vec4 col;
void main() {
  if (abs(w.x) > clip.x || w.z < clip.y || w.z > clip.z) discard;
  gl_FragColor = dark > 0.0 ? vec4(0.0, 0.0, 0.0, dark) : col;
}`];
// Soft round lights, stars, snow: small flat pieces that fade at the edge.
const SPRITE = [`
attribute vec3 p; attribute vec3 u; attribute vec4 c; uniform mat4 m; varying vec3 v; varying vec4 col;
void main() { v = u; col = c; gl_Position = m * vec4(p, 1.0); }`, `
precision mediump float; varying vec3 v; varying vec4 col;
void main() {
  float r = length(v.xy), soft = max(0.0, 1.0 - r), a = v.z > 0.5 ? 1.0 - smoothstep(0.93, 1.0, r) : soft * soft;
  gl_FragColor = vec4(col.rgb, col.a * a);
}`];

const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => ((a % 1) + 1) % 1;
const SAME = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const rng = (a) => () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// stage: the picture's frame · map: { width, buildings, street } · still():
// no motion wanted right now? · T: the page's words · href(b), pick(b, el), tip(b, el), untip():
// what a building does, the same as in the flat city · onClose: back to flat.
export function open3d({ stage, map, theme, fills, today, week, still = () => false, T, href, pick, tip, untip, onClose }) {
  const make = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const canvas = make('canvas', '', { 'aria-hidden': 'true' }), gl = canvas.getContext('webgl', { antialias: true, stencil: true, alpha: true });
  if (!gl) return null;
  if (!document.getElementById('css3')) { const s = make('style', '', { id: 'css3' }); s.textContent = CSS; document.head.append(s); }
  const layer = make('div', 'three-layer', { tabindex: 0, role: 'group', 'aria-label': T('The city in 3D. Arrow keys turn it, + and − zoom.') }), spot = make('div', 'spot'), bar = make('div', 'bar3');

  const program = ([vs, fs]) => {
    const p = gl.createProgram(), at = {}, un = {};
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p);
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const a = gl.getActiveAttrib(p, i).name; at[a] = gl.getAttribLocation(p, a); }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i).name; un[a] = gl.getUniformLocation(p, a); }
    return { p, at, un };
  };
  const solidP = program(SOLID), spriteP = program(SPRITE), live = gl.createBuffer();
  const load = (v) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return { b, n: v.length / 10 }; };
  const bind = (prog, b, parts, size) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i); let o = 0; for (const [a, k] of parts) { const l = prog.at[a]; if (l !== undefined) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, size * 4, o * 4); } o += k; } };
  layer.append(canvas, spot); stage.append(layer, bar); bar.addEventListener('pointerdown', (e) => e.stopPropagation()); // (a press here never drags the city)
  stage.classList.add('three');

  // ---- What there is to draw, made again when the theme changes.
  let S = null, buf = null, signs = [];
  function build(nextTheme, nextFills) {
    if (buf) for (const x of [buf.solid, buf.sheds, buf.lines, buf.train, ...buf.cars]) if (x) gl.deleteBuffer(x.b);
    S = scene(map, nextTheme, { fills: nextFills || [], today, week });
    const edges = []; for (let i = 0; i < S.lines.length; i += 6) edges.push(...S.lines.slice(i, i + 3), 0, 0, 0, ...S.lines.slice(i + 3, i + 6), 1);
    buf = { solid: load(S.solid), sheds: load(S.sheds), lines: edges.length ? load(edges) : null, cars: S.cars.map((c) => load(c.v)), train: S.train && load(S.train.v) };
    layer.style.background = `linear-gradient(to bottom, ${S.sky.length > 1 ? S.sky.join(', ') : S.sky[0] + ', ' + S.sky[0]})`;
    if (!signs.length) {
      signs = S.towers.filter((t) => t.name).map((t) => {
        const b = map.buildings[t.i], a = make('a', 'sign', { href: href(b), target: '_blank', rel: 'noopener' }), rod = make('div', 'rod');
        a.textContent = b.name.length > 24 ? b.name.slice(0, 23) + '…' : b.name; a.draggable = false;
        a.addEventListener('click', (e) => { if (moved) { e.preventDefault(); return; } if (e.ctrlKey || e.metaKey || e.shiftKey || !pick) return; e.preventDefault(); pick(b, a); });
        a.addEventListener('mouseenter', () => tip(b, a)); a.addEventListener('focus', () => { if (a.matches(':focus-visible')) tip(b, a); });
        a.addEventListener('mouseleave', untip); a.addEventListener('blur', untip);
        layer.append(rod, a);
        return { t, b, a, rod, w: 0, h: 0 };
      });
    }
    for (const s of signs) { s.t = S.towers[s.t.i]; s.a.style.background = S.sign.bg; s.a.style.color = S.sign.fg; s.rod.style.background = S.sign.fg; }
    dirty = true;
  }

  // ---- The camera: it circles the city, and looks at one point in it.
  const FOV = 0.5, HOME = { yaw: -0.36, pitch: 0.3, zoom: 1, at: [0, 76, 6] };
  let cam = { ...HOME, at: [...HOME.at] }, goal = null, far = 900, W = 1, H = 1, view = SAME, dirty = true;
  const calc = (c, dist) => {
    const cp = Math.cos(c.pitch), f = [Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp], e = [c.at[0] + f[0] * dist, c.at[1] + f[1] * dist, c.at[2] + f[2] * dist];
    const r = unit(cross([0, 1, 0], f)), u = cross(f, r), n = Math.max(4, dist * 0.08), z = dist + 2400, s = 1 / Math.tan(FOV / 2);
    const look = [r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, -dot(r, e), -dot(u, e), -dot(f, e), 1];
    return { m: mul([s / (W / H), 0, 0, 0, 0, s, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0], look), eye: e, r, u, f };
  };
  const onto = (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, w]; };
  // far enough away that the whole city fits, with a row or more of names
  function fit() {
    const tall = Math.max(120, ...S.towers.map((t) => t.box[4])) + 12, rows = clamp(Math.ceil(signs.reduce((n, s) => n + s.w + 8, 0) / (W * 0.62)), 1, 4), roof = 0.97 - (rows * 26 * 2) / H, pts = [];
    for (const x of [-S.wide, S.wide]) for (const z of [STREET.back, STREET.front]) pts.push([x, -STREET.deep, z], [x, tall, z]);
    let lo = 200, hi = 6000;
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2, m = calc(HOME, d).m; if (pts.every((p) => { const q = onto(m, p); return q[2] > 0 && Math.abs(q[0]) < 0.97 && q[1] > -0.95 && q[1] < roof; })) hi = d; else lo = d; }
    far = hi;
  }
  function size() {
    const w = layer.clientWidth, h = layer.clientHeight; if (!w || !h) return;
    const k = Math.min(devicePixelRatio || 1, 2); W = w; H = h; canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    for (const s of signs) { s.w = s.a.offsetWidth; s.h = s.a.offsetHeight; }
    fit(); dirty = true;
  }
  const hold = (c) => { // never under the ground, never lost in the sky
    c.pitch = clamp(c.pitch, 0.04, 1.35); c.zoom = clamp(c.zoom, 0.8, 7);
    const free = clamp((c.zoom - 1) / 0.6, 0, 1), w = S.wide * free; // zoomed out, it comes back to the middle
    c.at = [clamp(c.at[0], -w, w), HOME.at[1] + (clamp(c.at[1], 8, 170) - HOME.at[1]) * free, HOME.at[2] + (clamp(c.at[2], STREET.back, STREET.front) - HOME.at[2]) * free];
    return c;
  };
  const go = (to) => { const c = hold({ ...(goal || cam), ...to, at: [...(to.at || (goal || cam).at)] }); if (still()) { cam = c; goal = null; } else goal = c; dirty = true; };

  // ---- Which building is under the pointer?
  const ray = (x, y) => { const v = calc(cam, far / cam.zoom), k = Math.tan(FOV / 2), a = (x / W * 2 - 1) * k * (W / H), b = (1 - y / H * 2) * k; return { o: v.eye, d: unit([0, 1, 2].map((i) => v.r[i] * a + v.u[i] * b - v.f[i])) }; };
  function hit(x, y) {
    const { o, d } = ray(x, y); let best = null;
    for (const t of S.towers) {
      let a = 0, b = Infinity;
      for (let i = 0; i < 3; i++) { const p = (t.box[i] - o[i]) / d[i], q = (t.box[i + 3] - o[i]) / d[i]; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); }
      if (a <= b && (!best || a < best.far)) best = { t, far: a, at: o.map((v, i) => v + d[i] * a) };
    }
    return best;
  }
  const under = (x, y) => { const h = hit(x, y); if (h) return h.at; const { o, d } = ray(x, y); return d[1] < -0.01 ? o.map((v, i) => v - (d[i] * o[1]) / d[1]) : null; };
  function zoomBy(k, x, y) {
    const c = goal || cam, z = clamp(c.zoom * k, 1, 7), p = k > 1 && x !== undefined ? under(x, y) : null, s = 1 - c.zoom / z;
    go({ zoom: z, at: p ? c.at.map((v, i) => v + (p[i] - v) * s) : c.at });
  }

  // ---- Hands: drag to turn, pinch or the buttons to zoom, keys for both.
  const fingers = new Map(); let moved = false, gap = 0, start = null, shown = null;
  const spotAt = (e) => { const r = layer.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const quiet = () => { if (shown) { shown = null; untip(); layer.classList.remove('over'); } };
  layer.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); if (e.button) return;
    if (!fingers.size) { moved = false; start = spotAt(e); }
    fingers.set(e.pointerId, spotAt(e)); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  const move = (e) => {
    const from = fingers.get(e.pointerId), to = spotAt(e);
    if (!from) { // just looking: show the building's card
      if (e.pointerType !== 'mouse' || e.target !== canvas) { if (e.pointerType === 'mouse' && shown) { shown = null; layer.classList.remove('over'); if (!e.target.closest?.('.sign')) untip(); } return; }
      const h = hit(...to), b = h && map.buildings[h.t.i];
      if (h?.t.i !== shown?.i) { quiet(); if (h) { shown = h.t; place(h.t); tip(b, anchor(h.t)); layer.classList.toggle('over', !b.private); } }
      return;
    }
    fingers.set(e.pointerId, to);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = true;
      if (gap > 10) zoomBy(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; return;
    }
    if (!moved && Math.hypot(to[0] - start[0], to[1] - start[1]) < 6) return;
    if (!moved) { moved = true; quiet(); layer.classList.add('drag'); }
    const turn = 2.6 / Math.max(420, W) / Math.sqrt(cam.zoom); goal = null;
    cam = hold({ ...cam, yaw: cam.yaw - (to[0] - from[0]) * turn, pitch: cam.pitch + (to[1] - from[1]) * turn }); dirty = true;
  };
  const lift = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    layer.classList.remove('drag');
    if (e.type !== 'pointerup' || moved || e.target !== canvas) return;
    const h = hit(...spotAt(e)); if (!h) { quiet(); return; }
    const b = map.buildings[h.t.i]; shown = h.t; place(h.t);
    if (b.private) tip(b, spot); else if (pick) pick(b, signs.find((s) => s.t.i === h.t.i).a); else if (e.pointerType === 'mouse') window.open(href(b), '_blank', 'noopener'); else tip(b, anchor(h.t));
  };
  addEventListener('pointermove', move); addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  layer.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') quiet(); }); // (a finger always leaves; its card stays) layer.addEventListener('dragstart', (e) => e.preventDefault());
  layer.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); e.stopPropagation(); quiet(); zoomBy(Math.exp(-e.deltaY / 120), ...spotAt(e)); }, { passive: false });
  layer.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const c = goal || cam, act = { ArrowLeft: () => go({ yaw: c.yaw - 0.22 }), ArrowRight: () => go({ yaw: c.yaw + 0.22 }), ArrowUp: () => go({ pitch: c.pitch + 0.12 }), ArrowDown: () => go({ pitch: c.pitch - 0.12 }), '+': () => zoomBy(1.4), '=': () => zoomBy(1.4), '-': () => zoomBy(1 / 1.4), 0: home, Escape: close }[e.key];
    if (act) { e.preventDefault(); e.stopPropagation(); act(); }
  });
  function home() { go({ ...HOME, yaw: HOME.yaw + Math.round(((goal || cam).yaw - HOME.yaw) / (2 * Math.PI)) * 2 * Math.PI }); }
  for (const [text, label, act] of [[T('Flat'), T('Back to the flat city'), () => close()], ['⟲', T('Show the whole city'), home], ['−', T('Zoom out'), () => zoomBy(1 / 1.5)], ['+', T('Zoom in'), () => zoomBy(1.5)]]) {
    const b = make('button', '', { type: 'button', 'aria-label': label, title: label }); b.textContent = text; b.onclick = act; bar.append(b);
  }

  // ---- Names over the roofs. A name never covers another one: the one
  // farther away moves up, on a longer rod.
  const px = (p) => { const q = onto(view, p); return [(q[0] + 1) / 2 * W, (1 - q[1]) / 2 * H, q[2]]; };
  const place = (t) => { const [x, y] = px(t.top); spot.style.transform = `translate(${x}px, ${clamp(y, 0, H)}px)`; };
  const anchor = (t) => signs.find((s) => s.t.i === t.i)?.a || spot;
  function names() {
    const put = [], list = signs.map((s) => ({ s, p: px(s.t.top) })).sort((a, b) => a.p[2] - b.p[2]);
    for (const { s, p } of list) {
      const off = p[2] < 0 || p[0] < -30 || p[0] > W + 30 || p[1] > H + 20 || p[1] < -40;
      s.a.style.visibility = s.rod.style.visibility = off ? 'hidden' : ''; if (off) continue;
      const x = clamp(p[0] - s.w / 2, 4, Math.max(4, W - s.w - 4)), hits = (y) => put.find((r) => x < r[2] + 3 && x + s.w > r[0] - 3 && y < r[3] + 3 && y + s.h > r[1] - 3);
      let y = p[1] - s.h - 4;
      for (let i = 0, q; i < 20 && (q = hits(y)); i++) y = q[1] - s.h - 4;
      if (y < 4) { y = 4; for (let i = 0, q; i < 20 && (q = hits(y)); i++) y = q[3] + 4; }
      put.push([x, y, x + s.w, y + s.h]);
      s.a.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; s.a.style.zIndex = 2;
      const foot = px([s.t.top[0], s.t.box[4], s.t.top[2]]), y1 = y + s.h;
      s.rod.style.transform = `translate(${clamp(foot[0], x + 3, x + s.w - 3).toFixed(1)}px, ${y1.toFixed(1)}px)`; s.rod.style.height = Math.max(0, foot[1] - y1).toFixed(1) + 'px';
    }
  }

  // ---- One picture.
  const R = rng(7), STARS = Array.from({ length: 130 }, () => [R(), R(), 0.5 + R()]), FALL = Array.from({ length: 420 }, () => [R(), R(), R(), R()]);
  const sprites = [], CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; // each point: place 3, corner 2 + hard edge, colour 4
  const flake = (o, r, u, sx, sy, c, a, hard = 0) => { for (const [i, j] of CORNERS) sprites.push(o[0] + r[0] * i * sx + u[0] * j * sy, o[1] + r[1] * i * sx + u[1] * j * sy, o[2] + r[2] * i * sx + u[2] * j * sy, i, j, hard, c[0], c[1], c[2], a); };
  const spray = (m, add) => {
    if (!sprites.length) return;
    gl.useProgram(spriteP.p); gl.bindBuffer(gl.ARRAY_BUFFER, live); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sprites), gl.DYNAMIC_DRAW);
    bind(spriteP, live, [['p', 3], ['u', 3], ['c', 4]], 10); gl.uniformMatrix4fv(spriteP.un.m, false, m);
    gl.enable(gl.BLEND); if (add) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE); else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, sprites.length / 10); gl.disable(gl.BLEND); sprites.length = 0;
  };
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], PARTS = [['p', 3], ['n', 3], ['c', 3], ['g', 1]];
  const paint = (b, off, dir, clip, how = gl.TRIANGLES) => { bind(solidP, b.b, PARTS, 10); gl.uniform3fv(solidP.un.off, off); gl.uniform1f(solidP.un.dir, dir); gl.uniform3fv(solidP.un.clip, clip); gl.drawArrays(how, 0, b.n); };
  function draw(ms) {
    const s = ms / 1000, v = calc(cam, far / cam.zoom), px1 = 2 / W, py1 = 2 / H; view = v.m;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    // the sky turns with the city, but more slowly
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    const sky = (az, h) => [wrap(az - cam.yaw / 3.2) * 2.6 - 1.3, h - (cam.pitch - HOME.pitch) * 0.5, 0];
    if (S.stars) for (const [a, b, k] of STARS) flake(sky(a, 0.05 + b * 1.1), X, Y, 2 * k * px1, 2 * k * py1, S.stars, still() ? 0.8 : 0.6 + 0.35 * Math.sin(s * (0.6 + k) + a * 40));
    if (S.orb) { const o = sky(0.7, 0.7), r = clamp(W * 0.028, 12, S.orb.r); flake(o, X, Y, r * 3.2 * px1, r * 3.2 * py1, S.orb.c, S.orb.glow); flake(o, X, Y, r * px1, r * py1, S.orb.c, 1, 1); }
    spray(SAME, false);

    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.useProgram(solidP.p); gl.uniformMatrix4fv(solidP.un.m, false, view); gl.uniform1f(solidP.un.shade, 0); gl.uniform1f(solidP.un.dark, 0);
    const all = [9999, -9999, 9999], city = [S.wide, STREET.back, STREET.front];
    paint(buf.solid, [0, 0, 0], 1, all); if (buf.lines) paint(buf.lines, [0, 0, 0], 1, all, gl.LINES);
    const cars = S.cars.map((c, i) => { const len = 2 * S.wide + 2 * c.len, x = wrap(s / c.secs / (map.width / 900) + c.start) * len - S.wide - c.len; return [buf.cars[i], [c.dir > 0 ? x : -x, 0.3, c.z], c.dir]; });
    for (const c of cars) paint(...c, city);
    if (S.train) { const len = 2 * S.wide + S.train.len + 60; paint(buf.train, [wrap(s / S.train.secs + 0.45) * len - S.wide - S.train.len - 30, 0, 0], 1, city); }
    // shadows fall on the ground once, however many things throw them there
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniform1f(solidP.un.shade, 1); gl.uniform1f(solidP.un.dark, S.night ? 0.3 : 0.2); paint(buf.sheds, [0, 0, 0], 1, city); for (const c of cars) paint(...c, city);
    gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND);
    // light from the lamps, then snow or rain
    for (const g of S.glows) flake([g.x, g.y, g.z], X, Z, g.r, g.r * 0.8, g.c, g.a);
    for (const h of S.halos) flake([h.x, h.y, h.z], v.r, v.u, h.r, h.r, h.c, h.a);
    spray(view, true);
    if (S.fall) {
      const snow = S.fall.kind === 'snow', top = 250;
      for (const [a, b, c, d] of FALL) {
        const y = wrap(b - s * (snow ? 0.045 + d * 0.03 : 0.9 + d * 0.3)) * top, x = (a * 2 - 1) * S.wide + (snow ? Math.sin(s * 0.7 + d * 9) * 7 : 0), z = STREET.back + c * (STREET.front - STREET.back);
        if (snow) flake([x, y, z], v.r, v.u, 1.2 + d, 1.2 + d, S.fall.c, 0.9); else flake([x, y, z], v.r, Y, 0.5, 7, S.fall.c, 0.6);
      }
      spray(view, false);
    }
    names();
    if (shown) place(shown);
  }

  // ---- Keep it moving only while someone can see it.
  let raf = 0, last = 0, clock = 0, seen = true, open = true;
  const tick = (t) => {
    raf = 0; if (!open) return;
    const dt = last ? Math.min(64, t - last) : 16; last = t; const calm = still(); if (!calm) clock += dt;
    if (goal) {
      const k = 1 - Math.exp(-dt / 130), f = (a, b) => a + (b - a) * k;
      cam = { yaw: f(cam.yaw, goal.yaw), pitch: f(cam.pitch, goal.pitch), zoom: f(cam.zoom, goal.zoom), at: cam.at.map((v, i) => f(v, goal.at[i])) };
      if (Math.abs(cam.yaw - goal.yaw) + Math.abs(cam.pitch - goal.pitch) + Math.abs(cam.zoom - goal.zoom) + Math.hypot(...cam.at.map((v, i) => v - goal.at[i])) / 100 < 0.002) { cam = goal; goal = null; }
    }
    if (!calm || dirty) { dirty = false; draw(clock); }
    if (seen && !document.hidden) raf = requestAnimationFrame(tick); else last = 0;
  };
  const wake = () => { if (open && !raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };
  const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }), grow = new ResizeObserver(size);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', () => close());

  function close() {
    if (!open) return; open = false;
    const inside = [layer, bar].some((e) => e.contains(document.activeElement));
    cancelAnimationFrame(raf); watch.disconnect(); grow.disconnect(); document.removeEventListener('visibilitychange', wake);
    removeEventListener('pointermove', move); removeEventListener('pointerup', lift); removeEventListener('pointercancel', lift);
    untip(); layer.remove(); bar.remove(); stage.classList.remove('three');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    onClose?.(inside); // inside: the keyboard was in here and needs a new place
  }
  build(theme, fills); size();
  // it opens as the flat city and then turns, so you see it's the same street
  if (!still()) { cam = { ...HOME, yaw: 0, pitch: 0.06, at: [...HOME.at] }; goal = { ...HOME, at: [...HOME.at] }; }
  layer.look = (to) => { goal = null; cam = hold({ ...cam, ...to, at: [...(to.at || cam.at)] }); draw(clock); }; // (to check it from any side)
  draw(0); watch.observe(layer); grow.observe(layer); wake();
  return {
    close, setTheme: build, focus: () => layer.focus({ preventScroll: true }),
    // a repo found with the search: turn to its building and outline its name
    select(name) { for (const s of signs) s.a.classList.toggle('sel', s.b.name === name); const s = signs.find((x) => x.b.name === name); if (s) go({ yaw: HOME.yaw, pitch: HOME.pitch, zoom: 2, at: [s.t.top[0], s.t.box[4] * 0.55, s.t.top[2]] }); },
  };
}
