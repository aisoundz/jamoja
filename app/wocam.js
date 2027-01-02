// Workout camera: the front camera watches the athlete (MediaPipe Pose, self-hosted in vendor/pose) and counts reps
// from joint angles. Counting is strict on purpose: a rep only counts after a clear down then a clear up, with the
// joints it needs actually in view. A wrong count is worse than no count, so moves it can't judge keep the Done button.
import { camera } from './cam.js?v=20270103c';

// Which rule counts each move, plus a tip for where to put the phone.
export const WCOUNT = {
  squat: ['knee', 'Side view works best'], split_squat: ['knee', 'Side view works best'], rev_lunge: ['knee', 'Side view works best'],
  lat_lunge: ['knee', 'Face the camera'], skater_squat: ['knee', 'Side view works best'], snap_down: ['knee', 'Side view works best'],
  pushup: ['elbow', 'Side view, whole body in frame'], pike_pushup: ['elbow', 'Side view, whole body in frame'], plyo_pushup: ['elbow', 'Side view, whole body in frame'],
  glute_bridge: ['bridge', 'Side view, lying down'], sl_rdl: ['hinge', 'Side view works best'],
  vert_jump: ['jump', 'Face the camera, feet in frame'], broad_jump: ['jump', 'Side view, feet in frame'], tuck_jump: ['jump', 'Face the camera, feet in frame'],
  split_jump: ['jump', 'Side view, feet in frame'], sl_hop: ['jump', 'Face the camera, feet in frame'], pogo: ['pogo', 'Face the camera, feet in frame'], burpee: ['burpee', 'Face the camera, whole body in frame'],
};
const ang = (a, b, c) => { const v1 = [a.x - b.x, a.y - b.y], v2 = [c.x - b.x, c.y - b.y]; const d = Math.hypot(...v1) * Math.hypot(...v2) || 1; return Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / d))) * 180 / Math.PI; };
// Where the head is, even when only the face fits in the picture (used to draw a frame around it).
const sees = (lm, ...i) => i.every(k => lm[k] && (lm[k].visibility || 0) >= 0.5), far2 = (a, b, ar) => Math.hypot((a.x - b.x) * ar, a.y - b.y);
export function headOf(lm, ar) { if (!lm || !sees(lm, 0)) return null; const d = Math.max(sees(lm, 7, 8) ? far2(lm[7], lm[8], ar) * 2.6 : 0, sees(lm, 7) ? far2(lm[0], lm[7], ar) * 3.3 : 0, sees(lm, 8) ? far2(lm[0], lm[8], ar) * 3.3 : 0, sees(lm, 3, 6) ? far2(lm[3], lm[6], ar) * 4 : 0); return d > 0.04 ? { y: lm[0].y + d * 0.72, scl: d } : null; }
// The camera only counts when your whole body is in the picture. If part of you is cut off it counts nothing and the app asks you to step back.
// Every move is measured against how you stood a moment ago, so it works from the front or the side, and for shorter or deeper reps.
const NEED = { burpee: ['shoulders', 'hips', 'feet'], knee: ['shoulders', 'hips', 'knees', 'feet'], hinge: ['shoulders', 'hips', 'knees', 'feet'], jump: ['shoulders', 'hips', 'knees', 'feet'], pogo: ['shoulders', 'hips', 'knees', 'feet'], elbow: ['shoulders', 'hands', 'hips', 'knees'], bridge: ['shoulders', 'hips', 'knees', 'feet'] };
const PART = { shoulders: [11, 12], hands: [15, 16], hips: [23, 24], knees: [25, 26], feet: [27, 28] };
const okPt = p => !!p && (p.visibility == null || p.visibility > 0.35) && p.x > -0.01 && p.x < 1.01 && p.y > -0.01 && p.y < 1.005;
// Which parts of the body are missing from the picture. One side is enough: from the side, one leg hides the other.
export const missing = (lm, rule = 'knee') => !lm || lm.face ? ['body'] : NEED[rule].filter(k => !PART[k].some(i => okPt(lm[i])));
export const wholeBody = lm => { const m = missing(lm); return !m.length && okPt(lm[0]); };
const pick = (lm, k) => { const p = PART[k].map(i => lm[i]).filter(okPt); return p.length ? p : null; };
const low1 = ps => ps.reduce((a, b) => (b.y > a.y ? b : a)), mid = ps => ({ x: ps.reduce((a, b) => a + b.x, 0) / ps.length, y: ps.reduce((a, b) => a + b.y, 0) / ps.length });
// down: how far into the move counts as a rep. up: how close to the start you must come back.
const RULE = { knee: [0.17, 0.07], hinge: [0.3, 0.12], elbow: [0.2, 0.1], burpee: [0.45, 0.14] };
export function tracker(rule, now = () => performance.now()) {
  let good = 0, inV = false, lostAt = 0, st = 'up', ref = null, refA = null, dn = 0, up = 0, downAt = 0, last = -1e9, foot0 = null, base = null, baseHip = null, hist = [], miss = ['body'], best = 0, lo = null, hi = null, legR = null;
  const fresh = () => { st = 'up'; ref = refA = null; dn = up = 0; base = baseHip = null; lo = hi = null; legR = null; foot0 = null; hist = []; };
  const api = {
    get inView() { return inV; }, get mode() { return inV ? 'full' : 'none'; }, get src() { return inV ? 'body' : ''; }, get missing() { return miss; }, get moving() { return hist.length > 12 ? Math.max(...hist) - Math.min(...hist) : 0; },
    feed(lm, ar = 0.5625) {
      const t = now(), m = missing(lm, rule);
      if (m.length) { good = 0; if (!lostAt) lostAt = t; if (t - lostAt > 900) { miss = m; if (inV) fresh(); inV = false; } return false; }
      lostAt = 0; good++; if (!inV) { if (good < 4) return false; inV = true; miss = []; fresh(); }
      const sh = mid(pick(lm, 'shoulders')), hp = mid(pick(lm, 'hips')), ft = pick(lm, 'feet'), fl = ft && low1(ft);
      const A = (a, b, c) => ang({ x: a.x * ar, y: a.y }, { x: b.x * ar, y: b.y }, { x: c.x * ar, y: c.y });
      if (rule === 'jump' || rule === 'pogo') { // both the lowest foot and the hips have to leave the floor together
        const leg = Math.max(0.08, fl.y - hp.y); legR = legR == null ? leg : Math.max(leg, legR * 0.995); const lift = legR * (rule === 'pogo' ? 0.05 : 0.11), y = fl.y; if (base == null) { base = y; baseHip = hp.y; return false; }
        hist.push((base - y) / legR); if (hist.length > 60) hist.shift();
        if (st === 'up') { if (base - y > lift && baseHip - hp.y > lift * 0.35) { dn++; if (dn >= (rule === 'pogo' || base - y > lift * 1.6 ? 1 : 2)) { st = 'air'; downAt = t; dn = 0; } } else { dn = 0; base += (y - base) * (y > base ? 0.5 : 0.12); baseHip += (hp.y - baseHip) * (hp.y < baseHip ? 0.3 : 0.06); } return false; }
        if (t - downAt > 1600) { st = 'up'; base = y; baseHip = hp.y; return false; } // never came down: you moved back, that was not a jump
        if (base - y < lift * 0.45) { st = 'up'; base += (y - base) * 0.5; if (t - last < (rule === 'pogo' ? 170 : 420)) return false; last = t; return true; } return false;
      }
      let d = 0, upOK = true; // d: how deep you are, 0 at the start of a rep
      if (rule === 'bridge') { // the hips go up toward the line from shoulder to knee, then back to the floor
        const kn = mid(pick(lm, 'knees')), dx = kn.x - sh.x; let h; if (Math.abs(dx) * ar > 0.1) { const f = Math.max(0, Math.min(1, (hp.x - sh.x) / dx)); h = (sh.y + (kn.y - sh.y) * f - hp.y) / (Math.hypot(dx * ar, kn.y - sh.y) || 1); } else h = (fl.y - hp.y) / Math.max(0.05, Math.abs(fl.y - kn.y));
        lo = lo == null ? h : h < lo ? lo + (h - lo) * 0.4 : lo + (h - lo) * 0.004; hi = hi == null ? h : h > hi ? hi + (h - hi) * 0.4 : hi + (h - hi) * 0.004; const range = hi - lo; hist.push(range); if (hist.length > 60) hist.shift(); if (range < 0.11) { dn = 0; return false; } d = (h - lo) / range;
        if (st === 'up') { dn = d > 0.72 ? dn + 1 : 0; if (dn >= 3) { st = 'down'; downAt = t; up = 0; } return false; } up = d < 0.3 ? up + 1 : 0; if (up >= 2) { st = 'up'; dn = 0; if (t - last < 600) return false; last = t; return true; } return false;
      }
      let h, k = null; const [D, U] = RULE[rule];
      if (rule === 'knee') { h = fl.y - hp.y; const L = [23, 25, 27].map(i => lm[i]), R = [24, 26, 28].map(i => lm[i]), a = [L, R].filter(q => q.every(okPt)).map(q => A(...q)); k = a.length ? Math.min(...a) : null; }
      else if (rule === 'burpee') h = fl.y - hp.y; // all the way down to the floor and back up to standing is one
      else if (rule === 'hinge') h = hp.y - sh.y; // leaning over brings the shoulders down to the hips, from any angle
      else { const hd = pick(lm, 'hands'), w = mid(hd), L = [11, 13, 15].map(i => lm[i]), R = [12, 14, 16].map(i => lm[i]), a = [L, R].filter(q => q.every(okPt)).map(q => A(...q)); h = w.y - sh.y; k = a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; }
      if (ref == null) { ref = h; refA = k; foot0 = fl && fl.y; return false; }
      // the start position follows you: fast when you stand taller, slow while you are down
      if (h > ref) ref += (h - ref) * 0.45; else ref += (h - ref) * (st === 'up' && h > ref * (1 - D * 0.6) ? 0.05 : 0.0025); if (ref < 0.06) return false;
      if (k != null) refA = refA == null ? k : k > refA ? refA + (k - refA) * 0.3 : refA + (k - refA) * 0.004;
      d = 1 - h / ref; const bend = k != null && refA != null ? refA - k : 0; hist.push(d); if (hist.length > 60) hist.shift();
      if (st === 'up') {
        const deep = d > D || (bend > (rule === 'elbow' ? 45 : 38) && d > D * 0.45);
        dn = deep ? dn + 1 : 0; if (dn === 1) foot0 = fl ? fl.y : null; if (dn >= (d > D * 1.5 ? 1 : 2)) { st = 'down'; downAt = t; up = 0; best = d; } return false;
      }
      best = Math.max(best, d); if (t - downAt > 9000) { st = 'up'; ref = h; refA = k; dn = 0; return false; }
      up = d < Math.max(U, best * 0.3) && bend < 32 ? up + 1 : 0; if (up < 2) return false;
      st = 'up'; dn = 0; if (rule !== 'elbow' && rule !== 'burpee' && fl && foot0 != null && Math.abs(fl.y - foot0) > ref * 0.3) return false; // your feet moved up or down the picture: that was walking
      if (t - last < (rule === 'burpee' ? 1200 : 450) || t - downAt < 120) return false; last = t; return true;
    },
  };
  return api;
}
// When only a face is in the picture, the body tracker still answers: it squeezes a tiny made-up body into the face. So a second, face-only tracker
// checks it. If the "body" is smaller than the face, throw it away and follow the face. f: { x, y, w, h } of the face box (centre and size, 0 to 1).
// was: the face a moment ago, if it just left the picture (the bottom of a squat, close up).
export function pickBody(lm, f, ar, was) {
  if (!f && !(was && lm)) return lm; if (lm) { const sw = Math.hypot((lm[11].x - lm[12].x) * ar, lm[11].y - lm[12].y), nk = Math.hypot((lm[0].x - (lm[11].x + lm[12].x) / 2) * ar, lm[0].y - (lm[11].y + lm[12].y) / 2); if (!f) return Math.max(sw, nk) > was.w * ar * 0.75 ? lm : null; if (Math.max(sw, nk) > f.w * ar * 0.75 && Math.hypot((lm[0].x - f.x) * ar, lm[0].y - f.y) < f.w * ar * 1.2) return lm; }
  const o = Array.from({ length: 33 }, () => ({ x: f.x, y: f.y, visibility: 0 })); o[0] = { x: f.x, y: f.y, visibility: 1 }; o[7] = { x: f.x + f.w / 2, y: f.y, visibility: 1 }; o[8] = { x: f.x - f.w / 2, y: f.y, visibility: 1 }; o.face = true; return o;
}
let faceLib = null;
function loadFace(base) { return faceLib || (faceLib = new Promise((ok, no) => { if (window.FaceDetection) return ok(window.FaceDetection); const s = document.createElement('script'); s.src = base + 'face_detection.js'; s.onload = () => window.FaceDetection ? ok(window.FaceDetection) : no(new Error('face')); s.onerror = () => { faceLib = null; no(new Error('face')); }; document.head.append(s); })); }
export async function faceTracker(base = 'vendor/face/') { const F = await loadFace(base), d = new F({ locateFile: f => base + f }); let last = null; d.setOptions({ model: 'short', minDetectionConfidence: 0.5 }); d.onResults(r => { const b = r.detections && r.detections[0] && r.detections[0].boundingBox; last = b ? { x: b.xCenter, y: b.yCenter, w: b.width, h: b.height, t: performance.now() } : null; }); await d.initialize(); return { async see(image) { await d.send({ image }); return last; }, close() { try { d.close(); } catch (e) { /* closed */ } } }; }

