// Workout sound: the DJ and the coach. Songs are mixed into each other on the beat, and the coach talks over the music without stopping it.
import { SONGS } from './songs/songs.js?v=20270103d';
import { LINES } from './coach/lines.js?v=20270103d';

const LV = { full: 0.8, rest: 0.68, duck: 0.5, count: 0.66 };
const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
export const songUrl = id => `songs/${id}.m4a?v=1`;
export const songById = id => SONGS.find(s => s.id === id);
export const sentences = t => String(t).split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
export const keyOf = t => String(t).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9.%]+/g, ' ').replace(/\.(?!\d)/g, '').trim();
export const slotFor = w => { const k = `${w.kind || ''} ${w.id || ''}`; return /recover/.test(k) ? 'recover' : /speed|feet|power/.test(k) ? 'speed' : /cond|core|run|combine/.test(k) ? 'core' : 'strength'; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const likedList = () => get('jm.songlikes', '').split(',').filter(Boolean);
// The set list. Like a DJ set, the tempo climbs: a warm-up song, a run of house and pop (120 to 128), then drill (140 up), then a second wave. Heavy slow songs come last. Songs you like come up first.
export function queueFor(slot) {
  const L = likedList(), last = get('jm.lastsong', ''), by = k => shuffle(SONGS.filter(s => s.slot === k)).sort((a, b) => (L.includes(b.id) - L.includes(a.id)) * 0.6 + (a.id === last) * 1 - (b.id === last) * 1), up = a => a.slice().sort((x, y) => x.t - y.t);
  if (slot === 'recover') return by('recover'); const H = by('core'), D = by('speed'), w = by('warm').slice(0, 1);
  return slot === 'speed' ? [...w, ...up(H.slice(0, 2)), ...up(D), ...up(H.slice(2)), ...up(by('strength'))] : [...w, ...up(H.slice(0, 4)), ...up(D), ...up(H.slice(4)), ...up(by('strength'))];
}

let ac = null, gain = null, voice = null, sil = null, log = () => {}, subs = new Set();
let Q = [], qi = 0, want = false, loading = false, base = 'full', ducks = [], heard = {}, hold = 0, where = '', fails = 0, pos = 0, tok = 0, tick = 0, A = null, old = [], cueAt = 0; const bufs = new Map();
const emit = () => subs.forEach(f => { try { f(); } catch (e) { /* closed */ } });
const level = (s = 0.25) => { if (!gain || !ac) return; const n = ac.currentTime; gain.gain.cancelScheduledValues(n); gain.gain.setTargetAtTime(want ? Math.min(LV[base], ...ducks.map(k => LV[k])) : 0, n, s / 3); };
const cur = () => Q[qi];

// ---- Decks. Each song plays on its own deck: source -> bass control -> low cut -> fader -> music bus.
export function deck(ctx, out, s, buf) { const d = { s, buf, src: ctx.createBufferSource(), lo: ctx.createBiquadFilter(), hp: ctx.createBiquadFilter(), g: ctx.createGain(), r0: 1, t0: 0, p0: 0, g1: 0, g2: 0 }; d.src.buffer = buf; d.lo.type = 'lowshelf'; d.lo.frequency.value = 190; d.hp.type = 'highpass'; d.hp.frequency.value = 10; d.hp.Q.value = 0.5; d.src.connect(d.lo); d.lo.connect(d.hp); d.hp.connect(d.g); d.g.connect(out); return d; }
// Where a deck is in its song. After a beat-matched mix the song glides back to its own tempo between g1 and g2.
export function posAt(d, t) { const x = t - d.t0; if (d.r0 === 1 || t <= d.g1) return d.p0 + x * d.r0; const a = (d.g1 - d.t0) * d.r0, T = d.g2 - d.g1, y = Math.min(t, d.g2) - d.g1; return d.p0 + a + d.r0 * y + (1 - d.r0) * y * y / (2 * T) + Math.max(0, t - d.g2); }
const rateAt = (d, t) => d.r0 === 1 || t >= d.g2 ? 1 : t <= d.g1 ? d.r0 : d.r0 + (1 - d.r0) * (t - d.g1) / (d.g2 - d.g1);
const near = (a, b) => { const p = /(\d+)([AB])/.exec(a || ''), q = /(\d+)([AB])/.exec(b || ''); if (!p || !q) return false; const d = Math.abs(p[1] - q[1]) % 12, k = Math.min(d, 12 - d); return p[2] === q[2] ? k <= 1 : k === 0; }; // keys that sound good together
// How two songs should be joined. beat: same-ish tempo, so blend them bar for bar. echo: too far apart, so echo the old one out and drop the new one on the one.
export function planMix(a, b, quick) { const r = a.t / b.t, calm = a.slot === 'recover' && b.slot === 'recover'; if (calm) return { kind: 'fade', len: 6 }; if (Math.abs(r - 1) <= 0.065) return { kind: 'beat', bars: quick ? 2 : near(a.key, b.key) ? 8 : 4, r }; return { kind: 'echo', len: 240 / a.t }; }
const curve = (up, n = 33) => Float32Array.from({ length: n }, (_, i) => { const x = i / (n - 1); return up ? Math.sin(Math.min(1, x * 1.6) * Math.PI / 2) : Math.cos(Math.max(0, (x - 0.35) / 0.65) * Math.PI / 2); });
// Schedules the join. The new song gets going halfway through the blend, while the old one is still strong, so the energy never drops.
// The old deck reaches a bar line at time T; the new one starts on its own bar line at exactly that moment.
export function mixDecks(ctx, out, a, b, T, M) {
  const s = b.s, bar = 240 / s.t, ra = rateAt(a, T); if (a.r0 !== 1 && T < a.g2) { a.src.playbackRate.cancelScheduledValues(T); a.src.playbackRate.setValueAtTime(ra, T); a.p0 = posAt(a, T); a.t0 = T; a.r0 = ra; a.g1 = 1e9; a.g2 = 2e9; }
  if (M.kind === 'beat') {
    const r = ra * a.s.t / s.t, len = M.bars * 240 / (a.s.t * ra), k = Math.max(0, Math.round((s.i - s.b0) / bar) - M.bars / 2), from = s.b0 + k * bar; b.r0 = r; b.p0 = from; b.t0 = T; b.g1 = T + len; b.g2 = T + len + 16; b.src.playbackRate.value = r; b.src.playbackRate.setValueAtTime(r, b.g1); b.src.playbackRate.linearRampToValueAtTime(1, b.g2);
    const h = T + len / 2, bt = len / M.bars / 4; b.g.gain.setValueAtTime(0, 0); b.g.gain.setValueCurveAtTime(curve(1), T, len); a.g.gain.cancelScheduledValues(T); a.g.gain.setValueAtTime(1, T); a.g.gain.setValueCurveAtTime(curve(0), T + 0.001, len);
    b.lo.gain.setValueAtTime(-28, 0); b.lo.gain.setValueAtTime(-28, h); b.lo.gain.linearRampToValueAtTime(0, h + bt); a.lo.gain.setValueAtTime(0, h); a.lo.gain.linearRampToValueAtTime(-28, h + bt); // only one bass line at a time: they swap halfway, on the bar
    a.hp.frequency.setValueAtTime(10, h); a.hp.frequency.exponentialRampToValueAtTime(500, T + len); b.src.start(T, from); a.src.stop(T + len + 0.05); return T + len;
  }
  const from = M.kind === 'fade' ? 0 : s.b0 + Math.max(0, Math.round((s.i - s.b0) / bar)) * bar; b.p0 = from; b.t0 = T; b.src.start(T, from);
  if (M.kind === 'fade') { b.g.gain.setValueAtTime(0, 0); b.g.gain.setValueCurveAtTime(curve(1), T, M.len); a.g.gain.setValueAtTime(1, T); a.g.gain.setValueCurveAtTime(curve(0), T + 0.001, M.len); a.src.stop(T + M.len + 0.05); return T + M.len; }
  const bt = 60 / (a.s.t * ra), dl = ctx.createDelay(2), fb = ctx.createGain(), sd = ctx.createGain(), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350; dl.delayTime.value = bt * 0.75; fb.gain.value = 0.55; sd.gain.setValueAtTime(0, 0); sd.gain.setValueAtTime(0, T - bt * 2); sd.gain.linearRampToValueAtTime(0.7, T - 0.02); sd.gain.setValueAtTime(0, T + 0.02);
  a.hp.connect(sd); sd.connect(hp); hp.connect(dl); dl.connect(fb); fb.connect(dl); const wet = ctx.createGain(); wet.gain.setValueAtTime(0.8, T); wet.gain.linearRampToValueAtTime(0, T + bt * 7); dl.connect(wet); wet.connect(out); a.echo = [sd, hp, dl, fb, wet];
  a.g.gain.setValueAtTime(1, T - 0.012); a.g.gain.linearRampToValueAtTime(0, T + 0.012); b.g.gain.setValueAtTime(0, 0); b.g.gain.setValueAtTime(0, T - 0.004); b.g.gain.linearRampToValueAtTime(1, T + 0.006); a.src.stop(T + 0.1); return T + bt * 7;
}

// Everything plays through Web Audio, never an <audio> element: starting an <audio> element while the camera is on makes iPhone pause the camera.
// iPhone mutes web apps when the phone is on silent. 'playback' tells it this is a music app, so songs and the coach still play. Set before the camera opens.
let mic = false; export const talking = () => clips.length > 0 || Date.now() - quietAt < 700;
const session = t => { if (mic && t === 'playback') t = 'play-and-record'; try { if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch (e) { /* not supported */ } };
function setup() {
  session('playback');
  if (ac) return true;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); gain = ac.createGain(); gain.gain.value = 0; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.12; gain.connect(lim); lim.connect(ac.destination); voice = ac.createGain(); voice.gain.value = 1.35; voice.connect(lim); ac.onstatechange = () => { if (ac.state !== 'running' && (want || sil)) revive(); }; } catch (e) { ac = null; return false; }
  return true;
}
const wake = () => { try { if (ac.state !== 'running') { const p = ac.resume(); if (p) p.catch(() => {}); } } catch (e) { /* running */ } };
// iPhone stops our sound when something else makes a noise (a call, a screenshot) and does not start it again by itself. Keep asking until it does.
let cuts = 0, quietAt = 0, reviving = 0, downAt = 0, frozenT = -1, duckAt = 0;
function revive() {
  if (reviving || !ac) return; downAt = Date.now(); cuts++; const why = ac.state;
  reviving = setInterval(() => { if (!want && !sil) { clearInterval(reviving); reviving = 0; return; } if (ac.state === 'running') { clearInterval(reviving); reviving = 0; level(0.3); if (want) log('sound_back', { why, ms: Date.now() - downAt }); return; } if (document.visibilityState === 'visible') wake(); }, 250);
}
// Checked while a song should be playing.
function guard() {
  if (!want || loading || document.visibilityState !== 'visible') { frozenT = -1; return; } if (ac.state !== 'running') return revive();
  if (ducks.length && Date.now() - duckAt > 9000) { ducks = []; level(0.5); } // never leave the music turned down
  const n = ac.currentTime; if (A && n === frozenT) { log('sound_stuck', {}); play(at()); } else if (!A) play(pos); frozenT = n;
}
// A silent sound, started in the tap that opens the workout and before the camera: iPhone settles its sound first, so music starting later doesn't pause the camera.
function silence(on) {
  if (on && !sil) try { sil = ac.createBufferSource(); sil.buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); sil.loop = true; sil.connect(ac.destination); sil.start(); } catch (e) { sil = null; }
  if (!on && sil) { try { sil.stop(); } catch (e) { /* stopped */ } sil = null; }
}
// Decoded songs are big, so only the current one and the next one are kept.
function fetchSong(id) {
  if (!bufs.has(id)) { const p = fetch(songUrl(id)).then(r => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => { const q = ac.decodeAudioData(b, ok, no); if (q && q.then) q.then(ok, no); })).then(b => { p.buf = b; return b; }).catch(e => { bufs.delete(id); throw e; }); bufs.set(id, p); }
  return bufs.get(id);
}
const after = d => Q.length ? Q[(qi + d + Q.length) % Q.length] : null, ready = s => s && bufs.get(s.id) && bufs.get(s.id).buf;
const trim = () => { const keep = [cur(), after(1)].filter(Boolean).map(s => s.id); for (const k of bufs.keys()) if (!keep.includes(k)) bufs.delete(k); };
const at = () => A ? Math.max(0, posAt(A, ac.currentTime)) : pos;
const kill = d => { d.src.onended = null; try { d.src.stop(); } catch (e) { /* ended */ } for (const n of [d.src, d.lo, d.hp, d.g, ...(d.echo || [])]) try { n.disconnect(); } catch (e) { /* gone */ } };
function halt() { if (A) { pos = at(); kill(A); A = null; } old.forEach(kill); old = []; cueAt = 0; }
const ended = d => { d.src.onended = () => { old = old.filter(x => x !== d); if (d !== A) return; A = null; log('song_done', { s: d.s.id, w: where }); step(1); }; };
// Start a song on its own, with no mix.
function play(from = 0) {
  const c = cur(); if (!c) return; halt(); pos = from; const mine = ++tok; loading = true; trim(); put('jm.lastsong', c.id); emit();
  fetchSong(c.id).then(b => {
    if (mine !== tok || !want) return; wake(); A = deck(ac, gain, c, b); A.p0 = from; A.t0 = ac.currentTime + 0.02; ended(A); A.src.start(A.t0, from); loading = false; fails = 0; level(0.5); emit();
  }).catch(() => { if (mine !== tok || !want) return; loading = false; if (++fails < Q.length) return step(1); want = false; emit(); });
  run1();
}
const run1 = () => { clearInterval(tick); let n = 0; tick = setInterval(() => { if (++n % 4 === 0) { guard(); if (A && want) { heard[A.s.id] = (heard[A.s.id] || 0) + 1; if (at() > 6 && !ready(after(1)) && Q.length > 1) fetchSong(after(1).id).catch(() => {}); } } auto(); }, 250); };
// Mix into the next song when this one is about to end, or earlier when the workout asks for it.
function auto() {
  if (!A || !want || loading || Q.length < 2 || old.length || ac.state !== 'running' || get('jm.djmix', '1') !== '1') return; const b = after(1); if (!ready(b)) return;
  const a = A.s, M = planMix(a, b), L = M.kind === 'beat' ? M.bars * 240 / a.t : M.len, end = Math.min(a.o || a.secs, A.buf.duration - 0.2), go = cueAt && cueAt < end - L ? cueAt : end - L; if (at() < go - 2.2) return; blend(1, M, go);
}
// Join the song d places away (1 next, -1 back) to the one playing. from: where in the current song to start the mix. Left out, it starts on the next beat.
function blend(d, M, from) {
  const a = A, b = after(d), bar = 240 / a.s.t, n = ac.currentTime, p = at(), u = from == null ? bar / 4 : bar; let T;
  let x = a.s.b0 + Math.ceil(((from == null ? p + 0.06 : Math.max(from, p + 0.06)) - a.s.b0) / u - 0.01) * u; if (M.kind === 'echo' && from == null && x - p < bar / 2) x += bar / 4;
  const r = rateAt(a, n); T = n + (x - p) / r; if (a.r0 !== 1 && n < a.g2) for (let k = 0; k < 6; k++) T += (x - posAt(a, T)) / rateAt(a, T); if (x > a.buf.duration) return step(d, true);
  const B = deck(ac, gain, b, bufs.get(b.id).buf); ended(B); mixDecks(ac, gain, a, B, Math.max(T, n + 0.02), M); old.push(a); A = B; qi = (qi + d + Q.length) % Q.length; cueAt = 0; heard[b.id] = heard[b.id] || 0; put('jm.lastsong', b.id); log('song_mix', { from: a.s.id, to: b.id, kind: M.kind, bars: M.bars || 0, w: where }); setTimeout(() => { if (A === B) { trim(); emit(); } }, Math.max(0, (T - n) * 1000)); emit();
}
function step(d, hard) { if (!Q.length) return; const b = after(d); if (!hard && A && want && !old.length && ac.state === 'running' && ready(b) && b !== A.s) return blend(d, planMix(A.s, b, true)); // already loaded: mix it in on the next beat
  if (!hard && A && want && b && b !== A.s) { const mine = ++tok; loading = true; emit(); return void fetchSong(b.id).then(() => { if (mine !== tok || !want) return; loading = false; if (A && !old.length) blend(d, planMix(A.s, b, true)); else { qi = (qi + d + Q.length) % Q.length; play(0); } }).catch(() => { loading = false; qi = (qi + d + Q.length) % Q.length; play(0); }); }
  qi = (qi + d + Q.length) % Q.length; play(0); }

