// Auto shot spots: find the rim, find the shooter, estimate where the shot came from. Runs on the phone, after the game.
// Rim: the one spot that is calm all clip long and jumps at the moment of the make (the net), summed over every clip of the game.
// Shooter: a pose model (YOLOv8n-pose, ONNX) finds the player with hands over their head in the second before the make.
// Spot: rough. The shooter's height (about 1.85 m) is the ruler, so it is good for zones (rim, mid-range, three), not exact spots.
const base = new URL('.', import.meta.url);
let ort = null, sess = null;

async function model() {
  if (sess) return sess;
  ort = await import('./vendor/ort/ort.wasm.min.mjs');
  ort.env.wasm.numThreads = 1; // no cross-origin isolation on GitHub Pages
  ort.env.wasm.wasmPaths = new URL('vendor/ort/', base).href;
  sess = await ort.InferenceSession.create(new URL('vendor/models/pose.onnx', base).href, { executionProviders: ['wasm'] });
  return sess;
}

// A video element we can seek frame by frame.
export function openVideo(url) {
  return new Promise((ok, no) => {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
    v.onloadeddata = () => ok(v); v.onerror = () => no(new Error('Could not open a clip.')); v.src = url;
  });
}
const seek = (v, t) => new Promise(ok => { const d = () => { v.removeEventListener('seeked', d); ok(); }; v.addEventListener('seeked', d); v.currentTime = Math.max(0, Math.min(t, v.duration - 0.05)); });

// 160x90 grayscale of the current frame.
const small = document.createElement('canvas'); small.width = 160; small.height = 90;
const sx = small.getContext('2d', { willReadFrequently: true });
function grayNow(v) {
  sx.drawImage(v, 0, 0, 160, 90); const d = sx.getImageData(0, 0, 160, 90).data, g = new Float32Array(14400);
  for (let i = 0, j = 0; j < 14400; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  return g;
}
async function pairDiff(v, t) { await seek(v, t); const a = grayNow(v); await seek(v, t + 0.08); const b = grayNow(v); const o = new Float32Array(14400); for (let i = 0; i < 14400; i++) o[i] = Math.abs(a[i] - b[i]); return o; }

// Find the rim from several clips of the same camera. Each clip's make is about 1.5 s before its end (how Jamoja cuts clips).
export async function findRim(videos, onP) {
  const S = new Float32Array(14400);
  for (let c = 0; c < videos.length; c++) {
    const v = videos[c], D = v.duration;
    const calm = new Float32Array(14400), mk = new Float32Array(14400); let nc = 0;
    for (let t = 0.2; t < D - 2.7; t += (D - 2.9) / 12) { const d = await pairDiff(v, t); for (let i = 0; i < 14400; i++) calm[i] += d[i]; nc++; }
    for (let t = D - 2.4; t < D - 0.6; t += 0.12) { const d = await pairDiff(v, t); for (let i = 0; i < 14400; i++) if (d[i] > mk[i]) mk[i] = d[i]; }
    for (let i = 0; i < 14400; i++) S[i] += Math.max(0, mk[i] - 4 * (nc ? calm[i] / nc : 0));
    if (onP) onP((c + 1) / videos.length);
  }
  // light blur, then the peak
  let best = -1, bx = 0, by = 0;
  for (let y = 2; y < 88; y++) for (let x = 2; x < 158; x++) {
    let s = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) s += S[(y + dy) * 160 + x + dx];
    s *= y < 63 ? 1 : 0.35; // hoops sit in the upper part of a court-level shot
    if (s > best) { best = s; bx = x; by = y; }
  }
  return best > 0 ? { x: bx / 160, y: by / 90 } : null;
}

