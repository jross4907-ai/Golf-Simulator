// Fern Hollow: an original 18-hole, par 72 course. Units are yards.
// Paths are [right, forward] from the back tee. In the world, forward is -z and right is +x.
// Hazards are placed by [distance along the hole, offset right of its center, half-width, half-length, turn].
export const HOLES = [
  { name: 'First Light', par: 4, si: 13, path: [[0, 0], [0, 200], [8, 372]], w: 21, B: [[214, 27, 8, 12, .3], [352, -21, 7, 9, 0]], W: [], T: .5, g: [15, 14, .2, .4, 1.6], e: [[0, 3], [200, 0], [372, 4]], tip: 'A wide, friendly start. Aim at the left half of the fairway and swing easy.' },
  { name: 'Long Meadow', par: 5, si: 5, path: [[0, 0], [0, 210], [-45, 370], [-110, 505]], w: 22, B: [[238, 30, 9, 14, .5], [410, -27, 8, 12, .4], [486, 23, 8, 8, 0]], W: [], T: .6, g: [16, 15, .5, -1.1, 1.4], e: [[0, 2], [250, 4], [505, 0]], tip: 'Three calm shots beat two heroic ones. The hole bends left after the first landing area.' },
  { name: 'Heron Pond', par: 3, si: 15, path: [[0, 0], [0, 148]], w: 17, B: [[150, 23, 7, 10, 0]], W: [[92, 0, 34, 24, 0]], T: .55, g: [17, 13, 0, 0, 2.0], e: [[0, 6], [90, 0], [148, 3]], tip: 'Water short, plenty of room long. Take one more club than you think.' },
  { name: 'The Elbow', par: 4, si: 3, path: [[0, 0], [0, 215], [70, 398]], w: 19, B: [[222, -27, 9, 12, 0], [378, -22, 8, 9, .3], [384, 23, 7, 8, 0]], W: [], T: .85, g: [14, 15, -.3, 1.3, 1.2], e: [[0, 0], [215, 3], [398, 8]], tip: 'The hole turns right. Play to the corner first. Cutting it means going over tall trees.' },
  { name: 'Creekside', par: 4, si: 11, path: [[0, 0], [-10, 170], [-6, 345]], w: 20, B: [[330, 22, 8, 9, 0]], W: [], C: [[[252, -95], [240, -35], [250, 0], [238, 40], [246, 95]], 4.5], T: .5, g: [15, 15, 0, -.8, 1.5], e: [[0, 4], [245, 0], [345, 3]], tip: 'A creek crosses the fairway. Lay up short of it, then you have a clear shot in.' },
  { name: 'High Shelf', par: 3, si: 9, path: [[0, 0], [0, 172]], w: 16, B: [[158, -20, 8, 8, 0], [156, 20, 8, 8, 0]], W: [], T: .7, g: [15, 17, 0, .6, 2.4], e: [[0, 0], [90, 2], [172, 12]], tip: 'It plays uphill, so take an extra club. Below the hole is the best place to putt from.' },
  { name: 'The Serpent', par: 5, si: 1, path: [[0, 0], [10, 190], [70, 330], [50, 528]], w: 20, B: [[205, -28, 9, 13, 0], [345, 30, 9, 13, .2], [512, -23, 8, 10, 0], [516, 24, 7, 8, 0]], W: [[430, -52, 24, 36, .2]], T: .75, g: [16, 14, .4, 1.0, -1.0], e: [[0, 6], [190, 0], [330, 4], [528, 2]], tip: 'The hardest hole. It swings right, then left. Stay on short grass and bogey is a good score.' },
  { name: 'Temptation', par: 4, si: 17, path: [[0, 0], [0, 160], [-34, 318]], w: 20, B: [[200, 27, 8, 11, 0], [300, 20, 7, 8, 0]], W: [[258, -48, 27, 32, .3]], T: .45, g: [16, 13, .3, -1.4, .9], e: [[0, 5], [318, 1]], tip: 'Short but sly. The pond guards the left, so favor the right side.' },
  { name: 'Homeward', par: 4, si: 7, path: [[0, 0], [0, 230], [-20, 410]], w: 22, B: [[238, -29, 9, 13, 0], [392, -23, 8, 10, 0]], W: [[330, 56, 30, 82, .1]], T: .5, g: [16, 15, 0, -1.2, 1.2], e: [[0, 4], [230, 1], [410, 3]], tip: 'Water runs down the right all the way home. Aim left of the flag.' },
  { name: 'Big View', par: 4, si: 10, path: [[0, 0], [6, 210], [0, 385]], w: 23, B: [[222, -30, 9, 12, 0], [368, 23, 8, 9, 0]], W: [], T: .45, g: [16, 15, 0, 1.0, 1.4], e: [[0, 18], [210, 2], [385, 0]], tip: 'Downhill off the tee, so the ball hangs in the air. Enjoy it.' },
  { name: 'Left Turn', par: 4, si: 6, path: [[0, 0], [0, 190], [-75, 360]], w: 19, B: [[200, 27, 9, 14, 0], [342, 22, 7, 9, 0]], W: [], T: .9, g: [14, 15, .4, -.9, 1.5], e: [[0, 1], [190, 4], [360, 2]], tip: 'Bends left through the trees. A straight shot to the corner is all you need.' },
  { name: 'The Island', par: 3, si: 18, path: [[0, 0], [0, 132]], w: 15, B: [[148, 9, 9, 5, 0]], W: [[112, 0, 46, 23, 0], [133, 41, 17, 32, 0], [133, -41, 17, 32, 0]], T: .4, g: [18, 15, 0, 0, 1.2], e: [[0, 5], [132, 1]], tip: 'All carry to a big green. Commit to the club and make your normal swing.' },
  { name: 'Twin Creeks', par: 5, si: 4, path: [[0, 0], [0, 200], [36, 350], [30, 490]], w: 22, B: [[215, -28, 9, 12, 0], [474, -22, 8, 9, 0], [472, 23, 8, 9, 0]], W: [], C: [[[285, -95], [278, -30], [288, 10], [276, 95]], 4], C2: [[[436, -95], [428, 0], [440, 95]], 4], T: .55, g: [15, 15, 0, .8, 1.8], e: [[0, 5], [280, 0], [430, 0], [490, 4]], tip: 'Two creeks to cross. Count the carries and lay up to a distance you like.' },
  { name: 'Cathedral', par: 4, si: 2, path: [[0, 0], [-4, 220], [10, 405]], w: 17, B: [[388, 21, 8, 9, 0]], W: [], T: 1, g: [14, 16, 0, -1.0, 1.0], e: [[0, 2], [220, 0], [405, 6]], tip: 'Tall trees on both sides. Leave the driver in the bag if it has been wandering.' },
  { name: 'Sandbox', par: 4, si: 14, path: [[0, 0], [0, 180], [12, 330]], w: 21, B: [[190, -26, 8, 12, 0], [212, 24, 8, 10, 0], [262, -18, 7, 9, 0], [312, -21, 8, 9, 0], [314, 22, 8, 9, 0], [349, 2, 11, 5, 0]], W: [], T: .4, g: [15, 14, 0, .5, 1.6], e: [[0, 3], [330, 5]], tip: 'Sand everywhere. A hybrid short of the bunkers leaves a simple pitch.' },
  { name: 'Long Iron', par: 3, si: 12, path: [[0, 0], [0, 188]], w: 18, B: [[176, -23, 8, 10, 0], [192, 24, 7, 10, 0]], W: [], T: .7, g: [17, 17, 0, -1.2, 1.4], e: [[0, 4], [188, 2]], tip: 'The longest par 3. Short and straight is fine. Chip on and take your par putt.' },
  { name: 'Lakeshore', par: 4, si: 8, path: [[0, 0], [0, 205], [62, 392]], w: 20, B: [[215, -28, 9, 13, 0], [374, -22, 8, 9, 0]], W: [[285, 58, 32, 58, -.3]], T: .55, g: [15, 15, -.3, 1.3, 1.1], e: [[0, 4], [205, 2], [392, 3]], tip: 'It wraps around the lake. The left side is longer but dry.' },
  { name: 'The Grandstand', par: 5, si: 16, path: [[0, 0], [0, 230], [-30, 400], [0, 540]], w: 23, B: [[245, 31, 10, 14, 0], [420, -30, 9, 12, 0], [526, -24, 8, 10, 0]], W: [[500, 44, 24, 40, 0]], T: .5, g: [18, 15, 0, -1.3, 1.5], e: [[0, 8], [230, 1], [540, 4]], tip: 'Finish with a flourish. Three good shots reach it, and the pond only catches greedy ones.' },
];
HOLES.forEach((h, i) => h.n = i + 1);
export const RANGE = { n: 0, name: 'Driving range', par: 0, path: [[0, 0], [0, 300]], w: 48, B: [], W: [], T: .35, g: [12, 12, 0, 0, 0], e: [[0, 1], [300, 0]], tip: '', range: true };
export const TEES = { forward: { t: 'Forward', f: .74 }, middle: { t: 'Middle', f: .87 }, back: { t: 'Back', f: 1 } };
export const holeYards = (h, tee) => Math.round(pathLen(h.path) * TEES[tee].f);
function pathLen(p) { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; }

