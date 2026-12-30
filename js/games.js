// Drill games: what each fault is practised with, how a rep is measured live, and what is drawn over the picture.
import { track, guessView } from './analyze.js';
import { framing } from './capture.js';

const deg = 57.2958, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const elbow = (a, b, c) => { const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]]; return Math.acos(clamp((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1), -1, 1)) * deg; };
const wide = q => Math.abs(q.p[11][0] - q.p[12][0]) || .1;
const lean = q => Math.atan2(q.sh[0] - q.hip[0], q.hip[1] - q.sh[1]) * deg;
const stance = q => Math.abs(q.p[27][0] - q.p[28][0]) / wide(q);
const knee = q => { const n = q.p[26][2] > q.p[25][2] ? [24, 26, 28] : [23, 25, 27]; return elbow(q.p[n[0]], q.p[n[1]], q.p[n[2]]); };
const TURN = ['Stand as if the ball is there, hands together. A towel or a club is fine.', 'Swing slowly back until your hands are at shoulder height.'];

/**
 * kind 'turn':  slow backswings. read() is checked all the way back. lim is [easier, normal, harder].
 * kind 'swing': whole swings, judged by the same analysis as the Swing page.
 * kind 'setup': build the position from scratch. lim is [[low, high], ...].
 */
export const GAMES = {
  sway: { kind: 'turn', t: 'Stay off the wall', how: [...TURN, 'The red wall stands next to your back hip. Turn, and you never touch it. Slide, and it buzzes.'], read: (A, q, k) => (A.hip[0] - q.hip[0]) * k, lim: [4.5, 3, 2.2], unit: 'in', no: 'You touched the wall', harder: 'The wall moves in', easier: 'I moved the wall out a little' },
  head_side: { kind: 'turn', t: 'Quiet head', how: [...TURN, 'The red wall stands next to your head. Let your chest turn underneath it.'], read: (A, q, k) => (A.head[0] - q.head[0]) * k, lim: [5.5, 4, 3], unit: 'in', no: 'Your head hit the wall', harder: 'The wall moves in', easier: 'I moved the wall out a little' },
  reverse: { kind: 'turn', t: 'Stay behind the line', how: [...TURN, 'The red wall is on the target side of your chest. Keep off it all the way back.'], read: (A, q, k) => ((q.sh[0] - q.hip[0]) - (A.sh[0] - A.hip[0])) * k, lim: [4, 2.5, 1.5], unit: 'in', no: 'You leaned into the wall', harder: 'The wall moves in', easier: 'I moved the wall out a little' },
  small_turn: { kind: 'turn', t: 'Show me your back', reach: true, how: [...TURN, 'Keep turning until the bar is full and it chimes. That is a proper shoulder turn.'], read: (A, q) => wide(q) / wide(A), lim: [.88, .8, .7], from: 1, no: 'Not quite far enough', harder: 'A little further now', easier: 'A slightly smaller turn is fine for now' },
  bent_arm: { kind: 'turn', t: 'Long arm', atTop: true, how: [...TURN, 'Stop going back as soon as your front arm wants to bend. Short and wide wins.'], read: (A, q) => 180 - elbow(q.p[11], q.p[13], q.p[15]), lim: [65, 52, 40], unit: 'deg', no: 'Your front arm folded', harder: 'Even straighter now', easier: 'A little bend is fine for now' },
  stance_narrow: { kind: 'setup', t: 'Find your feet', read: stance, lim: [[.95, 1.9], [1.05, 1.75], [1.15, 1.6]], low: 'Feet wider', high: 'Feet closer together', away: q => stance(q) < .55, again: 'Feet together, then set up again', how: ['Start with your feet together.', 'Step out to your stance without looking down, and hold still.', 'If I like it, a target falls. Feet together again for the next one.'] },
  tilt_more: { kind: 'setup', t: 'Bow and hold', read: lean, lim: [[22, 48], [26, 44], [30, 40]], low: 'Bow a little more from the hips', high: 'Lift your chest a little', away: q => lean(q) < 14, again: 'Stand up tall, then set up again', how: ['Start standing tall.', 'Push your hips back into your posture and hold still.', 'If the angle is right, a target falls. Stand tall again for the next one.'] },
  knees_straight: { kind: 'setup', t: 'Soft knees', read: knee, lim: [[138, 171], [143, 168], [148, 166]], low: 'Stand a little taller in the legs', high: 'Unlock your knees', away: q => lean(q) < 14, again: 'Stand up tall, then set up again', how: ['Start standing tall.', 'Take your posture and hold still. Knees soft, like waiting to catch a ball.', 'If they are right, a target falls. Stand tall again for the next one.'] },
  reaching: { kind: 'setup', t: 'Arms like ropes', read: q => Math.atan2(q.hands[0] - q.sh[0], q.hands[1] - q.sh[1]) * deg, lim: [[-20, 30], [-15, 26], [-10, 22]], low: 'Hands a little further out', high: 'Let your arms hang closer to you', away: q => lean(q) < 14, again: 'Stand up tall, then set up again', how: ['Start standing tall.', 'Take your posture and let your arms hang. Hold still.', 'If they hang freely, a target falls. Stand tall again for the next one.'] },
  head_up: { kind: 'swing', t: 'Under the bar', bar: 1, how: ['Make easy swings at about half speed.', 'Stay under the red bar until the ball would be gone.'], yes: 'Your head stayed down' },
  head_drop: { kind: 'swing', t: 'Stay level', bar: -1, how: ['Make easy swings at about half speed.', 'Keep your head at the height it started.'], yes: 'Nice and level' },
  hips_in: { kind: 'swing', t: 'Backside on the wall', how: ['Make easy swings at about half speed.', 'Feel your backside stay against a wall behind you all the way through.'], yes: 'Your hips kept their distance' },
  spine_loss: { kind: 'swing', t: 'Hold the angle', how: ['Make easy swings at about half speed.', 'Keep the same bend from the start to the hit.'], yes: 'You held your angle' },
  over_top: { kind: 'swing', t: 'Drop, then turn', how: ['Make easy swings at about half speed.', 'Start down by letting your arms drop toward your back pocket.'], yes: 'Your hands dropped in nicely' },
  hang_back: { kind: 'swing', t: 'Walk through it', how: ['Make easy swings at about half speed.', 'Finish with your weight on your front foot, tall enough to lift the back one.'], yes: 'You got onto your front foot' },
  chicken: { kind: 'swing', t: 'Long arms through', how: ['Make easy swings at about half speed.', 'Stretch both arms at the target after the hit.'], yes: 'Long arms, lovely' },
  finish: { kind: 'swing', t: 'Hold the pose', how: ['Swing at about 80 percent.', 'Hold your finish still until you hear the chime.'], yes: 'Held like a statue' },
  short_finish: { kind: 'swing', t: 'All the way through', how: ['Make easy swings at about half speed.', 'Do not stop at the ball. Finish with your hands up by your front ear.'], yes: 'A full finish' },
  quick: { kind: 'swing', t: 'Swing to the beat', beat: true, how: ['Listen for four ticks and a high note.', 'Go back on the ticks, and hit on the high note.'], yes: 'Right on the beat' },
};
Object.assign(GAMES, { stance_wide: GAMES.stance_narrow, tilt_less: GAMES.tilt_more, knees_bent: GAMES.knees_straight, slow: GAMES.quick });
export const rackSize = id => GAMES[id].kind === 'turn' ? 10 : 5;