// Run the pose model on the current frame. Returns people with box and keypoints in 0..1 of the frame.
const big = document.createElement('canvas'); big.width = 640; big.height = 640; const bxc = big.getContext('2d', { willReadFrequently: true });
async function posesNow(v) {
  const s = await model(), W = v.videoWidth, H = v.videoHeight, k = 640 / Math.max(W, H), w = W * k, h = H * k, ox = (640 - w) / 2, oy = (640 - h) / 2;
  bxc.fillStyle = '#727272'; bxc.fillRect(0, 0, 640, 640); bxc.drawImage(v, ox, oy, w, h);
  const px = bxc.getImageData(0, 0, 640, 640).data, n = 640 * 640, inp = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { inp[i] = px[i * 4] / 255; inp[n + i] = px[i * 4 + 1] / 255; inp[2 * n + i] = px[i * 4 + 2] / 255; }
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', inp, [1, 3, 640, 640]) });
  const o = out[s.outputNames[0]].data, A = 8400; // [1, 56, 8400]: cx cy w h conf, then 17 x (x, y, visibility)
  const cand = [];
  for (let a = 0; a < A; a++) {
    const conf = o[4 * A + a]; if (conf < 0.25) continue;
    const cx = o[a], cy = o[A + a], bw = o[2 * A + a], bh = o[3 * A + a], kp = [];
    for (let j = 0; j < 17; j++) kp.push([(o[(5 + 3 * j) * A + a] - ox) / w, (o[(6 + 3 * j) * A + a] - oy) / h, o[(7 + 3 * j) * A + a]]);
    cand.push({ conf, x1: (cx - bw / 2 - ox) / w, y1: (cy - bh / 2 - oy) / h, x2: (cx + bw / 2 - ox) / w, y2: (cy + bh / 2 - oy) / h, kp });
  }
  cand.sort((p, q) => q.conf - p.conf);
  const keep = [];
  const iou = (p, q) => { const ix = Math.max(0, Math.min(p.x2, q.x2) - Math.max(p.x1, q.x1)), iy = Math.max(0, Math.min(p.y2, q.y2) - Math.max(p.y1, q.y1)), I = ix * iy; return I / ((p.x2 - p.x1) * (p.y2 - p.y1) + (q.x2 - q.x1) * (q.y2 - q.y1) - I); };
  for (const c of cand) if (keep.every(k2 => iou(k2, c) < 0.5)) keep.push(c);
  return keep;
}

// The shooter: hands up over the head in the second before the make. Returns feet point and body height (0..1 of frame).
export async function findShooter(v) {
  const D = v.duration; let best = null;
  for (let t = D - 2.6; t <= D - 1.0; t += 0.13) {
    await seek(v, t);
    for (const p of await posesNow(v)) {
      const h = p.y2 - p.y1, nose = p.kp[0], top = nose[2] > 0.3 ? nose[1] : p.y1 + 0.12 * h;
      const up = [p.kp[9], p.kp[10]].filter(wr => wr[2] > 0.3 && wr[1] < top); if (!up.length) continue;
      const score = up.length + (top - Math.min(...up.map(wr => wr[1]))) / h;
      const la = p.kp[15], ra = p.kp[16];
      const feet = la[2] > 0.3 && ra[2] > 0.3 ? [(la[0] + ra[0]) / 2, Math.max(la[1], ra[1])] : [(p.x1 + p.x2) / 2, p.y2];
      if (!best || score > best.score) best = { score, t, fx: feet[0], fy: feet[1], h };
    }
  }
  return best;
}

// Rough spot on the half court (0..1, basket at the top) from the shooter's feet, body height and the rim, all in frame units.
export function estimateSpot(sh, rim, W, H) {
  const hp = sh.h * H, rimFloorY = rim.y * H + (3.05 / 1.85) * hp; // the floor under the rim is 3.05 m below it
  const dx = (sh.fx - rim.x) * W / hp * 1.85, dy = (sh.fy * H - rimFloorY) / hp * 1.85; // metres
  const d = Math.hypot(dx, dy), zone = d < 2.5 ? 'rim' : d < 6.7 ? 'mid' : 'three';
  const ang = Math.atan2(dx, Math.abs(dy) + 0.5); // left or right of the rim, roughly
  let r = d * 32.8; if (zone === 'three') r = Math.max(r, 250); if (zone === 'rim') r = Math.min(r, 70);
  const x = Math.max(8, Math.min(492, 250 + Math.sin(ang) * r)), y = Math.max(8, Math.min(462, 52.5 + Math.cos(ang) * r));
  return { x: +(x / 500).toFixed(3), y: +(y / 470).toFixed(3), zone, metres: +d.toFixed(1) };
}

// Exact mode: 4 tapped paint corners give a perspective transform from the frame to the court.
// Court units: 500 x 470 half court (10 per ft), basket at the top. Paint = x 170..330, baseline y 0 to free throw line y 190.
export const PAINT = [[170, 0], [330, 0], [330, 190], [170, 190]]; // baseline left, baseline right, free throw right, free throw left (as seen from the camera)
function solve(A, b) { // Gaussian elimination, 8x8
  const n = b.length; for (let i = 0; i < n; i++) A[i].push(b[i]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; } }
  return A.map((row, i) => row[n] / row[i]);
}
export function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  const h = solve(A, b); return [...h, 1];
}
export function applyH(h, x, y) { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; }
// Feet in the frame (0..1) to a spot on the half court (0..1), using the game's calibration. Null if it lands off the half court.
export function calSpot(cal, feet) {
  const h = homography(cal, PAINT), [u, v] = applyH(h, feet[0], feet[1]);
  if (!(u > -40 && u < 540 && v > -40 && v < 510)) return null;
  return { x: +(Math.max(4, Math.min(496, u)) / 500).toFixed(3), y: +(Math.max(4, Math.min(466, v)) / 470).toFixed(3) };
}
