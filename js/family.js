// Rules for family games: players, turns, head starts, winners and bragging rights. Plain data in, plain data out.
export const COLORS = [['Blue', '#2f6fc4'], ['Yellow', '#e0a800'], ['Purple', '#7b4bb3'], ['Orange', '#e0701a'], ['Pink', '#d64f8a'], ['Teal', '#11897f'], ['Black', '#2b2b2b'], ['Lime', '#6d9b1f']];
export const GAMES3 = {
  round: { t: 'A round of golf', d: 'Take turns, farthest from the hole goes next. Fewest shots wins.' },
  drive: { t: 'Longest drive', d: 'Three big swings each. Your best one on the grass counts.', tries: 3 },
  pin: { t: 'Closest to the pin', d: 'One shot each on three short holes. Lowest total distance wins.', tries: 3 },
};
export const PINS = [2, 5, 15], DRIVE_HOLE = 1, CAP = 40;                        // CAP: the most yards one bad shot can cost at closest to the pin
const sum = a => a.reduce((s, x) => s + x, 0);

export const newPlayer = (o = {}) => ({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: 'Player', color: COLORS[0][1], left: false, heightIn: 64, reach: 'average', help: 'relaxed', input: 'tap', speeds: { face: [], dtl: [] }, ...o });

/** Shots over par per hole in someone's last few family rounds, or null when we have not seen enough. */
export function form(matches, id) {
  const r = matches.filter(m => m.kind === 'round').flatMap(m => m.res.filter(x => x.id === id)).slice(-5), n = sum(r.map(x => x.n)); return n < 3 ? null : sum(r.map(x => x.total - x.par)) / n;
}
/** Head starts in whole shots, from past family rounds. A player we do not know yet gets none. */
export function headStarts(matches, ids, holes) {
  const f = ids.map(id => form(matches, id)), known = f.filter(x => x != null), low = known.length ? Math.min(...known) : 0;
  return ids.map((_, i) => f[i] == null ? 0 : Math.min(holes * 2, Math.round((f[i] - low) * holes * .8)));
}

/** Whose turn is it? P: [{ done, teed, dist }] in tee order. now: who just played. Tap-ins are finished off. */
export function whoNext(P, now = -1) {
  if (P[now] && !P[now].done && P[now].teed && P[now].dist < 2 && P.every(p => p.teed)) return now;
  const wait = P.findIndex(p => !p.done && !p.teed); if (wait >= 0) return wait;
  let best = -1; P.forEach((p, i) => { if (!p.done && (best < 0 || p.dist > P[best].dist)) best = i; }); return best;
}

/** Rows best first, with ties sharing a place. */
export function standings(m) {
  const rows = m.players.map((p, i) => {
    const r = m.rounds[i];
    if (m.kind === 'round') { const s = r.scores.filter(Boolean), total = sum(s.map(x => x.s)), par = sum(s.map(x => x.par)); return { i, id: p.id, n: s.length, total, par, start: p.start || 0, key: r.out ? 1e9 : total - par - (p.start || 0) }; }
    const t = r.tries || []; if (m.kind === 'drive') { const best = Math.max(0, ...t); return { i, id: p.id, n: t.length, best, key: r.out ? 1e9 : -best }; }
    const total = sum(t); return { i, id: p.id, n: t.length, total, key: r.out ? 1e9 : total };
  }).sort((a, b) => a.key - b.key || a.i - b.i);
  rows.forEach((r, k) => { r.place = k && Math.abs(r.key - rows[k - 1].key) < 1e-6 ? rows[k - 1].place : k + 1; }); return rows;
}
/** Who won this hole outright? -1 when it was shared. */
export function holeWinner(m, h) { const s = m.rounds.map(r => r.scores[h]?.s ?? 99), lo = Math.min(...s); return s.filter(x => x === lo).length === 1 ? s.indexOf(lo) : -1; }

