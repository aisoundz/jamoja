// Beat Targets: a 45-second handles game. Targets pop up around your body on the beat of a Jamoja beat.
// Hit each one with your dribbling hand as the ring closes. Body tracking (MediaPipe Pose, self-hosted in vendor/pose)
// follows your wrists live, so the targets move with you. The whole screen is recorded as a ready-to-post Reel.

const LEVELS = {
  rookie: { bpm: 84, zones: ['L-low', 'R-low'], dbl: 0 },
  pro: { bpm: 96, zones: ['L-low', 'R-low', 'L-mid', 'R-mid', 'C-low'], dbl: 0.1 },
  legend: { bpm: 108, zones: ['L-low', 'R-low', 'L-mid', 'R-mid', 'C-low', 'L-wide', 'R-wide'], dbl: 0.25 },
};
const GAME_SECS = 45, PERFECT = 0.12;
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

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

// The beat: synthesized live so every target lands exactly on it (kick, snare, hats, a bass note).
function makeBeat(ac, out, bpm) {
  const q = 60 / bpm;
  const kick = t => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32); o.connect(g).connect(out); o.start(t); o.stop(t + 0.34); };
  let noise = null; const noiseBuf = () => { if (noise) return noise; noise = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return noise; };
  const hit = (t, f, len, vol) => { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf(); fl.type = 'highpass'; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(fl).connect(g).connect(out); s.start(t); s.stop(t + len + 0.02); };
  const bass = (t, f) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + q * 0.9); o.connect(g).connect(out); o.start(t); o.stop(t + q); };
  const notes = [55, 55, 65.4, 49];
  return (t, k) => { // schedule beat k at time t
    if (k % 4 === 0 || k % 4 === 2) kick(t); if (k % 8 === 7) kick(t + q / 2);
    if (k % 4 === 1 || k % 4 === 3) hit(t, 1800, 0.18, 0.5);
    hit(t, 7000, 0.04, 0.18); hit(t + q / 2, 7000, 0.04, 0.12);
    if (k % 2 === 0) bass(t, notes[Math.floor(k / 8) % 4]);
  };
}

