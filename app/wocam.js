// Workout camera: the front camera watches the athlete (MediaPipe Pose, self-hosted in vendor/pose) and counts reps
// from joint angles. Counting is strict on purpose: a rep only counts after a clear down then a clear up, with the
// joints it needs actually in view. A wrong count is worse than no count, so moves it can't judge keep the Done button.
import { camera } from './cam.js?v=20270102y';

// Which rule counts each move, plus a tip for where to put the phone.
export const WCOUNT = {
  squat: ['knee', 'Side view works best'], split_squat: ['knee', 'Side view works best'], rev_lunge: ['knee', 'Side view works best'],
  lat_lunge: ['knee', 'Face the camera'], skater_squat: ['knee', 'Side view works best'], snap_down: ['knee', 'Side view works best'],
  pushup: ['elbow', 'Side view, whole body in frame'], pike_pushup: ['elbow', 'Side view, whole body in frame'], plyo_pushup: ['elbow', 'Side view, whole body in frame'],
  glute_bridge: ['bridge', 'Side view, lying down'], sl_rdl: ['hinge', 'Side view works best'],
  vert_jump: ['jump', 'Face the camera, feet in frame'], broad_jump: ['jump', 'Side view, feet in frame'], tuck_jump: ['jump', 'Face the camera, feet in frame'],
  split_jump: ['jump', 'Side view, feet in frame'], sl_hop: ['jump', 'Face the camera, feet in frame'], pogo: ['pogo', 'Face the camera, feet in frame'], burpee: ['jump', 'Face the camera, whole body in frame'],
};
const ang = (a, b, c) => { const v1 = [a.x - b.x, a.y - b.y], v2 = [c.x - b.x, c.y - b.y]; const d = Math.hypot(...v1) * Math.hypot(...v2) || 1; return Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / d))) * 180 / Math.PI; };
const vis = (...p) => p.every(q => q && (q.visibility == null || q.visibility > 0.55));
// Pick the body side the camera sees better.
function side(lm) { const L = [11, 13, 15, 23, 25, 27], R = [12, 14, 16, 24, 26, 28]; const s = ix => ix.reduce((a, i) => a + (lm[i].visibility || 0), 0); return s(L) >= s(R) ? [11, 13, 15, 23, 25, 27] : [12, 14, 16, 24, 26, 28]; }

// Rep counter for one rule. feed(landmarks) -> true when a rep completes. Also reports whether the body is in view.
export function counter(rule) {
  let st = 'up', downN = 0, upN = 0, base = null, air = false, n = 0;
  const hyst = (metric, downBelow, upAbove) => { // down when metric < downBelow for 2 frames, rep when it comes back > upAbove for 2 frames
    if (metric == null) return false;
    if (st === 'up') { downN = metric < downBelow ? downN + 1 : 0; if (downN >= 2) { st = 'down'; upN = 0; } return false; }
    upN = metric > upAbove ? upN + 1 : 0; if (upN >= 2) { st = 'up'; downN = 0; n++; return true; } return false;
  };
  const api = {
    get n() { return n; }, inView: false,
    feed(lm) {
      if (!lm) { api.inView = false; return false; }
      const [sh, el, wr, hp, kn, an] = side(lm).map(i => lm[i]);
      if (rule === 'knee') { api.inView = vis(hp, kn, an); if (!api.inView) return false; const a = Math.min(ang(lm[23], lm[25], lm[27]), ang(lm[24], lm[26], lm[28])); return hyst(vis(lm[23], lm[25], lm[27], lm[24], lm[26], lm[28]) ? a : ang(hp, kn, an), 115, 155); }
      if (rule === 'elbow') { api.inView = vis(sh, el, wr, hp); if (!api.inView) return false; return hyst(ang(sh, el, wr), 100, 150); }
      if (rule === 'bridge') { api.inView = vis(sh, hp, kn); if (!api.inView) return false; return hyst(ang(sh, hp, kn), 145, 163); }
      if (rule === 'hinge') { api.inView = vis(sh, hp); if (!api.inView) return false; const lean = Math.abs(Math.atan2(sh.x - hp.x, hp.y - sh.y) * 180 / Math.PI); return hyst(90 - lean, 35, 70); } // upright = 90
      if (rule === 'jump' || rule === 'pogo') {
        const L = lm[27], R = lm[28]; api.inView = vis(L, R, lm[23], lm[24]); if (!api.inView) return false;
        const foot = (L.y + R.y) / 2, leg = Math.abs(((lm[23].y + lm[24].y) / 2) - foot) || 0.3, lift = rule === 'pogo' ? 0.06 : 0.12;
        if (base == null || (!air && foot > base)) base = foot; if (!air) base = base * 0.9 + foot * 0.1;
        if (!air && base - foot > leg * lift) air = true;
        else if (air && base - foot < leg * lift * 0.35) { air = false; n++; return true; }
        return false;
      }
      return false;
    },
  };
  return api;
}

