// A jointed 3D golfer. Used by the lessons, the swing review and the course.
// Axes: +x is the target, +y is up, +z is from the golfer toward the ball. Metres. Right-handed, mirrored for lefties.
import * as THREE from '../vendor/three.module.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
const lerp = (a, b, k) => a + (b - a) * k;

// Keyframes: t seconds, p pelvis, py pelvis turn, cy chest turn, b forward bend, s side tilt away from target,
// h hands, c club direction, lift trail heel, ho head turn toward target
const FULL = [
  { t: 0,    p: [0, 0.93, -.13],    py: 0,   cy: 0,    b: 37, s: 3,  h: [.03, .725, .32],  c: [-.03, -.80, .60], lift: 0, ho: 0 },
  { t: .28,  p: [-.01, 0.93, -.13], py: 12,  cy: 36,   b: 37, s: 2,  h: [-.36, .84, .30], c: [-1, .02, .10],    lift: 0, ho: 0 },
  { t: .55,  p: [-.015, 0.93, -.13], py: 28, cy: 66,   b: 36, s: 1,  h: [-.54, 1.14, .12], c: [-.18, .95, -.25], lift: 0, ho: 0 },
  { t: .90,  p: [-.015, 0.93, -.13], py: 44, cy: 92,   b: 35, s: 1,  h: [-.36, 1.56, -.12], c: [.93, .10, -.10], lift: 0, ho: 0 },
  { t: 1.02, p: [.03, 0.92, -.13],  py: 26,  cy: 74,   b: 36, s: 3,  h: [-.50, 1.27, -.02], c: [.05, .93, -.40], lift: 0, ho: 0 },
  { t: 1.12, p: [.07, 0.93, -.13],  py: 0,   cy: 36,   b: 36, s: 7,  h: [-.24, .90, .22], c: [-.97, .22, -.10],  lift: .15, ho: 0 },
  { t: 1.20, p: [.10, 0.94, -.13],  py: -34, cy: -8,   b: 34, s: 11, h: [.10, .755, .31],  c: [-.13, -.80, .58], lift: .35, ho: 0 },
  { t: 1.29, p: [.12, 0.95, -.12],  py: -52, cy: -42,  b: 31, s: 13, h: [.44, .95, .28],  c: [.97, -.10, .16],  lift: .55, ho: -12 },
  { t: 1.42, p: [.15, 0.97, -.10],  py: -70, cy: -78,  b: 22, s: 11, h: [.47, 1.36, .02], c: [.25, .93, -.25],  lift: .8, ho: -45 },
  { t: 1.80, p: [.18, 0.98, -.07],  py: -88, cy: -112, b: 8,  s: 5,  h: [.20, 1.62, -.22], c: [-.78, -.22, -.58], lift: 1, ho: -80 },
];
const PUTT = [
  { t: 0,   h: [.02, .74, .30], cy: 0 }, { t: .55, h: [-.13, .765, .29], cy: 8 }, { t: .85, h: [.02, .74, .30], cy: 0 }, { t: 1.25, h: [.19, .77, .28], cy: -10 },
].map(k => ({ p: [0, 0.93, -.13], py: 0, b: 42, s: 1, lift: 0, ho: 0, c: [k.h[0] * 1.4 - .03, -.86, .5], ...k }));
const CHIP = [
  { t: 0, p: [.05, 0.93, -.13], py: 0, cy: 0, b: 38, s: -2, h: [.09, .735, .30], c: [-.12, -.82, .55], lift: 0, ho: 0 },
  { t: .5, p: [.05, 0.93, -.13], py: 6, cy: 24, b: 38, s: -2, h: [-.24, .80, .30], c: [-.86, -.42, .24], lift: 0, ho: 0 },
  { t: .8, p: [.06, 0.93, -.13], py: -6, cy: -2, b: 38, s: -1, h: [.11, .74, .30], c: [-.13, -.82, .55], lift: .05, ho: 0 },
  { t: 1.2, p: [.07, 0.94, -.13], py: -20, cy: -32, b: 36, s: 0, h: [.36, .86, .29], c: [.72, -.60, .33], lift: .2, ho: -14 },
];
export const SWINGS = {
  full: { keys: FULL, top: .90, impact: 1.20, end: 1.80 }, putt: { keys: PUTT, top: .55, impact: .85, end: 1.25 }, chip: { keys: CHIP, top: .5, impact: .8, end: 1.2 },
};
/** Named moments, for lesson illustrations. */
export const MOMENTS = { address: 0, takeaway: .28, half: .55, top: .90, down: 1.02, delivery: 1.12, impact: 1.20, release: 1.29, through: 1.42, finish: 1.80 };

