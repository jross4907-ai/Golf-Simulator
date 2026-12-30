// A family game: several players taking turns on one screen. Sits on top of the normal game and only changes whose turn it is and how it is scored.
import { Game, HELP } from './play.js';
import { HOLES, S } from './course.js';
import { newBall } from './physics.js';
import { FAULTS } from './faults.js';
import { state, save, saveFamily, refSpeed, addSpeed, refOf } from './store.js';
import { say, fx } from './sound.js';
import * as F from './family.js';

export const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rel = n => n === 0 ? 'level' : n > 0 ? '+' + n : '' + n, list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
export const dot = c => `<i class="pdot" style="background:${esc(c)}"></i>`;

/** Players are copied in, so changing someone later does not rewrite a game in progress. */
export function newMatch({ kind, from = 0, to = 2, even, stake, players }) {
  const { matches, profile, plan } = state(), c = kind !== 'round', starts = F.headStarts(matches, players.map(p => p.id), to - from + 1);
  const P = players.map((p, i) => ({ ...p, ...(p.me ? { left: profile.left, heightIn: profile.heightIn } : {}), start: even && !c ? starts[i] : 0, evened: !!(even && c), reach: even && c ? 'average' : p.reach }));
  const hole = kind === 'drive' ? F.DRIVE_HOLE : kind === 'pin' ? F.PINS[0] : from, tee = 'forward';
  return { id: Date.now(), t: Date.now(), kind, from: c ? hole : from, to: c ? hole : to, hole, now: 0, live: false, even: !!even, stake: (stake || '').trim().slice(0, 80), order: P.map((_, i) => i), players: P,
    rounds: P.map(p => ({ tee, reach: p.reach, help: p.help, from, to, i: hole, strokes: 0, putts: 0, ball: null, scores: [], faults: {}, cam: 0, clean: 0, watch: p.coach ? plan.focus?.id || '' : '', tries: [], spot: null, fin: false, out: false, st: { drive: 0, pin: 1e9, trouble: 0, ace: 0 } })) };
}
export const matchOpts = (M, onExit) => ({ match: M, round: M.rounds[M.now], who: M.players[M.now], input: M.players[M.now].input, onExit });

