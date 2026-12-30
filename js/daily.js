// Today's session: warm up, one drill game, ten real swings, three holes. Hands free once the camera is on.
import { Live, Watcher, cameraProblem } from './capture.js';
import { FAULTS, DRILLS } from './faults.js';
import { GAMES, Reps, rackSize } from './games.js';
import { SWINGS, PASS, DAYS, WEEK, Score, dayKey, record, pickNext, viewNeeded, dueCheck, finishTest, finishRecheck, recurring, setFocus, weekDays } from './plan.js';
import { HOLES } from './course.js';
import { newRound } from './play.js';
import { drillHTML } from './lab.js';
import { state, save, savePlan, addSpeed } from './store.js';
import { say, hush, beep, fx, unlock } from './sound.js';

const $ = (r, s) => r.querySelector(s), $$ = (r, s) => [...r.querySelectorAll(s)];
const DRILL_TIME = 180, one = a => a[Math.floor(Math.random() * a.length)];
const MOVES = [
  { t: 'March on the spot', d: 'Swing your arms. Wake everything up.', s: 25 },
  { t: 'Arm circles', d: 'Big and slow. Change direction halfway.', s: 20 },
  { t: 'Bow and stand', d: 'Hands on your hips. Push your hips back with a flat back, then stand tall.', s: 25 },
  { t: 'Easy turns', d: 'Arms crossed on your chest. Turn gently left and right.', s: 25 },
  { t: 'Slow swings', d: 'Look around you first. Then five slow swings, with no ball.', s: 25 },
];
const STEPS = { base: ['warm', 'base', 'drill', 'holes'], normal: ['warm', 'drill', 'test', 'holes'], check: ['warm', 'test', 'holes'] };
const WHERE = { face: 'Put the camera in front of you, about 10 feet away at hip height, looking at your chest.', dtl: 'Put the camera behind you, about 10 feet away at hip height, looking along your target line.' };
const lower = t => t[0].toLowerCase() + t.slice(1), clean = (b, id) => b.n - (b.by[id] || 0), clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const kindNow = p => viewNeeded(p) ? 'base' : dueCheck(p) ? 'check' : 'normal';
const live = p => p.cur && p.cur.day === dayKey() && p.cur.step !== 'done' ? p.cur : null;
const loopOf = () => state().sessions.filter(s => s.holes).length % 6 * 3;

/** What Today should say about the plan. */
export function planNow() {
  const s = state(), p = s.plan, k = kindNow(p), F = p.focus && FAULTS[p.focus.id], c = live(p), today = s.sessions.some(x => x.day === dayKey()), due = k === 'check' && dueCheck(p);
  const last = p.focus && s.sessions.filter(x => x.focus === p.focus.id && x.id >= p.focus.since && x.kind !== 'base').at(-1);
  return { kind: k, week: weekDays(s.sessions), cta: c ? 'Carry on with today\'s session' : today ? 'Do another session' : 'Start today\'s session', last,
    title: k === 'base' ? 'Find your one thing' : due ? `Is it still gone? ${FAULTS[due.id].t}` : F.t,
    text: k === 'base' ? `Ten swings ${viewNeeded(p) === 'face' ? 'from the front' : 'from behind'}, so I know what is normal for you. Then we fix one thing.` : due ? 'You fixed this a week ago. Ten swings will tell us.' : p.focus.keep ? 'Nothing keeps going wrong right now. This keeps it that way.' : F.cue };
}

export class Daily {
  /** playHoles(round, input, done) runs the course and calls back with the finished round. */
  constructor(root, { playHoles, from } = {}) { this.root = root; this.playHoles = playHoles; this.p = state().profile; from === 'done' ? this.done() : this.intro(); }
  get plan() { return state().plan; }
  get cur() { return this.plan.cur; }

