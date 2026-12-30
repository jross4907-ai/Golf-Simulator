// Screens and navigation.
import { state, save, setProfile, onChange, connectStore, todayKey } from './store.js';
import { UNITS, ALL, PLAN, PICS } from './lessons.js';
import { DRILLS, FAULTS } from './faults.js';
import { Lab, sideWords, drillHTML } from './lab.js';
import { Stage, MOMENTS } from './golfer.js';
import { HOLES, TEES, holeYards } from './course.js';
import { REACH } from './physics.js';
import { Game, HELP, newRound } from './play.js';
import { connect } from './remote.js';
import { Daily, planNow } from './daily.js';
import { WEEK } from './plan.js';
import { Match, matchOpts, newMatch } from './match.js';
import { familyPage } from './familypage.js';
import { connectCoach, onCoach, hasCoach, coach, VOICE } from './coach.js';

const $ = s => document.querySelector(s), view = $('#view'), L = id => ALL.find(l => l.id === id); let cur = null;
const seg = (id, v, o) => `<div class="seg" role="group" id="${id}">${Object.entries(o).map(([k, t]) => `<button data-v="${k}" aria-pressed="${String(v) === k}" class="${String(v) === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const onSeg = (id, f) => { const g = document.getElementById(id); if (g) g.onclick = e => { const b = e.target.closest('button'); if (!b) return; g.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); f(b.dataset.v); }; };
const nextLesson = () => ALL.find(l => !state().lessons[l.id]) || null;

function home() {
  const s = state(), n = nextLesson(), done = Object.keys(s.lessons).filter(L).length, last = s.swings[s.swings.length - 1], r = s.round && !s.round.done ? s.round : null, pn = planNow();
  view.innerHTML = `<section class="hero"><img src="img/hero.jpg" alt="A golfer on the first tee at Fern Hollow" width="1600" height="900"><div class="wrap"><h1>Golf Coach</h1><p>Learn the swing, film it, fix it, then play 18 holes with it on your TV.</p><div class="row"><a class="btn main big" href="#daily">${pn.cta}</a><a class="btn big" href="#play">${r ? `Resume at hole ${r.i + 1}` : 'Play the course'}</a></div></div></section>
<section class="board"><div class="wrap"><div class="cell"><b>${done}</b><span>of ${ALL.length} lessons</span></div><div class="cell"><b>${pn.last ? `${pn.last.hit}/${pn.last.n}` : last ? last.score : '&ndash;'}</b><span>${pn.last ? 'clean in your last test' : 'last swing score'}</span></div><div class="cell"><b>${pn.week}/${WEEK}</b><span>days this week</span></div><div class="cell"><b>${s.best.filter(b => b.n > 8).length}</b><span>rounds played</span></div></div></section>
<section class="band"><div class="wrap"><h2>Today, about 15 minutes</h2><div class="today">
<a href="#daily" class="lead1"><i>Your one thing</i><strong>${pn.title}</strong><span>${pn.text}</span></a>
<a href="#${n ? 'lesson-' + n.id : 'learn'}"><i>Learn</i><strong>${n ? n.t : 'Go back over any lesson'}</strong><span>${n ? sideWords(n.goal) : 'You have finished them all.'}</span></a>
<a href="#family"><i>With the family</i><strong>${state().match && !state().match.over ? 'Carry on your family game' : 'Challenge the family'}</strong><span>Take turns on the TV. The winner wears the red cap.</span></a>
<a href="#swing"><i>Look closer</i><strong>Film one swing</strong><span>See it in slow motion beside the model, with everything I noticed.</span></a></div></div></section>
<section class="band alt"><div class="wrap two"><div><h2>About you</h2><p>This changes the words, the pictures and how your swing is read.</p></div><div class="form"><label>You swing</label>${seg('p-hand', s.profile.left, { false: 'Right-handed', true: 'Left-handed' })}<label for="p-h">Your height</label><select id="p-h">${Array.from({ length: 28 }, (_, i) => 54 + i).map(h => `<option value="${h}" ${h === s.profile.heightIn ? 'selected' : ''}>${Math.floor(h / 12)} ft ${h % 12} in</option>`).join('')}</select><label>Spoken coaching</label>${seg('p-voice', s.profile.voice, { true: 'On', false: 'Off' })}</div></div></section>`;
  onSeg('p-hand', v => setProfile({ left: v === 'true' })); onSeg('p-voice', v => setProfile({ voice: v === 'true' })); $('#p-h').onchange = e => setProfile({ heightIn: +e.target.value });
}

