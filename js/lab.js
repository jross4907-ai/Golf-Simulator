// Swing Lab: film a swing, find the biggest fault, show it, and say how to fix it.
import { Live, Watcher, readVideo, drawBody, cameraProblem } from './capture.js';
import { FAULTS, DRILLS } from './faults.js';
import { Stage, MOMENTS } from './golfer.js';
import { state, save, setProfile, addSpeed } from './store.js';
import { say, beep, unlock, hush } from './sound.js';
import { coach, hasCoach, onCoach, VOICE } from './coach.js';
import { link, setRole, send } from './remote.js';
import { pack } from './play.js';

const $ = (r, s) => r.querySelector(s), $$ = (r, s) => [...r.querySelectorAll(s)], esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const VIEWS = { face: { t: 'Face on', d: 'Camera looks at your chest', c: 'Checks balance, turn and weight' }, dtl: { t: 'From behind', d: 'Camera looks along the target line', c: 'Checks posture and swing path' } };
export const sideWords = t => t.replaceAll('{L}', state().profile.left ? 'right' : 'left').replaceAll('{T}', state().profile.left ? 'left' : 'right');
export const drillHTML = id => { const d = DRILLS[id]; return `<div class="drill"><h3>${d.t}</h3><p class="meta">${d.time} minutes, ${d.reps}${d.club ? '' : ', no club needed'}</p><ol>${d.steps.map(s => `<li>${s}</li>`).join('')}</ol></div>`; };
const setupPic = (v, left) => { const m = left ? 'transform="translate(200 0) scale(-1 1)"' : ''; return `<svg viewBox="0 0 200 120" aria-hidden="true"><rect width="200" height="120" fill="#5fae5a"/><g ${m}><path d="M${v === 'face' ? '100 52' : '100 52'}H188" stroke="#fff" stroke-width="2" stroke-dasharray="5 5"/><path d="M178 46l12 6-12 6z" fill="#fff"/><circle cx="100" cy="52" r="4" fill="#fff"/><ellipse cx="100" cy="28" rx="19" ry="9" fill="#12301f"/><circle cx="100" cy="30" r="7" fill="#d9342b"/>${v === 'face' ? '<g transform="translate(100 104)"><path d="M0-6L-34-58H34z" fill="rgba(255,255,255,.28)"/><rect x="-9" y="-7" width="18" height="12" rx="3" fill="#12301f"/><circle cy="-6" r="4" fill="#fff"/></g>' : '<g transform="translate(16 40)"><path d="M6 0L62-32V34z" fill="rgba(255,255,255,.28)"/><rect x="-9" y="-9" width="14" height="18" rx="3" fill="#12301f"/><circle cx="5" r="4" fill="#fff"/></g>'}</g></svg>`; };