/**
 * Counts slow backswings and fresh setups from tracked frames.
 * on: { state(name, text), touch(), reach(), small(), rep({ good, v, why }) }
 */
export class Reps {
  constructor({ id, view, left = false, heightIn = 69, lv = 1, on = {} }) { Object.assign(this, { id, view, left, heightIn, lv, on }); this.G = GAMES[id]; this.buf = []; this.arm(); }
  get lim() { return this.G.lim[this.lv]; }
  arm() { this.phase = 'look'; this.still = 0; this.A = null; this.v = null; this.lost = 0; this.fixing = false; this.said = ''; this.set('look', 'Step into the picture'); }
  set(s, text) { if (s + text !== this.said) { this.said = s + text; this.on.state?.(s, text); } }

  push(f) {
    if (!f) { if (++this.lost > 15) { this.buf = []; this.arm(); } return; }
    this.lost = 0; this.buf.push(f); if (this.buf.length > 6) this.buf.shift(); if (this.buf.length < 4) return;
    const D = track(this.buf, this.left), k = D.T.length - 1, t = D.T[k], q = { p: D.P[k], sh: D.sh[k], hip: D.hip[k], head: D.head[k], hands: D.hands[k], ank: D.ank[k] };
    const B = Math.max(.05, q.ank[1] - q.head[1]), hipV = Math.hypot(D.hip[k][0] - D.hip[k - 3][0], D.hip[k][1] - D.hip[k - 3][1]) / Math.max(.001, D.T[k] - D.T[k - 3]) / B;
    this.q = q; this.B = B; const bad = (this.phase === 'look' || this.G.kind === 'setup') && framing(f);
    if (bad) { this.still = 0; this.set('look', bad); return; }
    this.G.kind === 'setup' ? this.setup(q, t, hipV, D.speed[k - 1] / B) : this.turn(f, q, t, D.speed[k - 1] / B, hipV);
  }