// Close-up counter, for small rooms: only the head and shoulders are in view, so a rep is the shoulders going down and back up
// (squats, lunges, push-ups) or up and back down (jumps). Distances are measured in shoulder widths, so it works at any distance.
const CLOSE = { knee: ['drop', 0.42], elbow: ['drop', 0.28], hinge: ['drop', 0.5], jump: ['rise', 0.24], pogo: ['rise', 0.08] };
// Where the shoulders are, even when only the face fits in the picture: the head is a fixed size, so it gives both the spot and the scale.
const sees = (lm, ...i) => i.every(k => lm[k] && (lm[k].visibility || 0) >= 0.5), far2 = (a, b, ar) => Math.hypot((a.x - b.x) * ar, a.y - b.y);
export function headOf(lm, ar) { if (!lm || !sees(lm, 0)) return null; const d = Math.max(sees(lm, 7, 8) ? far2(lm[7], lm[8], ar) * 2.6 : 0, sees(lm, 7) ? far2(lm[0], lm[7], ar) * 3.3 : 0, sees(lm, 8) ? far2(lm[0], lm[8], ar) * 3.3 : 0, sees(lm, 3, 6) ? far2(lm[3], lm[6], ar) * 4 : 0); return d > 0.04 ? { y: lm[0].y + d * 0.72, scl: d } : null; }
export function closeCounter(rule, now = () => performance.now()) {
  const [kind, far] = CLOSE[rule] || [null, 0]; let top = null, n0 = 0, scl = 0, st = 'up', hits = 0, lastRep = -1e9, lastY = 0, lostAt = 0, dy = 0, src = '', hist = [];
  const api = {
    can: !!kind, inView: false,
    get moving() { return hist.length > 20 ? Math.max(...hist) - Math.min(...hist) : 0; }, get src() { return src; },
    feed(lm, ar = 0.5625) {
      if (!kind) return false; const a = lm && lm[11], b = lm && lm[12], t = now(), sh = !!lm && Math.min(a.visibility || 0, b.visibility || 0) >= 0.5, hd = headOf(lm, ar);
      if (!sh && !hd) { // dropped out of the bottom of the picture: that is still the way down
        if (api.inView && kind === 'drop' && st === 'up' && dy > far * 0.45) { st = 'down'; lostAt = t; } if (!lostAt) lostAt = t; api.inView = st === 'down' && t - lostAt < 4000; if (t - lostAt > 4000) { st = 'up'; top = null; n0 = 0; } return false; }
      lostAt = 0; api.inView = true; const y = sh ? (a.y + b.y) / 2 : hd.y, sw = sh ? Math.hypot((a.x - b.x) * ar, a.y - b.y) : hd.scl, nk = sh ? Math.abs(lm[0].y - y) * 1.35 : 0; scl = Math.max(scl * 0.997, sw, nk, 0.05);
      const now2 = sh ? 'body' : 'face'; if (src && src !== now2 && top != null && hd && sh) { top += (y - hd.y) * (now2 === 'body' ? 1 : 0); } else if (src === 'body' && now2 === 'face' && top != null) top += y - lastY; src = now2; // going from face to shoulders (or back) must not look like a move
      if (top == null || n0 < 6) { top = top == null ? y : top + (y - top) / (n0 + 1); n0++; lastY = y; return false; }
      dy = (y - top) / scl; lastY = y; hist.push(dy); if (hist.length > 60) hist.shift(); const quick = t - lastRep < (rule === 'pogo' ? 180 : 550);
      if (kind === 'drop') {
        if (st === 'up') { top += (y - top) * (y < top ? 0.35 : dy < 0.15 ? 0.04 : 0.004); hits = dy > far ? hits + 1 : 0; if (hits >= 2) { st = 'down'; hits = 0; } return false; }
        hits = dy < far * 0.45 ? hits + 1 : 0; if (hits >= 2) { st = 'up'; hits = 0; if (quick) return false; lastRep = t; return true; } return false;
      }
      if (st === 'up') { top += (y - top) * (Math.abs(dy) < far * 0.5 ? 0.12 : dy > 0 ? 0.03 : 0); if (-dy > far) st = 'air'; return false; }
      if (-dy < far * 0.4) { st = 'up'; if (quick) return false; lastRep = t; return true; } return false;
    },
  };
  return api;
}
// Uses the full-body rule whenever those joints are in view, and the close-up rule when they are not. It only switches at the top of a rep.
export function tracker(rule) {
  const full = counter(rule), near = closeCounter(rule); let mode = 'none', good = 0, bad = 0, last = -1e9, by = '', fullN = 0;
  const api = {
    get mode() { return mode; }, get moving() { return near.moving; }, get src() { return near.src; }, get inView() { return mode !== 'none'; },
    feed(lm, ar) {
      const a = full.feed(lm), b = near.feed(lm, ar); if (full.inView) { good++; bad = 0; } else { bad++; good = 0; }
      if (mode !== 'full' && good >= 8) mode = 'full'; else if (mode === 'full' && bad >= 8) mode = near.can && near.inView ? 'close' : 'none'; else if (mode !== 'full') mode = near.can && near.inView ? 'close' : 'none';
      if (a) fullN++; // some moves never straighten the joint all the way: until the full-body rule has fired once, the shoulders can count too
      const src = mode === 'full' ? (a ? 'full' : b && !fullN ? 'close' : '') : mode === 'close' && b ? 'close' : ''; if (!src) return false;
      const t = performance.now(), gap = rule === 'pogo' ? 180 : src !== by && by ? 900 : 500; if (t - last < gap) return false; last = t; by = src; return true;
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
  pose.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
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
