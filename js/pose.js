// Body tracking. Wraps MediaPipe Pose Landmarker (runs entirely on this device).
import { PoseLandmarker } from '../vendor/mp/vision_bundle.mjs';

const at = p => new URL('../vendor/mp/' + p, import.meta.url).href;
let ready = null;

async function bytes(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`The body tracker did not load (error ${res.status}). Reload the page and try again.`);
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const parts = []; let got = 0;
  for (const rd = res.body.getReader(); ;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); got += value.length; onProgress?.(got);
  }
  const out = new Uint8Array(got); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** Load the tracker once. onProgress(text) reports megabytes received. */
export function loadPose(onProgress) {
  return ready ??= (async () => {
    const mb = n => (n / 1048576).toFixed(1);
    const model = await bytes(at('pose_full.task'), n => onProgress?.(`Loading the body tracker, ${mb(n)} of 9.0 MB`));
    onProgress?.('Starting the body tracker');
    const files = { wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: at('vision_wasm_internal.wasm') };
    const opts = delegate => ({
      baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numPoses: 1,
      minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5,
    });
    let lm;
    try { lm = await PoseLandmarker.createFromOptions(files, opts('GPU')); }
    catch { lm = await PoseLandmarker.createFromOptions(files, opts('CPU')); }
    return new Tracker(lm);
  })().catch(e => { ready = null; throw e; });
}

class Tracker {
  constructor(lm) { this.lm = lm; this.last = 0; }
  /** Returns a frame {t, a, p:[[x,y,vis]…33], w:[[x,y,z]…33]} or null. x is scaled by aspect so x and y share a unit. */
  detect(source, t, w, h) {
    const ts = this.last = Math.max(this.last + 1, Math.round(performance.now()));
    const r = this.lm.detectForVideo(source, ts);
    if (!r.landmarks?.length) return null;
    const a = w / h, r4 = n => Math.round(n * 1e4) / 1e4;
    return {
      t, a,
      p: r.landmarks[0].map(q => [r4(q.x * a), r4(q.y), Math.round((q.visibility ?? 1) * 100) / 100]),
      w: r.worldLandmarks[0].map(q => [r4(q.x), r4(q.y), r4(q.z)]),
    };
  }
}
