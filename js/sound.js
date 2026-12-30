// Voice prompts and small synthesized sounds.
import { state } from './store.js';
let ac = null; const ctx = () => { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { } return ac; };
export const unlock = () => { ctx(); try { if (window.speechSynthesis && !unlock.did) { unlock.did = 1; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch { } };
export function say(t, now = true) { if (!state().profile.voice || !window.speechSynthesis) return; try { if (now) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = 1; speechSynthesis.speak(u); } catch { } }
export const hush = () => { try { speechSynthesis.cancel(); } catch { } };
export function beep(f = 880, d = .12, v = .15) { const a = ctx(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d); }
function noise(d, f, q, v, type = 'bandpass', f2) { const a = ctx(); if (!a) return; const n = a.sampleRate * d | 0, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), k = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; k.type = type; k.frequency.setValueAtTime(f, a.currentTime); if (f2) k.frequency.exponentialRampToValueAtTime(f2, a.currentTime + d); k.Q.value = q; g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + d); s.connect(k).connect(g).connect(a.destination); s.start(); }
export const fx = {
  hit: p => { noise(.05, 2600, .8, .5 * p + .1); beep(1500, .05, .18 * p); noise(.35, 500, .7, .16 * p, 'bandpass', 1800); }, putt: () => { noise(.03, 1700, 1, .22); beep(900, .035, .1); },
  cup: () => { [0, 70, 130].forEach((t, i) => setTimeout(() => { noise(.05, 700 - i * 120, 3, .4); beep(420 - i * 60, .07, .16); }, t)); }, splash: () => { noise(.7, 900, .6, .45, 'lowpass', 250); },
  tree: () => noise(.25, 1900, .7, .28), land: () => noise(.07, 220, 1, .35, 'lowpass'), clap: () => { for (let i = 0; i < 46; i++) setTimeout(() => noise(.03, 1100 + Math.random() * 900, 1.2, .07 * Math.random() + .02), Math.random() * 1500); }, tick: () => beep(1250, .03, .05),
  good: n => { const f = 523 * 2 ** (Math.min(12, n) / 12); beep(f, .16, .2); setTimeout(() => beep(f * 1.5, .22, .18), 90); noise(.06, 1800, 1, .2); },   // climbs with your streak
  buzz: () => { [0, 60, 120].forEach(t => setTimeout(() => beep(118, .09, .4), t)); }, chime: () => beep(1320, .25, .16),
  win: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .3, .2), i * 110)); },
  beat: () => { [0, 300, 600, 900].forEach(t => setTimeout(() => beep(700, .06, .25), t)); setTimeout(() => beep(1400, .16, .32), 1200); },
};
