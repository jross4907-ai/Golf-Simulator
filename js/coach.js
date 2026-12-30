// Optional: ask Claude about a swing or any golf question. Hidden where Claude is not available.
let ask = null; const waiters = new Set();
export const onCoach = f => { ask ? f() : waiters.add(f); };
export async function connectCoach() { ask = await window.claude?.use?.('sample').catch(() => null) || null; if (ask) waiters.forEach(f => f()); }
export const hasCoach = () => !!ask;
const WHY = { rate_limited: 'You have reached a limit for now. Try again in a while.', session_expired: 'Sign in to Claude again, then try once more.', refused: 'I cannot help with that one. Try asking it differently.', images_unavailable: 'Pictures cannot be sent from here.' };
/** Streams an answer into out. images: Blob[] */
export async function coach(prompt, out, images) {
  out.hidden = false; out.textContent = 'Thinking'; const o = { onText: ({ text }) => { out.textContent = text; }, cache: false };
  if (images?.length) { const l = await ask.limits().catch(() => null); if (l?.images) o.images = images.slice(0, l.images.maxCount); else prompt += '\n(The pictures could not be attached. Work from the measurements.)'; }
  try { const r = await ask(prompt, o); out.textContent = r.text; } catch (e) { if (['not_granted', 'sampling_disabled', 'not_declared'].includes(e.code)) { out.textContent = 'Claude is not allowed for this page. You can turn it on from the page menu.'; } else out.textContent = (e.text ? e.text + '\n\n' : '') + (WHY[e.code] || 'That did not go through. Press the button to try again.'); }
}
export const VOICE = 'You are a kind, plain-spoken golf coach talking to an adult beginner who has only played a couple of times, years ago. Use short sentences and everyday words, explain any golf term, give at most two things to work on, and be honest when you are not sure. Plain text only: no markdown, no headings, no emoji. Under 170 words.';