let poseLib = null;
function loadPose(base) {
  if (poseLib) return poseLib;
  poseLib = new Promise((ok, no) => {
    if (window.Pose) return ok(window.Pose);
    const s = document.createElement('script'); s.src = base + 'pose.js'; s.onload = () => window.Pose ? ok(window.Pose) : no(new Error('Body tracking did not load.')); s.onerror = () => { poseLib = null; no(new Error('Body tracking did not load. Check your connection.')); };
    document.head.append(s);
  });
  return poseLib;
}
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
// Ask for the camera in landscape numbers, even for a phone held upright. Asking an iPhone for a tall picture makes Safari send a sideways, zoomed-in slice;
// asking this way, Safari picks the full picture and turns it upright.
// Opens the front camera in host, draws the skeleton, and calls onFrame(landmarks) for every tracked frame.
export async function startCam({ host, onFrame, onLost: lostCb = () => {}, onBack = () => {}, log = () => {}, base = 'vendor/pose/' }) {
  host.innerHTML = '<video playsinline muted autoplay></video><canvas></canvas>';
  const v = host.querySelector('video'), cv = host.querySelector('canvas'), cx = cv.getContext('2d');
  let CAM = null, pose = null, lines = true, busy = false, stopped = false, raf = 0, lm = null, sentAt = 0, seq = 0, reopen = 0;
  const [Pose] = await Promise.all([loadPose(base), new Promise((ok, no) => { CAM = camera({ v, host, video: { facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, log, onReady: () => { ok(); if (reopen) onBack(); }, onLost: cut => { // iPhone can pause the camera (sound, a call, a notification): reopen it by itself
    if (stopped || reopen >= 5) return; if (document.hidden) { addEventListener('visibilitychange', () => { if (!stopped && !document.hidden && CAM && !CAM.ok) CAM.open().catch(() => {}); }, { once: true }); return; } reopen++; log({ reopen }); try { lostCb(reopen, cut); } catch (e) { /* ignore */ }
    // iPhone usually gives the picture back by itself a moment after an interruption. Asking for the camera again can bring up a permission prompt, so wait first.
    setTimeout(() => { if (!stopped && !CAM.ok) CAM.open().catch(() => {}); }, cut ? 5000 : 400); } }); CAM.open().catch(no); })]);
  pose = new Pose({ locateFile: f => base + f });
  pose.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.4 });
  let face = null, fb = null, was = null, k = 0, fakes = 0, stillFace = false;
  pose.onResults(r => { const ar = v.videoWidth / (v.videoHeight || 1); const T = performance.now(), f = fb && T - fb.t < 500 ? fb : null; if (f) was = f; lm = pickBody(r.poseLandmarks || null, f, ar, was && T - was.t < 4000 ? was : null); if (lm && !lm.face) was = null; stillFace = !!(lm && lm.face); if (stillFace && r.poseLandmarks && ++fakes % 25 === 0) try { pose.reset(); } catch (e) { /* not ready */ } try { // stuck on a made-up body: look again from scratch
      onFrame(lm, v.videoWidth / (v.videoHeight || 1)); } catch (e) { log({ err: String(e) }); } });
  await pose.initialize();
  faceTracker().then(f => { if (stopped) f.close(); else face = f; }).catch(e => log({ face: String(e).slice(0, 80) }));
  const loop = () => {
    if (stopped) return; raf = requestAnimationFrame(loop);
    const now = performance.now();
    if (busy && now - sentAt > 2500) { busy = false; log({ stall: 1 }); } // a frame that never came back must not freeze counting
    if (!busy && v.readyState >= 2 && now - sentAt > 66) { busy = true; sentAt = now; const me = ++seq; (async () => { if (face && (stillFace || !lm || was || k++ % 4 === 0)) { try { fb = await face.see(v); } catch (e) { fb = null; } } await pose.send({ image: v }); })().catch(() => {}).finally(() => { if (me === seq) busy = false; }); }
    const W = host.clientWidth, H = host.clientHeight; if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
    cx.clearRect(0, 0, W, H); if (!lines || !lm || !v.videoWidth) return;
    // video is object-fit: cover and mirrored; map landmark coords the same way
    const s = Math.max(W / v.videoWidth, H / v.videoHeight), dw = v.videoWidth * s, dh = v.videoHeight * s, ox = (W - dw) / 2, oy = (H - dh) / 2;
    const P = i => [W - (ox + lm[i].x * dw), oy + lm[i].y * dh];
    if (Math.min(lm[11].visibility || 0, lm[12].visibility || 0) < 0.5) { const q = headOf(lm, v.videoWidth / v.videoHeight); if (!q) return; const [x, y] = P(0), r = q.scl * dh * 0.3, k = r * 0.35; cx.lineWidth = 4; cx.strokeStyle = 'rgba(255,90,31,.9)'; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { cx.beginPath(); cx.moveTo(x + a * r, y + b * (r * 1.25 - k)); cx.lineTo(x + a * r, y + b * r * 1.25); cx.lineTo(x + a * (r - k), y + b * r * 1.25); cx.stroke(); } return; } // only your face is in the picture: frame it
    cx.lineWidth = 5; cx.lineCap = 'round'; cx.strokeStyle = 'rgba(255,90,31,.9)';
    for (const [a, b] of BONES) { if ((lm[a].visibility || 0) < 0.5 || (lm[b].visibility || 0) < 0.5) continue; const [x1, y1] = P(a), [x2, y2] = P(b); cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); }
    cx.fillStyle = '#fff'; for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { if ((lm[i].visibility || 0) < 0.5) continue; const [x, y] = P(i); cx.beginPath(); cx.arc(x, y, 5, 0, 7); cx.fill(); }
  };
  loop();
  return { get ok() { return !!(CAM && CAM.ok); }, set lines(x) { lines = !!x; }, retry() { if (CAM) CAM.open().catch(() => {}); }, stop() { stopped = true; cancelAnimationFrame(raf); try { CAM && CAM.stop(); } catch (e) { /* closed */ } try { pose && pose.close(); } catch (e) { /* closed */ } if (face) face.close(); } };
}