  turn(f, q, t, v, hipV) {
    const low = q.hands[1] > q.hip[1] - .1 * this.B, near = Math.hypot(q.p[15][0] - q.p[16][0], q.p[15][1] - q.p[16][1]) < .22 * this.B || Math.min(q.p[15][2], q.p[16][2]) < .35;
    if (this.phase === 'look' || this.phase === 'return') {
      if (!low || !near) { this.still = 0; this.set(this.phase, this.phase === 'return' ? 'And back down' : 'Hands together, down by the ball'); return; }
      if (this.view && guessView(f.p) !== this.view) { this.still = 0; this.set('look', this.view === 'face' ? 'Turn to face the camera' : 'Turn side on, so I look along your target line'); return; }
      if (v > .3 || hipV > .12) { this.still = 0; this.set(this.phase, this.phase === 'return' ? 'And back down' : 'Hold still for a moment'); return; }
      this.still ||= t; if (t - this.still > (this.phase === 'return' ? .3 : .6)) this.ready(q, t); return;
    }
    const up = (this.A.hands[1] - q.hands[1]) / this.A.B;
    if (this.phase === 'ready') {
      if (up > .1) { Object.assign(this, { phase: 'back', t1: t, peak: up, over: 0, hit: false, v: 0, worst: this.G.reach ? 9 : -9, got: false }); this.set('back', 'Slowly back'); }
      else {                                                                    // shuffling your feet is not a fault, so start again from the new spot
        if (v < .3 && hipV < .12) { this.still ||= t; if (t - this.still > .5) this.ready(q, t); } else this.still = 0;
        if (Math.abs(q.hip[0] - this.A.hip[0]) > .12 * this.B) { this.phase = 'look'; this.still = 0; } return;
      }
    }
    if (this.phase !== 'back') return;
    const G = this.G, inch = this.heightIn * .8 / this.A.B, x = G.read(this.A, q, inch); this.v = x;
    if (G.reach) { this.worst = Math.min(this.worst, x); if (x <= this.lim && !this.got) { this.got = true; this.on.reach?.(); } }
    else if (G.atTop) { if (up >= this.peak) this.worst = x; }
    else { this.worst = Math.max(this.worst, x); this.over = x > this.lim ? this.over + 1 : 0; if (this.over >= 2 && !this.hit) { this.hit = true; this.on.touch?.(); } }
    this.peak = Math.max(this.peak, up);
    if (up < this.peak - .06) {                                                 // coming down again: judge it
      this.phase = 'return'; this.still = 0;
      if (this.peak < .3) { this.on.small?.(); return; }
      const good = G.reach ? this.got : G.atTop ? this.worst <= this.lim : !this.hit;
      this.on.rep?.({ good, v: this.worst, why: good ? '' : G.no });
    } else if (t - this.t1 > 7) this.arm();
  }
  ready(q, t) { this.A = { p: q.p, sh: q.sh, hip: q.hip, head: q.head, hands: q.hands, ank: q.ank, B: this.B }; this.phase = 'ready'; this.still = 0; this.v = null; this.t0 = t; this.set('ready', 'Slowly back to the top'); }

  setup(q, t, hipV, v) {
    const G = this.G, x = this.v = G.read(q), [lo, hi] = this.lim, inside = x >= lo && x <= hi, hint = x < lo ? G.low : G.high;
    if (this.phase === 'look') { this.phase = 'away'; }
    if (this.phase === 'away') { this.set('away', G.again); if (G.away(q)) { this.phase = 'try'; this.still = 0; this.fixing = false; this.set('ready', 'Now take your stance and hold'); } return; }
    if (G.away(q)) { this.still = 0; return; }
    if (hipV > .08 || v > .35) { this.still = 0; if (!this.fixing) this.set('ready', 'Now take your stance and hold'); return; }
    this.still ||= t;
    if (this.fixing) { if (inside) { if (t - this.still > .5) { this.phase = 'away'; this.on.reach?.(); } } else this.set('fix', hint); return; }
    if (t - this.still < 1) return;
    if (inside) { this.phase = 'away'; this.on.rep?.({ good: true, v: x, why: '' }); }
    else { this.fixing = true; this.still = 0; this.on.rep?.({ good: false, v: x, why: hint }); }
  }

  /** What to draw, in picture heights: walls to stay off. Null when there is nothing to show yet. */
  wall() {
    const A = this.A, id = this.id, q = this.q; if (!A || this.G.kind !== 'turn' || !['sway', 'head_side', 'reverse'].includes(id)) return null;
    const inch = this.heightIn * .8 / A.B, d = this.lim / inch, B = A.B, th = .07 * B; let x, y0, y1, dir = -1;
    if (id === 'sway') { x = A.hip[0] - Math.abs(A.p[23][0] - A.p[24][0]) / 2 - .045 * B - d; y0 = A.hip[1] - .2 * B; y1 = A.ank[1]; }
    else if (id === 'head_side') { x = A.head[0] - .08 * B - d; y0 = A.head[1] - .16 * B; y1 = A.sh[1] + .05 * B; }
    else { x = q.hip[0] + (A.sh[0] - A.hip[0]) + Math.abs(A.p[11][0] - A.p[12][0]) / 2 + d; y0 = A.head[1] - .1 * B; y1 = A.hip[1]; dir = 1; }
    const a = this.buf[0].a, x0 = dir < 0 ? x - th : x; return { x: this.left ? a - x0 - th : x0, y: y0, w: th, h: y1 - y0, hit: this.hit && this.phase === 'back' };
  }
  /** 0 to 1: how much of the allowance is used, or how far toward the goal. */
  fill() { const v = this.v; if (v == null) return 0; if (this.G.kind === 'setup') return 0; return this.G.reach ? clamp((this.G.from - v) / (this.G.from - this.lim), 0, 1) : clamp(v / this.lim, 0, 1); }
}
