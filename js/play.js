// The game: a round of 18, the driving range, and three ways to swing.
import { HOLES, RANGE, Hole, S, LIE, TEES, holeYards } from './course.js';
import { CLUBS, REACH, newBall, step, launch, run, puttSpeed } from './physics.js';
import { World } from './scene.js';
import { Live, Watcher, cameraProblem } from './capture.js';
import { swingEffects } from './analyze.js';
import { FAULTS } from './faults.js';
import { state, save, refSpeed, addSpeed } from './store.js';
import { Hand } from './hand.js';
import { say, hush, fx, unlock, beep } from './sound.js';
import { link, setRole, setNeed, send } from './remote.js';

const $ = (r, s) => r.querySelector(s), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / .75;
export const HELP = { relaxed: { t: 'Relaxed', d: 'Helps with distance and aim, shows the putting line, gives short putts', k: .4, pace: .55, cup: .14 }, standard: { t: 'Standard', d: 'A little help. Your misses show up', k: .75, pace: .2, cup: .115 }, honest: { t: 'Honest', d: 'No help. The ball does what your swing did', k: 1, pace: 0, cup: .085 } };
const NAMES = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };
const rel = n => n === 0 ? 'E' : n > 0 ? '+' + n : '' + n;
const ft = y => y * 3 < 1.5 ? 'under a foot' : Math.round(y * 3) + ' ft';
export function newRound(p, from = 0, to = 17) { return { id: Date.now(), t: Date.now(), tee: p.tee, reach: p.reach, help: p.help, from, to, i: from, strokes: 0, putts: 0, ball: null, scores: [], faults: {}, cam: 0, done: false }; }

