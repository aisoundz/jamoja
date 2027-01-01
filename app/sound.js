// Workout sound: the music player and the recorded coach. Music drops while the coach talks.
import { SONGS } from './songs/songs.js?v=20270102s';
import { LINES } from './coach/lines.js?v=20270102s';

const LV = { full: 0.8, rest: 0.6, duck: 0.36 };
const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
export const songUrl = id => `songs/${id}.m4a?v=1`;
export const songById = id => SONGS.find(s => s.id === id);
export const sentences = t => String(t).split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
export const keyOf = t => String(t).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9.%]+/g, ' ').replace(/\.(?!\d)/g, '').trim();

// Energy first: after one warm-up song, a workout runs on the 120 to 145 BPM songs. The slower heavy ones only come around at the end. Recovery stays calm.
const PLAN = { strength: ['warm', ['core', 'speed'], 'strength'], speed: ['warm', ['speed', 'core'], 'strength'], core: ['warm', ['core', 'speed'], 'strength'], recover: ['recover'] };
export const slotFor = w => { const k = `${w.kind || ''} ${w.id || ''}`; return /recover/.test(k) ? 'recover' : /speed|feet|power/.test(k) ? 'speed' : /cond|core|run|combine/.test(k) ? 'core' : 'strength'; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function queueFor(slot) {
  const last = get('jm.lastsong', ''), by = k => { const a = shuffle(SONGS.filter(s => [].concat(k).includes(s.slot))); if (a.length > 1 && a[0].id === last) a.push(a.shift()); return a; };
  const plan = PLAN[slot] || PLAN.strength; if (slot === 'recover') return by('recover');
  return [...by(plan[0]).slice(0, 1), ...by(plan[1]), ...by(plan[2])];
}

let ac = null, gain = null, voice = null, sil = null, log = () => {}, subs = new Set();
let Q = [], qi = 0, want = false, loading = false, base = 'full', ducks = 0, heard = {}, hold = 0, where = '', fails = 0;
let cutAt = 0, waiting = false, src = null, srcId = '', t0 = 0, pos = 0, tok = 0, tick = 0; const bufs = new Map();
const emit = () => subs.forEach(f => { try { f(); } catch (e) { /* closed */ } });
const level = (s = 0.25) => { if (!gain || !ac) return; const n = ac.currentTime; gain.gain.cancelScheduledValues(n); gain.gain.setTargetAtTime(want ? (ducks ? LV.duck : LV[base]) : 0, n, s / 3); };
const cur = () => Q[qi], at = () => src ? ac.currentTime - t0 : pos;

// Everything plays through Web Audio, never an <audio> element: starting an <audio> element while the camera is on makes iPhone pause the camera.
// iPhone mutes web apps when the phone is on silent. 'playback' tells it this is a music app, so songs and the coach still play. Set before the camera opens.
const session = t => { try { if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch (e) { /* not supported */ } };
function setup() {
  session('playback');
  if (ac) return true;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination); voice = ac.createGain(); voice.connect(ac.destination); ac.onstatechange = () => { if (ac.state !== 'running') revive(); }; } catch (e) { ac = null; return false; }
  return true;
}
const wake = () => { try { if (ac.state !== 'running') { const p = ac.resume(); if (p) p.catch(() => {}); } } catch (e) { /* running */ } };
// iPhone stops our sound whenever something else makes a noise (its own voice, a call, a screenshot) and does not start it again by itself. Keep asking until it does.
let reviving = 0, downAt = 0, frozenT = -1, duckAt = 0;
function revive() {
  if (reviving || !ac) return; downAt = Date.now(); const why = ac.state;
  reviving = setInterval(() => { if (!want && !sil) { clearInterval(reviving); reviving = 0; return; } if (ac.state === 'running') { clearInterval(reviving); reviving = 0; level(0.3); if (want) log('sound_back', { why, ms: Date.now() - downAt }); return; } if (document.visibilityState === 'visible') wake(); }, 300);
}
// Checked every second while a song should be playing.
function guard() {
  if (!want || loading || document.visibilityState !== 'visible') { frozenT = -1; return; } if (ac.state !== 'running') return revive();
  if (ducks && Date.now() - duckAt > 9000) { ducks = 0; level(0.5); } // never leave the music turned down
  const n = ac.currentTime; if (src && n === frozenT) { log('sound_stuck', {}); play(at()); } else if (!src) play(pos); frozenT = n;
}
// A silent sound, started in the tap that opens the workout and before the camera: iPhone settles its sound first, so music starting later doesn't pause the camera.
function silence(on) {
  if (on && !sil) try { sil = ac.createBufferSource(); sil.buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); sil.loop = true; sil.connect(ac.destination); sil.start(); } catch (e) { sil = null; }
  if (!on && sil) { try { sil.stop(); } catch (e) { /* stopped */ } sil = null; }
}
// Decoded songs are big, so only the current one and the next one are kept.
function fetchSong(id) {
  if (!bufs.has(id)) bufs.set(id, fetch(songUrl(id)).then(r => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); if (p && p.then) p.then(ok, no); })).catch(e => { bufs.delete(id); throw e; }));
  return bufs.get(id);
}
const trim = () => { const keep = [cur() && cur().id, Q.length && Q[(qi + 1) % Q.length].id]; for (const k of bufs.keys()) if (!keep.includes(k)) bufs.delete(k); };
function halt() { if (!src) return; pos = at(); src.onended = null; try { src.stop(); } catch (e) { /* ended */ } try { src.disconnect(); } catch (e) { /* gone */ } src = null; }
function play(from = 0) {
  const c = cur(); if (!c) return; halt(); pos = from; const mine = ++tok; loading = true; trim(); put('jm.lastsong', c.id); emit();
  fetchSong(c.id).then(b => {
    if (mine !== tok || !want) return; wake(); src = ac.createBufferSource(); src.buffer = b; src.connect(gain); src.onended = () => { if (mine !== tok) return; src = null; log('song_done', { s: c.id, w: where }); step(1); };
    src.start(0, from); t0 = ac.currentTime - from; srcId = c.id; loading = false; fails = 0; level(0.9); emit();
  }).catch(() => { if (mine !== tok || !want) return; loading = false; if (++fails < Q.length) return step(1); want = false; emit(); });
  clearInterval(tick); tick = setInterval(() => { guard(); if (!src || !want) return; heard[srcId] = (heard[srcId] || 0) + 1; if (src.buffer.duration - at() < 20 && Q.length > 1) fetchSong(Q[(qi + 1) % Q.length].id).catch(() => {}); }, 1000);
}
function step(d) { if (!Q.length) return; qi = (qi + d + Q.length) % Q.length; play(0); }

