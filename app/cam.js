// One way to open the camera for every training screen.
// iPhone can say "camera on" and still send no picture (another app or tab holds it, or Safari's camera is stuck).
// So a camera only counts as on once real frames arrive. If none do, reopen it, and if that fails, say so instead of running the drill blind.
let CUR = null; // only one training camera at a time: a second one can freeze the first on iPhone
const wait = ms => new Promise(r => setTimeout(r, ms));
const stopS = s => { if (s) s.getTracks().forEach(t => t.stop()); };
addEventListener('pagehide', () => { if (CUR) CUR.stop(); });

const TEXT = {
  start: ['Starting your camera…', ''],
  perm: ['Camera is blocked', 'Allow the camera for jamoja.io in your browser settings, then tap Try again.'],
  tap: ['Camera paused', 'Your phone paused it. Tap to turn it back on.'],
  none: ['No picture from your camera', 'Your phone turned the camera on but is not sending a picture. Close other apps or tabs using the camera, then tap Try again. Still nothing? Close your browser all the way and reopen Jamoja.'],
  black: ['The picture is all black', 'Make sure nothing covers the lens. If it is clear, tap Try again.'],
};

// v: the <video>. host: the box it sits in. video/audio: what to ask for. onReady(stream), onLost(): no frames for 3 seconds. log(props): for debugging.
export function camera({ v, host, video, audio = false, onReady, onLost, log = () => {}, quiet = () => false }) {
  let stream = null, had = false, told = false, gen = 0, mon = 0, ok = false, seen = 0, lastT = -1, lastAt = 0, lost = false, dead = false;
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 18; const cx = cv.getContext('2d', { willReadFrequently: true });
  const box = document.createElement('div'); box.className = 'cam-st'; box.hidden = true; box.setAttribute('role', 'status'); host.appendChild(box);
  const show = k => {
    if (!k || quiet()) { box.hidden = true; box.dataset.k = ''; return; } if (box.dataset.k === k && !box.hidden) return;
    box.dataset.k = k; box.hidden = false; box.innerHTML = `<b>${TEXT[k][0]}</b>${TEXT[k][1] ? `<p>${TEXT[k][1]}</p><button class="btn" type="button" data-camtry>${k === 'tap' ? 'Turn on camera' : 'Try again'}</button>` : ''}`;
  };
  box.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('[data-camtry]')) api.open(); });
  const vfc = () => { if (dead || !v.requestVideoFrameCallback) return; v.requestVideoFrameCallback(() => { seen++; vfc(); }); };
  const track = () => stream && stream.getVideoTracks()[0];
  const black = () => { try { cx.drawImage(v, 0, 0, 32, 18); const p = cx.getImageData(0, 0, 32, 18).data; for (let i = 0; i < p.length; i += 4) if (p[i] > 10 || p[i + 1] > 10 || p[i + 2] > 10) return false; return true; } catch (e) { return false; } };
  const look = () => { // 'ok' | 'black' | 'none'
    const t = track(), now = performance.now(), mark = seen + v.currentTime;
    if (mark !== lastT) { lastT = mark; lastAt = now; }
    if (!t || t.readyState !== 'live' || t.muted || !v.videoWidth || now - lastAt > 1500) return 'none';
    return black() ? 'black' : 'ok';
  };
  const setOk = x => { if (x && !ok) { ok = true; had = true; lost = false; show(null); if (onReady) onReady(stream); } else if (!x) ok = false; };
  const watch = () => {
    clearInterval(mon); let bad = 0;
    mon = setInterval(() => {
      if (document.hidden) { bad = -6; lastAt = performance.now(); return; } // coming back from another app, iPhone needs a few seconds to give the camera back
      if (v.paused && v.srcObject) v.play().catch(() => {}); // iPhone pauses a video that was off screen: start it again before calling the camera lost
      const s = look();
      if (s === 'ok') { bad = 0; if (!ok) setOk(true); return; }
      if (++bad < 6) return; // 3 seconds
      if (s === 'none') { if (ok) { setOk(false); log({ why: 'lost', muted: !!(track() && track().muted) }); } if (!lost) { lost = true; const t = track(); if (onLost) onLost(!t || t.muted || t.readyState !== 'live'); } }
      if (!ok || s === 'none') show(s);
    }, 500);
  };
  const api = {
    get stream() { return stream; }, get ok() { return ok; },
    async open(facing) {
      if (facing) video = { ...video, facingMode: { ideal: facing } };
      const my = ++gen; clearInterval(mon); setOk(false); lost = false; show('start');
      if (CUR && CUR !== api) CUR.stop(); CUR = api; try { dispatchEvent(new Event('jm-cam')); } catch (e) { /* old browser */ }
      let err = '', s = 'none', tries = 0;
      for (; tries < 3; tries++) {
        stopS(stream); stream = null; v.srcObject = null; if (tries) await wait(500 * tries); if (my !== gen) return;
        let s0; try { s0 = await navigator.mediaDevices.getUserMedia({ video: tries < 2 ? video : { facingMode: video.facingMode }, audio }); }
        catch (e) { if (my !== gen) return; err = e.name; if (e.name === 'NotAllowedError' || e.name === 'SecurityError') { show(had ? 'tap' : 'perm'); log({ why: 'perm', had }); return; } continue; }
        if (my !== gen || !v.isConnected) { stopS(s0); return; }
        stream = s0; v.muted = true; v.playsInline = true; v.srcObject = s0; lastAt = performance.now();
        v.play().catch(e => { err = 'play:' + e.name; });
        for (let i = 0; i < 16; i++) { await wait(200); if (my !== gen) return; s = look(); if (s === 'ok' || (s === 'black' && i > 8)) break; if (s === 'none') lastAt = Math.max(lastAt, performance.now() - 1400); }
        // look() is lenient about old frames while starting, so make sure something was really drawn
        if (s !== 'none' && (seen || v.currentTime > 0)) break; s = 'none';
      }
      // Show as much of the room as the lens can see, and note what the phone really gave us.
      try { const t0 = track(), c = t0 && t0.getCapabilities ? t0.getCapabilities() : {}, g = t0 ? t0.getSettings() : {}; if (c.zoom && g.zoom > c.zoom.min) await t0.applyConstraints({ advanced: [{ zoom: c.zoom.min }] }); if (!told) { told = true; log({ cam: t0.label, pic: v.videoWidth + 'x' + v.videoHeight, set: g.width + 'x' + g.height, zoom: g.zoom || 0, zmin: c.zoom ? c.zoom.min : 0, scr: innerWidth + 'x' + innerHeight }); } } catch (e) { /* not supported */ }
      if (my !== gen) return;
      const t = track(); if (s !== 'ok' || tries) log({ why: s, tries, err, muted: !!(t && t.muted), w: v.videoWidth });
      if (s === 'ok') setOk(true); else show(s);
      if (stream) watch(); // the picture can still arrive late: the watcher clears the message when it does
    },
    stop() { gen++; dead = true; clearInterval(mon); stopS(stream); if (CUR === api) CUR = null; },
  };
  vfc();
  return api;
}
