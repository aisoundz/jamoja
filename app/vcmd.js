// Hands-free: say it, or raise a hand.
// Voice uses the phone's own speech-to-text (Apple or Google turns the words into text). It only acts on a short command, or one that starts with "coach".
const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = () => !!SR();
const CMDS = [['nextsong', /\b(next|skip|change) (the )?(song|track|music)\b/], ['prevsong', /\b(last|previous) (song|track)\b|\bgo back a song\b/], ['skip', /\bskip\b/], ['next', /\b(next|done|finished|move on)\b/], ['pause', /\b(pause|wait|hold on|stop)\b/], ['resume', /\b(resume|continue|keep going|let'?s go|start|go)\b/]];
export function parse(t) {
  const s = String(t).toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim(); if (!s) return null; const w = s.split(' '), i = w.findIndex(x => /^(coach|jamoja)$/.test(x));
  const said = i >= 0 ? w.slice(i + 1, i + 5).join(' ') : w.length <= 3 ? s : ''; if (!said) return null; for (const [k, r] of CMDS) if (r.test(said)) return k; return null;
}
// onCmd(k): a command was heard. deaf(): true while the coach is talking, so the coach can't give itself orders. onOff(why): it had to stop.
export function listen({ onCmd, deaf = () => false, onOff = () => {}, log = () => {} }) {
  const R = SR(); if (!R) return null; let on = true, rec = null, at = 0, used = -1, ends = [], got = 0;
  const begin = () => {
    if (!on) return; rec = new R(); rec.continuous = true; rec.interimResults = true; rec.lang = 'en-US'; used = -1;
    rec.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) { if (i <= used) continue; got++; const t = e.results[i][0].transcript; if (deaf()) { used = i; continue; } const k = parse(t); if (!k || Date.now() - at < 600) continue; if (k === 'next' && !e.results[i].isFinal && /\bnext$/.test(t.trim().toLowerCase())) { clearTimeout(wait); wait = setTimeout(() => fire('next', i), 450); continue; } clearTimeout(wait); fire(k, i); } };
    rec.onerror = e => { log({ err: e.error }); if (/not-allowed|service-not-allowed/.test(e.error)) stop('blocked'); };
    rec.onend = () => { if (!on) return; const n = Date.now(); ends = ends.filter(x => n - x < 12000).concat(n); if (ends.length > 6) return stop('broken'); setTimeout(begin, 250); };
    try { rec.start(); } catch (e) { log({ err: String(e).slice(0, 80) }); stop('broken'); }
  };
  let wait = 0; const fire = (k, i) => { if (!on || i <= used) return; used = i; at = Date.now(); log({ cmd: k }); onCmd(k); }; // "next" waits a beat in case it becomes "next song"
  const stop = why => { if (!on) return; on = false; clearTimeout(wait); try { rec.onend = null; rec.abort(); } catch (e) { /* stopped */ } if (why) { log({ off: why, got }); onOff(why); } };
  begin(); return { stop: () => stop(), get on() { return on; } };
}
// One hand held up above your head for a second. Both hands up is part of some moves, so that does nothing.
export function handUp(now = () => performance.now()) {
  let t0 = 0, armed = true, last = 0;
  return lm => { // returns 0 to 1 while holding, and 2 once when it fires
    const t = now(); if (!lm || lm.face) { if (t - last > 400) { t0 = 0; } return 0; } const v = i => (lm[i].visibility || 0) > 0.5, nose = lm[0].y, sh = (lm[11].y + lm[12].y) / 2, hd = Math.max(0.02, sh - nose), up = i => v(i) && lm[i].y < nose - hd * 0.55, L = up(15), R = up(16), lo = i => !v(i) || lm[i].y > sh;
    const one = v(11) && v(12) && ((L && lo(16)) || (R && lo(15))); if (one) last = t; if (!one && t - last > 250) { t0 = 0; if (!L && !R) armed = true; return 0; } if (!armed) return 0; if (!t0) t0 = t; const p = (t - t0) / 1000; if (p >= 1) { armed = false; t0 = 0; return 2; } return Math.max(0.01, p);
  };
}