  // ---- before you start
  intro() {
    this.stop(); this.idle = true; const s = state(), p = this.plan, c = live(p), kind = c?.kind || kindNow(p), n = planNow(), view = c?.view || viewNeeded(p) || (kind === 'check' ? dueCheck(p).view : p.focus.view), F = p.focus && FAULTS[p.focus.id], G = p.focus && GAMES[p.focus.id], a = loopOf(), base = p.focus && p.base[p.focus.view]?.first;
    const row = { warm: ['Warm up', '2 min', 'Five easy moves. I watch and keep time.'], base: ['Ten swings', '4 min', 'Your normal swing. One odd one will not count against you.'], drill: G ? [G.t, '3 min', `A game for this one fault.${s.drillBest[p.focus.id] ? ` Your best run is ${s.drillBest[p.focus.id]} in a row.` : ''}`] : ['A drill game', '3 min', 'Picked for whatever we find.'], test: ['Ten real swings', '3 min', `${PASS} clean ones pass the day.`], holes: ['Three holes', '6 min', `${HOLES[a].name}, ${HOLES[a + 1].name} and ${HOLES[a + 2].name}. Only this one fault affects the ball.`] };
    const now = STEPS[kind].indexOf(c?.step), pass = p.focus ? Object.keys(p.focus.days).length : 0, seen = [...new Set(['face', 'dtl'].flatMap(v => recurring(p, v).map(x => x.id)))];
    this.root.innerHTML = `<section class="band"><div class="wrap two"><div><h1>${n.title}</h1><p class="lead">${n.text}</p>
<ol class="plan">${STEPS[kind].map((k, i) => `<li class="${i < now ? 'was' : ''}"><div><strong>${row[k][0]}</strong><span>${row[k][2]}</span></div><em>${i < now ? 'Done' : row[k][1]}</em></li>`).join('')}</ol>
<div class="row"><button class="main big" id="d-go">${c ? 'Carry on' : 'Turn on the camera and start'}</button>${c ? '<button class="big" id="d-new">Start over</button>' : ''}</div></div>
<div><h2>Before you press it</h2><ul class="ticks"><li>${WHERE[view]}</li><li>Clear eight feet all round, and check the ceiling with a slow swing</li><li>Indoors, use a rolled towel or a short stick, not a real club</li><li>Turn the sound up. It talks you through everything, so you can stay where you are</li></ul>
${F && !p.focus.keep ? `<h2>Fixing it</h2><div class="passes">${Array.from({ length: DAYS }, (_, i) => `<div class="${i < pass ? 'on' : ''}"><b>${i < pass ? 'Passed' : `${PASS} of ${SWINGS}`}</b><span>${i ? 'on another day' : 'clean swings'}</span></div>`).join('')}</div><p>${base ? `You started with ${clean(base, p.focus.id)} clean out of ${base.n}.` : ''}${n.last ? ` Last time it was ${n.last.hit} of ${n.last.n}.` : ''} Pass on two different days and we move on. A week later I check it stayed fixed.</p>` : ''}
${p.fixed.length ? `<h2>Fixed so far</h2><ul class="often">${p.fixed.map(f => `<li><strong>${FAULTS[f.id].t}</strong><span>${f.kept ? 'Checked a week later, still gone' : `Next check ${new Date(f.check).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}</span></li>`).join('')}</ul>` : ''}</div></div></section>
${p.focus ? `<section class="band alt"><div class="wrap"><h2>Work on something else</h2><p>I pick what costs you most. If a coach told you something different, choose that.</p><div class="line"><select id="d-pick" aria-label="What to work on">${seen.length ? `<optgroup label="Seen in your swing">${seen.map(id => opt(id, p)).join('')}</optgroup>` : ''}<optgroup label="Everything else">${Object.keys(FAULTS).filter(id => !seen.includes(id)).map(id => opt(id, p)).join('')}</optgroup></select><button id="d-set">Switch</button></div></div></section>` : ''}`;
    $(this.root, '#d-go').onclick = () => { unlock(); this.begin(); };
    if (c) $(this.root, '#d-new').onclick = () => { savePlan(q => q.cur = null); this.intro(); };
    if (p.focus) $(this.root, '#d-set').onclick = () => { const id = $(this.root, '#d-pick').value; if (id === p.focus.id) return; savePlan(q => { setFocus(q, id); q.cur = null; }); this.intro(); scrollTo(0, 0); };
  }
  begin() {
    this.idle = false;
    const p = this.plan, kind = kindNow(p), due = kind === 'check' && dueCheck(p);
    if (!live(p)) savePlan(q => q.cur = { id: Date.now(), day: dayKey(), kind, step: 'warm', fid: due ? due.id : q.focus?.id || null, view: due ? due.view : q.focus?.view || viewNeeded(q), lists: [], drill: null, test: null });
    this.cur.step === 'holes' ? this.holes() : this.open();
  }
  step(k) { savePlan(q => q.cur.step = k); }
  next() { const c = this.cur, L = STEPS[c.kind]; const k = L[L.indexOf(c.step) + 1] || 'done'; this.step(k); this.run(k); }
  run(k) { this.halt(); ({ warm: () => this.warm(), base: () => this.swings(true), drill: () => this.drill(), test: () => this.swings(false), holes: () => this.holes(), done: () => this.done() })[k](); }

  // ---- the camera screen
  async open() {
    this.stop(); this.root.innerHTML = `<section class="stage daily"><canvas id="d-view"></canvas><video hidden muted playsinline></video>
<div class="dtop"><p class="big" role="status" aria-live="polite">Starting the camera</p><p class="sub"></p><div class="gauge" hidden><i></i></div></div>
<div class="dock" hidden><div class="dn"><b></b><span></span></div><div class="tgs"></div><div class="dn"><b></b><span></span></div></div>
<div class="tools"><button id="d-skip">Skip this part</button><button id="d-voice">Voice ${this.p.voice ? 'on' : 'off'}</button><button id="d-flip">Switch camera</button><button id="d-full">Full screen</button><button id="d-stop">Stop</button></div>
<div class="dcard" hidden></div></section>`;
    const r = this.root, st = $(r, '.stage'); this.big = $(r, '.big'); this.sub = $(r, '.sub'); this.dock = $(r, '.dock');
    $(r, '#d-stop').onclick = () => this.intro(); $(r, '#d-skip').onclick = () => this.skip(); $(r, '#d-voice').onclick = e => { save(s => s.profile.voice = !s.profile.voice); e.target.textContent = 'Voice ' + (this.p.voice ? 'on' : 'off'); if (!this.p.voice) hush(); };
    $(r, '#d-full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : st.requestFullscreen?.().catch(() => { });
    $(r, '#d-flip').onclick = async () => { const l = await this.cam.cameras(), i = l.findIndex(d => d.deviceId === this.cam.id); this.facing = this.facing === 'environment' ? 'user' : 'environment'; const phone = /Mobi|Android|iP/.test(navigator.userAgent); this.startCam({ facing: this.facing, deviceId: phone && l.length < 3 ? null : l[(i + 1) % l.length]?.deviceId }); };
    try { navigator.wakeLock?.request('screen').then(l => this.wl = l).catch(() => { }); } catch { }
    this.cam = new Live($(r, 'video'), $(r, '#d-view')); this.cam.overlay = (g, h) => this.draw(g, h); this.facing = 'user';
    if (await this.startCam({ facing: 'user' })) this.run(this.cur.step);
  }
  /** True as soon as there is a picture. The body tracker keeps loading behind the warm-up. */
  startCam(o) {
    const me = this.cam; me.mirror = o.facing !== 'environment'; this.loading = 'Starting the body tracker';
    return new Promise(ok => {
      const seen = setInterval(() => { if (me.on || this.cam !== me) { clearInterval(seen); ok(this.cam === me); } }, 60);
      me.start({ ...o, onProgress: t => { this.loading = t; if (t && this.wait) this.sub.textContent = t; } }).then(() => { this.loading = ''; if (this.wait) { this.wait(); this.wait = null; } }).catch(e => { clearInterval(seen); ok(false); if (this.cam === me) this.trouble(e); });
    });
  }
  trouble(e) {
    this.halt(); const c = this.cur; this.stopCam();
    this.root.innerHTML = `<section class="band"><div class="wrap"><h1>No camera yet</h1><p class="lead">${esc(cameraProblem(e))}</p><div class="row"><button class="main" id="d-try">Try again</button><a class="btn" href="#swing">Use a video instead</a>${c.fid ? '<button id="d-no">Do today without it</button>' : ''}</div></div></section>`;
    $(this.root, '#d-try').onclick = () => { unlock(); this.open(); }; if (c.fid) $(this.root, '#d-no').onclick = () => this.blind();
  }
  /** Without a camera nothing can be scored, so it says so and gives the drill to do by feel. */
  blind() {
    const id = this.cur.fid, F = FAULTS[id]; this.root.innerHTML = `<section class="band"><div class="wrap lesson"><h1>${F.t}</h1><p class="lead">Do this by feel today. It cannot count toward fixing it, because I cannot see you.</p><p class="cue">${F.cue}</p>${drillHTML(F.drill)}<div class="row"><button class="main" id="d-tap">Play three holes with the button</button><a class="btn" href="#home">Back to Today</a></div></div></section>`;
    $(this.root, '#d-tap').onclick = () => { unlock(); this.step('holes'); this.holes('tap'); };
  }
  tell(t, s = '', sub = '') { this.big.textContent = t; this.big.dataset.s = s; this.sub.textContent = sub; }
  ends(a, al, b, bl) { const [x, y] = $$(this.dock, '.dn'); $(x, 'b').textContent = a; $(x, 'span').textContent = al; $(y, 'b').textContent = b; $(y, 'span').textContent = bl; }
  row(n, f) { const t = $(this.dock, '.tgs'); if (t.children.length !== n) t.innerHTML = '<i></i>'.repeat(n); [...t.children].forEach((e, i) => e.className = f(i)); }

  /** A card that moves on by itself, so nobody has to walk back to the screen. */
  card(html, { secs = 14, label = 'Start', go, voice, stay }) {
    this.halt(); const c = $(this.root, '.dcard'); this.dock.hidden = true; $(this.root, '.gauge').hidden = true; this.tell(''); let left = secs;
    c.innerHTML = `<div class="sheet">${html}<div class="row"><button class="main big" data-go></button>${stay ? '' : '<button class="big" data-wait>Wait</button>'}</div></div>`; c.hidden = false;
    const b = $(c, '[data-go]'), show = () => b.textContent = stay || left == null ? label : `${label} (${left})`, done = () => { clearInterval(this.ct); c.hidden = true; go(); };
    b.onclick = () => { unlock(); done(); }; if (!stay) { $(c, '[data-wait]').onclick = e => { clearInterval(this.ct); left = null; show(); e.target.hidden = true; }; this.ct = setInterval(() => { if (--left <= 0) done(); else show(); }, 1000); } show(); if (voice) say(voice);
  }
  /** Hold until the body tracker is ready. */
  ready(f) { if (!this.loading) return f(); this.tell('Nearly ready', '', this.loading); this.wait = f; }
  every(ms, f) { clearInterval(this.iv); let t = performance.now(); this.iv = setInterval(() => { const n = performance.now(); f((n - t) / 1000); t = n; }, ms); }
  halt() { clearInterval(this.iv); clearInterval(this.ct); this.wait = null; this.w = this.bar = null; if (this.cam) this.cam.watcher = null; const c = $(this.root, '.dcard'); if (c) c.hidden = true; }
  skip() { const k = this.cur.step; hush(); if (k === 'base' || k === 'test') { if (this.cur.lists.length) savePlan(q => q.cur.lists = []); if (k === 'base') return this.intro(); } this.next(); }

  // ---- 1. warm up
  warm() {
    let i = -1, left = 0; this.dock.hidden = false; const go = () => { if (++i >= MOVES.length) { fx.win(); return this.next(); } const m = MOVES[i]; left = m.s; this.tell(m.t, '', m.d); this.row(MOVES.length, j => j < i ? 'down' : ''); say(`${m.t}. ${m.d}`); }; go();
    const show = () => this.ends(i + 1, `of ${MOVES.length}`, clock(Math.max(0, Math.ceil(left))), 'left'); show(); this.every(250, dt => { left -= dt; if (left <= 0) { beep(880, .12); go(); } if (this.cur.step === 'warm') show(); });
  }

  // ---- 2. the drill game
  drill() {
    const id = this.cur.fid, G = GAMES[id], F = FAULTS[id];
    this.card(`<h2>${G.t}</h2><p class="saw">For ${lower(F.t)}</p><ol class="steps">${G.how.map(x => `<li>${x}</li>`).join('')}</ol><p class="cue">${F.cue}</p>`, { secs: 22, voice: `${G.t}. ${G.how.join(' ')}`, go: () => this.ready(() => this.game()) });
  }
  game() {
    const id = this.cur.fid, G = GAMES[id], F = this.plan.focus, view = this.cur.view, rec = state().drillBest[id] || 0, sc = this.sc = new Score({ size: rackSize(id), lv: F?.id === id ? F.lv : 1, record: rec }), P = this.p, turn = G.kind === 'turn', gauge = $(this.root, '.gauge'), bar = $(gauge, 'i'); let left = DRILL_TIME, hold = 0;
    this.dock.hidden = false; gauge.hidden = !turn; const show = () => { this.ends(sc.streak, 'in a row', clock(Math.max(0, Math.ceil(left))), `${sc.down} down, best run ${Math.max(rec, sc.best)}`); this.row(sc.size, i => i < sc.rack ? 'down' : ''); };
    const flash = (t, s, sub = '') => { hold = performance.now() + 1100; this.tell(t, s, sub); };
    const state_ = (s, t) => { if (s === 'ready') { if (G.beat) fx.beat(); else beep(990, .1, .1); } if (performance.now() < hold && s !== 'back' && s !== 'go') { this.after = [t, s]; return; } this.after = null; this.tell(t, s === 'ready' ? 'ready' : s === 'fix' ? 'bad' : ''); if (s === 'look' || s === 'fix' || s === 'away' && !sc.tries) { if (this.lastSaid !== t && !/picture$/.test(t)) say(t); this.lastSaid = t; } };
    const rep = (good, why, yes = '') => {
      const e = sc.add(good); if (good) fx.good(sc.streak); else fx.buzz();
      let extra = ''; if (e.cleared) { fx.win(); extra = e.tighter ? G.harder || 'That rack is down. Same again' : 'That rack is down. Same again'; } if (e.easier) extra = G.easier || ''; if (turn || G.kind === 'setup') this.w.lv = sc.lv;
      flash(good ? sc.streak > 1 ? `${sc.streak} in a row` : one(['Clean', 'That is it', 'Good one']) : why, good ? 'done' : 'bad', extra || (good ? yes : FAULTS[id].cue)); show();
      if (e.cleared || e.easier) say(e.cleared ? `Rack cleared. ${extra}` : extra); else if (!good) say(why); else if (e.record) say('That is a new record'); else if (sc.streak % 5 === 0) say(`${sc.streak} in a row`);
    };
    if (G.kind === 'swing') this.w = new Watcher({ left: P.left, view, want: view, heightIn: P.heightIn, wait: id === 'finish' ? .9 : .45, keep: false, on: { state: (s, t) => { if (s === 'ready') this.setBar(G.bar); state_(s, s === 'ready' ? 'Ready. Easy swing' : t); }, swing: (_, r) => { if (r.vis < .5) return flash('I lost sight of you', 'bad', 'That one does not count.'); const f = r.faults.find(x => x.id === id); rep(!f, f ? FAULTS[id].t : '', G.yes); } } });
    else this.w = new Reps({ id, view, left: P.left, heightIn: P.heightIn, lv: sc.lv, on: { state: state_, touch: () => { fx.buzz(); this.tell(G.no, 'bad'); }, reach: () => fx.chime(), small: () => flash('A bigger turn', '', 'Hands up to shoulder height.'), rep: r => rep(r.good, r.why) } });
    this.cam.watcher = this.w; show(); savePlan(q => q.cur.drill ??= { down: 0, best: 0 });
    this.every(80, dt => {
      if (this.after && performance.now() > hold) { const [t, s] = this.after; this.after = null; this.tell(t, s === 'ready' ? 'ready' : ''); }
      if (turn) { const f = this.w.fill?.() || 0; bar.style.width = f * 100 + '%'; bar.className = G.reach ? f >= 1 ? 'full' : 'reach' : f > .8 ? 'hot' : ''; }
      const w = this.w; if (w.phase !== 'look') { left -= dt; const s = clock(Math.max(0, Math.ceil(left))), e = $$(this.dock, '.dn b')[1]; if (e.textContent !== s) e.textContent = s; } if (left <= 0) this.gameOver();
    });
  }
  gameOver() {
    const sc = this.sc, id = this.cur.fid, rec = state().drillBest[id] || 0, best = sc.best > rec; this.halt();
    savePlan((q, s) => { q.cur.drill = { down: sc.down, best: sc.best }; if (best) s.drillBest[id] = sc.best; if (q.focus?.id === id) q.focus.lv = sc.lv; s.drills[FAULTS[id].drill] = (s.drills[FAULTS[id].drill] || 0) + 1; }); if (best && rec) fx.clap(); else fx.win();
    const n = this.cur.kind === 'base' ? 'three holes' : 'ten real swings';
    this.card(`<h2>${best && rec ? 'A new record' : 'Time'}</h2><div class="plates big3"><div class="plateS"><b>${sc.down}</b><span>targets down</span></div><div class="plateS"><b>${sc.best}</b><span>best run</span></div><div class="plateS"><b>${Math.max(rec, sc.best)}</b><span>your record</span></div></div><p class="saw">Next: ${n}. ${this.cur.kind === 'base' ? 'You will see what a clean one does to the ball.' : 'Same feeling, full speed.'}</p>`, { secs: 12, label: 'Carry on', voice: `Time. ${sc.down} down, best run ${sc.best}. ${best && rec ? 'That is a new record. ' : ''}Next, ${n}.`, go: () => this.next() });
  }

  // ---- 3. ten real swings: the first look, or the daily test
  swings(base) {
    const c = this.cur, F = c.fid && FAULTS[c.fid], fade = base ? 0 : c.kind === 'check' ? 99 : this.plan.focus.fade;
    const text = base ? 'Make ten of your normal swings. Do not try to be good. I want to see what usually happens.' : fade === 1 ? 'Ten full swings. I will tell you after each one.' : fade === 3 ? 'Ten full swings. I will tell you after every third one, so you learn to feel it for yourself.' : 'Ten full swings. I will tell you at the end.';
    this.card(`<h2>${base ? 'Ten normal swings' : c.kind === 'check' ? 'Is it still gone?' : 'Ten real swings'}</h2><p class="saw">${text}</p>${F ? `<p class="cue">${F.cue}</p>` : `<p>${WHERE[c.view]}</p>`}<p>Wait for the beep before each one. Take your time between them.</p>`, { secs: 16, voice: text + ' Wait for the beep before each one.', go: () => this.ready(() => this.count(base, fade)) });
  }
  count(base, fade) {
    const c = this.cur, id = c.fid, P = this.p; this.dock.hidden = false; const L = () => this.cur.lists, ok = l => !l.includes(id), shown = () => base ? 0 : fade === 1 ? L().length : fade === 3 ? L().length >= SWINGS ? SWINGS : L().length - L().length % 3 : 0;
    const show = () => { const n = shown(), good = L().slice(0, n).filter(ok).length; this.ends(L().length, `of ${SWINGS}`, base ? '' : n ? good : '?', base ? '' : n ? `clean${n < L().length ? ` in the first ${n}` : ''}` : 'I am counting'); this.row(SWINGS, i => i >= L().length ? 'ball' : base || i >= n ? 'ball grey' : ok(L()[i]) ? 'ball yes' : 'ball no'); }; show();
    this.w = new Watcher({ left: P.left, view: c.view, want: c.view, heightIn: P.heightIn, wait: .9, keep: false, on: {
      state: (s, t) => { if (s === 'done') return; if (performance.now() < (this.quiet || 0) && s !== 'go' && s !== 'ready') return; this.tell(t, s === 'ready' ? 'ready' : ''); if (s === 'ready') beep(990, .18); else if (s === 'look' && t !== this.lastSaid && !/picture$/.test(t)) say(t); if (s === 'look') this.lastSaid = t; },
      swing: (_, r) => {
        this.quiet = performance.now() + 2400; if (r.vis < .5) { fx.buzz(); return this.tell('I lost sight of you', 'bad', 'That one does not count.'); }
        const f = r.faults.map(x => x.id); if (!r.m.slowmo && r.m.hand > 3) addSpeed(r.view, r.m.hand); savePlan((q, s) => { q.cur.lists.push(f); s.swings.push({ id: Date.now(), view: r.view, score: r.score, f, tempo: Math.round(r.m.tempo * 10) / 10 }); s.swings = s.swings.slice(-80); });
        const n = L().length, good = ok(f), left = SWINGS - n; show(); if (n >= SWINGS) { this.tell('That is ten', 'done'); beep(660, .1); return setTimeout(() => { if (this.w) base ? this.found() : this.tested(); }, 900); }
        if (base) { this.tell(`Got it. ${left} to go`, 'done'); beep(660, .1); if (left === 5) say('Halfway'); }
        else if (fade === 1) { good ? fx.good(3) : fx.buzz(); this.tell(good ? one(['Clean', 'That is it', 'Good one']) : FAULTS[id].t, good ? 'done' : 'bad', good ? '' : FAULTS[id].cue); say(good ? one(['Clean', 'That is it', 'Good one']) : FAULTS[id].cue); }
        else if (fade === 3 && n % 3 === 0) { const g = L().slice(-3).filter(ok).length, t = `${g} of the last 3 clean`; g > 1 ? fx.good(g * 2) : beep(660, .1); this.tell(t, g > 1 ? 'done' : 'bad', g > 1 ? 'Did you feel it?' : FAULTS[id].cue); say(`${t}. ${g > 1 ? '' : FAULTS[id].cue}`); }
        else { this.tell('Got it', 'done', fade === 3 ? 'Was that one clean? I will tell you soon.' : ''); beep(660, .1); }
      } } });
    this.cam.watcher = this.w;
  }
  /** After the first ten: name the one thing. */
  found() {
    const c = this.cur; let need; savePlan(q => { record(q, c.view, q.cur.lists); need = pickNext(q); if (need) { q.cur.view = need; q.cur.lists = []; } else { q.cur.fid = q.focus.id; q.cur.view = q.focus.view; } });
    if (need) return this.card(`<h2>Nothing keeps going wrong from here</h2><p class="saw">Let me look from the other side. It shows different things.</p><p>${WHERE[need]}</p>`, { stay: true, label: 'I have moved it', voice: 'Nothing keeps going wrong from here. Move the camera behind you, so I can look from the other side.', go: () => this.swings(true) });
    const id = this.cur.fid, F = FAULTS[id], b = this.plan.base[this.cur.view], k = b.by[id] || 0; fx.win(); this.log({ hit: b.n - k, n: b.n });
    this.card(this.plan.focus.keep ? '<h2>Nothing keeps going wrong</h2><p class="saw">So we look after your balance, and I keep an eye on the rest.</p>' : `<h2>${F.t}</h2><p class="saw">It showed up in ${k} of your ${b.n} swings. This is the one to fix first.</p><p>${F.why}</p><p><strong>How to fix it.</strong> ${F.fix}</p>`, { secs: 25, label: 'Show me the game', voice: this.plan.focus.keep ? 'Nothing keeps going wrong. We will look after your balance.' : `Here is your one thing. ${F.t}. It showed up in ${k} of ${b.n} swings. ${F.fix}`, go: () => this.next() });
  }
  /** After a test: did today count, and is it fixed? */
  tested() {
    const c = this.cur, F = FAULTS[c.fid], first = this.plan.base[c.view]?.first; let r; savePlan(q => { r = c.kind === 'check' ? finishRecheck(q, c.fid, q.cur.lists) : finishTest(q, q.cur.lists); q.cur.test = r; }); this.log({ hit: r.hit, n: r.n, passed: r.passed, fixed: r.fixed || r.recheck && r.passed });
    const was = first && first.at < c.id ? clean(first, c.fid) : null, head = r.fixed ? 'Fixed' : r.recheck ? r.passed ? 'Still gone' : 'It crept back' : r.passed ? 'You passed today' : r.hit >= 6 ? 'Getting there' : 'Keep at it', why = r.fixed ? 'Two passing days. I will check it again in a week.' : r.recheck ? r.passed ? 'A week later and it held. That one is yours.' : 'That is normal. It goes back to the front of the line.' : r.passed ? this.plan.focus.keep ? 'Everything is holding together.' : 'Do it again on another day and it is fixed.' : `${PASS} clean ones pass the day.`; r.passed ? fx.clap() : fx.win();
    this.card(`<h2>${head}</h2><div class="plates big3"><div class="plateS"><b>${r.hit}</b><span>clean out of ${r.n}</span></div>${was != null ? `<div class="plateS"><b>${was}</b><span>when you started</span></div>` : ''}</div><p class="saw">${why}</p><p>Next: three holes. A clean swing flies straight. ${F.t} costs you.</p>`, { secs: 18, label: 'Play three holes', voice: `${head}. ${r.hit} clean out of ${r.n}. ${why} Next, three holes.`, go: () => this.next() });
  }
  log(o) { const c = this.cur; save(s => { s.sessions = s.sessions.filter(x => x.id !== c.id); s.sessions.push({ id: c.id, day: c.day, kind: c.kind, focus: c.fid, view: c.view, drill: c.drill, ...o }); }); }

  // ---- 4. three holes
  holes(input = 'camera') {
    this.stop(); const c = this.cur, a = loopOf(), R = newRound(this.p, a, a + 2); Object.assign(R, { focus: c.fid, view: c.view, clean: 0 });
    this.playHoles(R, input, r => {
      const pl = r.scores.filter(Boolean); savePlan((q, s) => { if (!q.cur) return; q.cur.step = 'done'; const h = pl.length ? { from: a, n: pl.length, s: pl.reduce((t, x) => t + x.s, 0), par: pl.reduce((t, x) => t + x.par, 0), clean: r.clean, cam: r.cam } : null; const x = s.sessions.find(y => y.id === q.cur.id); if (x) { x.drill = q.cur.drill || x.drill; if (h) x.holes = h; } q.cur.holes = h; });
    });
  }

  // ---- how it went
  done() {
    this.idle = false; this.stop(); const s = state(), p = this.plan, c = this.cur; if (!c) return this.intro(); if (c.step !== 'done') this.step('done');
    const x = s.sessions.find(y => y.id === c.id), F = c.fid && FAULTS[c.fid], first = c.fid && p.base[c.view]?.first, r = c.test, h = c.holes, wk = weekDays(s.sessions), n = planNow(), d = h && h.s - h.par;
    const was = first && first.at < c.id ? clean(first, c.fid) : null, head = !x ? 'That is it for today' : r?.fixed ? `Fixed: ${lower(F.t)}` : r ? `${r.hit} of ${r.n} clean` : `Your one thing: ${lower(F.t)}`;
    this.root.innerHTML = `<section class="band"><div class="wrap"><h1>${head}</h1><p class="lead">${!x ? 'Nothing was scored, so it does not count toward your week. The practice still does you good.' : r && was != null ? r.hit > was ? `You started at ${was}. That is real progress.` : r.hit === was ? `The same as when you started. Changes often feel worse before they show up, so give it a few sessions.` : `You started at ${was}. A dip is normal while a change is settling in.` : 'Now you have a starting point. The next session begins with the game.'}</p>
<div class="plates big3">${c.drill ? `<div class="plateS"><b>${c.drill.best}</b><span>best run in the game</span></div>` : ''}${h ? `<div class="plateS"><b>${h.s}</b><span>for ${h.n} hole${h.n > 1 ? 's' : ''}, ${d === 0 ? 'level par' : `${Math.abs(d)} ${d > 0 ? 'over' : 'under'}`}</span></div>` : ''}${h?.cam ? `<div class="plateS"><b>${h.clean}/${h.cam}</b><span>clean swings on the course</span></div>` : ''}<div class="plateS"><b>${wk}</b><span>of ${WEEK} days this week</span></div></div>
<h2>${wk >= WEEK ? 'You hit your week' : 'Next time'}</h2><p>${wk >= WEEK ? 'Three days is the goal, and you did it. ' : ''}${n.kind === 'base' ? n.text : `${n.title}. ${n.text}`}</p>
<div class="row"><a class="btn main big" href="#home">Finish</a><a class="btn big" href="#play">Play more golf</a></div></div></section>`; scrollTo(0, 0);
  }

  // ---- drawing over the picture. x and y are in picture heights
  setBar(dir) { const f = this.cam?.f; if (!dir || !f) { this.bar = null; return; } const p = f.p, y = (p[7][1] + p[8][1]) / 2, B = (p[27][1] + p[28][1]) / 2 - y, inch = this.p.heightIn * .8 / B; this.bar = { x: (p[7][0] + p[8][0]) / 2, y: dir > 0 ? y - .085 * B - 2.5 / inch : y + .1 * B + 3.5 / inch, w: .5 * B }; }
  draw(g, h) {
    const w = this.w?.wall?.(); if (w) { g.fillStyle = w.hit ? 'rgba(255,60,45,.95)' : 'rgba(224,53,43,.6)'; g.fillRect(w.x * h, w.y * h, w.w * h, w.h * h); g.fillStyle = 'rgba(255,255,255,.55)'; const n = Math.round(w.h / .05); for (let i = 1; i < n; i++) g.fillRect(w.x * h, (w.y + w.h * i / n) * h, w.w * h, 2); }
    const b = this.bar; if (b && this.w && this.w.phase !== 'look') { g.fillStyle = 'rgba(224,53,43,.8)'; g.fillRect((b.x - b.w / 2) * h, b.y * h - 5, b.w * h, 10); }
  }
  stopCam() { this.cam?.stop(); this.cam = null; }
  stop() { if (this.big) { this.halt(); this.big = null; } this.stopCam(); this.wl?.release?.().catch?.(() => { }); this.wl = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); }
  dispose() { this.stop(); hush(); this.root.innerHTML = ''; }
}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const opt = (id, p) => `<option value="${id}" ${id === p.focus.id ? 'selected' : ''}>${FAULTS[id].t}</option>`;
