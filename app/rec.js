// Film in Jamoja: full-screen camera with a Bucket button.
// Records in parts (a new part every few minutes) and saves each part on the phone as soon as it ends,
// so a long run never becomes one giant file and nothing is lost if the browser closes.
import { local } from './db.js?v=20261219i';

const PART_SECONDS = 120;
const CHECKPOINT_SECONDS = 20;
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

let wake = null;
export async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) { wake = await navigator.wakeLock.request('screen'); }
    else if (!on && wake) { await wake.release(); wake = null; }
  } catch (e) { /* not supported or not allowed: fine */ }
}
document.addEventListener('visibilitychange', () => { if (wake && document.visibilityState === 'visible') keepAwake(true); });

export async function savedParts() {
  try { return (await local.all('chunks')).sort((a, b) => a.id < b.id ? -1 : 1); } catch (e) { return []; }
}
export async function clearParts(ids) { for (const id of ids) { try { await local.del('chunks', id); } catch (e) { /* gone */ } } }

// Camera opens in preview. Nothing records until Start. Pause/Resume between quarters or games,
// BUCKET after big plays, End game to make highlights, ✕ to leave (save or discard what was filmed).
export function record(opts = {}) {
  return new Promise(async (resolve) => {
    const el = document.createElement('div');
    el.className = 'rec';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Film in Jamoja');
    el.innerHTML = `<video playsinline muted autoplay></video>
      <button class="rx" id="rx" aria-label="Exit">✕</button><button class="rflip" id="rflip" type="button" aria-label="Flip camera">⟲ Flip</button><button class="sbd-btn" id="sbBtn" type="button">Scoreboard</button><button class="rvoice" id="rvc" type="button">🎙 Voice</button>
      <div class="sbd" id="sbBoard" hidden><div class="sbd-t" data-team="h"><b class="sbd-n" data-name="h">HOME</b><b class="sbd-s" id="sbH">0</b></div><span class="sbd-c" id="sbClk">0:00</span><div class="sbd-t" data-team="a"><b class="sbd-s" id="sbA">0</b><b class="sbd-n" data-name="a">AWAY</b></div></div>
      <div class="sbd-pop" id="sbPop" hidden></div><div class="sbd-q" id="sbQ" hidden></div>
      <div class="rtop"><span class="rdot" id="rdot"></span><b id="rt">0:00</b><span id="rst" class="mu">Ready</span></div>
      ${opts.live ? `<div class="rlive" id="rlive" hidden>● LIVE</div>` : ''}${opts.title ? `<div class="rtitle">${opts.title.replace(/[<>&]/g, '')}</div>` : ''}
      <div class="rhint" id="rh">Point the phone at the hoop. <b>Tap the rim</b> for Auto Bucket, then press ${opts.live ? 'Go live' : 'Start'}.</div>
      <div class="rring" id="rring" hidden></div><div class="rauto" id="rauto" hidden>AUTO BUCKET ON</div><button class="rwarm" id="rwarm" hidden>Warming up? Tap</button>
      <div class="rflash" id="rf">Play saved</div>
      <div class="rsheet" id="rsh" hidden></div>
      <div class="rbot">
        <button class="bucket start" id="rgo" disabled>${opts.live ? 'GO LIVE' : 'START'}</button>
        <button class="bucket" id="bk" hidden>BUCKET!</button>
        <div class="row" style="justify-content:space-between;width:100%;gap:8px"><button class="btn g s" id="pz" hidden>❚❚ Pause</button><span id="rm" class="mu">0 plays marked</span><button class="btn g s" id="rs" hidden>End game</button></div>
      </div>`;
    document.body.append(el);
    document.documentElement.style.overflow = 'hidden';
    const vid = el.querySelector('video'), $ = id => el.querySelector('#' + id);
    let sampler = 0;
    const close = () => { clearInterval(sampler); try { VC.stop(); } catch (e) { /* not started */ } el.remove(); document.documentElement.style.overflow = ''; };
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: opts.live ? 960 : 1280 }, height: { ideal: opts.live ? 540 : 720 }, frameRate: { ideal: 30 } }, audio: true });
    } catch (e) {
      el.querySelector('.rbot').innerHTML = `<div class="err">Jamoja could not open the camera. Allow camera and microphone for this site in your browser settings, then try again.</div><button class="btn w" id="rback">Back</button>`;
      const done = () => { close(); resolve(null); };
      $('rback').onclick = done; $('rx').onclick = done;
      return;
    }
    const type = TYPES.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const session = 'rec-' + Date.now();
    const parts = []; let marks = [], part = 0, rec = null, buf = [], partStart = 0, ticking, total = 0, after = 'next';
    const onLeave = e => { if (parts.length || (rec && rec.state === 'recording')) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', onLeave);
    keepAwake(true);
    const recording = () => rec && rec.state === 'recording';
    const setUI = st => {
      $('rst').textContent = st === 'rec' ? (opts.live ? ' · streaming' : part ? ` · part ${part + 1}` : ' · recording') : st === 'paused' ? ' · paused' : ' · ready';
      if (opts.live && $('rlive')) $('rlive').hidden = st !== 'rec';
      $('rdot').classList.toggle('off', st !== 'rec');
      $('rgo').hidden = st === 'rec'; $('rgo').textContent = st === 'paused' ? 'RESUME' : opts.live ? 'GO LIVE' : 'START';
      $('bk').hidden = st !== 'rec'; $('pz').hidden = st !== 'rec'; $('rwarm').hidden = !(st === 'rec' && rim);
      $('rs').hidden = !(st === 'rec' || parts.length || st === 'paused');
      if ($('rflip')) $('rflip').hidden = st === 'rec' || parts.length > 0;
    };

    let partId = '', lastCheck = 0, partOff = 0;
    function startPart() {
      buf = []; marks = []; partOff = total; partId = session + '-' + String(part).padStart(3, '0'); lastCheck = performance.now(); after = 'next';
      const bps = opts.live ? 1200000 : 2500000;
      rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: bps } : { videoBitsPerSecond: bps });
      rec.ondataavailable = e => { if (e.data && e.data.size) buf.push(e.data); };
      rec.onstop = async () => {
        const dur = (performance.now() - partStart) / 1000;
        if (buf.length) {
          const p = { id: partId, name: `part${part + 1}.${ext}`, type: rec.mimeType || type || 'video/webm', blob: new Blob(buf, { type: rec.mimeType || type || 'video/webm' }), dur, off: partOff, marks: marks.slice(), created: Date.now() }; // off: where this part starts on the recording clock (score events use that clock)
          parts.push(p);
          if (opts.onPart) { try { opts.onPart(p, part, after === 'finish' || after === 'discard'); } catch (e) { console.warn(e); } }
          if (!opts.live) { try { await local.put('chunks', p); } catch (e) { console.warn('could not save part', e); } }
          part++;
        }
        if (after === 'finish') finish(); else if (after === 'discard') discard(); else if (after === 'pause') setUI('paused'); else startPart();
      };
      rec.start(1000);
      partStart = performance.now();
      setUI('rec');
    }
    function finish() {
      clearInterval(ticking);
      stream.getTracks().forEach(t => t.stop());
      window.removeEventListener('beforeunload', onLeave);
      keepAwake(false);
      close();
      resolve({ session, parts, score: sb.on || sb.events.length ? { home: sb.home, away: sb.away, h: sb.h, a: sb.a, events: sb.events } : null });
    }
    async function discard() {
      for (const p of parts) { try { await local.del('chunks', p.id); } catch (e) { /* gone */ } }
      try { await local.del('chunks', partId); } catch (e) { /* gone */ }
      parts.length = 0; finish();
    }
    let lastTick = performance.now();
    ticking = setInterval(() => {
      const nowT = performance.now();
      if (recording()) total += (nowT - lastTick) / 1000;
      lastTick = nowT;
      $('rt').textContent = Math.floor(total / 60) + ':' + String(Math.floor(total % 60)).padStart(2, '0');
      if (recording() && (nowT - partStart) / 1000 >= (opts.live ? 6 : PART_SECONDS)) rec.stop();
      else if (!opts.live && recording() && buf.length && (nowT - lastCheck) / 1000 >= CHECKPOINT_SECONDS) {
        // Safety net: save what has been filmed so far in this part, so a crash or a closed tab loses at most a few seconds.
        lastCheck = nowT;
        const ty = rec.mimeType || type || 'video/webm';
        local.put('chunks', { id: partId, name: `part${part + 1}.${ext}`, type: ty, blob: new Blob(buf, { type: ty }), dur: (nowT - partStart) / 1000, marks: marks.slice(), created: Date.now(), live: true }).catch(() => {});
      }
    }, 500);
    // ---------- Scoreboard: keep score while you film. Tap a team for +1, +2 or +3. Saved with the game.
    const sb = { on: false, home: 'HOME', away: 'AWAY', h: 0, a: 0, events: [] };
    try { const last = JSON.parse(localStorage.getItem('jm.sbnames') || 'null'); if (last) { sb.home = last.home || sb.home; sb.away = last.away || sb.away; } } catch (e) { /* private mode */ }
    const sbDraw = () => { $('sbH').textContent = sb.h; $('sbA').textContent = sb.a; el.querySelector('[data-name="h"]').textContent = sb.home; el.querySelector('[data-name="a"]').textContent = sb.away; $('sbBtn').textContent = sb.on ? 'Hide score' : 'Scoreboard'; };
    const addPts = (team, pts) => { sb[team] = Math.max(0, sb[team] + pts); sb.events.push({ t: +total.toFixed(1), team, pts }); sbDraw(); try { opts.onScore && opts.onScore({ home: sb.home, away: sb.away, h: sb.h, a: sb.a, events: sb.events.slice() }); } catch (e) { /* saving is best effort */ } $('sbPop').hidden = true; try { navigator.vibrate && navigator.vibrate(20); } catch (e) { /* none */ } };
    $('sbBtn').onclick = () => { sb.on = !sb.on; $('sbBoard').hidden = !sb.on; $('sbPop').hidden = true; $('rh').style.visibility = sb.on ? 'hidden' : ''; const tl = el.querySelector('.rtitle'); if (tl) tl.style.visibility = sb.on ? 'hidden' : ''; sbDraw(); };
    $('sbBoard').addEventListener('click', ev => {
      const nm = ev.target.closest('[data-name]');
      if (nm && !recording()) { const k = nm.dataset.name === 'h' ? 'home' : 'away'; const v = prompt('Team name', sb[k]); if (v && v.trim()) { sb[k] = v.trim().slice(0, 14).toUpperCase(); try { localStorage.setItem('jm.sbnames', JSON.stringify({ home: sb.home, away: sb.away })); } catch (e) { /* private */ } sbDraw(); } return; }
      const tm = ev.target.closest('[data-team]'); if (!tm) return; const team = tm.dataset.team;
      // One tap = +2 (the common bucket). A quick bar lets you turn it into a free throw or a three, or undo it.
      addPts(team, 2);
      const pop = $('sbPop'); pop.dataset.team = team; pop.innerHTML = `<b>+2 ${team === 'h' ? sb.home : sb.away}</b><button data-p="-1">Make it +1</button><button data-p="1">Make it +3</button><button data-p="-2">Undo</button>`; pop.hidden = false;
      clearTimeout(pop.t); pop.t = setTimeout(() => { pop.hidden = true; }, 3500);
    });
    $('sbPop').addEventListener('click', ev => { const b = ev.target.closest('[data-p]'); if (b) addPts($('sbPop').dataset.team, +b.dataset.p); });
    // When Auto Bucket sees a make, offer the points in one tap.
    let rsqT = 0;
    const offerPts = () => { if (!sb.on) return; const q = $('sbQ'); q.innerHTML = `Bucket! <button data-q="h">+2 ${sb.home}</button><button data-q="a">+2 ${sb.away}</button>`; q.hidden = false; clearTimeout(rsqT); rsqT = setTimeout(() => { q.hidden = true; }, 4000); };
    $('sbQ').addEventListener('click', ev => { const b = ev.target.closest('[data-q]'); if (!b) return; addPts(b.dataset.q, 2); $('sbQ').hidden = true; });
    setInterval(() => { if (sb.on) $('sbClk').textContent = Math.floor(total / 60) + ':' + String(Math.floor(total % 60)).padStart(2, '0'); }, 500);
    sbDraw();
    let count = 0;
    // ---------- Auto Bucket: watch the net. When the ball drops through, the net jumps; mark the play.
    let warm = false; // during warmups/shootaround, Auto Bucket does not count makes
    let rim = null, prevPx = null, lastAuto = -1e9, autoN = 0; const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90; const cx = cv.getContext('2d', { willReadFrequently: true });
    const mark = (src) => {
      marks.push((performance.now() - partStart) / 1000);
      count++; $('rm').textContent = count + (count === 1 ? ' play marked' : ' plays marked') + (autoN ? ` · ${autoN} auto` : '');
      const f = $('rf'); f.textContent = src === 'auto' ? 'Bucket! Auto-saved' : 'Play saved'; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
      try { navigator.vibrate && navigator.vibrate(40); } catch (e) { /* no vibration */ }
    };
    el.addEventListener('pointerup', ev => {
      if (ev.target.closest('button, .sbd, .sbd-pop, .sbd-q, .rsheet')) return;
      const r = vid.getBoundingClientRect(), vw = vid.videoWidth, vh = vid.videoHeight; if (!vw) return;
      const sc = Math.min(r.width / vw, r.height / vh), ox = (r.width - vw * sc) / 2, oy = (r.height - vh * sc) / 2;
      const nx = (ev.clientX - r.left - ox) / (vw * sc), ny = (ev.clientY - r.top - oy) / (vh * sc);
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
      rim = { x: nx, y: ny }; prevPx = null;
      const ring = $('rring'); ring.style.left = (ev.clientX - r.left) + 'px'; ring.style.top = (ev.clientY - r.top) + 'px'; ring.hidden = false;
      $('rauto').hidden = false; if (recording()) $('rwarm').hidden = false; $('rh').innerHTML = 'Auto Bucket is on. Jamoja marks every make at this rim. Tap BUCKET for anything else.'; $('rh').hidden = recording(); if (recording()) hideHint(); // while filming, the yellow AUTO BUCKET pill says it; no paragraph over the court
      try { localStorage.setItem('jm.autobucket', '1'); } catch (e) { /* private mode */ }
      try { window.jmTrack && window.jmTrack('auto_bucket'); } catch (e) { /* analytics only */ }
    });
    // Auto Bucket v2: follow the ball. A make = the ball is seen just above the rim, then just below it, within 0.8s.
    // Works on a 96x72 window cut from the camera at the rim (about a tenth of the frame wide), so the ball stays big enough to see.
    // Tuned on real runs: catches most makes and ignores people walking under the hoop and a net moving in the wind.
    const ac = document.createElement('canvas'); ac.width = 96; ac.height = 72; const ax = ac.getContext('2d', { willReadFrequently: true });
    const hist = []; let aboveT = -1e9;
    sampler = setInterval(() => {
      if (!rim || !recording() || !vid.videoWidth) { hist.length = 0; return; }
      const vw = vid.videoWidth, vh = vid.videoHeight, sw = vw * 0.1, sh = sw * 0.75;
      ax.drawImage(vid, rim.x * vw - sw / 2, rim.y * vh - sh * 0.4, sw, sh, 0, 0, 96, 72);
      const d = ax.getImageData(0, 0, 96, 72).data, g = new Uint8Array(96 * 72);
      for (let p = 0, q = 0; q < g.length; p += 4, q++) g[q] = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8;
      hist.push(g); if (hist.length > 4) hist.shift();
      if (hist.length < 4) return;
      const old = hist[0]; let n = 0, sy = 0, sx = 0;
      for (let q = 0; q < g.length; q++) {
        const p = q * 4, R = d[p], G = d[p + 1], B = d[p + 2];
        if (R > 130 && R - B > 50 && R - G > 20 && Math.abs(g[q] - old[q]) > 18) { n++; sy += (q / 96) | 0; sx += q % 96; }
      }
      if (n < 3 || n > 150) return;
      const cy = sy / n, cx = sx / n, t = performance.now();
      if (cy < 27 && Math.abs(cx - 48) < 10) aboveT = t;
      else if (cy > 35 && Math.abs(cx - 48) < 8 && t - aboveT < 800 && t - lastAuto > 4000) { lastAuto = t; aboveT = -1e9; if (!warm) { autoN++; mark('auto'); offerPts(); } }
    }, 100);
    $('rgo').onclick = () => { $('rh').textContent = rim ? 'Recording. Auto Bucket is watching the rim.' : 'Recording. Tap BUCKET after a big play.'; startPart(); hideHint(); };
    function hideHint() { clearTimeout(hideHint.t); hideHint.t = setTimeout(() => { if (recording()) { $('rh').hidden = true; $('rauto').hidden = true; } }, 2000); clearTimeout(hideHint.w); hideHint.w = setTimeout(() => { if (recording() && !warm) $('rwarm').hidden = true; }, 10000); } // keep the court clear while filming
    $('rwarm').onclick = () => {
      warm = !warm; const b = $('rwarm'); b.classList.toggle('on', warm);
      b.textContent = warm ? 'WARMUPS · not counting. Tap at tip-off' : 'Warming up? Tap';
      $('rauto').textContent = warm ? 'AUTO BUCKET PAUSED' : 'AUTO BUCKET ON';
      if (!warm) { const f = $('rf'); f.textContent = 'Game on. Counting buckets'; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
    };
    $('pz').onclick = () => { if (!recording()) return; after = 'pause'; $('pz').hidden = true; rec.stop(); };
    $('bk').onclick = () => { if (!recording()) return; mark('tap'); $('rh').hidden = true; };
    // ---------- Voice (test): say "Bucket", "Home two", "Away three", "Free throw home", "Undo", "End game". Uses the phone's own speech recognition (free).
    var VC = { on: false, rec: null, stop() { this.on = false; try { this.rec && this.rec.stop(); } catch (e) { /* idle */ } } };
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const NUM = { one: 1, won: 1, '1': 1, two: 2, to: 2, too: 2, '2': 2, three: 3, tree: 3, free: 3, '3': 3 };
    const heard = (txt, did) => { const f = $('rf'); f.textContent = did ? did : `Heard "${txt}"`; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); };
    const voiceCmd = raw => {
      const t = ' ' + raw.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ';
      const team = w => { const h = sb.home.toLowerCase(), a = sb.away.toLowerCase(); if (/ home /.test(w) || (h !== 'home' && w.includes(' ' + h + ' '))) return 'h'; if (/ away /.test(w) || (a !== 'away' && w.includes(' ' + a + ' '))) return 'a'; return null; };
      if (/ end (the )?game /.test(t)) { $('rs').click(); heard(raw, $('rs').dataset.sure ? 'Say "end game" again to stop' : 'Ending…'); return; }
      if (/ undo /.test(t)) { const e = sb.events.pop(); if (e) { sb[e.team] = Math.max(0, sb[e.team] - e.pts); sbDraw(); try { opts.onScore && opts.onScore({ home: sb.home, away: sb.away, h: sb.h, a: sb.a, events: sb.events.slice() }); } catch (x) { /* best effort */ } heard(raw, 'Undone'); } else heard(raw, 'Nothing to undo'); return; }
      const tm = team(t);
      if (tm && / free throw /.test(t)) { if (!sb.on) $('sbBtn').click(); addPts(tm, 1); heard(raw, `+1 ${tm === 'h' ? sb.home : sb.away}`); return; }
      if (tm) { const m = Object.keys(NUM).find(k => t.includes(' ' + k + ' ') && !(k === 'free' && / free throw /.test(t))); const n = m ? NUM[m] : 2; if (!sb.on) $('sbBtn').click(); addPts(tm, n); heard(raw, `+${n} ${tm === 'h' ? sb.home : sb.away}`); return; }
      if (/ (bucket|buckets|basket) /.test(t)) { if (recording()) { mark('voice'); heard(raw, 'Play saved'); } else heard(raw, 'Start filming first'); return; }
      // anything else (crowd, talking) is ignored, so nothing flashes over the court
    };
    const vStart = () => {
      const rc = new SR(); VC.rec = rc; rc.lang = 'en-US'; rc.continuous = true; rc.interimResults = false;
      rc.onresult = ev => { for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) voiceCmd(ev.results[i][0].transcript); };
      rc.onerror = ev => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { VC.on = false; $('rvc').classList.remove('on'); $('rvc').textContent = '🎙 Voice'; heard('', 'Voice needs microphone permission'); } };
      rc.onend = () => { if (VC.on) setTimeout(() => { if (VC.on) try { vStart(); } catch (e) { /* retry next time */ } }, 250); }; // phones stop listening after a pause: start again
      try { rc.start(); } catch (e) { console.warn('voice start failed', e); }
    };
    $('rvc').onclick = () => {
      if (VC.on) { VC.stop(); $('rvc').classList.remove('on'); $('rvc').textContent = '🎙 Voice'; return; }
      if (!SR) { heard('', navigator.standalone ? 'Voice works in Safari. Open jamoja.io in Safari to use it' : 'Voice is not available in this browser. Try Safari or Chrome'); return; }
      VC.on = true; $('rvc').classList.add('on'); $('rvc').textContent = '🎙 Listening'; vStart();
      heard('', 'Say "Home two", "Away three", "Bucket", "Undo"');
    };
    const stopThen = what => { after = what; if (recording()) rec.stop(); else if (what === 'finish') finish(); else discard(); };
    $('rs').onclick = () => {
      const b = $('rs');
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to end'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'End game'; }, 3000); return; }
      b.disabled = true; b.textContent = 'Saving…'; $('bk').disabled = true; stopThen('finish');
    };
    $('rx').onclick = () => {
      const filmed = parts.length || recording();
      if (!filmed) { clearInterval(ticking); stream.getTracks().forEach(t => t.stop()); window.removeEventListener('beforeunload', onLeave); keepAwake(false); close(); resolve(null); return; }
      const sh = $('rsh');
      sh.innerHTML = `<b>Leave the camera?</b><p class="mu" style="margin:4px 0 12px">You filmed ${Math.floor(total / 60)}:${String(Math.floor(total % 60)).padStart(2, '0')}${count ? ` and marked ${count} play${count > 1 ? 's' : ''}` : ''}.</p>
        <button class="btn w" data-a="save">Save it and make highlights</button><button class="btn w g" data-a="discard" style="margin-top:8px">Delete what I filmed</button><button class="btn w g" data-a="stay" style="margin-top:8px">Keep filming</button>`;
      sh.hidden = false;
      sh.onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; sh.hidden = true; if (a.dataset.a === 'save') stopThen('finish'); else if (a.dataset.a === 'discard') stopThen('discard'); };
    };
    const ready = () => { $('rgo').disabled = false; };
    vid.onloadedmetadata = ready;
    vid.srcObject = stream;
    // Flip between back and front camera before you start (a recording can't switch cameras midway).
    let facing = 'environment';
    $('rflip').onclick = async () => {
      if (recording() || parts.length) return;
      facing = facing === 'environment' ? 'user' : 'environment';
      try { const s2 = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: opts.live ? 960 : 1280 }, height: { ideal: opts.live ? 540 : 720 }, frameRate: { ideal: 30 } }, audio: true }); stream.getTracks().forEach(t => t.stop()); stream = s2; vid.srcObject = stream; vid.play().catch(() => {}); rim = null; $('rring').hidden = true; $('rauto').hidden = true; } catch (e) { facing = facing === 'environment' ? 'user' : 'environment'; }
    };
    setTimeout(ready, 1500);
    setUI('ready');
  });
}