export const SND = {
  songs: SONGS,
  init(o) { log = o.log || log; },
  on(f) { subs.add(f); return () => subs.delete(f); },
  get musicOn() { return get('jm.music', '1') === '1'; },
  get now() { return cur() || null; },
  get playing() { return want && (!!src || loading); },
  // Must run inside a tap, or iPhone keeps the sound off.
  unlock(slot) {
    if (!setup()) return; wake(); silence(true); clearTimeout(hold); hold = setTimeout(() => { if (!want && where === '') silence(false); }, 20000);
    if (want || !this.musicOn || !SONGS.length) return; Q = queueFor(slot || 'strength'); qi = 0; if (cur()) fetchSong(cur().id).catch(() => {}); // download it while the workout opens
  },
  start(w) {
    clearTimeout(hold); where = w.id || 'workout'; waiting = false; cutAt = 0; heard = {}; base = 'full'; ducks = 0; if (!setup()) return; wake(); silence(true);
    const q = queueFor(slotFor(w)), c = cur(); Q = c && q.some(s => s.id === c.id) ? [c, ...q.filter(s => s.id !== c.id)] : q; qi = 0;
    if (!this.musicOn || !Q.length) { want = false; halt(); return emit(); }
    want = true; play(0);
  },
  // Play one song from the songs page.
  preview(id) { if (!setup()) return; wake(); const i = SONGS.findIndex(s => s.id === id); if (i < 0) return; if (where === 'songs' && cur() && cur().id === id) return this.toggle(); where = 'songs'; base = 'full'; want = true; Q = SONGS.slice(); qi = i; play(0); log('song_play', { s: id }); },
  toggle(on) {
    if (!setup()) return; const go = on === undefined ? !this.playing : on; if (where !== 'songs') put('jm.music', go ? '1' : '0');
    if (!go) { want = false; tok++; loading = false; halt(); return emit(); }
    wake(); want = true; fails = 0; if (!Q.length) { Q = queueFor('strength'); qi = 0; pos = 0; } play(pos);
  },
  next() { const c = cur(); if (!c) return; log('song_skip', { s: c.id, at: Math.round(at()), w: where }); heard[c.id] = (heard[c.id] || 0) - 20; want = true; step(1); },
  rest(on) { base = on ? 'rest' : 'full'; level(0.6); },
  duck(on) { if (on) duckAt = Date.now(); ducks = Math.max(0, ducks + (on ? 1 : -1)); level(on ? 0.12 : 0.5); },
  // iPhone paused the camera. The music keeps playing while the camera reopens. Only if it happens again right away does the music wait for the camera.
  camLost() { const again = Date.now() - cutAt < 20000; cutAt = Date.now(); if (!again || !this.playing) return false; waiting = true; want = false; tok++; loading = false; halt(); emit(); return true; },
  camBack() { if (!waiting || !where) return false; waiting = false; want = true; play(pos); return true; },
  // The song they trained to longest in this workout.
  top() { const e = Object.entries(heard).filter(x => x[1] > 15).sort((a, b) => b[1] - a[1])[0]; return e ? songById(e[0]) : null; },
  stop() { want = false; ducks = 0; loading = false; tok++; stopClips(); clearInterval(tick); clearTimeout(hold); level(0.35); const mine = tok; where = ''; setTimeout(() => { if (mine !== tok || want) return; halt(); pos = 0; silence(false); bufs.clear(); session('auto'); }, 400); emit(); },
  liked: id => get('jm.songlikes', '').split(',').includes(id),
  like(id) { const a = get('jm.songlikes', '').split(',').filter(Boolean), on = !a.includes(id); put('jm.songlikes', (on ? [...a, id] : a.filter(x => x !== id)).join(',')); log('song_like', { s: id, on }); emit(); return on; },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ac && (want || sil)) wake(); });