export class Match extends Game {
  prepare({ match }) { this.M = match; this.saves = true; }
  get contest() { return this.M.kind !== 'round'; }
  done(r) { return r.out || (this.contest ? r.tries.length >= 3 : r.fin); }
  // ---- whose turn
  pick() {
    const M = this.M, R = M.rounds, pin = this.H?.pin, ids = M.order;
    if (this.contest) { let b = -1; for (const i of ids) if (!this.done(R[i]) && (b < 0 || R[i].tries.length < R[b].tries.length)) b = i; return b; }
    const k = F.whoNext(ids.map(i => ({ done: this.done(R[i]), teed: !!R[i].ball, dist: R[i].ball ? Math.hypot(pin.x - R[i].ball.x, pin.z - R[i].ball.z) : 1e3 })), ids.indexOf(M.now)); return k < 0 ? -1 : ids[k];
  }
  startHole() {
    const M = this.M, all = M.rounds.every(r => this.done(r));
    if (all && (this.contest || M.hole >= M.to)) { super.startHole(true); return this.finish(); }
    if (M.live && all) {                                                         // the winner of the last hole tees off first
      const h = M.hole; M.order.sort((a, b) => (M.rounds[a].scores[h]?.s ?? 99) - (M.rounds[b].scores[h]?.s ?? 99)); M.hole++; M.live = false;
    }
    if (this.contest) { const k = Math.min(...M.rounds.filter(r => !r.out).map(r => r.tries.length)), h = M.kind === 'pin' ? F.PINS[k] : F.DRIVE_HOLE; if (h !== M.hole) { M.hole = h; M.live = false; } }
    const fresh = !M.live; M.live = true;
    if (fresh) for (const r of M.rounds) Object.assign(r, { i: M.hole, strokes: 0, putts: 0, ball: null, fin: false, spot: null });
    if (fresh) M.now = M.order.find(i => !M.rounds[i].out); this.round = M.rounds[M.now]; super.startHole(!fresh);
    if (this.contest) { this.wind = [0, 0]; this.windMph = 0; const G = F.GAMES3[M.kind]; this.root.querySelector('.hinfo').textContent = M.kind === 'pin' ? `Closest to the pin, hole ${F.PINS.indexOf(M.hole) + 1} of 3` : 'Longest drive, three each'; if (fresh) { this.toast(G.t, G.d, 0); say(`${G.t}. ${G.d}`); } }
    this.keep(); if (!fresh) { const n = this.pick(); this.take(n < 0 ? M.now : n, true); }
  }
  aimShot(snap) { if (this.st === 'tour') { this.st = 'aim'; return this.take(this.M.now, true); } super.aimShot(snap); }
  nextShot() { this.advance(); }
  afterHole() { this.advance(); }
  holed(quiet, up) { this.round.fin = true; super.holed(quiet, up); }
  advance() {
    const n = this.pick(); if (n < 0) return this.contest || this.M.hole >= this.M.to ? this.finish() : this.holeCard();
    if (this.contest && this.M.kind === 'pin' && F.PINS[this.M.rounds[n].tries.length] !== this.M.hole) return this.startHole();
    n === this.M.now && !this.contest ? this.aimShot(true) : this.take(n, true);
  }
  take(i, ask) {
    const M = this.M, R = this.round = M.rounds[i], p = this.p = M.players[i], cap = F.trophies(state().matches).cap; M.now = i; this.dir = p.left ? -1 : 1; if (this.contest) R.strokes = R.tries.length;
    const q = !this.contest && R.ball || this.H.tee; this.b = newBall(q.x, this.H.h(q.x, q.z), q.z); this.w.setPlayer({ left: p.left, shirt: p.color, cap: p.id === cap ? 0xd8362a : 0xf7f7f2 }); this.w.setBall(this.b);
    this.w.others(this.balls()); this.club = null; this.setInput(p.input); super.aimShot(true); this.keep(); if (ask) this.turnCard();
  }
  balls() { const M = this.M; return M.rounds.map((r, i) => ({ q: this.contest ? r.spot : r.fin ? null : r.ball, i })).filter(x => x.q && (this.contest || x.i !== M.now)).map(({ q, i }) => ({ x: q.x, z: q.z, y: this.H.h(q.x, q.z), color: M.players[i].color })); }
  // ---- one camera shared by everybody
  async setInput(v) {
    if (this.p) this.p.input = v; if (!this.live) return super.setInput(v);
    this.input = v; this.root.querySelector('.cam').hidden = v !== 'camera'; Object.assign(this.wt, { left: this.p.left, heightIn: this.p.heightIn }); this.wt.arm(); if (this.H) this.status();
  }
  pace(view) { return this.p.me ? refSpeed(view) : refOf(this.p.speeds?.[view]); }
  learn(view, v) {
    const p = this.p; if (p.me) return addSpeed(view, v); p.speeds ??= {}; p.speeds[view] = [...(p.speeds[view] || []), Math.round(v * 10) / 10].slice(-14);
    saveFamily(f => { const q = f.players.find(x => x.id === p.id); if (q) q.speeds = { ...q.speeds, [view]: p.speeds[view] }; });
  }
  fromCamera(d) {
    if (this.input === 'tap' || this.st !== 'aim' || !this.over.hidden) return; const R = this.round, w = R.watch; this.cam1 = d.k === 'full';
    if (this.cam1 && w) { const hit = (Array.isArray(d.f) ? d.f : []).some(x => x[0] === w); if (!hit) R.clean++; this.mine = hit ? FAULTS[w].cue : 'Clean swing.'; } super.fromCamera(d); this.cam1 = false; this.mine = '';
  }
  fire(o, fast, note) { if (this.cam1) { const pre = /^(Topped it|Caught it thin|A bit fat)\. /.exec(note)?.[0] || ''; note = this.mine ? pre + this.mine : this.p.coach ? note : pre; } super.fire(o, fast, note); }
  // ---- scoring
  rest(far) {
    const b = this.b, R = this.round, st = R.st, su = this.H.surf(b.x, b.z), lost = b.state === 'water' || su === S.OB, cup = b.state === 'holed', pd = cup ? 0 : this.pinD();
    if (lost || su === S.SAND || b.clipped) st.trouble++; if (cup && this.kind !== 'putt' && (this.contest || R.strokes === 1)) st.ace++;
    const grass = !lost && (su === S.FAIR || su === S.ROUGH || su === S.FRINGE || su === S.GREEN || su === S.TEE);
    if (!this.contest) { if (grass && this.from.lie === S.TEE && HOLES[R.i].par > 3) st.drive = Math.max(st.drive, far); if (this.kind !== 'putt' && this.dist0 > 40 && (cup || su === S.GREEN)) st.pin = Math.min(st.pin, pd); return super.rest(far); }
    this.st = 'rest'; let head, sub, v; if (lost && b.state === 'water') fx.splash();
    const name = lost ? b.state === 'water' ? 'In the water' : 'Out of bounds' : 'In the sand';
    if (this.M.kind === 'drive') { v = grass ? Math.round(far) : 0; const best = Math.max(0, ...this.M.rounds.flatMap(r => r.tries)); head = grass ? `${v} yards` : name; sub = !grass ? 'That one does not count.' : v > best ? 'That takes the lead.' : v === best ? 'Level with the leader.' : `${best - v} yards behind the leader.`; if (grass) st.drive = Math.max(st.drive, far); if (v > best) fx.clap(); if (v && v >= Math.max(0, ...R.tries)) R.spot = { x: b.x, z: b.z }; }
    else { v = lost ? F.CAP : Math.round(Math.min(F.CAP, pd) * 10) / 10; head = cup ? 'Hole in one' : lost ? name : F.feet(pd); sub = v >= F.CAP ? `Counts as ${F.CAP} yards, the most one shot can cost.` : cup ? 'Nobody beats that.' : 'from the pin.'; if (!lost) { st.pin = Math.min(st.pin, pd); R.spot = cup ? null : { x: b.x, z: b.z }; } if (cup) fx.cup(); if (pd < 5 && !lost) fx.clap(); }
    R.tries.push(v); this.toast(head, `${sub} ${this.note || ''}`, 0); say(`${head}. ${sub}`); this.status(); this.keep(); this.later(3000, () => this.advance());
  }
  keep() { const M = this.M; if (M.over) return; save(s => { M.t = Date.now(); s.match = M; }); }
  names(rows) { return rows.map(r => this.M.players[r.i].name); }
  leader() {
    const M = this.M, row = F.standings(M).filter(r => r.n && !M.rounds[r.i].out), top = row.filter(r => r.place === row[0].place); if (!row.length) return '';
    return top.length === row.length && row.length > 1 ? 'All level' : `${list(this.names(top))} ${top.length > 1 ? 'lead' : 'leads'}`;
  }
  status() { super.status(); const t = this.root.querySelector('.tot'); t.innerHTML = `${dot(this.p.color)}${esc(this.p.name)}`; }
  value(r) { const k = this.M.kind; return !r.n ? '&ndash;' : k === 'drive' ? `${r.best} yds` : k === 'pin' ? F.feet(r.total) : `${r.total}${r.start ? ` <small>less ${r.start}</small>` : ''} <small>(${rel(r.key)})</small>`; }
  table() { const M = this.M; return `<ol class="ranks">${F.standings(M).map(r => `<li${M.rounds[r.i].out ? ' class="out"' : ''}><b>${M.rounds[r.i].out ? '&ndash;' : r.place}</b>${dot(M.players[r.i].color)}<strong>${esc(M.players[r.i].name)}</strong><span>${M.rounds[r.i].out ? 'left the game' : this.value(r)}</span></li>`).join('')}</ol>`; }
  // ---- cards
  shut() { clearInterval(this.cd); super.shut(); }
  dispose() { clearInterval(this.cd); super.dispose(); }
  /** Nobody should have to walk back to the screen when they swing for real. */
  count(sec) { clearInterval(this.cd); const b = this.over.querySelector('button.main'), t = b.textContent; b.textContent = `${t} (${sec})`; this.cd = setInterval(() => { if (--sec <= 0) { clearInterval(this.cd); b.click(); } else b.textContent = `${t} (${sec})`; }, 1000); }
  turnCard() {
    const p = this.p, R = this.round, M = this.M, lead = this.leader(), where = this.contest ? `${M.kind === 'drive' ? 'Swing' : 'Shot'} ${R.tries.length + 1} of 3` : R.ball ? `Shot ${R.strokes + 1}, ${this.kind === 'putt' ? F.feet(this.pinD()) + ' to the hole' : Math.round(this.pinD()) + ' yards to go'}` : `First shot on hole ${HOLES[M.hole].n}`;
    this.sheet(`<div class="turn"><i class="big" style="background:${esc(p.color)}"></i><div><h2>${esc(p.name)}, you are up</h2><p>${where}.${lead ? ` ${esc(lead)}.` : ''}</p></div></div><div class="row"><button class="main" data-x="ready">${this.input === 'tap' ? 'Ready' : 'Stand in front of the camera'}</button></div>`);
    this.wire(); say(`${p.name}, you are up.`); if (this.input !== 'tap') this.count(8);
  }
  holeCard() {
    const M = this.M, w = F.holeWinner(M, M.hole), nx = HOLES[M.hole + 1], head = w < 0 ? 'Hole shared' : `${M.players[w].name} wins the hole`;
    this.sheet(`<h2>${esc(head)}</h2><p>${esc(this.leader())}.</p>${this.table()}<div class="row"><button class="main" data-a="next">Play hole ${nx.n}, ${nx.name}</button><button data-a="card">Every hole</button><button data-a="exit">Save and leave</button></div>`); this.wire(); say(`${head}. ${this.leader()}.`);
    if (M.players.some((p, i) => p.input !== 'tap' && !M.rounds[i].out)) this.count(20);
  }
  card() {
    const M = this.M, all = M.rounds.every(r => this.done(r)) && !M.over; if (this.contest) { this.sheet(`<h2>${F.GAMES3[M.kind].t}</h2>${this.table()}<div class="row"><button class="main" data-a="shut">Back to the game</button></div>`); return this.wire(); }
    const part = (a, b) => { const hs = HOLES.slice(a, b + 1); return `<div class="scroll"><table class="card"><thead><tr><th>Hole</th>${hs.map(h => `<th>${h.n}</th>`).join('')}<th>Total</th></tr></thead><tbody><tr><td>Par</td>${hs.map(h => `<td>${h.par}</td>`).join('')}<td>${hs.reduce((s, h) => s + h.par, 0)}</td></tr>${M.players.map((p, i) => { const sc = hs.map((_, k) => M.rounds[i].scores[a + k]); return `<tr class="you"><td>${dot(p.color)}${esc(p.name)}</td>${sc.map(x => `<td>${x ? `<b class="${x.s < x.par ? 'under' : x.s === x.par ? 'even' : 'over'}">${x.s}</b>` : ''}</td>`).join('')}<td><b>${sc.reduce((s, x) => s + (x?.s || 0), 0) || ''}</b></td></tr>`; }).join('')}</tbody></table></div>`; };
    this.sheet(`<h2>Scorecard</h2>${M.from < 9 ? part(M.from, Math.min(8, M.to)) : ''}${M.to > 8 ? part(Math.max(9, M.from), M.to) : ''}<div class="row"><button class="main" ${all ? 'data-x="back"' : 'data-a="shut"'}>${all ? 'Back' : 'Back to the hole'}</button></div>`); this.wire();
  }
  menu() {
    super.menu(); const M = this.M; if (M.rounds.filter(r => !r.out).length < 2) return; const row = this.over.querySelector('.row'), b = document.createElement('button'); b.textContent = `${this.p.name} is leaving`; row.append(b);
    b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = `Sure? ${this.p.name} drops out`; return; } this.round.out = true; this.shut(); clearTimeout(this.lt); this.m = null; this.keep(); this.advance(); };
  }
  wire() {
    super.wire(); const on = (k, f) => this.over.querySelectorAll(`[data-x=${k}]`).forEach(b => b.onclick = f);
    on('ready', () => { this.shut(); this.wt?.arm(); this.status(); }); on('back', () => this.holeCard()); on('again', () => { this.rematch = true; this.exit(); });
  }
  finish() {
    const M = this.M; if (M.over) return; this.st = 'holed'; this.toast(); const was = F.trophies(state().matches), res = F.result(M), st = F.standings(M), aw = F.awards(M), wins = st.filter(r => r.place === 1), P = M.players, solo = wins.length === 1;
    M.over = true; save(s => { s.matches.push(res); s.matches = s.matches.slice(-200); s.match = { t: Date.now(), over: true }; }); const T = F.trophies(state().matches), nm = id => state().family.players.find(p => p.id === id)?.name || P.find(p => p.id === id)?.name || 'someone';
    const news = []; if (solo && T.cap !== was.cap) news.push(was.cap ? `${nm(T.cap)} takes the red cap from ${nm(was.cap)}.` : `${nm(T.cap)} is the first to wear the red cap.`); else if (solo) news.push(`${nm(T.cap)} keeps the red cap. That is ${T.held} in a row.`); else news.push(T.cap ? `A tie, so ${nm(T.cap)} keeps the red cap.` : 'A tie, so the red cap is still up for grabs.');
    if (T.drive && T.drive.at === res.id) news.push(`New family record: ${nm(T.drive.id)} hit a ${T.drive.v} yard drive.`); if (T.pin && T.pin.at === res.id) news.push(`New family record: ${nm(T.pin.id)} finished ${F.feet(T.pin.v)} from the pin.`);
    const stay = st.filter(r => !M.rounds[r.i].out), last = stay.filter(r => r.place === stay.at(-1).place && r.place > 1), head = solo ? `${P[wins[0].i].name} wins` : `${list(this.names(wins))} tie`;
    const mine = M.rounds.map((R, i) => { if (!P[i].coach || !R.cam) return ''; const top = Object.entries(R.faults).sort((a, b) => b[1] - a[1])[0], t = top && FAULTS[top[0]]; return `<p class="tipbox"><strong>${esc(P[i].name)}, for your swing:</strong> ${R.watch ? `${R.clean} of ${R.cam} full swings were clean of ${FAULTS[R.watch].t.toLowerCase()}. ` : ''}${t ? `Seen most: ${t.t.toLowerCase()}. ${t.cue}` : 'Nothing kept going wrong.'}</p>`; }).join('');
    fx.win?.(); this.sheet(`<h2>${esc(head)}</h2>${news.map(n => `<p class="news">${esc(n)}</p>`).join('')}${M.stake && last.length ? `<p class="stake"><strong>${esc(list(this.names(last)))}:</strong> ${esc(M.stake)}</p>` : ''}${this.table()}
<ul class="awards">${P.map((p, i) => `<li>${dot(p.color)}<div><strong>${esc(p.name)}: ${aw[i][0]}</strong><span>${aw[i][1]}</span></div></li>`).join('')}</ul>${mine}<div class="row"><button class="main" data-x="again">Rematch</button><button data-a="exit">Finish</button></div>`); this.wire(); say(`${head}. ${news[0]}`);
  }
}