function cr(a, b, c, d, k) { return .5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k); }
export function sample(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const K = j => keys[Math.min(keys.length - 1, Math.max(0, j))], a = K(i - 1), b = K(i), c = K(i + 1), d = K(i + 2);
  const k = Math.min(1, Math.max(0, (t - b.t) / (c.t - b.t))), o = {};
  for (const f of ['p', 'h', 'c']) o[f] = b[f].map((_, j) => f === 'c' ? lerp(b[f][j], c[f][j], k) : cr(a[f][j], b[f][j], c[f][j], d[f][j], k));
  for (const f of ['py', 'cy', 'b', 's', 'lift', 'ho']) o[f] = cr(a[f], b[f], c[f], d[f], k);
  return o;
}

function ik(a, target, l1, l2, pole) {
  const d = target.clone().sub(a); let L = d.length(); const n = d.clone().normalize();
  L = Math.min(L, (l1 + l2) * .999); const end = a.clone().addScaledVector(n, L);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const q = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
  return { joint: a.clone().addScaledVector(n, x).addScaledVector(q, h), end };
}

/** Key parameters to joint positions. */
export function joints(o, stance = .21) {
  const P = V(...o.p), b = o.b * D, s = o.s * D;
  const S = V(-Math.sin(s), Math.cos(b) * Math.cos(s), Math.sin(b) * Math.cos(s)).normalize();
  const base = V(1, 0, 0).addScaledVector(S, -S.x).normalize();
  const Lc = base.clone().applyAxisAngle(S, -o.cy * D), Lp = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), -o.py * D);
  const neck = P.clone().addScaledVector(S, .50), chest = neck.clone().addScaledVector(S, -.06);
  const J = { P, S, Lc, Lp, neck, chest };
  J.sL = chest.clone().addScaledVector(Lc, .185); J.sR = chest.clone().addScaledVector(Lc, -.185);
  J.hL = P.clone().addScaledVector(Lp, .105).add(V(0, -.05, 0)); J.hR = P.clone().addScaledVector(Lp, -.105).add(V(0, -.05, 0));
  J.aL = V(stance, .09, 0); J.aR = V(-stance + .05 * o.lift, .09 + .13 * o.lift, .05 * o.lift);
  J.tL = V(stance + .06, .035, .17); J.tR = V(-stance - .03 + .07 * o.lift, .035, .17);
  J.kL = ik(J.hL, J.aL, .42, .42, V(.18, 0, 1)).joint; J.kR = ik(J.hR, J.aR, .42, .42, V(-.18 + .9 * Math.max(0, o.lift), 0, 1)).joint;
  const C = V(...o.c).normalize(), H = V(...o.h);
  const grip = H.clone(), wl = H.clone().addScaledVector(C, -.045), wr = H.clone().addScaledVector(C, .045);
  const down = V(0, -1, 0);
  const A = ik(J.sL, wl, .29, .30, down.clone().addScaledVector(Lc, .5)), B = ik(J.sR, wr, .29, .30, down.clone().addScaledVector(Lc, -.45));
  J.eL = A.joint; J.eR = B.joint; J.wL = A.end; J.wR = B.end; J.C = C;
  J.grip = grip.lerp(A.end.clone().addScaledVector(C, .045), .5);
  J.head = neck.clone().addScaledVector(S, .11).add(V(0, .075, .035)); J.ho = o.ho;
  return J;
}

/** Fake tracker output for the same body, so the analyzer can be tested against known faults. */
export function landmarks(J, view, t) {
  const f = J.head.clone().add(V(0, 0, .09)), ear = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), -J.ho * D).multiplyScalar(.075);
  const pts = Array(33).fill(null).map(() => f);
  Object.assign(pts, { 7: J.head.clone().add(ear), 8: J.head.clone().sub(ear), 11: J.sL, 12: J.sR, 13: J.eL, 14: J.eR, 15: J.wL, 16: J.wR, 23: J.hL, 24: J.hR, 25: J.kL, 26: J.kR, 27: J.aL, 28: J.aR, 29: J.aL, 30: J.aR, 31: J.tL, 32: J.tR });
  const a = .75, z = 2.3;
  const p = pts.map(q => view === 'face' ? [a / 2 + q.x / z, .9 - q.y / z, .95] : [a / 2 + (q.z - .1) / z, .9 - q.y / z, .95]);
  return { t, a, p, w: pts.map(q => [q.x, -q.y, q.z]) };
}

