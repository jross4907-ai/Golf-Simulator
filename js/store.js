// Your progress. Kept in this browser, and in your private Claude storage when that is available so phone and TV match.
import { blankPlan } from './plan.js';
const KEY = 'golf-coach-v1';
const blank = () => ({ profile: { left: false, heightIn: 69, reach: 'gentle', tee: 'forward', help: 'relaxed', voice: true, view: 'face', input: 'tap', t: 0 }, lessons: {}, swings: [], drills: {}, round: null, best: [], speeds: { face: [], dtl: [] }, plan: blankPlan(), sessions: [], drillBest: {}, family: { t: 0, players: [] }, match: null, matches: [] });
let s = blank(), doc = null, timer = 0, base = false; const subs = new Set();
try { const j = JSON.parse(localStorage.getItem(KEY)); if (j) s = merge(blank(), j); } catch { }
export const state = () => s;
export const onChange = f => { subs.add(f); return () => subs.delete(f); };

function merge(a, b) {
  const o = { ...blank(), ...a }; if (!b || typeof b !== 'object') return o;
  o.profile = (b.profile?.t || 0) >= (a.profile?.t || 0) ? { ...a.profile, ...b.profile } : { ...b.profile, ...a.profile };
  o.lessons = { ...a.lessons, ...b.lessons }; o.drills = { ...a.drills }; for (const k in b.drills || {}) o.drills[k] = Math.max(o.drills[k] || 0, b.drills[k]);
  const by = (x, y, n) => { const m = new Map(); for (const q of [...(x || []), ...(y || [])]) if (q && q.id) m.set(q.id, q); return [...m.values()].sort((p, q) => p.id - q.id).slice(-n); };
  o.swings = by(a.swings, b.swings, 80); o.best = by(a.best, b.best, 30);
  o.round = (b.round?.t || 0) > (a.round?.t || 0) ? b.round : a.round;
  o.speeds = { face: (b.speeds?.face?.length ? b : a).speeds?.face || [], dtl: (b.speeds?.dtl?.length ? b : a).speeds?.dtl || [] };
  o.plan = { ...blankPlan(), ...((b.plan?.t || 0) > (a.plan?.t || 0) ? b.plan : a.plan) }; o.sessions = by(a.sessions, b.sessions, 120);
  o.family = (b.family?.t || 0) > (a.family?.t || 0) ? b.family : a.family || o.family; o.match = (b.match?.t || 0) > (a.match?.t || 0) ? b.match : a.match || null; o.matches = by(a.matches, b.matches, 200);
  o.drillBest = { ...a.drillBest }; for (const k in b.drillBest || {}) o.drillBest[k] = Math.max(o.drillBest[k] || 0, b.drillBest[k]);
  return o;
}
export function save(fn) {
  fn?.(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } subs.forEach(f => f(s));
  clearTimeout(timer); if (doc && base) timer = setTimeout(push, 1500);
}
export const saveFamily = fn => save(x => { fn(x.family, x); x.family.t = Date.now(); });
/** Change the daily plan. The newest copy wins when two screens disagree. */
export const savePlan = fn => save(x => { fn(x.plan, x); x.plan.t = Date.now(); });
export const setProfile = p => save(x => Object.assign(x.profile, p, { t: Date.now() }));
let busy = false, again = false;
async function push() { if (busy) { again = true; return; } busy = true; try { await doc.set({ json: JSON.stringify(s), t: Date.now() }); } catch { } busy = false; if (again) { again = false; push(); } }

export async function connectStore() {
  if (!window.claude?.use) return; const [db, user] = await Promise.all(['db', 'user'].map(n => window.claude.use(n).catch(() => null))); const id = await user?.id(); if (!db || !id) return;
  doc = db.doc(`data/users/${id}/state`);
  doc.onSnapshot(snap => {
    if (snap.metadata?.fromCache) return; base = true; if (!snap.exists) { push(); return; } if (snap.metadata?.hasPendingWrites) return;
    try { const r = JSON.parse(snap.data().json), m = merge(s, r); if (JSON.stringify(m) !== JSON.stringify(s)) { s = m; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } subs.forEach(f => f(s)); } } catch { }
  }, () => { doc = null; });
}
/** The player's own full-swing hand speed, learned from recent swings. */
export const refSpeed = view => refOf(s.speeds[view]);
export function refOf(list) { const a = [...(list || [])].sort((x, y) => x - y); if (!a.length) return 0; return a[Math.min(a.length - 1, Math.floor(a.length * .8))] / (a.length < 4 ? .97 : 1); }
export function addSpeed(view, v) { save(x => { (x.speeds[view] ||= []).push(Math.round(v * 10) / 10); x.speeds[view] = x.speeds[view].slice(-14); }); }
export const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
