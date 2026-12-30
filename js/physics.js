// Ball flight, bounce and roll. Yards and seconds.
import { S } from './course.js';
const G = 10.73, KD = .0043;
// launch angle, lift (spin) factor, average carry at a full swing, how much it checks on landing
export const CLUBS = [
  { id: 'D', name: 'Driver', a: 13, l: .66, c: 200, chk: 0, kind: 'wood' }, { id: '3W', name: '3 wood', a: 13.5, l: .70, c: 182, chk: 0, kind: 'wood' },
  { id: '5H', name: '5 hybrid', a: 15.5, l: .76, c: 168, chk: .05, kind: 'wood' }, { id: '6i', name: '6 iron', a: 18, l: .80, c: 148, chk: .15, kind: 'iron' },
  { id: '7i', name: '7 iron', a: 20, l: .82, c: 137, chk: .2, kind: 'iron' }, { id: '8i', name: '8 iron', a: 22.5, l: .84, c: 125, chk: .28, kind: 'iron' },
  { id: '9i', name: '9 iron', a: 25.5, l: .86, c: 112, chk: .35, kind: 'iron' }, { id: 'PW', name: 'Pitching wedge', a: 29, l: .88, c: 98, chk: .42, kind: 'iron' },
  { id: 'SW', name: 'Sand wedge', a: 35, l: .90, c: 72, chk: .5, kind: 'iron' }, { id: 'P', name: 'Putter', a: 0, l: 0, c: 0, chk: 0, kind: 'putter' },
];
export const REACH = { gentle: { t: 'Easy swinger', d: 'Driver about 160 yards', k: .8 }, average: { t: 'Average', d: 'Driver about 200 yards', k: 1 }, strong: { t: 'Big hitter', d: 'Driver about 235 yards', k: 1.18 } };
export const DECEL = { [S.GREEN]: .62, [S.FRINGE]: 1.5, [S.FAIR]: 3, [S.TEE]: 3, [S.ROUGH]: 8.5, [S.SAND]: 26, [S.WATER]: 30, [S.OB]: 9 };
const REST = { [S.GREEN]: .34, [S.FRINGE]: .32, [S.FAIR]: .38, [S.TEE]: .36, [S.ROUGH]: .2, [S.SAND]: .04, [S.OB]: .2 };
const KEEP = { [S.GREEN]: .66, [S.FRINGE]: .62, [S.FAIR]: .74, [S.TEE]: .72, [S.ROUGH]: .42, [S.SAND]: .15, [S.OB]: .4 };

export function newBall(x, y, z) { return { x, y, z, vx: 0, vy: 0, vz: 0, air: false, roll: false, lift: 0, tilt: 0, chk: 0, t: 0, hitTree: 0, state: 'rest', bounces: 0 }; }

