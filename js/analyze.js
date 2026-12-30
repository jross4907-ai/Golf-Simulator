// Swing analysis. Pure functions: frames in, phases, measurements and coaching out.
// Everything is worked out as a right-hander. Left-handed swings are mirrored first.
import { FAULTS } from './faults.js';

const SWAP = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const wmid = (a, b) => { const u = a[2] + .02, v = b[2] + .02; return [(a[0] * u + b[0] * v) / (u + v), (a[1] * u + b[1] * v) / (u + v)]; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const median = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] ?? 0; };
const ang2 = (a, b, c) => { const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]]; return Math.acos(clamp((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1), -1, 1)) * 57.2958; };

function canonical(f, left) {
  if (!left) return f.p;
  const p = f.p.map(q => [f.a - q[0], q[1], q[2]]);
  for (const [i, j] of SWAP) [p[i], p[j]] = [p[j], p[i]];
  return p;
}
function smooth(a, k = 1) {
  const g = k === 1 ? [.25, .5, .25] : [.1, .2, .4, .2, .1], r = g.length >> 1;
  return a.map((_, i) => { let s = 0, w = 0; for (let j = -r; j <= r; j++) { const q = a[i + j]; if (q !== undefined) { s += q * g[j + r]; w += g[j + r]; } } return s / w; });
}

/** Per-frame body points, in units of picture height. */
export function track(frames, left) {
  const P = frames.map(f => canonical(f, left));
  const col = fn => { const xy = P.map(fn); const x = smooth(xy.map(q => q[0])), y = smooth(xy.map(q => q[1])); return x.map((v, i) => [v, y[i]]); };
  const T = frames.map(f => f.t / 1000);
  const hands = col(p => wmid(p[15], p[16]));
  const speed = hands.map((h, i) => { const a = Math.max(0, i - 1), b = Math.min(hands.length - 1, i + 1); return b > a ? dist(hands[a], hands[b]) / Math.max(.001, T[b] - T[a]) : 0; });
  return { P, T, hands, speed, sh: col(p => mid(p[11], p[12])), hip: col(p => mid(p[23], p[24])), head: col(p => wmid(p[7], p[8])),
    ank: P.map(p => mid(p[27], p[28])), aspect: frames[0]?.a };
}

/** Which way is the camera looking? Shoulders look wide from the front and narrow from behind. */
export function guessView(p) {
  const w = Math.abs(p[11][0] - p[12][0]), h = Math.abs(p[23][0] - p[24][0]), t = dist(mid(p[11], p[12]), mid(p[23], p[24]));
  return (w + h) / t > .75 ? 'face' : 'dtl';
}

/** Find address, start, top, impact and finish from the path of the hands. Returns null when it is not a swing. */
export function findPhases(D) {
  const n = D.T.length; if (n < 10) return null;
  const B = median(D.head.map((h, i) => Math.abs(D.ank[i][1] - h[1])));
  const y = D.hands.map(h => -h[1]), v = smooth(D.speed);
  const pre = [], post = [];
  let m = -9; for (let i = 0; i < n; i++) pre[i] = m = Math.max(m, y[i]);
  m = -9; for (let i = n - 1; i >= 0; i--) post[i] = m = Math.max(m, y[i]);
  let imp = -1, best = 0, prom = 0;
  for (let i = 2; i < n - 2; i++) {
    if (y[i] > y[i - 1] || y[i] > y[i + 1]) continue;
    const pr = Math.min(pre[i], post[i]) - y[i]; if (pr < .12 * B) continue;
    let vs = 0; for (let j = Math.max(0, i - 5); j <= Math.min(n - 1, i + 5); j++) vs = Math.max(vs, v[j]);
    if (pr * vs > best) { best = pr * vs; imp = i; prom = pr; }
  }
  let stopped = false;
  if (imp < 0) {                                                               // hands came down fast and never went up again
    for (let i = 3; i < n; i++) { const d = pre[i] - y[i]; if (d > prom) { prom = d; imp = i; } }
    let vs = 0; for (let i = Math.max(0, imp - 12); i <= imp && imp > 0; i++) vs = Math.max(vs, v[i]);
    if (imp < 0 || prom < .22 * B || vs < 1.3 * B) return null;
    while (imp > 2 && y[imp - 1] - y[imp] < .01 * B) imp--;
    stopped = true;
  }
  let M = -9, top = imp;
  for (let i = imp; i >= 0; i--) { if (y[i] > M) { M = y[i]; top = i; } if (y[i] < M - .55 * prom && M - y[imp] > .6 * prom) break; }
  for (let i = top; i < imp; i++) if (y[i] > M - .012 * B) top = i;             // last still moment before the downswing
  let lo = top; for (let i = top; i >= 0; i--) { if (y[i] < y[lo]) lo = i; if (y[i] > y[lo] + .15 * B) break; }
  let bp = 0; for (let i = lo; i <= top; i++) bp = Math.max(bp, v[i]);
  let start = lo; for (let i = top; i >= 0; i--) { if (v[i] < .12 * bp && y[i] < y[lo] + .1 * B) { start = i; break; } start = i; if (i <= lo - 12) { start = lo; break; } }
  let addr = start; while (addr > 0 && start - addr < 4 && v[addr - 1] < .2 * bp) addr--;
  let fin = imp, F = -9; const down = Math.max(.12, D.T[imp] - D.T[top]);
  for (let i = imp; i < n && D.T[i] - D.T[imp] < Math.max(1.4, 4 * down); i++) if (y[i] > F) { F = y[i]; fin = i; }
  // from the front, impact is where the hands pass back over their starting spot
  return { stopped, B, addr, start, top, imp, fin, hTop: (M - y[addr]) / B, hFin: (F - y[addr]) / B };
}