const CLUBS = {
  wood: { len: 1.04, head: [.055, .035, .05] }, iron: { len: .88, head: [.038, .028, .012] }, putter: { len: .82, head: [.055, .014, .018] },
};

export class Golfer extends THREE.Group {
  constructor({ shirt = 0xf4f1e6, trousers = 0x27364d, cap = 0xd8362a, skin = 0xc98f68, left = false } = {}) {
    super();
    const M = (c, r = .8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const mS = M(shirt), mT = M(trousers), mC = M(cap), mK = M(skin), mW = M(0xf7f7f2), mB = M(0x20201e), mSt = M(0xb9c0c4, .35, .7);
    const body = this.body = new THREE.Group(); this.add(body); body.scale.x = left ? -1 : 1;
    const add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; body.add(o); return o; };
    const cone = (r1, r2, len, m) => { const g = new THREE.CylinderGeometry(r2, r1, len, 14, 1), o = add(g, m); o.userData.len = len; for (const [y, r] of [[-len / 2, r1], [len / 2, r2]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); s.position.y = y; s.castShadow = true; o.add(s); } return o; };
    const ball = (x, y, z, m, seg = 20) => { const o = add(new THREE.SphereGeometry(1, seg, 14), m); o.scale.set(x, y, z); return o; };
    this.o = {
      thL: cone(.082, .062, .42, mT), thR: cone(.082, .062, .42, mT), shL: cone(.062, .046, .42, mT), shR: cone(.062, .046, .42, mT),
      uaL: cone(.056, .043, .29, mS), uaR: cone(.056, .043, .29, mS), faL: cone(.040, .030, .30, mK), faR: cone(.040, .030, .30, mK),
      pel: ball(.165, .115, .125, mT), belt: ball(.158, .03, .118, mB), bel: ball(.152, .19, .112, mS), che: ball(.195, .20, .125, mS), col: ball(.085, .05, .075, mS),
      nek: cone(.05, .047, .12, mK), head: ball(.083, .108, .096, mK), cap: ball(.090, .062, .104, mC), brim: ball(.066, .010, .075, mC),
      haL: ball(.042, .048, .042, mW), haR: ball(.042, .048, .042, mK), ftL: ball(.048, .042, .135, mW), ftR: ball(.048, .042, .135, mW),
    };
    this.club = new THREE.Group(); body.add(this.club);
    this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(.006, .0075, 1, 8), mSt); this.gripM = new THREE.Mesh(new THREE.CylinderGeometry(.013, .011, .25, 10), mB);
    this.headM = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mB); this.headI = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mSt);
    for (const q of [this.shaft, this.gripM, this.headM, this.headI]) { q.castShadow = true; this.club.add(q); }
    this.setClub('iron'); this.setSwing('full', 0);
  }
  setClub(kind) {
    const c = CLUBS[kind], L = c.len; this.shaft.scale.y = L; this.shaft.position.y = L / 2 - .1; this.gripM.position.y = .02;
    this.headM.visible = kind === 'wood'; this.headI.visible = kind !== 'wood'; const h = this.headM.visible ? this.headM : this.headI;
    h.scale.set(...c.head); h.position.set(-.02, L - .1, .0);
  }
  setSwing(kind, t) { this.kind = kind; this.setPose(sample(SWINGS[kind].keys, t)); }
  setPose(o) {
    const J = this.J = joints(o), q = this.o, up = V(0, 1, 0);
    const limb = (m, a, b) => { const d = b.clone().sub(a), L = d.length(); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.scale.y = L / m.userData.len; };
    limb(q.thL, J.hL, J.kL); limb(q.thR, J.hR, J.kR); limb(q.shL, J.kL, J.aL); limb(q.shR, J.kR, J.aR);
    limb(q.uaL, J.sL, J.eL); limb(q.uaR, J.sR, J.eR); limb(q.faL, J.eL, J.wL); limb(q.faR, J.eR, J.wR);
    const frame = (m, pos, X, Y) => { const Z = X.clone().cross(Y).normalize(), x = Y.clone().cross(Z).normalize(); m.position.copy(pos); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, Y, Z)); };
    const Lm = J.Lp.clone().lerp(J.Lc, .5).normalize(), at = k => J.P.clone().addScaledVector(J.S, k);
    const pu = V(0, 1, 0).lerp(J.S, .5).normalize();
    frame(q.pel, J.P.clone(), J.Lp, pu); frame(q.belt, J.P.clone().addScaledVector(pu, .075), J.Lp, pu); frame(q.bel, at(.21), Lm, J.S); frame(q.che, at(.35), J.Lc, J.S); frame(q.col, at(.49), J.Lc, J.S);
    limb(q.nek, J.neck.clone().addScaledVector(J.S, -.02), J.head.clone().add(V(0, -.05, -.02)));
    const hx = V(1, 0, 0).applyAxisAngle(up, -J.ho * D), look = V(0, .82, .57 * (1 - Math.min(1, Math.abs(J.ho) / 90)));
    const hy = look.addScaledVector(hx, -look.dot(hx)).normalize();
    frame(q.head, J.head, hx, hy); const F = hx.clone().cross(hy).normalize();
    frame(q.cap, J.head.clone().addScaledVector(hy, .055).addScaledVector(F, -.004), hx, hy); frame(q.brim, J.head.clone().addScaledVector(hy, .048).addScaledVector(F, .115), hx, hy);
    q.haL.position.copy(J.grip).addScaledVector(J.C, -.03); q.haR.position.copy(J.grip).addScaledVector(J.C, .045);
    for (const [m, a, t] of [[q.ftL, J.aL, J.tL], [q.ftR, J.aR, J.tR]]) { const d = t.clone().sub(a); m.position.copy(a).addScaledVector(d, .42); m.position.y -= .02; m.lookAt(0, 0, 0); m.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize()); }
    this.club.position.copy(J.grip); this.club.quaternion.setFromUnitVectors(up, J.C);
  }
}

