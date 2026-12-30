// Draws one hole: ground, trees, water, sky, golfer, ball, tracer and cameras.
import * as THREE from '../vendor/three.module.min.js';
import { S, Hole, rng } from './course.js';
import { Golfer, SWINGS } from './golfer.js';

const PX = 4, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const LIGHTS = [ // morning, midday, evening
  { top: 0x3f86c9, low: 0xf6dfc0, sun: 0xffe2b4, k: 2.5, el: .42, az: 2.2, amb: 1.25, fog: 0xe3dccb },
  { top: 0x2c7fd0, low: 0xcfe6f2, sun: 0xfff6e2, k: 2.7, el: .95, az: 1.2, amb: 1.35, fog: 0xcfe2ea },
  { top: 0x3f6fae, low: 0xf8c48c, sun: 0xffc785, k: 2.7, el: .30, az: -2.3, amb: 1.15, fog: 0xecc9a2 },
];

function tile() {                                                              // grass detail, repeated across the ground
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), R = rng(3);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const x = R() * 256, y = R() * 256, l = 3 + R() * 6, v = 128 + (R() - .5) * 120 | 0; g.strokeStyle = `rgba(${v},${v},${v},.5)`; g.lineWidth = .8 + R(); for (const [ox, oy] of [[0, 0], [256, 0], [0, 256]]) { g.beginPath(); g.moveTo(x - ox, y - oy); g.lineTo(x - ox + (R() - .5) * 3, y - oy - l); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

function paint(H) {
  const W = (H.maxX - H.minX), L = (H.maxZ - H.minZ), c = document.createElement('canvas'); c.width = Math.round(W * PX); c.height = Math.round(L * PX);
  const g = c.getContext('2d'), R = rng(H.def.n + 50); g.scale(PX, PX); g.translate(-H.minX, -H.minZ);
  g.fillStyle = '#3f7a35'; g.fillRect(H.minX, H.minZ, W, L);
  for (let i = 0; i < 700; i++) { const x = H.minX + R() * W, z = H.minZ + R() * L, r = 4 + R() * 16; g.fillStyle = R() < .5 ? 'rgba(40,92,38,.13)' : 'rgba(126,148,66,.10)'; g.beginPath(); g.ellipse(x, z, r, r * .6, R() * 3, 0, 7); g.fill(); }
  const fair = (pad) => { g.beginPath(); for (let d = H.d0 + (H.def.par === 3 ? H.len - H.d0 - 42 : H.def.range ? 20 : 48); d <= H.len; d += 1.5) { const p = H.along(d), r = H.width(d) + pad; g.moveTo(p.x + r, p.z); g.arc(p.x, p.z, r, 0, 7); } };
  fair(3.2); g.fillStyle = '#4b8c3d'; g.fill();                                  // first cut
  fair(0); g.fillStyle = '#63a94c'; g.fill();
  g.save(); fair(0); g.clip(); g.fillStyle = 'rgba(150,205,105,.30)';
  for (let d = 0; d < H.len + 40; d += 16) { const p = H.along(d); g.save(); g.translate(p.x, p.z); g.rotate(Math.atan2(p.tx, -p.tz)); g.fillRect(-60, -8, 120, 8); g.restore(); }
  g.restore();
  const T = H.tee; g.save(); g.translate(T.x, T.z); g.rotate(Math.atan2(T.tx, -T.tz)); g.fillStyle = '#4b8c3d'; g.fillRect(-5.2, -6.2, 10.4, 12.4); g.fillStyle = '#6fb457'; g.fillRect(-4, -5, 8, 10); g.fillStyle = 'rgba(160,215,115,.35)'; for (let i = -4; i < 4; i += 2) g.fillRect(i, -5, 1, 10); g.restore();
  const ell = (q, k) => { g.beginPath(); g.ellipse(q.x, q.z, q.a * k, q.b * k, q.r, 0, 7); };
  for (const q of H.W) { ell(q, 1.16); g.fillStyle = '#5f8a3f'; g.fill(); ell(q, 1.06); g.fillStyle = '#7c7a4a'; g.fill(); ell(q, 1); g.fillStyle = '#2c4f4b'; g.fill(); }
  g.lineJoin = g.lineCap = 'round';
  for (const q of H.C) { const ln = (k, col) => { g.beginPath(); q.p.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.lineWidth = q.w * 2 * k; g.strokeStyle = col; g.stroke(); }; ln(1.5, '#5f8a3f'); ln(1.15, '#7c7a4a'); ln(1, '#2c4f4b'); }
  for (const q of H.B) { ell(q, 1.1); g.fillStyle = '#4f8a3a'; g.fill(); ell(q, 1); g.fillStyle = '#e6d3a1'; g.fill(); g.save(); ell(q, 1); g.clip(); g.strokeStyle = 'rgba(176,146,92,.25)'; g.lineWidth = .15; for (let i = -20; i < 20; i += .55) { g.beginPath(); g.arc(q.x, q.z + i * 2, 16, 0, Math.PI); g.stroke(); } ell(q, .97); g.strokeStyle = 'rgba(150,118,66,.35)'; g.lineWidth = .7; g.stroke(); g.restore(); }
  if (!H.def.range) {
    const G = H.green; ell(G, 1.14); g.fillStyle = '#5da348'; g.fill(); ell(G, 1); g.fillStyle = '#84c765'; g.fill();
    g.save(); ell(G, 1); g.clip(); g.fillStyle = 'rgba(178,228,138,.32)'; for (let i = -24; i < 24; i += 2.4) g.fillRect(G.x + i, G.z - 24, 1.2, 48); g.restore();
  } else for (let d = 50; d <= 250; d += 50) { const p = H.along(d); g.fillStyle = '#84c765'; g.beginPath(); g.ellipse(p.x + (d % 100 ? 14 : -12), p.z, 11, 8, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = .5; g.beginPath(); g.moveTo(p.x - 48, p.z); g.lineTo(p.x + 48, p.z); g.stroke(); }
  const s = H.sunXZ; for (const t of H.trees) { g.fillStyle = 'rgba(18,44,26,.34)'; g.beginPath(); g.ellipse(t.x - s[0] * t.ht * .45, t.z - s[1] * t.ht * .45, t.ht * .62, t.r * .8, Math.atan2(s[1], s[0]), 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function merged(parts) {                                                       // [geometry, colour, matrix] into one coloured geometry
  const pos = [], nor = [], col = [];
  for (const [g0, c, m] of parts) { const g = (g0.index ? g0.toNonIndexed() : g0).applyMatrix4(m); g.computeVertexNormals(); const C = new THREE.Color(c), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); const k = .82 + .3 * clamp(p.getY(i) / 14, 0, 1); col.push(C.r * k, C.g * k, C.b * k); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return o;
}
const M = (x, y, z, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion(), V3(sx, sy, sz));
function treeGeos() {
  const cone = (r, h) => new THREE.ConeGeometry(r, h, 9), tr = (r, h) => new THREE.CylinderGeometry(r * .7, r, h, 6), blob = r => { const g = new THREE.IcosahedronGeometry(r, 1), R = rng(r * 100 | 0), p = g.attributes.position, m = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!m.has(k)) m.set(k, .86 + R() * .26); const s = m.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } return g; };
  return [
    merged([[tr(.35, 4), 0x5f4a35, M(0, 2, 0)], [cone(3.1, 6), 0x24573a, M(0, 5.4, 0)], [cone(2.5, 5.2), 0x2a6341, M(0, 8.4, 0)], [cone(1.7, 4.4), 0x316e48, M(0, 11.8, 0)]]),
    merged([[tr(.45, 5), 0x6b5440, M(0, 2.4, 0)], [blob(3), 0x3a7a37, M(0, 6.4, 0, 1.15, .85, 1.15)], [blob(2.3), 0x438440, M(1.8, 7.6, .8)], [blob(2.1), 0x4a8c42, M(-1.6, 8, -.7)], [blob(1.7), 0x56993f, M(.2, 9.4, .2)]]),
    merged([[tr(.24, 6), 0xd6d2c4, M(0, 3, 0)], [blob(2.1), 0x6c9c3e, M(0, 6.6, 0, 1, 1.35, 1)], [blob(1.6), 0x7fae49, M(.4, 9.6, .2, 1, 1.3, 1)]]),
  ];
}

export class World {
  constructor(canvas, { left = false } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.setPixelRatio(Math.min(1.75, devicePixelRatio)); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12;
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(48, 1, .15, 1600); this.left = left; this.detail = tile(); this.tg = treeGeos(); this.time = 0;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x4c7040, 1); this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 90 }); this.sun.shadow.bias = -.0006; this.s.add(this.hemi, this.sun, this.sun.target);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sc: { value: new THREE.Color() }, sd: { value: V3() }, t: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,low,sc,sd;uniform float t;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float f(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
        void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(low,top,pow(smoothstep(0.,.75,y),.6));float s=max(dot(v,sd),0.);c+=sc*(pow(s,600.)*3.+pow(s,14.)*.28);
        if(v.y>.02){vec2 p=v.xz/(v.y+.12)*1.15+vec2(t*.006,0.);float k=smoothstep(.50,.78,f(p))*smoothstep(.02,.2,v.y);float lit=clamp(f(p+sd.xz*.12)*1.3,.0,1.);c=mix(c,mix(vec3(1.),low*.86,lit*.55),k*.85);}
        gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })); this.s.add(this.sky);
    this.g = new Golfer({ left }); this.g.scale.setScalar(1.094); this.s.add(this.g);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(.024, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x777777, roughness: .4 })); this.ball.castShadow = true; this.s.add(this.ball);
    this.shade = new THREE.Mesh(new THREE.CircleGeometry(.03, 16), new THREE.MeshBasicMaterial({ color: 0x0c2212, transparent: true, opacity: .45, depthWrite: false })); this.shade.rotation.x = -Math.PI / 2; this.s.add(this.shade);
    this.tr = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false })); this.tr.frustumCulled = false; this.s.add(this.tr); this.trail = [];
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75, depthWrite: false, toneMapped: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; this.s.add(this.ring);
    this.line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, toneMapped: false })); this.line.visible = false; this.line.frustumCulled = false; this.s.add(this.line);
    this.cp = V3(0, 5, 10); this.cl = V3(); this.want = { p: V3(), l: V3(), f: 48, k: 3 }; this.group = null; this.anim = null;
    this.size();
  }
  size() { const c = this.r.domElement, w = c.clientWidth || 1280, h = c.clientHeight || 720; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  load(H) {
    if (this.group) { this.s.remove(this.group); this.group.traverse(o => { if (o.geometry && !this.tg.includes(o.geometry)) o.geometry.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } o.dispose?.(); }); }
    this.H = H; const G = this.group = new THREE.Group(); this.s.add(G);
    const n = H.def.n, L = LIGHTS[n === 0 ? 1 : n <= 5 ? 0 : n <= 13 ? 1 : 2];
    const sd = V3(Math.cos(L.az) * Math.cos(L.el), Math.sin(L.el), Math.sin(L.az) * Math.cos(L.el)); this.sd = sd; H.sunXZ = [sd.x, sd.z];
    this.sun.color.set(L.sun); this.sun.intensity = L.k; this.hemi.intensity = L.amb; this.hemi.color.set(L.low).lerp(new THREE.Color(0xffffff), .5); this.s.fog = new THREE.Fog(L.fog, 140, 900);
    const u = this.sky.material.uniforms; u.top.value.set(L.top); u.low.value.set(L.low); u.sc.value.set(L.sun); u.sd.value.copy(sd);
    // ground
    const g = new THREE.BufferGeometry(), pos = new Float32Array(H.nx * H.nz * 3), uv = new Float32Array(H.nx * H.nz * 2), idx = [];
    for (let j = 0; j < H.nz; j++) for (let i = 0; i < H.nx; i++) { const k = j * H.nx + i; pos.set([H.minX + i * 2, H.H[k], H.minZ + j * 2], k * 3); uv.set([i * 2 / (H.maxX - H.minX), 1 - j * 2 / (H.maxZ - H.minZ)], k * 2); if (i < H.nx - 1 && j < H.nz - 1) idx.push(k, k + H.nx, k + 1, k + 1, k + H.nx, k + H.nx + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const det = this.detail, withDetail = m => { m.onBeforeCompile = s => { s.uniforms.det = { value: det }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;uniform sampler2D det;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat dd=distance(wp,cameraPosition);float a1=texture2D(det,wp.xz*.42).r,a2=texture2D(det,wp.xz*.045).r;diffuseColor.rgb*=1.+(a1-.5)*.75*(1.-smoothstep(8.,60.,dd))+(a2-.5)*.45;'); }; return m; };
    const ground = new THREE.Mesh(g, withDetail(new THREE.MeshLambertMaterial({ map: paint(H) }))); ground.receiveShadow = true; G.add(ground);
    // hills beyond the edges
    const rim = [], cx = (H.minX + H.maxX) / 2, cz = (H.minZ + H.maxZ) / 2, X = H.minX + (H.nx - 1) * 2, Z = H.minZ + (H.nz - 1) * 2, st = 10;
    for (let x = H.minX; x < X; x += st) rim.push([x, H.minZ, 0, -1]); for (let z = H.minZ; z < Z; z += st) rim.push([X, z, 1, 0]); for (let x = X; x > H.minX; x -= st) rim.push([x, Z, 0, 1]); for (let z = Z; z > H.minZ; z -= st) rim.push([H.minX, z, -1, 0]);
    const lev = [0, 14, 40, 90, 190, 340], hp = [], hi = [], far = [], N = rim.length;
    lev.forEach((e, k) => rim.forEach(([x, z]) => { const dx = x - cx, dz = z - cz, m = Math.hypot(dx, dz), px = x + dx / m * e, pz = z + dz / m * e, y = H.h(x, z) * Math.max(0, 1 - e / 60) + (k ? 2 + e * .10 * (.5 + H.n(px * .012 + 5, pz * .012)) + (H.n(px * .03, pz * .03) - .5) * 5 : 0); hp.push(px, y, pz); if (k && k < 4) far.push([px, y, pz]); }));
    for (let k = 0; k < lev.length - 1; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N; hi.push(a, b, a + N, b, b + N, a + N); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setIndex(hi); hg.computeVertexNormals(); G.add(new THREE.Mesh(hg, withDetail(new THREE.MeshLambertMaterial({ color: 0x3f7a35, side: THREE.DoubleSide }))));
    // trees
    const R = rng(n + 90), all = [...H.trees]; for (const [x, y, z] of far) for (let i = 0; i < 2; i++) if (R() < .8) all.push({ x: x + (R() - .5) * 14, z: z + (R() - .5) * 14, y: y - 1.2, kind: R() < .5 ? 0 : 1, s: 1 + R() * .7, a: R() * 6, c: R() });
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = V3(0, 1, 0), col = new THREE.Color(), tm = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (let k = 0; k < 3; k++) { const T = all.filter(t => t.kind === k), I = new THREE.InstancedMesh(this.tg[k], tm, T.length); T.forEach((t, i) => { m4.compose(V3(t.x, t.y - .2, t.z), q4.setFromAxisAngle(up, t.a), V3(t.s, t.s, t.s)); I.setMatrixAt(i, m4); I.setColorAt(i, col.setHSL(.27 + (t.c - .5) * .07, .25, .78 + t.c * .22)); }); I.frustumCulled = false; G.add(I); }
    // water
    this.wm = new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, sd: { value: sd }, sky: { value: new THREE.Color(L.top) }, low: { value: new THREE.Color(L.low) }, sc: { value: new THREE.Color(L.sun) }, fg: { value: new THREE.Color(L.fog) } },
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 w;uniform float t;uniform vec3 sd,sky,low,sc,fg;void main(){vec3 v=cameraPosition-w;float D=length(v);v/=D;float k=1./(1.+D*.012);
        vec2 p=w.xz;vec3 n=normalize(vec3((sin(p.x*.9+t*1.1+sin(p.y*.7))+sin(p.y*1.7-t*1.4+p.x*.6)+.6*sin(p.x*3.1-p.y*2.3+t*2.2))*.035*k,1.,(cos(p.y*.8+t*.9+sin(p.x*.6))+cos(p.x*1.5+t*1.2-p.y*.5)+.6*cos(p.y*3.3+p.x*1.9-t*2.))*.035*k));
        float f=.10+.90*pow(1.-max(dot(n,v),0.),4.);vec3 r=reflect(-v,n);vec3 s=mix(low,sky,smoothstep(-.05,.28,r.y))*vec3(.86,.95,1.);vec3 c=mix(vec3(.05,.20,.22),s,clamp(f+.12,0.,1.));c+=sc*pow(max(dot(r,sd),0.),260.)*1.6;c=mix(c,fg,smoothstep(140.,900.,D));gl_FragColor=vec4(c,.93);\n#include <colorspace_fragment>\n}` });
    for (const w of H.W) { const e = new THREE.Mesh(new THREE.CircleGeometry(1, 56), this.wm); e.rotation.set(-Math.PI / 2, 0, -w.r); e.scale.set(w.a * 1.05, w.b * 1.05, 1); e.position.set(w.x, w.y, w.z); G.add(e); }
    for (const c of H.C) { const p = [], ix = []; c.p.forEach((a, i) => { const b = c.p[Math.min(c.p.length - 1, i + 1)], o = c.p[Math.max(0, i - 1)], tx = b[0] - o[0], tz = b[1] - o[1], m = Math.hypot(tx, tz), k = c.w * 1.12; p.push(a[0] - tz / m * k, c.y, a[1] + tx / m * k, a[0] + tz / m * k, c.y, a[1] - tx / m * k); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }); const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); e.setIndex(ix); const me = new THREE.Mesh(e, this.wm); this.wm.side = THREE.DoubleSide; G.add(me); }
    // flag, cup, tee markers, distance posts
    const std = c => new THREE.MeshStandardMaterial({ color: c, roughness: .7 }), add = (ge, ma, x, y, z) => { const o = new THREE.Mesh(ge, ma); o.position.set(x, y, z); o.castShadow = true; G.add(o); return o; };
    this.flag = null;
    if (!H.def.range) {
      const P = H.pin; const cup = add(new THREE.CircleGeometry(.075, 24), new THREE.MeshBasicMaterial({ color: 0x0b140d }), P.x, P.y + .012, P.z); cup.rotation.x = -Math.PI / 2; const rim2 = add(new THREE.RingGeometry(.075, .09, 24), new THREE.MeshBasicMaterial({ color: 0xf4f4ee }), P.x, P.y + .013, P.z); rim2.rotation.x = -Math.PI / 2;
      this.pole = add(new THREE.CylinderGeometry(.018, .018, 2.6, 8), std(0xf6f4ea), P.x, P.y + 1.3, P.z); const fg = new THREE.PlaneGeometry(.95, .62, 10, 4); fg.translate(.475, 0, 0); this.flag = add(fg, new THREE.MeshLambertMaterial({ color: 0xe0352b, side: THREE.DoubleSide }), P.x, P.y + 2.28, P.z); this.fp = fg.attributes.position.array.slice();
      for (const [y, c] of [[100, 0xe0352b], [150, 0xffffff], [200, 0x2c6fbb]]) if (H.len - y > H.d0 + 60) { const q = H.along(H.len - y); for (const s of [-1, 1]) { const w = H.width(H.len - y) + 2, x = q.x + q.nx * w * s, z = q.z + q.nz * w * s; add(new THREE.CylinderGeometry(.09, .09, 1.1, 8), std(c), x, H.h(x, z) + .5, z); } }
    } else for (let d = 50; d <= 250; d += 50) { const q = H.along(d), x = q.x + (d % 100 ? 14 : -12); add(new THREE.CylinderGeometry(.05, .05, 3.4, 8), std(0xf6f4ea), x, H.h(x, q.z) + 1.7, q.z); const f = add(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshLambertMaterial({ color: [0xe0352b, 0xf2c230, 0xffffff, 0x2c6fbb, 0xe0352b][d / 50 - 1], side: THREE.DoubleSide }), x + .9, H.h(x, q.z) + 2.8, q.z); f.castShadow = false; }
    const T = H.tee; for (const s of [-1, 1]) { const x = T.x + T.nx * 3 * s + T.tx * .4, z = T.z + T.nz * 3 * s + T.tz * .4; add(new THREE.SphereGeometry(.085, 14, 10), std(0xe0352b), x, H.h(x, z) + .07, z); }
    // slope dots for reading greens
    const dots = []; if (!H.def.range) for (let i = -20; i <= 20; i += 1.25) for (let j = -20; j <= 20; j += 1.25) { const x = H.green.x + i, z = H.green.z + j; if (Hole.ell(H.green, x, z) < .98) { const [a, b] = H.grad(x, z); dots.push([x, z, a, b]); } }
    this.dots = dots; const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dots.length * 3), 3)); const dc = new Float32Array(dots.length * 3); dots.forEach((d, i) => { const k = clamp(Math.hypot(d[2], d[3]) / .035, 0, 1); col.setRGB(1, 1 - .55 * k, 1 - .85 * k); dc.set([col.r, col.g, col.b], i * 3); }); dg.setAttribute('color', new THREE.BufferAttribute(dc, 3));
    this.dm = new THREE.Points(dg, new THREE.PointsMaterial({ size: .06, vertexColors: true, transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); this.dm.visible = false; this.dm.frustumCulled = false; G.add(this.dm);
    this.clearTrail();
  }
  clearTrail() { this.trail = []; this.tr.visible = false; }
  setBall(b, moving) {
    this.b = b; this.ball.position.set(b.x, b.y + .024, b.z);
    if (moving) { const l = this.trail[this.trail.length - 1]; if (!l || Math.hypot(l[0] - b.x, l[1] - b.y, l[2] - b.z) > (b.air ? 1.1 : .35)) this.trail.push([b.x, b.y + .05, b.z]); }
  }
  /** Stand the golfer to the ball and put the camera behind. */
  address({ ball, aim, club, kind, preview, land, snap }) {
    this.aim = aim; this.kind = kind; const d = V3(Math.sin(aim), 0, -Math.cos(aim)), rt = V3(-d.z, 0, d.x), sd = this.left ? -1 : 1, reach = (kind === 'putt' ? .70 : .82) * 1.094;
    this.g.visible = true; this.g.setClub(club.kind === 'putter' ? 'putter' : club.kind); const gx = ball.x - rt.x * reach * sd, gz = ball.z - rt.z * reach * sd;
    this.g.position.set(gx, this.H.h(gx, gz) + (kind === 'putt' ? 0 : .0), gz); this.g.rotation.y = Math.PI / 2 - aim + (this.left ? Math.PI : 0); this.g.setSwing(kind, 0); this.anim = null;
    const tall = this.cam.aspect < 1, side = tall ? .1 : kind === 'putt' ? .55 : .75, putt = kind === 'putt', bk = (putt ? 3.6 : 5.4) * (tall ? 1.15 : 1), y = this.H.h(ball.x, ball.z), cx = ball.x - d.x * bk + rt.x * side * sd, cz = ball.z - d.z * bk + rt.z * side * sd;
    const pd = this.H.def.range ? 150 : Math.hypot(this.H.pin.x - ball.x, this.H.pin.z - ball.z), ld = putt ? Math.max(2.5, Math.min(pd * .8, 12)) : 60;
    this.want = { p: V3(cx, Math.max(this.H.h(cx, cz) + (putt ? 1.35 : 1.9), y + (putt ? 1.2 : 1.75)), cz), l: V3(ball.x + d.x * ld, (putt ? this.H.h(ball.x + d.x * ld, ball.z + d.z * ld) : y - 5.2 + clamp((this.H.h(ball.x + d.x * ld, ball.z + d.z * ld) - y) * .4, -3, 5)), ball.z + d.z * ld), f: tall ? 64 : putt ? 42 : 46, k: 4.5 }; if (tall) this.want.l.y -= ld * .2;
    if (snap) { this.cp.copy(this.want.p); this.cl.copy(this.want.l); }
    this.dm.visible = putt; this.shade.visible = true;
    this.line.visible = !!preview; if (preview) { this.line.geometry.dispose(); this.line.geometry = new THREE.BufferGeometry().setFromPoints(preview.map(p => V3(p[0], p[1] + .04, p[2]))); }
    this.ring.visible = !!land; if (land) { this.ring.position.set(land[0], this.H.h(...land) + .25, land[1]); this.ringD = Math.hypot(land[0] - ball.x, land[1] - ball.z); }
    if (this.pole) this.pole.visible = this.flag.visible = !(putt && pd < 3);
  }
  /** Play the golfer's swing. fast skips most of the backswing, for when the player has already swung. */
  /** Change who is standing over the ball. */
  setPlayer({ left = false, shirt, cap }) { const k = [left, shirt, cap].join(); if (k === this.who) return; this.who = k; this.s.remove(this.g); this.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.left = left; this.g = new Golfer({ left, shirt, cap }); this.g.scale.setScalar(1.094); this.s.add(this.g); }
  /** Everyone else's ball: [{ x, y, z, color }] */
  others(list) { this.ob ??= []; for (const m of this.ob) { this.s.remove(m); m.geometry.dispose(); m.material.dispose(); } this.ob = list.map(b => { const m = new THREE.Mesh(new THREE.SphereGeometry(.07, 14, 10), new THREE.MeshStandardMaterial({ color: b.color, roughness: .5 })); m.position.set(b.x, b.y + .06, b.z); this.s.add(m); return m; }); }
  swing(fast, onHit) { const s = SWINGS[this.kind]; this.anim = { t: fast ? s.top + (s.impact - s.top) * .2 : 0, s, onHit, rate: 1 }; this.ring.visible = this.line.visible = this.dm.visible = false; }
  flightCam(b, target, stage) {
    const v = Math.hypot(b.vx, b.vz), P = this.H.pin;
    if (this.kind === 'putt') { if (Math.hypot(b.x - this.g.position.x, b.z - this.g.position.z) > 2) this.g.visible = false;   // step aside so the hole is in view
      const d = V3(target[0] - b.x, 0, target[1] - b.z), m = d.length(); if (m > .6) { d.normalize(); this.want.p.lerp(V3(b.x - d.x * 3.2, b.y + 1.5, b.z - d.z * 3.2), .05); } this.want.l.set(b.x + (P.x - b.x) * .45, b.y, b.z + (P.z - b.z) * .45); this.want.k = 2.2; return; }
    if (stage === 'tee') { this.want.l.set(b.x, b.y * .9 + .4, b.z); this.want.f = 40; this.want.k = 5; return; }
    const dx = Math.sin(this.aim), dz = -Math.cos(this.aim), bk = b.air ? 17 : 9; const cx = b.x - dx * bk, cz = b.z - dz * bk; this.want.p.set(cx, Math.max(this.H.h(cx, cz) + 2.4, b.y + (b.air ? 4.5 : 3)), cz); this.want.l.set(b.x + dx * 8, b.y, b.z + dz * 8); this.want.f = 48; this.want.k = v > 3 ? 4 : 2;
  }
  cutTo() { this.cp.copy(this.want.p); this.cl.copy(this.want.l); }
  flyover(k) { const H = this.H, d = H.d0 + (H.len - H.d0) * k, p = H.along(Math.max(H.d0, d - 48)), q = H.along(Math.min(H.len, d + 40)); this.want = { p: V3(p.x, Math.max(H.h(p.x, p.z), H.elev(d)) + 20 - 6 * k, p.z), l: V3(q.x, H.h(q.x, q.z) + 1, q.z), f: 50, k: 3 }; this.g.visible = false; this.dm.visible = this.ring.visible = this.line.visible = false; }
  project(x, y, z) { const v = V3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; }
  frame(dt) {
    this.time += dt; const t = this.time, w = this.want, k = 1 - Math.exp(-w.k * dt);
    this.cp.lerp(w.p, k); this.cl.lerp(w.l, Math.min(1, k * 1.6)); const gy = this.H.h(this.cp.x, this.cp.z) + .5; if (this.cp.y < gy) this.cp.y = gy;
    this.cam.position.copy(this.cp); this.cam.lookAt(this.cl); if (Math.abs(this.cam.fov - w.f) > .05) { this.cam.fov += (w.f - this.cam.fov) * k; this.cam.updateProjectionMatrix(); }
    this.sky.position.copy(this.cp); this.sky.material.uniforms.t.value = t; this.wm.uniforms.t.value = t;
    if (this.flag) { const a = this.flag.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const x = this.fp[i * 3]; a.array[i * 3 + 2] = Math.sin(x * 5 - t * 6) * .09 * x; a.array[i * 3 + 1] = this.fp[i * 3 + 1] - x * .05 * (1 + Math.sin(t * 2)); } a.needsUpdate = true; const fd = this.cp.distanceTo(this.flag.position), s = clamp(fd / 70, 1, 3.2); this.flag.scale.setScalar(s); this.pole.scale.set(s * .8, 1 + (s - 1) * .35, s * .8); this.pole.position.y = this.H.pin.y + 1.3 * this.pole.scale.y; this.flag.position.y = this.H.pin.y + 2.6 * this.pole.scale.y - .31 * s; }
    if (this.anim) { const a = this.anim; a.t = Math.min(a.s.end, a.t + dt * a.rate); this.g.setSwing(this.kind, a.t); if (a.onHit && a.t >= a.s.impact) { const f = a.onHit; a.onHit = null; f(); } }
    if (this.b) { const d = this.cp.distanceTo(this.ball.position), s = Math.max(1, d * .105 * (this.cam.fov / 48)); this.ball.scale.setScalar(s); this.ball.position.y = this.b.y + .024 * s; const g = this.H.h(this.b.x, this.b.z); this.shade.position.set(this.b.x, g + .02, this.b.z); this.shade.scale.setScalar(s * 1.2); this.sun.target.position.copy(this.g.visible ? this.g.position : this.ball.position); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sd, 40); }
    if (this.ring.visible) { this.ring.scale.setScalar(clamp(this.ringD * .03, .8, 5) * (1 + .06 * Math.sin(t * 4))); }
    if (this.dm.visible) { const p = this.dm.geometry.attributes.position; this.dots.forEach(([x, z, a, b], i) => { const ph = (t * .7 + (i * .37) % 1) % 1, g = 22, X = x - a * g * ph, Z = z - b * g * ph; p.setXYZ(i, X, this.H.h(X, Z) + .05, Z); }); p.needsUpdate = true; }
    if (this.trail.length > 1) {
      const n = this.trail.length, a = new Float32Array(n * 6), ix = [], C = this.cp; for (let i = 0; i < n; i++) { const p = this.trail[i], q = this.trail[Math.min(n - 1, i + 1)], o = this.trail[Math.max(0, i - 1)], d = V3(q[0] - o[0], q[1] - o[1], q[2] - o[2]), v = V3(C.x - p[0], C.y - p[1], C.z - p[2]), W = clamp(v.length() * .0016, .006, .35), s = d.cross(v).normalize().multiplyScalar(W * (.25 + .75 * i / n)); a.set([p[0] + s.x, p[1] + s.y, p[2] + s.z, p[0] - s.x, p[1] - s.y, p[2] - s.z], i * 6); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setIndex(ix); this.tr.geometry.dispose(); this.tr.geometry = g; this.tr.visible = true;
    }
    this.r.render(this.s, this.cam);
  }
  dispose() { this.r.dispose(); this.r.forceContextLoss?.(); }
}