export const S = { ROUGH: 0, FAIR: 1, GREEN: 2, FRINGE: 3, SAND: 4, WATER: 5, TEE: 6, OB: 7 };
export const LIE = ['Rough', 'Fairway', 'Green', 'Fringe', 'Bunker', 'Water', 'Tee', 'Out of bounds'];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export function rng(seed) { let s = seed * 9301 + 49297 | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function noise2(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 1013 | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(X, Y) * (1 - a) + h(X + 1, Y) * a) * (1 - b) + (h(X, Y + 1) * (1 - a) + h(X + 1, Y + 1) * a) * b; };
}

/** Everything the physics and the scenery need to know about one hole. */
export class Hole {
  constructor(def, tee = 'forward') {
    this.def = def; const P = def.path.map(([x, f]) => [x, -f]);
    // smooth the path with short samples
    const dense = []; const cr = (a, b, c, d, k) => .5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k);
    for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4); for (let j = 0; j < n; j++) dense.push([cr(a[0], b[0], c[0], d[0], j / n), cr(a[1], b[1], c[1], d[1], j / n)]); }
    dense.push(P[P.length - 1]); let L = 0; this.line = dense.map((p, i) => { if (i) L += Math.hypot(p[0] - dense[i - 1][0], p[1] - dense[i - 1][1]); return { x: p[0], z: p[1], d: L }; }); this.len = L;
    this.d0 = def.range ? 0 : L * (1 - TEES[tee].f);
    const place = ([d, o, a, b, r = 0]) => { const q = this.along(d); return { x: q.x + q.nx * o, z: q.z + q.nz * o, a, b, r: r + Math.atan2(q.tx, -q.tz) }; };
    const E = this.line[this.line.length - 1], [gx, gz, gr, sx, sz] = def.g;
    this.green = { x: E.x, z: E.z, a: gx, b: gz, r: gr, sx: sx / 100, sz: sz / 100 };
    const R = rng(def.n + 7), pa = R() * 6.28, pr = .15 + R() * .4;
    this.pin = { x: E.x + Math.cos(pa) * gx * pr, z: E.z + Math.sin(pa) * gz * pr };
    this.B = def.B.map(place); this.W = def.W.map(place);
    this.C = [def.C, def.C2].filter(Boolean).map(([pts, w]) => ({ w, p: pts.map(([d, o]) => { const q = this.along(d); return [q.x + q.nx * o, q.z + q.nz * o]; }) }));
    this.tee = this.along(this.d0); this.n = noise2(def.n * 31 + 5);
    this.minX = Math.min(...this.line.map(p => p.x)) - 100; this.maxX = Math.max(...this.line.map(p => p.x)) + 100;
    this.minZ = E.z - 95; this.maxZ = 50; for (const p of this.line) this.minZ = Math.min(this.minZ, p.z - 95);
    for (const w of [...this.W, ...this.C]) { const at = w.p ? w.p[w.p.length >> 1] : [w.x, w.z]; w.y = this.elev(this.near(at[0], at[1]).d) - 1.1; }
    this.cell = 2; this.nx = Math.ceil((this.maxX - this.minX) / 2) + 1; this.nz = Math.ceil((this.maxZ - this.minZ) / 2) + 1;
    this.H = new Float32Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.H[j * this.nx + i] = this.rawH(this.minX + i * 2, this.minZ + j * 2);
    this.pin.y = this.h(this.pin.x, this.pin.z); this.plant(R);
  }
  along(d) {
    const L = this.line; let i = 1; while (i < L.length - 1 && L[i].d < d) i++;
    const a = L[i - 1], b = L[i], k = (d - a.d) / (b.d - a.d), m = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / m, tz = (b.z - a.z) / m;
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, tx, tz, nx: -tz, nz: tx };
  }
  near(x, z) { let b = 1e9, q = null; for (const p of this.line) { const e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < b) { b = e; q = p; } } return { d: q.d, o: Math.sqrt(b) }; }
  elev(d) { const e = this.def.e; for (let i = 1; i < e.length; i++) if (d <= e[i][0] || i === e.length - 1) return e[i - 1][1] + (e[i][1] - e[i - 1][1]) * ss(e[i - 1][0], e[i][0], d); return 0; }
  width(d) { return this.def.w * (1 + .14 * Math.sin(d * .031 + this.def.n)) * (.72 + .28 * ss(this.d0 + 30, this.d0 + 130, d)); }
  static ell(q, x, z) { const c = Math.cos(q.r), s = Math.sin(q.r), dx = x - q.x, dz = z - q.z, u = (dx * c + dz * s) / q.a, v = (-dx * s + dz * c) / q.b; return Math.hypot(u, v); }
  creek(c, x, z) { let b = 1e9; for (let i = 1; i < c.p.length; i++) { const [ax, az] = c.p[i - 1], [bx, bz] = c.p[i], dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); b = Math.min(b, Math.hypot(x - ax - dx * k, z - az - dz * k)); } return b / c.w; }
  rawH(x, z) {
    const { d, o } = this.near(x, z), w = this.def.w, n = this.n;
    const far = ss(w, w + 60, o);
    let h = this.elev(d) + (n(x * .018 + 9, z * .018) - .5) * (1.6 + 9 * far) + (n(x * .06, z * .06 + 3) - .5) * (.5 + 1.2 * far) + far * far * 3;
    const T = this.tee, td = Math.hypot(x - T.x, z - T.z); h += (this.elev(this.d0) + .4 - h) * (1 - ss(6, 15, td));
    for (const b of this.B) { const e = Hole.ell(b, x, z); if (e < 1.35) h += e < 1 ? -.9 * (1 - e * e) - .05 : .28 * ss(1.35, 1.1, e) * ss(1, 1.1, e); }
    const G = this.green, ge = Hole.ell(G, x, z), gh = this.elev(this.len) + .5 + (x - G.x) * G.sx + (G.z - z) * G.sz + (n(x * .07 + 40, z * .07) - .5) * .45;
    h += (gh - h) * (1 - ss(1.05, 1.7, ge));
    for (const q of this.W) { const e = Hole.ell(q, x, z); if (e < 1.4) h = e < 1 ? q.y - .1 - 1.6 * (1 - e) : q.y - .1 + (h - q.y + .1) * ss(1, 1.4, e); }
    for (const q of this.C) { const e = this.creek(q, x, z); if (e < 2.6) h = e < 1 ? q.y - .1 - .9 * (1 - e) : q.y - .1 + (h - q.y + .1) * ss(1, 2.6, e); }
    // keep the green itself dry
    if (ge < 1.15) h += (gh - h) * (1 - ss(1, 1.15, ge));
    return h;
  }
  h(x, z) {
    const u = clamp((x - this.minX) / 2, 0, this.nx - 1.001), v = clamp((z - this.minZ) / 2, 0, this.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.H, k = j * this.nx + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + this.nx] * (1 - a) + H[k + this.nx + 1] * a) * b;
  }
  grad(x, z) { const e = .5; return [(this.h(x + e, z) - this.h(x - e, z)) / (2 * e), (this.h(x, z + e) - this.h(x, z - e)) / (2 * e)]; }
  surf(x, z) {
    const ge = Hole.ell(this.green, x, z);
    if (!this.def.range) { if (ge < 1) return S.GREEN; if (ge < 1.14) return S.FRINGE; }
    for (const b of this.B) if (Hole.ell(b, x, z) < 1) return S.SAND;
    for (const w of this.W) if (Hole.ell(w, x, z) < 1) return S.WATER;
    for (const c of this.C) if (this.creek(c, x, z) < 1) return S.WATER;
    const T = this.tee, tx = x - T.x, tz = z - T.z, f = tx * T.tx + tz * T.tz, r = tx * T.nx + tz * T.nz; if (Math.abs(f) < 5 && Math.abs(r) < 4) return S.TEE;
    const { d, o } = this.near(x, z);
    if (o > 88 || z < this.minZ + 8 || z > this.maxZ - 6) return S.OB;
    if (o < this.width(d) && d > this.d0 + (this.def.par === 3 ? this.len - this.d0 - 42 : this.def.range ? 20 : 48)) return S.FAIR;
    return S.ROUGH;
  }
  waterY(x, z) { for (const w of this.W) if (Hole.ell(w, x, z) < 1.25) return w.y; for (const c of this.C) if (this.creek(c, x, z) < 1.6) return c.y; return -999; }
  plant(R) {
    this.trees = []; const T = this.def.T, grid = this.grid = new Map();
    const ok = (x, z, pad) => { const { d, o } = this.near(x, z); if (o < this.width(d) + pad) return false; if (Hole.ell(this.green, x, z) < 1.9) return false; if (Math.hypot(x - this.tee.x, z - this.tee.z) < 14) return false; if (d < this.d0 + 60 && o < 13 + pad) return false; for (const b of this.B) if (Hole.ell(b, x, z) < 1.7) return false; for (const w of this.W) if (Hole.ell(w, x, z) < 1.18) return false; for (const c of this.C) if (this.creek(c, x, z) < 2) return false; return true; };
    const n = Math.round((this.maxX - this.minX) * (this.maxZ - this.minZ) / 150);
    for (let i = 0; i < n; i++) {
      const x = this.minX + 3 + R() * (this.maxX - this.minX - 6), z = this.minZ + 3 + R() * (this.maxZ - this.minZ - 6), o = this.near(x, z).o, grove = this.n(x * .02 + 70, z * .02);
      if (R() > T * (.25 + 1.1 * ss(this.def.w + 6, 75, o)) * (grove > .42 ? 1.25 : .35)) continue;
      if (!ok(x, z, 7)) continue;
      const kind = grove > .55 ? 0 : R() < .7 ? 1 : 2, s = .8 + R() * .6, ht = [15, 11, 13][kind] * s, r = [3.0, 4.2, 2.4][kind] * s;
      const t = { x, z, y: this.h(x, z), kind, s, ht, r, a: R() * 6.28, c: R() }; this.trees.push(t);
      const k = (x / 12 | 0) + ',' + (z / 12 | 0); (grid.get(k) || grid.set(k, []).get(k)).push(t);
    }
  }
  treeNear(x, y, z) {
    const i = x / 12 | 0, j = z / 12 | 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of this.grid.get((i + a) + ',' + (j + b)) || []) {
      const d = Math.hypot(t.x - x, t.z - z), up = y - t.y; if (up > t.ht || up < 0) continue;
      if (d < .45 * t.s) return { t, trunk: true };
      const base = t.kind === 1 ? .32 : .18, k = up / t.ht; if (k < base) continue;
      const rr = t.kind === 0 ? t.r * (1 - (k - base) / (1 - base)) : t.r * Math.sqrt(Math.max(0, 1 - ((k - .66) / .36) ** 2)); if (d < rr * .85) return { t };
    }
    return null;
  }
}
