// Watches the camera and works out when you are set, when you swing, and when you putt.
import { analyze, findPhases, track, guessView } from './analyze.js';
import { loadPose } from './pose.js';

const LINKS = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
/** Draw the tracked body. Frame coordinates are in picture heights. */
export function drawBody(g, f, h, { color = '#fff', width = 3, dots = true, alpha = 1 } = {}) {
  g.save(); g.globalAlpha = alpha; g.lineCap = 'round'; g.lineWidth = width; g.strokeStyle = color; g.fillStyle = color; const P = f.p, X = i => P[i][0] * h, Y = i => P[i][1] * h;
  g.beginPath(); for (const [a, b] of LINKS) { if (Math.min(P[a][2], P[b][2]) < .3) continue; g.moveTo(X(a), Y(a)); g.lineTo(X(b), Y(b)); } g.stroke();
  if (dots) for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (P[i][2] >= .3) { g.beginPath(); g.arc(X(i), Y(i), width * 1.5, 0, 7); g.fill(); }
  const hx = (X(7) + X(8)) / 2, hy = (Y(7) + Y(8)) / 2, r = Math.abs(P[0][1] - (P[11][1] + P[12][1]) / 2) * h * .55; g.beginPath(); g.arc(hx, hy, r, 0, 7); g.stroke(); g.restore();
}

/** Opens the camera. Must follow a click. */
export async function openCamera(deviceId, facing) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('none'), { name: 'NotSupportedError' });
  const base = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60, min: 15 } };
  return navigator.mediaDevices.getUserMedia({ audio: false, video: deviceId ? { ...base, deviceId: { exact: deviceId } } : { ...base, facingMode: facing || 'user' } })
    .catch(e => { if (e.name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia({ audio: false, video: true }); throw e; });
}
export function cameraProblem(e) {
  if (e.name === 'NotAllowedError') return 'The camera is blocked. If you just allowed it, press Start camera again. If you are in the Claude phone app, open this page in Safari or Chrome instead, or use a video.';
  if (e.name === 'NotFoundError' || e.name === 'NotSupportedError') return 'I cannot find a camera on this device. You can use a video, or your phone as the camera.';
  if (e.name === 'NotReadableError') return 'Another app is using the camera. Close it and press Start camera again.';
  return 'The camera did not start. ' + (e.message || '');
}

/** Is the whole body in the picture? Returns what to change, or null when it is fine. */
export function framing(f) {
  const p = f.p, v = i => p[i][2], head = Math.min(p[7][1], p[8][1], p[0][1]), foot = Math.max(p[27][1], p[28][1]);
  if (Math.max(v(23), v(24)) < .4) return 'Step into the picture';
  if (Math.max(v(27), v(28)) < .35 || foot > 1.0) return head > .28 ? 'Tilt the camera down to show your feet' : 'Step back until I can see your feet';
  if (head < .06) return 'Step back a little, I need room above your head';
  if (foot - head < .36) return 'Come a bit closer';
  const x = (p[23][0] + p[24][0]) / 2 / f.a; if (x < .2) return 'Move toward the middle'; if (x > .8) return 'Move toward the middle';
  return null;
}

/**
 * State machine over tracked frames.
 * mode: 'full' full swings, 'mini' putts and chips (hands stay low).
 * on: {state(name, text), swing(frames, result), mini({inches per second, back inches, crooked})}
 */
