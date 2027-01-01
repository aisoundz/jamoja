// The workout partner: a 3D figure that does every move next to you, built from the joint positions in poses.js.
// createPartner(host) -> { set(step), flip(on), stop() }. set() picks the move, its tempo and whether it is a hold.
import * as THREE from './vendor/three/three.js';
import { POSES } from './poses.js?v=20270102u';

const U = 0.0084; // drawing units to metres
// a: which joint stays put between poses. front: the figure faces you. t: [move out, hold, move back, hold] in seconds. jump: leaves the floor.
const CFG = {
  squat: { a: 'nA', t: [1.2, 0.2, 0.8, 0.35] }, split_squat: { a: 'nA', t: [1.1, 0.25, 0.8, 0.35] }, rev_lunge: { a: 'nA', t: [1, 0.25, 0.9, 0.4] }, lat_lunge: { a: 'nA', t: [1, 0.3, 0.9, 0.4], front: 1 },
  skater_squat: { a: 'nA', t: [1.3, 0.2, 0.9, 0.4] }, sl_rdl: { a: 'nA', t: [1.3, 0.3, 1, 0.4] }, glute_bridge: { a: 'nA', t: [0.7, 0.5, 0.9, 0.3] }, calf_raise: { a: 'nT', t: [0.6, 0.4, 0.8, 0.3] },
  ham_walkout: { a: 'S', t: [1.6, 0.3, 1.4, 0.3] }, pushup: { a: 'nT', t: [1, 0.2, 0.7, 0.35] }, pike_pushup: { a: 'nT', t: [1, 0.2, 0.8, 0.35] }, plyo_pushup: { a: 'nT', t: [0.3, 0.08, 0.35, 0.7], jump: 1 },
  yw: { a: 'H', t: [1, 0.5, 1, 0.3] }, superman: { a: 'H', t: [0.7, 0.7, 0.9, 0.35] }, dead_bug: { a: 'H', t: [1.1, 0.3, 1, 0.3] }, bird_dog: { a: 'H', t: [0.9, 0.6, 0.9, 0.3] }, vup: { a: 'H', t: [0.8, 0.25, 1, 0.35] },
  snap_down: { a: 'nA', t: [0.42, 0.9, 0.7, 0.45], hop: 0.13, say: ['SNAP!', 'STICK IT', 'RISE TALL'] }, pogo: { a: 'nA', t: [0.2, 0.02, 0.2, 0.03], jump: 1 }, vert_jump: { a: 'feet', seq: [[0, 1, 0.3, 0.05], [1, 2, 0.32, 0.7], [2, 0, 0.5, 0.35]], jump: 1 },
  broad_jump: { a: 'feet', seq: [[0, 1, 0.34, 0.03], [1, 2, 0.36, 0.8], [2, 0, 0.5, 0.35]], jump: 1 }, tuck_jump: { a: 'feet', t: [0.3, 0.05, 0.32, 0.7], jump: 1 }, split_jump: { a: 'H', t: [0.3, 0.05, 0.34, 0.6], jump: 1 },
  sl_hop: { a: 'nA', t: [0.28, 0.03, 0.3, 0.6], jump: 1 }, skater_bound: { a: 'H', t: [0.42, 0.4, 0.42, 0.4], front: 1, slide: 0.7, arc: 0.24, say: ['BOUND!', 'STICK IT', 'BOUND!'] }, high_knees: { a: 'H', t: [0.24, 0.02, 0.24, 0.02] }, sprint: { a: 'H', t: [0.24, 0, 0.24, 0], swap: 1 }, run: { a: 'H', t: [0.33, 0, 0.33, 0], swap: 1 },
  burpee: { a: 'hand', seq: [[0, 1, 0.45, 0.35], [1, 0, 0.45, 0.05], [0, 2, 0.32, 0.04, 'feet'], [2, 0, 0.34, 0.3, 'feet']], jump: 1 }, inchworm: { a: 'nT', t: [1.8, 0.4, 1.8, 0.4] },
  mtn_climber: { a: 'hand', t: [0.3, 0.04, 0.3, 0.04], swap: 'legs', lin: 1 }, bear_crawl: { a: 'H', t: [0.5, 0.08, 0.5, 0.08], swap: 1, lin: 1 }, shoulder_tap: { a: 'nT', t: [0.5, 0.3, 0.5, 0.3], swap: 'arms' },
  wall_drive: { a: 'hand', t: [0.35, 0.9, 0.35, 0.9], swap: 'legs', lin: 1 }, a_skip: { a: 'H', t: [0.34, 0.06, 0.34, 0.06], swap: 1, arc: 0.05 }, power_skip: { a: 'H', t: [0.45, 0.05, 0.45, 0.05], swap: 1 }, shuffle: { a: 'H', t: [0.3, 0.02, 0.3, 0.02], front: 1, narrow: 1, slide: 0.35 },
  side_plank: { front: 1, lie: 1 }, cobra: { a: 'H', t: [1.6, 0.8, 1.6, 0.6], lin: 1 }, qf2: { a: 'nA', t: [0.16, 0.01, 0.16, 0.02], jump: 1, slideZ: 0.1 }, qf3: { a: 'nA', t: [0.16, 0.01, 0.16, 0.02], jump: 1 }, qf4: { a: 'nA', t: [0.16, 0.01, 0.16, 0.02], jump: 1 }, qf6: { a: 'nA', t: [0.18, 0.01, 0.18, 0.02], jump: 1 },
  qf1: { a: 'H', t: [0.13, 0, 0.13, 0] }, qf5: { a: 'H', t: [0.18, 0.02, 0.18, 0.02] }, qf7: { a: 'H', t: [0.17, 0, 0.17, 0] }, qf8: { a: 'H', t: [0.15, 0, 0.15, 0] },
};
export const isFloor = k => { const p = POSES[k] && POSES[k].P; return !!p && p.every(q => q.N[1] < 105 && Math.abs(q.H[0] - q.N[0]) > 25); };