/** Advance the ball. hole may be null for a flat calibration run. */
export function step(b, dt, hole, wind = [0, 0], cup = null, rand = Math.random) {
  b.t += dt;
  if (b.air) {
    const wx = b.vx - wind[0] * Math.min(1, .35 + b.h0 * .03), wz = b.vz - wind[1] * Math.min(1, .35 + b.h0 * .03), v = Math.hypot(wx, b.vy, wz) || .001, k = KD * v;
    const hx = Math.hypot(wx, wz) || .001, L = k * b.lift * v;                     // lift is perpendicular to travel, tipped by the spin axis
    const ux = -b.vy * wx / (v * hx), uy = hx / v, uz = -b.vy * wz / (v * hx), sx = -wz / hx, sz = wx / hx, c = Math.cos(b.tilt), s = Math.sin(b.tilt);
    b.vx += (-k * wx + L * (ux * c + sx * s)) * dt; b.vy += (-k * b.vy + L * uy * c - G) * dt; b.vz += (-k * wz + L * (uz * c + sz * s)) * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.lift *= 1 - .06 * dt;
    const gy = hole ? hole.h(b.x, b.z) : 0; b.h0 = Math.max(0, b.y - gy);
    if (hole) {
      if (b.t > b.hitTree + .5) { const t = hole.treeNear(b.x, b.y, b.z); if (t && (t.trunk || rand() < 5 * dt)) { b.hitTree = b.t; b.clipped = true; const q = t.trunk ? -.3 : .28; b.vx = b.vx * q + (rand() - .5) * 5; b.vz = b.vz * q + (rand() - .5) * 5; b.vy *= .3; b.lift = 0; } }
      const wy = hole.waterY(b.x, b.z); if (b.y < wy && hole.surf(b.x, b.z) === S.WATER) { b.state = 'water'; return b; }
    }
    if (b.y <= gy) {
      if (!hole) { b.y = 0; b.state = 'rest'; return b; }
      const su = hole.surf(b.x, b.z); if (b.bounces === 0) { b.land = [b.x, b.z]; b.landSurf = su; }
      if (su === S.WATER) { b.state = 'water'; return b; }
      const [gx, gz] = hole.grad(b.x, b.z), m = Math.hypot(gx, 1, gz), nx = -gx / m, ny = 1 / m, nz = -gz / m, vn = b.vx * nx + b.vy * ny + b.vz * nz;
      let tx = b.vx - vn * nx, ty = b.vy - vn * ny, tz = b.vz - vn * nz; const keep = KEEP[su] * (b.bounces === 0 ? 1 - b.chk * .75 : 1 - b.chk * .4), up = -vn * REST[su];
      b.y = gy; b.bounces++; b.lift = 0; b.vx = tx * keep; b.vz = tz * keep; b.vy = ty * keep;
      if (up < 1.1) { b.air = false; b.roll = true; b.vy = 0; } else { b.vx += nx * up; b.vy += ny * up; b.vz += nz * up; }
    }
    return b;
  }
  const su = hole.surf(b.x, b.z); if (su === S.WATER) { b.state = 'water'; return b; }
  const [gx, gz] = hole.grad(b.x, b.z), sp = Math.hypot(b.vx, b.vz), a = DECEL[su], sl = 7.66;
  b.vx -= gx * sl * dt; b.vz -= gz * sl * dt; const s2 = Math.hypot(b.vx, b.vz), cut = Math.min(s2, a * dt); if (s2 > 0) { b.vx -= b.vx / s2 * cut; b.vz -= b.vz / s2 * cut; }
  b.x += b.vx * dt; b.z += b.vz * dt; b.y = hole.h(b.x, b.z);
  if (cup) { const d = Math.hypot(b.x - hole.pin.x, b.z - hole.pin.z); if (d < cup && sp < 2.6 * (1.15 - d / cup * .6)) { b.x = hole.pin.x; b.z = hole.pin.z; b.vx = b.vz = 0; b.state = 'holed'; return b; } }
  if (sp < .07 && (Math.hypot(gx, gz) * sl < a || su !== S.GREEN) || b.t > 40) { b.vx = b.vz = 0; b.state = 'rest'; }
  return b;
}

/** Flat-ground carry for a launch, used to find the speed that gives a wanted carry. */
function carryOf(v, a, l) { const b = newBall(0, 0, 0); b.state = 'move'; b.air = true; b.h0 = 0; b.lift = l; b.vz = -v * Math.cos(a); b.vy = v * Math.sin(a); while (b.state !== 'rest' && b.t < 12) step(b, 1 / 60, null); return -b.z; }
const memo = new Map();
export function speedFor(carry, deg, l) {
  const key = Math.round(carry * 2) + '|' + deg.toFixed(1) + '|' + l; if (memo.has(key)) return memo.get(key);
  let lo = 1, hi = 110; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; carryOf(m, deg * Math.PI / 180, l) < carry ? lo = m : hi = m; } memo.set(key, lo); return lo;
}
/** Set the ball going. aim is a heading in radians, 0 = -z, positive to the right. */
export function launch(b, { club, carry, putt, aim, tilt = 0, loft = 0 }) {
  Object.assign(b, { state: 'move', t: 0, bounces: 0, hitTree: -1, clipped: false, land: null, h0: 0 });
  const dx = Math.sin(aim), dz = -Math.cos(aim);
  if (club.kind === 'putter') { b.air = false; b.roll = true; b.vx = dx * putt; b.vz = dz * putt; b.vy = 0; return b; }
  const a = Math.max(3, club.a + loft), v = speedFor(Math.max(2, carry), a, club.l), r = a * Math.PI / 180;
  b.air = true; b.roll = false; b.lift = club.l; b.tilt = tilt; b.chk = club.chk; b.vx = dx * v * Math.cos(r); b.vz = dz * v * Math.cos(r); b.vy = v * Math.sin(r); b.speed0 = v; return b;
}
export function run(b, hole, wind, cup, dt = 1 / 60, rec) { let n = 0; while (b.state === 'move' && n++ < 4000) { step(b, dt, hole, wind, cup, () => 1); if (rec && n % 3 === 0) rec.push([b.x, b.y, b.z]); } return b; }
export const puttSpeed = yards => Math.sqrt(2 * DECEL[S.GREEN] * Math.max(.1, yards));