export class Watcher {
  constructor({ left = false, view = 'auto', heightIn = 69, driver = false, mode = 'full', wait = 1.1, keep = true, want, on }) { Object.assign(this, { left, view, heightIn, driver, mode, wait, keep, want, on }); this.buf = []; this.st = ''; this.still = 0; this.pool = []; this.arm(); }
  arm() { this.phase = 'look'; this.still = 0; this.buf = []; this.base = null; this.lost = 0; this.set('look', 'Step into the picture'); }
  set(s, text) { if (s + text !== this.st) { this.st = s + text; this.on.state?.(s, text); } }
  image(src, f) {                                                               // small copy of the picture for the replay
    if (!this.keep || !src) return; const h = 420, w = Math.round(h * f.a); const c = this.pool.pop() || document.createElement('canvas'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.getContext('2d').drawImage(src, 0, 0, w, h); f.img = c;
  }
  push(f, src) {
    if (!f) { if (++this.lost > 15 && this.phase !== 'cool') { this.arm(); } return; }
    this.lost = 0; this.image(src, f); this.buf.push(f); const max = 170; while (this.buf.length > max) { const o = this.buf.shift(); if (o.img && this.pool.length < 8) this.pool.push(o.img); }
    const n = this.buf.length; if (n < 4) return; const t = f.t / 1000;
    if (this.phase === 'cool') { if (t > this.until) this.arm(); return; }
    const D = track(this.buf.slice(-6), this.left), k = D.T.length - 1, B = Math.max(.05, D.ank[k][1] - D.head[k][1]), v = D.speed[k - 1] / B, H = D.hands[k], hip = D.hip[k];
    if (this.phase === 'look') {
      const bad = framing(f); if (bad) { this.still = 0; this.set('look', bad); return; }
      const p = f.p, together = Math.hypot(p[15][0] - p[16][0], p[15][1] - p[16][1]) < .22 * B || Math.min(p[15][2], p[16][2]) < .35, low = H[1] > hip[1] - .10 * B;
      if (!together || !low) { this.still = 0; this.set('set', 'Take your grip and set up to the ball'); return; }
      if (this.mode === 'mini' && guessView(p) !== 'face') {                    // from the side we can see whether you have bent over the ball yet
        const sx = (p[11][0] + p[12][0]) / 2, hx = (p[23][0] + p[24][0]) / 2, tall = (p[23][1] + p[24][1] - p[11][1] - p[12][1]) / 2; if (Math.abs(sx - hx) < .18 * tall) { this.still = 0; this.set('set', 'Bend over the ball to get set'); return; }
      }
      if (this.want && guessView(p) !== this.want) { this.still = 0; this.set('look', this.want === 'face' ? 'Turn to face the camera' : 'Turn side on, so I look along your target line'); return; }
      const mini = this.mode === 'mini'; if (v > (mini ? .28 : .32)) { this.still = 0; this.set('set', 'Set up and hold still for a second'); return; }
      this.still ||= t; if (t - this.still > (mini ? .9 : .65)) { this.phase = 'ready'; this.base = H; this.B = B; this.t0 = t; this.mini = null; this.seenView = guessView(f.p); this.setLine(); this.set('ready', this.mode === 'mini' ? this.side ? 'Ready. Short shots work best with your chest facing the camera' : 'Ready. Stroke it when you like' : 'Ready. Swing when you like'); }
      return;
    }
    if (this.phase === 'ready' || this.phase === 'go') this.mode === 'mini' ? this.watchMini(f, t) : this.watchFull(D, k, t, B);
  }
  watchFull(D, k, t, B) {
    const H = D.hands[k], up = (this.base[1] - H[1]) / this.B;
    if (this.phase === 'ready') { if (up > .16) { this.phase = 'go'; this.tg = t; this.set('go', 'Swinging'); } else if (t - this.t0 > 25 || Math.abs(H[0] - this.base[0]) > .4 * this.B && up < .05) this.arm(); return; }
    const all = track(this.buf, this.left), ph = findPhases(all);
    if (ph && all.T[ph.imp] > this.tg - .2 && t - all.T[ph.imp] > this.wait) {
      const a = Math.max(0, ph.addr - 12), frames = this.buf.slice(a), r = analyze(frames, { left: this.left, view: this.view, heightIn: this.heightIn, driver: this.driver });
      if (r.ok) { this.phase = 'cool'; this.until = t + 2.5; this.buf = []; this.set('done', 'Got it'); this.on.swing(frames, r); return; }
    }
    if (t - this.tg > 6) { this.arm(); this.set('look', 'I missed that one. Set up again'); }
  }
  /**
   * Which way does the target lie, seen from the camera? ux is the sideways part of the line from trail to lead shoulder:
   * near 1 when the player faces the camera, near 0 when the camera looks along the putting line.
   */
  setLine() {
    const s = this.left ? -1 : 1, F = this.buf.slice(-12), a = [0, 0]; for (const f of F) if (f.w) for (const j of [0, 1]) a[j] += s * (f.w[11][j * 2] - f.w[12][j * 2] + f.w[23][j * 2] - f.w[24][j * 2]);
    const L = Math.hypot(...a); this.u = L > .01 ? [a[0] / L, a[1] / L] : [guessView(F.at(-1).p) === 'face' ? s : 0, 1]; this.side = Math.abs(this.u[0]) < .45;
    const q = F.map(f => this.where(f)), n = q.length, end = q.slice(-5), mean = j => end.reduce((v, x) => v + x[j], 0) / end.length; this.zero = [mean(0), mean(1)]; this.hist = []; this.body = null; this.off = 0;
    this.recent = q; this.noise = this.shake();
  }
  /** Shake from frame to frame, in inches. Slow settling into the stance does not count. */
  shake() { const q = this.recent, sd = j => Math.sqrt(q.slice(1).reduce((v, x, i) => v + (x[j] - q[i][j]) ** 2, 0) / Math.max(1, q.length - 1)) * 1.2; return this.side ? Math.max(sd(0), sd(1)) : sd(0); }
  /** Hands compared with the hips, in inches, so swaying on your feet does not count. Facing: [along the line, 0]. Side-on: [depth, height]. */
  where(f) {
    const inch = this.heightIn * .8 / this.B, p = f.p, hx = (p[15][0] + p[16][0] - p[23][0] - p[24][0]) / 2, hy = (p[15][1] + p[16][1] - p[23][1] - p[24][1]) / 2;
    if (!this.side) return [hx * inch * Math.sign(this.u[0]) / Math.max(.6, Math.abs(this.u[0])), 0];
    const w = f.w, d = j => (w[15][j] + w[16][j] - w[23][j] - w[24][j]) / 2; return [(d(0) * this.u[0] + d(2) * this.u[1]) * 39.4, hy * inch];
  }
  watchMini(f, t) {
    const P = f.p, inch = this.heightIn * .8 / this.B, body = [(P[23][0] + P[24][0]) / 2 * inch, (P[23][1] + P[24][1]) / 2 * inch, (P[11][0] + P[12][0]) / 2 * inch, (P[11][1] + P[12][1]) / 2 * inch], b0 = this.body ||= body;
    // A putt is arms only. Walking, shuffling, standing up or letting go of the club means you are not set yet.
    const moved = Math.max(Math.hypot(body[0] - b0[0], body[1] - b0[1]), Math.hypot(body[2] - b0[2], body[3] - b0[3]) * .7), apart = Math.min(P[15][2], P[16][2]) > .5 && Math.hypot(P[15][0] - P[16][0], P[15][1] - P[16][1]) > .24 * this.B;
    this.off = moved > (this.chip && this.phase === 'go' ? 5 : 2.8) || apart ? (this.off || 0) + 1 : 0; if (this.off > 1) { this.arm(); return this.set('set', 'Set up and hold still for a second'); }
    const q = this.where(f), h = this.hist; if (this.phase === 'ready') { this.recent.push(q); if (this.recent.length > 12) this.recent.shift(); this.noise = Math.min(this.noise, this.shake()); } h.push([t, q[0] - this.zero[0], q[1] - this.zero[1]]); if (h.length > 3) h.shift(); const n = h.length, x = h.reduce((v, a) => v + a[1], 0) / n, y = h.reduce((v, a) => v + a[2], 0) / n;
    const m = this.mini ||= { min: 0, max: 0, v: 0, px: x, pt: t, peak: 0 }, vx = (x - m.px) / Math.max(.005, t - m.pt); m.px = x; m.pt = t;
    const done = r => { this.phase = 'cool'; this.until = t + 2; this.buf = []; this.set('done', 'Got it'); this.on.mini(r); };
    if (this.phase === 'ready' && t - this.t0 > 40) return this.arm();
    if (this.side) {                                                             // only a rough size is possible from here
      const e = Math.hypot(x, y), lim = Math.min(2.4, Math.max(1, this.noise * 5)); this.on.trace?.(e, lim, true); if (this.phase === 'ready') { if (e > lim) { this.phase = 'go'; this.tg = this.calm = t; this.set('go', 'Stroke'); } else { this.zero[0] += (q[0] - this.zero[0]) * .06; this.zero[1] += (q[1] - this.zero[1]) * .06; } return; }
      m.peak = Math.max(m.peak, e); const r = m.r ||= []; r.push([t, e]); while (r.length > 2 && t - r[1][0] >= .15) r.shift(); if (Math.abs(e - r[0][1]) > .3) this.calm = t; if (Math.abs(y) > (this.chip ? 15 : 6)) return this.arm();                                                  // hands lifted: not a putt
      if (t - this.tg > .6 && t - this.calm > .12 || t - this.tg > 2.2) { if (m.peak > lim * 1.35) done({ speed: m.peak * 9, back: m.peak * 1.8, thru: m.peak * 1.8, side: true }); else this.arm(); } return;
    }
    const thr = Math.min(1.6, Math.max(.9, this.noise * 5)); this.on.trace?.(x, thr, false);
    if (this.phase === 'ready') {
      if (x < -thr) { this.phase = 'go'; this.tg = t; m.min = x; this.set('go', 'Stroke'); } else if (x > 5) this.arm(); else if (Math.abs(x) < thr) this.zero[0] += (q[0] - this.zero[0]) * .06; return;
    }
    m.min = Math.min(m.min, x); m.max = Math.max(m.max, x); if (x < 3.3 && vx > m.v) m.v = vx;
    const gone = x - m.min, stopped = m.v > 2.5 && gone > -.6 * m.min && vx < m.v * .2;                                          // some people stop at the ball
    if (!m.hit && m.v > 4 && m.min < -1.2 && gone > 1.4 && t - this.tg > .2 && (x > -.3 || stopped)) m.hit = t;
    if (m.hit && t - m.hit > .16) return done({ speed: m.v, back: -m.min, thru: m.max });
    if (t - this.tg > 2.6) this.arm();
  }
}

/** Live camera loop: tracks the body and feeds a watcher. */
export class Live {
  constructor(video, canvas) { this.v = video; this.c = canvas; this.on = false; }
  async start({ deviceId, facing, onProgress }) {
    this.stop(); const stream = this.stream = await openCamera(deviceId, facing); this.v.srcObject = stream; this.v.muted = true; this.v.playsInline = true; await this.v.play().catch(() => {});
    this.id = stream.getVideoTracks()[0]?.getSettings().deviceId; this.on = true; this.paint();
    this.tr = await loadPose(onProgress); if (!this.on) return; onProgress?.(''); this.loop();
  }
  async cameras() { try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); } catch { return []; } }
  loop() {
    const v = this.v, step = () => { if (!this.on) return; if (v.readyState >= 2 && v.videoWidth) { const f = this.tr.detect(v, performance.now(), v.videoWidth, v.videoHeight); this.f = f; if (!this.point?.(f)) this.watcher?.push(f, v); this.fps = (this.fps || 20) * .95 + .05 * 1000 / Math.max(1, performance.now() - (this.lt || 0)); this.lt = performance.now(); } next(); };
    const next = () => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(step) : requestAnimationFrame(step); next();
  }
  paint() {
    const c = this.c, v = this.v; if (!this.on) return; requestAnimationFrame(() => this.paint()); if (!c || !v.videoWidth || !c.clientWidth) return;
    const h = Math.min(720, v.videoHeight), w = Math.round(h * v.videoWidth / v.videoHeight); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d');
    g.save(); if (this.mirror) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(v, 0, 0, w, h); if (this.f) drawBody(g, this.f, h, { color: this.watcher?.phase === 'ready' || this.watcher?.phase === 'go' ? '#ffe04a' : '#ffffff', width: h / 180 }); this.overlay?.(g, h); g.restore();
  }
  stop() { this.on = false; this.f = null; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.v.srcObject = null; }
}