export class Lab {
  constructor(root, { focus } = {}) { this.root = root; this.p = state().profile; this.setup(focus); this.off = onCoach(() => { const b = $(root, '.ask'); if (b) b.hidden = false; }); }
  // ---- choose the angle
  setup(focus) {
    this.stopAll(); const p = this.p, v = this.view = focus || p.view;
    this.root.innerHTML = `<section class="band labtop"><div class="wrap two">
<div><h1>Film your swing</h1><p class="lead">Stand your phone or laptop at hip height, about 10 feet away. I find your swing by myself and tell you the one thing to fix first.</p>
<fieldset class="pick"><legend>Where is the camera?</legend>${Object.entries(VIEWS).map(([k, o]) => `<label><input type="radio" name="view" value="${k}" ${k === v ? 'checked' : ''}><span>${setupPic(k, p.left)}<strong>${o.t}</strong>${o.d}<em>${o.c}</em></span></label>`).join('')}</fieldset>
<label class="check"><input type="checkbox" id="lab-driver"> I am hitting a driver</label></div>
<div class="start"><button class="main big" id="lab-cam">Start camera</button><label class="btn big" for="lab-file">Use a video</label><input id="lab-file" class="vh" type="file" accept="video/*">
<p class="msg" id="lab-msg" role="status"></p>
<ul class="ticks"><li>Whole body in the picture, with space above your head</li><li>Good light on you, not behind you</li><li>No real club indoors unless the ceiling is high. A towel or short stick works</li><li>For the best detail, use your phone's slow-motion video</li></ul>
<p class="fine">Your video stays on this device. It is not uploaded.</p></div></div></section>
<section class="band hist"><div class="wrap">${this.history()}</div></section>`;
    $$(this.root, '[name=view]').forEach(i => i.onchange = () => { this.view = i.value; setProfile({ view: i.value }); });
    $(this.root, '#lab-cam').onclick = () => { unlock(); this.driver = $(this.root, '#lab-driver').checked; this.live(); };
    $(this.root, '#lab-file').onchange = e => { const f = e.target.files[0]; if (f) { this.driver = $(this.root, '#lab-driver').checked; this.video(f); } };
  }
  history() {
    const a = state().swings; if (!a.length) return `<h2>Your swings will appear here</h2><p>Each one gets a score out of 100 and its main fault, so you can see what is improving.</p>`;
    const last = a.slice(-12), n = {}; a.slice(-20).forEach(s => s.f.slice(0, 2).forEach(f => n[f] = (n[f] || 0) + 1)); const top = Object.entries(n).sort((x, y) => y[1] - x[1]).slice(0, 3), avg = l => Math.round(l.reduce((s, x) => s + x.score, 0) / l.length), d = a.length > 5 ? avg(a.slice(-3)) - avg(a.slice(0, 3)) : null;
    return `<h2>${d == null ? 'Your recent swings' : d > 2 ? `You are up ${d} points since you started` : d < -2 ? 'A dip lately. Go back to one drill' : 'Holding steady'}</h2><div class="plates">${last.map(s => `<div class="plateS"><b>${s.score}</b><span>${new Date(s.id).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div>`).join('')}</div>
${top.length ? `<h3>What keeps coming up</h3><ul class="often">${top.map(([f, c]) => `<li><strong>${FAULTS[f].t}</strong><span>${c} of your last ${Math.min(20, a.length)} swings</span><span>${FAULTS[f].cue}</span></li>`).join('')}</ul>` : ''}`;
  }
  msg(t) { const m = $(this.root, '#lab-msg'); if (m) m.textContent = t; }
  // ---- live camera
  async live(phone) {
    this.phone = phone; this.stopAll(); const p = this.p;
    this.root.innerHTML = `<section class="stage ${phone ? 'phone' : ''}"><canvas id="lab-view"></canvas><video hidden muted playsinline></video><p class="big" role="status" aria-live="polite">Starting the camera</p>
${phone ? `<div class="pad"><button data-c="left" aria-label="Aim left">&#9664; Aim</button><button data-c="up" aria-label="Longer club">Longer club</button><button data-c="go">Next</button><button data-c="down" aria-label="Shorter club">Shorter club</button><button data-c="right" aria-label="Aim right">Aim &#9654;</button></div>` : ''}
<div class="tools"><button id="lab-stop">Stop</button><button id="lab-flip">Switch camera</button><button id="lab-voice">Voice ${p.voice ? 'on' : 'off'}</button></div></section>`;
    const big = $(this.root, '.big'); this.cam = new Live($(this.root, 'video'), $(this.root, '#lab-view')); this.cam.mirror = !phone;
    this.w = new Watcher({ left: p.left, view: phone ? 'auto' : this.view, heightIn: p.heightIn, driver: this.driver, wait: phone ? .5 : 1.1, keep: !phone, on: {
      state: (s, t) => { big.textContent = t; big.dataset.s = s; if (s === 'ready') { beep(990, .18); say(this.w.mode === 'mini' ? 'Ready' : 'Ready. Swing when you like.'); this.said = t; } else if (s === 'done') beep(660, .1); else if (s === 'look' && t !== this.said && !/picture$/.test(t)) { this.said = t; say(t); } },
      swing: (f, r) => { if (phone) { send('swing', pack(r)); big.textContent = `Sent to the TV. ${r.score} points`; } else this.result(f, r); }, mini: m => { send('swing', { k: 'mini', speed: Math.round(m.speed * 10) / 10, side: !!m.side }); big.textContent = 'Sent to the TV'; } } });
    this.cam.watcher = this.w;
    if (phone) {
      setRole('camera'); const sync = () => { const s = link.peers.find(q => q.role === 'screen'), n = s?.need; if (!s) { big.textContent = 'Waiting for the TV. Open this page there and start a round'; return; } if (n && typeof n === 'object') { const m = n.mode === 'mini' ? 'mini' : 'full'; if (this.w.mode !== m) { this.w.mode = m; this.w.arm(); } this.w.driver = !!n.driver; if (typeof n.left === 'boolean' && n.left !== this.w.left) { this.w.left = n.left; this.w.arm(); } if (n.heightIn > 30 && n.heightIn < 90) this.w.heightIn = n.heightIn; } }; this.unl = link.on('peers', sync); this.synct = setTimeout(sync, 2500); $$(this.root, '[data-c]').forEach(b => b.onclick = () => send('cmd', { c: b.dataset.c }));
    }
    $(this.root, '#lab-stop').onclick = () => this.setup(); $(this.root, '#lab-voice').onclick = e => { save(s => s.profile.voice = !s.profile.voice); e.target.textContent = 'Voice ' + (p.voice ? 'on' : 'off'); if (!p.voice) hush(); };
    let facing = phone ? 'environment' : 'user'; $(this.root, '#lab-flip').onclick = async () => { const list = await this.cam.cameras(), i = list.findIndex(d => d.deviceId === this.cam.id); facing = facing === 'user' ? 'environment' : 'user'; const n = list.length > 2 || !/Mobi|Android|iP/.test(navigator.userAgent) ? list[(i + 1) % list.length]?.deviceId : null; go({ deviceId: n, facing }); };
    const go = async o => { const me = this.cam; me.mirror = !phone && o.facing !== 'environment'; try { await me.start({ ...o, onProgress: t => { if (t && this.cam === me) big.textContent = t; } }); this.w.arm(); } catch (e) { if (this.cam !== me) return; this.setup(); this.msg(cameraProblem(e)); } }; go({ facing });
  }
  async video(file) {
    const m = $(this.root, '#lab-msg'), b = $(this.root, '#lab-cam'); b.disabled = true; m.innerHTML = '<span></span><progress max="1" value="0"></progress>';
    try { const { frames, r } = await readVideo(file, { left: this.p.left, view: 'auto', heightIn: this.p.heightIn, driver: this.driver }, (t, k) => { if (!m.isConnected) return; m.firstChild.textContent = t; m.lastChild.value = k; }); if (m.isConnected) this.result(frames, r, true); } catch (e) { if (m.isConnected) { b.disabled = false; m.textContent = e.message || 'That video could not be read.'; $(this.root, '#lab-file').value = ''; } }
  }
  // ---- what happened
  result(frames, r, fromFile) {
    this.stopAll(); this.frames = frames; this.r = r; const top = r.faults[0], F = top && FAULTS[top.id], more = r.faults.slice(1, 4);
    if (!r.m.slowmo && !fromFile && r.m.hand > 3) addSpeed(r.view, r.m.hand); save(s => s.swings.push({ id: Date.now(), view: r.view, score: r.score, f: r.faults.map(f => f.id), tempo: Math.round(r.m.tempo * 10) / 10 }));
    const verdict = r.score >= 90 ? 'That is a really good swing' : r.score >= 75 ? 'Good bones. One thing to fix' : r.score >= 55 ? 'A solid start. Fix one thing at a time' : 'Plenty to work with. Start with this one';
    this.root.innerHTML = `<section class="band result"><div class="wrap">
<header><div class="score"><b>${r.score}</b><span>out of 100</span></div><div><h1>${verdict}</h1><p>Seen ${r.view === 'face' ? 'face on' : 'from behind'}. Back in ${r.m.slowmo ? 'slow motion' : r.m.back.toFixed(1) + ' seconds'}, rhythm ${r.m.tempo.toFixed(1)} to 1.</p>${r.warn.map(w => `<p class="warn">${esc(w)}</p>`).join('')}</div></header>
<div class="replay"><figure><canvas id="rp-you"></canvas><figcaption>You</figcaption></figure><figure><canvas id="rp-ideal"></canvas><figcaption>The model</figcaption></figure>
<div class="scrub"><button id="rp-play">Play</button><input id="rp-pos" type="range" min="0" max="1000" value="0" aria-label="Position in the swing"><div class="seg" id="rp-marks">${['Start', 'Top', 'Impact', 'Finish'].map((t, i) => `<button data-i="${i}">${t}</button>`).join('')}</div></div></div>
${top ? `<div class="fix"><h2>${F.t}</h2><p class="saw">${esc(top.saw)}</p><p>${F.why}</p><p><strong>How to fix it.</strong> ${F.fix}</p><p class="cue">${F.cue}</p>${drillHTML(F.drill)}</div>` : '<div class="fix"><h2>Nothing big to fix from this angle</h2><p>Film the same swing from the other angle. It checks different things.</p></div>'}
<div class="cols"><div><h3>What you did well</h3><ul class="ticks">${(r.good.length ? r.good : ['You got a full swing on camera. That is the hard part.']).map(g => `<li>${esc(g)}</li>`).join('')}</ul></div>${more.length ? `<div><h3>Later, not now</h3><ul class="later">${more.map(f => `<li><strong>${f.t}</strong> ${esc(f.saw)}</li>`).join('')}</ul></div>` : ''}</div>
<div class="ask" ${hasCoach() ? '' : 'hidden'}><h3>Get a second opinion from Claude</h3><p>Sends four still pictures from this swing and the measurements to Claude. Nothing is sent until you press the button.</p><label for="ask-q">Anything you want to ask? (optional)</label><input id="ask-q" type="text" placeholder="Why does the ball go right?"><button id="ask-go">Ask Claude</button><p class="answer" hidden></p></div>
<div class="row"><button class="main" id="again">Swing again</button><button id="other">Change angle or use a video</button></div></div></section>`;
    this.replay(top); $(this.root, '#again').onclick = () => { unlock(); fromFile ? this.setup() : this.live(); }; $(this.root, '#other').onclick = () => this.setup(r.view === 'face' ? 'dtl' : 'face');
    $(this.root, '#ask-go').onclick = async e => { const b = e.target; b.disabled = true; await coach(this.prompt(), $(this.root, '.answer'), await this.stills()); b.disabled = false; };
    say(top ? `${r.score} points. ${top.saw} ${F.cue}` : `${r.score} points. That is a really good swing.`); scrollTo({ top: 0 }); this.root.dispatchEvent(new CustomEvent('swing', { bubbles: true }));
  }
  prompt() { const r = this.r, q = $(this.root, '#ask-q').value.trim(), n = {}; for (const [k, v] of Object.entries(r.m)) if (typeof v === 'number') n[k] = Math.round(v * 100) / 100; return `${VOICE}\n\nThe attached picture shows four moments from one swing, left to right: address, top of backswing, impact, finish. The camera is ${r.view === 'face' ? 'facing the golfer' : 'behind the golfer, looking at the target'}. They swing ${r.left ? 'left' : 'right'}-handed${this.driver ? ' with a driver' : ''}.\nBody tracking measured (inches and degrees, estimates only): ${JSON.stringify(n)}\nIt flagged, biggest first: ${r.faults.map(f => f.t + ' (' + f.saw + ')').join('; ') || 'nothing'}\n${q ? `Their question: ${q}` : 'Tell them what you see, whether you agree with the main fault, and the one thing to do next.'} It cannot see the club face or the ball flight, so do not claim to.`; }
  stills() { const { addr, top, imp, fin } = this.r.ph, F = this.frames, im = [addr, top, imp, fin].map(i => F[i].img); if (!im[0]) return []; const h = 420, w = im[0].width, c = document.createElement('canvas'); c.width = w * 4; c.height = h; im.forEach((q, i) => c.getContext('2d').drawImage(q, w * i, 0)); return new Promise(ok => c.toBlob(b => ok(b ? [b] : []), 'image/jpeg', .85)); }
  replay(fault) {
    const F = this.frames, r = this.r, ph = r.ph, c = $(this.root, '#rp-you'), g = c.getContext('2d'), h = 640, w = c.width = Math.round(h * F[0].a), pos = $(this.root, '#rp-pos'), pl = $(this.root, '#rp-play'); c.height = h; c.style.aspectRatio = w + '/' + h;
    try { this.ideal = new Stage($(this.root, '#rp-ideal'), { left: r.left }); this.ideal.view = r.view; } catch { $(this.root, '#rp-ideal').parentNode.hidden = true; }
    const T = F.map(f => f.t), a = Math.max(0, ph.addr - 6), z = Math.min(F.length - 1, ph.fin + 12), key = [ph.start, ph.top, ph.imp, ph.fin], mt = [0, MOMENTS.top, MOMENTS.impact, MOMENTS.finish], flip = r.left;
    const hand = f => [(f.p[15][0] + f.p[16][0]) / 2, (f.p[15][1] + f.p[16][1]) / 2], A = F[ph.addr].p, hd = [(A[7][0] + A[8][0]) / 2, (A[7][1] + A[8][1]) / 2], hr = Math.abs(A[0][1] - (A[11][1] + A[12][1]) / 2) * .62, hx = (A[23][0] + A[24][0]) / 2, hy = (A[23][1] + A[24][1]) / 2, sx = (A[11][0] + A[12][0]) / 2, sy = (A[11][1] + A[12][1]) / 2;
    const draw = i => {
      const f = F[i]; g.clearRect(0, 0, w, h); if (f.img) g.drawImage(f.img, 0, 0, w, h); else { g.fillStyle = '#12301f'; g.fillRect(0, 0, w, h); }
      const path = (from, to, col) => { g.beginPath(); for (let j = from; j <= Math.min(i, to); j++) { const q = hand(F[j]); j === from ? g.moveTo(q[0] * h, q[1] * h) : g.lineTo(q[0] * h, q[1] * h); } g.strokeStyle = col; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke(); };
      path(ph.start, ph.top, '#8fd3ef'); path(ph.top, ph.imp, '#ff5a4f'); path(ph.imp, ph.fin, '#fff');
      g.setLineDash([10, 9]); g.strokeStyle = '#ffe04a'; g.lineWidth = 3.5; g.beginPath(); g.arc(hd[0] * h, hd[1] * h, hr * h, 0, 7); g.stroke(); g.beginPath(); if (r.view === 'face') { g.moveTo(hx * h, (hy - .12) * h); g.lineTo(hx * h, (hy + .16) * h); } else { g.moveTo(hx * h, hy * h); g.lineTo((hx + (sx - hx) * 1.5) * h, (hy + (sy - hy) * 1.5) * h); } g.stroke(); g.setLineDash([]);
      drawBody(g, f, h, { width: 4.5 }); let k = 0; while (k < 2 && i > key[k + 1]) k++; const u = clamp((T[i] - T[key[k]]) / Math.max(1, T[key[k + 1]] - T[key[k]]), 0, 1); if (this.ideal) { this.ideal.t = mt[k] + (mt[k + 1] - mt[k]) * u; this.ideal.draw(); }
      $$(this.root, '#rp-marks button').forEach((b, j) => b.classList.toggle('on', Math.abs(i - [ph.addr, ph.top, ph.imp, ph.fin][j]) < 2));
    };
    const to = i => { this.i = clamp(i, a, z); pos.value = (this.i - a) / Math.max(1, z - a) * 1000; draw(this.i); }; pos.oninput = () => { stop(); this.i = Math.round(a + pos.value / 1000 * (z - a)); draw(this.i); };
    const stop = () => { cancelAnimationFrame(this.raf); this.raf = 0; pl.textContent = 'Play'; }; const play = () => { if (this.i >= z) this.i = a; pl.textContent = 'Pause'; const rate = r.m.slowmo ? 1 : .3; let t0 = performance.now(), b0 = T[this.i]; const st = n => { const t = b0 + (n - t0) * rate; let i = this.i; while (i < z && T[i] < t) i++; to(i); if (i < z) this.raf = requestAnimationFrame(st); else stop(); }; this.raf = requestAnimationFrame(st); };
    pl.onclick = () => this.raf ? stop() : play(); $$(this.root, '#rp-marks button').forEach(b => b.onclick = () => { stop(); to([ph.addr, ph.top, ph.imp, ph.fin][b.dataset.i]); });
    const at = { address: ph.addr, top: ph.top, down: Math.round((ph.top + ph.imp) / 2), impact: ph.imp, through: ph.thru || ph.imp + 3, finish: ph.fin }; to(fault ? at[fault.phase] : ph.addr);
  }
  stopAll() { cancelAnimationFrame(this.raf); this.raf = 0; this.cam?.stop(); this.cam = null; this.ideal?.dispose(); this.ideal = null; this.unl?.(); this.unl = null; clearTimeout(this.synct); if (this.phone) { setRole(''); this.phone = false; } }
  dispose() { this.stopAll(); hush(); this.root.innerHTML = ''; }
}