/** One thing to brag about for everybody. Returns { playerIndex: [title, detail] }. */
export function awards(m) {
  const N = m.players.length, S = m.rounds.map(r => ({ drive: 0, pin: 1e9, trouble: 0, ...r.st })), out = {}, wins = Array(N).fill(0), putts = m.rounds.map(r => r.out ? 1e9 : sum((r.scores || []).filter(Boolean).map(x => x.p)));
  if (m.kind === 'round') for (let h = m.from; h <= m.to; h++) { const w = holeWinner(m, h); if (w >= 0) wins[w]++; }
  const top = (v, big = true) => { const b = big ? Math.max(...v) : Math.min(...v); return v.indexOf(b); }, give = (i, t, d) => { if (i >= 0 && !out[i]) out[i] = [t, d]; };
  S.forEach((s, i) => { if (s.ace) give(i, 'Hole in one', 'Tell everybody. Forever'); });
  if (m.kind === 'round') {
    const d = top(S.map(s => s.drive)), p = top(S.map(s => s.pin), false), w = top(wins), u = top(putts, false), x = top(S.map(s => s.trouble));
    if (S[p].pin < 1e8) give(p, 'Sharpshooter', `Closest approach, ${feet(S[p].pin)}`); if (S[d].drive) give(d, 'Big hitter', `Longest drive, ${Math.round(S[d].drive)} yards`);
    if (wins[w]) give(w, 'Hole hunter', `Won ${wins[w]} hole${wins[w] > 1 ? 's' : ''} outright`); give(u, 'Silky putter', `Only ${putts[u]} putts`); if (S[x].trouble) give(x, 'Explorer', `Found sand, water or trees ${S[x].trouble} time${S[x].trouble > 1 ? 's' : ''}`);
  } else m.rounds.forEach((r, i) => { const t = r.tries; if (t.length > 1 && (m.kind === 'drive' ? t.at(-1) >= Math.max(...t) : t.at(-1) <= Math.min(...t))) give(i, 'Strong finish', 'Saved the best for last'); });
  const spread = i => Math.max(...m.rounds[i].tries) - Math.min(...m.rounds[i].tries);
  for (let i = 0; i < N; i++) if (!out[i]) out[i] = m.kind === 'round' ? ['Value for money', 'Got plenty of golf in'] : !(spread(i) >= 15) ? ['Steady hands', 'Every shot about the same'] : ['Box office', 'You never know what is coming next'];
  return out;
}
export const feet = y => y === 0 ? 'in the hole' : y * 3 < 1 ? 'inches away' : y > 30 ? Math.round(y) + ' yards' : Math.round(y * 3) + ' ft';

/** The finished match, small enough to keep for years. */
export function result(m, now = Date.now()) {
  const st = standings(m), win = st.filter(r => r.place === 1).map(r => r.id);
  return { id: now, kind: m.kind, holes: m.kind === 'round' ? m.to - m.from + 1 : 3, even: !!m.even, stake: m.stake || '', win,
    res: st.map(r => { const s = m.rounds[r.i].st || {}, p = m.players[r.i]; return { id: r.id, name: p.name, place: r.place, n: r.n, total: Math.round((r.total ?? r.best) * 10) / 10, par: r.par || 0, start: r.start || 0, drive: Math.round(s.drive || 0), pin: s.pin < 1e8 ? Math.round(s.pin * 10) / 10 : null, ace: s.ace || 0, even: !!p.evened }; }) };
}

/** Bragging rights over every match ever played. */
export function trophies(matches) {
  const T = { cap: null, held: 0, wins: {}, drive: null, pin: null, best: {}, aces: [] };
  for (const m of [...matches].sort((a, b) => a.id - b.id)) {
    if (T.cap && m.win.includes(T.cap)) T.held++; else if (m.win.length === 1) { T.cap = m.win[0]; T.held = 1; }   // a tie never takes the cap away
    for (const id of m.win) T.wins[id] = (T.wins[id] || 0) + 1;
    for (const r of m.res) {
      if (r.drive && !r.even && (!T.drive || r.drive > T.drive.v)) T.drive = { id: r.id, v: r.drive, at: m.id, was: T.drive };
      if (r.pin != null && (!T.pin || r.pin < T.pin.v)) T.pin = { id: r.id, v: r.pin, at: m.id };
      if (m.kind === 'round' && r.n === m.holes && (!T.best[m.holes] || r.total < T.best[m.holes].v)) T.best[m.holes] = { id: r.id, v: r.total, at: m.id };
      if (r.ace) T.aces.push(r.id);
    }
  }
  return T;
}
/** How a and b have done against each other. */
export function headToHead(matches, a, b) { const w = [0, 0]; for (const m of matches) { const x = m.res.find(r => r.id === a), y = m.res.find(r => r.id === b); if (x && y && x.place !== y.place) w[x.place < y.place ? 0 : 1]++; } return w; }