function learn() {
  const s = state(), sess = ids => ids.map(i => L(i) ? `<a href="#lesson-${i}" class="${s.lessons[i] ? 'done' : ''}">${L(i).t}</a>` : `<a href="#drill-${i}">Drill: ${DRILLS[i].t.toLowerCase()}</a>`).join('');
  view.innerHTML = `<section class="band"><div class="wrap"><h1>Learn golf from zero</h1><p class="lead">Take them in order. Each lesson is a few minutes, then a drill you can do at home.</p>
${UNITS.map(u => `<section class="unit"><header><h2>${u.t}</h2><p>${u.d}</p></header><ol>${u.L.map(l => `<li class="${s.lessons[l.id] ? 'done' : ''}"><a href="#lesson-${l.id}"><strong>${l.t}</strong><span>${s.lessons[l.id] ? 'Done' : l.m + ' min'}</span></a></li>`).join('')}</ol></section>`).join('')}</div></section>
<section class="band alt"><div class="wrap"><h2>Your first four weeks</h2><p>Three short sessions a week. Finish each one by filming five swings.</p><div class="weeks">${PLAN.map(w => `<div><h3>${w.t}</h3><p>${w.d}</p>${w.s.map((x, i) => `<div class="sess"><i>Day ${i + 1}</i>${sess(x)}</div>`).join('')}</div>`).join('')}</div></div></section>
<section class="band"><div class="wrap"><h2>All the drills</h2><div class="chips">${Object.entries(DRILLS).map(([k, d]) => `<a href="#drill-${k}">${d.t}</a>`).join('')}</div></div></section>
<section class="band alt ask" ${hasCoach() ? '' : 'hidden'}><div class="wrap"><h2>Ask Claude about golf</h2><label for="q">Your question</label><div class="line"><input id="q" type="text" placeholder="What is a handicap?"><button id="q-go" class="main">Ask</button></div><p class="answer" hidden></p></div></section>`;
  onCoach(() => { const a = view.querySelector('.ask'); if (a) a.hidden = false; }); const go = async () => { const q = $('#q').value.trim(); if (!q) return; $('#q-go').disabled = true; await coach(`${VOICE}\n\nTheir question: ${q}`, view.querySelector('.answer')); const b = $('#q-go'); if (b) b.disabled = false; }; $('#q-go').onclick = go; $('#q').onkeydown = e => { if (e.key === 'Enter') go(); };
}