export const SND = {
  songs: SONGS,
  init(o) { log = o.log || log; },
  // Listening for voice commands needs the microphone, which is a different sound mode on iPhone.
  listen(on) { mic = !!on; session(want || sil ? 'playback' : 'auto'); wake(); }, get cuts() { return cuts; },
  on(f) { subs.add(f); return () => subs.delete(f); },
  get musicOn() { return get('jm.music', '1') === '1'; },
  get now() { return cur() || null; },
  get playing() { return want && (!!A || loading); },
  get loading() { return loading; }, get mixing() { return old.length > 0; }, get where() { return where; },
  get time() { return { at: A || pos ? at() : 0, of: cur() ? cur().secs : 0 }; },
  get queue() { return Q.slice(qi); }, get first() { return qi === 0; },
  get dj() { return get('jm.djmix', '1') === '1'; }, set dj(x) { put('jm.djmix', x ? '1' : '0'); emit(); },
  seek(f) { const c = cur(); if (c) { pos = f * c.secs; if (want) play(pos); else emit(); } },
  jump(id) { const k = Q.findIndex((s, j) => j >= qi && s.id === id); const j = k < 0 ? Q.findIndex(s => s.id === id) : k; if (j < 0 || j === qi) return; const s = Q.splice(j, 1)[0]; if (j < qi) qi--; Q.splice(qi + 1, 0, s); want = true; if (!A) { qi++; return play(0); } step(1); },
  // Must run inside a tap, or iPhone keeps the sound off.
  unlock(slot) {
    if (where === 'songs') this.stop(); if (!setup()) return; wake(); silence(true); clearTimeout(hold); hold = setTimeout(() => { if (!want && where === '') silence(false); }, 20000);
    if (want || !this.musicOn || !SONGS.length) return; Q = queueFor(slot || 'strength'); qi = 0; if (cur()) fetchSong(cur().id).catch(() => {}); // download it while the workout opens
  },
  start(w) {
    clearTimeout(hold); where = w.id || 'workout'; heard = {}; base = 'full'; ducks = []; if (!setup()) return; wake(); silence(true);
    const q = queueFor(slotFor(w)), c = cur(); Q = c && q.some(s => s.id === c.id) && q[0].slot === c.slot ? [c, ...q.slice(1).filter(s => s.id !== c.id)] : q; qi = 0;
    if (!this.musicOn || !Q.length) { want = false; halt(); return emit(); }
    want = true; play(0);
  },
  // The player page: one song, then everything after it in the list, or a full mix.
  preview(id, list) { if (!setup()) return; wake(); if (where === 'songs' && cur() && cur().id === id) return this.toggle(); const l = list || SONGS, i = l.findIndex(s => s.id === id); if (i < 0) return; where = 'songs'; base = 'full'; ducks = []; want = true; Q = l.slice(); qi = i; play(0); log('song_play', { s: id }); },
  mix(slot) { if (!setup()) return; wake(); where = 'songs'; base = 'full'; ducks = []; want = true; Q = queueFor(slot); qi = 0; play(0); log('mix_play', { slot }); },
  toggle(on) {
    if (!setup()) return; const go = on === undefined ? !this.playing : on; if (where !== 'songs') put('jm.music', go ? '1' : '0');
    if (!go) { want = false; tok++; loading = false; halt(); return emit(); }
    wake(); want = true; fails = 0; if (!Q.length) { Q = queueFor('strength'); qi = 0; pos = 0; } play(pos);
  },
  next() { const c = cur(); if (!c || loading) return; log('song_skip', { s: c.id, at: Math.round(at()), w: where }); heard[c.id] = (heard[c.id] || 0) - 20; want = true; step(1); },
  // Back to the song before. On the first song it starts that song over.
  prev() { const c = cur(); if (!c || loading) return; log('song_back', { s: c.id, at: Math.round(at()), w: where }); want = true; if (qi === 0) return play(0); step(-1); },
  rest(on) { base = on ? 'rest' : 'full'; level(on ? 1.5 : 0.5); },
  // A rest is starting and a new move comes after it: bring the next song in so it lands as the set starts. Only if this song has had a fair run.
  cue(secs) { if (!A || !want || old.length || secs < 12 || at() < 75 || !this.dj || !ready(after(1))) return false; const M = planMix(A.s, after(1)), L = M.kind === 'beat' ? M.bars * 240 / A.s.t : M.kind === 'echo' ? 0 : M.len; cueAt = at() + Math.max(0.3, secs - L); return true; },
  duck(on, how = 'duck') { if (on) { duckAt = Date.now(); ducks.push(how); } else ducks.shift(); level(on ? 0.15 : 0.5); },
  // iPhone paused the camera. The music keeps playing while the camera reopens.
  camLost() { return false; }, camBack() { return false; },
  // The song they trained to longest in this workout.
  top() { const e = Object.entries(heard).filter(x => x[1] > 15).sort((a, b) => b[1] - a[1])[0]; return e ? songById(e[0]) : null; },
  stop() { want = false; ducks = []; loading = false; tok++; stopClips(); clearInterval(tick); clearTimeout(hold); level(0.35); const mine = tok; where = ''; setTimeout(() => { if (mine !== tok || want) return; halt(); pos = 0; silence(false); bufs.clear(); mic = false; session('auto'); try { const q = ac && ac.suspend(); if (q) q.catch(() => {}); } catch (e) { /* closed */ } }, 400); emit(); }, // fully off, so the phone stops showing that something is playing
  liked: id => likedList().includes(id),
  like(id) { const a = likedList(), on = !a.includes(id); put('jm.songlikes', (on ? [...a, id] : a.filter(x => x !== id)).join(',')); log('song_like', { s: id, on }); emit(); return on; },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ac && (want || sil)) wake(); });