/** A small stage that shows the golfer from the front or from behind the line. */
export class Stage {
  constructor(canvas, { left = false } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); this.r.setPixelRatio(Math.min(2, devicePixelRatio)); this.r.shadowMap.enabled = true;
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .1, 30); this.left = left;
    this.s.add(new THREE.HemisphereLight(0xeaf4ff, 0x4d7a45, 1.7));
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.4); sun.position.set(2.5, 4, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.4, bottom: -1 }); this.s.add(sun);
    const mat = new THREE.Mesh(new THREE.CircleGeometry(1.45, 48), new THREE.MeshStandardMaterial({ color: 0x4d9150, roughness: 1 })); mat.rotation.x = -Math.PI / 2; mat.position.z = .25; mat.receiveShadow = true; this.s.add(mat);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(.028, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff })); this.ball.castShadow = true; this.s.add(this.ball);
    this.g = new Golfer({ left }); this.s.add(this.g); this.view = 'face'; this.kind = 'full'; this.t = 0; this.playing = false; this.speed = .5;
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(canvas); this.set({});
  }
  set({ view = this.view, kind = this.kind, t = this.t, club, range }) {
    this.view = view; this.kind = kind; this.t = t; if (range !== undefined) this.range = range;
    this.g.setClub(club || (kind === 'putt' ? 'putter' : 'iron')); this.ball.position.set((this.left ? -1 : 1) * 0, .03, kind === 'putt' ? .72 : .84); this.draw();
  }
  play(on = !this.playing) {
    this.playing = on; cancelAnimationFrame(this.raf); if (!on) return; let last = performance.now();
    const [a, b] = this.range || [0, SWINGS[this.kind].end]; if (this.t >= b || this.t < a) this.t = a; let hold = 0;
    const step = n => { const dt = (n - last) / 1000 * this.speed; last = n; if (this.t < b) this.t = Math.min(b, this.t + dt); else if ((hold += dt) > .5) { hold = 0; this.t = a; } this.draw(); this.onTick?.(this.t); if (this.playing) this.raf = requestAnimationFrame(step); };
    this.raf = requestAnimationFrame(step);
  }
  draw() {
    const c = this.r.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
    if (c.width !== Math.round(w * this.r.getPixelRatio()) || c.height !== Math.round(h * this.r.getPixelRatio())) this.r.setSize(w, h, false);
    const k = this.left ? -1 : 1, asp = w / h, dist = asp < .85 ? 4.6 * .85 / asp : 4.6; this.cam.aspect = asp;
    if (this.view === 'face') this.cam.position.set(0, 1.15, dist + .3); else this.cam.position.set(-dist * k, 1.2, .25);
    this.cam.lookAt(this.view === 'face' ? 0 : 0, .98, this.view === 'face' ? 0 : .2); this.cam.updateProjectionMatrix();
    this.g.setSwing(this.kind, this.t); this.ball.visible = this.t < SWINGS[this.kind].impact + .01; this.r.render(this.s, this.cam);
  }
  dispose() { this.play(false); this.ro.disconnect(); this.r.dispose(); this.r.forceContextLoss?.(); }
}