export class Game {
  /** round: a separate round, such as the three holes of a daily session. It leaves the saved round alone. */
  constructor(root, opts) {
    const { mode = 'round', onExit, round, input, who } = opts;
    this.root = root; this.range = mode === 'range'; this.own = !!round; this.onExit = onExit; const p = this.p = who || state().profile; this.round = this.range ? newRound(p) : round || state().round; this.dir = p.left ? -1 : 1; this.prepare(opts);
    root.innerHTML = `<canvas class="gl" aria-label="Golf course"></canvas>
<div class="hud">
  <div class="plate"><b class="hn"></b><div><strong class="hname"></strong><span class="hinfo"></span></div></div>
  <div class="tr"><div class="chip wind" title="Wind"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 2l6 18-6-4-6 4z" fill="currentColor"/></svg><span></span></div><div class="chip tot"></div><button class="chip menu" aria-label="Menu">Menu</button></div>
  <div class="flag"><span></span></div>
  <canvas class="map" width="150" height="260" aria-label="Hole map"></canvas>
  <div class="cam" hidden><canvas></canvas><video hidden muted playsinline></video></div>
  <div class="see" hidden><strong></strong><div class="track"><i class="mid"></i><i class="hand"></i></div><button class="alt"></button></div>
  <button class="bag" aria-label="Golf bag, choose a club"><svg width="34" height="46" viewBox="0 0 34 46" aria-hidden="true"><path d="M12 14 9 3M17 14V2M22 14l4-10" stroke="#8b979c" stroke-width="2.4" fill="none"/><path d="M5 5.500 10 1l2 4zM15 1h6v4h-5zM24 2l6 1-3 5z" fill="#39464b"/><rect x="7" y="13" width="20" height="31" rx="5" fill="#d02f26"/><rect x="7" y="13" width="20" height="5" rx="2.500" fill="#8f1d17"/><rect x="11" y="27" width="12" height="11" rx="2" fill="#f4f1e6"/></svg><span><small>Golf bag</small><b></b></span></button>
  <div class="toast" role="status" aria-live="polite" hidden><strong></strong><span></span></div>
  <div class="bar">
    <div class="lie"><strong></strong><span></span></div>
    <div class="ctl"><button class="aimL" aria-label="Aim left">&#9664;</button><span>Aim</span><button class="aimR" aria-label="Aim right">&#9654;</button></div>
    <div class="ctl club"><button class="clubU" aria-label="Longer club">&#9650;</button><span class="cn"></span><button class="clubD" aria-label="Shorter club">&#9660;</button></div>
    <div class="shot"><div class="meter"><i class="ok"></i><i class="sug"></i><i class="pw"></i><i class="mk"></i></div><button class="go">Swing</button><p class="msg"></p></div>
  </div>
</div>
<div class="over" hidden></div><div class="ptr" hidden><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25"/><circle class="fill" cx="30" cy="30" r="25" pathLength="100"/></svg></div>`; this.hand = new Hand();
    this.w = new World($(root, '.gl'), { left: p.left }); this.over = $(root, '.over'); this.map = $(root, '.map');
    this.ro = new ResizeObserver(() => this.w.size()); this.ro.observe(root);
    const hold = (sel, f) => { const b = $(root, sel); let t; const stop = () => clearTimeout(t); b.onpointerdown = e => { e.preventDefault(); unlock(); f(); const rep = () => { f(); t = setTimeout(rep, 70); }; t = setTimeout(rep, 380); }; b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.onclick = e => { if (e.detail === 0) f(); }; };
    hold('.aimL', () => this.turn(-1)); hold('.aimR', () => this.turn(1)); $(root, '.clubU').onclick = () => this.changeClub(-1); $(root, '.clubD').onclick = () => this.changeClub(1);
    $(root, '.go').onpointerdown = e => { e.preventDefault(); unlock(); this.press(); }; $(root, '.go').onclick = e => { if (e.detail === 0) this.press(); }; $(root, '.gl').onpointerdown = () => { if (this.st === 'fly' || this.st === 'tour') this.press(); }; $(root, '.menu').onclick = () => this.menu(); $(root, '.bag').onclick = () => this.openBag(); $(root, '.alt').onclick = () => this.puttWith(!state().profile.puttTap);
    this.key = e => {
      if (!this.over.hidden || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key;
      if (k === ' ' || k === 'Enter') { if (e.target.tagName === 'BUTTON' && !e.target.classList.contains('go')) return; e.preventDefault(); if (!e.repeat) { unlock(); this.press(); } }
      else if (k === 'ArrowLeft') this.turn(-1); else if (k === 'ArrowRight') this.turn(1); else if (k === 'ArrowUp') this.changeClub(-1); else if (k === 'ArrowDown') this.changeClub(1); else if (k === 'f') this.full(); else if (k === 'c') this.card(); else if (k === 'Escape' || k === 'm') this.menu(); else return; e.preventDefault();
    }; addEventListener('keydown', this.key);
    this.un = [link.on('swing', d => { if (this.input === 'phone') this.fromCamera(d); }), link.on('cmd', d => this.cmd(String(d.c))), link.on('peers', () => this.status())];
    setRole('screen'); this.last = performance.now(); this.loop = n => { if (this.dead) return; this.raf = requestAnimationFrame(this.loop); const dt = Math.min(.05, (n - this.last) / 1000); this.last = n; this.tick(dt); };
    this.setInput(input || p.input); this.startHole(!!this.round.ball); this.raf = requestAnimationFrame(this.loop);
    try { navigator.wakeLock?.request('screen').then(l => this.wl = l).catch(() => { }); } catch { }
  }
  // ---- hooks for family games
  prepare() { }
  nextShot() { this.aimShot(true); }
  afterHole(last) { this.card(last ? 'end' : 'next'); }
  pace(view) { return refSpeed(view); }
  learn(view, v) { addSpeed(view, v); }
  cmd(c) { if (!this.over.hidden) { if (c === 'go') $(this.over, 'button.main')?.click(); return; } ({ left: () => this.turn(-1), right: () => this.turn(1), up: () => this.changeClub(-1), down: () => this.changeClub(1), go: () => { if (this.st !== 'aim') this.press(); } })[c]?.(); }
  /** Is this shot played with the button? Camera players can choose the button for short shots only. */
  get tapping() { return this.input === 'tap' || this.kind !== 'full' && !!state().profile.puttTap; }
  puttWith(tap) { this.m = null; save(s => { s.profile.puttTap = tap; s.profile.t = Date.now(); }); this.wt?.arm(); this.status(); }
  /** Big words and a moving dot, readable from where you stand, so you know what the camera sees. */
  seen() {
    const e = $(this.root, '.see'), on = this.st === 'aim' && this.kind !== 'full' && this.input !== 'tap'; e.hidden = !on; if (!on) return; const tap = this.tapping, what = this.kind === 'putt' ? 'Putt' : 'Chip'; e.dataset.s = tap ? 'tap' : this.camSt || ''; $(e, '.track').hidden = tap || this.input !== 'camera'; $(e, '.alt').textContent = tap ? `${what} for real` : `${what} with the button`;
    $(e, 'strong').textContent = tap ? '' : this.input === 'phone' ? 'Watch your phone for Ready' : this.camSt === 'ready' ? `Ready. ${what} now` : this.camSt === 'go' ? 'I see your stroke' : this.camMsg || 'Starting the camera'; $(e, 'strong').hidden = tap;
  }
  trace(x, thr, side) { const h = $(this.root, '.hand'); if (h) h.style.left = 50 + clamp((side ? 1 : this.dir) * x / 10, -1, 1) * 48 + '%'; }
  // ---- pressing buttons with a raised hand
  targets() {
    const open = !this.over.hidden, list = open ? [...this.over.querySelectorAll('button')].filter(b => !/^(full|exit)$/.test(b.dataset.a || '') || b.classList.contains('main')) : this.st === 'aim' ? [...this.root.querySelectorAll('.bag,.aimL,.aimR')] : [];
    return list.filter(b => !b.disabled && b.offsetParent).map(b => ({ b, r: b.getBoundingClientRect() }));
  }
  /** Returns true while a hand is pointing, so the frame is not read as a swing. */
  pointer(f) {
    const e = $(this.root, '.ptr'), can = this.input === 'camera' && (!this.over.hidden || this.st === 'aim' && !this.m), was = this.hand.on; if (!e) return false;
    const at = can ? this.hand.push(f, this.over.hidden ? this.wt?.phase === 'go' ? .9 : .45 : .3) : (this.hand.off(), null); if (!at) { if (was || this.hit) { this.aimed(null); e.hidden = true; this.wt?.arm(); } return false; }
    const R = this.root.getBoundingClientRect(), x = R.left + at.x * R.width, y = R.top + at.y * R.height, now = f ? f.t : this.pt || 0, gap = r => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); this.pt = now;
    if (!was) { this.wt?.arm(); fx.tick(); } e.hidden = false; e.style.left = at.x * 100 + '%'; e.style.top = at.y * 100 + '%'; if (!this.over.hidden) this.over.scrollTop += at.y > .94 ? 14 : at.y < .06 ? -14 : 0;
    let best = null; for (const q of this.targets()) { const d = gap(q.r) - (q.b === this.hit ? 18 : 0); if (d < Math.max(36, R.height * .06) && (!best || d < best.d)) best = { d, b: q.b }; }
    if ((best?.b || null) !== this.hit) this.aimed(best?.b || null, now); const aim = this.hit?.matches('.aimL,.aimR'), hold = aim && this.again ? 260 : 1300, k = this.hit && !(this.wait > now) ? clamp((now - Math.max(this.hit0, this.wait || 0)) / hold, 0, 1) : 0; e.style.setProperty('--k', k * 100);
    if (k >= 1) { const b = this.hit; this.hit0 = now; this.again = true; if (!aim) { this.aimed(null); this.wait = now + 900; beep(880, .12); } b.click(); } return true;
  }
  aimed(b, now = 0) { this.hit?.classList.remove('aimed'); this.hit = b; this.hit0 = now; this.again = false; b?.classList.add('aimed'); }
  get help() { return HELP[this.round.help]; }
  // ---- setting up each shot
  startHole(resume) {
    const R = this.round, d = this.range ? RANGE : HOLES[R.i]; this.H = new Hole(d, R.tee); this.w.load(this.H); this.makeMap();
    if (!resume) { R.strokes = 0; R.putts = 0; R.ball = null; } const q = R.ball || this.H.tee; this.b = newBall(q.x, this.H.h(q.x, q.z), q.z);
    const a = Math.random() * 6.28, m = this.range || R.focus ? 0 : Math.round(Math.random() * (R.help === 'relaxed' ? 6 : 11)); this.wind = [Math.cos(a) * m * .489, Math.sin(a) * m * .489]; this.windMph = m;
    $(this.root, '.hn').textContent = this.range ? 'R' : d.n; $(this.root, '.hname').textContent = d.name; $(this.root, '.hinfo').textContent = this.range ? 'Hit as many as you like' : `Par ${d.par}, ${holeYards(d, R.tee)} yards`;
    this.w.setBall(this.b); if (resume || this.range) return this.aimShot(true);
    this.st = 'tour'; this.tt = 0; this.toast(`Hole ${d.n}: ${d.name}`, d.tip, 0); say(`Hole ${d.n}. ${d.name}. Par ${d.par}. ${d.tip}`); this.w.flyover(0); this.w.cutTo(); this.status();
  }
  carry(c) { const lie = this.lie(), k = REACH[this.round.reach].k; let f = 1; if (lie === S.ROUGH) f = c.kind === 'wood' ? .74 : .88; if (lie === S.SAND) f = c.id === 'SW' ? .8 : c.kind === 'wood' ? .45 : .62; return c.c * k * f; }
  lie() { return this.range ? S.TEE : this.H.surf(this.b.x, this.b.z); }
  pinD() { return Math.hypot(this.H.pin.x - this.b.x, this.H.pin.z - this.b.z); }
  aimShot(snap) {
    this.st = 'aim'; this.toast(); this.w.clearTrail(); const b = this.b, H = this.H, lie = this.lie(), pd = this.pinD(); b.state = 'rest'; this.kind = 'full';
    if (this.range) { this.club ||= CLUBS[4]; const q = H.along(200); this.aim = Math.atan2(q.x - b.x, -(q.z - b.z)); this.power = 1; }
    else if (lie === S.GREEN || lie === S.FRINGE && pd < 12) { this.club = CLUBS[9]; this.kind = 'putt'; this.readPutt(); }
    else this.plan(pd, lie);
    this.tip = this.range ? null : this.club; this.show(snap); this.wt?.arm(); this.root.classList.toggle('putting', this.kind === 'putt');
  }
  to(x, z) { return Math.atan2(x - this.b.x, -(z - this.b.z)); }
  sim(club, power, aim, rec) { const b = newBall(this.b.x, this.b.y, this.b.z); launch(b, { club, carry: this.carry(club) * power, aim }); run(b, this.H, this.wind, null, 1 / 60, rec); return b; }
  plan(pd, lie) {
    const H = this.H, tee = lie === S.TEE, bag = CLUBS.slice(tee ? 0 : lie === S.SAND ? 3 : 1, 9), far = bag[0]; let done = false;
    if (this.carry(far) * 1.06 >= pd) {
      this.aim = this.to(H.pin.x, H.pin.z); const list = bag.filter(c => this.carry(c) * (c.chk > .3 ? 1 : 1.04) >= pd * .97).reverse(); if (!list.length) list.push(far);
      for (const c of list.slice(0, 4)) { this.club = c; this.power = this.fit(c, pd); if (!this.wet(c, this.power, this.aim, .9)) break; }
      if (pd < 34) this.club = CLUBS[8]; this.kind = this.club.id === 'SW' && pd < 34 ? 'chip' : 'full'; if (this.kind === 'chip') this.power = this.fit(this.club, pd); done = true;
    }
    if (!done) {
      const here = H.near(this.b.x, this.b.z).d; let best = null;
      for (const c of bag) { const reach = this.carry(c), q = H.along(Math.min(H.len, here + reach * 1.05)), a = this.to(q.x, q.z), e = this.sim(c, 1, a), su = H.surf(e.x, e.z), left = Math.hypot(H.pin.x - e.x, H.pin.z - e.z); const sc = left + (e.state === 'water' || su === S.OB ? 400 : su === S.SAND ? 45 : su === S.ROUGH ? 22 : 0) + (e.clipped ? 60 : 0) + (this.wet(c, 1, a, 1.12) || this.wet(c, 1, a, .9) ? 90 : 0); if (!best || sc < best.sc - 3) best = { sc, c, a }; }
      this.club = best.c; this.aim = best.a; this.power = 1;
    }
  }
  /** Would a slightly long or short one find water? */
  wet(c, p, a, k) { return this.sim(c, p * k, a).state === 'water'; }
  fit(c, dist) { let lo = .06, hi = 1; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, e = this.sim(c, m, this.aim), d = (e.x - this.b.x) * Math.sin(this.aim) - (e.z - this.b.z) * Math.cos(this.aim); d < dist ? lo = m : hi = m; } return (lo + hi) / 2; }
  readPutt() {
    const H = this.H, pd = this.pinD(), a0 = this.to(H.pin.x, H.pin.z), roll = (a, v, rec) => { const b = newBall(this.b.x, this.b.y, this.b.z); launch(b, { club: CLUBS[9], putt: v, aim: a }); return run(b, H, [0, 0], .1, 1 / 60, rec); };
    const up = (H.pin.y - this.b.y) / DEC; let best = null; const v0 = puttSpeed(Math.max(.3, pd + .45 + Math.max(-pd * .8, up)));
    for (const k of [1, .92, 1.08, .84, 1.17, 1.3]) for (let i = 0; i < 27; i++) { const a = a0 + (i % 2 ? 1 : -1) * ((i + 1) >> 1) * .012, b = roll(a, v0 * k), miss = b.state === 'holed' ? 0 : Math.hypot(b.x - H.pin.x, b.z - H.pin.z), sc = miss + Math.abs(a - a0) * .5 + Math.abs(k - 1) * .1; if (!best || sc < best.sc) best = { sc, a, v: v0 * k }; if (b.state === 'holed' && i < 3 && k === 1) break; }
    this.pv = best.v; const off = Math.tan(best.a - a0) * pd * 36; this.read = Math.abs(off) < 2.5 ? 'Straight' : `Aim ${Math.abs(off) < 18 ? Math.round(Math.abs(off)) + ' in' : (Math.abs(off) / 12).toFixed(1) + ' ft'} ${off > 0 ? 'right' : 'left'} of the hole`; this.plays = this.pv ** 2 / (2 * .62) - .45;
    this.aim = this.round.help === 'relaxed' ? best.a : a0; this.power = 1; this.scale = Math.sqrt(2 * .62 * Math.max(this.plays * 1.7, 3)); this.roll = roll;
  }
  show(snap) {
    let land = null, pre = null;
    if (this.kind === 'putt') { if (this.round.help !== 'honest') { pre = []; this.roll(this.aim, this.pv, pre); } }
    else { const b = this.sim(this.club, this.power, this.aim); land = b.land || [b.x, b.z]; }
    this.w.address({ ball: this.b, aim: this.aim, club: this.club, kind: this.kind, preview: pre, land, snap }); this.land = land; this.status(); this.need();
  }
  turn(s) { if (this.st !== 'aim' || this.m) return; this.aim += s * (this.kind === 'putt' ? .006 : .017); this.show(); }
  /** First and last club that make sense from here. */
  span() { return [this.lie() === S.TEE ? 0 : 1, this.range ? 8 : 9]; }
  changeClub(s) { this.setClub(clamp(CLUBS.indexOf(this.club) + s, ...this.span())); }
  openBag() {
    if (this.st !== 'aim' || this.m || !this.over.hidden) return; const [a, b] = this.span(), pd = this.pinD();
    this.sheet(`<h2>Golf bag</h2><p>${this.range ? 'Pick any club.' : `${this.kind === 'putt' || pd < 12 ? ft(pd) : Math.round(pd) + ' yards'} to the hole.`}${this.tip ? ` My pick is the ${this.tip.name.toLowerCase()}.` : ''}</p><div class="clubs">${CLUBS.map((c, i) => i < a || i > b ? '' : `<button data-club="${i}" class="${c === this.club ? 'on' : ''}" aria-pressed="${c === this.club}"><strong>${c.name}</strong><span>${c.kind === 'putter' ? 'On the green' : `Flies ${Math.round(this.carry(c))} yds`}</span>${c === this.tip ? '<em>My pick</em>' : ''}</button>`).join('')}</div><div class="row"><button data-a="shut">Keep the ${this.club.name.toLowerCase()}</button></div>`);
    this.wire(); this.over.querySelectorAll('[data-club]').forEach(x => x.onclick = () => { const i = +x.dataset.club; this.shut(); this.setClub(i); this.wt?.arm(); say(CLUBS[i].name); });
  }
  setClub(j) {
    if (this.st !== 'aim' || this.m) return; const i = CLUBS.indexOf(this.club); if (i === j) return; this.club = CLUBS[j];
    if (this.club.kind === 'putter') { this.kind = 'putt'; this.readPutt(); } else { const pd = this.pinD(); this.kind = !this.range && this.club.id === 'SW' && pd < 34 ? 'chip' : 'full'; this.power = this.range ? 1 : this.carry(this.club) > pd * .95 ? this.fit(this.club, pd) : 1; if (this.kind !== 'putt' && i === 9) this.aim = this.to(this.H.pin.x, this.H.pin.z); } fx.tick(); this.show();
  }
  status() {
    const r = this.root, R = this.round, aim = this.st === 'aim', lie = this.lie(), pd = this.pinD(), putt = this.kind === 'putt'; this.seen();
    $(r, '.hud').dataset.st = this.st; $(r, '.lie strong').textContent = this.range ? 'Range' : putt ? ft(pd) : Math.round(pd) + ' yds'; $(r, '.lie span').textContent = this.range ? 'Flags every 50 yards' : `${LIE[lie]}, shot ${R.strokes + 1}`;
    $(r, '.cn').textContent = $(r, '.bag b').textContent = this.club?.name || ''; $(r, '.bag').hidden = !aim; const pl = R.scores.filter(Boolean), tot = pl.reduce((s, x) => s + x.s - x.par, 0); $(r, '.tot').textContent = this.range ? 'Practice' : R.focus && R.cam ? `Clean ${R.clean} of ${R.cam}` : pl.length ? `${rel(tot)} thru ${pl.length}` : 'First hole';
    const wa = Math.atan2(this.wind[0], -this.wind[1]) - (this.aim || 0); $(r, '.wind svg').style.transform = `rotate(${wa}rad)`; $(r, '.wind span').textContent = this.windMph ? this.windMph + ' mph' : 'Calm'; $(r, '.wind').hidden = this.range;
    const g = $(r, '.go'), tap = this.tapping, m = $(r, '.msg'); g.hidden = aim && !tap && !this.m; $(r, '.meter').hidden = !(tap && aim);
    g.textContent = this.st === 'tour' ? 'Tee off' : this.st === 'fly' ? 'Skip' : this.m ? (this.m.s === 1 ? 'Set power' : 'Strike') : putt ? 'Putt' : this.kind === 'chip' ? 'Chip' : 'Swing';
    const hint = putt ? (R.help === 'honest' ? '' : this.read + '. ') + (Math.abs(this.plays - pd) > 1 ? `Plays like ${ft(this.plays)}.` : '') : this.power < .97 ? `A ${Math.round(this.power * 100)} percent ${this.kind === 'chip' ? 'chip' : 'swing'} gets there.` : 'Make your normal full swing.';
    if (aim) { if (tap) m.textContent = this.m ? '' : hint; else if (this.input === 'phone') m.textContent = link.peers.some(p => p.role === 'camera') ? hint + ' Swing in front of your phone.' : 'Open this page on your phone and choose "Use this phone as the camera".'; else m.textContent = (this.camMsg || 'Starting the camera') + '. ' + hint; } else m.textContent = '';
    const sug = $(r, '.sug'); sug.style.left = (putt ? this.pv / this.scale : this.power) / 1.12 * 100 * .86 + 12 + '%'; sug.hidden = R.help === 'honest';
  }
  need() { const mode = this.kind === 'full' ? 'full' : 'mini'; setNeed({ mode, driver: this.club.id === 'D', club: this.club.name, left: !!this.p.left, heightIn: this.p.heightIn }); if (this.wt && (this.wt.mode !== mode || this.wt.phase === 'cool')) { this.wt.mode = mode; this.wt.arm(); } if (this.wt) this.wt.chip = this.kind === 'chip'; if (this.wt) this.wt.driver = this.club.id === 'D'; }
  // ---- ways to swing
  async setInput(v) {
    this.input = v; if (!this.own) save(s => { s.profile.input = v; s.profile.t = Date.now(); }); const box = $(this.root, '.cam'); box.hidden = v !== 'camera'; if (v !== 'camera') { this.live?.stop(); this.live = this.wt = null; if (this.H) this.status(); return; }
    this.live = new Live($(box, 'video'), $(box, 'canvas')); this.live.mirror = true; const p = this.p;
    this.wt = new Watcher({ left: p.left, view: this.round.view || 'auto', heightIn: p.heightIn, mode: this.kind === 'putt' || this.kind === 'chip' ? 'mini' : 'full', wait: .5, keep: false, on: {
      trace: (x, h, e) => this.trace(x, h, e), state: (s, t) => { this.camMsg = t; this.camSt = s; if (this.st === 'aim') { this.status(); if (s === 'ready' && this.input === 'camera' && !this.tapping && this.over.hidden) { beep(990, .15); say('Ready'); } } }, swing: (_, r) => this.fromCamera(pack(r)), mini: m => this.fromCamera({ k: 'mini', speed: m.speed, side: m.side }) } });
    this.live.watcher = this.wt; this.live.point = f => this.pointer(f); try { await this.live.start({ onProgress: t => { if (t) { this.camMsg = t; this.status(); } } }); } catch (e) { this.live?.stop(); this.live = this.wt = null; this.camMsg = null; this.setInput('tap'); this.toast('Camera off', cameraProblem(e) + ' You can keep playing with the Swing button.', 7000); }
  }
  press() {
    if (!this.over.hidden) return; if (this.st === 'tour') return this.aimShot(true); if (this.st === 'fly') { this.fast = true; return; } if (this.st !== 'aim' || !this.tapping) return;
    if (!this.m) { this.m = { s: 1, t: 0, x: 0 }; this.status(); return; }
    if (this.m.s === 1) { this.m.p = clamp(this.m.x, .03, 1.12); this.m.s = 2; $(this.root, '.pw').style.width = this.m.p / 1.12 * 86 + '%'; this.status(); return; }
    this.strike(clamp(this.m.x / .11, -1.6, 1.6));
  }
  meter(dt) {
    const m = this.m, mk = $(this.root, '.mk'), pos = x => 12 + x / 1.12 * 86 + '%'; if (!m) { mk.style.left = pos(0); return; } m.t += dt; const sp = this.kind === 'full' ? 1.0 : .8;
    if (m.s === 1) { m.x = m.t * sp; if (m.x > 1.12) m.x = 2.24 - m.x; if (m.x < -.02) { this.m = null; $(this.root, '.pw').style.width = 0; this.status(); return; } $(this.root, '.pw').style.width = Math.max(0, m.x) / 1.12 * 86 + '%'; } else { m.x -= dt * sp * 1.15; if (m.x < -.12) return this.strike(-1.6); } mk.style.left = pos(m.x);
  }
  strike(acc) { const p = this.m.p; this.m = null; $(this.root, '.pw').style.width = 0; const k = this.help.k; this.fire({ power: p, aimOff: acc * .07 * k, tilt: acc * .24 * k, loft: 0 }, false, Math.abs(acc) < .2 ? 'Pure strike' : ''); }
  /** A real swing from this camera or from the phone. */
  fromCamera(d) {
    if (this.st !== 'aim' || !this.over.hidden || this.tapping) return; const k = this.help.k, h0 = this.help.pace, pace = d.k !== 'mini' ? h0 : d.side === true ? Math.max(.5, h0 * .9) : h0 * .6; let o, note = '';
    if (d.k === 'mini' && this.kind === 'putt') { const v = (clamp(+d.speed || 0, 1, 400) + 3) / 36 * 3.7, want = this.pv; o = { power: (v + (want - v) * pace) / this.scale, aimOff: gauss() * .012 * k, tilt: 0, loft: 0 }; note = v < want * .7 ? 'Your stroke was a bit short.' : v > want * 1.35 ? 'Your stroke was a bit long.' : 'Lovely pace.'; }
    else if (d.k === 'mini') { const hand = (+d.speed || 0) * .0568, p = clamp(hand / Math.max(9, this.pace('face') || 13), .05, 1) ** 1.6; o = { power: p + (this.power - p) * pace, aimOff: gauss() * .03 * k, tilt: 0, loft: 0 }; }
    else if (d.k === 'full' && d.e) {
      const view = d.view === 'dtl' ? 'dtl' : 'face', hand = clamp(+d.hand || 0, 1, 60); this.learn(view, hand); const raw = clamp(hand / (this.pace(view) || hand), .1, 1.12) ** 1.35, n = x => clamp(+d.e[x] || 0, -2, 2), base = clamp(raw + n('dp'), .08, 1.12);
      if (this.round.focus) return this.focusShot(d, base + (this.power - base) * pace);
      const fat = Math.min(1, n('fat')) * k, thin = Math.min(1, n('thin')) * k; o = { power: (base + (this.power - base) * pace) * (1 - .45 * fat), tilt: this.dir * n('curve') * .36 * k + gauss() * n('spread') * .2 * k, aimOff: this.dir * n('push') * .08 * k + gauss() * n('spread') * .05 * k, loft: 0 };
      if (thin > .55) { o.loft = -this.club.a * .7; o.power *= .8; note = 'Topped it. '; } else if (thin > .25) { o.loft = -4 * thin; note = 'Caught it thin. '; } else if (fat > .4) note = 'A bit fat. '; this.round.cam++;
      const F = FAULTS[d.fault]; if (F) { this.round.faults[d.fault] = (this.round.faults[d.fault] || 0) + 1; note += F.cue; } else note += 'Good swing. Do that again.';
    } else return;
    this.fire(o, true, note);
  }
  /** Daily holes: only the fault you are working on touches the ball, with no luck mixed in, so cause and effect are plain. */
  focusShot(d, power) {
    const R = this.round, id = R.focus, F = FAULTS[id], hit = (Array.isArray(d.f) ? d.f : []).find(x => x[0] === id), o = { power, tilt: 0, aimOff: 0, loft: 0 }; R.cam++; let what = '';
    if (!hit) { R.clean = (R.clean || 0) + 1; o.power *= 1.03; return this.fire(o, true, 'Clean swing. That is why it flew straight.'); }
    // every miss is big enough to see from across the room
    const s = clamp(+hit[1] || 0, .7, 1), x = F.effect, side = R.cam % 2 ? 1 : -1, fat = (x.fat || 0) * s, thin = (x.thin || 0) * s;
    if (fat && fat >= thin) { o.power *= 1 - clamp(.2 + fat * .5, .25, .6); what = 'You caught the ground first'; }
    else if (thin > .3) { o.loft = -this.club.a * .7; o.power *= .18; what = 'You topped it'; } else if (thin) { o.loft = -4; o.power *= .72; what = 'You caught it thin'; }
    else if (x.curve) { o.tilt = this.dir * Math.max(.4, x.curve * s * .6); what = 'It curved away'; } else if (x.push) { o.aimOff = this.dir * .12; what = 'It started off line'; }
    else if (x.spread) { o.tilt = side * .4; what = 'It wandered off line'; } else { o.power *= .72; what = 'It came up short'; }
    R.faults[id] = (R.faults[id] || 0) + 1; this.fire(o, true, `${what}. ${F.cue}`);
  }
  fire(o, fast, note) {
    this.note = note; this.st = 'swing'; this.from = { x: this.b.x, y: this.b.y, z: this.b.z, lie: this.lie() }; this.dist0 = this.pinD(); if (!this.range) { this.round.strokes++; if (this.kind === 'putt') this.round.putts++; } this.status(); this.toast();
    this.w.swing(fast, () => { launch(this.b, this.kind === 'putt' ? { club: this.club, putt: o.power * this.scale, aim: this.aim + o.aimOff } : { club: this.club, carry: this.carry(this.club) * o.power, aim: this.aim + o.aimOff, tilt: o.tilt, loft: o.loft }); this.kind === 'putt' ? fx.putt() : fx.hit(clamp(o.power, .2, 1)); this.st = 'fly'; this.fast = false; this.acc = 0; this.w.clearTrail(); this.dry = { ...this.from }; this.cut = false; this.lb = 0; this.status(); });
  }
  // ---- every frame
  tick(dt) {
    if (this.st === 'tour') { this.tt += dt / 7; if (this.tt >= 1) this.aimShot(true); else this.w.flyover(this.tt); }
    if (this.st === 'aim' && this.tapping) this.meter(dt);
    if (this.st === 'fly') {
      const b = this.b; this.acc += dt * (this.fast ? 5 : b.roll && this.kind !== 'putt' ? 1.5 : 1);
      while (this.acc > 1 / 120 && b.state === 'move') { this.acc -= 1 / 120; step(b, 1 / 120, this.H, this.wind, this.range ? null : this.help.cup); const s = this.H.surf(b.x, b.z); if (s !== S.WATER && s !== S.OB) { this.dry.x = b.x; this.dry.z = b.z; } if (b.clipped && !this.tk) { this.tk = 1; fx.tree(); } if (b.bounces > this.lb) { this.lb = b.bounces; if (b.bounces < 4) fx.land(); } }
      this.w.setBall(b, true); const far = Math.hypot(b.x - this.from.x, b.z - this.from.z), long = this.club.kind !== 'putter' && this.carry(this.club) * .5 > 30 && this.kind === 'full', stage = long && b.t < 2.1 ? 'tee' : 'chase'; this.w.flightCam(b, [this.H.pin.x, this.H.pin.z], this.kind === 'chip' && b.t < .8 ? 'tee' : stage); if (long && stage === 'chase' && !this.cut) { this.cut = true; this.w.cutTo(); }
      if (b.state !== 'move') { this.tk = 0; this.rest(far); }
    }
    this.w.frame(dt); this.label(); this.drawMap();
  }
  rest(far) {
    const b = this.b, R = this.round, H = this.H; this.st = 'rest'; let head = '', sub = this.note || '', wait = 2600;
    if (this.range) { const c = b.land ? Math.hypot(b.land[0] - this.from.x, b.land[1] - this.from.z) : far, q = H.tee, side = (b.x - q.x) * q.nx + (b.z - q.z) * q.nz; head = `${Math.round(c)} yards in the air`; sub = `${Math.round(far)} in all, ${Math.abs(side) < 4 ? 'dead straight' : Math.abs(Math.round(side)) + ' yards ' + (side > 0 ? 'right' : 'left')}. ${sub}`; this.toast(head, sub, 0); say(head); return this.later(3000, () => { this.b = newBall(q.x, H.h(q.x, q.z), q.z); this.w.setBall(this.b); this.aimShot(true); }); }
    const D = HOLES[R.i];
    if (b.state === 'holed') return this.holed();
    const su = H.surf(b.x, b.z);
    if (b.state === 'water' || su === S.OB) {
      const w = b.state === 'water'; if (w) fx.splash(); R.strokes++; head = w ? 'In the water' : 'Out of bounds'; sub = 'One penalty stroke. Dropping near where it went in. ' + sub; let x = this.dry.x, z = this.dry.z; const m = Math.hypot(this.from.x - x, this.from.z - z) || 1, ux = (this.from.x - x) / m, uz = (this.from.z - z) / m; for (let i = 0; i < 200; i++) { const s = H.surf(x, z), a = H.surf(x + ux * 2, z + uz * 2); if (s !== S.WATER && s !== S.OB && s !== S.SAND && a !== S.WATER && !H.treeNear(x, H.h(x, z) + 1, z)) break; x += ux; z += uz; if (i >= m) { x = this.from.x; z = this.from.z; break; } } this.b = newBall(x, H.h(x, z), z); wait = 3400;
    } else {
      const pd = this.pinD(); if (this.kind === 'putt') { head = pd < 1 ? 'So close' : `${ft(pd)} left`; }
      else { const good = su === S.GREEN ? 'On the green' : su === S.FAIR ? 'In the fairway' : `In the ${LIE[su].toLowerCase()}`; head = `${Math.round(far)} yards. ${good}`; if (b.clipped) sub = 'It caught a tree. ' + sub; }
      if (su === S.GREEN && this.kind !== 'putt' && this.dist0 > 40) fx.clap();
      if (R.help === 'relaxed' && su === S.GREEN && pd < 1) { R.strokes++; R.putts++; this.toast(head, 'That one is good. Tap-in counted.', 0); this.w.setBall(this.b); return this.later(1500, () => this.holed(true)); }
    }
    this.w.setBall(this.b); this.toast(head, sub, 0); say(head + '. ' + (this.input === 'tap' ? '' : this.note || ''));
    if (R.help !== 'honest' && R.strokes >= D.par * 2) { this.toast('Pick it up', `That is the ${D.par * 2}-shot limit for this hole. On to the next.`, 0); R.strokes = D.par * 2; return this.later(2600, () => this.holed(true, true)); }
    R.ball = { x: this.b.x, z: this.b.z }; this.keep(); this.later(wait, () => this.nextShot());
  }
  later(ms, f) { clearTimeout(this.lt); this.lt = setTimeout(() => { if (!this.dead) f(); }, ms); }
  keep() { if (!this.range && !this.own) save(s => { this.round.t = Date.now(); s.round = this.round; }); }
  holed(quiet, up) {
    const R = this.round, D = HOLES[R.i], n = R.strokes, d = n - D.par, name = up ? 'Picked up' : n === 1 ? 'Hole in one' : NAMES[d] || (d < -3 ? 'Unbelievable' : rel(d)); if (!quiet) { fx.cup(); } if (d <= 0 && !up) fx.clap(); this.st = 'holed';
    R.scores[R.i] = { s: n, p: R.putts, par: D.par }; R.ball = null; R.strokes = 0; const last = R.i >= R.to; if (last) R.done = true; else R.i++; if (last && !this.own) save(s => { const pl = R.scores.filter(Boolean); s.best.push({ id: R.id, n: pl.length, s: pl.reduce((a, x) => a + x.s, 0), par: pl.reduce((a, x) => a + x.par, 0), tee: R.tee, help: R.help, cam: R.cam }); }); this.keep(); this.toast(name, `${n} shots on a par ${D.par}`, 0); say(name); this.status();
    this.later(quiet ? 1400 : 2300, () => { this.toast(); this.afterHole(last); });
  }
  // ---- overlays
  sheet(html) { this.over.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; this.over.hidden = false; this.over.classList.toggle('far', this.input === 'camera'); if (this.input === 'camera') $(this.over, '.sheet').insertAdjacentHTML('beforeend', '<p class="raise">Raise one hand to point. Hold it on a button to press it.</p>'); $(this.over, 'button.main,button')?.focus(); }
  shut() { this.over.hidden = true; this.over.innerHTML = ''; }
  card(why) {
    const R = this.round; if (this.range) return; const half = (a, b, lab) => { const hs = HOLES.slice(a, b), sc = hs.map((h, i) => R.scores[a + i]), sum = f => sc.reduce((s, x) => s + (x ? f(x) : 0), 0); return `<div class="scroll"><table class="card"><thead><tr><th>Hole</th>${hs.map(h => `<th>${h.n}</th>`).join('')}<th>${lab}</th></tr></thead><tbody><tr><td>Par</td>${hs.map(h => `<td>${h.par}</td>`).join('')}<td>${hs.reduce((s, h) => s + h.par, 0)}</td></tr><tr class="you"><td>You</td>${sc.map(x => `<td>${x ? `<b class="${x.s < x.par ? 'under' : x.s === x.par ? 'even' : 'over'}">${x.s}</b>` : ''}</td>`).join('')}<td><b>${sum(x => x.s) || ''}</b></td></tr></tbody></table></div>`; };
    const pl = R.scores.filter(Boolean), tot = pl.reduce((s, x) => s + x.s, 0), d = pl.reduce((s, x) => s + x.s - x.par, 0), putts = pl.reduce((s, x) => s + x.p, 0), top = Object.entries(R.faults).sort((a, b) => b[1] - a[1])[0], F = top && FAULTS[top[0]];
    const title = why === 'end' ? `You shot ${tot}` : why === 'next' ? `${d ? Math.abs(d) + (d > 0 ? ' over' : ' under') + ' par' : 'Level par'} after ${pl.length} hole${pl.length > 1 ? 's' : ''}` : 'Scorecard', nx = HOLES[R.i];
    this.sheet(`<h2>${title}</h2>${why === 'end' ? `<p>${d === 0 ? 'Level par.' : `${Math.abs(d)} ${d > 0 ? 'over' : 'under'} par`}, with ${putts} putts.</p>` : ''}${R.from < 9 ? half(0, 9, 'Out') : ''}${R.to > 8 ? half(9, 18, 'In') : ''}
${why === 'end' && R.focus && R.cam ? `<p class="tipbox"><strong>${R.clean || 0} of your ${R.cam} full swings were clean.</strong> ${R.clean > R.cam / 2 ? 'You can see what that does to the ball.' : FAULTS[R.focus].cue}</p>` : why === 'end' && F && !R.focus ? `<p class="tipbox"><strong>Work on this next: ${F.t.toLowerCase()}.</strong> It showed up in ${top[1]} of ${R.cam} swings. ${F.fix}</p>` : ''}
<div class="row">${why === 'next' ? `<button class="main" data-a="next">Play hole ${nx.n}, ${nx.name}</button>` : why === 'end' ? '<button class="main" data-a="exit">Finish</button>' : '<button class="main" data-a="shut">Back to the hole</button>'}${why === 'next' ? `<button data-a="exit">${this.own ? 'Stop here' : 'Save and leave'}</button>` : ''}</div>`);
    this.wire();
  }
  menu() {
    if (this.m) this.m = null; const o = (v, t, d) => `<label class="opt"><input type="radio" name="inp" value="${v}" ${this.input === v ? 'checked' : ''}><span><strong>${t}</strong>${d}</span></label>`;
    this.sheet(`<h2>${this.range ? 'Driving range' : 'Menu'}</h2><fieldset><legend>How you swing</legend>${o('tap', 'Swing button', 'Tap for power, tap again for accuracy.')}${o('camera', 'This camera', 'Make a real swing in front of this device.')}${o('phone', 'My phone is the camera', 'Best for TV. Your phone watches, this screen plays.')}</fieldset>
<div class="row"><button class="main" data-a="shut">Keep playing</button>${this.range ? '' : '<button data-a="card">Scorecard</button>'}<button data-a="full">Full screen</button><button data-a="voice">Voice ${state().profile.voice ? 'on' : 'off'}</button><button data-a="exit">${this.range || this.own && !this.saves ? 'Leave' : 'Save and leave'}</button></div><p class="fine">Keys: space to swing, left and right to aim, up and down to change club, F for full screen, C for the scorecard. Version 6.</p>`);
    this.over.querySelectorAll('[name=inp]').forEach(i => i.onchange = () => this.setInput(i.value)); this.wire();
  }
  wire() { this.over.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (a === 'full') return this.full(); if (a === 'voice') { save(s => s.profile.voice = !s.profile.voice); b.textContent = 'Voice ' + (state().profile.voice ? 'on' : 'off'); if (!state().profile.voice) hush(); return; } this.shut(); if (a === 'next') this.startHole(false); if (a === 'card') this.card(); if (a === 'exit') this.exit(); }); }
  full() { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else this.root.requestFullscreen?.().catch(() => this.toast('Full screen is not available here', 'Your TV app may already fill the screen.', 3500)); }
  exit() { this.keep(); this.dispose(); this.onExit?.(this.round); }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); clearTimeout(this.lt); clearTimeout(this.tot); removeEventListener('keydown', this.key); this.ro.disconnect(); this.live?.stop(); this.un.forEach(f => f()); hush(); setRole(''); setNeed(null); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); this.w.dispose(); this.wl?.release?.(); this.root.innerHTML = ''; }
  toast(a, b, ms = 3000) { const t = $(this.root, '.toast'); clearTimeout(this.tot); if (!a) { t.hidden = true; return; } $(t, 'strong').textContent = a; $(t, 'span').textContent = b || ''; t.hidden = false; if (ms) this.tot = setTimeout(() => t.hidden = true, ms); }
  label() { const f = $(this.root, '.flag'); if (this.range || this.st !== 'aim' || this.kind === 'putt') { f.hidden = true; return; } const P = this.H.pin, q = this.w.project(P.x, P.y + 4.4, P.z); f.hidden = !q.on; if (q.on) { f.style.left = q.x * 100 + '%'; f.style.top = q.y * 100 + '%'; const t = Math.round(this.pinD()) + ' yds'; if (f.firstChild.textContent !== t) f.firstChild.textContent = t; } }
  makeMap() { const c = this.map, H = this.H, im = this.w.group.children[0].material.map.image; let a = 1e9, b = -1e9; for (const p of H.line) { a = Math.min(a, p.x); b = Math.max(b, p.x); } a -= 48; b += 48; const z0 = H.line[H.line.length - 1].z - 30, z1 = 14 - H.d0 * .0, W = b - a, L = z1 - z0; c.width = 300; c.height = Math.round(clamp(300 * L / W, 420, 700)); const k = Math.min(c.width / W, c.height / L); this.mp = { x: x => (x - (a + b) / 2) * k + c.width / 2, z: z => (z - z0) * k + (c.height - L * k) / 2, k }; const o = this.mi = document.createElement('canvas'); o.width = c.width; o.height = c.height; const g = o.getContext('2d'); g.fillStyle = '#3f7a35'; g.fillRect(0, 0, o.width, o.height); g.drawImage(im, this.mp.x(H.minX), this.mp.z(H.minZ), (H.maxX - H.minX) * k, (H.maxZ - H.minZ) * k); g.fillStyle = 'rgba(30,74,44,.55)'; for (const t of H.trees) { g.beginPath(); g.arc(this.mp.x(t.x), this.mp.z(t.z), t.r * k, 0, 7); g.fill(); } }
  drawMap() { const c = this.map, g = c.getContext('2d'), m = this.mp, b = this.b; if (this.st === 'fly' && (this.mt = (this.mt || 0) + 1) % 3) return; g.drawImage(this.mi, 0, 0); const dot = (x, z, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(m.x(x), m.z(z), r, 0, 7); g.fill(); }; if (this.st === 'aim' && this.land) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([8, 7]); g.beginPath(); g.moveTo(m.x(b.x), m.z(b.z)); g.lineTo(m.x(this.land[0]), m.z(this.land[1])); g.stroke(); g.setLineDash([]); g.lineWidth = 3; g.beginPath(); g.arc(m.x(this.land[0]), m.z(this.land[1]), 9, 0, 7); g.stroke(); } if (!this.range) dot(this.H.pin.x, this.H.pin.z, 7, '#e0352b'); dot(b.x, b.z, 9, '#12301f'); dot(b.x, b.z, 6.5, '#fff'); }
}
const DEC = .081;                                                              // height change that costs one yard of roll on these greens
/** Shrink an analyzed swing to what the game needs. Small enough to send from phone to TV. */
export function pack(r) { const e = swingEffects(r, r.m.hand), q = n => Math.round(n * 100) / 100; return { k: 'full', view: r.view, hand: q(r.m.hand), score: r.score, fault: r.faults[0]?.id || '', f: r.faults.map(f => [f.id, q(f.s)]), e: { dp: q(Math.min(0, e.power - 1)), curve: q(e.curve), push: q(e.push), thin: q(e.thin), fat: q(e.fat), spread: q(e.spread) } }; }