const at = (D, i) => ({ p: D.P[i], sh: D.sh[i], hip: D.hip[i], head: D.head[i], hands: D.hands[i] });
const tiltOf = q => Math.atan2(q.sh[0] - q.hip[0], q.hip[1] - q.sh[1]) * 57.2958;

/**
 * Analyze one swing.
 * opts: {left, view:'face'|'dtl'|'auto', heightIn, driver}
 */
export function analyze(frames, opts = {}) {
  const D = track(frames, opts.left), ph = findPhases(D);
  if (!ph) return { ok: false, reason: 'I could not find a full swing in that. Make sure your whole body and hands stay in the picture from start to finish.' };
  const view = opts.view === 'face' || opts.view === 'dtl' ? opts.view : guessView(D.P[ph.addr]);
  if (view === 'face') {                                                       // refine impact by hand position
    const ax = D.hands[ph.addr][0]; let b = ph.imp, bd = 9;
    for (let i = ph.top + 1; i < ph.fin; i++) { if (D.hands[i][1] < D.hands[ph.imp][1] - .1 * ph.B) continue; const d = Math.abs(D.hands[i][0] - ax - .02 * ph.B); if (d < bd) { bd = d; b = i; } }
    ph.imp = b;
  }
  const side = view === 'face' ? D.hip[ph.top][0] - D.hands[ph.top][0] : D.hands[ph.addr][0] - D.hip[ph.addr][0];
  if (side < -.02 * ph.B && !opts.flipped) {                                   // mirrored video, or the other hand
    const r = analyze(frames, { ...opts, left: !opts.left, view, flipped: true });
    if (r.ok) r.warn.push(opts.left ? 'This looked like a right-handed swing, or a mirrored video, so I read it that way.' : 'This looked like a left-handed swing, or a mirrored video, so I read it that way.');
    return r;
  }
  const vis = median(frames.slice(ph.addr, ph.fin + 1).map(f => (f.p[11][2] + f.p[12][2] + f.p[23][2] + f.p[24][2] + f.p[27][2] + f.p[28][2]) / 6));
  const inch = (opts.heightIn || 69) * .8 / ph.B, A = at(D, ph.addr), Tq = at(D, ph.top), I = at(D, ph.imp), Fq = at(D, ph.fin);
  const m = {}, found = [], good = [];
  const back = D.T[ph.top] - D.T[ph.start], down = D.T[ph.imp] - D.T[ph.top];
  // between frames, time is only known to one frame, so short downswings get a softer verdict
  const dt = median(D.T.slice(1).map((t, i) => t - D.T[i])), slack = dt / Math.max(down, dt);
  m.back = back; m.down = down; m.tempo = back / Math.max(down, dt);
  let pk = 0; for (let i = ph.top; i <= Math.min(ph.imp + 1, D.T.length - 1); i++) pk = Math.max(pk, D.speed[i]);
  m.hand = pk * inch * .0568;                                                 // mph
  m.slowmo = down > .75;
  const hit = (id, seen, bad, saw) => { const s = clamp((seen) / bad); if (s > 0) found.push({ id, s: .35 + .65 * s, saw }); };
  const say = n => `about ${Math.max(1, Math.round(Math.abs(n)))} inch${Math.round(Math.abs(n)) > 1 ? 'es' : ''}`;

  // Tempo
  const lo = 2.25 - .6 * slack, hi = 4.8 + 2 * slack;
  if (m.tempo < lo) hit('quick', lo - m.tempo, 1, `Your backswing took ${m.tempo.toFixed(1)} times as long as your downswing. The aim is about 3.`);
  else if (m.tempo > hi) hit('slow', m.tempo - hi, 3, `Your backswing took ${m.tempo.toFixed(1)} times as long as your downswing. The aim is about 3.`);
  else good.push(`Good rhythm. Your backswing took ${m.tempo.toFixed(1)} times as long as your downswing.`);

  // Head height
  m.headUp = (A.head[1] - I.head[1]) * inch;
  if (m.headUp > 2.5) hit('head_up', m.headUp - 2, 3.5, `Your head came up ${say(m.headUp)} by the time you reached the ball.`);
  else if (m.headUp < -3.5) hit('head_drop', -m.headUp - 3, 4, `Your head dropped ${say(m.headUp)} by the time you reached the ball.`);
  else good.push('Your head stayed at a steady height through the hit.');

  if (view === 'face') {
    const sw = Math.abs(A.p[11][0] - A.p[12][0]) || .1;
    m.stance = Math.abs(A.p[27][0] - A.p[28][0]) / sw;
    const wide = opts.driver ? 2.15 : 1.9;
    if (m.stance < .95) hit('stance_narrow', .95 - m.stance, .4, `Your feet were ${Math.round(m.stance * 100)} percent of your shoulder width.`);
    else if (m.stance > wide) hit('stance_wide', m.stance - wide, .6, `Your feet were ${m.stance.toFixed(1)} times your shoulder width.`);
    else good.push('Your stance width gives you a solid base.');
    m.hipBack = (A.hip[0] - Tq.hip[0]) * inch;                                 // + is away from the target
    if (m.hipBack > 3) hit('sway', m.hipBack - 2.5, 4, `Your hips slid ${say(m.hipBack)} away from the target.`);
    else good.push('Your hips turned instead of sliding.');
    m.headBack = (A.head[0] - Tq.head[0]) * inch;
    if (m.headBack > 4) hit('head_side', m.headBack - 3.5, 4, `Your head moved ${say(m.headBack)} away from the target.`);
    m.lean = ((Tq.sh[0] - Tq.hip[0]) - (A.sh[0] - A.hip[0])) * inch;
    if (m.lean > 2.5) hit('reverse', m.lean - 2, 4, `At the top your chest leaned ${say(m.lean)} toward the target compared with your start.`);
    const full = ph.hTop > .45;
    if (full) {
      m.turn = Math.abs(Tq.p[11][0] - Tq.p[12][0]) / sw;
      if (m.turn > .82) hit('small_turn', m.turn - .8, .2, 'Your shoulders still faced the camera at the top.');
      m.arm = ang2(Tq.p[11], Tq.p[13], Tq.p[15]);
      if (m.arm < 125 && Tq.p[13][2] > .5) hit('bent_arm', 130 - m.arm, 45, `Your lead elbow was bent to about ${Math.round(m.arm / 5) * 5} degrees at the top. Straight is 180.`);
    }
    m.hipThru = (I.hip[0] - A.hip[0]) * inch;
    const la = A.p[27][0], ta = A.p[28][0]; m.finishWt = (Fq.hip[0] - ta) / ((la - ta) || .1);
    if (full && (m.hipThru < -.5 || m.finishWt < .58)) hit('hang_back', Math.max(-.5 - m.hipThru, (.62 - m.finishWt) * 8, .3), 3, m.finishWt < .58 ? 'At the finish your hips were still over the middle or back of your stance.' : 'Your hips were behind where they started when you hit the ball.');
    else if (full) good.push('You moved your weight onto your front foot.');
    let t = ph.imp; while (t < ph.fin && D.hands[t][1] > D.hip[t][1] - .02 * ph.B) t++;
    ph.thru = t; const Q = D.P[t]; m.elbow = ang2(Q[11], Q[13], Q[15]);
    if (full && m.elbow < 125 && Q[13][2] > .5 && Q[15][2] > .5) hit('chicken', 130 - m.elbow, 45, 'Your lead elbow folded soon after the hit.');
  } else {
    m.tilt = tiltOf(A);
    if (m.tilt < 22) hit('tilt_more', 24 - m.tilt, 12, `You were leaning forward about ${Math.round(m.tilt)} degrees. Aim for 30 to 40.`);
    else if (m.tilt > 48) hit('tilt_less', m.tilt - 46, 12, `You were leaning forward about ${Math.round(m.tilt)} degrees. Aim for 30 to 40.`);
    else good.push(`Good posture at the start, with about ${Math.round(m.tilt)} degrees of forward lean.`);
    const near = A.p[26][2] > A.p[25][2] ? [24, 26, 28] : [23, 25, 27];
    m.knee = ang2(A.p[near[0]], A.p[near[1]], A.p[near[2]]);
    if (m.knee > 171) hit('knees_straight', m.knee - 170, 6, 'Your legs were almost straight at the start.');
    else if (m.knee < 138) hit('knees_bent', 140 - m.knee, 20, `Your knees were bent to about ${Math.round(m.knee / 5) * 5} degrees. Aim for 150 to 165.`);
    m.reach = Math.atan2(A.hands[0] - A.sh[0], A.hands[1] - A.sh[1]) * 57.2958;
    if (m.reach > 30) hit('reaching', m.reach - 28, 14, 'Your arms were stretched out in front of you instead of hanging down.');
    m.hipsIn = (I.hip[0] - A.hip[0]) * inch;
    if (m.hipsIn > 3) hit('hips_in', m.hipsIn - 2.5, 3.5, `Your hips moved ${say(m.hipsIn)} toward the ball before you hit it.`);
    else good.push('Your hips kept their distance from the ball.');
    m.spine = m.tilt - tiltOf(I);
    if (m.spine > 14) hit('spine_loss', m.spine - 12, 12, `You straightened up about ${Math.round(m.spine)} degrees between the start and the hit.`);
    // compare hand paths at matching heights: outside on the way down means over the top
    const ys = [.2, .3, .4, .5].map(k => A.hands[1] - k * ph.B).filter(yy => yy > Tq.hands[1] + .05 * ph.B), diffs = [];
    const cross = (i0, i1, yy) => { for (let i = i0; i < i1; i++) { const a = D.hands[i], b = D.hands[i + 1]; if ((a[1] - yy) * (b[1] - yy) <= 0 && a[1] !== b[1]) return a[0] + (b[0] - a[0]) * (yy - a[1]) / (b[1] - a[1]); } return null; };
    for (const yy of ys) { const u = cross(ph.start, ph.top, yy), d = cross(ph.top, ph.imp, yy); if (u != null && d != null) diffs.push((d - u) * inch); }
    if (diffs.length) {
      m.path = diffs.reduce((a, b) => a + b) / diffs.length;
      if (m.path > 3) hit('over_top', m.path - 2, 5, `Your hands came down ${say(m.path)} further out than they went up.`);
      else good.push('Your hands dropped down on a good path, not over the top.');
    }
  }

  // Finish
  const after = D.hip.slice(ph.fin, ph.fin + Math.max(3, Math.round(.6 / dt)));
  if (ph.stopped || ph.hTop > .4 && ph.hFin < .5 * ph.hTop) hit('short_finish', ph.stopped ? .2 : .55 * ph.hTop - ph.hFin, .3, 'Your hands stopped low after the hit.');
  else if (after.length > 4) {
    const xs = after.map(q => q[0]); m.wobble = (Math.max(...xs) - Math.min(...xs)) * inch;
    if (m.wobble > 5 && !m.slowmo) hit('finish', m.wobble - 4, 5, `Your hips moved another ${say(m.wobble)} after you finished.`);
    else good.push('You held a balanced finish.');
  }

  for (const f of found) Object.assign(f, { t: FAULTS[f.id].t, phase: FAULTS[f.id].phase, cost: f.s * FAULTS[f.id].w });
  found.sort((a, b) => b.cost - a.cost);
  const score = Math.round(clamp(100 - found.reduce((s, f) => s + f.cost, 0) * 1.4, 20, 100));
  const warn = [];
  if (vis < .55) warn.push('I could not see all of you clearly, so take this one with a pinch of salt. More light and a plain background help.');
  if (dt > .055) warn.push('Your camera was running slowly, so the fast part of the swing is a rough estimate. Closing other apps or using a phone slow-motion video helps.');
  return { ok: true, view, left: !!opts.left, score, faults: found, good, m, ph, warn, vis, inch, aspect: D.aspect };
}

/** Turn an analyzed swing into what the simulated ball does. ref is the player's own full-swing hand speed. */
export function swingEffects(r, ref) {
  const e = { power: clamp(r.m.hand / Math.max(4, ref), .12, 1.12), curve: 0, push: 0, thin: 0, fat: 0, spread: .12 };
  for (const f of r.faults) {
    const x = FAULTS[f.id].effect;
    e.power += (x.power || 0) * f.s; e.curve += (x.curve || 0) * f.s; e.push += ((x.push || 0) - (x.pull || 0)) * f.s;
    e.thin += (x.thin || 0) * f.s; e.fat += (x.fat || 0) * f.s; e.spread += (x.spread || 0) * f.s;
  }
  e.power = clamp(e.power, .1, 1.12);
  return e;
}