// ---------- The recorded coach
const buf = {}; let clips = [], chainEnd = 0, run = 0, pend = Promise.resolve(); // pend: the line asked for last. Lines play in the order they were asked for, one at a time
const clip = f => buf[f] || (buf[f] = fetch(`coach/${f}`).then(r => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); if (p && p.then) p.then(ok, no); })).catch(e => { delete buf[f]; throw e; }));
function stopClips() { run++; clips.forEach(c => { c.onended = null; try { c.stop(); } catch (e) { /* ended */ } SND.duck(false); }); clips = []; chainEnd = 0; }
const parts = t => LINES[keyOf(t)] ? [t] : sentences(t); // a line recorded whole plays as one clip
export const COACH = {
  get on() { return Object.keys(LINES).length > 0; },
  full: t => { const s = parts(t); return !!s.length && s.every(x => LINES[keyOf(x)]); }, // every word of it is recorded
  get line() { return clips.some(c => c.how === 'duck'); }, // saying something other than a rep number
  has: t => { const s = parts(t); return !!s.length && s.some(x => LINES[keyOf(x)]); },
  preload(ts) { if (!this.on || !setup()) return; const q = [...new Set(ts.flatMap(parts).map(x => LINES[keyOf(x)]).filter(Boolean))]; const go = () => { const f = q.shift(); if (f) clip(f).catch(() => {}).then(go); }; go(); go(); go(); },
  // Plays the line in the recorded voice. Calls back with false if it can't, so the phone's voice can take over.
  say(t, cut, miss) {
    if (!setup()) return miss(); wake(); if (cut) stopClips(); const mine = run;
    const late = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 2500));
    const before = cut ? Promise.resolve() : pend; pend = Promise.race([Promise.all(parts(t).map(x => LINES[keyOf(x)]).filter(Boolean).map(clip)).then(bs => before.then(() => bs)), late]).then(bs => {
      if (mine !== run) return; let at = Math.max(ac.currentTime + 0.02, chainEnd);
      const how = /^\d+$/.test(String(t).trim()) ? 'count' : 'duck'; // a rep number barely touches the music
      bs.forEach(b => { const s = ac.createBufferSource(); s.buffer = b; s.how = how; s.connect(voice); SND.duck(true, how); s.onended = () => { clips = clips.filter(x => x !== s); quietAt = Date.now(); SND.duck(false); }; clips.push(s); s.start(at); at += b.duration + 0.12; }); chainEnd = at;
    }).catch(() => { if (mine === run) miss(); });
  },
  stop: stopClips,
};