// ---- Poses as angles, so limbs keep their length while they move
const J = { E: 0, W: 1, K: 2, A: 3, T: 4 }, an = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), ln = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function toAng(p) {
  const L = s => ({ ua: [an(p.S, s[0]), ln(p.S, s[0])], fa: [an(s[0], s[1]), ln(s[0], s[1])], th: [an(p.H, s[2]), ln(p.H, s[2])], sh: [an(s[2], s[3]), ln(s[2], s[3])], ft: [an(s[3], s[4]), ln(s[3], s[4])] });
  return { H: p.H, to: [an(p.H, p.S), ln(p.H, p.S)], he: [an(p.S, p.N), ln(p.S, p.N)], f: L(p.f), n: L(p.n) };
}
const wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
function mix(a, b, k, front) { // front: for arms, the way round that passes in front of the chest
  let d = wrap(b[0] - a[0]); if (front != null && Math.abs(d) > 1.7) { const o = d > 0 ? d - 2 * Math.PI : d + 2 * Math.PI; if (Math.cos(a[0] + o / 2 - front) > Math.cos(a[0] + d / 2 - front)) d = o; }
  return [a[0] + d * k, a[1] + (b[1] - a[1]) * k];
}
function blend(A, B, k) {
  const fr = mix(A.to, B.to, 0.5)[0] - Math.PI / 2, L = s => ({ ua: mix(A[s].ua, B[s].ua, k, fr), fa: mix(A[s].fa, B[s].fa, k, fr), th: mix(A[s].th, B[s].th, k), sh: mix(A[s].sh, B[s].sh, k), ft: mix(A[s].ft, B[s].ft, k) });
  return { H: [A.H[0] + (B.H[0] - A.H[0]) * k, A.H[1] + (B.H[1] - A.H[1]) * k], to: mix(A.to, B.to, k), he: mix(A.he, B.he, k), f: L('f'), n: L('n') };
}
const add = (p, a) => [p[0] + Math.cos(a[0]) * a[1], p[1] + Math.sin(a[0]) * a[1]];
function toPts(q) { const S = add(q.H, q.to), L = s => { const E = add(S, s.ua), W = add(E, s.fa), K = add(q.H, s.th), A = add(K, s.sh); return [E, W, K, A, add(A, s.ft)]; }; return { H: q.H, S, N: add(S, q.he), f: L(q.f), n: L(q.n) }; }
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const joint = (p, a) => a === 'H' ? p.H : a === 'S' ? p.S : a === 'feet' ? mid(p.f[3], p.n[3]) : a === 'hand' ? mid(p.f[1], p.n[1]) : p[a[0]][J[a[1]]];
const move = (p, dx, dy) => { const m = v => [v[0] + dx, v[1] + dy]; return { H: m(p.H), S: m(p.S), N: m(p.N), f: p.f.map(m), n: p.n.map(m) }; };
const low = p => Math.min(...['f', 'n'].flatMap(s => [p[s][1][1] - 3, p[s][2][1] - 6, p[s][3][1] - 4, p[s][4][1] - 3, p[s][0][1] - 4]), p.H[1] - 9, p.S[1] - 9);