// ---------- The recorded coach
const buf = {}; let clips = [], chainEnd = 0, run = 0;
const clip = f => buf[f] || (buf[f] = fetch(`coach/${f}?v=1`).then(r => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); if (p && p.then) p.then(ok, no); })).catch(e => { delete buf[f]; throw e; }));
function stopClips() { run++; clips.forEach(c => { c.onended = null; try { c.stop(); } catch (e) { /* ended */ } SND.duck(false); }); clips = []; chainEnd = 0; }
const parts = t => LINES[keyOf(t)] ? [t] : sentences(t); // a line recorded whole plays as one clip
export const COACH = {
  get on() { return Object.keys(LINES).length > 0; },
  has: t => { const s = parts(t); return !!s.length && s.every(x => LINES[keyOf(x)]); },
  preload(ts) { if (!this.on || !setup()) return; const q = [...new Set(ts.flatMap(parts).map(x => LINES[keyOf(x)]).filter(Boolean))]; const go = () => { const f = q.shift(); if (f) clip(f).catch(() => {}).then(go); }; go(); go(); go(); },
  // Plays the line in the recorded voice. Calls back with false if it can't, so the phone's voice can take over.
  say(t, cut, miss) {
    if (!setup()) return miss(); if (cut) stopClips(); const mine = run;
    const late = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 1500));
    Promise.race([Promise.all(parts(t).map(x => clip(LINES[keyOf(x)]))), late]).then(bs => {
      if (mine !== run) return; let at = Math.max(ac.currentTime + 0.02, chainEnd);
      bs.forEach(b => { const s = ac.createBufferSource(); s.buffer = b; s.connect(voice); SND.duck(true); s.onended = () => { clips = clips.filter(x => x !== s); SND.duck(false); }; clips.push(s); s.start(at); at += b.duration + 0.12; }); chainEnd = at;
    }).catch(() => { if (mine === run) miss(); });
  },
  stop: stopClips,
};
