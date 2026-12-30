// Links your phone and your TV when both have this page open. Everything here is optional.
let room = null, ns = null; const subs = { swing: [], cmd: [], need: [], peers: [] };
export const link = { peers: [], on(t, f) { subs[t].push(f); return () => { subs[t] = subs[t].filter(x => x !== f); }; }, get ok() { return !!room; } };
const tell = (t, d) => subs[t].forEach(f => f(d));

export async function connect() {
  if (ns || !window.claude?.use) return; ns = await window.claude.use('room').catch(() => null); if (!ns) return; room = ns;
  const mine = m => m.isMe && !m.sameTab;                                      // only this account's other screens
  for (const t of ['swing', 'cmd', 'need']) room.on(t, m => { if (mine(m) && m.data && typeof m.data === 'object') tell(t, m.data); }, () => { room = null; link.peers = []; tell('peers', []); });
  room.onPeers(({ peers }) => { link.peers = peers.filter(p => p.isMe && !p.sameTab).map(p => ({ role: String(p.presence.role || ''), need: p.presence.need })); tell('peers', link.peers); }, () => {});
  if (role) room.presence({ role }).catch(() => {});
}
let role = '';
export function setRole(r) { role = r; room?.presence({ role: r }).catch(() => {}); }
export function setNeed(n) { room?.presence({ need: n }).catch(() => {}); }
export function send(t, d) { room?.emit(t, d).catch(() => {}); }
