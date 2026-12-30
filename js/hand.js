// Point at the screen with one raised hand. Pure: tracked frames in, a cursor out. Golf is hands together, pointing is one hand on its own.
const mid = (p, a, b) => [(p[a][0] + p[b][0]) / 2, (p[a][1] + p[b][1]) / 2], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Hand {
  constructor() { this.off(); }
  off() { this.on = false; this.t0 = 0; this.miss = 0; this.i = 0; this.h = null; this.at = null; }
  /** Which wrist is pointing, or 0. T is the length of the trunk in the picture. */
  raised(p) {
    const s = mid(p, 11, 12), q = mid(p, 23, 24), T = this.T = Math.max(.05, Math.hypot(s[0] - q[0], s[1] - q[1])), a = p[15], b = p[16], up = a[1] < b[1] ? 15 : 16, U = p[up], O = p[31 - up];
    if (U[2] < .4 || U[1] > s[1] + T * (this.on ? .75 : .55)) return 0;
    const gap = Math.hypot(U[0] - O[0], U[1] - O[1]); return O[2] < .25 || gap > T * (this.on ? .3 : .45) ? up : 0;
  }
  /** need: seconds the hand must be up first. Returns { x, y } from 0 to 1 across the screen, or null. */
  push(f, need = .3) {
    const t = f ? f.t / 1000 : 0, i = f && this.raised(f.p); if (!i || this.i && i !== this.i) { if (++this.miss > (this.on ? 6 : 1)) this.off(); return this.at; }
    this.miss = 0; this.i = i; const w = f.p[i], prev = this.h; this.h = prev ? [prev[0] + (w[0] - prev[0]) * .4, prev[1] + (w[1] - prev[1]) * .4] : [w[0], w[1]]; this.t0 ||= t;
    if (!this.on) {                                                              // wherever the hand comes to rest is the middle of the screen, so it works from any side
      const v = prev ? Math.hypot(this.h[0] - prev[0], this.h[1] - prev[1]) / this.T : 1; if (t - this.t0 < need || v > .035) return null; this.on = true; this.mid = [...this.h]; this.u = this.T;
    }
    const x = .5 - (this.h[0] - this.mid[0]) / (this.u * 1.3), y = .5 + (this.h[1] - this.mid[1]) / (this.u * 1.1);
    if (x < 0 || x > 1) this.mid[0] = this.h[0] + (clamp(x, 0, 1) - .5) * this.u * 1.3; if (y < 0 || y > 1) this.mid[1] = this.h[1] - (clamp(y, 0, 1) - .5) * this.u * 1.1;
    return this.at = { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
  }
}
