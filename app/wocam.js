// Workout camera: the front camera watches the athlete (MediaPipe Pose, self-hosted in vendor/pose) and counts reps
// from joint angles. Counting is strict on purpose: a rep only counts after a clear down then a clear up, with the
// joints it needs actually in view. A wrong count is worse than no count, so moves it can't judge keep the Done button.
import { camera } from './cam.js?v=20270102d';

// Which rule counts each move, plus a tip for where to put the phone.
export const WCOUNT = {
  squat: ['knee', 'Side view works best'], split_squat: ['knee', 'Side view works best'], rev_lunge: ['knee', 'Side view works best'],
  lat_lunge: ['knee', 'Face the camera'], skater_squat: ['knee', 'Side view works best'], snap_down: ['knee', 'Side view works best'],
  pushup: ['elbow', 'Side view, whole body in frame'], pike_pushup: ['elbow', 'Side view, whole body in frame'], plyo_pushup: ['elbow', 'Side view, whole body in frame'],
  glute_bridge: ['bridge', 'Side view, lying down'], sl_rdl: ['hinge', 'Side view works best'], ham_walkout: ['bridge', 'Side view, lying down'],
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
// Opens the front camera in host, draws the skeleton, and calls onFrame(landmarks) for every tracked frame.
export async function startCam({ host, onFrame, onLost: lostCb = () => {}, log = () => {}, base = 'vendor/pose/' }) {
  host.innerHTML = '<video playsinline muted autoplay></video><canvas></canvas>';
  const v = host.querySelector('video'), cv = host.querySelector('canvas'), cx = cv.getContext('2d');
  let CAM = null, pose = null, busy = false, stopped = false, raf = 0, lm = null, sentAt = 0, seq = 0, reopen = 0;
  const [Pose] = await Promise.all([loadPose(base), new Promise((ok, no) => { CAM = camera({ v, host, video: { facingMode: { ideal: 'user' }, width: { ideal: 720 }, height: { ideal: 1280 }, frameRate: { ideal: 30 } }, log, onReady: () => ok(), onLost: cut => { // iPhone can pause the camera (sound, a call, a notification): reopen it by itself
    if (stopped || reopen >= 5) return; reopen++; log({ reopen }); try { lostCb(reopen, cut); } catch (e) { /* ignore */ } setTimeout(() => { if (!stopped) CAM.open().catch(() => {}); }, 400); } }); CAM.open().catch(no); })]);
  pose = new Pose({ locateFile: f => base + f });
  pose.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
  pose.onResults(r => { lm = r.poseLandmarks || null; try { onFrame(lm); } catch (e) { log({ err: String(e) }); } });
  await pose.initialize();
  const loop = () => {
    if (stopped) return; raf = requestAnimationFrame(loop);
    const now = performance.now();
    if (busy && now - sentAt > 2500) { busy = false; log({ stall: 1 }); } // a frame that never came back must not freeze counting
    if (!busy && v.readyState >= 2 && now - sentAt > 66) { busy = true; sentAt = now; const me = ++seq; pose.send({ image: v }).catch(() => {}).finally(() => { if (me === seq) busy = false; }); }
    const W = host.clientWidth, H = host.clientHeight; if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
    cx.clearRect(0, 0, W, H); if (!lm || !v.videoWidth) return;
    if ([11, 12, 23, 24, 25, 26].filter(k => (lm[k].visibility || 0) > 0.5).length < 5) return; // only draw the skeleton once most of the body is in view
    // video is object-fit: cover and mirrored; map landmark coords the same way
    const s = Math.max(W / v.videoWidth, H / v.videoHeight), dw = v.videoWidth * s, dh = v.videoHeight * s, ox = (W - dw) / 2, oy = (H - dh) / 2;
    const P = i => [W - (ox + lm[i].x * dw), oy + lm[i].y * dh];
    cx.lineWidth = 5; cx.lineCap = 'round'; cx.strokeStyle = 'rgba(255,90,31,.9)';
    for (const [a, b] of BONES) { if ((lm[a].visibility || 0) < 0.5 || (lm[b].visibility || 0) < 0.5) continue; const [x1, y1] = P(a), [x2, y2] = P(b); cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); }
    cx.fillStyle = '#fff'; for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { if ((lm[i].visibility || 0) < 0.5) continue; const [x, y] = P(i); cx.beginPath(); cx.arc(x, y, 5, 0, 7); cx.fill(); }
  };
  loop();
  return { stop() { stopped = true; cancelAnimationFrame(raf); try { CAM && CAM.stop(); } catch (e) { /* closed */ } try { pose && pose.close(); } catch (e) { /* closed */ } } };
}