function lesson(id) {
  const l = L(id); if (!l) return learn(); const i = ALL.indexOf(l), nx = ALL[i + 1], s = state(), left = s.profile.left, W = sideWords, F = l.fault && FAULTS[l.fault];
  view.innerHTML = `<section class="band"><div class="wrap lesson"><a class="backl" href="#learn">All lessons</a><h1>${l.t}</h1><p class="lead">${W(l.goal)}</p>
<div class="ltwo"><div class="show">${l.see ? `<div class="g3"><canvas id="g3" aria-label="3D golfer showing the movement"></canvas><div class="scrub"><button id="g-play">Pause</button><input type="range" id="g-pos" min="0" max="1000" aria-label="Position in the movement">${seg('g-view', l.see.view, { face: 'Face on', dtl: 'From behind' })}</div></div>` : l.pic ? PICS[l.pic]() + (left && ['grip', 'ballpos', 'aim', 'curve'].includes(l.pic) ? '<p class="fine">This drawing shows a right-hander. For you it is the mirror image.</p>' : '') : ''}
<p class="cue">${W(l.feel)}</p></div><div><ol class="steps">${l.steps.map(x => `<li>${W(x)}</li>`).join('')}</ol>${l.extra ? `<p>${W(l.extra)}</p>` : ''}<h3>Avoid</h3><ul class="avoid">${l.avoid.map(x => `<li>${W(x)}</li>`).join('')}</ul></div></div>
${l.drill ? `<h2>Do this now</h2>${drillHTML(l.drill)}` : ''}
<div class="row"><button class="main" id="done">${s.lessons[id] ? 'Done. ' : 'Mark done'}${nx ? (s.lessons[id] ? 'Next: ' + nx.t : ' and go to ' + nx.t.toLowerCase()) : ''}</button>${l.check ? `<a class="btn" href="#swing-${l.check}">Check it on camera</a>` : ''}${l.drill === 'gate' || l.drill === 'towel' ? '' : ''}</div></div></section>`;
  $('#done').onclick = () => { save(x => x.lessons[id] = x.lessons[id] || Date.now()); location.hash = nx ? 'lesson-' + nx.id : 'learn'; };
  if (l.see) { try { const st = new Stage($('#g3'), { left }), R = l.see.range, still = R[1] - R[0] < .05, pos = $('#g-pos'), pl = $('#g-play'); st.set({ view: l.see.view, kind: l.see.kind, t: l.see.t ?? R[0], club: id === 'driver' ? 'wood' : l.see.kind === 'putt' ? 'putter' : 'iron', range: R }); st.speed = .45; const sync = t => pos.value = (t - R[0]) / (R[1] - R[0]) * 1000; st.onTick = sync; if (still) { pos.hidden = pl.hidden = true; } else { sync(st.t); pos.oninput = () => { st.play(false); pl.textContent = 'Play'; st.set({ t: R[0] + pos.value / 1000 * (R[1] - R[0]) }); }; pl.onclick = () => { st.play(); pl.textContent = st.playing ? 'Pause' : 'Play'; }; if (matchMedia('(prefers-reduced-motion:reduce)').matches) pl.textContent = 'Play'; else st.play(true); } onSeg('g-view', v => st.set({ view: v })); cur = st; } catch { $('.g3').innerHTML = '<p>The 3D golfer needs WebGL, which is turned off in this browser. The steps still work without it.</p>'; } }
}
function drill(id) { if (!DRILLS[id]) return learn(); const used = Object.entries(FAULTS).filter(([, f]) => f.drill === id); view.innerHTML = `<section class="band"><div class="wrap lesson"><a class="backl" href="#learn">All lessons</a>${drillHTML(id)}${used.length ? `<h3>Good for</h3><ul class="often">${used.map(([, f]) => `<li><strong>${f.t}</strong><span>${f.cue}</span></li>`).join('')}</ul>` : ''}<div class="row"><button class="main" id="did">I did it today</button><a class="btn" href="#swing">Film a swing</a></div><p class="fine" id="didn">${state().drills[id] ? `Done ${state().drills[id]} time${state().drills[id] > 1 ? 's' : ''} so far.` : ''}</p></div></section>`; $('#did').onclick = e => { save(s => s.drills[id] = (s.drills[id] || 0) + 1); e.target.textContent = 'Nice work'; e.target.disabled = true; $('#didn').textContent = `Done ${state().drills[id]} time${state().drills[id] > 1 ? 's' : ''} so far.`; }; }

