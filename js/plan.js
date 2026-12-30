// The daily plan: learn what is normal for you, stay on one fault until it is fixed, then check it stayed fixed.
// Pure functions over plain data, so the rules can be tested without a camera.
import { FAULTS } from './faults.js';

export const SWINGS = 10, PASS = 8, DAYS = 2, WEEK = 3, RECHECK = 7 * 864e5;
const RECUR = .3;                                                              // a fault must show up in 3 swings of 10 to count

export const blankPlan = () => ({ t: 0, base: {}, focus: null, parked: null, fixed: [], cur: null });
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** How often each fault showed up. lists: one array of fault ids per swing. */
export function tally(lists) {
  const by = {};
  for (const l of lists) for (const id of new Set(l)) by[id] = (by[id] || 0) + 1;
  return { n: lists.length, by };
}

/** Remember the latest picture of the swing from one side, and keep the first one to compare against. */
export function record(plan, view, lists, now = Date.now()) {
  const t = { ...tally(lists), at: now }, old = plan.base[view];
  plan.base[view] = { ...t, first: old?.first || t };
}

/** Faults that keep coming back, the most important first. Setup faults go up the list because they cause others. */
export function recurring(plan, view) {
  const b = plan.base[view], skip = new Set(plan.fixed.map(f => f.id)); if (!b) return [];
  return Object.entries(b.by).filter(([id, c]) => FAULTS[id] && !skip.has(id) && c >= RECUR * b.n)
    .map(([id, c]) => ({ id, c, n: b.n, rank: c / b.n * FAULTS[id].w * (FAULTS[id].phase === 'address' ? 1.4 : 1) }))
    .sort((a, b) => b.rank - a.rank);
}

const focusOn = (id, view, now, keep) => ({ id, view, since: now, days: {}, fade: 1, lv: 1, ...(keep ? { keep: true } : {}) });

/** Decide what to work on. Returns 'dtl' or 'face' when it needs to see the swing from that side first. */
export function pickNext(plan, now = Date.now()) {
  for (const view of ['face', 'dtl']) {
    if (!plan.base[view]) { plan.focus = null; return view; }
    const top = recurring(plan, view)[0]; if (top) { plan.focus = focusOn(top.id, view, now); return null; }
  }
  plan.focus = focusOn('finish', 'face', now, true);                            // nothing keeps going wrong: look after balance
  return null;
}
export function setFocus(plan, id, now = Date.now()) {
  const v = FAULTS[id].view; plan.fixed = plan.fixed.filter(f => f.id !== id); plan.parked = null;
  plan.focus = focusOn(id, v === 'both' ? plan.focus?.view || 'face' : v, now);
}
export const viewNeeded = plan => plan.focus ? null : !plan.base.face ? 'face' : !plan.base.dtl ? 'dtl' : null;
export const dueCheck = (plan, now = Date.now()) => plan.focus && plan.fixed.find(f => !f.kept && now >= f.check) || null;

/**
 * Score a ten-swing test of the current fault.
 * Two passing days fix it. Doing well also thins out the feedback, so the feel has to come from the player.
 */
export function finishTest(plan, lists, now = Date.now()) {
  const F = plan.focus, id = F.id, hit = lists.filter(l => !l.includes(id)).length, n = lists.length, passed = hit >= PASS * n / SWINGS && n >= PASS;
  record(plan, F.view, lists, now); if (hit >= .6 * n) F.fade = 3;
  const out = { id, hit, n, passed, fixed: false, need: null };
  if (passed) F.days[dayKey(now)] = 1;
  if (F.keep) { if (recurring(plan, F.view).length) out.need = pickNext(plan, now); return out; }
  if (Object.keys(F.days).length >= DAYS) {
    out.fixed = true; plan.fixed = [...plan.fixed.filter(f => f.id !== id), { id, view: F.view, at: now, check: now + RECHECK }];
    if (plan.parked) { plan.focus = plan.parked; plan.parked = null; } else out.need = pickNext(plan, now);
  }
  return out;
}

/** A week later: is the old fault still gone? If not, it goes back to the front of the line. */
export function finishRecheck(plan, id, lists, now = Date.now()) {
  const f = plan.fixed.find(x => x.id === id), hit = lists.filter(l => !l.includes(id)).length, n = lists.length, passed = hit >= PASS * n / SWINGS;
  record(plan, f.view, lists, now);
  if (passed) f.kept = now; else { plan.fixed = plan.fixed.filter(x => x !== f); plan.parked = plan.focus?.keep ? null : plan.focus; plan.focus = focusOn(id, f.view, now); }
  return { id, hit, n, passed, recheck: true };
}

/** Different days practised since Monday. */
export function weekDays(sessions, now = Date.now()) {
  const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return new Set(sessions.filter(s => s.id >= d.getTime()).map(s => s.day)).size;
}

/** The scoring inside a drill game: racks of targets, a running streak, and a limit that adapts to the player. */
export class Score {
  constructor({ size = 10, lv = 1, record = 0 } = {}) { Object.assign(this, { size, lv, record, down: 0, streak: 0, best: 0, tries: 0, miss: 0, rack: 0 }); }
  add(good) {
    this.tries++; const out = { good };
    if (!good) { this.streak = 0; if (++this.miss >= 3 && this.lv > 0) { this.lv--; this.miss = 0; out.easier = true; } return out; }
    this.miss = 0; this.down++; this.streak++; this.rack++;
    if (this.streak > this.best) { this.best = this.streak; out.record = this.best > this.record && this.record > 0; }
    if (this.rack >= this.size) { this.rack = 0; out.cleared = true; if (this.lv < 2) { this.lv++; out.tighter = true; } }
    return out;
  }
}