const inOut = k => k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, out = k => 1 - (1 - k) ** 2, inn = k => k * k;

const lerpP = (a, b, k) => { const m = (u, v) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k]; return { H: m(a.H, b.H), S: m(a.S, b.S), N: m(a.N, b.N), f: a.f.map((v, i) => m(v, b.f[i])), n: a.n.map((v, i) => m(v, b.n[i])) }; };

// ---- Body
const C = { skin: 0x8d5a3b, top: 0xff5a1f, short: 0x1d1d22, shoe: 0xf4f4f4, sole: 0xff5a1f, hair: 0x17120f, band: 0xff5a1f };
function lathe(rs, mat) { const pts = [new THREE.Vector2(0.0001, -rs[0] * 0.55)]; const n = 18; for (let i = 0; i <= n; i++) { const t = i / n, x = t * (rs.length - 1), a = Math.floor(x), b = Math.min(rs.length - 1, a + 1), k = x - a, s = k * k * (3 - 2 * k); pts.push(new THREE.Vector2(rs[a] + (rs[b] - rs[a]) * s, t)); } pts.push(new THREE.Vector2(0.0001, 1 + rs[rs.length - 1] * 0.55)); return new THREE.Mesh(new THREE.LatheGeometry(pts, 20), mat); }
function tube(secs, mat) { // stacked ellipses: [height, half width, half depth, forward offset]
  const R = 28, pos = [], idx = [], N = 26; const at = t => { let i = 0; while (i < secs.length - 2 && t > secs[i + 1][0]) i++; const a = secs[i], b = secs[i + 1], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), s = k * k * (3 - 2 * k); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * s); };
  const t0 = secs[0][0], t1 = secs[secs.length - 1][0];
  for (let i = 0; i <= N; i++) { const t = t0 + (t1 - t0) * i / N, [w, d, o] = at(t); for (let j = 0; j < R; j++) { const a = j / R * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(Math.sign(c) * Math.abs(c) ** 0.85 * d + o, t, Math.sign(s) * Math.abs(s) ** 0.85 * w); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R; idx.push(a, a + R, b, b, a + R, b + R); }
  const b0 = pos.length / 3; pos.push(0, t0, 0, 0, t1, 0); for (let j = 0; j < R; j++) { idx.push(b0, j, (j + 1) % R); idx.push(b0 + 1, N * R + (j + 1) % R, N * R + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}
function body() {
  const M = (c, r = 0.62, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0, ...o }), m = { skin: M(C.skin, 0.55), top: M(C.top, 0.75, { side: THREE.DoubleSide }), short: M(C.short, 0.8, { side: THREE.DoubleSide }), shoe: M(C.shoe, 0.5), sole: M(C.sole, 0.6), hair: M(C.hair, 0.95), white: M(0xffffff, 0.3), dark: M(0x120c09, 0.4) };
  const root = new THREE.Group(), sph = (r, mat, s = [1, 1, 1]) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat); x.scale.set(...s); return x; };
  const limb = () => { const g = {}; g.ua = lathe([0.05, 0.06, 0.056, 0.043], m.skin); g.fa = lathe([0.044, 0.05, 0.04, 0.029], m.skin); g.th = lathe([0.088, 0.096, 0.08, 0.058], m.skin); g.sh = lathe([0.056, 0.066, 0.05, 0.036], m.skin);
    g.slv = lathe([0.101, 0.106, 0.103, 0.098], m.short); g.de = sph(0.068, m.skin); g.el = sph(0.044, m.skin); g.kn = sph(0.06, m.skin); g.hp = sph(0.1, m.short); g.an = sph(0.039, m.skin); g.sock = lathe([0.045, 0.043, 0.043], m.shoe);
    g.hand = new THREE.Group(); const pl = sph(0.043, m.skin, [0.62, 1.15, 0.95]); pl.position.y = 0.045; const th = sph(0.017, m.skin, [1, 1.8, 1]); th.position.set(0.02, 0.035, 0.03); g.hand.add(pl, th);
    g.ft = new THREE.Group(); const sh = sph(0.05, m.shoe, [0.95, 2.35, 0.95]); sh.position.y = 0.055; const toe = sph(0.047, m.shoe, [0.8, 1.2, 1.05]); toe.position.set(-0.008, 0.13, 0); const so = sph(0.05, m.sole, [0.3, 2.45, 1]); so.position.set(-0.038, 0.058, 0); g.ft.add(sh, toe, so);
    for (const k in g) root.add(g[k]); return g; };
  const f = limb(), n = limb();
  const torso = new THREE.Group(); torso.add(tube([[-0.1, 0.1, 0.08, 0], [-0.02, 0.152, 0.112, -0.005], [0.12, 0.158, 0.116, -0.008], [0.24, 0.14, 0.104, 0]], m.short), tube([[0.13, 0.168, 0.126, -0.006], [0.2, 0.156, 0.115, -0.002], [0.34, 0.134, 0.1, 0.004], [0.62, 0.172, 0.124, 0.012], [0.82, 0.19, 0.122, 0.006], [0.95, 0.16, 0.092, -0.004], [1.03, 0.085, 0.066, -0.004]], m.top));
  root.add(torso); const neck = lathe([0.055, 0.05, 0.05], m.skin); root.add(neck);
  const head = new THREE.Group(), sk = sph(0.1, m.skin, [0.98, 1.16, 0.84]); const jaw = sph(0.072, m.skin, [1, 0.8, 0.86]); jaw.position.set(0.022, -0.062, 0); const hair = sph(0.103, m.hair, [0.98, 1.05, 0.87]); hair.position.set(-0.014, 0.022, 0);
  const face = sph(0.0975, m.skin, [0.9, 1.06, 0.84]); face.position.set(0.016, -0.012, 0); const band = new THREE.Mesh(new THREE.TorusGeometry(0.0935, 0.0105, 10, 40), m.sole); band.rotation.x = Math.PI / 2; band.scale.set(1.07, 0.93, 1.5); band.position.set(0.001, 0.038, 0);
  const nose = sph(0.015, m.skin, [1.1, 1.3, 0.9]); nose.position.set(0.105, -0.016, 0); head.add(sk, jaw, hair, face, band, nose);
  for (const z of [-1, 1]) { const e = sph(0.0125, m.white, [0.6, 0.8, 1.1]); e.position.set(0.0935, 0.008, z * 0.035); const p = sph(0.0075, m.dark, [0.6, 1, 1]); p.position.set(0.1, 0.008, z * 0.034); const br = sph(0.016, m.hair, [0.5, 0.25, 1.1]); br.position.set(0.0975, 0.027, z * 0.035); const ear = sph(0.02, m.skin, [0.7, 1.2, 0.5]); ear.position.set(-0.005, -0.008, z * 0.086); head.add(e, p, br, ear); }
  const lip = sph(0.014, m.hair, [0.35, 0.28, 1.5]); lip.position.set(0.0935, -0.052, 0); head.add(lip); root.add(head);
  root.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); return { root, f, n, torso, neck, head };
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), T = [V(), V(), V(), V()], MX = new THREE.Matrix4();
function aim(o, a, b, len, fwd) { // put o at a, its y axis toward b, its x axis toward fwd
  const y = T[0].subVectors(b, a), L = y.length() || 1e-4; y.divideScalar(L); const x = T[1].copy(fwd).addScaledVector(y, -fwd.dot(y)); if (x.lengthSq() < 1e-5) x.set(y.y, -y.x, 0.01); x.normalize(); const z = T[2].crossVectors(x, y);
  MX.makeBasis(x, y, z); o.quaternion.setFromRotationMatrix(MX); o.position.copy(a); if (len) o.scale.y = L; return L;
}