export async function beatGame({ lvl = 'pro', seed = 1, logo = null, base = 'vendor/pose/', test = false, ac: ac0 = null }) {
  const L = LEVELS[lvl] || LEVELS.pro, R = rng(seed), q = 60 / L.bpm;
  const el = document.createElement('div'); el.className = 'bt'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  el.innerHTML = `<div class="bt-top"><b>🎯 Beat Targets</b><button class="bt-x" aria-label="Close">✕</button></div>
    <div class="bt-stage"><canvas></canvas><video playsinline muted autoplay></video><p class="bt-msg">Loading body tracking…</p></div>`;
  const cv = el.querySelector('canvas'), cx = cv.getContext('2d'), v = el.querySelector('video'), msgEl = el.querySelector('.bt-msg');
  const say = t => { msgEl.textContent = t; msgEl.hidden = !t; };
  let stream = null, pose = null, ac = ac0, rec = null, raf = 0, stopped = false, resolveFn, lm = null, busy = false;
  const done = new Promise(r => { resolveFn = r; });
  const cleanup = () => { stopped = true; cancelAnimationFrame(raf); try { rec && rec.state !== 'inactive' && rec.stop(); } catch (e) { /* stopped */ } if (stream) stream.getTracks().forEach(t => t.stop()); try { ac && ac.close(); } catch (e) { /* closed */ } try { pose && pose.close(); } catch (e) { /* closed */ } el.remove(); document.documentElement.style.overflow = ''; };
  el.querySelector('.bt-x').onclick = () => { cleanup(); resolveFn(null); };

  try {
    const [Pose] = await Promise.all([loadPose(base), (async () => { const s0 = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 1280 }, frameRate: { ideal: 30 } }, audio: false }); if (stopped) { s0.getTracks().forEach(t => t.stop()); return; } stream = s0; v.srcObject = stream; await v.play().catch(() => {}); })()]);
    pose = new Pose({ locateFile: f => base + f });
    pose.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    pose.onResults(r => { lm = r.poseLandmarks || null; });
    await pose.initialize();
  } catch (e) { const n = e && e.name; say(n === 'NotAllowedError' || n === 'SecurityError' ? 'Beat Targets needs the front camera. Allow camera access in your browser settings, then try again.' : n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'NotReadableError' || n === 'NotSupportedError' ? 'The front camera is not available. Close other apps using the camera, then try again.' : 'Body tracking could not start. Check your connection and try again.'); return done; }
  if (stopped) return done;

  const W = cv.width = v.videoWidth || 720, H = cv.height = v.videoHeight || 1280;
  const vis = i => lm && lm[i] && (lm[i].visibility == null || lm[i].visibility > 0.45);
  const P = i => ({ x: (1 - lm[i].x) * W, y: lm[i].y * H }); // mirrored, like a mirror on the wall
  // Target spots measured off your own body, so they fit any size player and follow you as you move.
  const zonePos = z => {
    if (!(vis(11) && vis(12) && vis(23) && vis(24))) return null;
    const ls = P(11), rs = P(12), lh = P(23), rh = P(24), sw = Math.max(40, Math.abs(ls.x - rs.x)), hx = (lh.x + rh.x) / 2, hy = (lh.y + rh.y) / 2;
    const ky = vis(25) && vis(26) ? (P(25).y + P(26).y) / 2 : hy + sw * 1.1, ay = vis(27) && vis(28) ? (P(27).y + P(28).y) / 2 : ky + sw;
    const dl = Math.sign(lh.x - hx) || -1; // which way is the player's left on screen
    const side = z[0] === 'L' ? dl : z[0] === 'R' ? -dl : 0, r = Math.max(34, sw * 0.42);
    const at = { low: [1.25, ky + (ay - ky) * 0.25], mid: [1.45, hy], wide: [2.05, ky + (ay - ky) * 0.4] }[z.split('-')[1]] || [0, (ky + ay) / 2];
    return { x: hx + side * at[0] * sw, y: z === 'C-low' ? (ky + ay) / 2 : at[1], r };
  };

  // Calibrate: whole body in frame for one second.
  say('Step back until your whole body is in the frame, ball in hand.');
  let seen = 0, lastT = performance.now();
  const loop = () => {
    if (stopped) return;
    if (!busy && v.readyState >= 2) { busy = true; pose.send({ image: v }).catch(() => {}).finally(() => { busy = false; }); }
    raf = requestAnimationFrame(loop); draw(); tick();
  };
  // Game state
  let state = 'cal', t0 = 0, score = 0, combo = 0, bestCombo = 0, crowd = 70, hits = 0, perfects = 0, total = 0, levelN = 1, nextK = 0, schedK = 0, beat = null, out = null;
  const targets = [], pops = [];
  const pattern = []; // [beat index, zone] for the whole game, seeded: everyone gets the same pattern on the same day
  { const beats = Math.floor(GAME_SECS / q); let last = ''; for (let k = 4; k < beats; ) { const lv = 1 + Math.floor(k / (beats / 3)); const z = L.zones.filter(x => x !== last)[Math.floor(R() * (L.zones.length - (L.zones.includes(last) ? 1 : 0)))] || L.zones[0]; pattern.push([k, z]); last = z; if (R() < L.dbl * lv) { const z2 = z[0] === 'L' ? z.replace('L', 'R') : z[0] === 'R' ? z.replace('R', 'L') : null; if (z2 && L.zones.includes(z2)) pattern.push([k, z2]); } k += lv >= 3 ? 1 : lv === 2 ? (R() < 0.5 ? 1 : 2) : 2; } }
  const now = () => ac ? ac.currentTime - t0 : 0;
  const start = () => {
    state = 'count'; say('');
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); try { ac.resume(); } catch (e) { /* running */ } out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
    const dest = ac.createMediaStreamDestination ? ac.createMediaStreamDestination() : null; if (dest) out.connect(dest);
    beat = makeBeat(ac, out, L.bpm); t0 = ac.currentTime + 0.3; schedK = 0;
    try { // the Reel: the canvas you see plus the beat
      const cs = cv.captureStream(30); if (dest) dest.stream.getAudioTracks().forEach(t => cs.addTrack(t));
      const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find(x => window.MediaRecorder && MediaRecorder.isTypeSupported(x)) || '';
      rec = new MediaRecorder(cs, type ? { mimeType: type, videoBitsPerSecond: 2500000 } : undefined); rec.chunks = []; rec.ondataavailable = e => e.data && e.data.size && rec.chunks.push(e.data); rec.start(500);
    } catch (e) { rec = null; }
  };
  const judge = (tg, tt) => {
    const d = Math.abs(tt - tg.k * q), p = d <= PERFECT, ok = d <= 0.26; // off the beat = a touch, not a hit: no combo
    tg.done = true; hits++; if (p) perfects++;
    if (ok) { combo++; bestCombo = Math.max(bestCombo, combo); } else combo = 0;
    const mult = combo >= 16 ? 3 : combo >= 8 ? 2 : 1, pts = ok ? (p ? 20 : 10) * mult : 2; score += pts; crowd = Math.min(100, crowd + (p ? 5 : ok ? 3 : 0));
    pops.push({ x: tg.x, y: tg.y, t: performance.now(), text: `+${pts}`, sub: p ? 'PERFECT' : ok ? 'GOOD' : (tt < tg.k * q ? 'EARLY' : 'LATE'), good: ok });
    levelN = 1 + Math.floor(score / 300);
  };
  const tick = () => {
    const tNow = performance.now(), dt = tNow - lastT; lastT = tNow;
    if (state === 'cal') { const ok = [11, 12, 23, 24, 25, 26].every(vis); seen = ok ? seen + dt : 0; if (seen > 1000) start(); return; }
    if (!ac) return;
    const t = now();
    while (t0 + schedK * q < ac.currentTime + 0.25) { beat(t0 + schedK * q, schedK); schedK++; } // schedule the beat just ahead
    if (state === 'count') { if (t >= 4 * q - 0.02) state = 'play'; return; }
    if (state !== 'play') return;
    while (nextK < pattern.length && pattern[nextK][0] * q - q <= t) { const [k, z] = pattern[nextK++]; targets.push({ k, z, x: 0, y: 0, r: 40, done: false, miss: false, out: {} }); total++; }
    for (const tg of targets) {
      if (tg.done || tg.miss) continue;
      const zp = zonePos(tg.z); if (zp) { tg.x = zp.x; tg.y = zp.y; tg.r = zp.r; }
      const late = t - tg.k * q;
      if (late > q * 0.45) { tg.miss = true; combo = 0; crowd = Math.max(t < 12 ? 10 : 0, crowd - (lvl === 'rookie' ? 5 : lvl === 'pro' ? 7 : 9)); pops.push({ x: tg.x, y: tg.y, t: tNow, text: '✕', sub: 'MISS', good: false }); continue; }
      if (lm && tg.x) for (const i of [15, 16, 19, 20]) { if (!vis(i)) continue; const p = P(i), inside = Math.hypot(p.x - tg.x, p.y - tg.y) < tg.r * 1.15; if (!inside) { tg.out[i] = 1; continue; } if (tg.out[i] && late > -q * 0.4) { judge(tg, t); break; } } // the hand has to come into the target: parking it there scores nothing
    }
    if (crowd <= 0 || t >= GAME_SECS) finish(crowd <= 0);
  };
  const ring = (x, y, r, col, w) => { cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.strokeStyle = col; cx.lineWidth = w; cx.stroke(); };
  const draw = () => {
    cx.save(); cx.translate(W, 0); cx.scale(-1, 1); cx.drawImage(v, 0, 0, W, H); cx.restore();
    const S = Math.min(W, H) / 720, t = now();
    if (state === 'cal') { cx.strokeStyle = 'rgba(255,90,31,.8)'; cx.lineWidth = 6 * S; cx.setLineDash([18 * S, 14 * S]); cx.strokeRect(W * 0.12, H * 0.06, W * 0.76, H * 0.9); cx.setLineDash([]); if (lm) for (const i of [15, 16, 23, 24, 25, 26, 27, 28]) if (vis(i)) { const p = P(i); cx.fillStyle = '#ff5a1f'; cx.beginPath(); cx.arc(p.x, p.y, 9 * S, 0, 7); cx.fill(); } }
    for (const tg of targets) {
      if (tg.done || tg.miss || !tg.x) continue;
      const until = tg.k * q - t, k = Math.max(0, Math.min(1, until / q)); // ring closes onto the target on the beat
      cx.fillStyle = 'rgba(255,90,31,.28)'; cx.beginPath(); cx.arc(tg.x, tg.y, tg.r, 0, 7); cx.fill();
      ring(tg.x, tg.y, tg.r, '#ff5a1f', 5 * S); ring(tg.x, tg.y, tg.r * (1 + k * 1.6), `rgba(255,255,255,${0.35 + 0.6 * (1 - k)})`, 4 * S);
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(tg.x, tg.y, 7 * S, 0, 7); cx.fill();
    }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i], a = (performance.now() - p.t) / 700; if (a > 1) { pops.splice(i, 1); continue; } cx.globalAlpha = 1 - a; cx.textAlign = 'center'; cx.fillStyle = p.good ? '#7CFF6B' : '#ff3b3b'; cx.font = `bold ${54 * S}px Impact, sans-serif`; cx.fillText(p.text, p.x, p.y - 40 * S * a); cx.font = `bold ${22 * S}px sans-serif`; cx.fillText(p.sub, p.x, p.y + 26 * S - 40 * S * a); cx.globalAlpha = 1; }
    // HUD
    cx.textAlign = 'right'; cx.fillStyle = 'rgba(0,0,0,.45)'; cx.fillRect(W - 230 * S, 24 * S, 206 * S, 84 * S); cx.fillStyle = combo >= 8 ? '#7CFF6B' : '#fff'; cx.font = `bold ${68 * S}px Impact, sans-serif`; cx.fillText(String(score), W - 36 * S, 92 * S);
    if (logo) cx.drawImage(logo, 24 * S, 30 * S, logo.width * 1.4 * S, logo.height * 1.4 * S);
    if (state === 'play' || state === 'count') {
      const left = Math.max(0, Math.ceil(GAME_SECS - Math.max(0, t))); cx.font = `bold ${64 * S}px Impact, sans-serif`; cx.fillStyle = '#fff'; cx.fillText(`0:${String(left).padStart(2, '0')}`, W - 32 * S, H - 40 * S);
      cx.textAlign = 'left'; cx.font = `bold ${30 * S}px Impact, sans-serif`; cx.fillText(`LV ${levelN}`, 28 * S, H - 52 * S); cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(100 * S, H - 74 * S, 260 * S, 18 * S); cx.fillStyle = '#7CFF6B'; cx.fillRect(100 * S, H - 74 * S, 260 * S * ((score % 300) / 300), 18 * S);
      const cy0 = H * 0.16, ch = H * 0.34; cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(28 * S, cy0, 16 * S, ch); cx.fillStyle = crowd > 35 ? '#ff5a1f' : '#ff3b3b'; cx.fillRect(28 * S, cy0 + ch * (1 - crowd / 100), 16 * S, ch * crowd / 100); cx.font = `bold ${18 * S}px sans-serif`; cx.fillStyle = '#fff'; cx.fillText('CROWD', 20 * S, cy0 + ch + 22 * S);
      if (combo >= 3) { cx.textAlign = 'right'; cx.font = `bold ${30 * S}px Impact, sans-serif`; cx.fillStyle = '#7CFF6B'; cx.fillText(`${combo} COMBO${combo >= 8 ? ` x${combo >= 16 ? 3 : 2}` : ''}`, W - 36 * S, 150 * S); }
      if (state === 'count') { const n = 4 - Math.floor(Math.max(0, t) / q); cx.textAlign = 'center'; cx.font = `bold ${220 * S}px Impact, sans-serif`; cx.fillStyle = '#fff'; cx.fillText(n > 1 ? String(n - 1) : 'GO', W / 2, H / 2); }
    }
  };
  const finish = boo => {
    if (state === 'end') return; state = 'end';
    const result = { score, hits, total, perfects, bestCombo, boo, level: lvl, secs: Math.round(Math.min(GAME_SECS, Math.max(0, now()))) };
    const wrap = blob => { cleanup(); resolveFn({ ...result, blob, type: blob ? blob.type : '' }); };
    setTimeout(() => { if (rec && rec.state !== 'inactive') { rec.onstop = () => wrap(rec.chunks.length ? new Blob(rec.chunks, { type: rec.mimeType || 'video/webm' }) : null); rec.stop(); } else wrap(null); }, 900); // let the last pop land on the Reel
  };
  if (test) window.__BT = { get state() { return state; }, get score() { return score; }, setLm: x => { lm = x; }, zonePos, pattern };
  loop();
  return done;
}
