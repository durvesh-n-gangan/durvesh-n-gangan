// © 2026 Durvesh Niranjan Gangan. All rights reserved. Please don't copy or recreate this: see LICENSE.
// The walk down the street in the 3D city: where you stand, what you see from
// there, and the ground that carries on past the ends of the street.
// Nothing here draws or touches the page, so test.three.mjs can check it;
// page/city3d.js does the walking. Units and axes as in scene3d.mjs.
import { mesh, rgb, STREET } from './scene3d.mjs';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// You walk on the pavement across the road, looking over it at the shops and
// a little ahead (further ahead on a wide screen). yaw < 0 looks along the
// street to the right, pitch < 0 up.
export const WALK = { z: 96, eye: 11, fov: 1.06, yaw: -0.36, wide: -0.58, pitch: -0.18, speed: 21, front: 150, away: 1500 };

// What a camera sees: its matrix and its own three directions.
export function lens({ eye, yaw, pitch, fov, near = 4, reach = 4200 }, aspect) {
  const cp = Math.cos(pitch), f = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp], r = unit(cross([0, 1, 0], f)), u = cross(f, r), s = 1 / Math.tan(fov / 2), a = s / aspect;
  const k = (reach + near) / (near - reach), q = (2 * reach * near) / (near - reach), t = [-dot(r, eye), -dot(u, eye), -dot(f, eye)], m = new Float32Array(16);
  for (let i = 0; i < 3; i++) { m[i * 4] = a * r[i]; m[i * 4 + 1] = s * u[i]; m[i * 4 + 2] = k * f[i]; m[i * 4 + 3] = -f[i]; }
  m[12] = a * t[0]; m[13] = s * t[1]; m[14] = k * t[2] + q; m[15] = -t[2];
  return { m, eye, r, u, f };
}
// Where a point lands in the picture: -1 to 1 across and up, and how far away.
export const onto = (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, w]; };

// The sign of a shop hangs over its awning, below the first windows.
export const shopSign = (t) => [(t.box[0] + t.box[3]) / 2, 13.6, t.box[5] + 5.6];

export const look = (c = {}) => ({ yaw: clamp(c.yaw ?? WALK.yaw, -1.25, 1.25), pitch: clamp(c.pitch ?? WALK.pitch, -0.95, 0.12), fov: clamp(c.fov ?? WALK.fov, 0.55, 1.2) });
export const setOut = (aspect) => look({ yaw: aspect > 1.3 ? WALK.wide : WALK.yaw });
export const stand = (x, c) => ({ eye: [x, WALK.eye, WALK.z], ...look(c) });
// How far ahead of you the middle of the view meets the shops, and so where
// to stand to have a building in the middle, and which one that is now.
const ahead = (c) => clamp(Math.tan(-look(c).yaw) * WALK.z, -170, 170);
export const stopAt = (t, c) => (t.box[0] + t.box[3]) / 2 - ahead(c);
export const facing = (towers, x, c) => { const at = x + ahead(c); let best = -1, gap = Infinity; towers.forEach((t, i) => { const g = Math.abs((t.box[0] + t.box[3]) / 2 - at); if (g < gap) { gap = g; best = i; } }); return best; };

// From above the city is a piece cut out of the ground. Down here the road,
// the pavements and the ground go on to the horizon, where they meet the sky.
export function beyond(S) {
  const { v } = mesh(), sky = rgb(S.sky[S.sky.length - 1]), W = S.wide, A = WALK.away, C = S.ground, T = STREET;
  // a flat piece whose colour turns into the sky's: far(x, z) is 0 here, 1 there
  const piece = (x0, x1, z0, z1, y, c, far) => { const p = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(([x, z]) => { const k = far(x, z); return [x, y, z, 0, 1, 0, ...c.map((q, i) => q + (sky[i] - q) * k), k]; }); for (const i of [0, 1, 2, 0, 2, 3]) v.push(...p[i]); };
  const side = (x) => clamp((Math.abs(x) - W) / (A - W), 0, 1), strip = (z0, z1, y, c) => { for (const s of [-1, 1]) piece(...(s < 0 ? [-A, -W] : [W, A]), z0, z1, y, c, side); };
  strip(T.path - 4, T.far + 1.4, 0, C.kerb); // under the kerbs, so no sky shows through the steps
  strip(T.back, T.path - 4, 0, C.base); strip(T.path - 4, T.road - 1.4, 0.25, C.path); strip(T.road - 1.4, T.road, 0.5, C.kerb); strip(T.road, T.far, 0.3, C.road); strip(T.far, T.far + 1.4, 0.5, C.kerb); strip(T.far + 1.4, T.front, 0, C.path);
  for (const s of [-1, 1]) for (let x = W + 10; x < A * 0.75; x += 32) piece(...(s > 0 ? [x, x + 16] : [-x - 16, -x]), 40.3, 41.7, 0.55, C.dash, side);
  for (const [x0, x1] of [[-A, -W], [-W, W], [W, A]]) {
    piece(x0, x1, T.front, WALK.front, 0, C.path, side);
    piece(x0, x1, WALK.front, WALK.front + 900, 0, C.base, (x, z) => Math.max(side(x), z > WALK.front ? 1 : 0));
    piece(x0, x1, -A, T.back, 0, C.base, (x, z) => Math.max(side(x), z < T.back ? 1 : 0));
  }
  // the joints between the paving stones you walk on
  const joint = C.path.map((q) => q * (S.night ? 0.86 : 0.9)), near = () => 0;
  for (let x = -W - 240; x <= W + 240; x += 24) piece(x - 0.3, x + 0.3, T.far + 1.4, WALK.front, 0.12, joint, near);
  for (const z of [T.front, T.front + 24]) piece(-W - 240, W + 240, z - 0.3, z + 0.3, 0.12, joint, near);
  return v;
}