/** Analyze a recorded clip. A quick pass finds the swing, then a careful pass reads every frame of it. */
export async function readVideo(file, opts, onProgress) {
  const tr = await loadPose(t => onProgress(t, 0)), v = document.createElement('video'), url = URL.createObjectURL(file);
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('This browser cannot open that video. Try an MP4, or record it again in your phone browser.')); setTimeout(() => no(new Error('That video took too long to open.')), 20000); v.load(); });
    if (!isFinite(v.duration)) { v.currentTime = 1e6; await new Promise(r => v.onseeked = r); }
    const len = Math.min(v.duration, 40), seek = t => new Promise(r => { let done = 0; const ok = () => { if (!done) { done = 1; r(); } }; v.onseeked = ok; setTimeout(ok, 1500); v.currentTime = Math.min(t, v.duration - .001); });
    const tc = document.createElement('canvas'); tc.width = tc.height = 48; const thumb = tc.getContext('2d', { willReadFrequently: true });   // to skip repeated frames
    const read = async (a, b, dt, label, keep, k0, k1) => { const out = []; let sig = ''; for (let t = a; t < b; t += dt) { await seek(t); thumb.drawImage(v, 0, 0, 48, 48); const px = thumb.getImageData(0, 0, 48, 48).data.join(); if (px === sig) continue; sig = px; const f = tr.detect(v, t * 1000, v.videoWidth, v.videoHeight); onProgress(label, k0 + (k1 - k0) * (t - a) / (b - a)); if (!f) continue; if (keep) { const h = 420, c = document.createElement('canvas'); c.height = h; c.width = Math.round(h * f.a); c.getContext('2d').drawImage(v, 0, 0, c.width, h); f.img = c; } out.push(f); } return out; };
    const rough = await read(0, len, Math.max(1 / 15, len / 220), 'Finding your swing', false, 0, .45); if (rough.length < 6) throw new Error('I could not see a person in that video. Film your whole body in good light.');
    const D = track(rough, opts.left), ph = findPhases(D); if (!ph) throw new Error('I could not find a full swing in that video. Your whole body and hands need to be in view from start to finish.');
    const down = D.T[ph.imp] - D.T[ph.top], a = Math.max(0, D.T[ph.start] - .5), b = Math.min(len, D.T[ph.fin] + .7), dt = Math.max(down > .9 ? 1 / 30 : 1 / 60, (b - a) / 240);
    const frames = await read(a, b, dt, 'Studying it frame by frame', true, .45, 1), r = analyze(frames, opts);
    if (!r.ok) throw new Error(r.reason); return { frames, r };
  } finally { URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); }
}