export function createPartner(host, { onRep = () => {} } = {}) {
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!window.__pdb, powerPreference: 'low-power' }); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const cv = R.domElement; cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; cv.setAttribute('role', 'img'); host.appendChild(cv);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 40); sc.add(new THREE.HemisphereLight(0xffffff, 0x4a3a34, 1.5));
  const key = new THREE.DirectionalLight(0xfff1e4, 2.7); key.position.set(1.6, 4, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const sh = key.shadow.camera; sh.left = sh.bottom = -2; sh.right = sh.top = 2; sh.far = 9; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; key.shadow.radius = 5; sc.add(key);
  const rim = new THREE.DirectionalLight(0xff8a4a, 2.2); rim.position.set(-3, 2.5, -3); sc.add(rim);
  const g = document.createElement('canvas'); g.width = g.height = 256; const gx = g.getContext('2d'), gr = gx.createRadialGradient(128, 128, 20, 128, 128, 126); gr.addColorStop(0, 'rgba(64,40,32,.7)'); gr.addColorStop(0.6, 'rgba(40,28,24,.4)'); gr.addColorStop(1, 'rgba(40,24,18,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 256, 256);
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), transparent: true, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = -0.006; sc.add(disc);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.45 })); shade.rotation.x = -Math.PI / 2; shade.receiveShadow = true; sc.add(shade);
  const B = body(), yaw = new THREE.Group(); yaw.add(B.root); sc.add(yaw); const wall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.9, 1.3), new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.9, transparent: true, opacity: 0.75 })); wall.receiveShadow = true; wall.visible = false; yaw.add(wall);

  let cfg = null, A = [], seq = [], tot = 0, hold = null, t = 0, flip = false, raf = 0, last = 0, dead = false, center = 0, from = null, fromT = 0, cur = null, step = null, baseYaw = 0;
  // joint points (in drawing units) for a moment of the move
  function at(time) {
    if (hold != null) { let p = A.length > 1 ? toPts(blend(A[0], A[1], hold)) : toPts(A[0]); if (A.length > 1) { const a = joint(toPts(A[0]), cfg.a), b = joint(toPts(A[1]), cfg.a), j = joint(p, cfg.a); p = move(p, a[0] + (b[0] - a[0]) * hold + off[1] * hold - j[0], a[1] + (b[1] - a[1]) * hold - j[1]); } return p; }
    let x = time % tot; for (const [i, j, d, h, an2] of seq) {
      if (x >= d + h) { x -= d + h; continue; } const raw = Math.min(1, x / d), pa = toPts(A[i]), pb = toPts(A[j]), up = cfg.jump && pb.H[1] > pa.H[1] + 12, dn = cfg.jump && pb.H[1] < pa.H[1] - 12, k = up ? out(raw) : dn ? inn(raw) : inOut(raw);
      let p = cfg.lin ? lerpP(pa, pb, k) : toPts(blend(A[i], A[j], k)); const a = an2 || cfg.a || 'H', q = joint(p, a), ja = joint(pa, a), jb = joint(pb, a); p = move(p, ja[0] + off[i] + (jb[0] + off[j] - ja[0] - off[i]) * k - q[0], ja[1] + (jb[1] - ja[1]) * k - q[1]);
      if (cfg.arc) p = move(p, 0, Math.sin(raw * Math.PI) * cfg.arc / U); if (cfg.hop && i === 0) p = move(p, 0, Math.sin(Math.min(1, raw / 0.8) * Math.PI) * cfg.hop / U); const l = low(p); if (l < 0) p = move(p, 0, -l); return p;
    } return toPts(A[0]);
  }
  let off = [0];
  function place(p, now) {
    const fr = !!(cfg && cfg.front), s = flip ? -1 : 1, br = Math.sin(now * 1.9) * (hold != null ? 1 : 0.3);
    const P3 = (v, z) => fr ? V((v[0] - center) * U * s, v[1] * U, z) : V((v[0] - center) * U, v[1] * U, z * s);
    const H = P3(p.H, 0), S = P3(p.S, 0), N = P3(p.N, 0), up = V().subVectors(S, H).normalize(), fwd = fr ? V(0, 0, 1) : V(up.y, -up.x, 0);
    S.addScaledVector(up, br * 0.004); N.addScaledVector(up, br * 0.005);
    const latr = V().crossVectors(fwd, up); // toward the near side
    aim(B.torso, H, S, true, fwd); B.torso.scale.x = B.torso.scale.z = 1 + br * 0.012;
    const hd = V().subVectors(N, S).normalize(), chin = S.clone().addScaledVector(up, -0.01); aim(B.neck, chin, N, true, fwd); B.head.scale.setScalar(1.04); aim(B.head, N, N.clone().add(hd), false, fr ? V(0, 0, 1) : V(hd.y, -hd.x, 0));
    for (const [k, g, side] of [['f', B.f, -1], ['n', B.n, 1]]) {
      const L = p[k], z = side, sg = fr ? (side * s) : side * s, lat = cfg.lie ? V(-up.y, up.x, 0).multiplyScalar(side * (up.x < 0 ? -1 : 1)) : V(fr ? 1 : 0, 0, fr ? 0 : 1).multiplyScalar(sg);
      const sho = S.clone().addScaledVector(lat, 0.198).addScaledVector(up, -0.045), hip = H.clone().addScaledVector(lat, 0.088);
      const q = (i, o) => cfg.lie ? P3(L[i], i < 2 ? 0.02 : 0).addScaledVector(lat, i < 2 ? 0.02 : 0.03) : fr ? P3(L[i], 0).addScaledVector(lat, o * (i < 2 ? 0.9 : 0.5)).add(V(0, 0, i === 0 ? 0.04 : i === 1 ? 0.16 : i === 2 ? 0.1 : 0)) : P3(L[i], 0).addScaledVector(lat, o);
      const E = q(0, 0.235), W = q(1, 0.2), K = q(2, 0.115), An = q(3, 0.105), To = cfg.lie ? An.clone().add(V(0.02, 0.03, 0.13)) : fr ? An.clone().add(V(lat.x * 0.05, -0.02, 0.13)) : q(4, 0.12);
      if (fr && !cfg.lie) { E.sub(P3(p.S, 0)).add(S); }
      aim(g.ua, sho, E, true, fwd); aim(g.fa, E, W, true, fwd); aim(g.th, hip, K, true, fwd); aim(g.sh, K, An, true, fwd); aim(g.slv, hip, hip.clone().lerp(K, 0.56), true, fwd); aim(g.sock, An, An.clone().lerp(K, 0.2), true, fwd);
      g.de.position.copy(sho); g.el.position.copy(E); g.kn.position.copy(K); g.hp.position.copy(hip); g.an.position.copy(An);
      const wd = V().subVectors(W, E).normalize(); const palm = W.clone().add(wd); if (L[1][1] < 9 && !fr) palm.copy(W).add(V(0.8, 0.12, 0)); aim(g.hand, W, palm, false, L[1][1] < 9 ? V(0, 1, 0) : lat);
      const ftd = V().subVectors(To, An).normalize(), heel = An.clone().addScaledVector(ftd, -0.035).add(V(0, -0.01, 0)), shin = V().subVectors(K, An); aim(g.ft, heel, heel.clone().add(ftd), false, shin);
    }
  }
  function fit(size, only) {
    const [w, h] = size || [host.clientWidth, host.clientHeight]; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h;
    const pts = [], n = only ? 1 : hold != null ? 1 : 24, xs = []; const ps = []; for (let i = 0; i < n; i++) { const p = only || at(tot * i / n || 0); ps.push(p); for (const v of [p.H, p.S, p.N, ...p.f, ...p.n]) xs.push(v[0]); }
    center = (Math.min(...xs) + Math.max(...xs)) / 2; baseYaw = cfg.front ? 0.12 : isFloor(step.key) ? (w / h > 1.2 ? -0.35 : -0.75) : -0.72; yaw.rotation.y = baseYaw; yaw.updateMatrixWorld();
    let x0 = 9, x1 = -9, y1 = 0; const c = Math.cos(baseYaw), d = (cfg.slide || 0); for (const p of ps) for (const v of [p.H, p.S, p.N, ...p.f, ...p.n]) { const x = (v[0] - center) * U; x0 = Math.min(x0, x * c - 0.24 - d / 2); x1 = Math.max(x1, x * c + 0.24 + d / 2); y1 = Math.max(y1, v[1] * U + 0.16); }
    const fh = Math.max(y1 + (isFloor(step.key) ? 0.12 : 0.26), 0.7), fw = x1 - x0, tn = Math.tan(cam.fov * Math.PI / 360), dist = Math.max(fh / 2 / tn, fw / 2 / tn / cam.aspect) * 1.08 + 0.3, cy = fh / 2 - 0.05 + (isFloor(step.key) ? 0.06 : 0);
    cam.position.set((x0 + x1) / 2, cy + dist * (isFloor(step.key) ? 0.26 : 0.1), dist); cam.lookAt((x0 + x1) / 2, cy, 0); cam.updateProjectionMatrix();
  }
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame); if (now - last < 30) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!cfg || !host.clientWidth) return;
    if (host.clientWidth !== frame.w || host.clientHeight !== frame.h) { frame.w = host.clientWidth; frame.h = host.clientHeight; fit(); }
    const was = Math.floor(t / (tot || 1)); if (!api.paused) t += dt; if (hold == null && tot && Math.floor(t / tot) > was) onRep();
    let p = at(t); if (from && fromT < 1) { fromT = Math.min(1, fromT + dt / 0.5); p = lerpP(from, p, inOut(fromT)); } cur = p; place(p, now / 1000);
    const sl = cfg.slide && hold == null ? Math.sin(t / tot * Math.PI * (cfg.narrow ? 0.5 : 2) - (cfg.narrow ? 0 : Math.PI / 2)) * cfg.slide * (cfg.narrow ? 1 : 0.5) : 0; B.root.position.x = cfg.narrow ? sl * 0.6 : sl;
    yaw.rotation.y = baseYaw + Math.sin(now / 4200) * 0.07; R.render(sc, cam);
  }
  // What the partner is doing right now, in a word, for the big cue on screen: DOWN 3, HOLD, UP, JUMP!
  function phase() {
    if (!cfg) return null; if (hold != null) return { t: 'HOLD IT', n: 0 }; if (!tot || tot < 1.5 || cfg.swap) return null; let x = t % tot;
    for (let q = 0; q < seq.length; q++) { const [i, j, d, h] = seq[q]; if (x >= d + h) { x -= d + h; continue; } const mv = x < d, a = A[i].H[1], b = A[j].H[1], left = Math.ceil((mv ? d - x : d + h - x) - 0.05);
      if (cfg.say) return { t: mv ? cfg.say[q * 2] || cfg.say[0] : q ? '' : cfg.say[1], n: 0 }; if (!mv) return h >= 0.9 ? { t: cfg.jump && b < a ? 'LAND SOFT' : 'HOLD', n: h >= 2 ? left : 0 } : { t: cfg.jump && b > a ? 'JUMP!' : '', n: 0 };
      return { t: cfg.jump ? (b > a + 12 ? 'JUMP!' : b < a - 12 ? 'LAND SOFT' : 'LOAD') : b > a + 8 ? 'UP' : b < a - 8 ? 'DOWN' : '', n: d >= 2 ? left : 0 }; }
    return null;
  }
  const api = {
    paused: false, get phase() { return phase(); },
    // Stand in your picture instead of on a stage: no floor light, just the figure and a soft shadow.
    cutout(on) { disc.visible = !on; shade.material.opacity = on ? 0.32 : 0.45; R.toneMappingExposure = on ? 1.3 : 1.15; frame.w = 0; },
    // step: { key, label, note, secs }. secs: a timed set, so moves named as holds stay in the working position.
    set(s) {
      const id = `${s.key}|${s.label || ''}|${s.note || ''}|${s.secs || 0}`; if (step && step.id === id) { t = 0; return; } const P = POSES[s.key]; if (!P) return false; step = { ...s, id }; cfg = CFG[s.key] || {}; const txt = `${s.label || ''} ${s.note || ''}`.toLowerCase(); let poses = P.P;
      const sw = (p, w) => ({ H: p.H, S: p.S, N: p.N, f: [0, 1, 2, 3, 4].map(i => (w === 1 || (w === 'legs') === (i > 1)) ? p.n[i] : p.f[i]), n: [0, 1, 2, 3, 4].map(i => (w === 1 || (w === 'legs') === (i > 1)) ? p.f[i] : p.n[i]) });
      if (s.key === 'cobra') { // the drawing only has the top: the bottom is the chest lowered with the hands left where they are
        const q = poses[0], g = toAng(q), S = add(q.H, [g.to[0] * 0.22, g.to[1]]), W = k => q[k][1], low = k => [[(S[0] + W(k)[0]) / 2 - 16, 17], ...q[k].slice(1)]; poses = [{ H: q.H, S, N: add(S, [g.to[0] * 0.3, g.he[1]]), f: low('f'), n: low('n') }, q]; }
      if (cfg.swap) poses = poses.length > 1 ? [poses[poses.length - 1], sw(poses[poses.length - 1], 1)] : [poses[0], sw(poses[0], cfg.swap)];
      A = poses.map(toAng); if (cfg.narrow) { const b = toAng(poses[0]); for (const k of ['f', 'n']) { b[k].th = mix(b[k].th, [-Math.PI / 2, b[k].th[1]], 0.45); b[k].sh = mix(b[k].sh, [-Math.PI / 2, b[k].sh[1]], 0.6); } const g = Math.max(b.f.th[1], 1); b.H = [b.H[0], Math.sin(-b.n.th[0]) * b.n.th[1] + Math.sin(-b.n.sh[0]) * b.n.sh[1] + 5]; A = [A[0], b]; }
      const anc = (i, j, a) => joint(poses[i], a)[0] - joint(poses[j], a)[0]; off = [0]; if (cfg.seq) for (const [i, j, , , a] of cfg.seq) { if (off[j] == null && j < A.length) off[j] = off[i] + anc(i, j, a || cfg.a); } else if (A.length > 1) off[1] = cfg.narrow ? 0 : anc(0, 1, cfg.a || 'H');
      const isHold = A.length < 2 || (!!s.secs && /hold|iso|bottom/.test(txt) && !cfg.swap); hold = isHold ? (A.length < 2 ? 0 : /halfway/.test(txt) ? 0.5 : 1) : null;
      if (hold == null) { const d = [...(cfg.t || [1, 0.25, 0.9, 0.35])]; const dn = /(\d) sec(?:onds)? down|(\d) down/.exec(txt), ps = /(\d) sec(?:onds)? (?:pause|hold)|hold (\d) sec|drive (\d) sec|(\d) pause/.exec(txt); if (dn) d[0] = +(dn[1] || dn[2]); if (ps) { const n = +(ps[1] || ps[2] || ps[3] || ps[4]); d[1] = n; if (s.key === 'wall_drive') d[3] = n; } seq = cfg.seq || [[0, 1, d[0], d[1]], [1, 0, d[2], d[3]]]; tot = seq.reduce((a, q) => a + q[2] + q[3], 0); } else { seq = []; tot = 0; }
      if (cur) { from = move(cur, -center, 0); fromT = 0; } t = 0; frame.w = 0; fit(); if (from) from = move(from, center, 0); frame.w = host.clientWidth; frame.h = host.clientHeight;
      wall.visible = !!P.wall; if (P.wall) { const wx = (P.wall[0] - center) * U; wall.position.set(wx, 0.95, 0); wall.material.opacity = wx > 0 ? 0.22 : 0.75; wall.castShadow = false; wall.material.depthWrite = wx <= 0; }
      cv.setAttribute('aria-label', `Your workout partner showing ${s.label || s.key}`); return true;
    },
    // A still of a move for the share card, as a canvas. Uses the strongest moment of the move.
    snap(st, w, h) {
      const old = [host.clientWidth, host.clientHeight]; this.set({ ...st, secs: 0 }); const pr = R.getPixelRatio(); R.setPixelRatio(1); fit([w, h]); fromT = 1; let k = 0, top = -1; if (tot) for (let i = 0; i < 24; i++) { const a = at(tot * i / 24), b = at(0), m = Math.abs(a.H[1] - b.H[1]) + Math.abs(a.n[3][0] - b.n[3][0]) * 0.5 + Math.abs(a.n[1][1] - b.n[1][1]) * 0.3; if (m > top) { top = m; k = i; } }
      const best = at(tot * k / 24); fit([w, h], best); place(best, 0); yaw.rotation.y = baseYaw; B.root.position.x = 0; R.render(sc, cam); const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(cv, 0, 0); R.setPixelRatio(pr); frame.w = 0; fit(old); return o;
    },
    get rep() { return tot || 0; }, restart() { t = 0; }, flip(x) { flip = !!x; }, at(x) { t = x; fromT = 1; cur = at(t); place(cur, 0); yaw.rotation.y = baseYaw; R.render(sc, cam); },
    stop() { dead = true; cancelAnimationFrame(raf); sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); R.dispose(); try { R.forceContextLoss(); } catch (e) { /* gone */ } cv.remove(); },
  };
  raf = requestAnimationFrame(frame); return api;
}