function play() {
  const s = state(), p = s.profile, r = s.round && !s.round.done ? s.round : null; const opts = (o, id, v) => `<div class="opts" id="${id}">${Object.entries(o).map(([k, x]) => `<label class="opt"><input type="radio" name="${id}" value="${k}" ${k === v ? 'checked' : ''}><span><strong>${x.t}</strong>${x.d}</span></label>`).join('')}</div>`;
  const tees = Object.fromEntries(Object.entries(TEES).map(([k, t]) => [k, { t: t.t, d: `${HOLES.reduce((a, h) => a + holeYards(h, k), 0).toLocaleString()} yards` }]));
  view.innerHTML = `<section class="band playtop"><div class="wrap"><h1>Fern Hollow</h1><p class="lead">18 holes, par 72. Swing for real in front of a camera, or play with one button.</p>${r ? `<div class="row"><button class="main big" id="resume">Resume at hole ${r.i + 1}, ${HOLES[r.i].name}</button></div>` : ''}
<div class="two"><div><h2>How you will swing</h2>${opts({ camera: { t: 'This device\'s camera', d: 'Best with a laptop plugged into the TV.' }, phone: { t: 'My phone is the camera', d: 'The TV shows the course, the phone watches you.' }, tap: { t: 'Swing button', d: 'No camera. Tap for power, then accuracy.' } }, 'o-input', p.input)}
<h2>How far you hit it</h2>${opts(REACH, 'o-reach', p.reach)}</div><div><h2>How much help</h2>${opts(HELP, 'o-help', p.help)}<h2>Tees</h2>${opts(tees, 'o-tee', p.tee)}</div></div>
<div class="row"><button class="${r ? '' : 'main '}big" data-r="0,17">Play 18 holes</button><button class="big" data-r="0,8">Front 9</button><button class="big" data-r="9,17">Back 9</button><button class="big" id="range">Driving range</button></div><p class="fine">New to camera play? Start on the range. Your first few full swings teach the game how hard you swing.</p></div></section>
<section class="band alt" id="tv"><div class="wrap"><h2>Put it on your TV</h2><div class="three"><div><h3>Laptop and a cable</h3><p>The most reliable way. Plug a laptop into the TV with HDMI, open this page, press Full screen, and choose "This device's camera". The laptop camera watches you.</p></div><div><h3>Phone as the camera</h3><p>Open this page on the TV side (a laptop, or the TV's own browser) and on your phone's browser, signed in to the same Claude account. Start the round on the TV, then press the button below on your phone.</p><a class="btn" href="#camera">Use this phone as the camera</a></div><div><h3>Wireless</h3><p>Mirror a laptop with AirPlay or Chromecast. There is a short delay on screen, so swing when the voice says ready and do not wait for the picture.</p></div></div>
<p class="tipbox"><strong>Make room first.</strong> Clear eight feet all round and check the ceiling with a slow swing. Indoors, swing a rolled towel or a short training stick, not a real club. Nothing should be able to leave your hands and reach the TV.</p></div></section>
<section class="band"><div class="wrap"><h2>The course</h2><ol class="holes">${HOLES.map(h => `<li><b>${h.n}</b><div><strong>${h.name}</strong><span>Par ${h.par}, ${holeYards(h, p.tee)} yds, stroke index ${h.si}</span><span>${h.tip}</span></div></li>`).join('')}</ol></div></section>
<section class="band alt"><div class="wrap"><h2>What the camera can and cannot know</h2><p class="wide">It measures how your body moves and how fast your hands go. It cannot see the clubface or a real ball, so ball flight in the game is an estimate: hand speed sets the distance, and the faults it finds cause the slices, tops and fat shots. Fixing your swing really does lower your score here, but treat the yardages as a game.</p>${s.best.length ? `<h3>Finished rounds</h3><ul class="often">${[...s.best].reverse().slice(0, 8).map(b => `<li><strong>${b.s} (${b.s === b.par ? 'E' : (b.s > b.par ? '+' : '') + (b.s - b.par)})</strong><span>${b.n} holes, ${TEES[b.tee]?.t.toLowerCase()} tees, ${HELP[b.help]?.t.toLowerCase()}</span><span>${new Date(b.id).toLocaleDateString()}</span></li>`).join('')}</ul>` : ''}</div></section>`;
  for (const [id, k] of [['o-input', 'input'], ['o-reach', 'reach'], ['o-help', 'help'], ['o-tee', 'tee']]) document.getElementById(id).onchange = e => { setProfile({ [k]: e.target.value }); if (k === 'tee') { const y = scrollY; play(); scrollTo(0, y); } };
  if (r) $('#resume').onclick = () => start('round'); $('#range').onclick = () => start('range');
  view.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { if (r && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Drop the saved round and start?'; return; } const [f, t] = b.dataset.r.split(',').map(Number); save(x => x.round = newRound(x.profile, f, t)); start('round'); });
}
/** Leaves the page for the course. Without a round it plays the saved one; with one, done(round) runs afterwards. */
function start(mode, own, input, done) {
  const g = $('#game'); document.body.classList.add('playing'); g.hidden = false; view.innerHTML = '';
  const back = r => { g.hidden = true; document.body.classList.remove('playing'); cur = null; if (own) { done(r || own); cur = new Daily(view, { playHoles, from: 'done' }); return; } if (location.hash !== '#play') location.hash = 'play'; else play(); scrollTo(0, 0); };
  try { cur = new Game(g, { mode, onExit: back, round: own, input }); } catch (e) { console.error(e); back(); view.insertAdjacentHTML('afterbegin', '<p class="band warn">The course needs WebGL (3D graphics), which is not available in this browser. Try Chrome, Edge or Safari on a laptop.</p>'); }
  window.game = cur;
}
function family() { familyPage(view, startMatch); }
function startMatch(M) {
  const g = $('#game'); document.body.classList.add('playing'); g.hidden = false; view.innerHTML = '';
  const back = () => { const again = cur?.rematch; g.hidden = true; document.body.classList.remove('playing'); cur = null; if (again) { const fam = state().family.players; return startMatch(newMatch({ ...M, players: M.players.map(p => ({ ...(fam.find(q => q.id === p.id) || p), input: p.input })) })); } family(); scrollTo(0, 0); };
  try { cur = new Match(g, matchOpts(M, back)); } catch (e) { console.error(e); back(); view.insertAdjacentHTML('afterbegin', '<p class="band warn">The course needs WebGL (3D graphics), which is not available in this browser. Try Chrome, Edge or Safari on a laptop.</p>'); }
  window.game = cur;
}
const playHoles = (round, input, done) => { cur?.dispose?.(); start('round', round, input, done); };
function route() {
  if (document.body.classList.contains('playing')) { cur?.dispose?.(); cur = null; $('#game').hidden = true; document.body.classList.remove('playing'); } else { cur?.dispose?.(); cur = null; }
  const [a, ...b] = location.hash.slice(1).split('-'), id = b.join('-'); const tab = { lesson: 'learn', drill: 'learn', camera: 'play', daily: 'home', '': 'home' }[a] ?? a; document.querySelectorAll('nav a').forEach(x => x.toggleAttribute('aria-current', x.hash === '#' + tab));
  if (a === 'daily') cur = new Daily(view, { playHoles }); else if (a === 'family') family(); else if (a === 'learn') learn(); else if (a === 'lesson') lesson(id); else if (a === 'drill') drill(id); else if (a === 'swing') cur = new Lab(view, { focus: id === 'face' || id === 'dtl' ? id : undefined }); else if (a === 'camera') { cur = new Lab(view); cur.live(true); } else if (a === 'play' || a === 'tv') { play(); if (a === 'tv') { $('#tv').scrollIntoView(); return; } } else home(); scrollTo(0, 0);
}
addEventListener('hashchange', route); route();
let seen = JSON.stringify([state().lessons, state().profile.left, state().plan.focus]); onChange(s => { const k = JSON.stringify([s.lessons, s.profile.left, s.plan.focus]); if (k !== seen) { seen = k; if (/^#?(home|learn)?$/.test(location.hash)) route(); else if (cur instanceof Daily && cur.idle) cur.intro(); } });
connectStore(); connect(); connectCoach(); window.ok = 1;
