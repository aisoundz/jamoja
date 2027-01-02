import * as E from './engine.js?v=20270103d';
import * as R from './rec.js?v=20270103d';
import { camera } from './cam.js?v=20270103d';
import { channel, rooms, battles, drills, auth, profiles, games, players, highlights, fires, posts, postFires, follows, comments, profileViews, notes, pushSubs, dms, blocks, rsvps, courts, live, nextUp, events, stories, books, ratings, storage, mode, ready } from './db.js?v=20270103d';
import { PRO_LINK } from './config.js?v=20270103d';
import { SND, COACH, songById, songUrl, slotFor, talking } from './sound.js?v=20270103d';
import { listen, canListen, handUp } from './vcmd.js?v=20270103d';
const LEVELS = ['Recreation', 'High school', 'College', 'Pro'];
const LV = { Recreation: 'REC', 'High school': 'HS', College: 'COLLEGE', Pro: 'PRO' };
const lvBadge = p => p && p.level ? `<span class="lv">${LV[p.level]}</span>` : '';
const avUrl = p => p && p.avatar ? storage.url(p.avatar) : '';
// A picture that fails on a weak connection retries twice, then hides itself so the tile shows a clean dark placeholder, never a broken "?" icon.
document.addEventListener('error', e => {
  const im = e.target; if (!(im instanceof HTMLImageElement) || im.src.startsWith('blob:') || im.src.startsWith('data:')) return;
  const n = +(im.dataset.retry || 0);
  if (n < 2) { im.dataset.retry = n + 1; const base = im.src.replace(/([?&])r=\d+$/, ''); setTimeout(() => { if (im.isConnected) im.src = base + (base.includes('?') ? '&' : '?') + 'r=' + (n + 1); }, 1200 * (n + 1)); }
  else { im.style.visibility = 'hidden'; im.classList.add('imgfail'); }
}, true);
window.addEventListener('online', () => document.querySelectorAll('img.imgfail').forEach(im => { im.classList.remove('imgfail'); im.style.visibility = ''; im.dataset.retry = 0; im.src = im.src.replace(/([?&])r=\d+$/, '') + (im.src.includes('?') ? '&' : '?') + 'r=9'; }));
const avatar = (p, px = 40) => avUrl(p) ? `<img class="avi" src="${esc(avUrl(p))}" alt="" style="width:${px}px;height:${px}px">` : `<span class="avi" style="width:${px}px;height:${px}px;font-size:${Math.round(px * 0.42)}px">${esc(ini(p && p.name))}</span>`;
const ago = t => { const s2 = (Date.now() - new Date(t)) / 1000; return s2 < 60 ? 'now' : s2 < 3600 ? Math.floor(s2 / 60) + 'm' : s2 < 86400 ? Math.floor(s2 / 3600) + 'h' : s2 < 604800 ? Math.floor(s2 / 86400) + 'd' : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
const ytId = u => { const m = /(?:youtu\.be\/|[?&]v=|\/(?:live|shorts|embed)\/)([A-Za-z0-9_-]{11})/.exec(u || ''); return m ? m[1] : null; };
const nl = t => esc(t).replace(/\n/g, '<br>');
// Shrink a photo to a JPEG (max side px) before upload.
async function toJpeg(file, max = 1440) {
  let img;
  try { img = await createImageBitmap(file); } catch (e) { img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read that photo. Try another one.')); i.src = URL.createObjectURL(file); }); }
  const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(b => b.arrayBuffer().then(a => r(new Uint8Array(a))), 'image/jpeg', 0.85));
}
const APP_V = '20270103d';
// Moving from biz.higherthan7.com/jamoja to jamoja.io: the old address hands over this phone's Jamoja settings
// (levels, program, rim spots, goals) in ?carry=. Logins don't move: people sign in once more.
try { const cq = new URLSearchParams(location.search).get('carry'); if (cq) { const o = JSON.parse(decodeURIComponent(escape(atob(cq)))); for (const k in o) if (/^jm\./.test(k) && typeof o[k] === 'string' && localStorage.getItem(k) == null) localStorage.setItem(k, o[k]); history.replaceState(null, '', location.pathname + location.hash); } } catch (e) { /* nothing to carry */ }
// If the phone kept an older copy of the page, reload once to get everything matching.
if (window.JM_V !== APP_V) { try { if (sessionStorage.getItem('jm.rl') !== APP_V) { sessionStorage.setItem('jm.rl', APP_V); location.replace(location.pathname + '?v=' + Date.now() + location.hash); } } catch (e) { /* private mode */ } }
const PLAYS = {
  Basketball: ['Bucket', 'Jumper', 'Three', 'Layup', 'Drive', 'And-one', 'Dunk', 'Putback', 'Rebound', 'Dime', 'Assist', 'Block', 'Steal', 'Ankle breaker', 'Game winner'],
  Soccer: ['Goal', 'Assist', 'Skill move', 'Nutmeg', 'Save', 'Tackle'],
  'Flag football': ['Touchdown', 'Catch', 'Pick', 'Big run', 'Flag pull'],
  Football: ['Touchdown', 'Catch', 'Pick', 'Big run', 'Sack', 'Big hit'],
  Volleyball: ['Kill', 'Ace', 'Block', 'Dig', 'Set'],
  Baseball: ['Home run', 'Hit', 'Strikeout', 'Diving catch', 'Double play'],
  Softball: ['Home run', 'Hit', 'Strikeout', 'Diving catch', 'Double play'],
  Track: ['Finish', 'Start', 'PR'],
  Tennis: ['Ace', 'Winner', 'Rally'],
  Training: ['Workout', 'PR', 'Conditioning', 'Agility', 'Mobility', 'Before and after'],
  Weightlifting: ['PR', 'Squat', 'Bench', 'Deadlift', 'Clean', 'Snatch', 'Overhead press'],
  CrossFit: ['WOD', 'PR', 'Muscle-up', 'Pull-ups', 'Box jumps', 'Burpees'],
  Running: ['PR', 'Long run', 'Sprint', 'Race finish', 'Trail run'],
  Boxing: ['Combo', 'Mitt work', 'Bag work', 'Sparring', 'Knockout'],
  Other: ['Big play'],
};
const playsFor = sp => [...(PLAYS[sp] || []), 'Big play'].filter((v, i, a) => a.indexOf(v) === i);
// Links opened inside Instagram, Facebook, TikTok, Snapchat or LinkedIn run in their own browser,
// where the camera, uploads and staying signed in often fail.
const UA = navigator.userAgent || '';
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Bytedance|Snapchat|LinkedInApp|Line\//i.test(UA);
const ANDROID = /Android/i.test(UA);
function inAppCard() {
  if (!IN_APP) return '';
  const url = location.href;
  const open = ANDROID ? `<a class="btn s" href="intent://${url.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end">Open in Chrome</a>` : '';
  return `<div class="card" style="border-color:var(--o)"><b>Open Jamoja in your browser</b><p class="mu" style="margin:4px 0 10px">You opened this inside another app, where filming, uploads and staying signed in can fail. ${ANDROID ? 'Tap below.' : 'Tap the ••• or share button at the top or bottom, then Open in Safari.'}</p><div class="row">${open}<button class="btn s g" type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText(location.href).then(()=>this.textContent='Link copied')">Copy link</button></div></div>`;
}
// Password reset links come back with tokens in the address.
let RECOVERY = /type=recovery/.test(location.hash);
const LINK_ERR = /error_description=([^&]+)/.exec(location.hash);
// Count a view once per clip per visit, after 2 seconds of play.
function countOne(id) { const k = 'jm.v.' + id; let seen = 0; try { seen = +localStorage.getItem(k) || 0; } catch (e) { /* private mode */ } if (Date.now() - seen < 864e5) return; try { localStorage.setItem(k, String(Date.now())); } catch (e) { /* private mode */ } highlights.view(id).catch(() => {}); }
function countViews(root) {
  root.querySelectorAll('video[data-hid]').forEach(v => {
    let t = null;
    v.addEventListener('play', () => { const id = v.dataset.hid, k = 'jm.v.' + id; let seen = 0; try { seen = +localStorage.getItem(k) || 0; } catch (e) { /* private mode */ } if (Date.now() - seen < 864e5) return; t = setTimeout(() => { try { localStorage.setItem(k, String(Date.now())); } catch (e) { /* private mode */ } highlights.view(id).catch(() => {}); }, 2000); });
    v.addEventListener('pause', () => clearTimeout(t));
  });
}
const views = n => n ? `${n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : n} view${n === 1 ? '' : 's'}` : '';
// Branded clip for sharing: JAMOJA tag plus the player's handle and the play.
function watermark(who, play) {
  const c = document.createElement('canvas'); const W = 360, H = 64; c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,0.62)'; x.beginPath(); (x.roundRect ? x.roundRect(0, 0, W, H, 14) : x.rect(0, 0, W, H)); x.fill();
  x.fillStyle = '#ff5a1f'; x.font = 'bold 24px Impact, Arial Black, sans-serif'; x.textBaseline = 'middle'; x.fillText('JAMOJA', 14, 22);
  x.fillStyle = '#fff'; x.font = '600 17px Inter, Arial, sans-serif';
  let line = [who, play].filter(Boolean).join(' · ').toUpperCase(); while (x.measureText(line).width > W - 28 && line.length > 4) line = line.slice(0, -2) + '…';
  x.fillText(line || 'EVERY GAME. SEEN.', 14, 46);
  return new Promise(r => c.toBlob(b => b.arrayBuffer().then(a => r(new Uint8Array(a))), 'image/png'));
}
// ---------- Burned into every highlight: the score (when it was kept while filming) and the clip mark.
// Free: the Jamoja mark. Pro: no mark, or the person's own logo. Sized for the 540px short side the engine cuts to.
const pngOf = c => new Promise(r => c.toBlob(b => b.arrayBuffer().then(a => r(new Uint8Array(a))), 'image/png'));
async function jmMark() { // the header logo: JAM, the orange play ball for the O, JA
  try { await document.fonts.load('40px "Bebas Neue"'); } catch (e) { /* fallback font */ }
  const c = document.createElement('canvas'), x = c.getContext('2d'), F = '36px "Bebas Neue", Impact, sans-serif', D = 27, G = 2;
  x.font = F; const w1 = Math.ceil(x.measureText('JAM').width), w2 = Math.ceil(x.measureText('JA').width);
  c.width = w1 + G + D + G + w2 + 4; c.height = 40; x.font = F; x.textBaseline = 'alphabetic';
  const base = 33, txt = (t, px) => { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillText(t, px + 1.5, base + 1.5); const g = x.createLinearGradient(0, 8, 0, base); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9c9ce'); x.fillStyle = g; x.fillText(t, px, base); };
  txt('JAM', 1); const cx = 1 + w1 + G + D / 2, cy = base - 13;
  x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.arc(cx + 1.5, cy + 1.5, D / 2, 0, 7); x.fill();
  x.fillStyle = '#ff5a1f'; x.beginPath(); x.arc(cx, cy, D / 2, 0, 7); x.fill();
  x.fillStyle = '#0a0a0b'; x.beginPath(); x.moveTo(cx - 3.5, cy - 6.5); x.lineTo(cx - 3.5, cy + 6.5); x.lineTo(cx + 7, cy); x.fill();
  txt('JA', 1 + w1 + G + D + G);
  return pngOf(c);
}
async function logoMark(path) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = storage.url(path); });
  const h = 40, w = Math.min(160, Math.round(img.width * h / img.height)) || h;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.globalAlpha = 0.9;
  const k = Math.min(w / img.width, h / img.height); x.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k);
  return pngOf(c);
}
async function scoreBug(sc, h, a, hi) {
  try { await document.fonts.load('30px "Bebas Neue"'); } catch (e) { /* fallback font */ }
  const c = document.createElement('canvas'), x = c.getContext('2d'), NF = '24px "Bebas Neue", Impact, sans-serif', SF = '32px "Bebas Neue", Impact, sans-serif';
  const cut = t => { t = String(t || '').toUpperCase(); x.font = NF; while (x.measureText(t).width > 130 && t.length > 3) t = t.slice(0, -1); return t; };
  const hn = cut(sc.home || 'HOME'), an = cut(sc.away || 'AWAY');
  const wd = (t, f) => { x.font = f; return x.measureText(t).width; };
  const W = Math.ceil(44 + wd(hn, NF) + 8 + wd(String(h), SF) + 26 + wd(an, NF) + 8 + wd(String(a), SF) + 14);
  c.width = W; c.height = 42;
  x.fillStyle = 'rgba(10,10,11,.88)'; x.beginPath(); (x.roundRect ? x.roundRect(0, 0, W, 42, 10) : x.rect(0, 0, W, 42)); x.fill();
  x.fillStyle = '#ff5a1f'; x.beginPath(); x.arc(20, 21, 10, 0, 7); x.fill(); x.fillStyle = '#0a0a0b'; x.beginPath(); x.moveTo(17, 15); x.lineTo(17, 27); x.lineTo(26, 21); x.fill();
  x.textBaseline = 'middle'; let px = 40;
  const team = (n, s, on) => { x.font = NF; x.fillStyle = '#d2d2d6'; x.fillText(n, px, 23); px += x.measureText(n).width + 8; x.font = SF; x.fillStyle = on ? '#ff5a1f' : '#fff'; x.fillText(String(s), px, 23); px += x.measureText(String(s)).width; };
  team(hn, h, hi === 'h'); x.fillStyle = '#46464c'; x.fillRect(px + 12, 10, 2, 22); px += 26; team(an, a, hi === 'a');
  return pngOf(c);
}
// Layers for one clip. clip = seconds [m.start, m.end] of a source; s.off places that source on the recording clock the score used.
let MARK = null;
async function clipLayers(s, m, score) {
  const L = [];
  const mode = MYP && MYP.plan === 'pro' ? MYP.clip_mark || 'jamoja' : 'jamoja';
  if (mode !== 'none') {
    let png = null;
    if (mode === 'logo' && MYP.brand_logo) { try { png = await logoMark(MYP.brand_logo); } catch (e) { console.warn('logo did not load, using the Jamoja mark', e); } }
    if (!png) { try { png = MARK || (MARK = await jmMark()); } catch (e) { /* no mark */ } }
    if (png) L.push({ png, x: 'main_w-overlay_w-12', y: 'main_h-overlay_h-12' });
  }
  if (score && Array.isArray(score.events) && s.off != null) {
    const a0 = s.off + m.start, a1 = s.off + m.end;
    let h = 0, a = 0; const evs = score.events.filter(e => e && typeof e.t === 'number').sort((p, q) => p.t - q.t);
    evs.filter(e => e.t < a0).forEach(e => { if (e.team === 'h') h = Math.max(0, h + e.pts); else a = Math.max(0, a + e.pts); });
    let from = 0, hi = null;
    for (const e of evs.filter(e => e.t >= a0 && e.t <= a1)) {
      const at = e.t - a0; L.push({ png: await scoreBug(score, h, a, hi), x: 12, y: 12, from, to: at }); from = at;
      if (e.team === 'h') h = Math.max(0, h + e.pts); else a = Math.max(0, a + e.pts); hi = e.team;
    }
    L.push({ png: await scoreBug(score, h, a, hi), x: 12, y: 12, from, to: m.end - m.start + 1 });
  }
  return L;
}
// Share the real thing: the video (or photo) itself goes into the message, with a line of context and the link.
// Getting the file ready takes a moment, so a small sheet shows progress, then a fresh tap sends it (iPhone only allows the share menu right after a tap).
let sharing = false;
async function shareMedia({ path, kind = 'video', who = '', play = '', text, link }) {
  if (sharing) return; sharing = true;
  const line = text || [who && play ? `${who}'s ${play.toLowerCase()} on Jamoja` : who ? `${who} on Jamoja` : 'Watch this on Jamoja'].join('');
  const linkOnly = async () => { if (navigator.share) await navigator.share({ title: 'Jamoja', text: line, url: link }).catch(() => {}); else { await navigator.clipboard.writeText(link).catch(() => {}); toast('Link copied.'); } };
  try {
    return await linkOnly(); // one tap: share the link right away (the preview picture comes from the share page)
    const type = kind === 'photo' ? 'image/jpeg' : 'video/mp4';
    const canFiles = path && navigator.canShare && navigator.canShare({ files: [new File([new Blob()], kind === 'photo' ? 'x.jpg' : 'x.mp4', { type })] });
    if (!canFiles) return await linkOnly();
    const sh = document.createElement('div'); sh.className = 'shs';
    sh.innerHTML = `<div class="shs-c"><b>Share</b><p class="mu shs-m"><span class="shs-sp"></span>Getting the ${kind === 'photo' ? 'photo' : 'clip'} ready…</p><button class="btn w" data-go disabled>Send ${kind === 'photo' ? 'photo' : 'video'}</button><button class="btn g w" data-link>Send link only</button><button class="btn g w" data-x>Cancel</button></div>`;
    document.body.append(sh);
    const done = () => sh.remove();
    let file = null;
    sh.addEventListener('click', async e => {
      if (e.target === sh || e.target.closest('[data-x]')) return done();
      if (e.target.closest('[data-link]')) { done(); return linkOnly(); }
      if (e.target.closest('[data-go]') && file) { done(); await navigator.share({ files: [file], text: `${line}. ${link}` }).catch(() => {}); }
    });
    const raw = /^(https?:)?\/\//.test(path) || path.startsWith('/') ? await (await fetch(path)).blob() : await storage.blob(path);
    if (!raw || raw.size < 1000) throw new Error('file not available');
    let out = raw;
    if (kind !== 'photo') { try { out = await E.brand(raw, await watermark(who, play)); } catch (e) { console.warn('brand failed, sharing original', e); } }
    file = new File([out], `jamoja-${(who || 'play').replace(/[^\w]+/g, '-')}.${kind === 'photo' ? 'jpg' : 'mp4'}`, { type });
    if (sh.isConnected) { sh.querySelector('.shs-m').textContent = 'Ready. It goes into the message with a link back to Jamoja.'; const go = sh.querySelector('[data-go]'); go.disabled = false; }
  } catch (err) { document.querySelectorAll('.shs').forEach(x => x.remove()); await linkOnly(); }
  finally { sharing = false; }
}
async function shareClip(h, who, link) { return shareMedia({ path: h.path, who, play: h.play_type || '', link }); }
function sharePost(x, link) {
  const who = x.user ? x.user.name : (MYP && x.user_id === MYP.id ? MYP.name : '');
  const cap = (x.body || '').replace(/\s+/g, ' ').trim(); const text = cap ? `${who ? who + ': ' : ''}${cap.length > 90 ? cap.slice(0, 88) + '…' : cap}` : (who ? `${who} on Jamoja` : 'Check this on Jamoja');
  if (x.kind === 'video' || x.kind === 'photo') return shareMedia({ path: x.media, kind: x.kind, who, text, link });
  if (navigator.share) return navigator.share({ title: 'Jamoja', text, url: link }).catch(() => {});
  navigator.clipboard.writeText(link).then(() => toast('Link copied.'), () => toast(link));
}

const V = document.getElementById('view'), TR = document.getElementById('tr');
const LOCAL = mode === 'local';
const track = (n, p) => events.log(n, p);
const camLog = where => p => track('cam_problem', { where, ...p, sa: STANDALONE() }); // so a dead camera shows up in the logs
const EMPTY_VID = 20000; // a recording smaller than this has no picture in it
window.jmTrack = track; // rec.js uses this
// Count shares wherever they happen.
if (navigator.share) { const _share = navigator.share.bind(navigator); navigator.share = d => { const r = (location.hash.split('?')[0].split('/')[1]) || 'home'; track(d && d.files ? 'share_clip' : r === 'p' ? 'share_post' : r === 'u' ? 'share_profile' : r === 'g' ? 'share_run' : 'share_link', { route: r }); return _share(d); }; }
// One "app_open" per phone per day (plus whether it runs from the Home Screen).
function trackOpen() { try { const k = 'jm.open', d = new Date().toDateString(); if (localStorage.getItem(k) === d + (ME ? ME.id : '')) return; localStorage.setItem(k, d + (ME ? ME.id : '')); } catch (e) { /* private mode */ } track('app_open', { standalone: !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches) || !!navigator.standalone }); }
let ME = null, MYP = null;
const POS = { Basketball: 'Point guard', Soccer: 'Striker', 'Flag football': 'Wide receiver', Volleyball: 'Outside hitter', Football: 'Linebacker', Baseball: 'Shortstop', Softball: 'Pitcher', Track: '100m and 200m', Tennis: 'Singles', Training: 'Strength and conditioning', Weightlifting: 'Powerlifting, 93kg', CrossFit: 'Rx', Running: '5K, 10K, marathon', Boxing: 'Welterweight', Other: '' };
const SPORTS = ['Basketball', 'Football', 'Soccer', 'Training', 'Weightlifting', 'CrossFit', 'Running', 'Baseball', 'Softball', 'Volleyball', 'Flag football', 'Track', 'Tennis', 'Boxing', 'Other'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mmss = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const ini = n => (n || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const shareBase = () => location.origin + location.pathname + location.search.replace(/[?&]mock=1/, '').replace(/^&/, '?');
let toastT;
function toast(m) { let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } t.textContent = m; clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3500); }
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const qs = () => new URLSearchParams((location.hash.split('?')[1]) || '');
let busy = false; // true while cutting highlights: warn before leaving
// Floating pill while highlights finish in the background: you can move between pages, just stay in Jamoja.
function hlPill(text, href) {
  let p = document.querySelector('.hlp');
  if (!text) { if (p) p.remove(); return; }
  if (!p) { p = document.createElement('a'); p.className = 'hlp'; document.body.appendChild(p); }
  p.innerHTML = (href ? '' : '<i></i>') + esc(text); p.href = href || 'javascript:void 0';
  p.onclick = href ? () => setTimeout(() => hlPill(''), 50) : null;
}
window.addEventListener('beforeunload', e => { if (busy) { e.preventDefault(); e.returnValue = ''; } });

async function refreshMe() { ME = await auth.user(); MYP = ME ? await profiles.byId(ME.id) : null; }
let BDG_T = null;
async function refreshBadge() {
  const b = document.getElementById('bdg'); if (!b || !ME || LOCAL) return;
  try { const [n, d] = await Promise.all([notes.unread(ME.id), dms.unread(ME.id).catch(() => 0)]); b.hidden = !d; b.textContent = d > 9 ? '9+' : d; const nd = document.getElementById('ndot'); if (nd) { nd.hidden = !n; nd.textContent = n > 99 ? '99+' : n; } document.title = (n + d ? `(${n + d}) ` : '') + 'Jamoja'; } catch (e) { /* offline */ }
}
function topbar() {
  clearInterval(BDG_T); if (ME && !LOCAL) { setTimeout(refreshBadge, 50); BDG_T = setInterval(refreshBadge, 60000); }
  TR.innerHTML = ME
    ? (MYP ? `<a class="bell" href="#/inbox" aria-label="Messages"><svg viewBox="0 0 24 24"><path d="M21.5 3.5 10.5 13.5M21.5 3.5l-7 18-4-8-8-4z"/></svg><span class="bdg" id="bdg" hidden></span></a><a href="#/people" aria-label="Find people" class="bell" style="display:flex"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/></svg></a>` : '')
    : LOCAL ? '' : `<a class="btn s g" href="#/login">Sign in</a>`;
  const nav = document.getElementById('nav'); if (!nav) return;
  const h = location.hash || '#/';
  nav.hidden = !(ME && MYP) || /^#\/(login|setup|dm\/)/.test(h);
  if (!nav.hidden) {
    const mine = h.startsWith('#/u/' + encodeURIComponent(MYP.handle)) || h.startsWith('#/u/' + MYP.handle) || h.startsWith('#/viewers') || h.startsWith('#/setup');
    const on = { feed: h === '#/' || h === '#' || h === '' || h.startsWith('#/p/'), train: /^#\/(drills|b\/|session|beat|boards|report|program|c\/)/.test(h), post: /^#\/(post|new)/.test(h), alerts: h.startsWith('#/alerts'), me: mine };
    const I = {
      feed: f => `<svg viewBox="0 0 24 24" class="${f ? 'fill' : ''}"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>`,
      train: f => `<svg viewBox="0 0 24 24" class="${f ? 'fill' : ''}"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12" class="pl"/></svg>`,
      post: f => `<svg viewBox="0 0 24 24" class="${f ? 'fill' : ''}"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M12 8v8M8 12h8" class="pl"/></svg>`,
      alerts: f => `<svg viewBox="0 0 24 24" class="${f ? 'fill' : ''}"><path d="M12 20.5s-8-4.6-8-10.4A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 8 2.5c0 5.8-8 10.4-8 10.4z"/></svg>`,
    };
    nav.innerHTML = `<a href="#/" class="${on.feed ? 'on' : ''}">${I.feed(on.feed)}<small>Home</small></a><a href="#/drills" class="${on.train ? 'on' : ''}">${I.train(on.train)}<small>Train</small></a><a href="#/post" class="plus ${on.post ? 'on' : ''}" aria-label="Post"><span>+</span></a><a href="#/alerts" class="${on.alerts ? 'on' : ''}">${I.alerts(on.alerts)}<i class="ndot" id="ndot" hidden></i><small>Activity</small></a><a href="#/u/${esc(MYP.handle)}" class="me ${on.me ? 'on' : ''}">${avatar(MYP, 28)}<small>Profile</small></a>`;
  }
}
function needLogin(next) { go(LOCAL ? '#/setup?next=' + encodeURIComponent(next || '#/') : '#/login?next=' + encodeURIComponent(next || location.hash)); }

let ROUTE_N = 0;
// Camera screens register a shutdown here, so leaving the page any way (back swipe, a notification) always turns the camera off.
const LIVE_OV = new Set();
async function route() {
  window.JM_BOOTED = 1;
  for (const f of [...LIVE_OV]) { try { f(); } catch (e) { /* already gone */ } } LIVE_OV.clear();
  window.scrollTo(0, 0);
  document.querySelectorAll('.rv:not(.rec-ov),.viewer,.sted,.stv,.shs,.crop').forEach(x => x.remove()); document.documentElement.style.overflow = ''; document.body.classList.remove('typing');
  const tok = ++ROUTE_N;
  const [path] = location.hash.slice(1).split('?');
  const parts = (path || '/').split('/').filter(Boolean);
  try {
    await ready;
    await refreshMe();
    if (LINK_ERR && !route.linkErr) { route.linkErr = 1; history.replaceState(null, '', location.pathname + location.search + '#/login?expired=1'); return route(); }
    if (RECOVERY) { RECOVERY = false; history.replaceState(null, '', location.pathname + location.search + '#/reset'); return route(); }
    if (/access_token=/.test(location.hash)) { history.replaceState(null, '', location.pathname + location.search + '#/'); return route(); }
    if (ME && !MYP && parts[0] !== 'setup' && parts[0] !== 'login' && parts[0] !== 'reset') return go('#/setup?next=' + encodeURIComponent(location.hash || '#/'));
    topbar(); trackOpen();
    if (parts[0] === 'stats') return await statsPage();
    if (!parts.length) return await home();
    if (parts[0] === 'login') { TR.innerHTML = ''; return LOCAL ? go('#/') : await login(); }
    if (parts[0] === 'setup') return setup();
    if (parts[0] === 'reset') return resetPage();
    if (parts[0] === 'new') return await newGame();
    if (parts[0] === 'post') return await composer();
    if (parts[0] === 'p' && parts[1]) return await postPage(parts[1]);
    if (parts[0] === 'g' && parts[1]) return await gamePage(parts[1]);
    if (parts[0] === 'u' && parts[1] && (parts[2] === 'followers' || parts[2] === 'following')) return await followPage(decodeURIComponent(parts[1]), parts[2]);
    if (parts[0] === 'u' && parts[1]) return await profilePage(decodeURIComponent(parts[1]));
    if (parts[0] === 'courts') return await findCourts();
    if (parts[0] === 'court' && parts[1]) return await courtPage(decodeURIComponent(parts[1]));
    if (parts[0] === 'drills') return await drillsPage();
    if (parts[0] === 'workouts') return await workoutsPage();
    if (parts[0] === 'songs') return songsPage();
    if (parts[0] === 'journey') return await journeyPage();
    if (parts[0] === 'workout' && parts[1]) return await workoutPage(parts[1]);
    if (parts[0] === 'report') return await reportPage();
    if (parts[0] === 'c' && parts[1]) return await challengePage(decodeURIComponent(parts[1]));
    if (parts[0] === 'boards') return await boardsPage();
    if (parts[0] === 'program') return await programPage();
    if (parts[0] === 'session') return sessionPage();
    if (parts[0] === 'beat') return await beatPage();
    if (parts[0] === 'b' && parts[1]) return await battlePage(parts[1]);
    if (parts[0] === 'vs' && parts[1]) return await liveRoom(parts[1]);
    if (parts[0] === 'people') return await peoplePage();
    if (parts[0] === 'viewers') return await viewersPage();
    if (parts[0] === 'alerts') return await alertsPage();
    if (parts[0] === 'inbox') return await inboxPage();
    if (parts[0] === 'dm' && parts[1]) return await dmPage(decodeURIComponent(parts[1]));
    V.innerHTML = `<h1>Not found</h1><a class="btn" href="#/">Go home</a>`;
  } catch (e) {
    console.error(e);
    if (tok !== ROUTE_N) return; // an old screen failed after you moved on: leave the current one alone
    V.innerHTML = `<h1>Something went wrong</h1><div class="err">${esc(e.message)}</div><a class="btn g" href="#/">Go home</a>`;
  }
}
window.addEventListener('hashchange', route);
auth.onChange(ev => { if (ev === 'PASSWORD_RECOVERY') { RECOVERY = false; go('#/reset'); return; } refreshMe().then(topbar); });

const gameList = list => `<div class="list">${list.map(g => `<a href="#/g/${g.id}"><span><b>${esc(g.title)}</b><br><span class="mu">${esc(g.sport)}${g.place ? ' · ' + esc(g.place) : ''}</span></span><span class="mu">${esc(g.starts_at ? whenLabel(g.starts_at) : g.played_on ? new Date(g.played_on + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '')}</span></a>`).join('')}</div>`;

// ---------------- Home: the social feed
let FEED_SPORT = '', FEED_TAB = 'all';
// A stream that stopped before its highlights were made (app closed, phone locked): offer to finish it on Home.
const lsDone = () => { try { return JSON.parse(localStorage.getItem('jm.lsdone') || '[]'); } catch (e) { return []; } };
const lsMarkDone = s => { try { const a = lsDone(); if (!a.includes(s)) a.push(s); localStorage.setItem('jm.lsdone', JSON.stringify(a.slice(-50))); } catch (e) { /* private mode */ } };
async function resumeStreams() {
  if (!ME || LOCAL) return;
  try {
    const done = lsDone(); const list = (await live.myRecent(ME.id)).filter(x => !done.includes(x.session));
    for (const x of list) {
      const hs = await highlights.list(x.game_id).catch(() => []);
      if (hs.some(h => h.created_at > x.last)) { lsMarkDone(x.session); continue; }
      const g = await games.get(x.game_id); if (!g || g.owner_id !== ME.id) continue;
      const box = document.getElementById('rsm'); if (!box || !location.hash.match(/^#?\/?$/)) return;
      const when = new Date(x.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      box.insertAdjacentHTML('beforeend', `<div class="card" style="border-color:var(--o)" data-rs="${esc(x.session)}"><b>Your stream from ${esc(g.title)} (${when})</b><p class="mu" style="margin:4px 0 10px">${x.marks} marked play${x.marks > 1 ? 's' : ''} are waiting. Turn them into highlights?</p><div class="row" style="gap:8px"><button class="btn s" data-rsgo>Make highlights</button><button class="btn s g" data-rsno>Not now</button></div></div>`);
      const c = box.querySelector(`[data-rs="${CSS.escape(x.session)}"]`);
      c.querySelector('[data-rsno]').onclick = () => { lsMarkDone(x.session); c.remove(); };
      c.querySelector('[data-rsgo]').onclick = e => { lsMarkDone(x.session); mkFromSession(g, x.session, e.target); };
    }
  } catch (e) { console.warn('resume streams', e); }
}

// ---------------- First-run walkthrough: four cards, shown once per device after sign-in. Replay from Edit profile.
const TOUR = [
  { img: '../media/ad/s_scan.jpg', h: 'Film your run', p: 'Prop up your phone and play. Jamoja finds the buckets and cuts your highlights.', b: 'Try it', go: () => go('#/new') },
  { img: '../media/ad/s_live.jpg', h: 'Go live', p: 'Stream the game with a scoreboard. Friends watch from anywhere.', b: 'Try it', go: () => { go('#/post'); setTimeout(() => quickLive(), 300); } },
  { img: '../media/ad/s_drills.jpg', h: 'Train like a game', p: 'Shooting and handles drills that keep score. Beat your best every day.', b: 'Try it', go: () => go('#/drills') },
  { img: '../media/ad/s_review.jpg', h: 'Get seen', p: 'Every highlight lands on your profile. That is your page to share.', b: 'See my profile', go: () => go('#/u/' + encodeURIComponent(MYP ? MYP.handle : '')) }
];
function showTour(force) {
  try { if (!force && localStorage.getItem('jm.tour')) return; localStorage.setItem('jm.tour', '1'); } catch (e) { if (!force) return; }
  if (document.querySelector('.jt')) return;
  const el = document.createElement('div'); el.className = 'jt'; let i = 0;
  const done = () => el.remove();
  const draw = () => {
    const c = TOUR[i], last = i === TOUR.length - 1;
    el.innerHTML = `<div class="jt-card"><button class="jt-x" aria-label="Skip">Skip</button><img class="jt-img" src="${c.img}" alt=""><div class="jt-dots">${TOUR.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><h2 class="jt-h">${c.h}</h2><p class="jt-p">${c.p}</p><div class="jt-btns"><button class="btn g jt-try">${c.b}</button><button class="btn jt-next">${last ? 'Done' : 'Next'}</button></div></div>`;
    el.querySelector('.jt-x').onclick = done;
    el.querySelector('.jt-next').onclick = () => { if (last) done(); else { i++; draw(); } };
    el.querySelector('.jt-try').onclick = () => { done(); c.go(); };
  };
  draw(); document.body.appendChild(el);
}
async function home() {
  setTimeout(resumeStreams, 900);
  if (MYP && !LOCAL) setTimeout(() => { if (location.hash === '' || location.hash === '#/') showTour(); }, 600);
  const parts = ME ? await R.savedParts() : [];
  const top = !ME
    ? `${inAppCard()}<section class="lh"><p class="lh-pill"><i></i>Free to start. Runs in your browser.</p><h1 class="lh-h">Every run.<br><span>On the record.</span></h1><p class="lh-p">Film your run and Jamoja cuts every bucket into a highlight. Then train with a coach that calls every rep, counts your shots and levels you up.</p>
      <div class="lh-cta"><a class="btn lh-b" href="#/login?mode=up">Start free</a><a class="btn g lh-b" href="#/login">Sign in</a></div>
      <div class="lh-ph"><video id="lhv" src="../media/ad/jamoja-17s.mp4" poster="../media/ad/p17.jpg" muted loop playsinline preload="none" aria-label="Jamoja finding plays in a full run"></video></div>
      <div class="lh-pr"><div><b>Auto</b><span>highlights, no editing</span></div><div><b>Hands-free</b><span>coach calls every rep</span></div><div><b>Daily</b><span>leaderboards by court</span></div></div></section>`
    : `${parts.length ? `<div class="card" id="savedrec" style="border-color:var(--o)"><b>Your recording is saved</b><br><span class="mu">${mmss(parts.reduce((x, p) => x + (p.dur || 0), 0))} of video on this phone${parts.reduce((x, p) => x + (p.marks || []).length, 0) ? `, ${parts.reduce((x, p) => x + (p.marks || []).length, 0)} plays marked` : ''}. Turn it into highlights, or delete it.</span><div class="row" style="margin-top:10px"><a class="btn s" href="#/new?auto=1">Make highlights</a><button class="btn s g" id="delrec">Delete</button></div></div>` : ''}
      ${(() => { try { return localStorage.getItem('jm.made'); } catch (e) { return null; } })() ? '' : `<a class="card hlcta" href="#/new"><span class="hlcta-ic">${ic('target')}</span><span><b>Make highlights from a game</b><br><span class="mu">Upload your run. Tap the rim. Get every bucket.</span></span></a>`}
      <a class="card compose" href="#/post">${avatar(MYP, 40)}<span class="mu">What's up, ${esc((MYP.name || '').split(' ')[0])}? Post a play, a workout, a run…</span><span class="cmp-ic">${ic('camera')}</span></a>`;
  V.innerHTML = `<div id="rsm"></div>${ME ? '' : top}<div id="strail"></div><div id="potw"></div><div id="ssc"></div><div id="dotd"></div>${ME ? top : ''}<div id="rail"></div>${ME ? `<div class="tabs" role="tablist"><button role="tab" data-tab="all" class="${FEED_TAB === 'all' ? 'on' : ''}">For You</button><button role="tab" data-tab="following" class="${FEED_TAB === 'following' ? 'on' : ''}">Following</button></div>` : ''}
    <div class="row sports" id="sp">${['All', ...SPORTS].map(x => `<button class="chip ${(x === 'All' ? '' : x) === FEED_SPORT ? 'on' : ''}" data-sp="${x === 'All' ? '' : esc(x)}">${esc(x)}</button>`).join('')}</div>
    <div id="feed"><p class="mu">Loading…</p></div>
    ${ME && !LOCAL ? '<div id="mine"></div>' : ''}<p class="foot">Jamoja${LOCAL ? ' · saved on this phone' : mode === 'mock' ? ' · test mode' : ''}. 18 and older during testing. <a href="../legal/">Privacy and Terms</a></p>`;
  const dr = V.querySelector('#delrec'); if (dr) dr.onclick = async () => { if (!confirmIn(dr)) return; await R.clearParts(parts.map(p => p.id)); V.querySelector('#savedrec').remove(); toast('Recording deleted.'); };
  V.querySelector('#sp').onclick = e => { const b = e.target.closest('[data-sp]'); if (!b) return; FEED_SPORT = b.dataset.sp; home(); };
  { const hv = V.querySelector('#lhv'); if (hv) playWhenSeen(hv, true); } storyRail(V.querySelector('#strail')); potw(V.querySelector('#potw')); if (ME) dotdCard(V.querySelector('#dotd')).catch(() => {});
  const railEl = V.querySelector('#rail');
  const fillRail = () => runsRail().then(h => { if (railEl.isConnected && railEl._h !== h) { railEl._h = h; railEl.innerHTML = h; } }).catch(() => {});
  fillRail(); clearInterval(window.RAIL_T); window.RAIL_T = setInterval(() => { if (railEl.isConnected) fillRail(); else clearInterval(window.RAIL_T); }, 20000);
  const tabsEl = V.querySelector('.tabs');
  if (ME && tabsEl && FEED_TAB === 'all' && !FEED_SPORT) {
    const extra = (await recapCard().catch(() => '')) + installCard();
    // The screen may have changed while the recap loaded: only add it if Home is still showing.
    if (extra && tabsEl.isConnected) { tabsEl.insertAdjacentHTML('beforebegin', extra); bindInstall(); }
  }
  const tabs = V.querySelector('.tabs'); if (tabs) tabs.onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; FEED_TAB = b.dataset.tab; home(); };
  await drawFeed();
  if (ME && !LOCAL) drawMine();
}
async function drawFeed() {
  const box = document.getElementById('feed');
  let fol = [];
  try { fol = ME ? await follows.ids(ME.id) : []; } catch (e) { fol = []; }
  const ids = ME && FEED_TAB === 'following' ? [...fol, ME.id] : null;
  let hl = [], ps = [];
  try { [hl, ps] = await Promise.all([highlights.feed(FEED_SPORT, 30, ids), posts.feed(FEED_SPORT, 30, ids)]); }
  catch (e) { console.error(e); box.innerHTML = `<div class="err">Could not load the feed. Pull down to refresh.</div>`; return; }
  // One game should not flood the feed: untagged, unedited clips from the same game collapse into one card. Claimed or hyped plays stand alone.
  const byGame = new Map(); hl = hl.filter(h => { if (h.player || h.raw_path) return true; const g = byGame.get(h.game_id); if (g) { g._more = (g._more || 0) + 1; return false; } byGame.set(h.game_id, h); return true; });
  const items = [...hl.map(h => ({ t: 'h', at: h.created_at, h })), ...ps.map(x => ({ t: 'p', at: x.created_at, x }))].sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 40);
  const pinned = !FEED_SPORT && FEED_TAB === 'all' && items.length < 3 ? `<article class="post pinned"><div class="pin">Pinned · Welcome to Jamoja</div><video src="../reel.mp4" poster="../poster.jpg" playsinline muted loop preload="metadata"></video><div class="meta"><b>Anis Taylor</b><span class="mu">Founder · Basketball · Anaheim. Built by an athlete, for athletes.</span><a class="mu" href="../profile/">See a full player profile</a></div></article>` : '';
  const empty = FEED_TAB === 'following' && !fol.length && !items.length;
  let sugg = '';
  if (ME && (empty || fol.length < 3)) {
    const people = (await follows.suggested(ME.id).catch(() => [])).filter(p => !fol.includes(p.id)).slice(0, 8);
    if (people.length) sugg = `<div class="card"><b>People to follow</b><div class="people">${people.map(p => `<div class="person"><a href="#/u/${esc(p.handle)}">${avatar(p, 56)}<b>${esc((p.name || '').split(' ')[0])}</b><span class="mu">${esc(p.sport || '')}</span></a><button class="btn s" data-follow="${p.id}">Follow</button></div>`).join('')}</div></div>`;
  }
  const invite = ME && FEED_TAB === 'following' && !fol.length && !sugg ? `<div class="card" style="border-color:var(--o)"><b>Bring your crew</b><p class="mu" style="margin:4px 0 10px">Follow the people you play with and their posts and plays land here. Send them the invite.</p><button class="btn s" id="inv">Invite friends</button></div>` : '';
  const filt = FEED_SPORT ? `<p class="mu" style="margin:0 0 10px">Showing ${esc(FEED_SPORT)} only. <a href="#" id="clr">Show all sports</a></p>` : '';
  box.innerHTML = filt + (empty && !invite ? `<div class="card"><b>Follow athletes to fill this tab.</b><p class="mu" style="margin:4px 0 0">Their posts and plays show up here.</p></div>` : '') + invite + sugg;
  const clr = box.querySelector('#clr'); if (clr) clr.onclick = e => { e.preventDefault(); FEED_SPORT = ''; home(); };
  const inv = box.querySelector('#inv'); if (inv) inv.onclick = () => { const url = shareBase() + '#/u/' + encodeURIComponent(MYP.handle); const text = `I'm on Jamoja, the new app for athletes. Follow me and post your plays: `; if (navigator.share) navigator.share({ title: 'Join me on Jamoja', text, url }).catch(() => {}); else navigator.clipboard.writeText(text + url).then(() => toast('Invite copied. Paste it in the group chat.'), () => toast(url)); };
  const list = document.createElement('div'); box.append(list);
  await renderItems(list, items, { empty: empty || invite || pinned ? '' : `<div class="card"><b>${FEED_SPORT ? 'No ' + esc(FEED_SPORT) + ' posts yet.' : 'Nothing here yet.'}</b><p class="mu" style="margin:4px 0 10px">Post something or film your next run.</p>${ME ? `<a class="btn s" href="#/post">Post</a>` : `<a class="btn s" href="#/login?mode=up">Create free account</a>`}</div>`, fol });
  if (pinned) box.insertAdjacentHTML('beforeend', pinned);
  box.querySelectorAll('.pin ~ video').forEach(v => playWhenSeen(v));
  bindFollow(box, fol);
}
// One feed video decodes at a time. iPhones run out of video decoders when every card holds a loaded <video>, and the extra cards paint black.
// Cards keep only their poster; the card in view gets its source, and a card that scrolls away gives it back.
function vOn(v) { if (!v.getAttribute('src') && v.dataset.src) { v.src = v.dataset.src; } v.play().catch(() => {}); }
function vOff(v) { v.pause(); if (v.dataset.src && v.getAttribute('src')) { v.removeAttribute('src'); v.load(); } }
// While the feed is moving nothing loads or unloads (that churn is what made iPhone scrolling stall).
// Once scrolling settles, only the most visible video plays; every other one goes back to its poster.
const VIS = new Map(); let VT = 0;
function vPick() { clearTimeout(VT); VT = setTimeout(() => { let best = null, br = 0.6; for (const [v, r] of VIS) { if (!v.isConnected) { VIS.delete(v); continue; } if (r >= br) { best = v; br = r; } } for (const v of VIS.keys()) if (v !== best) vOff(v); if (best) vOn(best); }, 220); }
const IO = 'IntersectionObserver' in window ? new IntersectionObserver(es => { es.forEach(en => VIS.set(en.target, en.isIntersecting ? en.intersectionRatio : 0)); vPick(); }, { threshold: [0, 0.3, 0.6, 0.8, 1] }) : null;
window.addEventListener('scroll', () => { if (VIS.size) vPick(); }, { passive: true });
function playWhenSeen(v, noTap) { if (v.getAttribute('src') && !v.dataset.src) { v.dataset.src = v.getAttribute('src'); v.removeAttribute('src'); v.preload = 'none'; v.load(); } if (IO) IO.observe(v); else vOn(v); if (noTap) return; v.onclick = () => { const art = v.closest('article'); const capEl = art && art.querySelector('.meta, .pb'); const src = v.dataset.src || v.currentSrc || v.src; openViewer({ video: src, poster: v.poster, hid: v.dataset.hid, start: v.getAttribute('src') ? v.currentTime : 0, cap: capEl ? capEl.innerHTML : '', ck: v.dataset.hid ? 'highlight' : art && art.dataset.pid ? 'post' : '', cid: v.dataset.hid || (art && art.dataset.pid) }); v.pause(); }; }
function bindFollow(root, fol) {
  if (root._fh) root.removeEventListener('click', root._fh);
  root.addEventListener('click', root._fh = async e => {
    const b = e.target.closest('[data-follow]'); if (!b) return;
    if (!ME) return needLogin(location.hash || '#/');
    const id = b.dataset.follow, on = !fol.includes(id);
    try {
      await follows.toggle(ME.id, id, on);
      if (on) fol.push(id); else fol.splice(fol.indexOf(id), 1);
      document.querySelectorAll(`[data-follow="${id}"]`).forEach(x => { x.textContent = on ? 'Following' : 'Follow'; x.classList.toggle('g', on); });
      toast(on ? 'Following. Their posts show up in your Following tab.' : 'Unfollowed.');
    } catch (err) { toast(err.message); }
  });
}
// Draw a mixed list of posts ({t:'p', x}) and highlights ({t:'h', h}).
async function renderItems(box, items, opt = {}) {
  const hs = items.filter(i => i.t === 'h').map(i => i.h), ps = items.filter(i => i.t === 'p').map(i => i.x);
  await storage.prep([...hs.flatMap(h => [h.path, h.poster]), ...ps.flatMap(x => [x.media, x.poster, x.user && x.user.avatar])].filter(Boolean));
  const [lit, plit, cch, ccp] = await Promise.all([
    fires.mine(ME && ME.id, hs.map(h => h.id)).catch(() => new Set()), postFires.mine(ME && ME.id, ps.map(x => x.id)).catch(() => new Set()),
    comments.counts('highlight', hs.map(h => h.id)).catch(() => ({})), comments.counts('post', ps.map(x => x.id)).catch(() => ({}))]);
  const fol = opt.fol || [];
  const folBtn = u => ME && u && u.id !== ME.id && !opt.noFollow ? `<button class="btn s ${fol.includes(u.id) ? 'g' : ''} fb" data-follow="${u.id}">${fol.includes(u.id) ? 'Following' : 'Follow'}</button>` : '';
  const who = h => h.player ? (h.player.user ? `<a href="#/u/${esc(h.player.user.handle)}">@${esc(h.player.user.handle)}</a>` : esc(h.player.label)) : '';
  const whoName = h => h.player ? (h.player.user ? '@' + h.player.user.handle : h.player.label) : '';
  const hCard = h => `<article class="post" data-id="${h.id}"><video data-hid="${h.id}" data-src="${esc(storage.url(h.path))}" poster="${esc(storage.url(h.poster))}" style="background-image:url('${esc(storage.url(h.poster))}')" playsinline muted loop preload="none"></video>
    <div class="side"><button class="fire ${lit.has(h.id) ? 'on' : ''}" data-fire="${h.id}" aria-label="Fire"><span>${ic('flame')}</span><b>${h.fire || ''}</b></button><button class="fire" data-cm="h:${h.id}" aria-label="Comments"><span>${ic('comment')}</span><b>${cch[h.id] || ''}</b></button><button class="fire" data-share="${h.id}" aria-label="Share"><span>${ic('share')}</span><b>Share</b></button><button class="fire" data-more="h:${h.id}" aria-label="More"><span>${ic('more')}</span><b></b></button></div>
    <div class="meta">${h.play_type ? `<span class="cap">${esc(h.play_type)}</span>` : ''}<b>${who(h) || (h.game.owner && MYP && h.game.owner.handle === MYP.handle ? `<a href="#/g/${h.game_id}">Tag who this is</a>` : 'Who is this?')}</b><a href="#/g/${h.game_id}">${esc(h.game.title)}</a><span class="mu">${esc(h.game.sport)}${h.game.place ? ' · 📍 ' + courtLink(h.game.place) : ''}${h.game.owner ? ` · filmed by <a href="#/u/${esc(h.game.owner.handle)}">@${esc(h.game.owner.handle)}</a>` : ''}${h.views ? ' · ' + views(h.views) : ''}</span>${!h.player ? `<a class="mu" href="#/g/${h.game_id}">In this play? Claim it</a>` : ''}${h._more ? `<a class="morepl" href="#/g/${h.game_id}">+${h._more} more from this game ›</a>` : ''}</div></article>`;
  const media = x => x.kind === 'photo' ? `<img class="pm" src="${esc(storage.url(x.media))}" alt="" loading="lazy" decoding="async">`
    : x.kind === 'video' ? `<video class="pm" data-pv="1" data-src="${esc(storage.url(x.media))}" poster="${esc(storage.url(x.poster))}" style="background-image:url('${esc(storage.url(x.poster))}')" playsinline muted loop preload="none"></video>`
    : x.kind === 'youtube' ? `<button class="yt" data-yt="${esc(x.youtube_id)}" aria-label="Play YouTube video"><img src="https://i.ytimg.com/vi/${esc(x.youtube_id)}/hqdefault.jpg" alt="" loading="lazy"><span>▶</span></button>` : '';
  const pCard = x => `<article class="card pst" data-pid="${x.id}"><div class="ph"><a href="#/u/${esc(x.user ? x.user.handle : '')}" class="pu">${avatar(x.user, 40)}<span><b>${esc(x.user ? x.user.name : '')}</b> ${lvBadge(x.user)}<br><span class="mu">@${esc(x.user ? x.user.handle : '')} · ${ago(x.created_at)}${x.sport ? ' · ' + esc(x.sport) : ''}</span></span></a>${folBtn(x.user)}</div>
    ${x.body ? `<p class="pb">${nl(x.body)}</p>` : ''}${media(x)}
    <div class="acts"><button class="fire ${plit.has(x.id) ? 'on' : ''}" data-pfire="${x.id}"><span>${ic('flame')}</span><b>${x.fire || ''}</b></button><button class="fire" data-cm="p:${x.id}"><span>${ic('comment')}</span><b>${ccp[x.id] || ''}</b></button><button class="fire" data-pshare="${x.id}"><span>${ic('share')}</span><b>Share</b></button><button class="fire" data-more="p:${x.id}"><span>${ic('more')}</span><b></b></button></div></article>`;
  box.innerHTML = items.length ? items.map(i => i.t === 'h' ? hCard(i.h) : pCard(i.x)).join('') : (opt.empty || '');
  box.querySelectorAll('.post video, video[data-pv]').forEach(playWhenSeen);
  countViews(box);
  box.onclick = async e => {
    const q = sel => e.target.closest(sel);
    const f = q('[data-fire]'), pf = q('[data-pfire]'), sh = q('[data-share]'), psh = q('[data-pshare]'), mo = q('[data-more]'), rp = q('[data-rep]'), cm = q('[data-cm]'), yt = q('[data-yt]'), del = q('[data-pdel]');
    const im = e.target.closest('img.pm'); if (im) { openViewer({ img: im.src }); return; }
    if (yt) { yt.outerHTML = `<iframe class="pm ytf" src="https://www.youtube-nocookie.com/embed/${esc(yt.dataset.yt)}?autoplay=1&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="YouTube video"></iframe>`; return; }
    if (f || pf) {
      if (!ME) return needLogin('#/');
      const el = f || pf, on = !el.classList.contains('on'), n = el.querySelector('b');
      el.classList.toggle('on', on); n.textContent = ((+n.textContent || 0) + (on ? 1 : -1)) || '';
      try { if (f) await fires.toggle(f.dataset.fire, ME.id, on); else await postFires.toggle(pf.dataset.pfire, ME.id, on); }
      catch (err) { el.classList.toggle('on', !on); n.textContent = ((+n.textContent || 0) + (on ? -1 : 1)) || ''; toast(err.message); }
      return;
    }
    if (sh) { const h = hs.find(x => x.id === sh.dataset.share); shareClip(h, whoName(h), shareBase() + '#/g/' + h.game_id).catch(err => toast(err.message)); return; }
    if (psh) { const url = shareBase() + '#/p/' + psh.dataset.pshare; const x = items.map(i => i.x).find(y => y && y.id === psh.dataset.pshare); if (x) sharePost(x, url); else if (navigator.share) navigator.share({ title: 'Jamoja', text: 'Check this on Jamoja.', url }).catch(() => {}); return; }
    if (mo) {
      const art = mo.closest('article'); const open = art.nextElementSibling && art.nextElementSibling.classList.contains('rep');
      box.querySelectorAll('.rep').forEach(x => x.remove()); if (open) return;
      const [kind, id] = mo.dataset.more.split(':');
      const mine = kind === 'p' && ME && (ps.find(x => x.id === id) || {}).user_id === ME.id;
      const px = ps.find(y => y.id === id);
      art.insertAdjacentHTML('afterend', mine ? `<div class="card rep"><div class="row">${px && px.kind === 'video' ? `<button class="btn s g" data-pcov="${id}">Change cover</button>` : ''}<button class="btn s g" data-pdel="${id}">Delete this post</button></div></div>`
        : `<div class="card rep"><b>Report this</b><p class="mu" style="margin:4px 0 10px">Two reports take it off the feed until we review it.</p><div class="row">${["I'm in it and want it removed", 'Inappropriate', 'Not real', 'Spam'].map(r => `<button class="btn s g" data-rep="${kind}:${id}" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div></div>`);
      return;
    }
    const pcov = q('[data-pcov]');
    if (pcov) { const x = ps.find(y => y.id === pcov.dataset.pcov); if (x) changeCover(x, () => { const pv = box.querySelector(`[data-pid="${x.id}"] video`); if (pv) pv.poster = storage.url(x.poster); pcov.closest('.rep').remove(); }); return; }
    if (del) { if (!confirmIn(del)) return; try { const x = ps.find(y => y.id === del.dataset.pdel); await posts.remove(x.id); if (x.media) await storage.remove([x.media, x.poster].filter(Boolean)); del.closest('.rep').previousElementSibling.remove(); del.closest('.rep').remove(); toast('Post deleted.'); } catch (err) { toast(err.message); } return; }
    if (rp) {
      if (!ME) return needLogin('#/');
      const [kind, id] = rp.dataset.rep.split(':');
      try { if (kind === 'h') await highlights.report(id, rp.dataset.r); else await posts.report(id, rp.dataset.r); rp.closest('.rep').innerHTML = `<b>Thanks. We got your report.</b>`; } catch (err) { toast(err.message); }
      return;
    }
    if (cm) { const art = cm.closest('article'); const [kind, id] = cm.dataset.cm.split(':'); openComments(art, kind === 'p' ? 'post' : 'highlight', id, cm.querySelector('b')); }
  };
}
// A text box that grows down as you type (up to ~6 lines) and shrinks back after sending.
function growBox(ta) { const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 150) + 'px'; }; ta.addEventListener('input', fit); ta.form && ta.form.addEventListener('submit', () => setTimeout(fit, 0)); fit(); }
// iPhone moves the page when the keyboard opens, which strands bars pinned to the bottom in the middle of the screen.
// Track the keyboard with visualViewport and keep those bars sitting right on top of it (and back at the bottom when it closes).
if (window.visualViewport) {
  const vv = window.visualViewport;
  let kbLast = -1; const kb = () => { const off = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)); if (off === kbLast) return; kbLast = off; document.documentElement.style.setProperty('--kb', off + 'px'); };
  vv.addEventListener('resize', kb, { passive: true }); vv.addEventListener('scroll', kb, { passive: true }); window.addEventListener('focusout', () => setTimeout(kb, 120)); kb();
}
// Hide the bottom menu while the keyboard is up, so it doesn't float over what you're typing.
document.addEventListener('focusin', e => { if (e.target.matches('input:not([type=checkbox]):not([type=range]):not([type=file]),textarea')) document.body.classList.add('typing'); });
document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!a || !a.matches('input,textarea')) document.body.classList.remove('typing'); }, 50));
// Comments list with likes. The most liked rise to the top (like TikTok), newest first after that.
async function drawComments(cl, kind, id) {
  const list = await comments.list(kind, id).catch(() => []);
  const lk = await comments.likes(list.map(c => c.id), ME && ME.id).catch(() => ({ counts: {}, mine: new Set() }));
  await storage.prep(list.map(c => c.user && c.user.avatar).filter(Boolean));
  const sorted = [...list].sort((a, b) => (lk.counts[b.id] || 0) - (lk.counts[a.id] || 0) || (a.created_at < b.created_at ? 1 : -1));
  cl.innerHTML = sorted.length ? sorted.map(c => { const n = lk.counts[c.id] || 0, on = lk.mine.has(c.id); return `<div class="cm1">${avatar(c.user, 30)}<div class="cmb"><a href="#/u/${esc(c.user ? c.user.handle : '')}"><b>${esc(c.user ? c.user.name : '')}</b></a> <span class="mu">${ago(c.created_at)}</span>${ME && c.user_id === ME.id ? ` <button class="lnkb" data-cdel="${c.id}">Delete</button>` : ''}<br>${nl(c.body)}</div><button class="clk ${on ? 'on' : ''}" data-clike="${c.id}" data-on="${on ? 1 : 0}" aria-label="Like comment">${on ? '❤️' : '🤍'}<span>${n || ''}</span></button></div>`; }).join('') : `<p class="mu">No comments yet. Say something.</p>`;
  return list;
}
async function commentClick(e, redraw) {
  const d = e.target.closest('[data-cdel]'); if (d) { try { await comments.remove(d.dataset.cdel); await redraw(); } catch (err) { toast(err.message); } return; }
  const l = e.target.closest('[data-clike]'); if (!l) return;
  if (!ME) return go('#/login?mode=up');
  const on = l.dataset.on !== '1'; l.dataset.on = on ? '1' : '0'; l.classList.toggle('on', on);
  const sp = l.querySelector('span'); const n = (+sp.textContent || 0) + (on ? 1 : -1); sp.textContent = n || ''; l.firstChild.textContent = on ? '❤️' : '🤍';
  try { await comments.like(l.dataset.clike, on); if (on) track('comment_like'); } catch (err) { toast(err.message); }
}
async function openComments(art, kind, id, countEl) {
  const nx = art.nextElementSibling;
  if (nx && nx.classList.contains('cmt')) { nx.remove(); return; }
  art.insertAdjacentHTML('afterend', `<div class="card cmt"><div class="cl"><p class="mu">Loading…</p></div>${ME ? `<form class="cf"><textarea class="t" rows="1" maxlength="500" placeholder="Add a comment" aria-label="Comment"></textarea><button class="btn s">Send</button></form>` : `<a class="btn s g" href="#/login">Sign in to comment</a>`}</div>`);
  const panel = art.nextElementSibling, cl = panel.querySelector('.cl');
  const draw = async () => {
    const list = await drawComments(cl, kind, id);
    if (countEl) countEl.textContent = list.length || '';
  };
  await draw();
  const cf = panel.querySelector('.cf');
  if (cf) { const ta = cf.querySelector('textarea'); growBox(ta); ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); cf.requestSubmit(); } }); }
  if (cf) cf.onsubmit = async e => { e.preventDefault(); const inp = cf.querySelector('textarea'); const v = inp.value.trim(); if (!v) return; inp.value = ''; try { await comments.add(kind, id, v); await draw(); } catch (err) { toast(err.message); } };
  panel.onclick = e => commentClick(e, draw);
}
async function postPage(id) {
  const x = await posts.get(id);
  if (!x) { V.innerHTML = `<h1>Post not found</h1><p class="mu">It may have been deleted.</p><a class="btn g" href="#/">Go home</a>`; return; }
  const fol = ME ? await follows.ids(ME.id).catch(() => []) : [];
  V.innerHTML = `<div id="one"></div>${ME ? '' : `<div class="card"><b>Athletes post here every day.</b><p class="mu" style="margin:4px 0 10px">Make a free account to follow, comment and post your own plays.</p><a class="btn s" href="#/login?mode=up">Create free account</a></div>`}`;
  const one = V.querySelector('#one');
  await renderItems(one, [{ t: 'p', x }], { fol }); bindFollow(V, fol);
  openComments(one.querySelector('article'), 'post', id, one.querySelector('[data-cm] b'));
}

// ---------------- People: everyone on Jamoja, followers and following lists
function personRow(p, fol) {
  const me = ME && ME.id === p.id, on = fol.includes(p.id);
  return `<div class="prow"><a href="#/u/${esc(p.handle)}">${avatar(p, 48)}<span><b>${esc(p.name)}</b> ${lvBadge(p)}<br><span class="mu">@${esc(p.handle)}${p.sport ? ' · ' + esc(p.sport) : ''}${p.city ? ' · ' + esc(p.city) : ''}</span></span></a>${ME && !me ? `<button class="btn s ${on ? 'g' : ''}" data-follow="${p.id}">${on ? 'Following' : 'Follow'}</button>` : ''}</div>`;
}
let PEOPLE_SPORT = '';
async function peoplePage() {
  const fol = ME ? await follows.ids(ME.id).catch(() => []) : [];
  V.innerHTML = `<h1>People</h1><p class="mu" style="margin-top:0">Everyone on Jamoja, newest first. Follow your crew.</p>
    <input class="t" id="pq" type="search" placeholder="Search name, @handle or city" autocapitalize="off" autocorrect="off" spellcheck="false">
    <div class="row sports" id="psp" style="margin-top:10px">${['All', ...SPORTS].map(x => `<button class="chip ${(x === 'All' ? '' : x) === PEOPLE_SPORT ? 'on' : ''}" data-sp="${x === 'All' ? '' : esc(x)}">${esc(x)}</button>`).join('')}</div>
    <div id="pl"><p class="mu">Loading…</p></div>${ME ? `<div class="card" style="margin-top:16px"><b>Bring your crew</b><p class="mu" style="margin:4px 0 10px">Send friends the invite link.</p><button class="btn s" id="inv2">Invite friends</button></div>` : ''}`;
  const pl = V.querySelector('#pl'), pq = V.querySelector('#pq');
  let t = null;
  const load = async () => {
    const list = await follows.people(pq.value, PEOPLE_SPORT).catch(err => { pl.innerHTML = `<div class="err">${esc(err.message)}</div>`; return null; });
    if (!list) return;
    await storage.prep(list.map(p => p.avatar).filter(Boolean));
    pl.innerHTML = list.length ? `<p class="mu">${list.length} ${list.length === 1 ? 'athlete' : 'athletes'}</p>` + list.map(p => personRow(p, fol)).join('') : `<p class="mu">No one found.</p>`;
  };
  pq.oninput = () => { clearTimeout(t); t = setTimeout(load, 250); };
  V.querySelector('#psp').onclick = e => { const b = e.target.closest('[data-sp]'); if (!b) return; PEOPLE_SPORT = b.dataset.sp; V.querySelectorAll('#psp .chip').forEach(x => x.classList.toggle('on', x === b)); load(); };
  const inv = V.querySelector('#inv2'); if (inv) inv.onclick = () => { const url = 'https://jamoja.io/join/'; const text = `I'm on Jamoja, the new app for athletes. Join and follow me: `; if (navigator.share) navigator.share({ title: 'Join me on Jamoja', text, url }).catch(() => {}); else navigator.clipboard.writeText(text + url).then(() => toast('Invite copied.'), () => toast(url)); };
  bindFollow(V, fol);
  await load();
}
async function followPage(handle, dir) {
  const p = await profiles.byHandle(handle);
  if (!p) { V.innerHTML = `<h1>Player not found</h1>`; return; }
  const [list, fol] = await Promise.all([follows.list(p.id, dir), ME ? follows.ids(ME.id).catch(() => []) : []]);
  await storage.prep(list.map(x => x.avatar).filter(Boolean));
  V.innerHTML = `<a class="mu" href="#/u/${esc(p.handle)}">← ${esc(p.name)}</a><h1>${dir === 'followers' ? 'Followers' : 'Following'}</h1>
    <div class="tabs"><a href="#/u/${esc(p.handle)}/followers" class="${dir === 'followers' ? 'on' : ''}">Followers</a><a href="#/u/${esc(p.handle)}/following" class="${dir === 'following' ? 'on' : ''}">Following</a></div>
    ${list.length ? list.map(x => personRow(x, fol)).join('') : `<p class="mu">${dir === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'} <a href="#/people">Find people</a></p>`}`;
  bindFollow(V, fol);
}

async function viewersPage() {
  if (!ME) return needLogin('#/viewers');
  const list = await profileViews.list(ME.id);
  const seen = list.filter(v => v.viewer), anon = list.length - seen.length;
  const people = []; const at = {};
  for (const v of seen) { if (!at[v.viewer_id]) { at[v.viewer_id] = { ...v, n: 0 }; people.push(at[v.viewer_id]); } at[v.viewer_id].n++; }
  await storage.prep(people.map(v => v.viewer.avatar).filter(Boolean));
  const fol = await follows.ids(ME.id).catch(() => []);
  V.innerHTML = `<a class="mu" href="#/u/${esc(MYP.handle)}">← Your profile</a><h1>Who viewed your profile</h1>
    <div class="row stats"><div><b>${list.length}</b><span>Views, 30 days</span></div><div><b>${people.length}</b><span>Members</span></div><div><b>${anon}</b><span>Not signed in</span></div></div>
    <div style="margin-top:12px">${people.length ? people.map(v => personRow(v.viewer, fol).replace('</span></span></a>', ` · viewed ${ago(v.viewed_at)}${v.n > 1 ? ` · ${v.n} days` : ''}</span></span></a>`)).join('') : `<p class="mu">No members have viewed your profile yet. Post, film a run and share your profile link to get seen.</p>`}</div>
    ${anon ? `<p class="mu">${anon} visit${anon === 1 ? '' : 's'} from people who were not signed in. They are counted but we can't show who.</p>` : ''}
    <p class="foot">When you're signed in and view someone's profile, they can see it was you.</p>`;
  bindFollow(V, fol);
}

// ---------------- Notifications
// Line icons (24px grid, stroke = currentColor), so the UI does not depend on emoji.
const IC = {
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  h2h: '<path d="M6 9.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2zM18 9.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2zM2 20.5c0-4.6 1.7-8 4.6-8.6M22 20.5c0-4.6-1.7-8-4.6-8.6M13.4 6.5 11 12h3l-2.4 5.5"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  cam: '<rect x="2.5" y="6.5" width="13" height="11" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',
  camera: '<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.4"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  comment: '<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.6L3.5 20.5l1-4.4A8.5 8.5 0 1 1 20.5 12z"/>',
  share: '<path d="M12 3.5v12M7.5 8 12 3.5 16.5 8M5 13v6.5h14V13"/>',
  more: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>',
  flame: '<path d="M12 21.5c-4.1 0-7-2.8-7-6.6 0-3.3 2.2-5.3 3.6-7.2.5 1.7 1.4 2.9 2.6 3.4-.3-3.5 1.3-6.6 4.3-8.6-.2 2.7.9 4.6 2.5 6.4 1.3 1.5 2 3.4 2 5.6 0 4-3 7-8 7z"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const NOTE_TEXT = {
  clike: () => 'liked your comment',
  rate: n => `rated your ${n.highlight && n.highlight.play_type ? n.highlight.play_type.toLowerCase() : 'play'} 🔥`,
  follow: () => 'started following you',
  fire_post: () => 'gave your post 🔥',
  fire_play: n => `gave ${n.highlight && n.highlight.play_type ? 'your ' + n.highlight.play_type.toLowerCase() : 'your play'} 🔥`,
  comment: n => n.post_id ? 'commented on your post' : 'commented on your play',
  tagged: n => `tagged you in a play${n.game ? ' from ' + n.game.title : ''}`,
  claimed: n => `claimed their plays${n.game ? ' in ' + n.game.title : ''}`,
  view: () => 'viewed your profile',
  rsvp: n => `is in for ${n.game ? n.game.title : 'your run'}`,
  live: n => `went live 🔴 at ${n.game ? n.game.title : 'a run'}. Tap to watch`,
  battle: () => 'challenged you head to head. Tap to shoot',
  battle_done: () => 'answered your head to head. See who won',
  h2h_live: () => 'invited you to a live head to head. Tap to join',
};
const noteLink = n => n.room_id ? `#/vs/${n.room_id}` : n.battle_id ? `#/b/${n.battle_id}` : n.type === 'follow' || n.type === 'view' ? `#/u/${n.actor ? n.actor.handle : ''}` : n.post_id ? `#/p/${n.post_id}` : n.game_id ? `#/g/${n.game_id}` : '#/';
async function alertsPage() {
  if (!ME) return needLogin('#/alerts');
  const list = await notes.list(ME.id).catch(err => { V.innerHTML = `<div class="err">${esc(err.message)}</div>`; return null; });
  if (!list) return;
  await storage.prep(list.map(n => n.actor && n.actor.avatar).filter(Boolean));
  V.innerHTML = `<h1>Activity</h1>${installCard('activity')}${list.length ? list.map(n => `<a class="nrow ${n.read_at ? '' : 'new'}" href="${noteLink(n)}">${avatar(n.actor, 44)}<span><b>${esc(n.actor ? n.actor.name : 'Someone')}</b> ${esc((NOTE_TEXT[n.type] || (() => ''))(n))}<br><span class="mu">${ago(n.created_at)}</span></span></a>`).join('')
    : `<div class="empty"><span class="empty-i">${ic('flame')}</span><b>Nothing here yet</b><p class="mu">Fire, comments, follows and profile views show up here.</p><a class="btn" href="#/people">Find your crew</a></div>`}`;
  bindInstall();
  if (list.some(n => !n.read_at)) { await notes.readAll(ME.id).catch(() => {}); refreshBadge(); }
}
// Weekly recap card for the feed
async function recapCard() {
  if (!ME || LOCAL) return '';
  const c = await notes.week(ME.id).catch(() => ({}));
  const fire = (c.fire_post || 0) + (c.fire_play || 0), items = [[c.view || 0, 'profile views', '#/viewers'], [c.follow || 0, 'new followers', `#/u/${MYP.handle}/followers`], [fire, '🔥 on your posts', `#/u/${MYP.handle}`], [c.comment || 0, 'comments', '#/alerts']];
  if (!items.some(i => i[0])) return '';
  return `<div class="card recap"><b>Your week on Jamoja</b><div class="rgrid">${items.map(([n, l, h]) => `<a href="${h}"><b>${n}</b><span>${l}</span></a>`).join('')}</div></div>`;
}
// Add to Home Screen: needed for notifications on iPhone and feels like an app.
let DEFER_PROMPT = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); DEFER_PROMPT = e; });
const STANDALONE = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// Push: only offered where the phone can actually receive it (on iPhone, after Add to Home Screen).
const PUSH_OK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function pushCard() {
  if (!ME || LOCAL || !PUSH_OK() || Notification.permission === 'denied') return '';
  if (Notification.permission === 'granted') { ensurePush(false); return ''; }
  return `<div class="card inst" style="border-color:var(--o)"><b>Turn on notifications</b><p class="mu" style="margin:4px 0 10px">Know when someone follows you, 🔥 your plays, comments or tags you in a game. Nothing between 11 PM and 8 AM.</p><button class="btn s" id="pushon">Turn on notifications</button></div>`;
}
async function ensurePush(ask) {
  try {
    if (ask) { const p = await Notification.requestPermission(); if (p !== 'granted') { toast('Notifications are off. You can turn them on later in your phone settings.'); return false; } }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) { const key = await pushSubs.publicKey(); const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4)); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) }); }
    await pushSubs.save(sub);
    return true;
  } catch (e) { console.error(e); if (ask) toast('Could not turn on notifications: ' + e.message); return false; }
}
function bindPush() { const b = document.getElementById('pushon'); if (b) b.onclick = async () => { b.disabled = true; b.textContent = 'Turning on…'; if (await ensurePush(true)) { b.closest('.inst').innerHTML = '<b>Notifications are on 🔔</b>'; toast('Notifications are on.'); } else { b.disabled = false; b.textContent = 'Turn on notifications'; } }; }
function installCard(where) {
  if (STANDALONE() || IN_APP) return pushCard();
  // Ask to add to Home Screen only after the first highlights are made, and only on Home (not twice).
  try { if (where === 'activity' || !localStorage.getItem('jm.made')) return ''; } catch (e) { return ''; }
  if (PUSH_OK() && !/iPhone|iPad|iPod/i.test(UA)) { const pc = pushCard(); if (pc) return pc; }
  try { if (localStorage.getItem('jm.inst.x')) return ''; } catch (e) { /* private */ }
  const ios = /iPhone|iPad|iPod/i.test(UA);
  return `<div class="card inst"><button class="lnkb x" id="instx" aria-label="Dismiss">✕</button><b>Add Jamoja to your Home Screen</b><p class="mu" style="margin:4px 0 ${ios ? 0 : 10}px">${ios ? 'Opens like an app and lets Jamoja notify you. In Safari tap the Share button <svg class="shr" viewBox="0 0 24 24" aria-label="Share"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/></svg> (the square with the arrow, at the bottom of Safari), then <b>Add to Home Screen</b>.' : 'Opens like an app and lets Jamoja notify you.'}</p>${ios ? '' : `<button class="btn s" id="inst">Add to Home Screen</button>`}</div>`;
}
function bindInstall() {
  bindPush();
  const x = document.getElementById('instx'); if (x) x.onclick = () => { try { localStorage.setItem('jm.inst.x', '1'); } catch (e) { /* private */ } x.closest('.inst').remove(); };
  const b = document.getElementById('inst'); if (b) b.onclick = async () => { if (DEFER_PROMPT) { DEFER_PROMPT.prompt(); DEFER_PROMPT = null; } else toast('Open your browser menu (⋮) and tap Add to Home screen.'); };
}

// ---------------- Direct messages
let DM_T = null;
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/dm/')) { clearInterval(DM_T); DM_T = null; } });
async function inboxPage() {
  if (!ME) return needLogin('#/inbox');
  const list = await dms.inbox().catch(err => { V.innerHTML = `<div class="err">${esc(err.message)}</div>`; return null; });
  if (!list) return;
  await storage.prep(list.map(r => r.other.avatar).filter(Boolean));
  V.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><h1 style="margin:0">Messages</h1><button class="btn s" id="newdm">New message</button></div>
    <div id="pick" hidden style="margin-top:12px"><input class="t" id="dq" type="search" placeholder="Search name or @handle" autocapitalize="off" autocorrect="off" spellcheck="false"><div id="dres"></div></div>
    <div style="margin-top:10px">${list.length ? list.map(r => `<a class="nrow ${r.unread ? 'new' : ''}" href="#/dm/${encodeURIComponent(r.other.handle)}">${avatar(r.other, 52)}<span style="flex:1;min-width:0"><b>${esc(r.other.name)}</b><br><span class="mu dmprev">${r.last_from_me ? 'You: ' : ''}${esc(r.last_body)}</span></span><span class="mu" style="font-size:12px;text-align:right">${ago(r.last_at)}${r.unread ? `<br><i class="udot"></i>` : ''}</span></a>`).join('')
      : `<p class="mu">No messages yet. Tap <b>New message</b>, or open someone's profile and tap <b>Message</b>.</p>`}</div>`;
  const pick = V.querySelector('#pick'), dq = V.querySelector('#dq'), dres = V.querySelector('#dres'); let t = null;
  V.querySelector('#newdm').onclick = () => { pick.hidden = !pick.hidden; if (!pick.hidden) dq.focus(); };
  dq.oninput = () => { clearTimeout(t); t = setTimeout(async () => { const ps = (await follows.people(dq.value).catch(() => [])).filter(p => p.id !== ME.id).slice(0, 12); await storage.prep(ps.map(p => p.avatar).filter(Boolean)); dres.innerHTML = ps.map(p => `<a class="nrow" href="#/dm/${encodeURIComponent(p.handle)}">${avatar(p, 40)}<span><b>${esc(p.name)}</b><br><span class="mu">@${esc(p.handle)}</span></span></a>`).join('') || '<p class="mu">No one found.</p>'; }, 250); };
}
async function dmPage(handle) {
  if (!ME) return needLogin('#/dm/' + encodeURIComponent(handle));
  const other = await profiles.byHandle(handle);
  if (!other) { V.innerHTML = `<h1>Not found</h1><a href="#/inbox">Back to messages</a>`; return; }
  if (other.id === ME.id) return go('#/inbox');
  await storage.prep([other.avatar].filter(Boolean));
  let blocked = await blocks.has(ME.id, other.id).catch(() => false);
  V.innerHTML = `<div class="dmh"><a href="#/inbox" class="dmb" aria-label="Back">‹</a><a href="#/u/${esc(other.handle)}" class="dmu">${avatar(other, 36)}<span><b>${esc(other.name)}</b><br><span class="mu" style="font-size:12px">@${esc(other.handle)}</span></span></a><button class="lnkb" id="dmm" aria-label="Options">⋯</button></div>
    <div id="dmopt" class="card" hidden></div>
    <div id="msgs" class="msgs"><p class="mu">Loading…</p></div>
    <form class="dmf" id="dmf"><textarea class="t" id="dmi" rows="1" maxlength="2000" placeholder="Message…" autocomplete="off" aria-label="Message"></textarea><button class="btn s">Send</button></form>`;
  V.querySelector('#dmi').addEventListener('focus', () => setTimeout(() => window.scrollTo(0, document.documentElement.scrollHeight), 350));
  const box = V.querySelector('#msgs'); let last = null, first = true; // null so an empty chat still draws
  const draw = async () => {
    const list = await dms.thread(ME.id, other.id).catch(() => null); if (!list) return;
    const sig = list.map(m => m.id + (m.read_at ? 1 : 0)).join(); if (sig === last) return; last = sig;
    const atBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 80;
    box.innerHTML = list.length ? list.map((m, i) => { const mine = m.sender_id === ME.id, prev = list[i - 1]; const gap = !prev || new Date(m.created_at) - new Date(prev.created_at) > 3600e3; return `${gap ? `<div class="dmt">${new Date(m.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</div>` : ''}<div class="bub ${mine ? 'me' : ''}">${nl(m.body)}</div>`; }).join('') + (list.length && list[list.length - 1].sender_id === ME.id && list[list.length - 1].read_at ? '<div class="seen">Seen</div>' : '')
      : `<div class="dmempty">${avatar(other, 72)}<b>${esc(other.name)}</b><span class="mu">Say what's up. Set up a run, talk about the game.</span></div>`;
    if (atBottom || first) window.scrollTo(0, document.body.scrollHeight); first = false;
    if (list.some(m => m.recipient_id === ME.id && !m.read_at)) { await dms.markRead(ME.id, other.id).catch(() => {}); refreshBadge(); }
  };
  await draw();
  clearInterval(DM_T); DM_T = setInterval(draw, 4000);
  const f = V.querySelector('#dmf'), inp = V.querySelector('#dmi');
  // The box grows as you type (up to about 6 lines), so you can see the whole message.
  const fit = () => { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 150) + 'px'; };
  inp.addEventListener('input', fit);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); f.requestSubmit(); } });
  f.onsubmit = async e => {
    e.preventDefault(); const v = inp.value.trim(); if (!v) return;
    inp.value = ''; fit(); try { await dms.send(other.id, v); last = ''; await draw(); window.scrollTo(0, document.body.scrollHeight); } catch (err) { inp.value = v; toast(err.message); }
  };
  const opt = V.querySelector('#dmopt');
  const drawOpt = () => { opt.innerHTML = `<button class="btn s g" id="blk">${blocked ? 'Unblock' : 'Block'} ${esc(other.name.split(' ')[0])}</button><p class="mu" style="margin:8px 0 0;font-size:13px">Blocked people can't message you. They aren't told.</p>`; opt.querySelector('#blk').onclick = async () => { try { blocked = !blocked; await blocks.set(ME.id, other.id, blocked); toast(blocked ? 'Blocked.' : 'Unblocked.'); drawOpt(); } catch (err) { toast(err.message); } }; };
  V.querySelector('#dmm').onclick = () => { opt.hidden = !opt.hidden; if (!opt.hidden) drawOpt(); };
}

// Full-screen viewer for a video or photo. Closes with ✕, the back button, or a swipe down.
function openViewer(o) {
  const ov = document.createElement('div'); ov.className = 'viewer';
  ov.innerHTML = `<button class="rx" aria-label="Close">✕</button>${o.video ? `<video ${o.hid ? `data-hid="${esc(o.hid)}"` : ''} src="${esc(o.video)}" poster="${esc(o.poster || '')}" playsinline autoplay loop controls></video>` : `<img src="${esc(o.img)}" alt="">`}${o.cap ? `<div class="vcap">${o.cap}</div>` : ''}`;
  document.body.append(ov); document.documentElement.style.overflow = 'hidden';
  const v = ov.querySelector('video'); if (v) { if (o.start) v.currentTime = o.start; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); countViews(ov); }
  history.pushState({ viewer: 1 }, '', location.href);
  let closed = false;
  const shut = (fromPop) => { if (closed) return; closed = true; if (v) v.pause(); ov.remove(); document.documentElement.style.overflow = ''; window.removeEventListener('popstate', onPop); if (!fromPop) history.back(); };
  const onPop = () => shut(true);
  window.addEventListener('popstate', onPop);
  ov.querySelector('.rx').onclick = () => shut(false);
  viewerSocial(ov, o, v);
  ov.querySelectorAll('.vcap a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const h = a.getAttribute('href'); shut(false); setTimeout(() => { location.hash = h; }, 50); }));
  let y0 = null; ov.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true }); ov.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 120) shut(false); y0 = null; }, { passive: true });
}

// TikTok-style: comments slide up over the video while it keeps playing; plays can be rated 1-10.
function viewerSocial(ov, o, v) {
  const ck = o.ck || (o.hid ? 'highlight' : ''), cid = o.cid || o.hid; if (!ck || !cid) return;
  ov.insertAdjacentHTML('beforeend', `<div class="vrail">${o.hid ? `<button class="vbtn" data-rate><span>${ic('flame')}</span><b class="vrt">Rate</b></button>` : ''}<button class="vbtn" data-cms><span>${ic('comment')}</span><b class="vcn">·</b></button><button class="vbtn" data-vshare aria-label="Share"><span>${ic('share')}</span><b>Share</b></button></div>
    <div class="vrate" hidden><p>How good was that play?</p><div>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button data-sc="${n}">${n}</button>`).join('')}</div></div>
    <div class="vsheet" hidden><div class="vsh"><i></i><b>Comments</b><button data-csx aria-label="Close comments">✕</button></div><div class="cl"></div>${ME ? `<form class="cf"><textarea class="t" rows="1" maxlength="500" placeholder="Add a comment…" aria-label="Comment"></textarea><button class="btn">Send</button></form>` : `<a class="btn w" href="#/login?mode=up">Sign up free to comment</a>`}</div>`);
  const sheet = ov.querySelector('.vsheet'), cl = sheet.querySelector('.cl'), vcn = ov.querySelector('.vcn');
  comments.counts(ck, [cid]).then(m => { vcn.textContent = m[cid] || 0; }).catch(() => {});
  const draw = async () => { const l = await drawComments(cl, ck, cid); vcn.textContent = l.length; };
  const openSheet = async () => { sheet.hidden = false; ov.classList.add('withc'); if (v) v.play().catch(() => {}); track('comments_open', { where: 'viewer' }); await draw(); };
  const closeSheet = () => { sheet.hidden = true; ov.classList.remove('withc'); };
  const rate = ov.querySelector('.vrate'), vrt = ov.querySelector('.vrt');
  const showRating = r => { if (!vrt) return; vrt.textContent = r.n ? r.avg.toFixed(1) : 'Rate'; rate.querySelectorAll('[data-sc]').forEach(b => b.classList.toggle('on', +b.dataset.sc === r.mine)); };
  if (o.hid) ratings.get(o.hid, ME && ME.id).then(showRating).catch(() => {});
  ov.addEventListener('click', async e => {
    if (e.target.closest('[data-cms]')) return sheet.hidden ? openSheet() : closeSheet();
    if (e.target.closest('[data-csx]')) return closeSheet();
    if (e.target.closest('[data-vshare]')) {
      let url = shareBase() + '#/p/' + cid;
      if (ck === 'highlight') { const gid = await highlights.gameOf(cid).catch(() => null); url = shareBase() + (gid ? '#/g/' + gid : '#/'); }
      if (v) v.pause();
      if (o.post) return sharePost(o.post, url);
      if (o.video) return shareMedia({ path: o.video, text: ck === 'highlight' ? 'Watch the play on Jamoja' : 'Check this on Jamoja', link: url });
      if (o.img) return shareMedia({ path: o.img, kind: 'photo', text: 'Check this on Jamoja', link: url });
      if (navigator.share) navigator.share({ title: 'Jamoja', text: 'Check this on Jamoja.', url }).catch(() => {});
      else { navigator.clipboard.writeText(url).then(() => toast('Link copied.')).catch(() => toast(url)); }
      return;
    }
    if (e.target.closest('[data-rate]')) { if (!ME) return go('#/login?mode=up'); rate.hidden = !rate.hidden; return; }
    const sc = e.target.closest('[data-sc]');
    if (sc) { try { await ratings.set(o.hid, +sc.dataset.sc); track('play_rate', { s: +sc.dataset.sc }); const r = await ratings.get(o.hid, ME.id); showRating(r); toast(`You rated it ${sc.dataset.sc}. Average ${r.avg.toFixed(1)} from ${r.n}.`); setTimeout(() => { rate.hidden = true; }, 500); } catch (err) { toast(err.message); } return; }
    if (e.target.closest('.vsheet')) commentClick(e, draw);
  });
  const cf = sheet.querySelector('.cf');
  if (cf) { const ta = cf.querySelector('textarea'); growBox(ta); cf.onsubmit = async e => { e.preventDefault(); const t = ta.value.trim(); if (!t) return; ta.value = ''; ta.dispatchEvent(new Event('input')); try { await comments.add(ck, cid, t); track('comment', { where: 'viewer' }); await draw(); cl.scrollTop = 0; } catch (err) { toast(err.message); } }; }
  // the swipe-down-to-close shouldn't fire while scrolling comments
  sheet.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); sheet.addEventListener('touchend', e => e.stopPropagation(), { passive: true });
}
// Play of the Week: the best rated play in the last 7 days (at a court, or everywhere).
async function potw(host, place) {
  if (!host) return;
  const top = await ratings.top(7, place || null, 1).catch(() => []); if (!top.length || !host.isConnected) return;
  const r = top[0], h = r.h, who = h.player && h.player.user ? h.player.user.name : h.player ? h.player.label : 'Unknown player';
  host.innerHTML = `<button class="card potw" data-potw><img src="${esc(storage.url(h.poster))}" alt=""><span><span class="mu" style="font-size:12px;letter-spacing:.12em">🏆 PLAY OF THE WEEK${place ? ' · THIS COURT' : ''}</span><b>${esc(h.play_type || 'Play')} by ${esc(who)}</b><span class="mu">🔥 ${Number(r.avg_score).toFixed(1)} from ${r.n} rating${r.n > 1 ? 's' : ''}${h.game ? ' · ' + esc(h.game.place || h.game.title) : ''}</span></span></button>`;
  host.querySelector('[data-potw]').onclick = () => openViewer({ video: storage.url(h.path), poster: storage.url(h.poster), hid: h.id, cap: `<b>🏆 Play of the Week</b> <a href="#/g/${h.game_id}">${esc(h.game ? h.game.title : 'Open the game')} →</a>` });
}
// Grab the frame a <video> is showing at time t as a JPEG (what you see is what gets saved).
async function grabFrame(v, t, max = 720) {
  await new Promise((ok, bad) => { const done = () => { v.removeEventListener('seeked', done); ok(); }; v.addEventListener('seeked', done); setTimeout(done, 3000); v.pause(); v.currentTime = Math.max(0, t); });
  if (!v.videoWidth) throw new Error('Could not read that frame');
  const k = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)); const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return new Promise((ok, bad) => c.toBlob(b => b ? b.arrayBuffer().then(a => ok(new Uint8Array(a))) : bad(new Error('Could not save that frame')), 'image/jpeg', 0.86));
}
// Change the cover of one of your video posts.
async function changeCover(x, after) {
  const ov = document.createElement('div'); ov.className = 'crop';
  ov.innerHTML = `<div class="cbox" style="width:min(420px,100%)"><b style="font:28px var(--hd)">Pick the cover</b><p class="mu" style="margin:0 0 10px">Slide to the frame you want people to see.</p>
    <video src="${esc(storage.url(x.media))}" crossorigin="anonymous" playsinline muted preload="auto" style="width:100%;max-height:52vh;border-radius:12px;background:#000"></video>
    <input type="range" class="zm" min="0" step="0.05" value="0" aria-label="Cover frame">
    <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn g s" data-x>Cancel</button><button class="btn s" data-ok>Save cover</button></div></div>`;
  document.body.append(ov);
  const v = ov.querySelector('video'), r = ov.querySelector('input');
  v.onloadedmetadata = () => { r.max = (v.duration || 1).toFixed(2); r.value = Math.min(1, v.duration / 2).toFixed(2); v.currentTime = +r.value; };
  r.oninput = () => { v.currentTime = +r.value; };
  ov.querySelector('[data-x]').onclick = () => ov.remove();
  ov.querySelector('[data-ok]').onclick = async e => {
    const b = e.target; b.disabled = true; b.textContent = 'Saving…';
    try {
      const jpg = await grabFrame(v, +r.value);
      const k = `${ME.id}/posts/cover-${Date.now()}.jpg`; await storage.upload(k, jpg, 'image/jpeg');
      const old = x.poster; await posts.setCover(x.id, k); x.poster = k; if (old) storage.remove([old]).catch(() => {});
      ov.remove(); toast('Cover saved.'); if (after) after();
    } catch (err) { b.disabled = false; b.textContent = 'Save cover'; toast(err.message); }
  };
}

// ---------------- Runs and live
const whenLabel = t => { const d = new Date(t), n = new Date(); const same = d.toDateString() === n.toDateString(); const tm = new Date(n.getTime() + 864e5).toDateString() === d.toDateString(); const hm = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); return same ? 'Today ' + hm : tm ? 'Tomorrow ' + hm : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ' ' + hm; };
const nextHour = () => { const d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0); const p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`; };
async function runsRail() {
  if (LOCAL) return '';
  let [list, onAir] = await Promise.all([games.upcoming().catch(() => []), live.now().catch(() => [])]);
  await storage.prep(onAir.map(x => x.user && x.user.avatar).filter(Boolean));
  const liveIds = new Set(onAir.map(x => x.game_id));
  const banner = onAir.map(x => `<a class="livebar" href="#/g/${x.game_id}">${avatar(x.user, 40)}<span><b><span class="lvdot"></span> LIVE NOW</b><br>${esc(x.user ? x.user.name : 'Someone')} at ${esc(x.game ? x.game.title : 'a run')}</span><span class="btn s">Watch</span></a>`).join('');
  await storage.prep(list.map(g => g.owner && g.owner.avatar).filter(Boolean));
  const soon = g => Math.abs(new Date(g.starts_at) - Date.now()) < 3 * 3600e3 && new Date(g.starts_at) <= Date.now() + 15 * 60e3;
  list = list.filter(g => liveIds.has(g.id) || new Date(g.starts_at) > Date.now() - 3 * 3600e3); // a run that started over 3 hours ago is over
  const findC = `<a class="card fcl" href="#/courts">${ic('pin')}<span><b>Find a court</b><span class="mu">See where people are playing and pin your run</span></span><span class="mu">›</span></a>`;
  if (!list.length) return banner + findC; // nothing scheduled: just the court finder (Post a run lives on the + screen)
  return banner + `<div class="runs"><div class="runs-h"><b>Runs</b><span><a href="#/courts">Find a court</a> · <a href="#/new?run=1">+ Post a run</a></span></div><div class="rail">${list.length ? list.map(g => `<a class="runc ${liveIds.has(g.id) ? 'onair' : soon(g) ? 'now' : ''}" href="#/g/${g.id}"><span class="rt">${liveIds.has(g.id) ? '🔴 LIVE' : soon(g) ? '● ON NOW' : esc(whenLabel(g.starts_at))}</span><b>${esc(g.title)}</b><span class="mu">${esc(g.place || g.sport)}</span><span class="rg">${g.owner ? avatar(g.owner, 22) : ''}<span>${g.going + 1} in</span></span></a>`).join('')
    : `<a class="runs-empty" href="#/new?run=1"><span class="mu">No runs yet. Tell your crew where you're playing.</span><b>Post one</b></a>`}</div></div>`;
}
// Final score from the scoreboard kept while filming (or typed in after). Owner can add or fix it.
function scoreCard(g, own) {
  const sc = g.score;
  if (!sc) return own && !g.starts_at ? `<button class="lnkb" id="scadd" type="button" style="min-height:44px">+ Add the final score</button>` : '';
  const win = sc.h === sc.a ? '' : sc.h > sc.a ? 'h' : 'a';
  return `<div class="card scoreb"><span class="eyebrow">FINAL</span><div class="scoreb-r"><div class="scoreb-t ${win === 'h' ? 'w' : ''}"><b>${esc(sc.home)}</b><span>${sc.h}</span></div><div class="scoreb-t ${win === 'a' ? 'w' : ''}"><span>${sc.a}</span><b>${esc(sc.away)}</b></div></div>
    ${sc.events && sc.events.length ? `<p class="mu" style="margin:6px 0 0;font-size:13px">${sc.events.length} scoring plays kept live while filming.</p>` : ''}${own ? `<button class="lnkb" id="scadd" type="button" style="min-height:44px">Edit score</button>` : ''}</div>`;
}
function bindScore(g) {
  const b = document.getElementById('scadd'); if (!b) return;
  b.onclick = async () => {
    const sc = g.score || { home: 'HOME', away: 'AWAY', h: 0, a: 0, events: [] };
    const home = prompt('Team 1 name', sc.home); if (home == null) return; const h = prompt(`${home} points`, sc.h); if (h == null) return;
    const away = prompt('Team 2 name', sc.away); if (away == null) return; const a = prompt(`${away} points`, sc.a); if (a == null) return;
    const ns = { ...sc, home: home.trim().slice(0, 14).toUpperCase() || 'HOME', away: away.trim().slice(0, 14).toUpperCase() || 'AWAY', h: Math.max(0, parseInt(h, 10) || 0), a: Math.max(0, parseInt(a, 10) || 0) };
    try { await games.setScore(g.id, ns); g.score = ns; toast('Score saved.'); route(); } catch (e) { toast(e.message); }
  };
}
async function runBox(g, own) {
  if (!g.starts_at && !own) return '';
  const going = await rsvps.list(g.id).catch(() => []);
  await storage.prep(going.map(p => p.avatar).filter(Boolean));
  const imIn = ME && going.some(p => p.id === ME.id);
  const map = g.place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.place)}` : '';
  return `<div class="card runbox">${g.starts_at ? `<div class="rb-when">🕒 ${esc(whenLabel(g.starts_at))}</div>` : ''}${g.place ? `<div class="rb-where">${ic('pin')} <a href="${courtUrl(g.place)}">${esc(g.place)}</a> <a class="mu" href="${g.lat != null ? `https://www.google.com/maps/search/?api=1&query=${g.lat},${g.lng}` : map}" target="_blank" rel="noopener">· Map</a></div>` : own ? `<button class="btn s g" id="setspot" style="margin-top:6px">📍 Add this court (use my location)</button>` : ''}${g.notes ? `<p style="margin:6px 0 0">${nl(g.notes)}</p>` : ''}
    ${g.starts_at ? `<div class="rb-going">${g.owner ? avatar(g.owner, 30) : ''}${going.slice(0, 8).map(p => avatar(p, 30)).join('')}<span class="mu">${going.length + 1} in</span></div>` : ''}
    ${own || !g.starts_at ? '' : ME ? `<button class="btn w ${imIn ? 'g' : ''}" id="rsvp" style="margin-top:10px">${imIn ? "✓ You're in" : "I'm in"}</button>` : `<a class="btn w" href="#/login?mode=up&next=${encodeURIComponent('#/g/' + g.id)}" style="margin-top:10px">I'm in (sign up free)</a>`}</div>`;
}
async function liveBox(g) {
  if (LOCAL) return '';
  const own = ME && g.owner_id === ME.id;
  const ss = await live.sessions(g.id).catch(() => []);
  await storage.prep(ss.map(x => x.user && x.user.avatar).filter(Boolean));
  const mins = x => Math.max(1, Math.round((new Date(x.last) - new Date(x.first)) / 60000));
  const onAir = ss.some(x => x.isLive);
  const upcoming = (g.starts_at || g.created_at) && new Date(g.starts_at || g.created_at).getTime() > Date.now() - 6 * 3600e3; // a finished game has nothing to go live for
  if (!upcoming && !ss.length) return '';
  const day = ME && upcoming ? `<div class="gameday"><b class="gd-t">Game day</b>
      <button class="btn w gd-live" id="golive"><span class="lvdot"></span> Go live${own ? ' + highlights' : ''}</button>
      <p class="mu gd-how">${own ? 'Everyone can watch live. Tap BUCKET after big plays, and when you end, your plays are ready to turn into highlights.' : 'Stream the run so people can watch from anywhere.'}</p>
      ${own ? `<a class="lnkb gd-rec" href="#/new?game=${g.id}">Record only, no live</a>` : ''}</div>` : '';
  const list = ss.length ? `<div class="lb-list">${ss.map(x => `<button class="lb-s" data-watch="${esc(x.session)}" data-live="${x.isLive ? 1 : ''}">${avatar(x.user, 28)}<span><b>${esc(x.user ? x.user.name : 'Someone')}</b><br><span class="mu">${x.isLive ? '🔴 Live now' : `Replay · ${mins(x)} min`}</span></span><span class="btn s g">${x.isLive ? 'Watch' : 'Play'}</span></button>${own && !x.isLive ? `<button class="btn s lb-mk" type="button" data-mkhl="${esc(x.session)}">Make highlights</button>` : ''}`).join('')}</div>` : '';
  return `<div class="card livebox ${onAir ? 'onair' : ''}">${onAir ? `<div class="lb-h"><b><span class="lvdot"></span> Live now</b></div>` : ''}${day}${list ? `<div class="lb-h" style="margin-top:12px"><b>${onAir ? 'Streams' : 'Replays'}</b></div>${list}` : ''}<div id="player"></div></div>`;
}
// Broadcaster: records 6-second chunks and uploads each one as it finishes.
async function goLive(g) {
  track('live_start');
  if (!R.supported()) return toast('Live is not supported in this browser. Open Jamoja in Safari or Chrome.');
  if (ME && g.owner_id === ME.id && g.lat == null) stampSpot(g);
  const session = 'live-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let chain = Promise.resolve(), failed = 0, sent = 0;
  const up = (p, seq, last) => { chain = chain.then(async () => {
    const ext = p.name.split('.').pop(), path = `${ME.id}/live/${g.id}/${session}-${String(seq).padStart(4, '0')}.${ext}`;
    for (let i = 0; i < 3; i++) { try { await storage.upload(path, p.blob, p.type.split(';')[0]); await live.add({ game_id: g.id, session, seq, path, type: p.type.split(';')[0], dur: +p.dur.toFixed(2), marks: p.marks, ended: !!last }); sent++; return; } catch (e) { await new Promise(r => setTimeout(r, 1200)); } }
    failed++;
  }); };
  // Save the score as it changes, so it is never lost if the stream or the highlights step fails.
  let scT = 0, scLast = null;
  const saveScore = s => { scLast = s; clearTimeout(scT); scT = setTimeout(() => { if (g.owner_id === ME.id) games.setScore(g.id, scLast).then(() => { g.score = scLast; }).catch(e => console.warn('score not saved', e)); }, 1500); };
  const r = await R.record({ live: true, title: g.title, onPart: up, onScore: saveScore });
  clearTimeout(scT);
  if (r && r.score && g.owner_id === ME.id && (r.score.h || r.score.a || (r.score.events || []).length)) { try { await games.setScore(g.id, r.score); g.score = r.score; } catch (e) { toast('Could not save the score: ' + e.message); } }
  if (!r || !r.parts.length) { gamePage(g.id); return; }
  V.innerHTML = `<div class="card" style="margin-top:20px"><b>Saving your stream…</b><p class="mu" id="gls">Finishing the upload.</p><div class="bar"><b id="glb" style="width:30%"></b></div></div>`;
  await chain;
  const own = g.owner_id === ME.id;
  // Turn each BUCKET tap into a short source: the pieces around the tap, joined together.
  let t0 = 0; const parts = r.parts.map(p => { const x = { ...p, t0 }; t0 += p.dur; return x; });
  const taps = parts.flatMap(p => p.marks.map(m => p.t0 + m));
  if (!own || !taps.length) { toast(failed ? `Stream saved with ${failed} missing piece${failed > 1 ? 's' : ''} (weak signal).` : own ? 'Stream saved. No BUCKET taps, so no highlights this time. The replay is on the run page.' : 'Stream saved. People can watch the replay.'); gamePage(g.id); return; }
  document.getElementById('gls').textContent = 'Getting your plays ready…';
  const srcs = await liveSources(parts, f => { document.getElementById('glb').style.width = (30 + 70 * f) + '%'; });
  if (!srcs.length) { toast('Stream saved. The replay is on the run page.'); gamePage(g.id); return; }
  window.PENDING_SRC = srcs;
  toast(`${srcs.length} play${srcs.length > 1 ? 's' : ''} from your BUCKET taps. Tap Make highlights.`);
  go('#/new?game=' + g.id);
}
// Stream pieces -> one short source per marked play (BUCKET taps and Auto Bucket). Taps a few seconds apart are the same play.
// parts: [{dur, marks, type, blob?|path}] in order. Blobs are fetched only for pieces a play needs.
async function liveSources(parts, onP) {
  let t0 = 0; const P = parts.map(p => { const x = { ...p, t0 }; t0 += p.dur || 0; return x; });
  const all = P.flatMap(p => (p.marks || []).map(m => p.t0 + m)).sort((x, y) => x - y);
  const taps = []; for (const t of all) if (!taps.length || t - taps[taps.length - 1] > 7) taps.push(t); // Auto Bucket can re-fire on a net still swinging (wind): one play per 7s
  const srcs = [];
  for (let k = 0; k < taps.length; k++) {
    try {
      const T = taps[k], from = T - 9, to = T + 3;
      const pick = P.filter(p => p.t0 + p.dur > from && p.t0 < to);
      if (!pick.length) continue;
      for (const p of pick) if (!p.blob) p.blob = await storage.blob(p.path);
      const blob = pick.length === 1 ? pick[0].blob : await E.join(pick.map(p => p.blob), pick[0].type);
      srcs.push({ id: 'live-' + k, name: `Play ${k + 1}.mp4`, type: 'video/mp4', blob, dur: pick.reduce((s, p) => s + p.dur, 0), marks: [T - pick[0].t0], off: pick[0].t0 });
      for (const p of P) if (p.blob && p.t0 + p.dur < T - 12) p.blob = null; // keep memory low on phones
    } catch (e) { console.error('play', k, e); }
    if (onP) onP((k + 1) / taps.length);
  }
  return srcs;
}
// Owner: turn a saved stream's marked plays into highlights (for streams that ended before highlights were made).
async function mkFromSession(g, session, btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Loading the stream…'; }
  try {
    const segs = await live.segments(g.id, session);
    const parts = segs.map(s => ({ dur: s.dur || 0, marks: s.marks || [], type: s.type || 'video/mp4', path: s.path }));
    const srcs = await liveSources(parts, f => { if (btn) btn.textContent = `Getting plays ready… ${Math.round(f * 100)}%`; });
    if (!srcs.length) { toast('No marked plays in this stream.'); if (btn) { btn.disabled = false; btn.textContent = 'Make highlights'; } return; }
    window.PENDING_SRC = srcs; track('live_session_highlights', { n: srcs.length });
    toast(`${srcs.length} plays ready. Tap Make highlights.`); go('#/new?game=' + g.id);
  } catch (e) { console.error(e); toast('Could not load this stream: ' + (e.message || e)); if (btn) { btn.disabled = false; btn.textContent = 'Make highlights'; } }
}
// Viewer: plays chunks back to back. Live: starts near the newest chunk and keeps checking for more.
let WATCH = null;
window.addEventListener('hashchange', () => { if (WATCH) { WATCH.stop(); WATCH = null; } });
async function watchSession(box, gameId, session, isLive) {
  if (WATCH) WATCH.stop();
  box.innerHTML = `<div class="lp"><video playsinline class="lv a"></video><video playsinline class="lv b" hidden></video><div class="lp-badge">${isLive ? '<span class="lvdot"></span> LIVE' : 'REPLAY'}</div><div class="lp-msg mu" id="lpm">Loading…</div></div>`;
  const vids = [...box.querySelectorAll('video')]; let cur = 0, queue = [], lastSeq = -1, stopped = false, playing = false, poll = null;
  const msg = t => { const m = box.querySelector('#lpm'); if (m) { m.textContent = t || ''; m.hidden = !t; } };
  const fetchMore = async () => {
    const segs = await live.segments(gameId, session, lastSeq).catch(() => []);
    if (!segs.length) return false;
    if (lastSeq < 0 && isLive && segs.length > 2) segs.splice(0, segs.length - 2);
    await storage.prep(segs.map(s2 => s2.path));
    for (const s2 of segs) { queue.push(s2); lastSeq = s2.seq; if (s2.ended) isLive = false; }
    return true;
  };
  const load = (v, s2) => { v.src = storage.url(s2.path); v.load(); };
  const next = async () => {
    if (stopped) return;
    if (!queue.length) { await fetchMore(); }
    if (!queue.length) { playing = false; msg(isLive ? 'Waiting for the next few seconds…' : 'End of stream.'); return; }
    const s2 = queue.shift(), v = vids[cur], other = vids[1 - cur];
    if (v.dataset.path !== s2.path) { load(v, s2); v.dataset.path = s2.path; }
    v.hidden = false; other.hidden = true; msg('');
    try { await v.play(); playing = true; } catch (e) { v.muted = true; try { await v.play(); playing = true; msg('Tap the video for sound'); } catch (e2) { msg('Tap to play'); } }
    if (queue[0]) { load(other, queue[0]); other.dataset.path = queue[0].path; }
    v.onended = () => { cur = 1 - cur; vids[cur].muted = v.muted; next(); };
  };
  box.querySelector('.lp').onclick = () => { vids.forEach(v => { v.muted = false; }); const v = vids[cur]; if (v.paused) v.play().catch(() => {}); msg(''); };
  await fetchMore(); next();
  if (isLive) poll = setInterval(async () => { if (stopped) return; const got = await fetchMore(); if (got && !playing) next(); if (!isLive) { clearInterval(poll); } }, 3000);
  WATCH = { stop: () => { stopped = true; clearInterval(poll); vids.forEach(v => { v.pause(); v.removeAttribute('src'); }); } };
}

// ---------------- Post composer: text, photo, video, YouTube link
// ---------- Courts: where the game is
const courtUrl = place => '#/court/' + encodeURIComponent(place);
const courtLink = place => place ? `<a href="${courtUrl(place)}">${esc(place)}</a>` : '';
let SPOT_LL = null; // lat/lng picked on the new-game form
// Ask the phone where we are, reuse a court name someone already set nearby, otherwise look up the place name.
async function spotHere(timeoutMs = 9000) {
  if (!navigator.geolocation) return null;
  const pos = await new Promise(res => { const t = setTimeout(() => res(null), timeoutMs); navigator.geolocation.getCurrentPosition(p => { clearTimeout(t); res(p); }, () => { clearTimeout(t); res(null); }, { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 300000 }); });
  if (!pos) return null;
  const lat = +pos.coords.latitude.toFixed(6), lng = +pos.coords.longitude.toFixed(6);
  let place = await games.near(lat, lng).catch(() => null);
  if (!place) {
    try {
      const r = await (await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat}&lon=${lng}`, { headers: { 'Accept-Language': 'en' } })).json();
      const a = r.address || {};
      const name = r.name || a.leisure || a.amenity || a.building || a.road || '';
      const area = a.neighbourhood || a.suburb || a.city_district || a.city || a.town || '';
      place = [name, area].filter((x, i, arr) => x && arr.indexOf(x) === i).join(', ').slice(0, 80);
    } catch (e) { place = ''; }
  }
  return { lat, lng, place: place || '' };
}
// Stamp a run with where it is (only fills what is missing).
async function stampSpot(g) {
  if (!g || (g.lat != null && g.place)) return g;
  const sp = await spotHere(); if (!sp) return g;
  const patch = { lat: sp.lat, lng: sp.lng }; if (!g.place && sp.place) patch.place = sp.place;
  try { await games.setSpot(g.id, patch); Object.assign(g, patch); } catch (e) { /* not the owner or offline */ }
  return g;
}
async function courtPage(place) {
  const [runs, hs] = await Promise.all([games.atCourt(place).catch(() => []), highlights.atCourt(place).catch(() => [])]);
  const liveNow = await live.now().catch(() => []);
  const liveIds = new Set((liveNow || []).map(x => x.game_id));
  const now = Date.now();
  const soonRuns = runs.filter(g => g.starts_at && new Date(g.starts_at).getTime() > now - 4 * 3600e3).sort((a, b) => a.starts_at < b.starts_at ? -1 : 1);
  const past = runs.filter(g => !soonRuns.includes(g));
  // King of the Court: most highlights, fires break ties.
  const kings = {};
  for (const h of hs) { const u = h.player && h.player.user; if (!u) continue; const k = kings[u.handle] || (kings[u.handle] = { u, n: 0, f: 0 }); k.n++; k.f += h.fire || 0; }
  const board = Object.values(kings).sort((a, b) => b.n - a.n || b.f - a.f).slice(0, 5);
  const regs = {}; for (const g of runs) if (g.owner) { const r = regs[g.owner.handle] || (regs[g.owner.handle] = { u: g.owner, n: 0 }); r.n++; }
  const regulars = Object.values(regs).sort((a, b) => b.n - a.n).slice(0, 8);
  await storage.prep([...hs.flatMap(h => [h.path, h.poster]), ...board.map(k => k.u.avatar), ...regulars.map(r => r.u.avatar)].filter(Boolean));
  const ct = await courts.byName(place).catch(() => null), hint = COURT_HINT && COURT_HINT.name === place && COURT_HINT.lat != null ? COURT_HINT : null;
  const ll = ct && ct.lat != null ? ct : hint || runs.find(g => g.lat != null);
  const map = ll ? `https://www.google.com/maps/search/?api=1&query=${ll.lat},${ll.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
  const dir = ll ? `https://www.google.com/maps/dir/?api=1&destination=${ll.lat},${ll.lng}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;
  const embed = `https://maps.google.com/maps?q=${ll ? `${ll.lat},${ll.lng}` : encodeURIComponent(place)}&z=16&output=embed`;
  const pins = ct ? await courts.pins([ct.id]).catch(() => []) : [];
  await storage.prep(pins.map(p => p.user && p.user.avatar).filter(Boolean));
  V.innerHTML = `<div class="court-h"><span class="mu">COURT</span><h1>${esc(place)}</h1><p class="mu">${runs.length} run${runs.length === 1 ? '' : 's'} · ${hs.length} highlight${hs.length === 1 ? '' : 's'} · <a href="${map}" target="_blank" rel="noopener">Map</a></p></div>
    ${runs.some(g => liveIds.has(g.id)) ? `<a class="card livebar" href="#/g/${runs.find(g => liveIds.has(g.id)).id}"><span class="lvdot"></span><b>Live here right now</b><span class="mu">Tap to watch</span></a>` : ''}
    <div class="cmap"><iframe src="${esc(embed)}" title="Map of ${esc(place)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
    <div class="row" style="gap:8px;margin:10px 0"><button class="btn" id="cpin" type="button" style="flex:1">${ic('pin')} Pin me here</button><a class="btn g" href="${dir}" target="_blank" rel="noopener" style="flex:1">Directions</a></div>
    ${pinList(pins)}
    <div id="cpotw"></div><a class="btn w g" href="#/new?run=1&place=${encodeURIComponent(place)}" style="margin:12px 0">+ Post a run here</a>
    <h2>Next runs here</h2>${soonRuns.length ? gameList(soonRuns) : `<p class="mu">Nothing posted. Post one and your crew will see it.</p>`}
    <h2>👑 King of the Court</h2>${board.length ? `<div class="list">${board.map((k, i) => `<a href="#/u/${esc(k.u.handle)}"><span class="row" style="gap:10px;flex-wrap:nowrap"><b style="width:18px">${i + 1}</b>${avatar(k.u, 34)}<span><b>${esc(k.u.name)}</b><br><span class="mu">${k.n} highlight${k.n === 1 ? '' : 's'} · 🔥 ${k.f}</span></span></span></a>`).join('')}</div>` : `<p class="mu">No crown yet. Claim your plays from a game filmed here to get on the board.</p>`}
    ${regulars.length ? `<h2>Regulars</h2><div class="row">${regulars.map(r => `<a href="#/u/${esc(r.u.handle)}" title="${esc(r.u.name)}">${avatar(r.u, 40)}</a>`).join('')}</div>` : ''}
    <div id="cdr"></div><h2>Best plays here</h2>${hs.length ? `<div class="tiles">${[...hs].sort((a, b) => (b.fire || 0) - (a.fire || 0)).slice(0, 12).map(h => `<a class="tile" href="#/g/${h.game_id}"><img src="${esc(storage.url(h.poster))}" alt="" loading="lazy"><span class="tlab">🔥 ${h.fire || 0}</span></a>`).join('')}</div>` : `<p class="mu">No highlights from this court yet.</p>`}
    ${past.length ? `<h2>Past games</h2>${gameList(past.slice(0, 10))}` : ''}`;
  potw(V.querySelector('#cpotw'), place); courtDrills(V.querySelector('#cdr'), place).catch(() => {});
  V.querySelector('#cpin').onclick = () => ME ? pinSheet(place, ct, () => courtPage(place)) : go('#/login?mode=up&next=' + encodeURIComponent(courtUrl(place)));
  V.querySelectorAll('[data-unpin]').forEach(b => b.onclick = async () => { b.disabled = true; await courts.unpin(b.dataset.unpin).catch(() => {}); courtPage(place); });
}
// Who's pinned at a court: playing or training now, and later today.
const hhmm = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function pinList(pins) {
  if (!pins.length) return `<p class="mu" style="margin:0 0 6px">Nobody pinned here yet. Pin when you're playing or training so people can come run.</p>`;
  const nowT = Date.now(), here = pins.filter(p => new Date(p.starts_at) <= nowT), later = pins.filter(p => new Date(p.starts_at) > nowT);
  const row = p => `<div class="pinr">${p.user ? `<a href="#/u/${esc(p.user.handle)}">${avatar(p.user, 36)}</a>` : ''}<span><b>${esc(p.user ? p.user.name : 'Someone')}</b> <span class="mu">${p.kind === 'train' ? 'training' : 'playing'} ${hhmm(p.starts_at)} to ${hhmm(p.ends_at)}</span>${p.note ? `<br><span class="mu">${esc(p.note)}</span>` : ''}</span>${ME && p.user_id === ME.id ? `<button class="lnkb" data-unpin="${p.id}" type="button">Remove</button>` : ''}</div>`;
  return `${here.length ? `<h2 style="margin-top:6px"><span class="lvdot"></span> Here now · ${here.length}</h2><div class="list pins">${here.map(row).join('')}</div>` : ''}${later.length ? `<h2>Coming later</h2><div class="list pins">${later.map(row).join('')}</div>` : ''}`;
}
// "I'm playing here 5 to 6": pick playing or training, when, and an optional note.
function pinSheet(place, ct, done) {
  const sh = document.createElement('div'); sh.className = 'jsh';
  const d0 = new Date(); d0.setMinutes(Math.ceil(d0.getMinutes() / 15) * 15, 0, 0); const loc = t => { const z = new Date(t.getTime() - t.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 16); };
  sh.innerHTML = `<div class="jsh-c pinsh"><b>Pin me at ${esc(place)}</b>
    <div class="seg" role="group" aria-label="What"><button type="button" class="on" data-k="play">Playing</button><button type="button" data-k="train">Training</button></div>
    <div class="seg" role="group" aria-label="When"><button type="button" class="on" data-w="1">Now, 1 hour</button><button type="button" data-w="2">Now, 2 hours</button><button type="button" data-w="later">Later</button></div>
    <div class="pin-t" hidden><label>From <input type="datetime-local" id="pfrom" value="${loc(new Date(d0.getTime() + 3600e3))}"></label><label>To <input type="datetime-local" id="pto" value="${loc(new Date(d0.getTime() + 7200e3))}"></label></div>
    <label class="pin-n">Note (optional)<input id="pnote" maxlength="120" placeholder="Running 5s, need 2 more"></label>
    <button class="btn w" data-go type="button">Pin it</button><button class="btn g w" data-c type="button">Cancel</button><p class="mu pin-m" style="font-size:13px;margin:0"></p></div>`;
  document.body.append(sh); let kind = 'play', when = '1';
  sh.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) { if (e.target === sh) sh.remove(); return; }
    if (b.dataset.k) { kind = b.dataset.k; sh.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); return; }
    if (b.dataset.w) { when = b.dataset.w; sh.querySelectorAll('[data-w]').forEach(x => x.classList.toggle('on', x === b)); sh.querySelector('.pin-t').hidden = when !== 'later'; return; }
    if (b.dataset.c !== undefined) return sh.remove();
    if (b.dataset.go !== undefined) {
      const m = sh.querySelector('.pin-m'); let st = new Date(), en;
      if (when === 'later') { st = new Date(sh.querySelector('#pfrom').value); en = new Date(sh.querySelector('#pto').value); } else en = new Date(st.getTime() + (+when) * 3600e3);
      if (!(en > st) || en - st > 12 * 3600e3) { m.textContent = 'Pick an end time after the start, within 12 hours.'; return; }
      if (en < Date.now()) { m.textContent = 'That time already passed.'; return; }
      b.disabled = true; b.textContent = 'Pinning…';
      try {
        let c = ct || await courts.byName(place);
        if (!c) { const h = COURT_HINT && COURT_HINT.name === place && COURT_HINT.lat != null ? COURT_HINT : null, sp = h || (when === 'later' ? null : await spotHere(6000).catch(() => null)); c = await courts.add({ name: place.slice(0, 80), ...(sp ? { lat: sp.lat, lng: sp.lng } : {}) }); }
        await courts.pin({ court_id: c.id, kind, starts_at: st.toISOString(), ends_at: en.toISOString(), note: sh.querySelector('#pnote').value.trim().slice(0, 120) || null });
        track('court_pin', { kind, later: when === 'later' }); sh.remove(); toast("Pinned. People checking this court will see you."); done && done();
      } catch (err) { b.disabled = false; b.textContent = 'Pin it'; m.textContent = 'Could not pin: ' + (err.message || err); }
    }
  });
}
// Find a court: every court the community added, nearest first once we know where you are, with who's pinned there.
const kmBetween = (a, b) => { const r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r, h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
// Courts near you from OpenStreetMap (free, no key): every mapped basketball court, named after its park when it has no name.
let OSM_CACHE = null;
async function osmCourts(ll) {
  if (OSM_CACHE && kmBetween(OSM_CACHE.ll, ll) < 1) return OSM_CACHE.list;
  const key = `jm.osm2.${ll.lat.toFixed(2)},${ll.lng.toFixed(2)}`; // reuse for a day so the page opens instantly
  try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && c.list.length && Date.now() - c.at < 864e5) { OSM_CACHE = { ll, list: c.list }; return c.list; } } catch (e) { /* private mode */ }
  // The server keeps a shared copy of OpenStreetMap's courts, so one slow lookup per area serves everyone after.
  const list = (await Promise.race([courts.near(ll.lat, ll.lng), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 45000))])).map(c => ({ name: c.name, lat: c.lat, lng: c.lng, n: c.n, indoor: c.indoor, osm: true }));
  OSM_CACHE = { ll, list }; try { if (list.length) localStorage.setItem(key, JSON.stringify({ at: Date.now(), list })); } catch (e) { /* full */ } return list;
}
// Court card art. Until a court has its own highlight, every court gets a drawn top-down court of its own:
// hardwood if it's indoors, painted asphalt outside, colours and angle picked from its name so no two look alike.
const hashStr = t => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
function courtArt(c) {
  const h = hashStr(c.name + (c.lat || '')), pick = (a, k) => a[(h >>> k) % a.length];
  const indoor = !!c.indoor, paint = pick(['#2f6fd6', '#2e9d63', '#c8432f', '#6b4bc7', '#ff5a1f', '#1f9aa8', '#d4a21f'], 3);
  const surf = indoor ? pick(['#c98a4b', '#b97a3e', '#d39a5c'], 7) : pick(['#2a2e35', '#33373f', '#3a3f48', '#283a4a'], 7);
  const field = indoor ? surf : pick(['#4a5568', '#3f6b4f', '#5b4a6b', '#6b4a3f', '#3f5a6b'], 11), line = indoor ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.75)';
  const rot = pick([0, 90, 180, 270], 13), many = Math.min(c.n || 1, 4);
  const court = (x, y, w, hh) => { const kw = w * 0.36, kh = hh * 0.42, cx = x + w / 2; return `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${field}" stroke="${line}" stroke-width="1.2"/>
    <rect x="${cx - kw / 2}" y="${y}" width="${kw}" height="${kh}" fill="${paint}" stroke="${line}" stroke-width="1"/>
    <circle cx="${cx}" cy="${y + kh}" r="${kw / 2}" fill="none" stroke="${line}" stroke-width="1"/>
    <path d="M${x + w * 0.08} ${y} V${y + hh * 0.18} A${w * 0.42} ${w * 0.42} 0 0 0 ${x + w * 0.92} ${y + hh * 0.18} V${y}" fill="none" stroke="${line}" stroke-width="1"/>
    <path d="M${x} ${y + hh} A${kw / 2} ${kw / 2} 0 0 1 ${x + w} ${y + hh}" fill="none" stroke="none"/>
    <circle cx="${cx}" cy="${y + hh}" r="${kw / 2}" fill="none" stroke="${line}" stroke-width="1"/>
    <line x1="${cx - w * 0.13}" y1="${y + 3}" x2="${cx + w * 0.13}" y2="${y + 3}" stroke="#fff" stroke-width="1.6"/><circle cx="${cx}" cy="${y + 6.5}" r="2.6" fill="none" stroke="#ff5a1f" stroke-width="1.4"/>`; };
  const tiles = many === 1 ? [[16, 10, 64, 76]] : many === 2 ? [[8, 14, 38, 68], [50, 14, 38, 68]] : many === 3 ? [[4, 16, 28, 64], [34, 16, 28, 64], [64, 16, 28, 64]] : [[8, 6, 38, 40], [50, 6, 38, 40], [8, 50, 38, 40], [50, 50, 38, 40]];
  const grain = indoor ? Array.from({ length: 8 }, (_, k) => `<line x1="0" y1="${k * 12 + 6}" x2="96" y2="${k * 12 + 6}" stroke="rgba(0,0,0,.08)" stroke-width="1"/>`).join('') : `<circle cx="${20 + (h % 50)}" cy="${30 + (h % 40)}" r="26" fill="rgba(255,255,255,.03)"/>`;
  const badge = indoor ? `<g transform="translate(74 74)"><rect width="18" height="18" rx="9" fill="rgba(10,10,11,.75)"/><path d="M4 10 L9 5 L14 10 M5.5 9.5 V14 H12.5 V9.5" fill="none" stroke="#fff" stroke-width="1.4"/></g>`
    : `<g transform="translate(74 74)"><rect width="18" height="18" rx="9" fill="rgba(10,10,11,.75)"/><circle cx="9" cy="9" r="3" fill="#ffc83d"/><path d="M9 3v1.6M9 13.4V15M3 9h1.6M13.4 9H15M4.8 4.8l1.1 1.1M12.1 12.1l1.1 1.1M4.8 13.2l1.1-1.1M12.1 5.9l1.1-1.1" stroke="#ffc83d" stroke-width="1.2"/></g>`;
  return `<svg class="cart" viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" fill="${surf}"/>${grain}<g transform="rotate(${rot} 48 48)">${tiles.map(t => court(...t)).join('')}</g>${badge}</svg>`;
}
function courtThumb(c, o = {}) {
  const faces = (o.faces || []).slice(0, 3), live = !!o.live;
  const pic = o.poster ? `<img class="cposter" src="${esc(o.poster)}" alt="" loading="lazy"><span class="cplay">${ic('play')}</span>` : courtArt(c);
  return `<span class="cthumb ${live ? 'live' : ''}">${pic}${faces.length ? `<span class="cfaces">${faces.map(u => avatar(u, 26)).join('')}</span>` : ''}</span>`;
}
let FIND_LL = null, COURT_HINT = null;
async function findCourts() {
  if (!FIND_LL && navigator.permissions) { try { const st = await navigator.permissions.query({ name: 'geolocation' }); if (st.state === 'granted') { const sp = await spotHere(8000).catch(() => null); if (sp) FIND_LL = { lat: sp.lat, lng: sp.lng, place: sp.place }; } } catch (e) { /* not supported */ } }
  const [cs, pins] = await Promise.all([courts.list().catch(() => []), courts.pins().catch(() => [])]);
  const byCourt = {}; for (const p of pins) (byCourt[p.court_id] = byCourt[p.court_id] || []).push(p);
  const facesOf = c => c.id ? (byCourt[c.id] || []).map(p => p.user).filter(Boolean) : [];
  // A court's best highlight becomes its cover (Jamoja courts only: that's where runs get filmed).
  const posters = {}; await Promise.all(cs.slice(0, 30).map(async c => { const hs = await highlights.atCourt(c.name, 12).catch(() => []); const b = hs.filter(x => x.poster).sort((a, b2) => (b2.fire || 0) - (a.fire || 0) || (b2.views || 0) - (a.views || 0))[0]; if (b) posters[c.name] = b.poster; }));
  await storage.prep([...Object.values(posters), ...pins.map(p => p.user && p.user.avatar)].filter(Boolean));
  const posterOf = c => posters[c.name] ? storage.url(posters[c.name]) : null;
  const nowT = Date.now(), here = c => c.id ? (byCourt[c.id] || []).filter(p => new Date(p.starts_at) <= nowT).length : 0, later = c => c.id ? (byCourt[c.id] || []).filter(p => new Date(p.starts_at) > nowT).length : 0;
  if (!FIND_LL) {
    V.innerHTML = `<h1>Find a court</h1><button class="card fc-hero" id="fcloc" type="button"><span class="fc-hi">${ic('pin')}</span><b>Find courts near me</b><span class="mu">See every court around you, who's playing there now, and pin your run.</span><span class="btn">Use my location</span></button>
      ${cs.length ? `<h2>Courts on Jamoja</h2><div class="fc-list">${cs.map(c => fcCard(c, here(c), later(c), null, facesOf(c), posterOf(c))).join('')}</div>` : ''}`;
  } else {
    V.innerHTML = `<h1>Find a court</h1><p class="mu" style="margin-top:-6px">${FIND_LL.place ? 'Near ' + esc(FIND_LL.place.split(',').slice(-1)[0].trim()) : 'Near you'} · <a href="https://www.google.com/maps/search/basketball+court/@${FIND_LL.lat},${FIND_LL.lng},14z" target="_blank" rel="noopener">Open in Google Maps</a></p><div class="fc-list" id="fcl"><div class="card mu">Finding courts near you… this can take a few seconds the first time.</div></div>
      <button class="btn g w" id="fcadd" type="button" style="margin-top:14px">+ Add a court that's missing</button><p class="mu" style="font-size:11px;margin-top:8px">Court locations © OpenStreetMap contributors</p>`;
    let osmErr = false; const osm = await osmCourts(FIND_LL).catch(() => { osmErr = true; return []; });
    const mine = cs.filter(c => c.lat == null || kmBetween(FIND_LL, c) < 40);
    const all = [...mine]; for (const o of osm) if (!all.some(c => c.lat != null && kmBetween(c, o) < 0.15)) all.push(o);
    const withD = all.map(c => ({ c, km: c.lat != null ? kmBetween(FIND_LL, c) : null })).sort((a, b) => (here(b.c) - here(a.c)) || (later(b.c) - later(a.c)) || ((a.km ?? 1e9) - (b.km ?? 1e9))).slice(0, 40);
    const box = V.querySelector('#fcl'); if (!box) return;
    box.innerHTML = withD.length ? withD.map(({ c, km }) => fcCard(c, here(c), later(c), km, facesOf(c), posterOf(c))).join('') : osmErr ? `<div class="card mu">The court map is busy right now. <button class="lnkb" id="fcre" type="button">Try again</button></div>` : `<div class="card mu">No courts mapped near you yet. Add the one you play at.</div>`;
    const re = V.querySelector('#fcre'); if (re) re.onclick = () => { OSM_CACHE = null; findCourts(); };
    V.querySelector('#fcadd').onclick = () => ME ? addCourtSheet() : go('#/login?mode=up&next=' + encodeURIComponent('#/courts'));
  }
  const loc = V.querySelector('#fcloc'); if (loc) loc.onclick = async () => { loc.disabled = true; loc.querySelector('.btn').textContent = 'Finding you…'; const sp = await spotHere(9000).catch(() => null); if (!sp) { loc.disabled = false; loc.querySelector('.btn').textContent = 'Use my location'; return toast('Allow location for Jamoja to find courts near you.'); } FIND_LL = { lat: sp.lat, lng: sp.lng, place: sp.place }; findCourts(); };
  V.querySelectorAll('[data-cn]').forEach(a => a.addEventListener('click', () => { COURT_HINT = { name: a.dataset.cn, lat: a.dataset.lat ? +a.dataset.lat : null, lng: a.dataset.lng ? +a.dataset.lng : null }; }));
}
function fcCard(c, nHere, nLater, km, faces, poster) {
  const mi = km == null ? '' : km < 0.2 ? 'Right here' : `${(km * 0.621).toFixed(km < 16 ? 1 : 0)} mi`;
  const tag = nHere ? `<span class="fc-live"><span class="lvdot"></span>${nHere} here now</span>` : nLater ? `<span class="fc-soon">${nLater} coming later</span>` : '';
  const meta = [mi, c.n > 1 ? `${c.n} courts` : '', c.indoor ? 'Indoor' : ''].filter(Boolean).join(' · ');
  return `<a class="fc-card" href="${courtUrl(c.name)}" data-cn="${esc(c.name)}" data-lat="${c.lat ?? ''}" data-lng="${c.lng ?? ''}">${courtThumb(c, { faces, poster, live: nHere > 0 })}<span class="fc-b"><b>${esc(c.name)}</b>${meta ? `<span class="mu">${meta}</span>` : ''}${tag || `<span class="mu fc-none">No one pinned yet</span>`}</span><span class="fc-go">›</span></a>`;
}
function addCourtSheet() {
  const sh = document.createElement('div'); sh.className = 'jsh';
  sh.innerHTML = `<div class="jsh-c pinsh"><b>Add a court</b><label class="pin-n">Court name<input id="acn" maxlength="80" placeholder="Pan Pacific Park" value="${esc(FIND_LL && FIND_LL.place ? FIND_LL.place : '')}"></label>
    <label class="pin-n">Address or area (optional)<input id="aca" maxlength="160" placeholder="7600 Beverly Blvd, Los Angeles"></label>
    <label class="pin-c"><input type="checkbox" id="achere" checked> I'm at the court now (use my location)</label>
    <button class="btn w" data-go type="button">Add court</button><button class="btn g w" data-c type="button">Cancel</button><p class="mu pin-m" style="font-size:13px;margin:0"></p></div>`;
  document.body.append(sh);
  sh.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) { if (e.target === sh) sh.remove(); return; }
    if (b.dataset.c !== undefined) return sh.remove();
    if (b.dataset.go !== undefined) {
      const m = sh.querySelector('.pin-m'), name = sh.querySelector('#acn').value.trim(), address = sh.querySelector('#aca').value.trim() || null;
      if (name.length < 2) { m.textContent = 'Give the court a name.'; return; }
      b.disabled = true; b.textContent = 'Adding…';
      try {
        if (await courts.byName(name)) { sh.remove(); return go(courtUrl(name)); }
        const sp = sh.querySelector('#achere').checked ? (FIND_LL && FIND_LL.lat != null ? FIND_LL : await spotHere(9000).catch(() => null)) : null;
        await courts.add({ name: name.slice(0, 80), address, ...(sp ? { lat: sp.lat, lng: sp.lng } : {}) });
        track('court_add', { ll: !!sp }); sh.remove(); toast('Court added.'); go(courtUrl(name));
      } catch (err) { b.disabled = false; b.textContent = 'Add court'; m.textContent = 'Could not add: ' + (err.message || err); }
    }
  });
}
// "I got next": the line for the next game on this court.
async function nextBox(g, own) {
  if (!g.starts_at) return '';
  const line = await nextUp.list(g.id).catch(() => []);
  await storage.prep(line.map(p => p.avatar).filter(Boolean));
  const mine = ME && line.some(p => p.id === ME.id);
  return `<div class="card nextbox"><div class="row" style="justify-content:space-between"><b>Next up</b><span class="mu">${line.length ? line.length + ' waiting' : 'No line yet'}</span></div>
    ${line.length ? `<ol class="nq">${line.map((p, i) => `<li>${avatar(p, 26)}<span>${esc(p.name)}${i < 5 ? '' : ''}</span>${own || (ME && p.id === ME.id) ? `<button class="btn s g" data-nx="${p.id}">${own && p.id !== (ME && ME.id) ? 'On court' : 'Leave'}</button>` : ''}</li>`).join('')}</ol>` : ''}
    ${ME ? (mine ? '' : `<button class="btn w" id="gotnext" style="margin-top:8px">✋ I got next</button>`) : `<a class="btn w" href="#/login?mode=up&next=${encodeURIComponent('#/g/' + g.id)}" style="margin-top:8px">✋ I got next (sign up free)</a>`}
    <p class="mu" style="margin:6px 0 0;font-size:13px">First 5 in line run the next game. No arguing.</p></div>`;
}
// Box score: built from tagged plays. Every tag (play type + who) fills it in.
const SHOT2 = new Set(['Bucket', 'Jumper', 'Layup', 'Drive', 'Dunk', 'Putback', 'And-one', 'Ankle breaker', 'Game winner']);
function boxScore(ps, hs) {
  if (!hs.length) return '';
  const rows = new Map();
  const row = pid => { if (!rows.has(pid)) { const p = ps.find(x => x.id === pid); rows.set(pid, { p, fgm: 0, tpm: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0 }); } return rows.get(pid); };
  ps.filter(p => p.user_id).forEach(p => row(p.id)); // claimed players show up even with zeros
  for (const h of hs) {
    const r = row(h.player_id || 'none'), t = h.play_type || 'Bucket';
    if (t === 'Three') { r.fgm++; r.tpm++; r.pts += 3; } else if (SHOT2.has(t)) { r.fgm++; r.pts += t === 'And-one' ? 3 : 2; }
    else if (t === 'Rebound') r.reb++; else if (t === 'Dime' || t === 'Assist') r.ast++; else if (t === 'Steal') r.stl++; else if (t === 'Block') r.blk++;
  }
  const list = [...rows.values()].sort((a, b) => b.pts - a.pts || b.reb + b.ast - a.reb - a.ast);
  const top = list.find(r => r.p && r.pts) || null;
  const mix = {}; hs.forEach(h => { const t = h.play_type || 'Bucket'; mix[t] = (mix[t] || 0) + 1; });
  const name = r => r.p ? (r.p.user ? `<a href="#/u/${esc(r.p.user.handle)}">${esc(r.p.user.name)}</a>` : `${esc(r.p.label)} <span class="bx-c">is this you?</span>`) : '<span class="mu">Not tagged yet</span>';
  return `<div class="card bx"><div class="row" style="justify-content:space-between"><span class="eyebrow">BOX SCORE</span><span class="mu" style="font-size:12px">${Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${n} ${esc(t.toLowerCase())}${n > 1 && !/s$/.test(t) ? 's' : ''}`).join(' · ')}</span></div>
    <table><thead><tr><th>Player</th><th>PTS</th><th>FG</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th></tr></thead><tbody>
    ${list.map(r => `<tr class="${r === top && r.p ? 'lead' : ''}${r.p ? '' : ' untag'}"><td>${r === top && r.p ? '🔥 ' : ''}${name(r)}</td><td><b>${r.pts}</b></td><td>${r.fgm}</td><td>${r.reb}</td><td>${r.ast}</td><td>${r.stl}</td><td>${r.blk}</td></tr>`).join('')}
    </tbody></table><p class="mu" style="font-size:12px;margin:8px 0 0">Built from tagged plays. Tag who scored in Review plays.</p></div>`;
}
// Shot chart: a half court (50 x 47 ft, 10 units per ft, baseline on top). Spots are saved 0..1 so the drawing can change.
const SHOTS = new Set([...SHOT2, 'Three', 'Miss']);
const HOOP = [250, 52.5];
function isThreeSpot(x, y) { const X = x * 500, Y = y * 470; return (Y < 140 && (X < 30 || X > 470)) || Math.hypot(X - HOOP[0], Y - HOOP[1]) > 237.5; }
function courtSvg(inner, cls) {
  const L = 'fill="none" stroke="#3a3a42" stroke-width="3"';
  return `<svg class="${cls || 'ct'}" viewBox="0 0 500 470" role="img" aria-label="Half court"><rect x="0" y="0" width="500" height="470" rx="6" fill="#141417"/>
    <rect x="1.5" y="1.5" width="497" height="467" ${L}/><rect x="170" y="0" width="160" height="190" ${L}/><circle cx="250" cy="190" r="60" ${L}/>
    <path d="M30 0 V140 A237.5 237.5 0 0 0 470 140 V0" ${L}/><path d="M190 470 A60 60 0 0 1 310 470" ${L}/>
    <line x1="220" y1="40" x2="280" y2="40" stroke="#777" stroke-width="4"/><circle cx="250" cy="52.5" r="7.5" fill="none" stroke="#ff5a1f" stroke-width="3"/>${inner || ''}</svg>`;
}
function shotDots(hs, big) {
  const r = big ? 13 : 10;
  return hs.filter(h => h.shot_x != null && SHOTS.has(h.play_type || 'Bucket')).map(h => {
    const x = (h.shot_x * 500).toFixed(1), y = (h.shot_y * 470).toFixed(1);
    return (h.play_type === 'Miss') ? `<g stroke="#9a9aa3" stroke-width="4" stroke-linecap="round"><line x1="${x - r * .7}" y1="${y - r * .7}" x2="${+x + r * .7}" y2="${+y + r * .7}"/><line x1="${+x + r * .7}" y1="${y - r * .7}" x2="${x - r * .7}" y2="${+y + r * .7}"/></g>`
      : `<circle cx="${x}" cy="${y}" r="${r}" fill="${h.play_type === 'Three' ? '#ffd23f' : '#ff5a1f'}" stroke="#0a0a0b" stroke-width="2"/>`;
  }).join('');
}
// Zones for the summary line: at the rim, mid-range, three.
function shotZones(hs) {
  const z = { rim: [0, 0], mid: [0, 0], three: [0, 0] };
  for (const h of hs) { if (h.shot_x == null || !SHOTS.has(h.play_type || 'Bucket')) continue;
    const d = Math.hypot(h.shot_x * 500 - HOOP[0], h.shot_y * 470 - HOOP[1]);
    const k = isThreeSpot(h.shot_x, h.shot_y) ? 'three' : d < 80 ? 'rim' : 'mid';
    z[k][1]++; if (h.play_type !== 'Miss') z[k][0]++; }
  return z;
}
function shotChart(hs, ps, title) {
  const marked = hs.filter(h => h.shot_x != null && SHOTS.has(h.play_type || 'Bucket'));
  if (!marked.length) return '';
  const who = [...new Set(marked.map(h => h.player_id).filter(Boolean))].map(id => (ps || []).find(p => p.id === id)).filter(Boolean);
  const z = shotZones(marked), pct = a => a[1] ? `${a[0]}/${a[1]}` : '0';
  return `<div class="card sc" data-sc><div class="row" style="justify-content:space-between"><span class="eyebrow">${esc(title || 'SHOT CHART')}</span>
    ${who.length > 1 ? `<select data-scp aria-label="Show one player"><option value="">Everyone</option>${who.map(p => `<option value="${p.id}">${esc(p.user ? p.user.name : p.label)}</option>`).join('')}</select>` : `<span class="mu" style="font-size:12px">${marked.length} shot${marked.length > 1 ? 's' : ''}</span>`}</div>
    <div data-scc>${courtSvg(shotDots(marked, true))}</div>
    <div class="sc-z" data-scz><div><b>${pct(z.rim)}</b><span>At the rim</span></div><div><b>${pct(z.mid)}</b><span>Mid-range</span></div><div><b>${pct(z.three)}</b><span>Three</span></div></div>
    <p class="mu" style="font-size:12px;margin:6px 0 0"><i class="sc-k" style="background:#ff5a1f"></i>Make <i class="sc-k" style="background:#ffd23f"></i>Three <span style="color:#9a9aa3">✕</span> Miss · ${marked.some(h => h.shot_src === 'auto') ? 'Auto spots are estimates. Fix any in Review plays.' : marked.some(h => h.shot_src === 'cal') ? 'Placed from the video on a calibrated court.' : 'Spots are marked in Review plays.'}</p></div>`;
}
function wireShotChart(root, hs) {
  root.querySelectorAll('[data-sc]').forEach(c => { const sel = c.querySelector('[data-scp]'); if (!sel) return;
    sel.onchange = () => { const f = hs.filter(h => !sel.value || h.player_id === sel.value); const z = shotZones(f), pct = a => a[1] ? `${a[0]}/${a[1]}` : '0';
      c.querySelector('[data-scc]').innerHTML = courtSvg(shotDots(f, true));
      c.querySelector('[data-scz]').innerHTML = `<div><b>${pct(z.rim)}</b><span>At the rim</span></div><div><b>${pct(z.mid)}</b><span>Mid-range</span></div><div><b>${pct(z.three)}</b><span>Three</span></div>`; }; });
}
// ---------- Drills: train between runs. v1 = you tap makes and misses; the phone keeps time and score.
// kind 'shots': a set number of shots, tap Make or Miss. kind 'clock': beat the clock, tap Make each bucket.
const DRILLS = [
  { id: 'five-spot', name: '5-Spot Shooting', kind: 'shots', n: 50, spots: ['Left corner', 'Left wing', 'Top of the key', 'Right wing', 'Right corner'], tag: 'Shooting', how: '10 shots from each spot. Corner to corner. Catch, square up, shoot.' },
  { id: 'free-throws', name: 'Free Throws', kind: 'shots', n: 25, tag: 'Shooting', how: '25 free throws. Same routine every shot. Step off the line between makes if you want game pressure.' },
  { id: 'around-world', name: 'Around the World Threes', kind: 'shots', n: 25, spots: ['Left corner', 'Left wing', 'Top', 'Right wing', 'Right corner'], tag: 'Shooting', how: '5 threes from each spot behind the arc.' },
  { id: 'elbows', name: 'Elbow Pull-Ups', kind: 'shots', n: 20, spots: ['Left elbow', 'Right elbow'], tag: 'Shooting', how: 'One dribble into a pull-up jumper. 10 from each elbow.' },
  { id: 'mikan', name: 'Mikan Drill', kind: 'clock', secs: 60, tag: 'Finishing', how: 'Alternate right-hand and left-hand layups under the rim. Never let the ball touch the floor. Count every make in 60 seconds.' },
  { id: 'layup-lines', name: 'Full-Speed Layups', kind: 'clock', secs: 60, tag: 'Finishing', how: 'Start at half court. Attack, finish, rebound, go again. Alternate sides each rep.' },
  { id: 'beat-clock-jumpers', name: '2-Minute Jumpers', kind: 'clock', secs: 120, tag: 'Conditioning', how: 'Shoot, get your own rebound, sprint to a new spot outside the paint. How many can you make in 2 minutes?' },
  // Handles: 30 seconds, the camera counts reps. count 'bounce' = every dribble, 'switch' = every time the ball changes sides.
  { id: 'pound', name: 'Pound Dribble', kind: 'reps', secs: 30, count: 'bounce', move: 'bounce', tag: 'Handles', how: 'Hard dribbles at knee height, strong hand. Eyes up, not on the ball. Switch hands next set.' },
  { id: 'crossover', name: 'Crossover', kind: 'reps', secs: 30, count: 'switch', move: 'cross', tag: 'Handles', how: 'Low, quick crossovers in front of you, hand to hand. Every cross counts.' },
  { id: 'between-legs', name: 'Between the Legs', kind: 'reps', secs: 30, count: 'switch', move: 'legs', tag: 'Handles', how: 'Staggered stance, push the ball through your legs hand to hand. Switch your front foot when you need to.' },
  { id: 'behind-back', name: 'Behind the Back', kind: 'reps', secs: 30, count: 'switch', move: 'behind', tag: 'Handles', how: 'Wrap the ball behind your back from one hand to the other. Keep it tight to your hips.' },
  { id: 'misdirection', name: 'Misdirection Crossover', kind: 'reps', secs: 30, count: 'switch', move: 'mis', tag: 'Handles', how: 'Sell the hesitation with your head and shoulders, then cross hard the other way. Every cross counts.' },
  { id: 'figure-8', name: 'Figure 8', kind: 'reps', secs: 30, count: 'switch', move: 'fig8', tag: 'Handles', how: 'Dribble a figure 8 through and around your legs without stopping. Every side change counts.' },
  { id: 'in-out', name: 'In and Out', kind: 'reps', secs: 30, count: 'bounce', move: 'inout', tag: 'Handles', how: 'Same hand the whole set: fake the cross by rolling your hand over the ball, then pull it back out. Every dribble counts. Switch hands next set.' },
  { id: 'tween-cross', name: 'Tween Cross', kind: 'reps', secs: 30, count: 'switch', move: 'tweencross', tag: 'Handles', how: 'The Tim Hardaway classic: between the legs, then a hard crossover right away. Every side change counts.' },
  { id: 'tween-behind', name: 'Tween Cross, Behind the Back', kind: 'reps', secs: 30, count: 'switch', move: 'tweenbehind', tag: 'Handles', how: 'Between the legs, crossover, then wrap it behind your back. Chain all three, then go again. Every side change counts.' },
  { id: 'inout-cross', name: 'In and Out Cross', kind: 'reps', secs: 30, count: 'switch', move: 'inoutcross', tag: 'Handles', how: 'Sell the in and out, then cross it over the other way. Stay low and change speed. Every cross counts.' },
  { id: 'double-cross', name: 'Double Crossover', kind: 'reps', secs: 30, count: 'switch', move: 'cross', tag: 'Handles', how: 'Two quick crossovers back to back, then reset. Low and tight. Every cross counts.' },
];
const drillById = id => DRILLS.find(d => d.id === id) || (typeof SESS_DRILLS !== 'undefined' ? SESS_DRILLS.find(d => d.id === id) : undefined);
const pctOf = (m, a) => a ? Math.round(m / a * 100) : 0;
// Best per drill: shots drills by makes (same attempts every time), clock drills by makes too.
function drillBests(rs) { const b = {}; for (const r of rs) if (!b[r.drill_id] || r.makes > b[r.drill_id].makes) b[r.drill_id] = r; return b; }
// Day streak: days in a row (ending today or yesterday) with at least one drill.
// Streak with rest days built in: every 7 training days earns a freeze (hold 2 at most). A missed day uses one, so a rest day never breaks the streak.
function streakInfo(rs) {
  const days = new Set(rs.map(r => new Date(r.created_at).toLocaleDateString('en-CA')));
  const d = new Date(); if (!days.has(d.toLocaleDateString('en-CA'))) d.setDate(d.getDate() - 1); // today still counts until it's over
  // Walk back to the start of the run. A gap longer than the 2 rest days anyone can hold ends it.
  const back = []; let gap = 0; const c = new Date(d);
  for (let i = 0; i < 400; i++) { const k = c.toLocaleDateString('en-CA'); if (days.has(k)) { back.push(1); gap = 0; } else { gap++; if (gap > 2) break; back.push(0); } c.setDate(c.getDate() - 1); }
  while (back.length && back[back.length - 1] === 0) back.pop();
  if (!back.length) return { n: 0, freezes: 0 };
  // Replay forward: earn a freeze every 7 trained days, spend one per rest day. Out of freezes = the run starts after that day.
  let fr = 0, n = 0, trained = 0;
  for (const x of back.reverse()) { if (x) { n++; trained++; if (trained % 7 === 0) fr = Math.min(2, fr + 1); } else if (fr > 0) { fr--; n++; } else { n = 0; trained = 0; } }
  return { n, freezes: fr };
}
const drillStreak = rs => streakInfo(rs).n;
const drillScore = (d, r) => d.kind === 'game' ? `${r.makes} pts` : d.kind === 'hsess' ? `${Math.round((r.secs || 0) / 60)} min` : d.kind === 'shots' || d.kind === 'sess' ? `${r.makes}/${r.attempts}` : `${r.makes}`;
const drillLen = d => d.kind === 'game' ? '45 sec' : d.kind === 'sess' || d.kind === 'hsess' ? 'session' : d.kind === 'shots' ? d.n + ' shots' : d.secs < 60 ? d.secs + ' sec' : d.secs / 60 + ' min';
// ---------- Grow loop: Drill of the Day, boards, challenge links, the voice, Reels and score cards, the program.
const DOTD_POOL = ['free-throws', 'mikan', 'five-spot', 'beat-clock-jumpers', 'elbows', 'layup-lines', 'around-world'];
const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA');
const dayNum = (d = new Date()) => Math.round(new Date(dayKey(d) + 'T12:00:00Z').getTime() / 864e5);
const dotd = (d = new Date()) => drillById(DOTD_POOL[dayNum(d) % DOTD_POOL.length]); // same drill for everyone each day, every drill once a week
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };
const weekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString(); }; // Monday
const myCourt = () => { try { return window.LAST_COURT || localStorage.getItem('jm.court') || ''; } catch (e) { return window.LAST_COURT || ''; } };
const setCourt = c => { if (!c) return; window.LAST_COURT = c; try { localStorage.setItem('jm.court', c); } catch (e) { /* private mode */ } };
async function knowCourt() { if (myCourt() || !ME) return; try { const g = (await games.mine(ME.id)).find(x => x.place); if (g) setCourt(g.place); } catch (e) { /* none */ } }
// Best result per person: most makes, then fewer attempts, then counted by the camera, then whoever posted it first.
async function boardRows(drill_id, since, place) {
  const rs = await drills.board(drill_id, since, place || null).catch(() => []);
  const better = (r, b) => r.makes > b.makes || (r.makes === b.makes && (r.attempts < b.attempts || (r.attempts === b.attempts && r.verified && !b.verified)));
  const best = {}; for (const r of rs) if (!best[r.user_id] || better(r, best[r.user_id])) best[r.user_id] = r;
  const rows = Object.values(best).sort((a, b) => b.makes - a.makes || a.attempts - b.attempts || (b.verified ? 1 : 0) - (a.verified ? 1 : 0) || (a.created_at < b.created_at ? -1 : 1));
  const ps = await profiles.byIds(rows.slice(0, 60).map(r => r.user_id)).catch(() => []);
  return rows.map(r => ({ ...r, p: ps.find(p => p.id === r.user_id) })).filter(r => r.p);
}
function boardHtml(d, rows, n = 10) {
  if (!rows.length) return '<p class="mu bd-0">Nobody yet. Be first on the board.</p>';
  const me = ME ? rows.findIndex(r => r.user_id === ME.id) : -1;
  return `<ol class="bd">${rows.slice(0, n).map((r, i) => `<li class="${i === me ? 'me' : ''}"><span class="bd-r">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>${avatar(r.p, 28)}<a href="#/u/${esc(r.p.handle)}">${esc(r.p.name)}</a><b>${drillScore(d, r)}${r.verified ? `<span class="bd-v" title="Counted by the camera">${ic('cam')}</span>` : ''}</b></li>`).join('')}</ol>${me >= n ? `<p class="mu bd-you">You: #${me + 1} of ${rows.length}</p>` : ''}`;
}

// Start any drill the same way everywhere: camera when the phone has one, taps as the backup.
function startDrill(d, o = {}) {
  const cam = R.supported(), tapD = d.kind === 'reps' ? { ...d, kind: 'clock' } : d;
  if (d.kind === 'reps') return cam ? camReps(d, { pb: o.pb, onClose: o.onClose, tapBackup: () => drillRun(tapD, o.pb, o) }) : drillRun(tapD, o.pb, o);
  return cam ? camDrill(d, { ...o, tapBackup: () => drillRun(d, o.pb, o) }) : drillRun(d, o.pb, o);
}

// Challenge links: a post or a group chat message opens the drill with your score to beat.
// "Who's next?": name a friend after any result and the card, Reel and link call them out ("FAIZI, YOUR TURN").
let NEXT_UP = '';
const callee = () => NEXT_UP.replace(/@/g, '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
const nextField = () => `<label class="nxt"><span>Who's next?</span><input data-nxt maxlength="31" placeholder="Friend's name" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(NEXT_UP)}"></label>`;
document.addEventListener('input', e => { if (e.target.matches && e.target.matches('[data-nxt]')) NEXT_UP = e.target.value; });
const chalUrl = (d, makes, att) => shareBase() + `#/c/${d.id}?by=${encodeURIComponent(MYP ? MYP.handle : '')}&s=${makes}${d.kind === 'shots' ? '&a=' + att : ''}${callee() ? '&to=' + encodeURIComponent(callee()) : ''}`;
const chalText = (d, makes, att) => `${callee() ? `${callee()}, your turn. ` : ''}${d.name}: ${d.kind === 'shots' ? `${makes}/${att}` : makes + ' makes in ' + drillLen(d)}. Beat me on Jamoja.`;
async function shareChallenge(d, makes, att) {
  const url = chalUrl(d, makes, att), txt = chalText(d, makes, att); track('challenge_link', { d: d.id });
  try { if (navigator.share) await navigator.share({ title: 'Beat my score', text: txt, url }); else { await navigator.clipboard.writeText(txt + ' ' + url); toast('Challenge link copied. Paste it in your post or the group chat.'); } } catch (e) { /* cancelled */ }
}
async function challengePage(id) {
  const d = DRILLS.find(x => x.id === id); if (!d) return go('#/drills');
  const q = qs(), by = q.get('by'), to = (q.get('to') || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').trim().slice(0, 24), s = Math.max(0, +q.get('s') || 0), a = Math.max(0, +q.get('a') || 0) || d.n || 0;
  const [p, rows] = await Promise.all([by ? profiles.byHandle(by).catch(() => null) : null, boardRows(d.id, weekStart())]);
  const mine = !!(ME && p && p.id === ME.id), back = () => challengePage(id);
  V.innerHTML = `<div class="card chal"><span class="eyebrow">🏀 CHALLENGE</span>${p ? `<a class="chal-who" href="#/u/${esc(p.handle)}">${avatar(p, 52)}<span><b>${esc(p.name)}</b><span class="mu">${to ? `${esc(p.name.split(' ')[0])} called out ${esc(to)}. Your turn.` : `@${esc(p.handle)} says beat this`}</span></span></a>` : ''}
    <div class="chal-s"><span>${esc(d.name)}</span><b>${d.kind === 'shots' ? `${s}/${a}` : s}</b><span class="mu">${d.kind === 'shots' ? pctOf(s, a) + '% · ' : 'makes · '}${drillLen(d)}</span></div>
    <p class="dr-how">${esc(d.how)}</p>
    ${mine ? `<p class="mu">This is your challenge link. Post it and see who beats you.</p><button class="btn w" data-cs>Share it again</button>` : `<button class="btn w" data-go>${ME ? `Beat ${s}` : 'Join free and beat it'}</button>`}
    ${ME && p && !mine ? `<a class="btn g w" style="margin-top:8px" href="#/drills?vs=${encodeURIComponent(p.handle)}">Make it an official battle</a>` : ''}</div>
    <h2>This week's board</h2>${boardHtml(d, rows)}<a class="btn g w" href="#/boards?d=${d.id}" style="margin-top:12px">All leaderboards</a>`;
  track('challenge_open', { d: d.id, mine });
  const cs = V.querySelector('[data-cs]'); if (cs) cs.onclick = () => shareChallenge(d, s, a);
  const gb = V.querySelector('[data-go]'); if (gb) gb.onclick = async () => {
    if (!ME) return go('#/login?mode=up&next=' + encodeURIComponent(location.hash));
    const pb = drillBests(await drills.mine(ME.id).catch(() => [])); track('challenge_take', { d: d.id });
    startDrill(d, { pb: pb[d.id], target: s, chal: 1, banner: p ? `Beat ${esc(p.name)}: ${d.kind === 'shots' ? `${s}/${a}` : s}` : `Beat ${s}`, onClose: back,
      onSaved: async r => r.makes > s ? `You beat ${p ? esc(p.name) : 'it'}! Send it back: <button class="btn s" data-chal>Challenge link</button>` : r.makes === s ? 'Tied. Run it back.' : `${s - r.makes + 1} more to win. Go again.` });
  };
}

// Drill of the Day card: today's drill, top 3 today, shoot it or send your link.
async function dotdCard(box) {
  if (!box) return;
  const d = dotd(), tom = drillById(DOTD_POOL[(dayNum() + 1) % DOTD_POOL.length]);
  const [rows, rs] = await Promise.all([boardRows(d.id, dayStart()), ME ? drills.mine(ME.id, 120).catch(() => []) : []]);
  if (!box.isConnected) return;
  const done = ME && rows.find(r => r.user_id === ME.id), streak = drillStreak(rs), best = drillBests(rs);
  box.innerHTML = `<div class="card dotd"><div class="dotd-h"><span class="eyebrow">⭐ DRILL OF THE DAY</span><span class="mu">${streak ? `🔥 ${streak}-day streak · ` : ''}${rows.length} today</span></div>
    <h3>${esc(d.name)}</h3><p class="mu dotd-how">${drillLen(d)} · ${esc(d.how)}</p>${boardHtml(d, rows, 3)}
    <div class="dotd-b">${done ? `<button class="btn s" data-dsh>Send my score</button><button class="btn s g" data-dgo>Go again</button>` : `<button class="btn s" data-dgo>${ME ? 'Shoot it' : 'Join and shoot it'}</button>`}<a class="btn s g" href="#/boards?d=${d.id}&w=day">Board</a></div>
    <p class="mu dotd-t">Tomorrow: ${esc(tom.name)}${streak ? '. Keep your streak alive.' : ''}</p></div>`;
  box.querySelector('[data-dgo]').onclick = () => { if (!ME) return go('#/login?mode=up&next=' + encodeURIComponent('#/drills')); track('dotd_start', { d: d.id }); startDrill(d, { pb: best[d.id], onClose: () => route() }); };
  const sh = box.querySelector('[data-dsh]'); if (sh) sh.onclick = () => shareChallenge(d, done.makes, done.attempts);
}
async function boardsPage() {
  await knowCourt();
  const q = qs(), d = drillById(q.get('d')) || dotd(), w = q.get('w') === 'day' ? 'day' : 'week', c = q.get('c') || '', mc = myCourt(), today = dotd();
  const link = o => { const p = new URLSearchParams({ d: o.d || d.id, w: o.w || w }); const cc = o.c != null ? o.c : c; if (cc) p.set('c', cc); return '#/boards?' + p; };
  const rows = await boardRows(d.id, w === 'day' ? dayStart() : weekStart(), c);
  V.innerHTML = `<h1>Leaderboards</h1><p class="mu" style="margin-top:-6px">Best score per player. <span class="bd-v">${ic('cam')}</span> = counted by the camera. The week resets Monday.</p>
    <div class="seg2"><a class="${w === 'day' ? 'on' : ''}" href="${link({ w: 'day' })}">Today</a><a class="${w === 'week' ? 'on' : ''}" href="${link({ w: 'week' })}">This week</a></div>
    <div class="seg2"><a class="${c ? '' : 'on'}" href="${link({ c: '' })}">Everywhere</a>${mc ? `<a class="${c ? 'on' : ''}" href="${link({ c: mc })}">📍 ${esc(mc.length > 22 ? mc.slice(0, 21) + '…' : mc)}</a>` : '<a href="#" data-here>📍 My court</a>'}</div>
    <div class="row chips bd-dr">${DRILLS.filter(x => x.tag !== 'Handles').map(x => `<a class="chip ${x.id === d.id ? 'on' : ''}" href="${link({ d: x.id })}">${x.id === today.id ? '⭐ ' : ''}${esc(x.name)}</a>`).join('')}</div>
    <h2>${esc(d.name)}${c ? ` <span class="mu">at ${esc(c)}</span>` : ''}</h2>${boardHtml(d, rows, 50)}
    ${ME ? `<button class="btn w" data-go style="margin-top:14px">Shoot ${esc(d.name)}</button>` : `<a class="btn w" href="#/login?mode=up" style="margin-top:14px">Join free to get on the board</a>`}`;
  track('boards_open', { d: d.id, w, court: !!c });
  const hb = V.querySelector('[data-here]'); if (hb) hb.onclick = async e => { e.preventDefault(); hb.textContent = '📍 Finding your court…'; const sp = await spotHere(); if (sp && sp.place) { setCourt(sp.place); go(link({ c: sp.place })); } else { hb.textContent = '📍 My court'; toast('Could not get your location. Film a run at your court and it will show up here.'); } };
  const gb = V.querySelector('[data-go]'); if (gb) gb.onclick = async () => { const best = drillBests(await drills.mine(ME.id).catch(() => [])); startDrill(d, { pb: best[d.id], onClose: () => boardsPage() }); };
}
// Court page: who holds each drill at this court this week.
async function courtDrills(box, place) {
  if (!box) return;
  const rs = await drills.atCourt(place, weekStart()).catch(() => []); if (!rs.length || !box.isConnected) return;
  const top = {}; for (const r of rs) { const t = top[r.drill_id]; if (!t || r.makes > t.makes || (r.makes === t.makes && r.attempts < t.attempts)) top[r.drill_id] = r; }
  const ps = await profiles.byIds(Object.values(top).map(r => r.user_id)).catch(() => []);
  const list = Object.values(top).map(r => ({ r, d: drillById(r.drill_id), p: ps.find(p => p.id === r.user_id) })).filter(x => x.d && x.p);
  if (!list.length || !box.isConnected) return;
  box.innerHTML = `<h2>🏆 Drill leaders here this week</h2><div class="list">${list.map(x => `<a href="#/boards?d=${x.d.id}&c=${encodeURIComponent(place)}"><span class="row" style="gap:10px;flex-wrap:nowrap">${avatar(x.p, 30)}<span><b>${esc(x.d.name)}</b><br><span class="mu">${esc(x.p.name)}</span></span></span><b>${drillScore(x.d, x.r)}</b></a>`).join('')}</div>`;
}

// ---------- The voice: the phone's own speech calls makes, streaks and the clock. Free, nothing to download.
// Coach teaches. Announcer calls it like a broadcast. Your recorded voice replaces these lines later.
const VO = {
  get m() { try { return localStorage.getItem('jm.voice') || 'coach'; } catch (e) { return 'coach'; } },
  next() { const o = ['coach', 'hype', 'off'], m = o[(o.indexOf(VO.m) + 1) % 3]; try { localStorage.setItem('jm.voice', m); } catch (e) { /* private mode */ } track('voice_mode', { m }); return m; },
  // In a workout only recorded clips play. On iPhone the phone's own voice stops the music for a second every time it talks.
  clips: false, miss: {},
  say(t, cut) { if (!t || VO.m === 'off') return; if (VO.clips) { const miss = why => { VO.cap(t); if (!VO.miss[t]) { VO.miss[t] = 1; track('coach_missing', { t: t.slice(0, 80), why }); } }; const full = COACH.full(t); if (!full) miss('no clip'); if (full || (COACH.has(t) && !Object.values(PEP).some(L => L.includes(t)))) COACH.say(t, cut, () => miss('did not load')); else if (cut) COACH.stop(); return; } if (VO.m === 'coach' && COACH.has(t)) { if (cut) try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* none */ } return COACH.say(t, cut, () => VO.phone(t, cut)); } if (cut) COACH.stop(); VO.phone(t, cut); },
  // No clip, or it would not load: show the words. Never a robot voice. Rep numbers are already on screen.
  cap(t) { const el = document.body; if (!document.querySelector('.wop') || /^\d+$/.test(t)) return; let b = el.querySelector('.wop-say'); if (!b) { b = document.createElement('div'); b.className = 'wop-say'; b.setAttribute('role', 'status'); el.appendChild(b); } b.textContent = t; b.classList.add('on'); clearTimeout(VO.ct); VO.ct = setTimeout(() => b.classList.remove('on'), 1600 + t.length * 55); },
  phone(t, cut) { if (!window.speechSynthesis || VO.clips) return; try { if (cut) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = VO.m === 'hype' ? 1.12 : 1.02; u.pitch = VO.m === 'hype' ? 0.85 : 1;
    let d = 0, tm = 0; const down = () => { if (d) return; d = 1; SND.duck(true); tm = setTimeout(up, 1500 + t.length * 110); }, up = () => { clearTimeout(tm); if (d !== 1) return; d = 2; SND.duck(false); }; u.onstart = down; u.onend = u.onerror = up; speechSynthesis.speak(u); } catch (e) { /* no speech */ } },
  stop() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* none */ } COACH.stop(); },
};
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('a[href*="?go=1"], .wo-go, [data-again]')) return; SND.unlock(woSlotOf(e.target)); }, true);
SND.init({ log: (n, p) => track(n, p) });
const voChip = () => `<button class="vo-c" data-vo type="button">${VO.m === 'off' ? '🔇 Voice off' : VO.m === 'hype' ? '🎙️ Announcer voice' : '🔊 Coach voice'} <span class="mu">· tap to change</span></button>`;
const voName = () => { const n = ((MYP && MYP.name) || '').trim().split(/\s+/); return n.length > 1 ? n[n.length - 1] : n[0] || 'The shooter'; };
const pick = a => a[Math.floor(Math.random() * a.length)];
function voCall(ev, c) { // c: {d, makes, att, run, miss, left, target, spot, pb}
  const H = VO.m === 'hype', nm = voName();
  if (ev === 'start') return H ? pick([`${nm} steps up for the ${c.d.name}. Here we go.`, `${nm} is on the clock. Let's see it.`]) : `${c.d.name}. ${drillLen(c.d)}. Lock in.${c.target != null ? ` Beat ${c.target}.` : ''}`;
  if (ev === 'make') {
    if (c.target != null && c.makes === c.target + 1) return H ? `${nm} takes the lead!` : 'You passed it. Keep going.';
    if ([3, 5, 7, 10, 15].includes(c.run)) return H ? pick([`${c.run} straight! ${nm} is on fire!`, `That's ${c.run} in a row. Somebody stop this!`, `${nm} cannot miss. ${c.run} straight!`]) : `${c.run} in a row. Same shot.`;
    if (c.makes % 5 === 0) return H ? `${nm} with number ${c.makes}!` : `${c.makes}.`;
    return H ? pick(['Bucket!', 'Cash.', 'Splash.', 'Money.', 'Count it.']) : pick(['Good.', 'Yes.', 'Nice.', '']);
  }
  if (ev === 'miss') return c.miss % 3 !== 1 ? '' : H ? pick(['Off the rim. Shake it off.', 'No good. Next one.']) : pick(['Follow through.', 'Legs into it.', 'Same release. Next one.', 'Elbow in.']);
  if (ev === 'spot') return H ? `Moving to the ${c.spot}.` : `${c.spot}.`;
  if (ev === 'time') return c.left === 30 ? (H ? 'Thirty seconds to go!' : '30 seconds.') : c.left === 10 ? (H ? 'Ten seconds left!' : '10 seconds. Push.') : c.left <= 3 && c.left > 0 ? String(c.left) : '';
  if (ev === 'end') { const sc = c.d.kind === 'shots' ? `${c.makes} of ${c.att}. ${pctOf(c.makes, c.att)} percent.` : `${c.makes} makes.`; const nb = c.makes && (!c.pb || c.makes > c.pb.makes) ? (H ? ` A new personal best for ${nm}!` : ' New best.') : ''; return (H ? "That's the final. " : 'Done. ') + sc + nb; }
  return '';
}

// ---------- Score card and Reel: 9:16, ready for Instagram Reels, Stories and TikTok.
const imgOf = bytes => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' })); });
async function scoreCanvas(d, makes, att, o = {}) { // o.video: transparent middle for the Reel. o.speed: shown when sped up.
  try { await document.fonts.load('80px "Bebas Neue"'); } catch (e) { /* fallback font */ }
  const W = 720, H = 1280, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), B = s => `${s}px "Bebas Neue", Impact, sans-serif`;
  const T = (t, size, y, max) => { let z = size; x.font = B(z); while (z > 12 && x.measureText(t).width > max) { z -= 4; x.font = B(z); } x.fillText(t, W / 2, y); }; // shrink to fit
  if (!o.video) { const g0 = x.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, '#1b1b20'); g0.addColorStop(1, '#0a0a0b'); x.fillStyle = g0; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,90,31,.12)'; x.beginPath(); x.arc(W / 2, 600, 330, 0, 7); x.fill(); }
  let g = x.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, 'rgba(0,0,0,.7)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 220);
  try { const lg = await imgOf(await jmMark()), k = 2.2; x.drawImage(lg, (W - lg.width * k) / 2, 50, lg.width * k, lg.height * k); } catch (e) { /* no logo */ }
  if (o.speed > 1) { x.font = B(34); x.fillStyle = '#ff5a1f'; x.textAlign = 'right'; x.fillText(`${Math.round(o.speed * 10) / 10}X SPEED`, W - 30, 160); }
  const top = o.video ? H - 530 : 430; // video: leaves room for the camera line and the @handle above the button
  if (o.video) { g = x.createLinearGradient(0, top - 120, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,.94)'); x.fillStyle = g; x.fillRect(0, top - 120, W, H - top + 120); }
  x.textAlign = 'center'; x.fillStyle = '#ff5a1f'; T(d.name.toUpperCase(), 50, top, 620);
  x.fillStyle = '#fff'; T(d.kind === 'shots' ? `${makes}/${att}` : String(makes), o.video ? 200 : 280, top + (o.video ? 185 : 260), 600);
  x.fillStyle = '#d6d6db'; T(d.kind === 'shots' ? `${pctOf(makes, att)}% SHOOTING` : `MAKES IN ${drillLen(d).toUpperCase()}`, 46, top + (o.video ? 250 : 340), 620);
  if (o.verified) { x.fillStyle = '#9a9aa3'; T('COUNTED BY THE CAMERA', 32, top + (o.video ? 296 : 395), 620); }
  x.fillStyle = '#ff5a1f'; x.beginPath(); x.roundRect ? x.roundRect(W / 2 - 260, H - 150, 520, 76, 38) : x.rect(W / 2 - 260, H - 150, 520, 76); x.fill(); x.fillStyle = '#0a0a0b'; T(callee() ? `${callee().toUpperCase()}, YOUR TURN` : 'BEAT ME ON JAMOJA', 48, H - 96, 460);
  if (MYP) { x.fillStyle = '#fff'; T('@' + MYP.handle.toUpperCase(), 40, H - 176, 620); }
  return c;
}
function shareSheet(file, txt) { // iPhone only shares from a fresh tap: after a long wait, ask for one
  const sh = document.createElement('div'); sh.className = 'jsh'; sh.innerHTML = `<div class="jsh-c"><b>Your ${/video/.test(file.type) ? 'Reel' : 'card'} is ready</b><button class="btn w" data-s>Share or save</button><button class="btn g w" data-c>Close</button></div>`;
  document.body.append(sh); sh.onclick = async e => { if (e.target.closest('[data-s]')) { sh.remove(); await navigator.share({ files: [file], text: txt }).catch(() => {}); } else if (e.target.closest('[data-c]') || e.target === sh) sh.remove(); };
}
async function shareFile(file, txt, msg) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) { if (msg) msg.textContent = 'Ready. Pick Instagram, TikTok or Save.'; await navigator.share({ files: [file], text: txt }).catch(e => { if (e && e.name === 'NotAllowedError') shareSheet(file, txt); }); }
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); if (msg) msg.textContent = 'Saved to your downloads. Post it as a Reel.'; }
}
async function shareCard(d, makes, att, verified, noLink) {
  const c = await scoreCanvas(d, makes, att, { verified }); const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  track('score_card', { d: d.id }); await shareFile(new File([blob], `jamoja-${d.id}-${makes}.png`, { type: 'image/png' }), noLink ? `${d.name}: ${makes}/${att} on Jamoja.` : chalText(d, makes, att) + ' ' + chalUrl(d, makes, att));
}
// The live score badge on a Reel: "4/5" with the last shot's result, shown from that shot until the next one.
async function tickPng(mk, att, last) {
  try { await document.fonts.load('80px "Bebas Neue"'); } catch (e) { /* fallback font */ }
  const c = document.createElement('canvas'); c.width = 200; c.height = 76; const x = c.getContext('2d');
  x.fillStyle = 'rgba(10,10,11,.82)'; x.beginPath(); x.roundRect ? x.roundRect(3, 3, 194, 70, 35) : x.rect(3, 3, 194, 70); x.fill();
  x.lineWidth = 3; x.strokeStyle = last === 'make' ? '#ff5a1f' : 'rgba(255,255,255,.25)'; x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '58px "Bebas Neue", Impact, sans-serif'; x.fillText(`${mk}/${att}`, last ? 78 : 100, 42);
  if (last) { x.font = '26px "Bebas Neue", Impact, sans-serif'; x.fillStyle = last === 'make' ? '#ff5a1f' : '#a3a3a8'; x.fillText(last === 'make' ? 'MAKE' : 'MISS', 156, 41); }
  return pngOf(c);
}
async function reelTicks(list, secs) {
  const sh = (list || []).slice().sort((a, b) => a.t - b.t).filter(q => q.t >= 0 && q.t <= secs); if (!sh.length || sh.length > 60) return [];
  const out = [{ png: await tickPng(0, 0, null), from: 0, to: sh[0].t }]; let mk = 0;
  for (let i = 0; i < sh.length; i++) { if (sh[i].made) mk++; out.push({ png: await tickPng(mk, i + 1, sh[i].made ? 'make' : 'miss'), from: sh[i].t, to: i < sh.length - 1 ? sh[i + 1].t : secs + 1 }); }
  return out;
}
async function makeReel(d, videoBlob, makes, att, secs, verified, msg, list) {
  const say = t => { if (msg) msg.textContent = t; };
  try {
    say('Making your Reel… keep this screen open.');
    const sp = secs > 30 ? secs / 30 : 1, png = await pngOf(await scoreCanvas(d, makes, att, { video: true, speed: sp, verified }));
    const beat = sp > 1 ? await fetch('beats/next-up.m4a').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null) : null;
    const ticks = await reelTicks(list, secs).catch(() => []);
    const out = await E.vertical(videoBlob, png, { dur: secs, beat, ticks, tickX: 22, tickY: 150 }, pr => say(`Making your Reel… ${Math.round(pr * 100)}%`));
    await E.reset().catch(() => {}); track('reel_made', { d: d.id, sp: Math.round(sp * 10) / 10 });
    await shareFile(new File([out], `jamoja-${d.id}-${makes}-reel.mp4`, { type: 'video/mp4' }), chalText(d, makes, att) + ' ' + chalUrl(d, makes, att), msg);
  } catch (e) { say('Could not make the Reel: ' + (e.message || e)); }
}

// ---------- Program: 4 weeks, 5 days a week. Jamoja drills on court plus a bodyweight block off it.
// Built on the Higher Than 7 Athlete "Get in Game Shape" approach: bodyweight, conditioning, quick feet.
const PROG_DAYS = [
  { t: 'Shooting + legs', drills: ['five-spot', 'free-throws'], body: w => [`${3 + (w > 2)} rounds: ${15 + 5 * (w - 1)} squats, ${10 + 2 * (w - 1)} lunges each leg, ${30 + 10 * (w - 1)}s wall sit`, 'Quick feet: 30s line hops, 30s side to side, 30s in and out. Rest 30s. x3'] },
  { t: 'Finishing + engine', drills: ['mikan', 'layup-lines'], body: w => [`Sprints: ${4 + 2 * w} x 30s hard, 60s walk`, `${20 + 5 * (w - 1)} jump squats, broken up any way you need`] },
  { t: 'Handles + upper body', drills: ['pound', 'crossover'], body: w => [`${3 + (w > 2)} rounds: ${10 + 3 * (w - 1)} push-ups, ${8 + 2 * (w - 1)} pike push-ups, ${30 + 10 * (w - 1)}s plank, 15 supermans`] },
  { t: 'Shoot tired', drills: ['beat-clock-jumpers', 'elbows'], body: w => [`Before you shoot: ${2 + Math.floor(w / 2)} minutes of jump rope or high knees, then go straight into the drill`, 'Core: 3 rounds of 20 mountain climbers, 20s hollow hold, 10 leg raises'] },
  { t: 'Game shape test', drills: ['around-world', 'free-throws'], body: w => [`Run ${[1, 1.5, 2, 2.5][w - 1]} miles at a pace you can talk at`, 'Stretch 10 minutes: hips, hamstrings, calves, shoulders'] },
];
const progGet = () => { try { return JSON.parse(localStorage.getItem('jm.prog') || 'null'); } catch (e) { return null; } };
const progSet = p => { try { localStorage.setItem('jm.prog', JSON.stringify(p)); } catch (e) { /* private mode */ } };
const progNext = p => p ? Math.min(19, (p.done || []).length) : 0;
function progCard(box) {
  if (!box) return; const p = progGet(), i = progNext(p), w = Math.floor(i / 5) + 1, day = PROG_DAYS[i % 5];
  box.innerHTML = `<a class="card prog" href="#/program"><span class="eyebrow">4-WEEK PROGRAM · GET IN GAME SHAPE</span>${p ? `<b>Week ${w}, Day ${i % 5 + 1}: ${esc(day.t)}</b><span class="prog-bar"><i style="width:${(p.done || []).length / 20 * 100}%"></i></span><span class="mu">${(p.done || []).length} of 20 days done · Start today's workout ›</span>` : `<b>Get in game shape in 4 weeks</b><span class="mu">5 days a week. Drills on the court, bodyweight and conditioning off it. Start ›</span>`}</a>`;
}
async function programPage() {
  if (!ME) return go('#/login?mode=up&next=' + encodeURIComponent('#/program'));
  let p = progGet(); const rs = await drills.mine(ME.id).catch(() => []), best = drillBests(rs);
  const todayIds = new Set(rs.filter(r => dayKey(new Date(r.created_at)) === dayKey()).map(r => r.drill_id));
  const i = progNext(p), w = Math.floor(i / 5) + 1, day = PROG_DAYS[i % 5], done = p ? p.done || [] : [];
  V.innerHTML = `<h1>Get in Game Shape</h1><p class="mu" style="margin-top:-6px">4 weeks, 5 days a week. From the Higher Than 7 Athlete series. Do the drills on the court, then the body work.</p>
    ${p ? `<div class="prog-wk">${[1, 2, 3, 4].map(k => `<div class="${k === w ? 'on' : k < w ? 'dn' : ''}"><b>Week ${k}</b><span>${done.filter(x => Math.floor(x / 5) + 1 === k).length}/5</span></div>`).join('')}</div>
    <h2>Week ${w}, Day ${i % 5 + 1}: ${esc(day.t)}</h2>
    <div class="list cplan">${day.drills.map((id, k) => { const d = drillById(id); return `<div class="cp"><span class="cp-n">${todayIds.has(id) ? '✓' : k + 1}</span><span class="cp-t"><b>${esc(d.name)}</b><span class="mu">${drillLen(d)}${best[id] ? ' · best ' + drillScore(d, best[id]) : ''}</span></span><button class="btn s ${todayIds.has(id) ? 'g' : ''}" data-pd="${id}">${todayIds.has(id) ? 'Again' : 'Start'}</button></div>`; }).join('')}</div>
    <h2>Off the court</h2><div class="list">${day.body(w).map(t => `<label class="prog-b"><input type="checkbox"><span>${esc(t)}</span></label>`).join('')}</div>
    <button class="btn w" data-pdone style="margin-top:14px">${i >= 19 && done.length >= 20 ? 'Program complete' : 'Day done'}</button>
    <p class="mu" style="font-size:12px;margin-top:10px">Rest 2 days a week. Your progress is saved on this phone.</p>
    <button class="btn s g" data-preset style="margin-top:6px">Start over</button>`
    : `<div class="card"><b>What you get</b><p class="mu" style="margin:6px 0 0">Day 1 shooting and legs. Day 2 finishing and sprints. Day 3 handles and upper body. Day 4 shooting tired. Day 5 the game shape test and a run that grows to 2.5 miles. Every drill is scored, so your coach report tracks the gains.</p></div><button class="btn w" data-pstart style="margin-top:14px">Start week 1</button>`}`;
  track('program_open', { day: i });
  const st = V.querySelector('[data-pstart]'); if (st) st.onclick = () => { progSet({ start: dayKey(), done: [] }); track('program_start', {}); programPage(); };
  const rs2 = V.querySelector('[data-preset]'); if (rs2) rs2.onclick = () => { if (!confirmIn(rs2)) return; progSet({ start: dayKey(), done: [] }); programPage(); };
  const dn = V.querySelector('[data-pdone]'); if (dn) dn.onclick = () => { if (done.length >= 20) return; p.done = [...done, i]; progSet(p); track('program_day', { i }); toast(p.done.length >= 20 ? 'Program complete. You are in game shape.' : `Day ${i + 1} of 20 done.`); programPage(); };
  V.querySelectorAll('[data-pd]').forEach(b => b.onclick = () => startDrill(drillById(b.dataset.pd), { pb: best[b.dataset.pd], onClose: () => programPage() }));
}
// ---------- The daily session: one camera setup, the app runs the whole workout, the player only plays.
// v1: the camera records each block and counts it from the video while the next block runs (live counting is off until the
// camera upgrade). Make goals count in 5-minute sets the same way.
const SESS_DRILLS = [
  { id: 's-warm', name: 'Session: Warm-up', kind: 'sess', tag: 'Session', how: 'Form shots close to the rim, then easy midrange.' },
  { id: 's-main', name: 'Session: Spot Rounds', kind: 'sess', tag: 'Session', how: 'The voice calls a spot. Shoot there until it calls the next one.' },
  { id: 's-game', name: 'Session: Game Shots', kind: 'sess', tag: 'Session', how: 'Random spots called live, off the catch and off the dribble.' },
  { id: 's-weak', name: 'Session: Weak Spot', kind: 'sess', tag: 'Session', how: 'Extra work at your weakest spot.' },
  { id: 's-ft', name: 'Session: Tired Free Throws', kind: 'sess', tag: 'Session', how: 'Free throws at the end, when your legs are tired.' },
  { id: 's-goal', name: 'Make Goal', kind: 'sess', tag: 'Session', how: 'Shoot until you hit your number of makes.' },
];
const SPOTS = { rookie: ['Right block', 'Right elbow', 'Free throw line', 'Left elbow', 'Left block'], pro: ['Left corner', 'Left wing', 'Top of the key', 'Right wing', 'Right corner'], legend: ['Left corner three', 'Left wing three', 'Top three', 'Right wing three', 'Right corner three'] };
const LEN_PLAN = { // seconds per block
  15: [['s-warm', 120], ['s-main', 420], ['s-ft', 240]],
  30: [['s-warm', 240], ['s-main', 600], ['s-game', 480], ['s-ft', 300]],
  60: [['s-warm', 480], ['s-main', 900], ['s-game', 900], ['s-weak', 720], ['s-ft', 420]],
};
const spotKey = sp => sp.replace(/^Top three$/, 'Top of the key 3').replace(/ three$/, ' 3').replace(/^Top$/, 'Top of the key');
const spotMatch = (list, weak) => { if (!weak) return null; const w = weak.toLowerCase().replace(/ 3$/, ''); return list.find(s => spotKey(s).toLowerCase().replace(/ 3$/, '') === w) || list.find(s => s.toLowerCase().startsWith(w.split(' ')[0] + ' ' + (w.split(' ')[1] || ''))) || null; };
// Stars: session shooting % against the level's bar. Two 3-star sessions in a row move you up, two 0 or 1-star sessions move you back.
const STAR_BAR = { rookie: [40, 55, 70], pro: [35, 48, 60], legend: [30, 42, 55] }, LVLS = ['rookie', 'pro', 'legend'];
const starsFor = (lvl, p) => STAR_BAR[lvl].filter(x => p >= x).length;
const lvlHist = () => { try { return JSON.parse(localStorage.getItem('jm.lvlh') || '[]'); } catch (e) { return []; } };
function lvlAfter(lvl, stars) { // record this session, return the level change if any
  const h = lvlHist(); h.push({ at: Date.now(), lvl, stars }); try { localStorage.setItem('jm.lvlh', JSON.stringify(h.slice(-30))); } catch (e) { /* private */ }
  const mine = h.filter(x => x.lvl === lvl).slice(-2), i = LVLS.indexOf(lvl);
  let to = null; if (mine.length === 2 && mine.every(x => x.stars === 3) && i < 2) to = LVLS[i + 1]; else if (mine.length === 2 && mine.every(x => x.stars <= 1) && i > 0) to = LVLS[i - 1];
  if (to) { try { setLvl('shoot', to); localStorage.setItem('jm.lvlh', JSON.stringify(h.concat([{ at: Date.now(), lvl: to, start: 1 }]).slice(-30))); } catch (e) { /* private */ } }
  return to;
}
function lvlNote(lvl) { // where you stand at this level
  const h = lvlHist(), last = h.filter(x => x.lvl === lvl && x.stars != null).slice(-1)[0], i = LVLS.indexOf(lvl);
  if (last && last.stars === 3 && i < 2) return `One more 3-star session moves you up to ${LVLS[i + 1][0].toUpperCase() + LVLS[i + 1].slice(1)}.`;
  if (last && last.stars <= 1 && i > 0) return `One more tough session and we'll drop back to ${LVLS[i - 1][0].toUpperCase() + LVLS[i - 1].slice(1)} to rebuild.`;
  return i < 2 ? `Two 3-star sessions in a row move you up.` : 'Top level. Stack 3-star sessions.';
}
const SFAST = /[?&]mock=1/.test(location.search) && /[?&]fast=1/.test(location.search); // test mode: minutes become seconds
const lvlKey = m => 'jm.lvl.' + (m || 'shoot');
const sessLvl = m => { try { return localStorage.getItem(lvlKey(m)) || (m && m !== 'shoot' ? null : localStorage.getItem('jm.lvl')) || 'pro'; } catch (e) { return 'pro'; } };
const setLvl = (m, l) => { try { localStorage.setItem(lvlKey(m), l); } catch (e) { /* private */ } };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// What the voice calls during a block, and when. Rookie: fixed order. Pro and Legend: random, with read calls.
function blockCalls(id, secs, lvl, weak) {
  const sp = SPOTS[lvl], c = [];
  if (id === 's-warm') { c.push([0, 'Form shots. One hand, close to the rim. Smooth.']); c.push([Math.round(secs / 2), 'Step back to the elbows. Easy midrange.']); }
  if (id === 's-main') { let order = lvl === 'rookie' ? sp.slice() : shuffle(sp); const w = spotMatch(sp, weak); if (w) order = [w, ...order.filter(s => s !== w), w]; const step = Math.round(secs / order.length); order.forEach((s, i) => c.push([i * step, s + '.'])); }
  if (id === 's-game') { const step = lvl === 'legend' ? 12 : lvl === 'pro' ? 18 : 25, how = lvl === 'rookie' ? ['Catch and shoot.'] : ['Catch and shoot.', 'One dribble, pull up.', 'Shot fake, one dribble.']; for (let t = 0; t < secs - 5; t += step) c.push([t, `${sp[Math.floor(Math.random() * sp.length)]}. ${how[Math.floor(Math.random() * how.length)]}`]); }
  if (id === 's-weak') { const w = spotMatch(sp, weak) || sp[1]; c.push([0, `${w}. This is your weak spot. Every rep counts.`]); c.push([Math.round(secs / 2), `Still ${w}. Same shot, game speed.`]); }
  if (id === 's-ft') c.push([0, 'Free throw line. Your legs are tired. Same routine every shot.']);
  if (id === 's-goal') { const order = lvl === 'rookie' ? sp : shuffle(sp); for (let t = 0, i = 0; t < secs; t += 120, i++) c.push([t, order[i % order.length] + '.']); }
  return c;
}
function sessionPage() {
  if (!ME) return go('#/login?mode=up&next=' + encodeURIComponent('#/session'));
  const q = qs(), hand = q.get('type') === 'handles', len = +q.get('len') || 30, goal = hand ? 0 : +q.get('goal') || 0, lvl = sessLvl(hand ? 'hand' : 'shoot');
  const plan = hand ? H_PLAN[len] || H_PLAN[30] : goal ? [['s-goal', 0]] : LEN_PLAN[len] || LEN_PLAN[30], tq = hand ? '&type=handles' : '';
  const g = (() => { try { const x = JSON.parse(localStorage.getItem('jm.goal') || 'null'); return x && x.day === dayKey() ? x : null; } catch (e) { return null; } })();
  V.innerHTML = `<h1>Today's session</h1><p class="mu" style="margin-top:-6px">${hand ? 'The voice calls every move, interval and combo. You just play.' : 'Prop your phone once. Jamoja runs the workout and counts every shot. You just play.'}</p>
    <div class="seg2 ss-ty"><a class="${hand ? '' : 'on'}" href="#/session?len=${len}">🎯 Shooting</a><a class="${hand ? 'on' : ''}" href="#/session?type=handles&len=${len}">🏀 Handles</a></div>
    <div class="seg2">${[15, 30, 60].map(n => `<a class="${!goal && len === n ? 'on' : ''}" href="#/session?len=${n}${tq}">${n === 60 ? '1 hour' : n + ' min'}</a>`).join('')}</div>
    ${hand ? '' : `<div class="seg2">${[100, 250, 500, 1000].map(n => `<a class="${goal === n ? 'on' : ''}" href="#/session?goal=${n}">${n.toLocaleString()} makes</a>`).join('')}</div>`}
    <div class="seg2">${['rookie', 'pro', 'legend'].map(l => `<a href="#" data-lvl="${l}" class="${lvl === l ? 'on' : ''}">${l[0].toUpperCase() + l.slice(1)}</a>`).join('')}</div>
    <p class="mu ss-lv">${hand ? (lvl === 'rookie' ? 'Rookie: strong hand first, slower calls, longer rests.' : lvl === 'pro' ? 'Pro: both hands, 3-move combos, faster calls.' : 'Legend: two balls, long combos, very fast calls.') : lvl === 'rookie' ? 'Rookie: close range, spots in order, coaching after misses.' : lvl === 'pro' ? 'Pro: midrange, random spots, shots off the dribble.' : 'Legend: threes, fast random calls, game speed.'} ${goal || hand ? '' : `Stars: ${STAR_BAR[lvl].map((x, k) => '★'.repeat(k + 1) + ' ' + x + '%').join(' · ')}. ${lvlNote(lvl)}`}</p>
    ${goal ? `<div class="card"><b>${goal.toLocaleString()} makes</b><p class="mu" style="margin:6px 0 0">Shoot in 5-minute sets. Jamoja counts each set from the video while you shoot the next one, and calls a new spot every 2 minutes. Stop any time: today's makes are saved and you can finish later.${g && g.goal === goal ? ` <b style="color:#fff">Today so far: ${g.made} of ${goal}.</b>` : ''}</p></div>`
    : `<div class="list cplan">${plan.map(([id, s], i) => `<div class="cp"><span class="cp-n">${i + 1}</span><span class="cp-t"><b>${esc(drillById(id).name.replace(/^(Session|Handles): /, ''))}</b><span class="mu">${Math.round(s / 60)} min · ${esc(drillById(id).how)}</span></span></div>`).join('')}</div>`}
    <button class="btn w" data-start style="margin-top:14px">Start</button>
    <p class="mu" style="font-size:12px;margin-top:10px">Keep the screen on and the phone plugged in for long sessions. Your counts arrive block by block.</p>`;
  V.querySelectorAll('[data-lvl]').forEach(a => a.onclick = e => { e.preventDefault(); setLvl(hand ? 'hand' : 'shoot', a.dataset.lvl); sessionPage(); });
  V.querySelector('[data-start]').onclick = hand ? () => handlesRun({ plan, lvl }) : async () => { const rs = await drills.mine(ME.id).catch(() => []), S = coachStats(rs), weak = S.sp[0] && S.sp[0].k; track('session_start', { len, goal, lvl }); sessionRun({ plan, goal, lvl, weak, rs }); };
}
// ---------- Handles session: the voice runs intervals, moves, combos and reads. No phone touching, no rim.
// v1 is timed (the dribble counter is not proven yet): finishing blocks earns streak days and Grind Points.
SESS_DRILLS.push(
  { id: 'h-warm', name: 'Handles: Warm-up', kind: 'hsess', tag: 'Session', how: 'Pound dribbles each hand: low, high, then fast.' },
  { id: 'h-moves', name: 'Handles: Stationary Moves', kind: 'hsess', tag: 'Session', how: 'One move at a time on the clock, both hands.' },
  { id: 'h-two', name: 'Handles: Two Ball', kind: 'hsess', tag: 'Session', how: 'Two balls at once. Rookie: weak hand only, one ball.' },
  { id: 'h-combo', name: 'Handles: Combos', kind: 'hsess', tag: 'Session', how: 'The voice calls a combo. Chain the moves, then go again.' },
  { id: 'h-move', name: 'Handles: On the Move', kind: 'hsess', tag: 'Session', how: 'Zig-zags, hesitations and retreat dribbles at full speed.' },
  { id: 'h-eyes', name: 'Handles: Eyes Up', kind: 'hsess', tag: 'Session', how: 'Keep dribbling and react to every call. Head up, never look at the ball.' },
  { id: 'h-surv', name: 'Handles: Survival', kind: 'hsess', tag: 'Session', how: 'The calls keep getting faster. Keep the ball alive to the buzzer.' },
);
const H_PLAN = {
  15: [['h-warm', 180], ['h-moves', 420], ['h-surv', 180]],
  30: [['h-warm', 240], ['h-moves', 480], ['h-combo', 480], ['h-eyes', 300], ['h-surv', 180]],
  60: [['h-warm', 360], ['h-moves', 660], ['h-two', 540], ['h-combo', 660], ['h-move', 540], ['h-eyes', 420], ['h-surv', 240]],
};
const H_INT = { rookie: [30, 20], pro: [40, 15], legend: [45, 10] }; // work, rest seconds
const H_MOVES = { rookie: ['Pound dribble, right hand', 'Pound dribble, left hand', 'Crossover', 'In and out, right hand', 'In and out, left hand'], pro: ['Crossover', 'Between the legs', 'Behind the back', 'In and out', 'In and out cross', 'Tween cross', 'Figure 8', 'Low pound, weak hand'], legend: ['Crossover', 'Between the legs', 'Behind the back', 'Figure 8', 'Spider dribble', 'Between, behind, cross', 'Tween cross into behind the back', 'In and out cross', 'Double crossover', 'Weak hand only, everything'] };
const H_COMBO = ['cross', 'between', 'behind', 'in and out', 'hesi', 'tween cross', 'double cross', 'in and out cross', 'retreat', 'behind the back cross'];
// Timeline for one block: [second, big text on screen, what the voice says]
function hSchedule(id, secs, lvl) {
  const [W, Rs] = H_INT[lvl], out = [], rot = (list, n) => list[n % list.length];
  const intervals = (moves, say) => { for (let t = 0, i = 0; t < secs - 10; t += W + Rs, i++) { const m = rot(moves, i); out.push([t, m, say(m, i)]); if (t + W < secs - 5) out.push([t + W, 'Rest', 'Rest.']); } };
  if (id === 'h-warm') intervals(['Pound, right hand', 'Pound, left hand', 'Low and fast, right', 'Low and fast, left', 'High and hard, both hands'], m => m + '.');
  if (id === 'h-moves') intervals(H_MOVES[lvl], (m, i) => `${m}. ${i % 2 ? 'Push the pace.' : 'Stay low. Eyes up.'}`);
  if (id === 'h-two') intervals(lvl === 'rookie' ? ['Weak hand pound', 'Weak hand crossover to strong and back', 'Weak hand in and out'] : ['Two balls, together', 'Two balls, alternate', 'One high, one low', 'Two-ball crossover', 'Two balls, walk forward'], m => m + '.');
  if (id === 'h-move') intervals(['Zig-zag crossovers', 'Hesitation into a drive', 'Retreat dribble, re-attack', 'Speed dribble, then stop on a dime', 'Between the legs into a drive'], m => m + '. Full speed.');
  if (id === 'h-combo') { const base = { rookie: 2, pro: 3, legend: 4 }[lvl]; for (let t = 0, i = 0; t < secs - 10; t += W + Rs, i++) { const len = base + Math.floor(i / 3), c = Array.from({ length: len }, (_, k) => H_COMBO[(i * 3 + k * 2) % H_COMBO.length]).join(', '); out.push([t, c, `Combo: ${c}. Go!`]); if (W > 25) out.push([t + Math.round(W / 2), c, 'Again. Faster.']); out.push([t + W, 'Rest', 'Rest.']); } }
  if (id === 'h-eyes') { const gap = { rookie: 4, pro: 2.5, legend: 1.6 }[lvl], calls = ['Left!', 'Right!', 'Retreat!', 'Attack!', 'Cross!', 'Freeze!', 'Between!']; out.push([0, 'Eyes up', 'Eyes up. Keep dribbling and react to every call.']); for (let t = 4, i = 0; t < secs - 2; t += gap, i++) out.push([Math.round(t * 10) / 10, calls[(i * 5 + Math.floor(t)) % calls.length].replace('!', ''), calls[(i * 5 + Math.floor(t)) % calls.length]]); }
  if (id === 'h-surv') { out.push([0, 'Survival', 'Survival. Keep it alive to the buzzer.']); const mv = ['Pound', 'Cross', 'Between', 'Behind', 'In and out', 'Tween cross']; let t = 4, gap = lvl === 'rookie' ? 4 : 3, i = 0; while (t < secs - 1) { out.push([Math.round(t * 10) / 10, mv[i % mv.length], mv[i % mv.length] + '!']); t += gap; gap = Math.max(lvl === 'legend' ? 0.9 : 1.3, gap * 0.95); i++; } }
  return out.sort((a, b) => a[0] - b[0]);
}
function handlesRun({ plan, lvl }) {
  const el = document.createElement('div'); el.className = 'rv dr cam ss hs'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  const blocks = plan.map(([id, secs]) => ({ id, secs: SFAST ? Math.max(6, Math.round(secs / 30)) : secs, scale: SFAST ? 30 : 1 })), done = [];
  let bi = 0, T = null, st = 'ready', grindTotal = null;
  const kill = () => { clearInterval(T); VO.stop(); R.keepAwake(false); el.remove(); document.documentElement.style.overflow = ''; }; LIVE_OV.add(kill);
  const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, Math.ceil(s)) % 60).padStart(2, '0')}`;
  const name = id => drillById(id).name.replace('Handles: ', '');
  el.innerHTML = `<div class="rv-top"><b>🏀 Handles session</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
    <div class="hs-stage"><div class="ss-hud"><div class="ss-bl"></div><div class="ss-sp">Ready</div><div class="dr-big ss-t"></div><div class="ss-nx"></div></div></div>
    <div class="cam-p"><p class="cam-msg">Put your phone somewhere you can hear it. Space to move, a ball, and ${lvl === 'legend' ? 'a second ball for two-ball work.' : 'that\'s it.'} The voice calls every move. You never touch the phone.</p>${voChip()}
    <div class="rv-nav"><button class="btn" data-go>Start</button></div></div>`;
  const hud = o => { for (const [k, c] of [['bl', '.ss-bl'], ['sp', '.ss-sp'], ['t', '.ss-t'], ['nx', '.ss-nx']]) if (o[k] != null) el.querySelector(c).textContent = o[k]; };
  const saveBlock = async (id, secs) => { done.push(id); try { await drills.add({ drill_id: id, makes: 0, attempts: 0, secs, level: lvl, place: myCourt() || null }); } catch (e) { /* offline: the streak catches up next save */ } };
  const runBlock = () => {
    const b = blocks[bi], sched = hSchedule(b.id, b.secs * b.scale, lvl).map(([t, big, say]) => [t / b.scale, big, say]); let ci = 0; const t0 = Date.now(), said = {};
    st = 'run'; el.querySelector('.hs-stage').classList.remove('rest');
    hud({ bl: `${bi + 1}/${blocks.length} · ${name(b.id)}`, nx: bi + 1 < blocks.length ? `Next: ${name(blocks[bi + 1].id)}` : 'Last block' });
    VO.say(`${name(b.id)}. ${Math.round(b.secs * b.scale / 60)} minutes.`, true);
    clearInterval(T); T = setInterval(() => {
      const e = (Date.now() - t0) / 1000, left = b.secs - e; hud({ t: mmss(left) });
      while (ci < sched.length && sched[ci][0] <= e) { const [, big, say] = sched[ci++]; hud({ sp: big }); el.querySelector('.ss-sp').classList.toggle('long', big.length > 18); el.querySelector('.hs-stage').classList.toggle('rest', big === 'Rest'); VO.say(say, b.id === 'h-eyes' || b.id === 'h-surv'); }
      const l = Math.ceil(left); if (l <= 3 && l > 0 && !said[l] && !['h-eyes', 'h-surv'].includes(b.id)) { said[l] = 1; VO.say(String(l)); }
      if (left <= 0) { clearInterval(T); saveBlock(b.id, Math.round(b.secs * b.scale)); bi++; if (bi >= blocks.length) return end(); rest(); }
    }, 100);
  };
  const rest = () => { st = 'rest'; let n = SFAST ? 3 : 20; el.querySelector('.hs-stage').classList.add('rest'); hud({ bl: 'Water break', sp: `Next: ${name(blocks[bi].id)}`, t: mmss(n), nx: drillById(blocks[bi].id).how }); VO.say(`Water break. ${name(blocks[bi].id)} next.`, true);
    clearInterval(T); T = setInterval(() => { n--; hud({ t: mmss(n) }); if (n <= 3 && n > 0) VO.say(String(n)); if (n <= 0) { clearInterval(T); runBlock(); } }, 1000); };
  const end = async (early) => {
    clearInterval(T); st = 'done'; R.keepAwake(false); VO.say(early ? 'Session ended. Good work.' : "That's the session. Your handle got better today.", true);
    try { grindTotal = await drills.grind(ME.id); } catch (e) { /* offline */ }
    const mins = Math.round(blocks.filter(b => done.includes(b.id)).reduce((a, b) => a + b.secs * b.scale, 0) / 60);
    el.querySelector('.hs-stage').hidden = true;
    el.querySelector('.cam-p').innerHTML = `<div class="dr-res"><div class="dr-big">${mins} min</div><p class="mu">of ball handling · ${lvl[0].toUpperCase() + lvl.slice(1)}</p><p class="ss-gp">+${done.length * 10} Grind Points${grindTotal != null ? ` · ${grindTotal.toLocaleString()} total` : ''}</p></div>
      <div class="list cplan">${blocks.map((b, i) => `<div class="cp"><span class="cp-n">${done.includes(b.id) ? '✓' : i + 1}</span><span class="cp-t"><b>${esc(name(b.id))}</b><span class="mu">${done.includes(b.id) ? 'Done' : 'Skipped'} · ${Math.round(b.secs * b.scale / 60)} min</span></span></div>`).join('')}</div>
      <p class="mu" style="font-size:12px">Rep counts, tempo scores and Survival records come once the camera can count dribbles.</p>
      <div class="rv-nav"><button class="btn" data-x>Done</button></div>`;
    track('handles_done', { lvl, blocks: done.length, mins });
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.vo !== undefined) { VO.next(); b.outerHTML = voChip(); return; }
    if (b.dataset.end !== undefined) { if (!confirmIn(b)) return; return end(true); }
    if (b.dataset.x !== undefined) { if ((st === 'run' || st === 'rest') && !confirmIn(b)) return; LIVE_OV.delete(kill); kill(); return route(); }
    if (b.dataset.go !== undefined && st === 'ready') { R.keepAwake(true); el.querySelector('.cam-p').innerHTML = `<p class="cam-msg">Just play. The voice calls every move and the clock runs itself.</p><div class="rv-nav"><button class="btn g" data-end>End session early</button></div>`; track('handles_start', { lvl, blocks: blocks.length }); runBlock(); }
  });
}
// ---------- Beat Targets: the handles game (beat.js). One board per level; everyone gets the same pattern each day.
SESS_DRILLS.push(
  { id: 'bt-rookie', name: 'Beat Targets · Rookie', kind: 'game', secs: 45, tag: 'Handles', how: 'Hit the targets with your dribbling hand on the beat.' },
  { id: 'bt-pro', name: 'Beat Targets · Pro', kind: 'game', secs: 45, tag: 'Handles', how: 'Hit the targets with your dribbling hand on the beat.' },
  { id: 'bt-legend', name: 'Beat Targets · Legend', kind: 'game', secs: 45, tag: 'Handles', how: 'Hit the targets with your dribbling hand on the beat.' },
);
function beatCard(box) {
  if (!box) return;
  box.innerHTML = `<a class="card btc" href="#/beat"><span class="eyebrow">🎯 NEW GAME · BEAT TARGETS</span><b>Dribble to the beat. Hit the targets.</b><span class="mu">45 seconds · the camera follows your hands · every run is a Reel ›</span></a>`;
}
async function beatPage() {
  if (!ME) return go('#/login?mode=up&next=' + encodeURIComponent('#/beat'));
  const lvl = sessLvl('beat'), d = drillById('bt-' + lvl), rows = await boardRows(d.id, dayStart());
  const mine = drillBests(await drills.mine(ME.id).catch(() => []))[d.id];
  V.innerHTML = `<h1>Beat Targets</h1><p class="mu" style="margin-top:-6px">Prop your phone facing you, about 8 feet away, so it sees your whole body. Targets pop up around you on the beat. Hit each one with your dribbling hand as the white ring closes on it.</p>
    <div class="seg2">${['rookie', 'pro', 'legend'].map(l => `<a href="#" data-lvl="${l}" class="${lvl === l ? 'on' : ''}">${l[0].toUpperCase() + l.slice(1)}</a>`).join('')}</div>
    <p class="mu ss-lv">${lvl === 'rookie' ? 'Rookie: slower beat, targets low on each side.' : lvl === 'pro' ? 'Pro: faster beat, low, high and between the legs.' : 'Legend: fastest beat, wide targets, both hands at once.'} Perfect timing is 20 points, good is 10. 8 in a row doubles it, 16 triples it. Miss too many and the crowd boos you off.</p>
    <button class="btn w" data-go>Play${mine ? ` · your best ${mine.makes}` : ''}</button>
    <h2>Today's board · ${lvl[0].toUpperCase() + lvl.slice(1)}</h2><p class="mu" style="margin-top:-6px">Everyone gets the same target pattern today.</p>${boardHtml(d, rows)}`;
  V.querySelectorAll('[data-lvl]').forEach(a => a.onclick = e => { e.preventDefault(); setLvl('beat', a.dataset.lvl); beatPage(); });
  V.querySelector('[data-go]').onclick = () => playBeat(lvl, mine);
}
async function playBeat(lvl, mine) {
  let ac = null; try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* no audio */ } // must happen in the tap itself, or iPhone keeps it silent
  track('beat_start', { lvl });
  let logo = null; try { logo = await imgOf(await jmMark()); } catch (e) { /* no logo */ }
  const { beatGame } = await import('./beat.js?v=' + APP_V);
  const r = await beatGame({ lvl, ac, log: camLog('beat'), seed: dayNum() * 10 + ['rookie', 'pro', 'legend'].indexOf(lvl), logo, test: /[?&]mock=1/.test(location.search) });
  if (!r) return beatPage();
  const d = drillById('bt-' + lvl); let saved = '';
  try { await drills.add({ drill_id: d.id, makes: r.score, attempts: r.total, secs: r.secs, level: lvl, place: myCourt() || null }); } catch (e) { saved = 'Could not save: ' + esc(e.message); }
  track('beat_done', { lvl, score: r.score, hits: r.hits, total: r.total, boo: r.boo });
  const pb = !mine || r.score > mine.makes;
  V.innerHTML = `<div class="dr-res bt-res"><span class="eyebrow">${r.boo ? 'THE CROWD BOOED YOU OFF' : pb ? 'NEW PERSONAL BEST' : 'BEAT TARGETS'}</span><div class="dr-big">${r.score}</div>
    <p class="mu">${r.hits} of ${r.total} targets · ${r.perfects} perfect · best combo ${r.bestCombo}${mine && !pb ? ` · your best ${mine.makes}` : ''}</p>${saved ? `<p class="mu">${saved}</p>` : ''}
    <div class="rs-sh">${r.blob ? '<button class="btn" data-reel>🎬 Save my Reel</button>' : ''}<button class="btn g" data-again>Play again</button><a class="btn g" href="#/beat">Board</a></div><p class="mu rs-rm"></p></div>`;
  const rb = V.querySelector('[data-reel]'); if (rb) rb.onclick = () => shareFile(new File([r.blob], `jamoja-beat-targets-${r.score}.${/mp4/.test(r.type) ? 'mp4' : 'webm'}`, { type: r.type || 'video/webm' }), `Beat Targets: ${r.score} points on Jamoja. Beat me.`, V.querySelector('.rs-rm'));
  V.querySelector('[data-again]').onclick = () => playBeat(lvl, pb ? { makes: r.score } : mine);
}
async function sessionCard(box) {
  if (!box) return;
  const lv = sessLvl('shoot'), draw = (x = '') => { box.innerHTML = `<a class="card ssc" href="#/session"><span class="eyebrow">TODAY'S SESSION</span><b>Jamoja runs the workout. You just play.</b><span class="mu">Shooting or handles · 15 min · 30 min · 1 hour ›</span>${x}</a>`; };
  draw(); if (!ME) return;
  const [rs, gp] = await Promise.all([drills.mine(ME.id).catch(() => []), drills.grind(ME.id).catch(() => null)]); if (!box.isConnected) return;
  const si = streakInfo(rs);
  draw(`<span class="ssc-s">${si.n ? `<span>🔥 ${si.n}-day streak</span>` : ''}${si.freezes ? `<span title="Rest days that won't break your streak. You earn one every 7 training days.">🧊 ${si.freezes} rest day${si.freezes > 1 ? 's' : ''}</span>` : ''}${gp != null ? `<span>⚡ ${gp.toLocaleString()} Grind Points</span>` : ''}</span>`);
}
function sessionRun({ plan, goal, lvl, weak, rs }) {
  const el = document.createElement('div'); el.className = 'rv dr cam ss'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  let stars = null, moved = null, grindTotal = null, stream = null, rec = null, buf = [], rim = null, st = 'setup', bi = 0, T = null, t0 = 0, calls = [], ci = 0, type = '', made = 0, setN = 0, stopAsked = false;
  const court = myCourt(), rimKey = 'jm.rim.' + (court || 'any') + (innerHeight > innerWidth ? '.p' : '.l');
  try { const r = JSON.parse(localStorage.getItem(rimKey) || 'null'); if (r && r.x) rim = r; } catch (e) { /* none */ }
  const results = []; let queue = Promise.resolve();
  const gstore = () => { try { const x = JSON.parse(localStorage.getItem('jm.goal') || 'null'); return x && x.day === dayKey() && x.goal === goal ? x : { day: dayKey(), goal, made: 0 }; } catch (e) { return { day: dayKey(), goal, made: 0 }; } };
  if (goal) made = gstore().made;
  const blocks = goal ? null : plan.map(([id, secs]) => ({ id, secs }));
  const stopAll = () => { clearInterval(T); try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) { /* stopped */ } CAM.stop(); R.keepAwake(false); VO.stop(); };
  const kill = () => { stopAll(); removeEventListener('beforeunload', guard); removeEventListener('resize', onRz); results.forEach(r => { try { r.url && URL.revokeObjectURL(r.url); } catch (e) { /* gone */ } }); el.remove(); document.documentElement.style.overflow = ''; }; LIVE_OV.add(kill);
  const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  el.innerHTML = `<div class="rv-top"><b>${ic('cam')} Today's session</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
    <div class="cam-vw"><video playsinline muted autoplay></video><div class="cam-ring" hidden></div>
      <div class="ss-hud" hidden><div class="ss-bl"></div><div class="ss-sp"></div><div class="dr-big ss-t"></div><div class="ss-nx"></div></div></div>
    <div class="cam-p"><p class="cam-msg">Prop your phone where it sees the whole hoop and net, about 4 to 6 steps back. ${rim ? 'Your rim spot from last time is marked. Tap the rim again if the phone moved.' : 'Then <b>tap the rim</b> on the screen.'}</p>${voChip()}
    <div class="rv-nav"><button class="btn" data-go disabled>Start session</button></div></div><div class="ss-scan" aria-hidden="true"></div>`;
  const v = el.querySelector('video'), msg = () => el.querySelector('.cam-msg'), scanHost = el.querySelector('.ss-scan');
  const goBtn = () => { const b = el.querySelector('[data-go]'); if (b && st === 'setup') b.disabled = !(rim && CAM.ok); };
  const CAM = camera({ v, host: el.querySelector('.cam-vw'), video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, log: camLog('session'), quiet: () => st === 'counting' || st === 'done',
    onReady: x => { stream = x; ringAt(); goBtn(); }, onLost: () => { goBtn(); if (st === 'run' || st === 'rest') VO.say('The camera stopped. Check your phone.', true); } });
  const guard = e => { if (st === 'run' || st === 'rest' || st === 'counting') { e.preventDefault(); e.returnValue = ''; } }; addEventListener('beforeunload', guard);
  const onRz = () => ringAt(); addEventListener('resize', onRz);
  const ringAt = () => { if (!rim || !v.videoWidth) return; const r = v.getBoundingClientRect(), vw = v.videoWidth, vh = v.videoHeight, sc = Math.min(r.width / vw, r.height / vh), ox = (r.width - vw * sc) / 2, oy = (r.height - vh * sc) / 2; const ring = el.querySelector('.cam-ring'); ring.style.left = (ox + rim.x * vw * sc) + 'px'; ring.style.top = (oy + rim.y * vh * sc) + 'px'; ring.hidden = false; };
  v.addEventListener('loadedmetadata', ringAt); CAM.open();
  el.querySelector('.cam-vw').addEventListener('pointerup', ev => {
    if (st !== 'setup' || !v.videoWidth || ev.target.closest('button')) return;
    const r = v.getBoundingClientRect(), vw = v.videoWidth, vh = v.videoHeight, sc = Math.min(r.width / vw, r.height / vh), ox = (r.width - vw * sc) / 2, oy = (r.height - vh * sc) / 2;
    const nx = (ev.clientX - r.left - ox) / (vw * sc), ny = (ev.clientY - r.top - oy) / (vh * sc); if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
    rim = { x: nx, y: ny }; try { localStorage.setItem(rimKey, JSON.stringify(rim)); } catch (e) { /* private */ } ringAt();
    msg().innerHTML = 'Rim locked. Check the whole net is in view, then tap <b>Start session</b>.'; goBtn();
  });
  const hud = (o) => { const h = el.querySelector('.ss-hud'); if (o.bl != null) h.querySelector('.ss-bl').textContent = o.bl; if (o.sp != null) h.querySelector('.ss-sp').textContent = o.sp; if (o.t != null) h.querySelector('.ss-t').textContent = o.t; if (o.nx != null) h.querySelector('.ss-nx').textContent = o.nx; };
  // Count a finished block from its video in the background, then save it.
  const countBlock = (id, blob, secs, n, cl) => { queue = queue.then(async () => {
    const url = URL.createObjectURL(blob); let shots = [];
    if (!SFAST && (!blob || blob.size < EMPTY_VID)) { shots = null; track('cam_problem', { where: 'session', why: 'empty', size: blob ? blob.size : 0 }); } // no picture was recorded: nothing to study
    else try { shots = SFAST && /[?&]fakeshots=1/.test(location.search) ? Array.from({ length: 12 }, (_, k) => ({ t: k * secs / 12 / (SFAST ? 30 : 1), made: k % 3 !== 0 })) : await Promise.race([scanShots(url, rim, 1, null, scanHost), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), (secs * 0.75 + 45) * 1000))]) || []; } catch (e) { shots = null; } // fakeshots: test mode only. The timeout stops a stalled count from hanging the session.
    const mk = shots ? shots.filter(x => x.made).length : 0, at = shots ? shots.length : 0;
    const res = { id, mk, at, secs, ok: !!shots, blob, url, n };
    results.push(res);
    if (goal && shots) { made += mk; const g = gstore(); g.made = made; try { localStorage.setItem('jm.goal', JSON.stringify(g)); } catch (e) { /* private */ } if (st === 'run') { hud({ nx: `Counted: ${made} of ${goal} makes` }); VO.say(`Set ${n} counted. ${mk} makes. ${made >= goal ? 'Goal reached!' : `${goal - made} to go.`}`); } if (made >= goal) { stopAsked = true; if (st === 'run' || st === 'rest') setTimeout(() => end(), 0); } }
    { // every block saves, even when no shots were seen, so the time trained still counts
      try {
        const key = `${ME.id}/drills/${Date.now()}-${id}.${/mp4/.test(type) ? 'mp4' : 'webm'}`; let up = at > 0 && blob.size < 49 * 1048576;
        if (up) { try { await Promise.race([storage.upload(key, blob, (type || 'video/webm').split(';')[0]), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 60000))]); } catch (e2) { up = false; } }
        const spotAt = t => { if (!cl || ['s-warm', 's-ft'].includes(id)) return null; let s = null; for (const [ct, line] of cl) { if (ct <= t + 1) s = line.split('.')[0]; else break; } return s; };
        await drills.add({ drill_id: id, makes: mk, attempts: at, secs, verified: up, video_path: up ? key : null, marks: (shots || []).map(x => x.made ? x.t : -Math.max(0.1, x.t)), shot_spots: (shots || []).map(x => spotAt(x.t)), level: lvl, place: court || null });
        res.saved = true; res.verified = up;
      } catch (e) { res.err = e.message; }
    }
    try { URL.revokeObjectURL(url); } catch (e) { /* gone */ } res.blob = null; res.url = null; // free the memory on long sessions
    const sb = el.querySelector('.ss-res'); if (sb) drawResults();
  }); };
  const startRec = () => { buf = []; type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find(x => window.MediaRecorder && MediaRecorder.isTypeSupported(x)) || '';
    try { rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 500000, audioBitsPerSecond: 32000 }); } catch (e) { rec = new MediaRecorder(stream); } // ~4 MB a minute: a 10-minute block stays under the upload limit
    rec.ondataavailable = ev => { if (ev.data && ev.data.size) buf.push(ev.data); }; rec.start(1000); };
  const stopRec = () => new Promise(ok => { if (!rec) return ok(null); if (rec.state === 'inactive') return ok(new Blob(buf, { type: type || 'video/mp4' })); const ty = rec.mimeType || type || 'video/webm'; rec.onstop = () => ok(new Blob(buf, { type: ty })); rec.stop(); });
  const name = id => drillById(id).name.replace('Session: ', '');
  // Run one block: record, call spots on schedule, run the clock. Make goals repeat 5-minute sets until the goal is counted.
  const runBlock = () => {
    const id = goal ? 's-goal' : blocks[bi].id, secs0 = goal ? 300 : blocks[bi].secs, secs = SFAST ? Math.max(6, Math.round(secs0 / 30)) : secs0; setN += goal ? 1 : 0;
    calls = blockCalls(id, secs0, lvl, weak).map(([t, l]) => [SFAST ? Math.round(t / 30) : t, l]); ci = 0; t0 = Date.now(); startRec();
    hud({ bl: goal ? `Set ${setN} · ${goal.toLocaleString()} makes` : `${bi + 1}/${blocks.length} · ${name(id)}`, sp: '', nx: goal ? `Counted: ${made} of ${goal} makes` : bi + 1 < blocks.length ? `Next: ${name(blocks[bi + 1].id)}` : 'Last block' });
    VO.say(goal ? (setN === 1 ? `${goal} makes. Let's work.` : `Set ${setN}.`) : `${name(id)}. ${Math.round(secs / 60)} minutes.`, true);
    const said = {};
    clearInterval(T); T = setInterval(async () => {
      const el2 = Math.floor((Date.now() - t0) / 1000), left = secs - el2; hud({ t: mmss(left) });
      while (ci < calls.length && calls[ci][0] <= el2) { const [, line] = calls[ci++]; hud({ sp: line.split('.')[0] }); VO.say(line); }
      if (left === 60 && !said[60]) { said[60] = 1; VO.say('One minute left.'); }
      if (left <= 3 && left > 0 && !said[left]) { said[left] = 1; VO.say(String(left)); }
      if (left <= 0 && st === 'run') { clearInterval(T); const cl = calls.slice(), blob = await stopRec(); countBlock(id, blob, secs, setN || bi + 1, cl); if (st !== 'run') return; nextBlock(); }
    }, 250);
  };
  const nextBlock = () => {
    if (goal) { if (stopAsked) return end(); return rest(SFAST ? 3 : 15, () => runBlock()); }
    bi++; if (bi >= blocks.length) return end();
    rest(SFAST ? 3 : 15, () => runBlock());
  };
  const rest = (s, then) => { // short break between blocks: grab water, walk to the next spot
    st = 'rest'; let n = s; hud({ bl: 'Water break', sp: goal ? `Next: set ${setN + 1}` : `Next: ${name(blocks[bi].id)}`, t: mmss(n), nx: goal ? `Counted: ${made} of ${goal} makes` : '' });
    VO.say(goal ? `Break. Set ${setN + 1} in ${s} seconds.` : `Break. ${name(blocks[bi].id)} in ${s} seconds.`);
    clearInterval(T); T = setInterval(() => { n--; hud({ t: mmss(n) }); if (n <= 3 && n > 0) VO.say(String(n)); if (n <= 0) { clearInterval(T); if (goal && stopAsked) return end(); st = 'run'; then(); } }, 1000);
  };
  const end = async () => {
    if (st === 'counting' || st === 'done') return; st = 'counting'; clearInterval(T); if (rec && rec.state !== 'inactive') { const blob = await stopRec(); const id = goal ? 's-goal' : blocks[Math.min(bi, blocks.length - 1)].id; const secs = Math.round((Date.now() - t0) / 1000); if (secs > 20) countBlock(id, blob, secs, setN || bi + 1, calls.slice()); }
    CAM.stop(); R.keepAwake(false);
    VO.say(VO.m === 'hype' ? "That's the session. Let's go to the tape." : 'Session done. Counting your last block.', true);
    el.querySelector('.cam-vw').hidden = true;
    el.querySelector('.cam-p').innerHTML = `<div class="ss-res"></div>`; drawResults();
    await queue;
    const scored = results.filter(r => r.id !== 's-warm'), smk = scored.reduce((a, r) => a + r.mk, 0), sat = scored.reduce((a, r) => a + r.at, 0);
    if (!goal && sat >= 10) { stars = starsFor(lvl, pctOf(smk, sat)); moved = lvlAfter(lvl, stars); VO.say(moved ? `${stars} stars. ${LVLS.indexOf(moved) > LVLS.indexOf(lvl) ? 'You are moving up to' : 'Next session we drop back to'} ${moved}.` : `${stars} ${stars === 1 ? 'star' : 'stars'}.`); }
    try { grindTotal = await drills.grind(ME.id); } catch (e) { /* offline */ }
    st = 'done'; drawResults(); track('session_done', { goal, lvl, blocks: results.length, stars, moved });
  };
  const drawResults = () => {
    const box = el.querySelector('.ss-res'); if (!box) return;
    const S = coachStats(rs), mk = results.reduce((a, r) => a + r.mk, 0), at = results.reduce((a, r) => a + r.at, 0), pending = st !== 'done';
    const rows = results.map(r => { const prev = S.last[r.id]; return `<div class="cp"><span class="cp-n">${r.ok && r.at ? '✓' : '!'}</span><span class="cp-t"><b>${esc(name(r.id))}${goal ? ' · set ' + r.n : ''}</b><span class="mu">${r.ok && !r.at ? 'No shots seen in this block. Check that the rim and net stay in view.' : r.ok ? `${r.mk}/${r.at} · ${pctOf(r.mk, r.at)}%${prev && !goal ? ` · last time ${pctOf(prev.makes, prev.attempts)}%` : ''}${r.saved ? (r.verified ? ' · saved with video' : ' · saved') : ''}` : 'Could not count this video'}</span></span></div>`; }).join('');
    const gp = mk + 10 * results.filter(r => r.saved).length;
    box.innerHTML = `<div class="dr-res"><div class="dr-big">${mk}/${at}</div><p class="mu">${pctOf(mk, at)}% · ${goal ? `${made.toLocaleString()} of ${goal.toLocaleString()} makes today` : 'today\'s session'}</p>
      ${pending ? '<p class="mu ss-wait">Counting your shots from the video… keep this screen open.</p>' : `${stars != null ? `<p class="ss-st">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></p><p class="mu ss-lvn">${moved ? (LVLS.indexOf(moved) > LVLS.indexOf(lvl) ? `Level up! Next session is ${moved[0].toUpperCase() + moved.slice(1)}.` : `Next session drops back to ${moved[0].toUpperCase() + moved.slice(1)} to rebuild. You'll be back.`) : esc(lvlNote(lvl))}</p>` : ''}<p class="ss-gp">+${gp} Grind Points${grindTotal != null ? ` · ${grindTotal.toLocaleString()} total` : ''}</p>`}</div>
      <div class="list cplan">${rows || (pending ? '' : '<p class="mu">Blocks shorter than 20 seconds are not saved.</p>')}</div>
      ${pending ? '' : `${nextField()}<div class="rv-nav"><button class="btn g" data-card>Score card</button><button class="btn" data-x>Done</button></div>`}`;
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.vo !== undefined) { VO.next(); b.outerHTML = voChip(); return; }
    if (b.dataset.card !== undefined) { const mk = results.reduce((a, r) => a + r.mk, 0), at = results.reduce((a, r) => a + r.at, 0); return shareCard({ id: 'session', name: goal ? `${goal} Make Goal` : "Today's Session", kind: 'shots', n: at }, mk, at, true, true); }
    if (b.dataset.end !== undefined) { if (!confirmIn(b)) return; return end(); }
    if (b.dataset.x !== undefined) { if ((st === 'run' || st === 'rest' || st === 'counting') && !confirmIn(b)) { const w = el.querySelector('.ss-wait'); if (w && st === 'counting') w.textContent = 'Leaving now skips the blocks still being counted.'; return; } LIVE_OV.delete(kill); kill(); return route(); }
    if (b.dataset.go !== undefined && st === 'setup' && rim && CAM.ok) {
      st = 'run'; R.keepAwake(true); el.classList.add('rec-only'); el.querySelector('.ss-hud').hidden = false; el.querySelector('.cam-ring').classList.add('live');
      el.querySelector('.cam-p').innerHTML = `<p class="cam-msg">Recording. Just play: the voice calls your spots and the clock runs itself.</p><div class="rv-nav"><button class="btn g" data-end>${goal ? 'Stop for now' : 'End session early'}</button></div>`;
      runBlock();
    }
  });
}

// ---------- Home workouts: no court needed. Bodyweight and core moves from the book Get in Game Shape (Higher Than 7 Athlete, Book 1).
let WOMOD = null; const woLoad = async () => WOMOD || (WOMOD = await import('./workouts.js?v=' + APP_V));
const woCamOn = () => { try { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && localStorage.getItem('jm.wocam') !== '0'; } catch (e) { return false; } };
const woSlotOf = t => { const a = t.closest('a[href*="#/workout/"]'), id = a ? (/#\/workout\/([^?]+)/.exec(a.getAttribute('href')) || [])[1] : decodeURIComponent((/#\/workout\/([^?]+)/.exec(location.hash) || [])[1] || ''); const j = WOMOD && WOMOD.JOURNEY.find(x => x.id === id); return slotFor({ id, kind: j ? j.kind : '' }); };
const woLvl = () => { try { return localStorage.getItem('jm.wolvl') === 'p' ? 'p' : 'r'; } catch (e) { return 'r'; } };
// "3x10", "2x30s", "3x8/side", "20s/side", "8" -> {sets, n, secs, side}
function woParse(t) { const tk = /^(\d+)x=(.+)$/.exec(String(t).trim()); if (tk) return { sets: +tk[1], n: 0, secs: 0, side: / each side$/.test(tk[2]), text: tk[2] === '1' || tk[2] === '1 each side' ? '1 rep' + (/side/.test(tk[2]) ? ' each side' : '') : tk[2] }; const m = /^(?:(\d+)x)?(\d+)(s)?(\/side)?$/.exec(String(t).trim()); if (!m) return { sets: 1, n: 0, secs: 0, side: false, raw: t }; const n = +m[2]; return { sets: +(m[1] || 1), n: m[3] ? 0 : n, secs: m[3] ? n : 0, side: !!m[4] }; }
const woTgt = p => p.text ? p.text : p.secs ? `${p.secs} sec${p.side ? ' each side' : ''}` : `${p.n} ${p.n === 1 ? 'rep' : 'reps'}${p.side ? ' each side' : ''}`;
// Flatten a workout into steps the player walks through.
function woSteps(w, lvl) {
  const S = [];
  for (const it of w.items) {
    if (it.circuit) { const R = it.rounds || it[lvl]; for (let r = 1; r <= R; r++) it.items.forEach((x, j) => { const p = woParse(x.t || x[lvl]); S.push({ key: x.key, label: x.label, note: x.note || (j === 0 && r === 1 ? it.note : ''), p, set: `Round ${r} of ${R}`, rest: j === it.items.length - 1 ? (r < R ? it.rest : 0) : (x.rest || 0) }); }); continue; }
    const p = woParse(it.t || it[lvl]); for (let s = 1; s <= p.sets; s++) S.push({ key: it.key, label: it.label, note: it.note, p, set: `Set ${s} of ${p.sets}`, rest: it.rest });
  }
  // New move every set: go round the moves, never the same kind twice in a row, instead of every set of one move before the next. Rests are shorter because that muscle gets a break while you do the others.
  if (woMix() && !w.items.some(x => x.circuit)) {
    const G = w.items.map(() => []); let k = 0; for (const it of w.items) { const n = woParse(it.t || it[lvl]).sets; G[w.items.indexOf(it)] = S.slice(k, k + n); k += n; }
    const mx = Math.max(...G.map(g => g.length)), out = []; if (G.filter(g => g.length).length > 1 && mx > 1) {
      for (let r = 0; r < mx; r++) { const left = G.map((g, gi) => ({ s: g[r], gi })).filter(x => x.s); while (left.length) { const p = out[out.length - 1], i = Math.max(0, left.findIndex(x => !p || (WOFAM(x.s.key) !== WOFAM(p.key) && x.s.key !== p.key))), x = left.splice(i, 1)[0].s; out.push({ ...x, set: `Round ${r + 1} of ${mx}`, rest: woRest(x.rest) }); } }
      out[out.length - 1].rest = 0; return out; } }
  S[S.length - 1].rest = 0; return S;
}
const woMix = () => { try { return localStorage.getItem('jm.woorder') !== 'sets'; } catch (e) { return true; } };
const WOFAM = k => /squat|snap|wall_sit|sit/.test(k) && !/split|skater/.test(k) ? 'squat' : /lunge|split|skater_sq/.test(k) ? 'lunge' : /bridge|rdl|ham_/.test(k) ? 'hinge' : /push|plank_tap|shoulder_tap/.test(k) ? 'push' : /plank|dead|hollow|vup|bird|mtn/.test(k) ? 'core' : /yw|super|towel/.test(k) ? 'pull' : k;
const woRest = r => r >= 90 ? 60 : r >= 60 ? 30 : r >= 45 ? 30 : r;
const woSecs = p => { const mi = p.text && /([\d.]+) mi/.exec(p.text); return mi ? +mi[1] * 540 : p.text ? (/yd/.test(p.text) ? 12 : /max/.test(p.text) ? 40 : 30) : (p.secs || p.n * 3.5) * (p.side ? 2 : 1); };
const woMins = (w, lvl) => Math.max(5, Math.round(woSteps(w, lvl).reduce((a, s) => a + woSecs(s.p) + 8 + s.rest, 0) / 60));
const woNm = (s, WEX) => s.label || WEX[s.key].name;
const woBook = B => `<a class="card wo-book" href="${esc(B.url)}" target="_blank" rel="noopener"><img src="${esc(B.cover)}" alt="${esc(B.title)} book cover" loading="lazy"><span><span class="eyebrow">FROM THE BOOK</span><b>${esc(B.title)}</b><span class="mu">${esc(B.sub)}. The full 90-day program: three phases (Foundation, Build, Peak), a weekly run that builds to 5 miles and a six-test Combine. Every workout here comes from the book.</span><span class="wo-more">See the book ›</span></span></a>`;
// Journey: the book's 90 days as one trail. Day 1 is Monday's workout, every 7th day is rest (Days 28, 56 and 84 close a phase),
// Day 90 is the Combine. Each workout day finished moves you one step; rest days pass on their own.
const JPH = [[1, 28, 'Foundation', 'Build the base. Own the positions.'], [29, 56, 'Build', 'Add load. Add speed. Add intent.'], [57, 84, 'Peak', 'Express it. Fast, explosive, game ready.'], [85, 90, 'Finals Week', 'Prove it. The Combine on Day 90.']];
const jNode = n => (WOMOD && WOMOD.JOURNEY[n - 1]) || { n, t: 'rest' }; // from the book: every day of the 90
const jNextWo = m => { while (m < 90 && jNode(m).t !== 'wo') m++; return Math.min(m, 90); };
const jDid = (ids, d) => ids.has(d.id) || (d.alt && ids.has(d.alt));
// Walk your workout history in date order. A day moves you forward only if you did that day's workout.
function jProg(rs) {
  const byDay = new Map(); (rs || []).filter(r => /^(wo|j)-/.test(r.drill_id)).map(r => ({ k: dkey(new Date(r.created_at)), id: r.drill_id, t: +new Date(r.created_at) })).sort((x, y) => x.t - y.t).forEach(r => { if (!byDay.has(r.k)) byDay.set(r.k, new Set()); byDay.get(r.k).add(r.id); });
  const tk = dkey(new Date()); let n = jNextWo(1), today = 0;
  let fin = false; for (const [k, ids] of byDay) { if (!fin && jDid(ids, jNode(n))) { if (k === tk) today = n; if (n >= 90) fin = true; else n = jNextWo(n + 1); } }
  return today ? { day: today, doneToday: true } : { day: n, doneToday: false };
}
const dkey = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
function woStats(rs) {
  // One streak for everything: court drills and home workouts both count (same streak and freezes as the Train tab).
  const all = rs || [], w = all.filter(r => /^(wo|j)-/.test(r.drill_id)), days = new Set(w.map(r => dkey(new Date(r.created_at)))), any = new Set(all.map(r => dkey(new Date(r.created_at))));
  const today = new Date(), n = streakInfo(all).n;
  const mon = new Date(today); mon.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const week = [...Array(7)].map((_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return { l: 'MTWTFSS'[i], done: any.has(dkey(x)), today: dkey(x) === dkey(today) }; });
  const J = jProg(all);
  return { streak: n, total: w.length, day: J.day, doneToday: J.doneToday, workedToday: days.has(dkey(today)), trainedToday: any.has(dkey(today)), week, pts: w.reduce((a, r) => a + (r.makes || 0) + 10, 0) };
}
async function woToday(box, rs) {
  if (!box) return; const { JW } = await woLoad();
  const st = woStats(rs), node = jNode(st.day), w = JW[node.id];
  const dots = `<div class="wo-wk">${st.week.map(x => `<span class="${x.done ? 'on' : ''}${x.today ? ' td' : ''}">${x.l}</span>`).join('')}</div>`;
  const sub = st.doneToday ? 'Done for today. Come back tomorrow for the next day.' : st.workedToday ? `You trained today, so your streak is safe. Do ${esc(w.name)} to finish Day ${st.day}.` : `⏱ About ${woMins(w, 'r')} min · ${esc(w.space)}`;
  box.innerHTML = `<div class="card wo-today"><div class="wo-th"><span class="wo-day">TODAY · JOURNEY DAY ${st.day} OF 90</span><span class="wo-stk">🔥 ${st.streak}</span></div>
    <b class="wo-tn">${esc(w.name)}</b><span class="mu">${sub}</span>
    ${st.doneToday ? '' : st.day > J_FREE && !(await hasBook()) ? `<a class="btn w" href="#/journey">🔒 Unlock Day ${st.day} with your book code</a>` : `<a class="btn w" href="#/workout/${w.id}?go=1">Start Day ${st.day}</a>`}
    ${dots}<div class="wo-tf"><span class="mu">Get in Game Shape · ${st.day <= 28 ? 'Foundation' : st.day <= 56 ? 'Build' : st.day <= 84 ? 'Peak' : 'Finals Week'}</span><a href="#/journey">See your Journey ›</a></div>
    <a class="wo-tf2" href="#/workouts">No court and no room to run? Home workouts ›</a></div>`;
}
const J_FREE = 7; let BOOKS = null;
const hasBook = async () => { if (!ME) return false; if (BOOKS == null) BOOKS = await books.mine().catch(() => []); return BOOKS.includes('gs1'); };
function unlockSheet(after) {
  const el = document.createElement('div'); el.className = 'jt';
  el.innerHTML = `<div class="jt-card"><button class="jt-x" aria-label="Close">Close</button><span class="eyebrow" style="margin-top:22px;display:block">DAYS ${J_FREE + 1} TO 90</span><h2 class="jt-h">Unlock the full Journey</h2>
    <p class="jt-p">The first ${J_FREE} days are free. The rest of the 90-day program comes with the book <b>Get in Game Shape</b>. Your code is in the book on page 17 (What You Need), in the box called "Your Journey in the Jamoja App".</p>
    <input class="in" data-code placeholder="Book code" autocapitalize="characters" autocomplete="off" style="width:100%;margin-bottom:10px"><p class="mu" data-msg style="font-size:13px;margin:0 0 10px"></p>
    <div class="jt-btns"><button class="btn g" data-get>Get the book</button><button class="btn" data-ok>Unlock</button></div></div>`;
  document.body.append(el);
  el.querySelector('.jt-x').onclick = () => el.remove();
  el.querySelector('[data-get]').onclick = () => window.open(WOMOD.BOOK.url, '_blank', 'noopener');
  el.querySelector('[data-ok]').onclick = async () => { const b = el.querySelector('[data-ok]'), m = el.querySelector('[data-msg]'); if (!ME) return go('#/login?mode=up&next=%23%2Fjourney');
    b.disabled = true; try { await books.redeem(el.querySelector('[data-code]').value); BOOKS = null; track('book_unlock', { b: 'gs1' }); el.remove(); toast('Unlocked. All 90 days are yours.'); after && after(); } catch (e) { m.textContent = e.message; b.disabled = false; } };
}
async function journeyPage() {
  const { JW, BOOK } = await woLoad();
  const rs = ME ? await drills.mine(ME.id).catch(() => []) : []; const st = woStats(rs), cur = st.day, own = await hasBook();
  const name = id => (JW[id] || {}).name || '';
  const node = n => { const d = jNode(n), past = n < cur || (n === cur && st.doneToday), now = n === cur && !st.doneToday, x = [0, 38, 62, 38, 0, -38, -62, -38][n % 8];
    const ico = d.t === 'rest' ? (d.phaseEnd ? '🏅' : '😴') : past ? '✓' : n > J_FREE && !own ? '🔒' : d.kind === 'combine' ? '🏆' : d.kind === 'run' ? '🏁' : String(n);
    const lbl = d.t === 'rest' ? (d.phaseEnd ? 'Phase done · rest' : 'Rest') : name(d.id);
    return `<div class="jn-row" style="--x:${x}px"><button class="jn ${d.t} ${d.kind || ''} ${past ? 'done' : now ? 'now' : 'lock'}" data-n="${n}" aria-label="Day ${n}: ${esc(lbl)}">${ico}</button><span class="jn-l"><b>Day ${n}</b> ${esc(lbl)}</span>${now && d.t === 'wo' ? `<a class="jn-bonus" href="#/session">🏀 Court bonus: today's session ›</a>` : ''}</div>`; };
  V.innerHTML = `<h1>Journey</h1><p class="mu" style="margin-top:-4px">90 days to get in game shape. One step a day. Home workouts move you forward, court sessions keep your streak alive.</p>
    ${own ? '' : `<button class="card bdl j-unl" data-unl>📖 <b>Have the book?</b><span class="mu">Days 1 to ${J_FREE} are free. Enter your book code to unlock all 90 ›</span></button>`}
    <div class="j-stats"><div><b>🔥 ${st.streak}</b><span>day streak</span></div><div><b>${cur}</b><span>of 90 days</span></div><div><b>⚡ ${st.pts}</b><span>workout points</span></div></div>
    ${ME ? (st.total ? '<button class="btn w j-post" data-jpost>📸 Post my Journey to my story</button>' : '') : '<a class="card bdl" href="#/login?mode=up&next=%23%2Fjourney">Sign up free to save your Journey ›</a>'}
    ${JPH.map(([a, b, nm, tag]) => `<div class="j-ph"><span class="wo-day">DAYS ${a} TO ${b}</span><b>${nm}</b><span class="mu">${tag}</span></div><div class="j-trail">${Array.from({ length: b - a + 1 }, (_, k) => node(a + k)).join('')}</div>`).join('')}
    ${woBook(BOOK)}`;
  const me = V.querySelector('.jn.now') || V.querySelector(`.jn[data-n="${cur}"]`); if (me) setTimeout(() => me.scrollIntoView({ block: 'center' }), 50);
  const ub = V.querySelector('[data-unl]'); if (ub) ub.onclick = () => unlockSheet(() => journeyPage());
  const jp = V.querySelector('[data-jpost]'); if (jp) jp.onclick = async () => { jp.disabled = true; jp.textContent = 'Posting…';
    try { const { WEX } = await woLoad(); const M = await woLoad(), last = rs.find(r => /^(wo|j)-/.test(r.drill_id)), lid = last && last.drill_id;
      const w = (lid && (M.JW[lid] || M.WORKOUTS.find(x => x.id === lid))) || M.JW[jNode(cur).id] || { name: 'Get in Game Shape', items: [] };
      const k0 = (w.items || []).map(x => x.key || (x.items && x.items[0] && x.items[0].key)).find(k => k && WEX[k]) || 'squat';
      const day = st.doneToday ? cur : Math.max(1, cur - 1);
      const blob = await woStoryCard({ w, fig: (WEX[k0] || Object.values(WEX)[0]).svg, day, streak: st.streak, pts: st.pts });
      const path = `${ME.id}/stories/${Date.now()}.jpg`; await storage.upload(path, blob, 'image/jpeg'); await stories.add({ kind: 'photo', path, overlay: { items: [], music: null } });
      track('journey_post', { day }); jp.textContent = '✓ Posted to your story'; toast('Posted. Your crew can see your Journey.');
    } catch (e) { jp.disabled = false; jp.textContent = '📸 Post my Journey to my story'; toast('Could not post: ' + (e.message || 'try again')); } };
  V.querySelectorAll('.jn').forEach(b => b.onclick = () => {
    const n = +b.dataset.n, d = jNode(n);
    if (d.t === 'rest') return toast(d.phaseEnd ? `Day ${n} closes a phase. Rest up, the next one starts tomorrow.` : `Day ${n} is a rest day. It passes on its own.`);
    if (n > J_FREE && !own) return unlockSheet(() => journeyPage());
    if (b.classList.contains('lock')) return toast(`Day ${n} unlocks when you finish Day ${cur}.`);
    go(`#/workout/${d.id}${b.classList.contains('now') ? '?go=1' : ''}`);
  });
}
// A story card for your Journey: day, workout, streak and points, with the move's figure.
// The picture people share: their workout, the partner mid-move, their numbers and the song.
async function woStoryCard({ w, hero, fig, day, streak, sets, reps, mins, pts, song, full = true }) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); try { await Promise.all([document.fonts.load("700 100px 'Bebas Neue'"), document.fonts.load('800 50px Inter')]); } catch (e) { /* system fonts */ }
  x.fillStyle = '#0a0a0b'; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W / 2, 860, 60, W / 2, 860, 900); g.addColorStop(0, '#5a2a14'); g.addColorStop(0.5, '#24130c'); g.addColorStop(1, 'rgba(10,10,11,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const hd = n => `700 ${n}px 'Bebas Neue', Oswald, Impact, sans-serif`, bd = (n, k = 800) => `${k} ${n}px Inter, system-ui, sans-serif`;
  const tx = (s, f, y, col, cx = W / 2, max = 960) => { x.font = f; let px = +(/(\d+)px/.exec(f) || [0, 40])[1]; while (x.measureText(s).width > max && px > 20) { px -= 4; x.font = f.replace(/\d+px/, px + 'px'); } x.fillStyle = col; x.textAlign = 'center'; x.fillText(s, cx, y); };
  tx(full ? 'WORKOUT DONE' : 'I GOT TO WORK', hd(64), 215, '#ff5a1f'); tx(w.name.toUpperCase(), hd(168), 365, '#ffffff', W / 2, 980); if (day) tx(`DAY ${day} OF 90`, bd(44), 435, '#c9c9ce');
  if (hero) { x.drawImage(hero, 0, 450, W, 860); const f = x.createLinearGradient(0, 1130, 0, 1310); f.addColorStop(0, 'rgba(10,10,11,0)'); f.addColorStop(1, '#0a0a0b'); x.fillStyle = f; x.fillRect(0, 1130, W, 190); }
  else try { const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fig); await img.decode(); const s = Math.min(860 / img.width, 640 / img.height); x.drawImage(img, (W - img.width * s) / 2, 520 + (640 - img.height * s) / 2, img.width * s, img.height * s); } catch (e) { /* no figure */ }
  const st = [[sets, sets === 1 ? 'SET' : 'SETS'], ...(reps ? [[reps, 'REPS']] : []), [mins, 'MIN'], ...(pts ? [[pts, 'POINTS']] : [])], cw = 960 / st.length; st.forEach(([n, l], i) => { const cx = 60 + cw * (i + 0.5); tx(String(n), hd(150), 1450, '#ffffff', cx, cw - 20); tx(l, bd(36), 1505, '#ff5a1f', cx, cw - 20); });
  if (streak > 1) tx(`🔥 ${streak} day streak`, bd(46), 1595, '#ffffff'); if (song) tx(`♫ ${song.n} by ${song.by}`, bd(42, 700), streak > 1 ? 1662 : 1610, '#c9c9ce');
  tx('JAMOJA', hd(104), 1790, '#ffffff'); tx('Train with me at jamoja.io', bd(38, 600), 1842, '#c9c9ce');
  return await new Promise(ok => c.toBlob(b => ok(b), 'image/jpeg', 0.92));
}
async function workoutsPage() {
  const { WORKOUTS, BOOK } = await woLoad(); const lvl = woLvl();
  V.innerHTML = `<h1>Workouts</h1><p class="mu" style="margin-top:-4px">No court? Train anywhere. Bodyweight and core work that builds a hooper's body, straight from the book.</p><div id="wotd"></div>
    <div class="seg2 wo-lvl"><a href="javascript:void 0" data-l="r" class="${lvl === 'r' ? 'on' : ''}">Rookie</a><a href="javascript:void 0" data-l="p" class="${lvl === 'p' ? 'on' : ''}">Pro</a></div>
    ${SND.songs.length ? `<a class="card wo-songs" href="#/songs"><span>♫</span><span><b>Workout songs</b><span class="mu">${SND.songs.length} original tracks by AnisBuilds</span></span><span class="wo-more">Listen ›</span></a>` : ''}
    <div class="wo-list">${WORKOUTS.map(w => `<a class="card wo-card" href="#/workout/${w.id}"><span class="wo-day">${esc(w.day)}</span><b>${esc(w.name)}</b><span class="mu">${esc(w.blurb)}</span><span class="wo-meta">⏱ ${woMins(w, lvl)} min · 🏠 ${esc(w.space)}</span></a>`).join('')}</div>
    ${woBook(BOOK)}<p class="mu wo-fine">Rookie uses the book's Week 1 numbers, Pro uses Week 3. Stop if anything hurts, and young athletes should train with an adult around.</p>`;
  V.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { try { localStorage.setItem('jm.wolvl', b.dataset.l); } catch (e) { /* private mode */ } workoutsPage(); });
  if (ME) drills.mine(ME.id).then(rs => woToday(V.querySelector('#wotd'), rs)).catch(() => {}); else woToday(V.querySelector('#wotd'), []).catch(() => {});
}
const woHow = x => `<div class="wo-how"><ol>${x.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p><b>Cues:</b> ${x.cues.map(esc).join(' ')}</p><p><b>Avoid:</b> ${esc(x.mistake)}</p><p><b>Easier:</b> ${esc(x.easier)}</p><p><b>Harder:</b> ${esc(x.harder)}</p></div>`;
async function workoutPage(id) {
  const { WORKOUTS, WEX, BOOK, JW } = await woLoad(); const w = WORKOUTS.find(x => x.id === id) || JW[id]; if (!w) return go('#/workouts');
  if (w.book && +id.slice(2) > J_FREE && !(await hasBook())) { go('#/journey'); return setTimeout(() => unlockSheet(() => go('#/workout/' + id)), 300); }
  const lvl = woLvl(); track('workout_view', { w: id, lvl });
  const row = (x, circ) => { const e = WEX[x.key]; const p = woParse(x.t || x[lvl]); return `<details class="wo-mv"><summary><span class="wo-fig">${e.svg}</span><span><b>${esc(x.label || e.name)}</b><span class="mu">${circ ? woTgt(p) : `${p.sets} x ${woTgt(p)}`}${x.note ? ' · ' + esc(x.note) : ''}</span></span></summary>${woHow(e)}</details>`; };
  V.innerHTML = `<a class="mu" href="${w.book ? '#/journey' : '#/workouts'}">‹ ${w.book ? 'Journey' : 'Workouts'}</a><span class="wo-day" style="display:block;margin-top:10px">${esc(w.day)}${w.book ? ' · Journey' : ` · ${lvl === 'p' ? 'Pro' : 'Rookie'}`}</span><h1 style="margin-top:2px">${esc(w.name)}</h1><p class="mu">${esc(w.blurb)}</p><p class="wo-meta">⏱ About ${woMins(w, lvl)} min · 🏠 ${esc(w.space)}</p>
    <label class="wo-camt"><input type="checkbox" data-cam ${woCamOn() ? 'checked' : ''}> <span><b>📷 Camera counts my reps</b><span class="mu">Prop your phone up and Jamoja counts squats, lunges, push-ups and jumps for you. The picture stays on your phone. It is never recorded or uploaded.</span></span></label>
    <label class="wo-camt"><input type="checkbox" data-vcm> <span><b>🎤 Voice commands</b><span class="mu">Say ${VCL} so you don't have to touch the screen. Your phone's own speech service turns your words into text. You can also hold one hand above your head for next.</span></span></label>
    <button class="btn w wo-go">Start workout</button><p class="mu" style="font-size:13px;margin:8px 0 4px">Start with 2 to 3 minutes of easy movement: jumping jacks, inchworms and a few bodyweight squats. Stop if anything hurts, and check with a doctor first if you have an injury or a health condition. Young athletes should train with an adult around.</p>
    <h2>The moves <span class="mu" style="font-size:14px;font-weight:600">tap one to see how</span></h2>
    ${w.items.map(it => it.circuit ? `<div class="wo-circ"><b>Circuit · ${it.rounds || it[lvl]} rounds</b><span class="mu">${it.note ? esc(it.note) + ' ' : ''}Rest ${it.rest} sec after each round.</span>${it.items.map(x => row(x, true)).join('')}</div>` : row(it)).join('')}
    ${w.after ? `<p class="mu">${esc(w.after)}</p>` : ''}${woBook(BOOK)}`;
  const cb = V.querySelector('[data-cam]'); cb.onchange = () => { try { localStorage.setItem('jm.wocam', cb.checked ? '1' : '0'); } catch (e) { /* private mode */ } };
  const vb = V.querySelector('[data-vcm]'); try { vb.checked = localStorage.getItem('jm.wovoice') === '1'; } catch (e) { /* private mode */ } vb.onchange = () => { try { localStorage.setItem('jm.wovoice', vb.checked ? '1' : '0'); } catch (e) { /* private mode */ } };
  V.querySelector('.wo-go').onclick = () => vcIntro(() => woPlay(w, WEX, lvl, cb.checked));
  if (qs().get('go') === '1') { history.replaceState(null, '', '#/workout/' + id); woPlay(w, WEX, lvl, woCamOn()); }
}
// First workout on this phone: show what you can say before it starts.
const VCL = '“next”, “skip”, “pause”, “let’s go” or “next song”';
function vcIntro(start) {
  let seen = '1'; try { seen = localStorage.getItem('jm.vcintro'); localStorage.setItem('jm.vcintro', '1'); } catch (e) { /* private mode */ } if (seen) return start();
  const can = canListen(), s = document.createElement('div'); s.className = 'vci'; s.innerHTML = `<div class="vci-c" role="dialog" aria-modal="true" aria-label="Hands-free commands"><h2>Train hands-free</h2><p class="mu">You don't have to touch your phone.</p><dl>${can ? [['“Next”', 'Next move, or end a rest'], ['“Skip”', 'Skip this set'], ['“Pause”', 'Stop the clock'], ['“Let’s go”', 'Start again'], ['“Next song”', 'Change the music']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('') : ''}<div><dt>✋ One hand up</dt><dd>Hold it for a second for next</dd></div></dl>${can ? '<button class="btn w wo-go" data-v="1">Turn on voice and start</button><button class="btn w g wo-go" data-v="0">Start without voice</button><p class="mu vci-n">Your phone will ask to use the microphone.</p>' : '<button class="btn w wo-go" data-v="0">Start</button>'}</div>`; document.body.append(s);
  s.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; try { localStorage.setItem('jm.wovoice', b.dataset.v); } catch (x) { /* private mode */ } track('voice_intro', { on: b.dataset.v === '1' }); s.remove(); start(); }); addEventListener('hashchange', () => s.remove(), { once: true });
}
// In Anis's own words: thankful, and always pushing you on.
const PEP = {
  start: ["We back at it. Let's go!", "Today is the day. Let's get it!", "This is your chance to get better. Let's go!", "Thank you for showing up today. Let's work.", "Let's go! You got this."],
  push: ["Let's keep going. I'm right here with you.", "Sky is the limit. Keep pushing.", "Heart of a warrior. Let's go!", "I see you working. Keep it up!", "You came to win. Finish strong.", "I'm proud of you. Stay with me.", "Come on. Stay with me.", "Keep going. You've got more in you.", "Don't rush it. Do it right.", "This is the part where people quit. Not you.", "Nobody's watching. That's why it counts.", "Breathe. You've got this.", "Fourth quarter. You're tired. Finish anyway.", "Own every rep.", "Hard work beats talent when talent doesn't work hard.", "You're stronger than you were yesterday."],
  rest: ["Appreciate you. Great work.", "Thank you for putting in the work.", "Appreciate you more than you know. Let's keep going.", "You showed up. I respect that.", "That was awesome. Breathe. We go again.", "It only gets bigger and better from here.", "Much love. You're doing great.", "Shake it out. Get your breath back.", "Good set. That's how it's done.", "Get some water if you need it.", "Think about the next set. See it before you do it.", "One step at a time. That's how you get there.", "You could be on the couch right now. You're not."],
  half: ["Halfway there. Let's go!"], last: ["Last one. Let's finish strong!"],
  done: ["That's a wrap! Appreciate you.", "You showed up and showed out! Let's go!", "Thank you for working out with me. I appreciate you.", "Awesome work today. Can't wait till next time!"], clean: ["You didn't skip one. That's what I'm talking about!"], short: ["Appreciate you for showing up. We'll get it next time."],
};
// Goes through every line before repeating one, and never the same line twice in a row, even from one workout to the next. Recorded lines come first; if none of them are recorded, the words show on screen.
const PBAG = {}; const pepLine = k => { const all = PEP[k] || [], rec = all.filter(x => COACH.full(x)), L = rec.length ? rec : all; if (!L.length) return ''; let last = ''; try { last = localStorage.getItem('jm.pep.' + k) || ''; } catch (e) { /* private mode */ }
  let b = (PBAG[k] || []).filter(x => L.includes(x)); if (!b.length) b = L.slice().sort(() => Math.random() - 0.5); if (b.length > 1 && b[b.length - 1] === last) b.unshift(b.pop()); else if (b[b.length - 1] === last && L.length > 1) b = L.filter(x => x !== last).sort(() => Math.random() - 0.5);
  const x = b.pop(); PBAG[k] = b; try { localStorage.setItem('jm.pep.' + k, x); } catch (e) { /* private mode */ } return x; };
// ---- The player. IC: its icons. Used by the bar in a workout, the full player sheet and the songs page.
const MI = { like: '<path d="M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.1-8.5 11.2-8.5 11.2z"/>', prev: '<path d="M18 5l-9 7 9 7zM5.4 5H8v14H5.4z"/>', next: '<path d="M6 5l9 7-9 7zM16 5h2.6v14H16z"/>', play: '<path d="M8 5l11 7-11 7z"/>', pause: '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>', coach: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9.2a4 4 0 0 1 0 5.6M19 6.8a7.4 7.4 0 0 1 0 10.4"/>', quiet: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>' };
const coachSet = on => { try { localStorage.setItem('jm.voice', on ? 'coach' : 'off'); } catch (e) { /* private mode */ } if (!on) VO.stop(); dispatchEvent(new Event('jm-voice')); };
const mib = (k, lab, o = {}) => `<button type="button" data-m="${o.m || k}" aria-label="${lab}"${o.on != null ? ` aria-pressed="${!!o.on}"` : ''} class="${o.c || ''}${o.on ? ' on' : ''}"><svg viewBox="0 0 24 24" class="${k === 'like' ? '' : 'f'}">${MI[k]}</svg></button>`;
const mss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function mAct(k, b) { const c = SND.now; if (k === 'play') SND.toggle(); else if (k === 'next') SND.next(); else if (k === 'prev') SND.prev(); else if (k === 'like' && c) SND.like(c.id); else if (k === 'dj') { SND.dj = !SND.dj; toast(SND.dj ? 'Songs blend into each other' : 'Songs play one at a time'); } else if (k === 'q') SND.jump(b.dataset.id); else return false; return true; }
// The full player: cover, position, controls, and what's coming up.
function musicPlayer() {
  const el = document.createElement('div'); el.className = 'mp'; let drag = false;
  const draw = () => { const c = SND.now, on = SND.playing; if (!c) { el.innerHTML = ''; return; } const hue = [...c.id].reduce((a, x) => a * 31 + x.charCodeAt(0) >>> 0, 7) % 360, up = SND.queue.slice(1, 7);
    el.innerHTML = `<div class="mp-art ${on ? 'on' : ''}" style="--h:${hue}" aria-hidden="true">${'<i></i>'.repeat(9)}</div><div class="mp-t"><span><b>${esc(c.n)}</b><span>${esc(c.by)} · ${esc(c.m)} · ${c.bpm} BPM</span></span>${mib('like', 'Like this song', { on: SND.liked(c.id) })}</div>
      <input type="range" class="mp-r" min="0" max="1000" value="0" aria-label="Position in the song"><div class="mp-s"><span>0:00</span><span>${mss(c.secs)}</span></div>
      <div class="mp-c">${mib('prev', 'Song before')}${mib(on ? 'pause' : 'play', on ? 'Pause' : 'Play', { m: 'play', c: 'big' })}${mib('next', 'Next song')}</div>
      <button type="button" class="mp-dj ${SND.dj ? 'on' : ''}" data-m="dj" aria-pressed="${SND.dj}"><b>DJ mix</b><span>${SND.dj ? 'On. Songs blend on the beat.' : 'Off. Songs play one at a time.'}</span><i></i></button>
      ${up.length ? `<h2>Up next</h2><div class="mp-q">${up.map(s => `<button type="button" data-m="q" data-id="${s.id}"><b>${esc(s.n)}</b><span>${esc(s.m)} · ${s.bpm} BPM</span></button>`).join('')}</div>` : ''}`; time(); };
  const time = () => { const r = el.querySelector('.mp-r'); if (!r || drag) return; const { at, of } = SND.time; r.value = of ? Math.round(at / of * 1000) : 0; r.style.setProperty('--p', r.value / 10 + '%'); el.querySelector('.mp-s span').textContent = mss(Math.min(at, of)); };
  el.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b && mAct(b.dataset.m, b)) e.stopPropagation(); });
  el.addEventListener('input', e => { if (e.target.matches('.mp-r')) { drag = true; e.target.style.setProperty('--p', e.target.value / 10 + '%'); } }); el.addEventListener('change', e => { if (e.target.matches('.mp-r')) { drag = false; SND.seek(e.target.value / 1000); } });
  const off = SND.on(draw), tm = setInterval(time, 500); draw(); return { el, off() { off(); clearInterval(tm); } };
}
// The music bar at the bottom of a workout. Tap the song name to open the full player.
function woMusic(open, coach) {
  const el = document.createElement('div'); el.className = 'wop-mus'; if (!SND.songs.length) el.hidden = true;
  const draw = () => { const c = SND.now, on = SND.playing, have = c && (on || SND.time.at > 0); el.innerHTML = `<button type="button" class="wm-o" data-m="open" aria-label="Open the music player"><span class="wm-eq ${on ? 'on' : ''}" aria-hidden="true"><i></i><i></i><i></i></span><span class="wm-t">${have ? `<b>${esc(c.n)}</b><span>${on ? esc(c.by) : 'Paused'}</span>` : '<b>Music off</b><span>Tap play to turn it on</span>'}</span></button>
    ${coach ? `<button type="button" class="wm-v ${VO.m !== 'off' ? 'on' : ''}" data-m="voice" aria-pressed="${VO.m !== 'off'}" aria-label="Coach voice"><svg viewBox="0 0 24 24">${VO.m !== 'off' ? MI.coach : MI.quiet}</svg><small>Coach</small></button>` : ''}${have ? (coach ? '' : mib('like', 'Like this song', { on: SND.liked(c.id) })) + mib('prev', 'Song before') : ''}${mib(on ? 'pause' : 'play', on ? 'Pause music' : 'Play music', { m: 'play' })}${have ? mib('next', 'Next song') : ''}`; };
  el.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; e.stopPropagation(); if (b.dataset.m === 'open') open(); else if (b.dataset.m === 'voice') { const on = VO.m === 'off'; coachSet(on); track('workout_opt', { n: 'voice', on }); toast(on ? 'Coach on' : 'Coach off. Music keeps playing.'); } else mAct(b.dataset.m, b); });
  const un = SND.on(draw); addEventListener('jm-voice', draw); const off = () => { un(); removeEventListener('jm-voice', draw); }; draw(); return { el, off };
}
// A small bar that follows you around Jamoja while songs play outside a workout.
let MBAR = null;
function miniBar() {
  const show = SND.where === 'songs' && SND.now && !/^#\/songs/.test(location.hash) && !document.querySelector('.wop');
  if (!show) { if (MBAR) { MBAR.off(); MBAR.el.remove(); MBAR = null; } return; } if (MBAR) return;
  MBAR = woMusic(() => go('#/songs')); MBAR.el.classList.add('mbar'); const x = document.createElement('button'); const add = () => { if (!MBAR || MBAR.el.contains(x)) return; x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', 'Stop music'); x.onclick = e => { e.stopPropagation(); SND.stop(); miniBar(); }; MBAR.el.append(x); }; document.body.append(MBAR.el); add(); const o2 = SND.on(() => setTimeout(add, 0)), o1 = MBAR.off; MBAR.off = () => { o1(); o2(); };
}
SND.on(() => setTimeout(miniBar, 0)); addEventListener('hashchange', () => setTimeout(miniBar, 50));
addEventListener('jm-cam', () => { if (SND.where === 'songs') SND.stop(); }); // a drill is starting
document.addEventListener('play', e => { if (SND.where === 'songs' && SND.playing && e.target && !e.target.muted && e.target.volume > 0) SND.toggle(false); }, true); // a video with sound
// The music page: play the workout mix, or any song.
function songsPage() {
  const SL = [['core', 'High energy'], ['speed', 'Fast and hard'], ['warm', 'Warm up'], ['strength', 'Heavy'], ['recover', 'Recovery']], all = SL.flatMap(([k]) => SND.songs.filter(s => s.slot === k)), mine = () => SND.songs.filter(s => SND.liked(s.id));
  track('songs_view', {}); const P = musicPlayer();
  V.innerHTML = `<a class="mu" href="#/workouts">‹ Workouts</a><h1 style="margin-top:8px">Music</h1><p class="mu" style="margin-top:-4px">Original songs by AnisBuilds, mixed for training.</p><div class="sg-pl"></div><div class="sg-mx"><button type="button" class="btn" data-mix="core">▶ Workout mix</button><button type="button" class="btn g" data-mix="speed">▶ Fast mix</button><button type="button" class="btn g" data-mix="recover">▶ Recovery</button></div><div class="sg-l0"></div>`;
  V.querySelector('.sg-pl').append(P.el); const L = V.querySelector('.sg-l0');
  const row = s => { const c = SND.now && SND.now.id === s.id && SND.playing && SND.where === 'songs'; return `<div class="sg-r ${c ? 'on' : ''}"><button class="sg-p" data-p="${s.id}" aria-label="${c ? 'Pause' : 'Play'} ${esc(s.n)}"><svg viewBox="0 0 24 24">${c ? MI.pause : MI.play}</svg></button><span><b>${esc(s.n)}</b><span class="mu">${esc(s.m)} · ${s.bpm} BPM · ${mss(s.secs)}</span></span><button class="sg-l ${SND.liked(s.id) ? 'on' : ''}" data-l="${s.id}" aria-label="Like ${esc(s.n)}" aria-pressed="${SND.liked(s.id)}"><svg viewBox="0 0 24 24">${MI.like}</svg></button></div>`; };
  const draw = () => { const m = mine(); L.innerHTML = [...(m.length ? [['Songs you like', m]] : []), ...SL.map(([k, n]) => [n, SND.songs.filter(s => s.slot === k)])].filter(x => x[1].length).map(([n, a]) => `<h2>${n}</h2><div class="list sg">${a.map(row).join('')}</div>`).join(''); };
  V.onclick = null; L.addEventListener('click', e => { const p = e.target.closest('[data-p]'), l = e.target.closest('[data-l]'); if (p) SND.preview(p.dataset.p, all); else if (l) SND.like(l.dataset.l); });
  V.querySelectorAll('[data-mix]').forEach(b => b.onclick = () => { SND.mix(b.dataset.mix); scrollTo({ top: 0, behavior: 'smooth' }); });
  const off = SND.on(draw); draw(); addEventListener('hashchange', () => { off(); P.off(); }, { once: true });
}
function woPlay(w, WEX, lvl, useCam) {
  const S = woSteps(w, lvl); let i = 0, t = 0, tm = 0, paused = false, resting = false, done = false; const t0 = Date.now(); let pts = 0, skips = 0;
  // Runs: a stopwatch counts up while you run, and the time goes on the finish screen.
  let runT0 = 0, runTm = 0; const runs = []; const isRun = s => !!(s.p.text && / mi\b/.test(s.p.text));
  const runClock = () => { clearInterval(runTm); runTm = setInterval(() => { const c = el.querySelector('.wop-run'); if (c && runT0) c.textContent = clock(Math.round((Date.now() - runT0) / 1000)); }, 1000); };
  const el = document.createElement('div'); el.className = 'wop wcam' + (useCam ? '' : ' nocam'); el.innerHTML = '<div class="wop-cam">' + (useCam ? '<div class="wop-feed"></div>' : '') + '<div class="wop-demo"></div><div class="wop-ph" aria-hidden="true"></div><button class="wop-cnt" data-rep hidden></button><div class="wop-tip" hidden></div></div><div class="wop-ui"></div>'; const UI = el.querySelector('.wop-ui'); document.body.append(el); if (window.ResizeObserver) new ResizeObserver(() => el.style.setProperty('--hud', Math.max(0, UI.offsetHeight - 38) + 'px')).observe(UI);
  const jd = WOMOD && WOMOD.JOURNEY.find(x => x.id === w.id); SND.start({ id: w.id, kind: jd ? jd.kind : '' });
  VO.clips = true; if (MBAR) miniBar(); const mus = woMusic(() => openPlayer(), true); el.append(mus.el); let pushI = 0, setAt = Date.now(), pushed = false; document.documentElement.style.overflow = 'hidden'; R.keepAwake(true); track('workout_start', { w: w.id, lvl });
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  // Camera: counts reps for moves it can judge. If it can't start, the workout carries on with the Done button.
  let CAM = null, C = null, got = 0, goal = 0, outAt = 0, wcm = null, setup = !!useCam, seenN = 0;
  const inPic = lm => !!wcm && wcm.wholeBody(lm); // head to feet
  // The camera only counts a whole body. If part of you is cut off, nothing is counted: the coach asks you to step back, on screen and out loud.
  // If it can't, one small line says what it can't see and the partner carries the count, so nobody is stuck. Plenty of people don't have the room.
  let told = 0, cutOff = '', outSince = 0; const STEP = 'Step back until your whole body is in the picture.';
  const stepBack = miss => { cutOff = !miss || done || paused || resting ? '' : miss.includes('body') ? 'I can’t see you' : 'I can’t see your ' + miss[miss.length - 1]; if (!cutOff) return; const ss = setup && el.querySelector('.wop-setst'); if (ss) ss.textContent = cutOff + '. Step back if you have room, or tap start.'; if (!told && !COACH.line) { told = 1; VO.say(STEP); track('cam_step_back', { k: setup ? 'setup' : S[i].key, miss: miss.join() }); } }; // said out loud once per workout
  const noCam = () => { useCam = false; camStop(); el.classList.add('nocam'); el.classList.remove('camoff'); setTimeout(look, 0); const f = el.querySelector('.wop-feed'); if (f) f.remove(); };
  // The workout partner does every move with you. When the camera can't see you, or can't judge the move, the partner sets the pace and the count follows it.
  let PT = null, lead = false, leadTm = 0, seenAt = 0, ptMod = null, repsDone = 0;
  const showMove = () => { const s = setup ? S[0] : resting ? S[i + 1] : S[i]; if (!s) return; const dm = el.querySelector('.wop-demo'), e = WEX[s.key]; if (!dm) return; el.classList.toggle('floor', !!ptMod && ptMod.isFloor(s.key));
    if (!PT || PT.set({ key: s.key, label: s.label || '', note: s.note || '', secs: s.p.secs }) === false) { if (!PT) dm.innerHTML = e.svg; return; } PT.paused = false; PT.flip(false); };
  import('./partner.js?v=' + APP_V).then(M => { if (done || !el.isConnected) return; const dm = el.querySelector('.wop-demo'); dm.innerHTML = ''; PT = M.createPartner(dm, { onRep: () => { if (lead && !paused && !resting && !done && !setup) { ptAt = Date.now(); rep('partner'); } } }); ptMod = M; showMove(); look(); }).catch(e => track('partner_off', { e: String(e).slice(0, 120) }));
  // What's on screen: you with the partner beside you, side by side, the partner big, or just you. At rest the partner always steps forward to show the next move.
  const pref = (k, d) => { try { return localStorage.getItem('jm.' + k) || d; } catch (e) { return d; } }, setPref = (k, v) => { try { localStorage.setItem('jm.' + k, v); } catch (e) { /* private mode */ } };
  const look = () => { const v0 = useCam ? pref('woview', 'me') : 'coach', off = el.classList.contains('camoff'), v = off && v0 !== 'split' ? 'coach' : v0 === 'me' && resting ? 'coach' : v0; for (const k of ['me', 'split', 'coach', 'solo']) el.classList.toggle('v-' + k, k === v); el.classList.toggle('pl', pref('woside', 'r') === 'l'); if (PT) PT.cutout(v === 'me'); if (CAM) CAM.lines = pref('wolines', '1') === '1'; };
  const phTm = setInterval(() => { const b = el.querySelector('.wop-ph'); if (!b) return; const q = PT && !resting && !setup && !paused && !done ? PT.phase : null, x = q && q.t ? q.t + (q.n > 0 ? ' ' + q.n : '') : ''; if (b.textContent !== x) { b.textContent = x; b.classList.toggle('hot', /!/.test(x)); }
    // Always say who is counting, so it is never a mystery.
    const g = el.querySelector('.wop-tip'); if (!g) return; const s = S[i], m = handP ? '✋ Hold it… next' : resting && useCam && pref('wohand', '1') === '1' && !el.classList.contains('camoff') ? (VC ? 'Say “next” or raise a hand to skip' : 'Raise a hand to skip the rest') : !useCam || resting || setup || paused || done ? '' : s && s.p.secs ? 'Timed hold. Follow the clock.' : !goal ? '' : lead ? (cutOff ? cutOff + '. Your partner is counting.' : 'Your partner is counting. Match the pace.') : C && C.inView ? (Date.now() - Math.max(hitAt, setAt + 4000) > 9000 && C.moving > 0.08 ? 'I see you. Go all the way down and up, or tap the number.' : 'Tracking you') : 'Looking for you…'; if (g.dataset.m !== m) { g.dataset.m = m; g.textContent = m; g.hidden = !m; g.classList.toggle('ok', m === 'Tracking you'); } }, 80);
  let PL = null; const sheet = html => { const s = document.createElement('div'); s.className = 'wop-sheet wop-opt'; s.innerHTML = `<div class="wop-shc"><button type="button" class="wop-shx" data-shx aria-label="Close">✕</button>${html}</div>`; s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-shx]')) { e.stopPropagation(); if (PL) { PL.off(); PL = null; } s.remove(); } }); el.appendChild(s); return s; };
  const openPlayer = () => { PL = musicPlayer(); sheet('').querySelector('.wop-shc').append(PL.el); };
  const openOpts = () => { const s = sheet('<h2>Your screen</h2><div class="wop-vs"></div><div class="wop-tg"></div>'); const V4 = [['me', 'Me + partner'], ['split', 'Side by side'], ['coach', 'Partner big'], ['solo', 'Just me']];
    const dr = () => { const v = pref('woview', 'me'); s.querySelector('.wop-vs').innerHTML = V4.map(([k, n]) => `<button type="button" data-vw="${k}" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}"${useCam ? '' : ' disabled'}><i class="vi-${k}"><b></b><u></u></i>${n}</button>`).join('');
      const T = [...(useCam ? [['wolines', 'Lines on my body', 'Shows what the camera tracks', pref('wolines', '1') === '1'], ['woside', 'Partner on the left', 'Moves your partner to the other corner', pref('woside', 'r') === 'l']] : []), ['voice', 'Coach voice', 'Counts reps and calls the next move', VO.m !== 'off'], ...(useCam ? [['wohand', 'Raise a hand for next', 'Hold one hand above your head for a second', pref('wohand', '1') === '1']] : []), ['wovoice', 'Voice commands', 'Say “next”, “skip”, “pause” or “next song”. Uses your microphone', !!VC], ['woorder', 'New move every set', 'Off: finish all sets of one move first. Starts with your next workout', woMix()]];
      s.querySelector('.wop-tg').innerHTML = T.map(([k, n, d, on]) => `<button type="button" data-tg2="${k}" role="switch" aria-checked="${on}" class="${on ? 'on' : ''}"><span><b>${n}</b><span>${d}</span></span><i></i></button>`).join(''); }; dr();
    s.addEventListener('click', e => { const v = e.target.closest('[data-vw]'), k = e.target.closest('[data-tg2]'); if (!v && !k) return; e.stopPropagation(); if (v) { setPref('woview', v.dataset.vw); track('workout_view_mode', { v: v.dataset.vw }); } else { const n = k.dataset.tg2, on = k.getAttribute('aria-checked') !== 'true'; if (n === 'voice') coachSet(on); else if (n === 'wovoice') { setPref(n, on ? '1' : '0'); if (on) voiceOn(); else if (VC) { VC.stop(); voiceOff(); } } else setPref(n, n === 'woside' ? (on ? 'l' : 'r') : n === 'woorder' ? (on ? 'mix' : 'sets') : on ? '1' : '0'); track('workout_opt', { n, on }); } dr(); look(); }); };
  // Hands-free: say "next", "skip" or "pause", or hold one hand up.
  let VC = null, vcErr = 0, vm = null, hand = null, handP = 0, cut0 = 0; const press = q => { const b = el.querySelector('.wop-ui ' + q); if (b) b.click(); return !!b; };
  const act = (k, by) => { if (done || el.querySelector('.wop-sheet')) return; if (setup) { if (k === 'next' || k === 'skip' || k === 'resume') startUp(true); return; } track('hands_free', { k, by, rest: resting });
    if (k === 'nextsong') SND.next(); else if (k === 'prevsong') SND.prev(); else if (k === 'pause') { if (!paused && !resting) press('[data-pause]'); } else if (k === 'resume') { if (paused) press('[data-pause]'); else if (resting) press('[data-skip]'); } else { if (paused) press('[data-pause]'); if (k === 'skip' || resting) press('[data-skip]'); else press(goal && !got ? '[data-skip]' : '[data-done]') || press('[data-skip]'); }
    toast({ nextsong: 'Next song', prevsong: 'Song before', pause: 'Paused', resume: "Let's go", skip: 'Skipped', next: 'Next' }[k]); };
  const voiceOff = why => { VC = null; SND.listen(false); if (why) { setPref('wovoice', '0'); toast({ blocked: 'Voice commands need the microphone. Allow it in your browser settings, or raise a hand for next.', music: 'Your phone was cutting the music, so voice commands are off. Raise a hand for next.' }[why] || "Voice commands don't work in this browser. Try Safari, or raise a hand for next."); } };
  const voiceOn = () => { if (VC) return; if (!canListen()) return voiceOff('none'); SND.listen(true); cut0 = SND.cuts; VC = listen({ onCmd: k => act(k, 'voice'), deaf: talking, onOff: voiceOff, log: x => { track('voice_cmd', x); if (x.err === 'audio-capture' && !vcErr) { vcErr = 1; toast("Your iPhone didn't share the microphone. Hold one hand up for next."); } } }); const at = Date.now(), wt = setInterval(() => { if (!VC || done) return clearInterval(wt); if (SND.cuts - cut0 >= 4 && Date.now() - at < 60000) { clearInterval(wt); VC.stop(); track('voice_cmd', { off: 'music' }); voiceOff('music'); } }, 1000); };
  if (pref('wovoice', '0') === '1') voiceOn();
  const camStop = () => { try { CAM && CAM.stop(); } catch (e) { /* closed */ } CAM = null; };
  const cnt = () => { const b = el.querySelector('.wop-cnt'); if (!b) return; b.hidden = !goal || resting || setup; b.innerHTML = `<b>${got}</b> / ${goal}<small>tap to add</small>`; };
  const how = () => { const p = el.querySelector('.wop-ct'); if (!p) return; const nt = S[i] && S[i].note, x = !goal ? nt || '' : lead ? (nt || 'Keep up with your partner') : useCam && C ? (C.mode === 'none' ? 'Looking for you…' : '📷 Counting your reps') : nt || ''; if (p.textContent !== x) p.textContent = x; };
  // One rep, from the camera, the partner's pace, or a tap.
  let setN = 0; const rep = by => { if (!goal || done || resting || got >= goal) return; got++; repsDone++; cnt(); const s = S[i], half = goal >= 8 && !pushed && got === (s.p.side ? Math.ceil(s.p.n * 1.5) : Math.ceil(goal / 2)) && setN++ % 2 === 0; if (!COACH.line) VO.say(String(got), true); // while the coach is saying something, the number only shows on screen
    if (half) { pushed = true; VO.say(pepLine('push')); } if (s.p.side && got === s.p.n) { VO.say('Switch sides', false); if (PT) PT.flip(true); }
    if (got >= goal) { goal = 0; C = null; lead = false; clearTimeout(leadTm); track('set_counted', { by, k: s.key, cam: camN, of: got }); pts++; setTimeout(() => { if (!done && !resting) afterSet(); }, by === 'partner' ? 1400 : 600); } };
  let lmAt = 0, hitAt = 0, ptAt = 0, inAt = 0; const onLm = (lm, ar) => { lmAt = Date.now();
    if (pref('wohand', '1') === '1' && !paused && !(!resting && ptMod && S[i] && ptMod.isFloor(S[i].key))) { hand = hand || handUp(); const q = hand(lm); handP = q > 0.15 && q < 2 ? q : 0; if (q === 2 && !setup) { act('next', 'hand'); return; } } else handP = 0;
    if (setup) { seenN = inPic(lm) ? seenN + 1 : 0; const st = el.querySelector('.wop-setst'); if (st) { if (seenN || !outSince || Date.now() - outSince < 3500) st.textContent = seenN ? "Got you. Let's go…" : 'Looking for you…'; st.classList.toggle('ok', seenN > 0); } if (seenN > 14) { stepBack(null); startUp(true); return; } if (seenN) { outSince = 0; stepBack(null); } else if (!outSince) outSince = Date.now(); else if (Date.now() - outSince > 3500) stepBack(wcm.missing(lm)); return; }
    if (!C || resting || done || paused) return; const hit = C.feed(lm, ar); const T = Date.now();
    if (C.inView) { seenAt = T; stepBack(null); if (!inAt) inAt = T; if (lead && T - inAt > 1200 && !hit) { lead = false; how(); } } else { inAt = 0; const gone = T - Math.max(seenAt, setAt + 1000); if (gone > 2500) { stepBack(C.missing); if (!lead && gone > (camN ? 5000 : 3500)) goLead('unseen'); } } // back in the picture: the camera takes the count again
    how(); if (hit) { hitAt = T; if (lead) { lead = false; how(); if (T - ptAt < 1500) return; } camN++; rep('camera'); } // the camera caught one, so it takes the count back
  };
  let camN = 0; const goLead = why => { if (done || resting || setup || !goal || lead) return; lead = true; if (useCam) track('count_help', { k: S[i] && S[i].key, why: why || 'nocam', got, mode: C ? C.mode : '', src: C ? C.src : '' }); if (PT) PT.restart(); how(); };
  const startUp = seen => { if (!setup) return; setup = false; draw(); announce(); armCounter(); };
  if (useCam) import('./wocam.js?v=' + APP_V).then(async M => { wcm = M; CAM = await M.startCam({ host: el.querySelector('.wop-feed'), onFrame: onLm, onLost: () => { el.classList.add('camoff'); stepBack(null); goLead('paused'); look(); }, onBack: () => { el.classList.remove('camoff'); if (C) { lead = false; seenAt = Date.now(); how(); } look(); }, log: x => track('wocam', x) }); look(); if (done) camStop(); else if (!setup) { draw(); armCounter(); } }).catch(e => { toast('The camera is not available. Follow your partner instead.'); noCam(); if (setup) startUp(false); else { draw(); armCounter(); } });
  const armCounter = () => { const s = S[i], R1 = wcm && wcm.WCOUNT[s.key]; clearTimeout(leadTm); C = null; lead = false; got = 0; seenAt = 0; hitAt = 0; inAt = 0; camN = 0; goal = !resting && !setup && s.p.n ? s.p.n * (s.p.side ? 2 : 1) : 0;
    stepBack(null); if (goal && useCam && R1) C = wcm.tracker(R1[0]); if (goal && !C) leadTm = setTimeout(goLead, 4500); // time to hear the move before the count starts
    cnt(); how(); };
  const onNav = () => close(); addEventListener('hashchange', onNav); // back swipe or any page change ends the workout screen
  const ptStop = () => { clearTimeout(leadTm); try { PT && PT.stop(); } catch (e) { /* gone */ } PT = null; };
  let offTm = 0; const close = () => { clearInterval(offTm); done = true; VO.clips = false; if (VC) { VC.stop(); voiceOff(); } clearInterval(phTm); if (PL) { PL.off(); PL = null; } ptStop(); removeEventListener('hashchange', onNav); camStop(); clearInterval(tm); clearInterval(runTm); clearInterval(pep); VO.stop(); SND.stop(); mus.off(); R.keepAwake(false); el.remove(); document.documentElement.style.overflow = ''; };
  const finish = async () => {
    done = true; if (VC) { VC.stop(); voiceOff(); } clearInterval(phTm); if (PL) { PL.off(); PL = null; } const song = SND.top() || SND.now; let hero = null; try { const k = [...S.slice(0, i + 1)].reverse().find(s => s.p.n && /squat|lunge|jump|push|snap|rdl|sprint/.test(s.key)) || S[0]; hero = PT ? PT.snap({ key: k.key, label: '' }, 1080, 860) : null; } catch (e) { hero = null; } ptStop(); camStop(); clearInterval(tm); clearInterval(pep); SND.rest(true); const endAt = Date.now(); offTm = setInterval(() => { const w8 = Date.now() - endAt; if ((w8 > 5000 && !COACH.line) || w8 > 14000) { clearInterval(offTm); SND.stop(); } }, 500); const secs = Math.min(7200, Math.round((Date.now() - t0) / 1000)); const clean = skips === 0, bonus = clean ? 10 : 0, counts = pts >= Math.ceil(S.length / 2); track('workout_done', { w: w.id, lvl, secs, pts, skips, song: song ? song.id : null, music: SND.musicOn });
    const card = o => woStoryCard({ w, hero, fig: WEX[S[0].key].svg, sets: pts, reps: repsDone, mins: Math.max(1, Math.round(secs / 60)), song: SND.musicOn ? song : null, ...o });
    // The share button opens the phone's own share sheet with the picture, so it can go to Instagram, TikTok, Messages or the camera roll.
    const jBtn = ME && pts ? '<button class="btn w" data-story>Add to my Journey</button>' : '';
    const shareBox = '<div class="wop-share" hidden><img alt="Your workout card">' + jBtn + '<button class="btn w g" data-share>Share to other apps</button></div>';
    const putShare = async o => { const bx = el.querySelector('.wop-share'); if (!bx || !pts) return; try { const blob = await card(o), file = new File([blob], 'jamoja-workout.jpg', { type: 'image/jpeg' }); if (!bx.isConnected) return; const im = bx.querySelector('img'); if (im.src) URL.revokeObjectURL(im.src); im.src = URL.createObjectURL(blob); bx.hidden = false;
      bx.querySelector('[data-share]').onclick = async () => { const text = `${o.full === false ? 'Got some work in' : 'Workout done'}: ${w.name}. ${pts} ${pts === 1 ? 'set' : 'sets'}${repsDone ? `, ${repsDone} reps` : ''}. Train with me at jamoja.io`; track('workout_share', { w: w.id, full: o.full !== false });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text }); } catch (e) { if (e.name !== 'AbortError') toast('Could not open sharing. Press and hold the picture to save it.'); } return; }
        const a = document.createElement('a'); a.href = im.src; a.download = file.name; a.click(); toast('Picture saved. Post it anywhere.'); }; } catch (e) { track('share_card_err', { e: String(e).slice(0, 100) }); } };
    // Posts inside Jamoja, to your Journey. The share button below it is the one that goes to other apps.
    const toJourney = o => { const sb2 = el.querySelector('[data-story]'); if (!sb2) return; let up = false; sb2.onclick = async () => { if (up) { close(); go('#/'); return; } sb2.disabled = true; sb2.textContent = 'Posting…'; try { const blob = await card(o), path = `${ME.id}/stories/${Date.now()}.jpg`; await storage.upload(path, blob, 'image/jpeg'); await stories.add({ kind: 'photo', path, overlay: { items: [], music: song ? song.id : null } }); track('workout_story', { w: w.id, song: song ? song.id : null, full: o.full !== false }); up = true; sb2.disabled = false; sb2.textContent = '✓ On your Journey. See it ›'; } catch (e) { sb2.disabled = false; sb2.textContent = 'Add to my Journey'; toast('Could not post: ' + e.message); } }; };
    if (!counts) { VO.say(pepLine('short') || 'Workout stopped early.', true); el.classList.remove('wcam'); el.innerHTML = `<div class="wop-end"><div class="wop-big">⏸️</div><h1>Stopped early</h1><p><b>${esc(w.name)}</b> · ${pts} of ${S.length} sets done</p><p class="mu">Finish at least half the sets (${Math.ceil(S.length / 2)}) to move to your next day and keep your streak. Skipped sets do not count.</p>${shareBox}<button class="btn w g" data-again>Try again</button><button class="btn w g" data-close style="margin-top:8px">Close</button></div>`; el.querySelector('[data-close]').onclick = () => close(); el.querySelector('[data-again]').onclick = () => { close(); woPlay(w, WEX, lvl, useCam); }; track('workout_short', { w: w.id, pts, n: S.length }); putShare({ full: false }); toJourney({ full: false }); return; }
    VO.say(`Workout done. ${w.name}. Great work.`, true); { const x = (clean && pepLine('clean')) || pepLine('done'); if (x) VO.say(x); }
    el.classList.remove('wcam'); el.innerHTML = `<div class="wop-end"><div class="wop-big">${clean ? '🏆' : '💪'}</div><h1>${clean ? 'Clean sweep' : 'Workout done'}</h1><p><b>${esc(w.name)}</b> · ${Math.max(1, Math.round(secs / 60))} min</p>${shareBox}
      <div class="wop-pts"><div><span>Sets done</span><b>+${pts}</b></div><div><span>Finished</span><b>+10</b></div><div class="${clean ? '' : 'off'}"><span>${clean ? 'No skips bonus' : `No skips bonus (${skips} skipped)`}</span><b>+${bonus}</b></div><div class="tot"><span>Grind Points</span><b>${pts + 10 + bonus}</b></div></div>${runs.map(r => `<p class="wop-runres">🏃 <b>${esc(r.text)}</b> in <b>${clock(r.secs)}</b>${/([\d.]+) mi/.test(r.text) ? ` · ${clock(Math.round(r.secs / +/([\d.]+) mi/.exec(r.text)[1]))} per mile` : ''}</p>`).join('')}
      ${song ? `<p class="wop-song">♫ You trained to <b>${esc(song.n)}</b><span>${esc(song.by)}</span></p>` : ''}<p class="mu" id="wsv">${ME ? 'Saving…' : 'Sign in to keep your streak and points.'}</p><button class="btn w g" data-close style="margin-top:8px">Done</button></div>`;
    el.querySelector('[data-close]').onclick = () => { close(); go(ME ? '#/drills' : '#/workouts'); }; putShare({ pts: pts + 10 + bonus }); toJourney({ pts: pts + 10 + bonus });
    if (ME) drills.add({ drill_id: w.id, makes: Math.min(1000, pts + bonus), attempts: 0, secs }).then(() => drills.mine(ME.id)).then(rs => { const st = woStats(rs), s = el.querySelector('#wsv'); if (s) s.innerHTML = st.doneToday ? `🔥 <b>${st.streak}</b> day streak · Journey Day <b>${st.day}</b> of 90 done` : `🔥 <b>${st.streak}</b> day streak · your Journey is on Day <b>${st.day}</b>, do that one to move forward`; putShare({ pts: pts + 10 + bonus, streak: st.streak, day: w.book ? +w.id.slice(2) : 0 });
      toJourney({ day: w.book ? +w.id.slice(2) : 0, streak: st.streak, pts: pts + 10 + bonus }); }).catch(e => { const s = el.querySelector('#wsv'); if (s) s.textContent = 'Could not save: ' + e.message; });
  };
  const tick = () => { if (paused) return; t--; const c = el.querySelector('.wop-clock'); if (c) c.textContent = clock(Math.max(0, t));
    const s = S[i]; if (!resting && s.p.side && s.p.secs && t === s.p.secs) { VO.say('Switch sides', true); if (PT) PT.flip(true); }
    if (t === 3) VO.say('3', true); else if (t === 2) VO.say('2', true); else if (t === 1) VO.say('1', true);
    if (t <= 0) { clearInterval(tm); if (!resting) pts++; resting ? next() : afterSet(); } };
  const startClock = n => { clearInterval(tm); t = n; tm = setInterval(tick, 1000); };
  const afterSet = () => { clearTimeout(leadTm); C = null; lead = false; goal = 0; cnt(); stepBack(null); const s = S[i]; if (i === S.length - 1) return finish(); if (s.rest) { resting = true; el.classList.remove('clean'); pushed = false; SND.rest(true); if (S[i + 1].key !== s.key) SND.cue(s.rest); t = s.rest; draw(); startClock(s.rest); VO.say(`Rest ${s.rest} seconds. Next up. ${woNm(S[i + 1], WEX)}.`, true); } else next(); };
  const next = () => { resting = false; SND.rest(false); setAt = Date.now(); pushed = false; i++; if (i >= S.length) return finish(); draw(); announce(); armCounter(); };
  let opened = false; const announce = () => { const s = S[i], k = !opened ? 'start' : S.length > 3 && i === S.length - 1 ? 'last' : S.length > 5 && i === Math.floor(S.length / 2) ? 'half' : ''; opened = true; const pre = k ? pepLine(k) : ''; if (pre) VO.say(pre, true); if (isRun(s)) { runT0 = Date.now(); runClock(); } VO.say(`${woNm(s, WEX)}. ${woTgt(s.p)}${s.note ? '. ' + s.note : ''}.`, !pre); if (s.p.secs) startClock(s.p.secs * (s.p.side ? 2 : 1)); if (PT) PT.restart(); };
  const restNext = () => { const n = S[i + 1]; if (!n) return ''; const e = WEX[n.key], nm = woNm(n, WEX), k = S.findIndex((q, j) => j > i + 1 && woNm(q, WEX) !== nm), th = k > 0 ? S[k] : null;
    return `<div class="wop-nx"><span class="wo-day">UP NEXT · ${esc(n.set)}</span><b>${esc(nm)}</b><span>${woTgt(n.p)}</span><p>${esc(n.note || (e.cues && e.cues[0]) || '')}</p></div><div class="wop-btns"><button class="btn g" data-more>+15 sec</button><button class="btn" data-skip>Skip rest</button></div>${th ? `<p class="wop-aft">Then <b>${esc(woNm(th, WEX))}</b></p>` : ''}`; };
  const draw = () => {
    if (done) return; const s = S[i], e = WEX[s.key], nx = S[i + 1] && WEX[S[i + 1].key];
    const pct = Math.round(i / S.length * 100);
    el.classList.toggle('resting', !!resting); el.classList.toggle('setup', !!setup); look();
    if (setup) { UI.innerHTML = `<div class="wop-top"><button class="wop-x" data-x aria-label="End workout">✕ End</button><span>${esc(w.name)}</span><span></span></div><div class="wop-setup"><h2>Get in position</h2><p>Prop your phone up and step back until it can see you <b>from head to feet</b>. That is how it counts your reps.</p><p class="wop-setst">Looking for you…</p><button class="btn w" data-setgo>I'm set, start</button><button class="wop-sk" data-nocam>Start without the camera</button></div>`; showMove(); return; }
    showMove();
    UI.innerHTML = `<div class="wop-top"><button class="wop-x" data-x aria-label="End workout">✕ End</button><span>${esc(w.name)} · ${i + 1} of ${S.length}</span><span class="wop-r2"><span class="wop-p">⚡ ${pts}</span><button class="wop-ov" data-opts aria-label="Screen options"><svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/></svg></button></span></div><div class="wop-bar"><i style="width:${pct}%"></i></div>
      ${resting ? `<div class="wop-rest"><span class="wo-day">REST</span><div class="wop-clock">${clock(t)}</div>${restNext()}</div>`
      : `<span class="wo-day">${esc(s.set)} · ${woTgt(s.p)}</span><h1 class="wop-name">${esc(woNm(s, WEX))}</h1><p class="wop-ct">${esc(s.note || '')}</p>
        ${s.p.secs ? `<div class="wop-clock">${clock(t || s.p.secs * (s.p.side ? 2 : 1))}</div><div class="wop-btns"><button class="btn g" data-pause>${paused ? 'Resume' : 'Pause'}</button><button class="btn g" data-skip>Skip</button></div>`
        : isRun(s) ? `<div class="wop-reps">${woTgt(s.p)}</div><div class="wop-clock wop-run">${clock(runT0 ? Math.round((Date.now() - runT0) / 1000) : 0)}</div><p class="mu">Go run it. The clock is running. Tap when you finish.</p><button class="btn w" data-done>Finished the run ✓</button><button class="wop-sk" data-skip>Skip this set</button>`
        : `<div class="wop-btns b3"><button class="btn g" data-pause>${paused ? 'Resume' : 'Pause'}</button><button class="btn" data-done>Done ✓</button><button class="btn g" data-skip>Skip</button></div>`}
        <details class="wop-how"><summary>How to do it</summary>${woHow(e)}</details>`}`;
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.opts !== undefined) return openOpts();
    if (b.dataset.more !== undefined) { t += 15; const c = el.querySelector('.wop-clock'); if (c) c.textContent = clock(t); return; }
    if (b.dataset.x !== undefined) { if (done || (i === 0 && !pts)) { close(); return; } endSheet(); return; }
    if (b.dataset.rep !== undefined) return rep('tap');
    if (b.dataset.keep !== undefined) { const sh = el.querySelector('.wop-sheet'); if (sh) sh.remove(); paused = wasPaused; if (PT) PT.paused = paused; return; }
    if (b.dataset.saveend !== undefined) { const sh = el.querySelector('.wop-sheet'); if (sh) sh.remove(); return finish(); }
    if (b.dataset.quit !== undefined) { track('workout_quit', { w: w.id, i }); close(); return; }
    if (b.dataset.setgo !== undefined) return startUp(true);
    if (b.dataset.nocam !== undefined) { noCam(); return startUp(false); }
    if (b.dataset.done !== undefined) { if (S[i].p.n && !goal) return; if (isRun(S[i]) && runT0) { runs.push({ label: woNm(S[i], WEX), text: S[i].p.text, secs: Math.round((Date.now() - runT0) / 1000) }); runT0 = 0; clearInterval(runTm); } if (goal) repsDone += goal - got; pts++; return afterSet(); }
    if (b.dataset.skip !== undefined) { clearInterval(tm); if (!resting) skips++; return resting ? next() : afterSet(); }
    if (b.dataset.pause !== undefined) { paused = !paused; b.textContent = paused ? 'Resume' : 'Pause'; if (PT) PT.paused = paused; }
  });
  // Tap the picture to hide every control and see only the workout. Tap again to bring them back.
  el.querySelector('.wop-cam').addEventListener('click', e => { if (setup || done || e.target.closest('button')) return; const on = el.classList.toggle('clean'); if (on && pref('cleantip', '') !== '1') { setPref('cleantip', '1'); toast('Tap again to bring the controls back'); } });
  let wasPaused = false;
  const endSheet = () => { wasPaused = paused; paused = true; if (PT) PT.paused = true; const need = Math.ceil(S.length / 2), sh = document.createElement('div'); sh.className = 'wop-sheet';
    sh.innerHTML = `<div class="wop-shc"><h2>End workout?</h2><p class="mu">${pts} of ${S.length} sets done. ${pts >= need ? 'That counts. Save it to keep your streak and move your Journey forward.' : `Finish ${need - pts} more set${need - pts === 1 ? '' : 's'} for it to count toward your Journey.`}</p><button class="btn w" data-keep>Keep going</button><button class="btn w g" data-saveend>${pts >= need ? 'Save and end' : 'End and see my sets'}</button><button class="wop-sk" data-quit>Quit without saving</button></div>`; el.appendChild(sh); };
  // Motivation in the coach's own voice only: once in a longer set, and once in a longer rest. Never over a rep count.
  let restN = 0; const pep = setInterval(() => {
    if (goal && lead && !done && !setup && !paused && !resting && PT && (PT.phase || {}).t === 'HOLD IT' && Date.now() - Math.max(ptAt, setAt + 4000) > 4000) { ptAt = Date.now(); rep('partner'); } // a stretch has no up and down to follow, so it counts one slow rep every 4 seconds
    if (C && goal && !lead && !done && !setup && !paused && !resting && Date.now() - Math.max(lmAt, setAt + 1500) > 3000) goLead('noframes'); // no picture at all: the partner keeps the count
    if (done || setup || paused || pushed || VO.m !== 'coach') return; const s = S[i]; let L = null;
    if (resting) { if (s.rest >= 20 && t <= s.rest - 9 && t > 7) { pushed = true; restN++; if (s.rest >= 45 || restN % 2) L = 'rest'; } }
    else if (s.p.secs) { const tot = s.p.secs * (s.p.side ? 2 : 1); if (s.p.secs >= 20 && t > 5 && (s.p.side ? t <= tot * 0.75 && t > tot * 0.6 : t <= tot * 0.45)) L = 'push'; }
    else if (!s.p.n && !isRun(s) && Date.now() - setAt > 14000) L = 'push';
    if (!L) return; pushed = true; const x = pepLine(L); if (x) VO.say(x);
  }, 1000);
  COACH.preload([...S.flatMap(s => [`${woNm(s, WEX)}. ${woTgt(s.p)}${s.note ? '. ' + s.note : ''}.`, `Rest ${s.rest} seconds. Next up.`]), 'Switch sides', ...Array.from({ length: Math.max(10, ...S.map(s => s.p.n ? s.p.n * (s.p.side ? 2 : 1) : 0)) }, (_, k) => String(k + 1)), ...Object.values(PEP).flat()]);
  draw(); if (!setup) { announce(); armCounter(); } else VO.say('Get in position.', true);
}
async function drillsPage() {
  if (!ME) return go('#/login?mode=up&next=' + encodeURIComponent('#/drills'));
  const rs = await drills.mine(ME.id).catch(() => []);
  const best = drillBests(rs), streak = drillStreak(rs);
  const week = rs.filter(r => Date.now() - new Date(r.created_at) < 7 * 864e5);
  const wm = week.filter(r => !/^(wo|j)-/.test(r.drill_id) && (drillById(r.drill_id) || {}).kind !== 'game').reduce((a, r) => a + r.makes, 0);
  const tags = [...new Set(DRILLS.map(d => d.tag))];
  const vsH = qs().get('vs'); const vs = vsH ? await profiles.byHandle(vsH).catch(() => null) : null; const LIVE = !!vs && qs().get('live') === '1';
  const bl = await battles.mine(ME.id).catch(() => []);
  V.innerHTML = `${vs ? `<div class="card dr-vsbar">${avatar(vs, 40)}<span><b>Challenge ${esc(vs.name)}</b><br><span class="mu">${LIVE ? 'Live, split screen, right now. Pick a move, they get an invite to join.' : 'Pick a drill. You shoot first, they get 48 hours to beat it. The camera scores both of you on video.'}</span></span><a class="btn s g" href="#/drills">Cancel</a></div>
    <div class="seg2"><a class="${LIVE ? '' : 'on'}" href="#/drills?vs=${encodeURIComponent(vs.handle)}">48 hours</a><a class="${LIVE ? 'on' : ''}" href="#/drills?vs=${encodeURIComponent(vs.handle)}&live=1"><span class="lvdot"></span> Live now</a></div>` : ''}${vs ? `<h1 style="margin-top:4px">${LIVE ? 'Pick a move' : 'Pick a drill'}</h1>` : `<h1>Train</h1>`}
    ${vs ? '' : '<div id="wotd"></div><div class="tr-grid"><a href="#/session"><span>🏀</span><b>Court session</b><i>Jamoja runs it</i></a><a href="#/beat"><span>🎯</span><b>Beat Targets</b><i>Dribble game</i></a><a href="#/journey"><span>🗺️</span><b>Journey</b><i>Your 90 days</i></a><a href="#/boards"><span>🏆</span><b>Leaderboards</b><i>Today and this week</i></a></div><div id="dotd"></div><div id="coach"></div>' + ((l => l.length ? battleList(l) : '')(bl.filter(b => bState(b) !== 'expired' && b.status !== 'done' || (b.status === 'done' && Date.now() - new Date(b.created_at) < 7 * 864e5))))}
    ${vs ? '' : `<h2>All drills</h2><div class="tr-tags">${tags.map((t, k) => `<button class="${k ? '' : 'on'}" data-tg="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}${tags.filter(t => !vs || (LIVE ? t === 'Handles' : t !== 'Handles')).map((t, k) => `${vs ? `<h2>${esc(t)}</h2>` : ''}<div class="dr-list" data-tgl="${esc(t)}"${!vs && k ? ' hidden' : ''}>${DRILLS.filter(d => d.tag === t).map(d => `<button class="dr-card" data-dr="${d.id}"><span><b>${esc(d.name)}</b><span class="mu">${drillLen(d)}${d.spots ? ' · ' + d.spots.length + ' spots' : ''}${vs ? ` · ${LIVE ? 'split screen' : ic('cam') + ' camera scored'}` : ''}</span></span><span class="dr-pb">${vs ? `<span class="dr-act">${LIVE ? '<i class="lvdot"></i>Go live' : 'Challenge'} ›</span>` : best[d.id] ? `<b>${drillScore(d, best[d.id])}</b><span>best</span>` : '<span class="dr-act">Start ›</span>'}</span></button>`).join('')}</div>`).join('')}
    ${rs.length ? `<h2>Recent</h2><div class="list">${rs.slice(0, 8).map(r => { const d = drillById(r.drill_id); return d ? `<div class="dr-rec"><span><b>${esc(d.name)}</b><br><span class="mu">${new Date(r.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></span><b>${drillScore(d, r)}${d.kind === 'shots' ? ` <span class="mu">${pctOf(r.makes, r.attempts)}%</span>` : ''}</b></div>` : ''; }).join('')}</div>` : ''}`;
  const rp = document.getElementById('coach'); if (rp) coachCard(rs, rp);
  if (!vs) woToday(V.querySelector('#wotd'), rs).catch(() => {});
  if (!vs) { knowCourt(); dotdCard(V.querySelector('#dotd')).catch(() => {}); }
  V.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => { V.querySelectorAll('[data-tg]').forEach(x => x.classList.toggle('on', x === b)); V.querySelectorAll('[data-tgl]').forEach(l => l.hidden = l.dataset.tgl !== b.dataset.tg); });
  V.querySelectorAll('[data-dr]').forEach(b => b.onclick = () => {
    const d = drillById(b.dataset.dr);
    const cam = R.supported();
    if (LIVE) { b.disabled = true; rooms.create(vs.id, d.id).then(rm => { track('live_h2h_invite', { d: d.id }); go('#/vs/' + rm.id); }).catch(e => { toast(e.message); b.disabled = false; }); return; }
    const tapD = d.kind === 'reps' ? { ...d, kind: 'clock' } : d;
    if (!vs && d.kind === 'reps') return cam ? camReps(d, { pb: best[d.id], onClose: () => drillsPage(), tapBackup: () => drillRun(tapD, best[d.id]) }) : drillRun(tapD, best[d.id]);
    if (!vs) return cam ? camDrill(d, { onClose: () => drillsPage(), tapBackup: () => drillRun(d, best[d.id]) }) : drillRun(d, best[d.id]);
    const onSaved = async r => { const bt = await battles.create(d.id, vs.id, r.id, cam); track('battle_sent', { d: d.id, cam }); return `${ic('h2h')} Challenge sent to ${esc(vs.name)}. They have 48 hours to beat ${drillScore(d, r)}. <a href="#/b/${bt.id}">See the battle</a>`; };
    const o = { banner: `${ic('h2h')} vs ${esc(vs.name)}. Set the score to beat.`, onClose: () => go('#/drills'), onSaved };
    if (cam) camDrill(d, o); else drillRun(d, best[d.id], o);
  });
}

// ---------- Coach: the camera's numbers turned into a weekly report and the next workout.
// Spot %: shot drills store each shot in order (+ make, - miss), so shot i belongs to spot floor(i / (n / spots)).
function coachStats(rs) {
  const now = Date.now(), wk = rs.filter(r => now - new Date(r.created_at) < 7 * 864e5), prev = rs.filter(r => { const a = now - new Date(r.created_at); return a >= 7 * 864e5 && a < 14 * 864e5; });
  const shotPct = list => { const s = list.filter(r => ['shots', 'sess'].includes((drillById(r.drill_id) || {}).kind)); const m = s.reduce((x, r) => x + r.makes, 0), at = s.reduce((x, r) => x + r.attempts, 0); return { m, at, p: at ? Math.round(m / at * 100) : null }; };
  const spots = {}, half = [[0, 0], [0, 0]], ft = { m: 0, at: 0 };
  for (const r of rs.filter(r => now - new Date(r.created_at) < 30 * 864e5)) {
    const d = drillById(r.drill_id); if (!d) continue;
    if (d.kind === 'sess') { // session shots: each saved with the spot the voice called
      if (d.id === 's-ft') { ft.m += r.makes; ft.at += r.attempts; }
      const ss = Array.isArray(r.shot_spots) && Array.isArray(r.marks) && r.shot_spots.length === r.marks.length ? r.shot_spots : null;
      if (ss) ss.forEach((sp, i) => { if (!sp) return; const key = spotKey(sp), s = spots[key] || (spots[key] = [0, 0]); s[0] += r.marks[i] > 0 ? 1 : 0; s[1]++; });
      continue;
    }
    if (d.kind !== 'shots') continue;
    if (d.id === 'free-throws') { ft.m += r.makes; ft.at += r.attempts; }
    const mk = Array.isArray(r.marks) && r.marks.length === r.attempts ? r.marks : null; if (!mk || !mk.length) continue; // older saves kept only the makes: no shot order, skip
    mk.forEach((v, i) => {
      const made = v > 0 ? 1 : 0; const h = half[i < mk.length / 2 ? 0 : 1]; h[0] += made; h[1]++;
      if (d.spots) { const per = d.n / d.spots.length, sp = d.spots[Math.min(d.spots.length - 1, Math.floor(i / per))]; const key = sp.replace(/^Top$/, 'Top of the key') + (d.id === 'around-world' ? ' 3' : ''); const s = spots[key] || (spots[key] = [0, 0]); s[0] += made; s[1]++; }
    });
  }
  const sp = Object.entries(spots).filter(([, v]) => v[1] >= 5).map(([k, v]) => ({ k, m: v[0], at: v[1], p: Math.round(v[0] / v[1] * 100) })).sort((x, y) => x.p - y.p);
  const tired = half[0][1] >= 10 && half[1][1] >= 10 ? { a: Math.round(half[0][0] / half[0][1] * 100), b: Math.round(half[1][0] / half[1][1] * 100) } : null;
  const last = {}; for (const r of rs) if (!last[r.drill_id]) last[r.drill_id] = r; // rs is newest first
  return { wk, prev, w: shotPct(wk), pw: shotPct(prev), sp, tired, ft: ft.at >= 10 ? Math.round(ft.m / ft.at * 100) : null, last, best: drillBests(rs) };
}
// Next workout: 4 drills, each with the reason it was picked.
function coachPlan(S) {
  const plan = [], days = id => S.last[id] ? (Date.now() - new Date(S.last[id].created_at)) / 864e5 : 99, add = (id, why) => { if (!plan.some(p => p.id === id) && drillById(id)) plan.push({ id, why }); };
  const hd = DRILLS.filter(d => d.tag === 'Handles').sort((a, b) => days(b.id) - days(a.id))[0];
  add(hd.id, days(hd.id) > 30 ? 'Warm up your handle. New move for you.' : `Warm up your handle. Last done ${Math.round(days(hd.id))} days ago.`);
  const weak = S.sp[0];
  if (weak && weak.p < 55) {
    const id = /elbow/i.test(weak.k) ? 'elbows' : / 3$/.test(weak.k) ? 'around-world' : 'five-spot';
    add(id, `${weak.k.replace(/ 3$/, ' three')} is your weak spot: ${weak.p}% (${weak.m} of ${weak.at}). Get reps there.`);
  } else add(days('five-spot') <= days('around-world') ? 'around-world' : 'five-spot', S.sp.length ? 'Your spots look solid. Stretch it out to the three-point line.' : 'Shoot every spot so the coach can find your weak ones.');
  if (S.ft == null || S.ft < 75 || days('free-throws') > 3) add('free-throws', S.ft == null ? 'No free throw numbers yet. Set your baseline.' : S.ft < 75 ? `Free throws at ${S.ft}%. Every point counts at the line.` : 'Keep the stroke sharp. Not shot in a few days.');
  if (S.tired && S.tired.b <= S.tired.a - 8) add('beat-clock-jumpers', `You drop from ${S.tired.a}% to ${S.tired.b}% late in drills. Shoot tired to fix it.`);
  else add(days('mikan') <= days('layup-lines') ? 'layup-lines' : 'mikan', 'Finish strong with both hands.');
  return plan.slice(0, 4);
}
function coachCard(rs, box) {
  const S = coachStats(rs), plan = coachPlan(S);
  const head = S.w.at ? `<b>${S.w.p}%</b> on ${S.w.at} shots this week${S.pw.at ? ` <span class="${S.w.p >= S.pw.p ? 'up' : 'dn'}">${S.w.p >= S.pw.p ? '▲' : '▼'} ${Math.abs(S.w.p - S.pw.p)}</span>` : ''}` : 'Shoot a drill and your coach starts learning your game.';
  box.innerHTML = `<a class="card coach" href="#/report"><span class="eyebrow">YOUR COACH</span><span class="coach-h">${head}</span><span class="mu">Next workout: ${plan.map(p => esc(drillById(p.id).name)).join(' · ')}</span><span class="coach-go">See your report ›</span></a>`;
}

// Progress over time: one small chart per drill you've done at least twice (last 10 sessions, oldest to newest).
function progressCharts(rs) {
  const by = {}; for (const r of rs.slice().reverse()) (by[r.drill_id] = by[r.drill_id] || []).push(r);
  const rows = Object.entries(by).filter(([id, l]) => l.length >= 2 && drillById(id)).map(([id, l]) => {
    const d = drillById(id), L = l.slice(-10), val = r => d.kind === 'shots' ? Math.round(r.makes / Math.max(1, r.attempts) * 100) : r.makes;
    const vs = L.map(val), lo = Math.max(0, Math.min(...vs) - 5), mx = Math.max(...vs) + 5 - lo, W = 220, H = 56, step = vs.length > 1 ? W / (vs.length - 1) : W; // zoom to the range so small gains show
    const pts = vs.map((v, i) => `${(i * step).toFixed(1)},${(H - 6 - (v - lo) / mx * (H - 12)).toFixed(1)}`).join(' ');
    const ch = vs[vs.length - 1] - vs[0], unit = d.kind === 'shots' ? '%' : '';
    return `<div class="pg"><div class="pg-l"><b>${esc(d.name)}</b><span class="mu">${L.length} sessions · <span class="${ch >= 0 ? 'up' : 'dn'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch)}${unit}</span></span></div>
      <svg viewBox="-4 0 ${W + 8} ${H}" class="pg-c" aria-label="${esc(d.name)} trend"><polyline points="${pts}" fill="none" stroke="var(--o)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${vs.map((v, i) => `<circle cx="${(i * step).toFixed(1)}" cy="${(H - 6 - (v - lo) / mx * (H - 12)).toFixed(1)}" r="${i === vs.length - 1 ? 4.5 : 2.5}" fill="${i === vs.length - 1 ? 'var(--o)' : '#fff'}"/>`).join('')}</svg><b class="pg-v">${vs[vs.length - 1]}${unit}</b></div>`;
  });
  return rows.length ? `<h2>Progress</h2>${rows.join('')}` : '';
}
async function reportPage() {
  if (!ME) return go('#/login?next=' + encodeURIComponent('#/report'));
  const rs = await drills.mine(ME.id).catch(() => []); const S = coachStats(rs), plan = coachPlan(S);
  const bar = (k, p, sub, weak) => `<div class="cb"><div class="cb-l"><b>${esc(k)}</b><span class="mu">${sub}</span></div><div class="cb-t"><i style="width:${p}%" class="${weak ? 'w' : ''}"></i></div><b class="cb-p">${p}%</b></div>`;
  V.innerHTML = `<h1>Your report</h1><p class="mu" style="margin-top:-8px">From your filmed and tapped drills. It updates every time you train.</p>
    <div class="dr-sum"><div><b>${S.wk.length}</b><span>drills this week</span></div><div><b>${S.w.at ? S.w.p + '%' : '-'}</b><span>shooting</span></div><div><b>${drillStreak(rs)}</b><span>day streak</span></div></div>
    <h2>Next workout</h2><div class="list cplan">${plan.map((p, i) => { const d = drillById(p.id); return `<div class="cp"><span class="cp-n">${i + 1}</span><span class="cp-t"><b>${esc(d.name)}</b><span class="mu">${drillLen(d)} · ${esc(p.why)}</span></span><button class="btn s" data-cp="${d.id}">Start</button></div>`; }).join('')}</div>
    <h2>Shooting by spot</h2>${S.sp.length ? S.sp.slice().sort((a, b) => b.p - a.p).map(s => bar(s.k.replace(/ 3$/, ' (3)'), s.p, `${s.m} of ${s.at}`, s === S.sp[0] && s.p < 55)).join('') : '<p class="mu">Shoot 5-Spot, Elbow Pull-Ups or Around the World and your spots show up here.</p>'}
    ${S.ft != null ? `<h2>Free throws</h2>${bar('Last 30 days', S.ft, S.ft >= 75 ? 'Good stroke' : 'Room to grow', S.ft < 70)}` : ''}
    ${S.tired ? `<h2>Late in drills</h2>${bar('First half of each drill', S.tired.a, 'fresh', false)}${bar('Second half', S.tired.b, S.tired.b <= S.tired.a - 8 ? 'you fade when tired' : 'you hold up', S.tired.b <= S.tired.a - 8)}` : ''}
    ${progressCharts(rs)}
    <h2>Bests</h2><div class="dr-bests">${Object.values(S.best).map(r => ({ r, d: drillById(r.drill_id) })).filter(x => x.d && !['sess', 'hsess'].includes(x.d.kind)).map(({ r, d }) => `<div><b>${drillScore(d, r)}</b><span>${esc(d.name)}</span></div>`).join('') || '<span class="mu">None yet.</span>'}</div>
    <a class="btn g w" href="#/drills" style="margin-top:16px">All drills</a>`;
  track('report_open', { n: rs.length });
  V.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => {
    const d = drillById(b.dataset.cp), best = S.best[d.id], cam = R.supported(), back = () => reportPage();
    if (d.kind === 'reps') return cam ? camReps(d, { pb: best, onClose: back, tapBackup: () => drillRun({ ...d, kind: 'clock' }, best) }) : drillRun({ ...d, kind: 'clock' }, best);
    return cam ? camDrill(d, { onClose: back, tapBackup: () => drillRun(d, best) }) : drillRun(d, best);
  });
}
function drillRun(d, pb, opt = {}) {
  track('drill_open', { d: d.id });
  const el = document.createElement('div'); el.className = 'rv dr'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  let st = 'ready', makes = 0, att = 0, t0 = 0, left = d.secs || 0, T = null, log = [], run = 0, missN = 0, said = {};
  const vc = ev => voCall(ev, { d, makes, att, run, miss: missN, left, target: opt.target, pb, spot: spot() });
  const close = () => { clearInterval(T); VO.stop(); el.remove(); document.documentElement.style.overflow = ''; if (opt.onClose) opt.onClose(); else drillsPage(); };
  let note = '';
  const per = d.spots ? d.n / d.spots.length : 0;
  const spot = () => d.spots ? d.spots[Math.min(d.spots.length - 1, Math.floor(att / per))] : '';
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* no vibrate */ } };
  const draw = () => {
    if (st === 'ready') {
      el.innerHTML = `<div class="rv-top"><b>${esc(d.name)}</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
        <div class="dr-body">${opt.banner ? `<div class="dr-vs">${opt.banner}</div>` : ''}<p class="dr-how">${esc(d.how)}</p>${pb ? `<p class="mu">Your best: <b style="color:#fff">${drillScore(d, pb)}</b></p>` : ''}${opt.target != null && !opt.chal ? '<p class="mu">One attempt counts. Make it a good one.</p>' : ''}${voChip()}
        <p class="mu" style="font-size:13px">Set your phone down where you can reach it, or have a friend tap for you.</p></div>
        <div class="rv-nav"><button class="btn" data-go>Start</button></div>`;
    } else if (st === 'run') {
      const big = d.kind === 'clock' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `${att}/${d.n}`;
      el.innerHTML = `<div class="rv-top"><b>${esc(d.name)}</b><button class="rv-x" data-x aria-label="Stop">✕</button></div>
        <div class="dr-body dr-live"><div class="dr-big">${big}</div>${d.spots ? `<div class="dr-spot">${esc(spot())}</div>` : ''}
        <div class="dr-score"><b>${makes}</b> makes${att ? ` · ${pctOf(makes, att)}%` : ''}</div>${opt.target != null ? `<div class="dr-beat ${makes > opt.target ? 'ok' : ''}">${makes > opt.target ? 'Ahead' : `Beat ${opt.target}`}</div>` : ''}</div>
        <div class="dr-pad">${d.kind === 'shots' ? '<button class="dr-miss" data-miss>Miss</button>' : ''}<button class="dr-make" data-make>Make</button></div>
        <div class="rv-nav"><button class="btn g" data-undo ${log.length ? '' : 'disabled'}>Undo</button>${d.kind === 'clock' ? '<button class="btn g" data-end>End early</button>' : ''}</div>`;
    } else {
      const isPb = !pb || makes > pb.makes;
      el.innerHTML = `<div class="rv-top"><b>${esc(d.name)}</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
        <div class="dr-body dr-live"><div class="dr-res">${isPb && makes ? '<span class="dr-new">NEW BEST</span>' : ''}<div class="dr-big">${d.kind === 'shots' ? `${makes}/${att}` : makes}</div>
        <div class="dr-score">${d.kind === 'shots' ? `${pctOf(makes, att)}% shooting` : `makes in ${Math.round((Date.now() - t0) / 1000)} seconds`}</div>
        ${pb && !isPb && !opt.onSaved ? `<p class="mu">Best: ${drillScore(d, pb)}. ${pb.makes - makes} more to beat it.</p>` : ''}${note ? `<div class="dr-note">${note}</div>` : ''}</div></div>
        ${opt.onSaved && !opt.chal ? '' : nextField()}<div class="rv-nav">${opt.onSaved && !opt.chal ? '<button class="btn" data-x>Done</button>' : '<button class="btn g" data-again>Go again</button><button class="btn g" data-card>Card</button><button class="btn" data-chal>Challenge</button>'}</div>`;
    }
  };
  const finish = async () => {
    clearInterval(T); st = 'done'; buzz([80, 60, 80]); VO.say(vc('end'), true); draw();
    try { const r = await drills.add({ drill_id: d.id, makes, attempts: att, secs: Math.round((Date.now() - t0) / 1000), marks: d.kind === 'shots' ? log.map((m, i) => (m ? 1 : -1) * (i + 1)) : null, place: myCourt() || null }); track('drill_done', { d: d.id, makes, att });
      if (opt.onSaved) { note = 'Saving…'; draw(); try { note = await opt.onSaved(r); } catch (e) { note = esc(e.message); } draw(); }
    } catch (e) { toast('Could not save: ' + e.message); }
  };
  el.addEventListener('click', async e => {
    if (e.target.closest('a')) { clearInterval(T); el.remove(); document.documentElement.style.overflow = ''; return; } // a link in the result: let it navigate, drop the overlay
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.vo !== undefined) { VO.next(); b.outerHTML = voChip(); VO.say(VO.m === 'hype' ? 'Announcer on.' : VO.m === 'coach' ? 'Coach on.' : '', true); return; }
    if (b.dataset.chal !== undefined) return shareChallenge(d, makes, att);
    if (b.dataset.card !== undefined) return shareCard(d, makes, att, false);
    if (b.dataset.x !== undefined) { if (st === 'run' && att && !confirmIn(b)) return; if (st === 'done' && note === 'Saving…') return; return close(); }
    if (b.dataset.go !== undefined) { st = 'run'; t0 = Date.now(); run = 0; missN = 0; said = {}; VO.say(vc('start'), true); if (d.kind === 'clock') T = setInterval(() => { left = Math.max(0, d.secs - Math.floor((Date.now() - t0) / 1000)); if (left <= 0) finish(); else { const c = el.querySelector('.dr-big'); if (c) c.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (left <= 3) buzz(40); if ([30, 10, 3, 2, 1].includes(left) && !said[left] && left < d.secs) { said[left] = 1; VO.say(vc('time'), left <= 3); } } }, 250); return draw(); }
    if (b.dataset.make !== undefined || b.dataset.miss !== undefined) { const m = b.dataset.make !== undefined, sp0 = spot(); att++; if (m) { makes++; run++; } else { run = 0; missN++; } log.push(m); buzz(m ? 25 : 10); if (d.kind === 'shots' && att >= d.n) return finish(); const sp1 = spot(); VO.say([vc(m ? 'make' : 'miss'), sp1 !== sp0 ? vc('spot') : ''].filter(Boolean).join(' '), true); return draw(); }
    if (b.dataset.undo !== undefined && log.length) { const m = log.pop(); att--; if (m) { makes--; run = Math.max(0, run - 1); } return draw(); }
    if (b.dataset.end !== undefined) return finish();
    if (b.dataset.again !== undefined) { pb = (!pb || makes > pb.makes) && makes ? { makes, attempts: att } : pb; st = 'ready'; makes = 0; att = 0; left = d.secs || 0; log = []; note = ''; return draw(); }
  });
  draw();
}
// ---------- Camera drill: the phone films the whole drill and counts makes by watching the net. No Make button, so the count is not self-reported.
// The full recording uploads with the score as proof. Timed drills only (makes in a fixed time).
function camDrill(d, opt = {}) {
  track('cam_drill_open', { d: d.id });
  const el = document.createElement('div'); el.className = 'rv dr cam'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  let stream = null, rec = null, buf = [], st = 'setup', rim = null, prev = null, makes = 0, att = 0, marks = [], t0 = 0, T = null, S = null, lastMake = -1e9, note = '', moved = 0, ev0 = 0, lastEv = -1e9, netBase = 0, aboveBase = 0, liveShots = [];
  const SHOTS_D = d.kind === 'shots', per = d.spots ? d.n / d.spots.length : 0, spot = () => d.spots ? d.spots[Math.min(d.spots.length - 1, Math.floor(att / per))] : '';
  const stopAll = () => { clearInterval(T); clearInterval(S); try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) { /* stopped */ } CAM.stop(); R.keepAwake(false); };
  const kill = () => { stopAll(); VO.stop(); el.remove(); document.documentElement.style.overflow = ''; }; LIVE_OV.add(kill);
  let vRun = 0; const vSaid = {};
  const close = () => { LIVE_OV.delete(kill); kill(); if (opt.onClose) opt.onClose(); };
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  el.innerHTML = `<div class="rv-top"><b>${ic('cam')} ${esc(d.name)}</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
    <div class="cam-vw"><video playsinline muted autoplay></video><div class="cam-ring" hidden></div><div class="cam-hud" hidden><div class="dr-big cam-t"></div><div class="cam-sp"></div><div class="cam-n">0</div><div class="cam-l">makes</div></div><div class="cam-flash" hidden>BUCKET</div></div>
    <div class="cam-p"><p class="cam-msg">${opt.banner ? opt.banner + '<br>' : ''}Prop your phone so it sees the whole hoop. Then <b>tap the rim</b> on the screen.</p>${voChip()}${opt.tapBackup ? '<button class="cam-alt" data-tap>No camera handy? Count with taps</button>' : ''}${SHOTS_D && !opt.onSaved ? '<label class="cam-alt" style="display:inline-flex;align-items:center;min-height:44px">Already filmed it? Use a video<input type="file" accept="video/*" data-upv hidden></label>' : ''}
    <div class="rv-nav"><button class="btn" data-go disabled>Start${SHOTS_D ? ` · ${d.n} shots` : ' ' + mmss(d.secs)}</button></div></div>`;
  const v = el.querySelector('video'), msg = el.querySelector('.cam-msg'), go = el.querySelector('[data-go]');
  const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90; const cx = cv.getContext('2d', { willReadFrequently: true });
  let facing = 'environment';
  const goOk = () => { if (st === 'setup') go.disabled = !(rim && CAM.ok); };
  const CAM = camera({ v, host: el.querySelector('.cam-vw'), video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: true, log: camLog(d.id), quiet: () => st === 'saving',
    onReady: x => { stream = x; goOk(); }, onLost: () => { goOk(); if (st === 'run') { VO.say('The camera stopped.', true); finish(); } } }); // keep whatever was filmed before it stopped
  const openCam = () => CAM.open(facing);
  openCam();
  const upv = el.querySelector('[data-upv]'); if (upv) upv.onchange = () => { const f = upv.files && upv.files[0]; if (!f) return; LIVE_OV.delete(kill); kill(); countFromVideo(d, f, opt); };
  // Flip between the back camera and the front (selfie) camera, so you can see yourself on screen. Only before you start.
  const flip = document.createElement('button'); flip.className = 'cam-flip'; flip.type = 'button'; flip.setAttribute('aria-label', 'Flip camera'); flip.textContent = '⟲ Flip';
  el.querySelector('.cam-vw').appendChild(flip);
  flip.addEventListener('click', ev => { ev.stopPropagation(); if (st !== 'setup') return; facing = facing === 'environment' ? 'user' : 'environment'; rim = null; crop = null; zb.hidden = true; boxEl.hidden = true; el.querySelector('.cam-ring').hidden = true; go.disabled = true; msg.innerHTML = 'Prop your phone so it sees the whole hoop. Then <b>tap the rim</b> on the screen.'; openCam(); });
  // The camera only studies a 16:9 window around the rim, at the rim's own scale. That keeps a far-away or portrait-framed hoop big enough
  // to see the ball drop through the net. Zoom shrinks the window for hoops that are farther away.
  let zoom = 1, crop = null; const zb = document.createElement('button'); zb.className = 'cam-zoom'; zb.type = 'button'; zb.hidden = true; el.querySelector('.cam-vw').appendChild(zb);
  const boxEl = document.createElement('div'); boxEl.className = 'cam-box'; boxEl.hidden = true; el.querySelector('.cam-vw').appendChild(boxEl);
  const setCrop = () => {
    if (!rim || !v.videoWidth) return; const vw = v.videoWidth, vh = v.videoHeight;
    const cw = Math.min(vw, vh * 16 / 9) / zoom, ch = cw * 9 / 16;
    const x0 = Math.max(0, Math.min(vw - cw, rim.x * vw - cw / 2)), y0 = Math.max(0, Math.min(vh - ch, rim.y * vh - ch * 0.6));
    crop = { x0, y0, cw, ch, X: (rim.x * vw - x0) / cw * 160, Y: (rim.y * vh - y0) / ch * 90 };
    const r = v.getBoundingClientRect(), sc = Math.min(r.width / vw, r.height / vh), ox = (r.width - vw * sc) / 2, oy = (r.height - vh * sc) / 2;
    Object.assign(boxEl.style, { left: ox + x0 * sc + 'px', top: oy + y0 * sc + 'px', width: cw * sc + 'px', height: ch * sc + 'px' }); boxEl.hidden = true; zb.hidden = true; // the counter sizes itself from the ball, so no zoom needed
  };
  zb.addEventListener('click', ev => { ev.stopPropagation(); zoom = zoom === 1 ? 1.5 : zoom === 1.5 ? 2 : zoom === 2 ? 3 : 1; setCrop(); msg.innerHTML = `Watching the box around the rim. Keep the rim and the net inside it. ${zoom > 1 ? 'Zoomed for a far hoop.' : ''}`; });
  // iPhone Safari does not send click events from a <video>, so listen for the tap on the camera box instead.
  el.querySelector('.cam-vw').addEventListener('pointerup', ev => {
    if (ev.target.closest('button')) return;
    if (st !== 'setup' || !v.videoWidth) return;
    const r = v.getBoundingClientRect(), vw = v.videoWidth, vh = v.videoHeight, sc = Math.min(r.width / vw, r.height / vh), ox = (r.width - vw * sc) / 2, oy = (r.height - vh * sc) / 2;
    const nx = (ev.clientX - r.left - ox) / (vw * sc), ny = (ev.clientY - r.top - oy) / (vh * sc); if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
    rim = { x: nx, y: ny }; const ring = el.querySelector('.cam-ring'); ring.style.left = (ev.clientX - r.left) + 'px'; ring.style.top = (ev.clientY - r.top) + 'px'; ring.hidden = false;
    setCrop();
    msg.innerHTML = 'Rim locked. Tap <b>Start</b>, shoot, then tap <b>Done</b>. Jamoja counts every shot from the video.'; goOk();
  });
  const box = (x0, y0, w, h) => ({ x0: Math.max(0, Math.round(x0)), y0: Math.max(0, Math.round(y0)), x1: Math.min(160, Math.round(x0 + w)), y1: Math.min(90, Math.round(y0 + h)) });
  const diff = (a, b, q) => { let t = 0, n = 0; for (let y = q.y0; y < q.y1; y++) for (let x = q.x0; x < q.x1; x++) { const i = y * 160 + x; t += Math.abs(a[i] - b[i]); n++; } return n ? t / n : 0; };
  const finish = async () => {
    if (st !== 'run') return; st = 'saving'; clearInterval(T); clearInterval(S); VO.say(VO.m === 'hype' ? "That's time. Let's go to the tape." : 'Done. Counting your shots from the video.', true);
    el.querySelector('.cam-p').innerHTML = '<p class="cam-msg">Saving your score and proof video. This can take up to 30 seconds.</p>';
    const type = rec.mimeType || 'video/webm';
    const blob = await new Promise(ok => { const out = () => ok(new Blob(buf, { type })); if (rec.state === 'inactive') return out(); rec.onstop = out; rec.stop(); });
    CAM.stop(); R.keepAwake(false);
    if (blob.size < EMPTY_VID) { // the phone sent no picture: don't score a drill nobody filmed
      track('cam_problem', { where: d.id, why: 'empty', size: blob.size }); LIVE_OV.delete(kill); kill();
      return camDrill(d, { ...opt, banner: '<b>That one did not record, so it was not scored.</b> Your camera sent no picture.' });
    }
    const secs = Math.round((Date.now() - t0) / 1000), url = URL.createObjectURL(blob);
    // Film first, count after: study the whole recording frame by frame around the rim, then the player checks every shot.
    el.querySelector('.cam-p').innerHTML = '<div class="bar"><b class="rsb"></b></div><p class="cam-msg rst">Counting your shots from the video… keep this screen open.</p>';
    let found = null;
    try { found = await scanShots(url, rim, zoom, (p2, sh) => { const bb = el.querySelector('.rsb'); if (bb) bb.style.width = (p2 * 100) + '%'; const tt = el.querySelector('.rst'); if (tt) tt.textContent = `Counting your shots… ${Math.round(p2 * 100)}% · ${sh.filter(x => x.made).length}/${sh.length} so far`; }, el.querySelector('.cam-vw')); }
    catch (e) { found = null; }
    if (!found) found = liveShots; // couldn't study the file: fall back to what the live counter saw
    track('cam_drill_scanned', { d: d.id, live: liveShots.length, found: found.length });
    LIVE_OV.delete(kill); el.remove(); document.documentElement.style.overflow = '';
    let saveA = null;
    reviewShots(d, url, found, {
      onCancel: () => opt.onClose && opt.onClose(),
      onDone: () => opt.onClose && opt.onClose(),
      onSave: async list => {
        const mk = list.filter(x => x.made).length, at2 = list.length;
        try {
          const key = `${ME.id}/drills/${Date.now()}.${/mp4/.test(type) ? 'mp4' : 'webm'}`;
          // Never lose the score: if the proof video can't upload (too big, slow signal), keep the result unverified and offer the video to the phone.
          let up = blob.size < 49 * 1048576; if (up) { try { await Promise.race([storage.upload(key, blob, type.split(';')[0]), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 25000))]); } catch (e2) { up = false; } }
          if (!up) { const a2 = document.createElement('a'); a2.href = url; a2.download = `jamoja-${d.id}-${mk}.${/mp4/.test(type) ? 'mp4' : 'webm'}`; a2.className = 'btn g'; a2.textContent = 'Save video to phone'; saveA = a2; }
          const r = await drills.add({ drill_id: d.id, makes: mk, attempts: SHOTS_D ? at2 : mk, secs, verified: up, video_path: up ? key : null, marks: list.map(x => x.made ? x.t : -Math.max(0.1, x.t)), place: myCourt() || null });
          track('cam_drill_done', { d: d.id, makes: mk, att: at2, moved });
          const n2 = opt.onSaved ? await opt.onSaved(r) : '';
          return (up ? '' : 'Saved. The video was too big to upload here, so this one is unverified. ') + (n2 || '');
        } catch (e) { return 'Could not save: ' + esc(e.message); }
      },
      get saveA() { return saveA; },
      reel: (list, msgEl) => makeReel(d, blob, list.filter(x => x.made).length, list.length, secs, true, msgEl, list),
      card: list => shareCard(d, list.filter(x => x.made).length, list.length, true),
      chal: list => shareChallenge(d, list.filter(x => x.made).length, list.length),
    });
  };
  el.addEventListener('click', e => {
    if (e.target.closest('a[download]')) return;
    if (e.target.closest('a')) { stopAll(); el.remove(); document.documentElement.style.overflow = ''; return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x !== undefined) { if (st === 'saving') return; if (st === 'run') { if (b.closest('.cam-p')) return finish(); if (!confirmIn(b)) return; } return close(); } // Done: count every shot from the recording; the X still asks before throwing a session away
    if (b.dataset.vo !== undefined) { VO.next(); b.outerHTML = voChip(); VO.say(VO.m === 'hype' ? 'Announcer on.' : VO.m === 'coach' ? 'Coach on.' : '', true); return; }
    if (b.dataset.tap !== undefined) { stopAll(); el.remove(); document.documentElement.style.overflow = ''; return opt.tapBackup(); }
    if (b.dataset.go !== undefined && st === 'setup' && rim && CAM.ok) {
      VO.say(voCall('start', { d, target: opt.target }), true);
      const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'], type = types.find(x => window.MediaRecorder && MediaRecorder.isTypeSupported(x));
      try { rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 800000, audioBitsPerSecond: 48000 }); /* ~6 MB a minute, so a long drill stays under the 50 MB upload limit */ } catch (err) { rec = new MediaRecorder(stream); }
      buf = []; rec.ondataavailable = ev => { if (ev.data && ev.data.size) buf.push(ev.data); }; rec.start(1000);
      st = 'run'; t0 = Date.now(); R.keepAwake(true); flip.hidden = true; zb.hidden = true; boxEl.hidden = true; el.classList.add('rec-only');
      el.querySelector('.cam-hud').hidden = false; el.querySelector('.cam-ring').classList.add('live');
      el.querySelector('.cam-p').innerHTML = `<p class="cam-msg">${opt.target != null ? `Beat <b>${opt.target}</b>. ` : ''}Recording. Shoot your ${SHOTS_D ? d.n + ' shots' : 'drill'}, then tap Done. Jamoja counts every shot from the video after.</p><div class="rv-nav"><button class="btn" data-x>Done, count my shots</button></div>`;
      const hud = () => { el.querySelector('.cam-n').textContent = makes; if (SHOTS_D) { el.querySelector('.cam-t').textContent = `${att}/${d.n}`; el.querySelector('.cam-sp').textContent = spot(); } };
      const tick = () => { if (SHOTS_D) { el.querySelector('.cam-t').textContent = mmss(Math.floor((Date.now() - t0) / 1000)); return; } const left = d.secs - Math.floor((Date.now() - t0) / 1000); el.querySelector('.cam-t').textContent = mmss(left); if (left <= 3 && left > 0) { try { navigator.vibrate && navigator.vibrate(40); } catch (er) { /* none */ } } if ([30, 10, 3, 2, 1].includes(left) && !vSaid[left] && left < d.secs) { vSaid[left] = 1; VO.say(voCall('time', { d, left }), left <= 3); } if (left <= 0) finish(); };
      const flash = (txt, miss) => { const f = el.querySelector('.cam-flash'); f.textContent = txt; f.classList.toggle('miss', !!miss); f.hidden = false; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); };
      const shot = made => { // one attempt decided
        const tt = (Date.now() - t0) / 1000; liveShots.push({ t: +tt.toFixed(1), made }); if (made) { makes++; marks.push(tt); } att += SHOTS_D ? 1 : 0;
        flash(made ? 'BUCKET' : 'MISS', !made); try { navigator.vibrate && navigator.vibrate(made ? 30 : 10); } catch (er) { /* none */ }
        vRun = made ? vRun + 1 : 0; if (made) VO.say(voCall('make', { d, makes, att, run: vRun, target: opt.target }), true); // live calls are makes only: the final count comes from the video
        hud();
      };
      tick(); T = setInterval(tick, 250);
      S = setInterval(() => {
        return; // live counting is off: Jamoja counts from the full video after you tap Done (smoother recording, no jumping numbers)
        if (st !== 'run' || !v.videoWidth) return;
        if (!crop) setCrop(); const C = crop || { x0: 0, y0: 0, cw: v.videoWidth, ch: v.videoHeight, X: rim.x * 160, Y: rim.y * 90 };
        cx.drawImage(v, C.x0, C.y0, C.cw, C.ch, 0, 0, 160, 90); const px = cx.getImageData(0, 0, 160, 90).data, g = new Uint8Array(14400);
        for (let i = 0, j = 0; j < 14400; i += 4, j++) g[j] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
        if (prev) {
          const X = C.X, Y = C.Y, net = diff(g, prev, box(X - 6, Y - 1, 12, 11)), board = diff(g, prev, box(X - 12, Y - 14, 24, 11)), now2 = performance.now();
          // Whole-frame change: if everything moves, the camera moved, so ignore that moment.
          let gl = 0; for (let k = 0; k < 14400; k += 7) gl += Math.abs(g[k] - prev[k]); gl /= 2057; const still = gl < 6;
          if (gl > 8) moved++;
          // Ball arrives just above the rim, then the net moves = make. Ball arrives and the net stays still for 1.4 s = miss. (Tuned on real footage.)
          const above = diff(g, prev, box(X - 8, Y - 7, 16, 7)), nv = net - 1.5 * board, swish = still && nv - netBase > 16, arrive = still && above - aboveBase > 8;
          if (!ev0) { netBase = netBase * 0.92 + Math.max(0, nv) * 0.08; aboveBase = aboveBase * 0.92 + above * 0.08; } // wind: compare to the net's recent normal sway
          if (ev0 && swish) { ev0 = 0; lastEv = now2; lastMake = now2; shot(true); }
          else if (ev0 && now2 - ev0 > 1400) { ev0 = 0; lastEv = now2; if (SHOTS_D) shot(false); }
          else if (!ev0 && still && nv - netBase > 29 && now2 - lastMake > 1300 && now2 - lastEv > 900) { lastEv = now2; lastMake = now2; shot(true); }
          else if (!ev0 && arrive && now2 - lastEv > 1500) ev0 = now2;
        }
        prev = g;
      }, 80);
    }
  });
}
// ---------- Handles drills: phone faces you, the camera counts reps from motion at knee height (where the ball lives).
// 'bounce' counts every dribble (a spike of motion near the floor). 'switch' counts every time the ball changes sides.
const MOVE_PATH = { bounce: 'M100 40 L100 112', cross: 'M58 112 L100 80 L142 112 L100 80 Z', legs: 'M62 112 Q100 128 138 112 Q100 128 62 112', behind: 'M62 96 Q100 60 138 96 Q100 60 62 96', mis: 'M58 112 L78 98 L58 112 L100 80 L142 112 L122 98 L142 112 L100 80 Z', fig8: 'M100 100 C70 70 50 120 100 100 C150 80 130 130 100 100', inout: 'M120 112 Q96 100 112 84 Q130 98 120 112', tweencross: 'M62 112 Q100 128 138 112 L100 80 L62 112', tweenbehind: 'M62 112 Q100 128 138 112 L100 80 L62 112 Q100 60 138 96', inoutcross: 'M120 112 Q100 100 116 86 L142 112 L100 80 L58 112' };
function moveDemo(d) {
  return `<svg class="mv" viewBox="0 0 200 140" aria-hidden="true"><circle cx="100" cy="22" r="10" class="mv-b"/><path d="M100 32v42M100 74l-26 50M100 74l26 50M100 44l-38 28M100 44l38 28" class="mv-b"/><path d="${MOVE_PATH[d.move] || MOVE_PATH.bounce}" class="mv-p"/><circle r="8" class="mv-ball" style="offset-path:path('${MOVE_PATH[d.move] || MOVE_PATH.bounce}')"/></svg>`;
}
function camReps(d, opt = {}) {
  track('reps_open', { d: d.id });
  const el = document.createElement('div'); el.className = 'rv dr cam reps'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  let cd = 0, st = 'setup', prev = null, reps = 0, t0 = 0, T = null, S = null, up = false, lowY = 0, highY = 99, lastRep = -1e9, cxs = 0, side = 0;
  const C = 2 * Math.PI * 88;
  const stopAll = () => { clearInterval(T); clearInterval(S); clearInterval(cd); CAM.stop(); R.keepAwake(false); };
  const kill = () => { stopAll(); el.remove(); document.documentElement.style.overflow = ''; }; LIVE_OV.add(kill);
  const close = () => { LIVE_OV.delete(kill); kill(); if (opt.onClose) opt.onClose(); };
  el.innerHTML = `<div class="rv-top"><b>${esc(d.name)}</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
    <div class="rp-stage"><video playsinline muted autoplay></video>
      <div class="rp-demo">${moveDemo(d)}<p class="dr-how">${esc(d.how)}</p><p class="mu" style="font-size:13px">Prop the phone at waist height, screen facing you. Stand 2 to 3 steps back so your whole body and the ball are in the picture.</p></div>
      <div class="rp-ring" hidden><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" class="rr-bg"/><circle cx="100" cy="100" r="88" class="rr-fg" style="stroke-dasharray:${C};stroke-dashoffset:0"/></svg><div class="rr-in"><div class="rr-n">0</div><div class="rr-t">0:30</div></div></div>
      <div class="rp-go" hidden></div></div>
    <div class="cam-p"><div class="rv-nav"><button class="btn" data-go disabled>Start · ${d.secs} sec</button></div>${opt.tapBackup ? '<button class="cam-alt" data-tap>No camera handy? Count with taps</button>' : ''}</div>`;
  const v = el.querySelector('video');
  const goB = el.querySelector('[data-go]');
  const CAM = camera({ v, host: el.querySelector('.rp-stage'), video: { facingMode: { ideal: 'user' }, width: { ideal: 640 }, height: { ideal: 480 } }, log: camLog(d.id), quiet: () => st === 'done',
    onReady: () => { if (st === 'setup') goB.disabled = false; }, onLost: () => { if (st === 'setup') goB.disabled = true; else if (st !== 'done') { st = 'done'; LIVE_OV.delete(kill); kill(); toast('The camera stopped, so that set was not scored.'); camReps(d, opt); } } });
  CAM.open();
  const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90; const cx = cv.getContext('2d', { willReadFrequently: true });
  const bump = () => { reps++; lastRep = performance.now(); const n = el.querySelector('.rr-n'); n.textContent = reps; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); try { navigator.vibrate && navigator.vibrate(12); } catch (e) { /* none */ } };
  const finish = async () => {
    if (st !== 'run') return; st = 'done'; stopAll(); const secs = Math.round((Date.now() - t0) / 1000); let note = '';
    try { const r = await drills.add({ drill_id: d.id, makes: reps, attempts: reps, secs }); track('reps_done', { d: d.id, reps }); if (opt.onSaved) note = await opt.onSaved(r); } catch (e) { note = 'Could not save: ' + esc(e.message); }
    const pb = opt.pb; const isPb = !pb || reps > pb.makes;
    el.querySelector('.rp-stage').innerHTML = `<div class="dr-body dr-live"><div class="dr-res">${isPb && reps ? '<span class="dr-new">NEW BEST</span>' : ''}<div class="dr-big">${reps}</div><div class="dr-score">${d.count === 'bounce' ? 'dribbles' : 'reps'} in ${secs} seconds</div>${pb && !isPb ? `<p class="mu">Best: ${pb.makes}. ${pb.makes - reps} more to beat it.</p>` : ''}${note ? `<div class="dr-note">${note}</div>` : ''}</div></div>`;
    el.querySelector('.cam-p').innerHTML = '<div class="rv-nav"><button class="btn" data-x>Done</button></div>';
  };
  const start = () => {
    st = 'run'; t0 = Date.now(); R.keepAwake(true); el.querySelector('.rp-ring').hidden = false;
    el.querySelector('.cam-p').innerHTML = '<div class="rv-nav"><button class="btn g" data-end>End early</button></div>';
    const fg = el.querySelector('.rr-fg'), tt = el.querySelector('.rr-t');
    T = setInterval(() => { const el2 = (Date.now() - t0) / 1000, left = Math.max(0, d.secs - el2); fg.style.strokeDashoffset = C * (el2 / d.secs); tt.textContent = `0:${String(Math.ceil(left)).padStart(2, '0')}`; if (left <= 0) finish(); }, 100);
    S = setInterval(() => {
      if (st !== 'run' || !v.videoWidth) return;
      cx.drawImage(v, 0, 0, 160, 90); const px = cx.getImageData(0, 0, 160, 90).data, g = new Uint8Array(14400);
      for (let i = 0, j = 0; j < 14400; i += 4, j++) g[j] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
      // Find the ball: basketball orange AND moving (orange walls and shirts that stand still do not count), in the lower 60% of the picture.
      let bx = 0, by = 0, bn = 0;
      if (prev) for (let y = 36; y < 90; y++) for (let x = 0; x < 160; x++) { const j = y * 160 + x, k = j * 4, r = px[k], gg = px[k + 1], bb = px[k + 2];
        if (r > 130 && r - gg > 35 && r - bb > 70 && gg > 35 && Math.abs(g[j] - prev[j]) > 14) { bx += x; by += y; bn++; } }
      const now = performance.now();
      if (bn >= 3) {
        bx /= bn; by /= bn;
        if (d.count === 'bounce') { // a dribble = the ball reaching its lowest point and coming back up
          if (by > lowY) lowY = by;
          if (!up && by < lowY - 4 && now - lastRep > 170) { up = true; bump(); highY = by; }
          if (up) { if (by < highY) highY = by; if (by > highY + 4) { up = false; lowY = by; } }
        } else { // a switch = the ball moving from one side of your body to the other
          cxs = cxs ? cxs * 0.96 + bx * 0.04 : bx; const off = bx - cxs, s2 = off > 6 ? 1 : off < -6 ? -1 : 0;
          if (s2 && s2 !== side) { if (side && now - lastRep > 180) bump(); side = s2; }
        }
      }
      prev = g;
    }, 80);
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x !== undefined) { if (st === 'run') { if (!confirmIn(b)) return; if (reps) return finish(); } return close(); }
    if (b.dataset.tap !== undefined) { stopAll(); el.remove(); document.documentElement.style.overflow = ''; return opt.tapBackup(); }
    if (b.dataset.end !== undefined) return finish();
    if (b.dataset.go !== undefined && st === 'setup') {
      if (!CAM.ok) return toast('Camera is not on yet.');
      st = 'count'; el.querySelector('.rp-demo').hidden = true; el.querySelector('.cam-p').innerHTML = '';
      const go = el.querySelector('.rp-go'); go.hidden = false; let k = 3; go.textContent = k;
      cd = setInterval(() => { k--; if (k > 0) { go.textContent = k; return; } clearInterval(cd); go.textContent = 'GO'; setTimeout(() => { if (st !== 'count' || !el.isConnected) return; go.hidden = true; start(); }, 400); }, 800);
    }
  });
}
// ---------- Live head to head: split screen like an IG Live guest, a shared 3-2-1, both phones count their own reps, scores live on both screens.
// Video goes phone to phone (WebRTC). The handshake and the scores go over a realtime channel. If video cannot connect, scores still work.
function repCounter(kind) { // same ball tracking as Handles drills: moving basketball orange in the lower part of the picture
  let up = false, lowY = 0, highY = 99, last = -1e9, cxs = 0, side = 0;
  return (px, g, prev, now) => {
    if (!prev) return false; let bx = 0, by = 0, bn = 0;
    for (let y = 36; y < 90; y++) for (let x = 0; x < 160; x++) { const j = y * 160 + x, k = j * 4, r = px[k], gg = px[k + 1], bb = px[k + 2];
      if (r > 130 && r - gg > 35 && r - bb > 70 && gg > 35 && Math.abs(g[j] - prev[j]) > 14) { bx += x; by += y; bn++; } }
    if (bn < 3) return false; bx /= bn; by /= bn;
    if (kind === 'bounce') {
      if (by > lowY) lowY = by;
      if (!up && by < lowY - 4 && now - last > 170) { up = true; highY = by; last = now; return true; }
      if (up) { if (by < highY) highY = by; if (by > highY + 4) { up = false; lowY = by; } }
      return false;
    }
    cxs = cxs ? cxs * 0.96 + bx * 0.04 : bx; const off = bx - cxs, s2 = off > 6 ? 1 : off < -6 ? -1 : 0;
    if (s2 && s2 !== side) { const hit = side && now - last > 180; side = s2; if (hit) { last = now; return true; } }
    return false;
  };
}
async function liveRoom(id) {
  if (!ME) return go('#/login?next=' + encodeURIComponent('#/vs/' + id));
  const r = await rooms.get(id).catch(() => null);
  if (!r || (r.host_id !== ME.id && r.guest_id !== ME.id)) { V.innerHTML = '<h1>Not found</h1><p class="mu">This live head to head is not yours or no longer exists.</p><a class="btn g" href="#/drills">Back to Train</a>'; return; }
  const d = drillById(r.drill_id), amHost = r.host_id === ME.id, me = amHost ? r.host : r.guest, them = amHost ? r.guest : r.host;
  const old = Date.now() - new Date(r.created_at) > 15 * 60e3;
  if (r.status === 'done' && r.battle_id) return go('#/b/' + r.battle_id);
  if (['declined', 'cancelled', 'done'].includes(r.status) || (old && r.status === 'invited')) {
    V.innerHTML = `<h1>${ic('h2h')} Live head to head</h1><p class="mu">${r.status === 'declined' ? `${esc(them.name)} passed on this one.` : 'This invite is over.'}</p><a class="btn" href="#/drills?vs=${encodeURIComponent(them.handle)}&live=1">Start a new one</a>`; return;
  }
  if (!amHost && r.status === 'invited') rooms.set(id, { status: 'live' }).catch(() => {});
  await storage.prep([me && me.avatar, them && them.avatar].filter(Boolean));
  const el = document.createElement('div'); el.className = 'rv lvr'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  el.innerHTML = `<div class="lv-tile them"><video playsinline autoplay></video><div class="lv-ph">${avatar(them, 72)}<span class="mu lv-wait">Waiting for ${esc(them.name)} to join…</span></div><div class="lv-tag"><b>${esc(them.name)}</b><span class="lv-st"></span></div><div class="lv-score" data-s="them">0</div></div>
    <div class="lv-mid"><span class="lv-vs">VS</span><b class="lv-name">${esc(d.name)}</b><span class="lv-clock">0:${String(d.secs).padStart(2, '0')}</span></div>
    <div class="lv-tile me"><video playsinline autoplay muted></video><div class="lv-tag"><b>You</b><span class="lv-st"></span></div><div class="lv-score" data-s="me">0</div><div class="lv-go" hidden></div></div>
    <div class="lv-bar"><button class="rv-x" data-x aria-label="Leave">✕</button><span class="lv-msg mu">Prop your phone facing you, 2 to 3 steps back.</span><button class="btn s" data-ready disabled>Ready</button></div>`;
  const vThem = el.querySelector('.them video'), vMe = el.querySelector('.me video'), msg = el.querySelector('.lv-msg'), readyB = el.querySelector('[data-ready]');
  let stream = null, pc = null, ch = null, st = 'lobby', iReady = false, theyReady = false, here = false, my = 0, their = 0, t0 = 0, S = null, T = null, iceQ = [], remoteSet = false, theirDone = null, videoOk = false;
  const say = t => { msg.textContent = t; };
  const setScore = (who, n) => { const e = el.querySelector(`[data-s="${who}"]`); e.textContent = n; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
  const leave = (silent) => { clearInterval(S); clearInterval(T); try { pc && pc.close(); } catch (e) { /* closed */ } if (stream) stream.getTracks().forEach(t => t.stop()); if (ch) { ch.send({ t: 'bye' }).catch(() => {}); setTimeout(() => ch.close(), 300); } R.keepAwake(false); el.remove(); document.documentElement.style.overflow = '';
    if (!silent && amHost && !here && st === 'lobby') rooms.set(id, { status: 'cancelled' }).catch(() => {}); };
  LIVE_OV.add(() => leave());
  const send = m => ch && ch.send(m).catch(() => {});
  const newPc = () => {
    pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] });
    if (stream) stream.getTracks().forEach(t => pc.addTrack(t, stream));
    pc.ontrack = e => { vThem.srcObject = e.streams[0]; el.querySelector('.lv-ph').hidden = true; videoOk = true; };
    pc.onicecandidate = e => { if (e.candidate) send({ t: 'ice', c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') noVideo(); };
    remoteSet = false; iceQ = [];
  };
  const noVideo = () => { if (videoOk) return; el.querySelector('.lv-wait').textContent = `${them.name} is here. Video could not connect on this network, so it is scores only.`; };
  const offer = async () => { newPc(); const o = await pc.createOffer(); await pc.setLocalDescription(o); send({ t: 'offer', sdp: pc.localDescription.toJSON() }); };
  const flushIce = async () => { remoteSet = true; for (const c of iceQ) { try { await pc.addIceCandidate(c); } catch (e) { /* stale */ } } iceQ = []; };
  const arrived = () => { if (here) return; here = true; el.querySelector('.lv-wait').textContent = `${them.name} is here. Connecting video…`; readyB.disabled = !stream; say('Tap Ready when you are set.'); setTimeout(() => { if (!videoOk) noVideo(); }, 15000); };
  const onMsg = async m => {
    try {
      if (m.t === 'hi') { arrived(); if (amHost && st === 'lobby') await offer(); else if (!amHost && !m.reply) send({ t: 'hi', reply: 1 }); }
      else if (m.t === 'offer' && !amHost) { arrived(); newPc(); await pc.setRemoteDescription(m.sdp); await flushIce(); const a = await pc.createAnswer(); await pc.setLocalDescription(a); send({ t: 'answer', sdp: pc.localDescription.toJSON() }); }
      else if (m.t === 'answer' && amHost && pc) { await pc.setRemoteDescription(m.sdp); await flushIce(); }
      else if (m.t === 'ice' && pc) { if (remoteSet) await pc.addIceCandidate(m.c); else iceQ.push(m.c); }
      else if (m.t === 'ready') { theyReady = true; el.querySelector('.them .lv-st').textContent = 'Ready'; maybeStart(); }
      else if (m.t === 'start' && st === 'lobby') countdown();
      else if (m.t === 'score') { their = m.n; setScore('them', their); }
      else if (m.t === 'done') { their = m.n; setScore('them', their); theirDone = m.n; if (st === 'over') showEnd(); }
      else if (m.t === 'bid' && !amHost) answerBattle(m.id);
      else if (m.t === 'rematch') { leave(true); go('#/vs/' + m.id); }
      else if (m.t === 'bye' && st !== 'over') { say(`${them.name} left.`); el.querySelector('.lv-wait').textContent = `${them.name} left the room.`; el.querySelector('.lv-ph').hidden = false; }
    } catch (e) { console.warn('live', e); }
  };
  const maybeStart = () => { if (amHost && iReady && theyReady && st === 'lobby') { send({ t: 'start' }); countdown(); } };
  const countdown = () => {
    st = 'count'; readyB.hidden = true; say('Here we go.'); const g2 = el.querySelector('.lv-go'); g2.hidden = false; let k = 3; g2.textContent = k;
    const iv = setInterval(() => { k--; if (k > 0) { g2.textContent = k; return; } clearInterval(iv); g2.textContent = 'GO'; setTimeout(() => { g2.hidden = true; run(); }, 400); }, 800);
  };
  const run = () => {
    st = 'run'; t0 = Date.now(); R.keepAwake(true); say(d.count === 'bounce' ? 'Every dribble counts.' : 'Every cross counts.');
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90; const cx = cv.getContext('2d', { willReadFrequently: true });
    const count = repCounter(d.count); let prev = null;
    S = setInterval(() => { if (!vMe.videoWidth) return; cx.drawImage(vMe, 0, 0, 160, 90); const px = cx.getImageData(0, 0, 160, 90).data, g = new Uint8Array(14400);
      for (let i = 0, j = 0; j < 14400; i += 4, j++) g[j] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
      if (count(px, g, prev, performance.now())) { my++; setScore('me', my); send({ t: 'score', n: my }); try { navigator.vibrate && navigator.vibrate(12); } catch (e) { /* none */ } }
      prev = g; }, 80);
    const clock = el.querySelector('.lv-clock');
    T = setInterval(() => { const left = Math.max(0, d.secs - (Date.now() - t0) / 1000); clock.textContent = `0:${String(Math.ceil(left)).padStart(2, '0')}`; if (left <= 0) end(); }, 100);
  };
  let myRes = null;
  const end = async () => {
    if (st !== 'run') return; st = 'over'; clearInterval(S); clearInterval(T); R.keepAwake(false); send({ t: 'done', n: my });
    showEnd();
    if (amHost) { try { myRes = await drills.add({ drill_id: d.id, makes: my, attempts: my, secs: d.secs }); const bt = await battles.create(d.id, them.id, myRes.id); await rooms.set(id, { status: 'done', battle_id: bt.id }); send({ t: 'bid', id: bt.id }); track('live_h2h_done', { d: d.id, my, their }); } catch (e) { toast('Could not save: ' + e.message); } }
  };
  const answerBattle = async bid => { try { myRes = await drills.add({ drill_id: d.id, makes: my, attempts: my, secs: d.secs }); await battles.answer(bid, myRes.id); track('live_h2h_done', { d: d.id, my, their }); } catch (e) { toast('Could not save: ' + e.message); } };
  const showEnd = () => {
    const w = theirDone == null && their <= my ? null : my > their ? 'me' : their > my ? 'them' : 'tie';
    const txt = theirDone == null ? 'Waiting for the final score…' : w === 'me' ? '🔥 You win.' : w === 'them' ? `${them.name} takes it. Run it back?` : 'Dead even. Tie.';
    el.querySelector('.lv-bar').innerHTML = `<button class="rv-x" data-x aria-label="Leave">✕</button><span class="lv-msg"><b>${esc(txt)}</b> ${my}-${their}</span>${theirDone != null ? '<button class="btn s" data-rematch>Rematch</button>' : ''}`;
    el.querySelectorAll('.lv-tile').forEach(t => t.classList.remove('won'));
    if (theirDone != null && w !== 'tie') el.querySelector(w === 'me' ? '.me' : '.them').classList.add('won');
  };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x !== undefined) { if (st === 'run' && !confirmIn(b)) return; leave(); go('#/drills'); return; }
    if (b.dataset.ready !== undefined && !iReady) { iReady = true; b.textContent = 'Ready ✓'; b.disabled = true; el.querySelector('.me .lv-st').textContent = 'Ready'; send({ t: 'ready' }); say(theyReady ? 'Starting…' : `Waiting for ${them.name}…`); maybeStart(); }
    if (b.dataset.rematch !== undefined) { b.disabled = true; try { const nr = await rooms.create(them.id, d.id); send({ t: 'rematch', id: nr.id }); leave(true); go('#/vs/' + nr.id); } catch (err) { toast(err.message); b.disabled = false; } }
  });
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'user' }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: true }); vMe.srcObject = stream; }
  catch (e) { say('Allow camera and microphone to go live.'); }
  ch = channel('h2h:' + id, onMsg); await ch.ready; send({ t: 'hi' });
  track('live_h2h_open', { host: amHost });
}
// Watch a camera drill's proof video, with every counted make marked.
function watchProof(r, who) {
  const el = document.createElement('div'); el.className = 'rv'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  const m = (Array.isArray(r.marks) ? r.marks : []).filter(x => x > 0);
  el.innerHTML = `<div class="rv-top"><b>${ic('cam')} ${esc(who)}: ${r.makes} makes</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
    <div class="rv-vw"><video class="rv-v" src="${esc(storage.url(r.video_path))}" playsinline controls autoplay></video></div>
    <div class="rv-p"><div class="rv-l">Counted makes <span class="mu">(tap to jump)</span></div><div class="rv-c">${m.map((t, i) => `<button class="chip" data-t="${t}">#${i + 1} · ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}</button>`).join('') || '<span class="mu">None</span>'}</div></div>`;
  const v = el.querySelector('video');
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.x !== undefined) { el.remove(); document.documentElement.style.overflow = ''; return; } if (b.dataset.t) { v.currentTime = Math.max(0, +b.dataset.t - 2); v.play().catch(() => {}); } });
}
// ---------- Battles: drill vs drill, anywhere. You shoot first, they get 48 hours.
const bState = b => b.status === 'open' && new Date(b.expires_at) < new Date() ? 'expired' : b.status;
function battleList(bl) {
  if (!bl.length) return `<div class="card dr-cta"><b>${ic('h2h')} Head to Head</b><span class="mu">Open a friend's profile and tap Challenge. Shoot a drill, they get 48 hours to beat it.</span></div>`;
  const done = bl.filter(b => b.status === 'done'), w = done.filter(b => b.winner_id === ME.id).length, l = done.filter(b => b.winner_id && b.winner_id !== ME.id).length;
  const row = b => { const d = drillById(b.drill_id); const me1 = b.challenger_id === ME.id, them = me1 ? b.opponent : b.challenger, st = bState(b);
    const mine = me1 ? b.ch : b.op, theirs = me1 ? b.op : b.ch;
    const tag = st === 'disputed' ? '<span class="bt-t">Disputed</span>' : st === 'open' ? (me1 ? '<span class="bt-t">Waiting</span>' : '<span class="bt-t go">Your turn</span>') : st === 'done' ? (b.winner_id === ME.id ? '<span class="bt-t win">W</span>' : b.winner_id ? '<span class="bt-t">L</span>' : '<span class="bt-t">Tie</span>') : `<span class="bt-t">${st === 'expired' ? 'Expired' : 'Declined'}</span>`;
    return `<a class="bt-row" href="#/b/${b.id}">${avatar(them, 36)}<span><b>vs ${esc(them ? them.name : 'Player')}</b><br><span class="mu">${esc(d ? d.name : b.drill_id)}${mine && theirs ? ` · ${mine.makes}-${theirs.makes}` : ''}</span></span>${tag}</a>`; };
  return `<h2>Head to Head <span class="mu" style="font:600 16px Inter,sans-serif">${w}-${l}</span></h2><div class="list">${bl.slice(0, 6).map(row).join('')}</div>`;
}
async function battlePage(id) {
  if (!ME) return go('#/login?next=' + encodeURIComponent('#/b/' + id));
  const b = await battles.get(id); if (!b) { V.innerHTML = '<h1>Battle not found</h1><a class="btn g" href="#/drills">Drills</a>'; return; }
  const d = drillById(b.drill_id); if (!d) { V.innerHTML = '<h1>Unknown drill</h1>'; return; }
  await storage.prep([b.challenger && b.challenger.avatar, b.opponent && b.opponent.avatar].filter(Boolean));
  const st = bState(b), amOpp = b.opponent_id === ME.id, amCh = b.challenger_id === ME.id;
  const side = (p, r, won, k) => `<div class="bt-side ${won ? 'won' : ''}">${avatar(p, 64)}<b>${esc(p ? p.name : 'Player')}</b>${won ? '<span class="bt-crown">👑 WINNER</span>' : ''}<div class="bt-score">${r ? drillScore(d, r) : '?'}</div><span class="mu">${r ? (d.kind === 'shots' ? pctOf(r.makes, r.attempts) + '%' : 'makes') : st === 'open' ? 'Not shot yet' : 'No score'}</span>${r && r.video_path ? `<button class="chip bt-proof" data-proof="${k}">▶ Watch proof</button>` : ''}</div>`;
  const left = new Date(b.expires_at) - Date.now(), hrs = Math.max(0, Math.round(left / 3600e3));
  V.innerHTML = `<div class="bt-head"><span class="eyebrow">${ic('h2h')} HEAD TO HEAD</span><h1 style="margin:4px 0 0">${esc(d.name)}</h1><p class="mu" style="margin:2px 0 0">${drillLen(d)} · most makes wins</p>${b.verified ? '<span class="cam-tag" style="margin-top:6px;display:inline-block">📹 Camera battle · makes counted on video</span>' : '<span class="mu" style="font-size:12px">Honor system</span>'}</div>
    <div class="bt-split">${side(b.challenger, b.ch, b.winner_id && b.winner_id === b.challenger_id, 'ch')}<div class="bt-vs">VS</div>${side(b.opponent, st === 'open' && amCh ? null : b.op, b.winner_id && b.winner_id === b.opponent_id, 'op')}</div>
    ${st === 'open' && amOpp ? `<p class="mu" style="text-align:center">${hrs} hour${hrs === 1 ? '' : 's'} left. Beat ${b.ch ? b.ch.makes : '?'} makes.</p><button class="btn w" id="btgo">${ic('h2h')} Shoot now</button><button class="btn g w" id="btno" style="margin-top:8px">Not this time</button>` : ''}
    ${st === 'open' && amCh ? `<p class="mu" style="text-align:center">Waiting on ${esc(b.opponent ? b.opponent.name : 'them')}. ${hrs} hour${hrs === 1 ? '' : 's'} left.</p>` : ''}
    ${st === 'done' ? `<p style="text-align:center;font-size:18px">${b.winner_id ? (b.winner_id === ME.id ? '🔥 You won this one.' : (amCh || amOpp) ? 'Run it back?' : '') : 'Dead even. Tie game.'}</p>` : ''}
    ${st === 'disputed' ? '<p class="mu" style="text-align:center">⚠️ Flagged. This one is disputed, so nobody gets the win. Watch the proof and run it back.</p>' : ''}
    ${st === 'done' && (amCh || amOpp) && b.winner_id && b.winner_id !== ME.id ? '<p style="text-align:center;margin:4px 0 0"><button class="btn s g" id="btflag">⚠️ Something wrong? Flag it</button></p>' : ''}
    ${st === 'expired' ? '<p class="mu" style="text-align:center">Time ran out.</p>' : st === 'declined' ? '<p class="mu" style="text-align:center">They passed on this one.</p>' : ''}
    ${(amCh || amOpp) && st !== 'open' ? `<a class="btn w" href="#/drills?vs=${esc(encodeURIComponent((amCh ? b.opponent : b.challenger).handle))}">${ic('h2h')} ${st === 'done' ? 'Rematch' : 'New challenge'}</a>` : ''}
    <a class="btn g w" href="#/drills" style="margin-top:8px">Back to Train</a>`;
  V.querySelectorAll('[data-proof]').forEach(x => x.onclick = () => { const k = x.dataset.proof; watchProof(k === 'ch' ? b.ch : b.op, (k === 'ch' ? b.challenger : b.opponent || {}).name || 'Player'); });
  const fl = document.getElementById('btflag'); if (fl) fl.onclick = async () => { if (!confirmIn(fl)) return; await battles.flag(id).catch(e => toast(e.message)); track('battle_flag'); battlePage(id); };
  const g2 = document.getElementById('btgo');
  if (g2) g2.onclick = () => { const o = { target: b.ch ? b.ch.makes : 0, banner: `${ic('h2h')} vs ${esc(b.challenger ? b.challenger.name : 'them')}: beat ${b.ch ? drillScore(d, b.ch) : ''}`, onClose: () => battlePage(id),
    onSaved: async r => { const x = await battles.answer(id, r.id); track('battle_done', { d: d.id, won: x.winner_id === ME.id }); return x.winner_id === ME.id ? '🔥 You won the battle.' : x.winner_id ? `${esc(b.challenger ? b.challenger.name : 'They')} takes this one. Rematch?` : 'Tie game.'; } };
    if (b.verified) camDrill(d, o); else drillRun(d, null, o); }; // camDrill takes (drill, options); passing null as options left a blank black screen
  const n2 = document.getElementById('btno'); if (n2) n2.onclick = async () => { if (!confirmIn(n2)) return; await battles.decline(id).catch(e => toast(e.message)); battlePage(id); };
}
function drillsCard(rs, me) {
  if (!rs.length) return me ? `<a class="card dr-cta" href="#/drills"><b>🏀 Drills</b><span class="mu">Get better between runs. Your bests show here.</span></a>` : '';
  const best = drillBests(rs), streak = drillStreak(rs);
  const top = Object.values(best).map(r => ({ r, d: drillById(r.drill_id) })).filter(x => x.d && !['sess', 'hsess'].includes(x.d.kind)).slice(0, 4);
  return `<div class="card pk"><div class="row" style="justify-content:space-between"><span class="eyebrow">DRILL BESTS</span><span class="mu" style="font-size:12px">${streak ? `🔥 ${streak}-day streak · ` : ''}${rs.length} drill${rs.length > 1 ? 's' : ''}</span></div>
    <div class="dr-bests">${top.map(({ r, d }) => `<div><b>${drillScore(d, r)}</b><span>${esc(d.name)}</span></div>`).join('')}</div>${me ? '<a class="btn s g" href="#/drills" style="margin-top:10px">Open drills</a>' : ''}</div>`;
}
// Auto shot spots for a game's clips (rough zones, no taps). Loaded only when used: the model is about 13 MB.
function autoSpotCard(hs, own) {
  if (!own || LOCAL) return '';
  const todo = hs.filter(h => SHOTS.has(h.play_type || 'Bucket') && h.play_type !== 'Miss' && h.shot_x == null);
  const auto = hs.filter(h => h.shot_src === 'auto' && h.shot_feet);
  if (!todo.length && !auto.length) return '';
  if (!todo.length) return `<div class="card as-c"><div><b>${ic('target')} Make spots exact</b><p class="mu" style="margin:2px 0 0;font-size:13px">${auto.length} spot${auto.length > 1 ? 's are' : ' is'} estimated. Tap the 4 corners of the paint once and Jamoja places every shot exactly.</p></div><button class="btn s g" id="ascal">Make exact</button></div>`;
  return `<div class="card as-c"><div><b>${ic('pin')} Shot chart</b><p class="mu" style="margin:2px 0 0;font-size:13px">${todo.length} shot${todo.length > 1 ? 's' : ''} without a spot yet.${auto.length ? ' Tap the paint corners once to make them exact.' : ''}</p></div><div class="as-b"><button class="btn s g" id="asgo">${auto.length ? 'Try again' : 'Find shot spots'}</button>${auto.length ? '<button class="btn s g" id="ascal">Make exact</button>' : ''}</div></div>`;
}
async function runAutoSpots(hs, btn, done, g) {
  if (busy) return; busy = true; R.keepAwake(true); btn.disabled = true; const t0 = Date.now();
  const say = t => { btn.textContent = t; };
  try {
    const S = await import('./spot.js?v=20270103d');
    const shots = hs.filter(h => SHOTS.has(h.play_type || 'Bucket') && h.play_type !== 'Miss');
    const todo = shots.filter(h => h.shot_x == null);
    say('Opening clips…');
    const vids = []; for (const h of shots.slice(0, 12)) { try { vids.push(await S.openVideo(storage.url(h.path))); } catch (e) { /* skip */ } }
    if (vids.length < 2) throw new Error('Need at least 2 clips from this game to find the rim.');
    const rim = await S.findRim(vids, p => say(`Finding the rim… ${Math.round(p * 100)}%`));
    if (!rim) throw new Error('Could not find the rim in these clips.');
    let placed = 0;
    for (let i = 0; i < todo.length; i++) {
      say(`Finding shooters… ${i + 1} of ${todo.length}`);
      const h = todo[i]; let v;
      try { v = vids[shots.indexOf(h)] || await S.openVideo(storage.url(h.path)); } catch (e) { continue; }
      const sh = await S.findShooter(v); if (!sh) continue;
      const feet = [+sh.fx.toFixed(4), +sh.fy.toFixed(4), +sh.h.toFixed(4)];
      const cs = g && g.court_cal ? S.calSpot(g.court_cal, feet) : null, sp = cs || S.estimateSpot(sh, rim, v.videoWidth, v.videoHeight);
      const patch = { shot_x: sp.x, shot_y: sp.y, shot_src: cs ? 'cal' : 'auto', shot_feet: feet };
      await highlights.update(h.id, patch); Object.assign(h, patch); placed++;
    }
    track('auto_spots', { n: todo.length, placed, secs: Math.round((Date.now() - t0) / 1000) });
    toast(placed ? `Placed ${placed} of ${todo.length} shots. Tap a play in Review plays to fix any spot.` : 'Could not find the shooters in these clips.');
  } catch (e) { toast(e.message); }
  busy = false; R.keepAwake(false); done();
}
// Exact shot spots: tap the 4 paint corners on a frame, once per game (same camera). Every shot with a known shooter is remapped.
async function calibrateCourt(g, hs, done) {
  const S = await import('./spot.js?v=20270103d');
  const clip = hs.find(h => h.path); if (!clip) return toast('No clip to calibrate on.');
  const el = document.createElement('div'); el.className = 'rv'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  const names = ['Baseline, left corner of the paint', 'Baseline, right corner of the paint', 'Free throw line, right end', 'Free throw line, left end'];
  let pts = [];
  el.innerHTML = `<div class="rv-top"><b>${ic('target')} Make spots exact</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
    <div class="rv-vw cal-vw"><video class="rv-v" src="${esc(storage.url(clip.path))}" playsinline muted preload="auto"></video><div class="cal-dots"></div></div>
    <div class="rv-p"><div class="rv-l cal-step"></div><p class="mu" style="margin:0;font-size:13px">Left and right as you see it on screen. Pick a clip where the lines are clear. You only do this once per game.</p></div>
    <div class="rv-nav"><button class="btn g" data-undo>Undo</button><button class="btn" data-save disabled>Place my shots</button></div>`;
  const v = el.querySelector('video'), dots = el.querySelector('.cal-dots');
  v.addEventListener('loadeddata', () => { v.currentTime = Math.min(1, v.duration / 2); }, { once: true });
  const box = () => { const r = v.getBoundingClientRect(), c = dots.getBoundingClientRect(), vw = v.videoWidth, vh = v.videoHeight, sc = Math.min(r.width / vw, r.height / vh);
    return { r, w: vw * sc, h: vh * sc, ox: (r.width - vw * sc) / 2, oy: (r.height - vh * sc) / 2, dx: r.left - c.left, dy: r.top - c.top }; };
  const draw = () => {
    el.querySelector('.cal-step').innerHTML = pts.length < 4 ? `Tap ${pts.length + 1} of 4: <span style="color:var(--o)">${names[pts.length]}</span>` : 'All 4 set. Place your shots.';
    el.querySelector('[data-save]').disabled = pts.length < 4;
    if (!v.videoWidth) return; const b = box();
    dots.innerHTML = pts.map((p, i) => `<i style="left:${b.dx + b.ox + p[0] * b.w}px;top:${b.dy + b.oy + p[1] * b.h}px">${i + 1}</i>`).join('') +
      (pts.length > 1 ? `<svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><polyline fill="none" stroke="#ff5a1f" stroke-width="2" points="${[...pts, ...(pts.length === 4 ? [pts[0]] : [])].map(p => `${b.dx + b.ox + p[0] * b.w},${b.dy + b.oy + p[1] * b.h}`).join(' ')}"/></svg>` : '');
  };
  v.addEventListener('seeked', draw); draw();
  const close = () => { el.remove(); document.documentElement.style.overflow = ''; };
  el.addEventListener('click', async e => {
    if (e.target === v && pts.length < 4 && v.videoWidth) {
      const b = box(), x = (e.clientX - b.r.left - b.ox) / b.w, y = (e.clientY - b.r.top - b.oy) / b.h;
      if (x < 0 || x > 1 || y < 0 || y > 1) return; pts.push([+x.toFixed(4), +y.toFixed(4)]); return draw();
    }
    const btn = e.target.closest('button'); if (!btn) return;
    if (btn.dataset.x !== undefined) return close();
    if (btn.dataset.undo !== undefined) { pts.pop(); return draw(); }
    if (btn.dataset.save !== undefined) {
      btn.disabled = true; btn.textContent = 'Placing…';
      try {
        await games.setCal(g.id, pts); g.court_cal = pts; let n = 0;
        for (const h of hs) { if (!h.shot_feet || h.shot_src === 'tap') continue; const sp = S.calSpot(pts, h.shot_feet); if (!sp) continue;
          const patch = { shot_x: sp.x, shot_y: sp.y, shot_src: 'cal' }; await highlights.update(h.id, patch); Object.assign(h, patch); n++; }
        track('court_cal', { n }); toast(n ? `${n} shot${n > 1 ? 's' : ''} placed exactly.` : 'Saved. New shots will be placed exactly.'); close(); done();
      } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = 'Place my shots'; }
    }
  });
}
// Pickup player card: per-game averages across every run this athlete claimed. A résumé built from film.
function pickupCard(p, tags, hs) {
  const games = new Map();
  for (const t of tags) if (t.game) games.set(t.game.id, { g: t.game, pts: 0, fgm: 0, tpm: 0, reb: 0, ast: 0, stl: 0, blk: 0, jum: 0, lay: 0 });
  if (!games.size) return '';
  const pid2game = new Map(tags.map(t => [t.id, t.game && t.game.id]));
  for (const h of hs) {
    const gid = h.game_id || pid2game.get(h.player_id); const r = games.get(gid); if (!r) continue; const t = h.play_type || 'Bucket';
    if (t === 'Three') { r.fgm++; r.tpm++; r.pts += 3; r.jum++; } else if (SHOT2.has(t)) { r.fgm++; r.pts += t === 'And-one' ? 3 : 2; if (t === 'Jumper') r.jum++; if (t === 'Layup' || t === 'Drive' || t === 'Dunk' || t === 'Putback') r.lay++; }
    else if (t === 'Rebound') r.reb++; else if (t === 'Dime' || t === 'Assist') r.ast++; else if (t === 'Steal') r.stl++; else if (t === 'Block') r.blk++;
  }
  const L = [...games.values()].sort((a, b) => (b.g.played_on || '') < (a.g.played_on || '') ? -1 : 1);
  const n = L.length, sum = k => L.reduce((a, r) => a + r[k], 0), avg = k => (sum(k) / n).toFixed(1).replace(/\.0$/, '');
  const shots = sum('jum') + sum('lay');
  const best = [...L].sort((a, b) => b.pts - a.pts)[0];
  const courts = [...new Set(L.map(r => r.g.place).filter(Boolean))];
  const d = r => r.g.played_on ? new Date(r.g.played_on + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
  return `<div class="card pk"><div class="row" style="justify-content:space-between"><span class="eyebrow">PICKUP STATS</span><span class="mu" style="font-size:12px">${n} game${n > 1 ? 's' : ''} on film${courts.length ? ' · ' + courts.length + ' court' + (courts.length > 1 ? 's' : '') : ''}</span></div>
    <div class="pk-avg">${[['PPG', 'pts'], ['RPG', 'reb'], ['APG', 'ast'], ['SPG', 'stl'], ['BPG', 'blk']].map(([l, k]) => `<div><b>${avg(k)}</b><span>${l}</span></div>`).join('')}</div>
    ${shots ? `<div class="pk-mix"><i style="width:${Math.round(sum('jum') / shots * 100)}%"></i></div><p class="mu" style="font-size:12px;margin:4px 0 0">${Math.round(sum('jum') / shots * 100)}% jumpers · ${Math.round(sum('lay') / shots * 100)}% at the rim${sum('tpm') ? ' · ' + sum('tpm') + ' threes' : ''}</p>` : ''}
    ${best && best.pts ? `<p style="margin:10px 0 0;font-size:14px">Best game: <b>${best.pts} pts</b> at <a href="#/g/${best.g.id}">${esc(best.g.title)}</a></p>` : ''}
    <table class="pk-log"><thead><tr><th>Game</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th></tr></thead><tbody>${L.slice(0, 5).map(r => `<tr><td><a href="#/g/${r.g.id}">${esc(d(r))} ${esc(r.g.title)}</a></td><td><b>${r.pts}</b></td><td>${r.reb}</td><td>${r.ast}</td><td>${r.stl}</td><td>${r.blk}</td></tr>`).join('')}</tbody></table>
    <p class="mu" style="font-size:11px;margin:8px 0 0">Built from plays tagged on film. Every tagged rebound, dime, steal and block counts.</p></div>`;
}
// Run Report: the game in one card, built from what was filmed.
function runReport(g, ps, hs) {
  if (!hs.length) return '';
  const top = [...hs].sort((a, b) => (b.fire || 0) - (a.fire || 0) || (b.views || 0) - (a.views || 0)).slice(0, 3);
  const types = {}; hs.forEach(h => { if (h.play_type) types[h.play_type] = (types[h.play_type] || 0) + 1; });
  const tline = Object.entries(types).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${n} ${esc(t)}${n > 1 && !/s$/.test(t) ? 's' : ''}`).join(' · ');
  const when = g.starts_at ? new Date(g.starts_at).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : (g.played_on ? new Date(g.played_on + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');
  return `<div class="card report"><span class="eyebrow">RUN REPORT</span>
    <div class="rp-h"><b>${esc(g.title)}</b><span class="mu">${g.place ? ic('pin') + ' ' + courtLink(g.place) + ' · ' : ''}${esc(when)}</span></div>
    <div class="rp-s"><div><b>${hs.length}</b><span>${hs.length === 1 ? 'play' : 'plays'}</span></div><div><b>${ps.length}</b><span>${ps.length === 1 ? 'player' : 'players'}</span></div><div><b>${hs.reduce((a, h) => a + (h.views || 0), 0)}</b><span>views</span></div></div>
    ${tline ? `<p class="mu" style="margin:8px 0 0">${tline}</p>` : ''}
    <p style="margin:10px 0 4px"><b>Top plays</b></p><div class="tiles rp-t">${top.map(h => `<span class="tile"><img src="${esc(storage.url(h.poster))}" alt="" loading="lazy"><span class="tlab">${esc(h.play_type || h.label)}</span></span>`).join('')}</div></div>`;
}
// Play the video fast in the background and watch the net. A make jerks the net; the backboard staying still means the camera did not move.
async function scanRim(url, rim, dur, onProgress, host) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = url;
  v.className = 'rimvid'; (host || document.body).append(v); // visible: browsers don't play frames of hidden videos
  await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('this video format')); setTimeout(res, 8000); });
  const W = 160, H = 90, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true });
  const RC = rimCrop(v.videoWidth || 1280, v.videoHeight || 720, rim, 1), X = RC.X, Y = RC.Y; // a 16:9 window at the rim, so tall videos and far hoops aren't squashed
  const bx = (x0, y0, w, h) => ({ x0: Math.max(0, Math.round(x0)), y0: Math.max(0, Math.round(y0)), x1: Math.min(W, Math.round(x0 + w)), y1: Math.min(H, Math.round(y0 + h)) });
  const NET = bx(X - 6, Y - 1, 12, 11), BOARD = bx(X - 12, Y - 14, 24, 11);
  const diff = (a, b, q) => { let t = 0, n = 0; for (let y = q.y0; y < q.y1; y++) for (let x = q.x0; x < q.x1; x++) { const i = y * W + x; t += Math.abs(a[i] - b[i]); n++; } return n ? t / n : 0; };
  const hits = []; let prev = null, prevT = -1, last = -1e9;
  const total = dur || v.duration || 1;
  const sample = () => {
    cx.drawImage(v, RC.x0, RC.y0, RC.cw, RC.ch, 0, 0, W, H); const d = cx.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
    const t = v.currentTime;
    if (prev && t - prevT < 0.35) {
      const sc = diff(g, prev, NET) - 1.5 * diff(g, prev, BOARD);
      if (sc > 14 && t - last > 6) { last = t; hits.push(+t.toFixed(2)); }
    }
    prev = g; prevT = t; onProgress && onProgress(Math.min(1, t / total), hits.length);
  };
  try {
    v.playbackRate = 4;
    await v.play();
    await new Promise(res => {
      v.onended = res;
      if (v.requestVideoFrameCallback) { const tick = () => { if (v.ended) return; sample(); v.requestVideoFrameCallback(tick); }; v.requestVideoFrameCallback(tick); }
      else { const iv = setInterval(() => { if (v.ended || v.paused) { clearInterval(iv); res(); return; } sample(); }, 30); }
    });
  } finally { v.pause(); v.remove(); }
  return hits;
}
// ---------- Drills, film first and count after: study the whole video (no rush, every frame) around the rim, then let the player check every shot.
// Same make/miss rule as the live counter: the ball arrives just above the rim, then the net moves = make; it arrives and the net stays still = miss.
function rimCrop(vw, vh, rim, zoom = 1) {
  const cw = Math.min(vw, vh * 16 / 9) / zoom, ch = cw * 9 / 16;
  const x0 = Math.max(0, Math.min(vw - cw, rim.x * vw - cw / 2)), y0 = Math.max(0, Math.min(vh - ch, rim.y * vh - ch * 0.6));
  return { x0, y0, cw, ch, X: (rim.x * vw - x0) / cw * 160, Y: (rim.y * vh - y0) / ch * 90 };
}
const SHOT_CFG = { step: 0.08, still: 6, swish: 16, arrive: 8, missWin: 1.4, makeGap: 1.3, evGap: 0.9, arriveGap: 1.5 };
// Count shots from a video by following the ball, tuned on a real outdoor session (wind, far hoop, tall video):
// 1. Watch a square around the rim you tapped and find the moving orange blob (the ball) in every frame.
// 2. The ball's size tells us how big the rim is, so it works near or far.
// 3. A shot = the ball comes down near the rim. Make = the net moves hard while the ball drops out under the middle of the rim.
//    Miss = it rattles out or falls off to the side. Wind sway is measured and subtracted.
async function scanShots(url, rim, zoom, onProgress, host) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = url;
  v.className = 'rimvid'; (host || document.body).append(v);
  await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('this video format')); setTimeout(res, 8000); });
  if (!isFinite(v.duration)) { v.currentTime = 1e7; await new Promise(res => { v.ondurationchange = () => isFinite(v.duration) && res(); setTimeout(res, 4000); }); v.currentTime = 0; await new Promise(res => { v.onseeked = res; setTimeout(res, 2000); }); }
  const FW = v.videoWidth || 720, FH = v.videoHeight || 1280, S = Math.min(FW, FH), TX = rim.x * FW, TY = rim.y * FH;
  const cx0 = Math.max(0, TX - 0.3 * S), cy0 = Math.max(0, TY - 0.35 * S), cw = Math.min(FW - cx0, 0.6 * S), chh = Math.min(FH - cy0, 0.6 * S);
  const OW = 192, k = OW / cw, OH = Math.max(8, Math.round(chh * k)), tx = (TX - cx0) * k, ty = (TY - cy0) * k, N = OW * OH;
  const cv = document.createElement('canvas'); cv.width = OW; cv.height = OH; const cx = cv.getContext('2d', { willReadFrequently: true });
  const RS = [0.06 * S * k, 0.085 * S * k, 0.12 * S * k];
  const NB = RS.map(R => [Math.max(0, Math.floor(tx - 0.45 * R)), Math.min(OW, Math.ceil(tx + 0.45 * R)), Math.max(0, Math.floor(ty + 0.05 * R)), Math.min(OH, Math.ceil(ty + 0.9 * R))]);
  let prev = null, prevT = -1; const rec = [], mask = new Uint8Array(N), seen = new Int32Array(N), q = new Int32Array(N); let stamp = 0; const total = v.duration || 1;
  const sample = () => {
    const t = v.currentTime; if (prev && t - prevT < 0.06) return;
    cx.drawImage(v, cx0, cy0, cw, chh, 0, 0, OW, OH); const d = cx.getImageData(0, 0, OW, OH).data;
    if (prev && t - prevT < 0.15) {
      let gl = 0, gn = 0; const dd = new Uint16Array(N);
      for (let i = 0, j = 0; j < N; i += 4, j++) {
        const df = Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2]); dd[j] = df;
        const r = d[i], g = d[i + 1], b = d[i + 2]; mask[j] = (r > 100 && r - b > 40 && r > g + 12 && g > b && df > 50) ? 1 : 0;
        if ((j % 3) === 0 && ((j / OW | 0) % 3) === 0) { gl += df; gn++; }
      }
      gl = gl / gn / 3;
      // biggest moving orange blob = the ball
      stamp++; let best = null;
      for (let j = 0; j < N; j++) {
        if (!mask[j] || seen[j] === stamp) continue;
        let h = 0, tl = 0, sx = 0, sy = 0, n = 0; q[tl++] = j; seen[j] = stamp;
        while (h < tl) { const c = q[h++], x = c % OW, y = c / OW | 0; sx += x; sy += y; n++;
          if (x > 0 && mask[c - 1] && seen[c - 1] !== stamp) { seen[c - 1] = stamp; q[tl++] = c - 1; }
          if (x < OW - 1 && mask[c + 1] && seen[c + 1] !== stamp) { seen[c + 1] = stamp; q[tl++] = c + 1; }
          if (y > 0 && mask[c - OW] && seen[c - OW] !== stamp) { seen[c - OW] = stamp; q[tl++] = c - OW; }
          if (y < OH - 1 && mask[c + OW] && seen[c + OW] !== stamp) { seen[c + OW] = stamp; q[tl++] = c + OW; } }
        if (n >= 12 && (!best || n > best[2])) best = [sx / n, sy / n, n];
      }
      const nets = NB.map(([x0, x1, y0, y1]) => { let t2 = 0, n2 = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { t2 += dd[y * OW + x]; n2++; } return n2 ? t2 / n2 / 3 : 0; });
      rec.push([t, best, nets, gl]);
    }
    prev = d; prevT = t; onProgress && onProgress(Math.min(1, t / total), []);
  };
  try {
    v.playbackRate = 2; await v.play();
    await new Promise(res => {
      v.onended = res;
      if (v.requestVideoFrameCallback) { const tick = () => { if (v.ended) return; sample(); v.requestVideoFrameCallback(tick); }; v.requestVideoFrameCallback(tick); }
      else { const iv = setInterval(() => { if (v.ended || v.paused) { clearInterval(iv); res(); return; } sample(); }, 20); }
    });
  } finally { v.pause(); v.remove(); }
  if (window.JM_TEST) window.JM_TEST.last = { rec, tx, ty, RS };
  return judgeShots(rec, tx, ty, RS);
}
if (/[?&]mock=1/.test(location.search)) window.JM_TEST = { tour: () => showTour(true), storyCard: async () => { const m = await woLoad(); const b = await woStoryCard({ w: m.WORKOUTS[0], fig: m.WEX.squat.svg, day: 12, streak: 5, pts: 34 }); return URL.createObjectURL(b); }, reviewPlays: (...a) => reviewPlays(...a), courtThumb: (...a) => courtThumb(...a), scanShots: (...a) => scanShots(...a), reelTest: async (blob, list, secs) => E.vertical(blob, await pngOf(await scoreCanvas({ name: '2-Minute Jumpers', kind: 'clock', secs: 120 }, 13, 17, { video: true, speed: secs > 30 ? secs / 30 : 1, verified: true })), { dur: secs, ticks: await reelTicks(list, secs), tickX: 22, tickY: 150 }), scanRim: (...a) => scanRim(...a), clipLayers: (...a) => clipLayers(...a), reviewShots: (...a) => reviewShots(...a), scoreCanvas: (...a) => scoreCanvas(...a), voCall: (...a) => voCall(...a), dotd: () => dotd(), drillById }; // test hook, test mode only
function judgeShots(rec, tx, ty, RS) {
  const near = rec.filter(r => r[1] && Math.abs(r[1][0] - tx) < RS[1] * 2.5 && Math.abs(r[1][1] - ty) < RS[1] * 2.5).map(r => r[1][2]).sort((a, b) => a - b);
  const diam = near.length ? 2 * Math.sqrt(near[near.length >> 1] / Math.PI) : 0.5 * RS[1] / 1.3;
  const R = diam * 2.6; let si = 0; RS.forEach((x, i) => { if (Math.abs(R - x) < Math.abs(R - RS[si])) si = i; });
  const T = rec.map(r => r[0]), NV = rec.map(r => Math.max(0, r[2][si] - r[3]));
  const ar = rec.filter(r => r[1]).map(r => r[1][2]).sort((x, y) => x - y), arLow = ar.slice(0, Math.max(1, Math.floor(ar.length * 0.7)));
  const aMax = (arLow.length ? (arLow.length % 2 ? arLow[arLow.length >> 1] : (arLow[arLow.length / 2 - 1] + arLow[arLow.length / 2]) / 2) : 40) * 6; // a much bigger orange blob = someone close to the camera, not the ball at the rim
  const pts = rec.filter(r => r[1] && (r[1][1] - ty) / R < 2.4 && r[1][2] < aMax).map(r => [r[0], (r[1][0] - tx) / R, (r[1][1] - ty) / R, r[1][2]]);
  // Every moment the ball is at the rim, grouped into shots (bounces on the rim stay one shot).
  const cl = []; for (const p2 of pts) { if (!(Math.abs(p2[1]) < 1.4 && p2[2] > -1.2 && p2[2] < 0.7)) continue; const last = cl[cl.length - 1]; if (last && p2[0] - last[last.length - 1][0] < 0.8) last.push(p2); else cl.push([p2]); }
  const med = a2 => { const b2 = a2.slice().sort((x, y) => x - y), n2 = b2.length; return !n2 ? 0 : n2 % 2 ? b2[n2 >> 1] : (b2[n2 / 2 - 1] + b2[n2 / 2]) / 2; };
  const shots = [], cand = [];
  for (const c of cl) {
    const a0 = c[0][0], b0 = c[c.length - 1][0];
    const ballA = near.length ? near[near.length >> 1] : 60; if (med(c.map(q2 => q2[3])) > ballA * 2.5) continue; // the blob at the rim is far too big: a player right in front of the camera, not a shot
    const below = pts.filter(q2 => q2[0] >= b0 - 0.2 && q2[0] <= b0 + 0.9 && q2[2] > 0.9 && q2[2] < 2.4); if (!below.length) continue; // where the ball drops right after it leaves the rim; never dropped under it = not a shot
    const bx = Math.abs(med(below.map(q2 => q2[1])));
    let k0 = T.findIndex(t => t >= a0 - 0.3); if (k0 < 0) k0 = T.length;
    const base = med(NV.slice(Math.max(0, k0 - 60), k0)), seg = []; for (let i = k0; i < T.length && T[i] <= b0 + 1; i++) seg.push(Math.max(0, NV[i] - base));
    let s5 = seg.length < 4 ? seg.reduce((x, y) => x + y, 0) : 0; for (let i = 0; i + 4 <= seg.length; i++) s5 = Math.max(s5, seg[i] + seg[i + 1] + seg[i + 2] + seg[i + 3]);
    cand.push({ t: +a0.toFixed(1), s5, bx });
  }
  // Net-motion bar for a make. A rim far from the camera (small R) moves fewer, blurrier pixels, so a fixed bar tuned on close
  // rims called every far make a miss. With enough shots, split this video's own shots into two groups (makes shake the net,
  // misses barely do) and use the gap between them, never above the old close-rim bar.
  const far = R < 40; // far rim: small in the frame. Close rims keep the bar and the ball-below check tuned on them.
  const sv = cand.map(c => c.s5).sort((a, b) => a - b); let thr = 62;
  if (far && sv.length >= 5) { let best = -1, cut = 62; for (let i = 1; i < sv.length; i++) { const lo = sv.slice(0, i), hi = sv.slice(i), m = a => a.reduce((x, y) => x + y, 0) / a.length, v = lo.length * hi.length * (m(hi) - m(lo)) ** 2; if (v > best && sv[i] - sv[i - 1] > 0) { best = v; cut = (sv[i - 1] + sv[i]) / 2; } } thr = Math.max(22, Math.min(62, cut)); }
  // Far rim: the ball-below-the-rim check locks onto the player instead of the ball, so it is skipped there.
  for (const c of cand) {
    const made = far ? c.s5 >= thr : (c.s5 >= thr && c.bx < 0.5) || (c.s5 >= Math.max(95, thr * 1.5) && c.bx < 0.9);
    if (window.JM_TEST) (window.JM_TEST.dbg = window.JM_TEST.dbg || []).push({ t: c.t, s5: Math.round(c.s5), bx: +c.bx.toFixed(2), R: +R.toFixed(1), thr: Math.round(thr), made });
    shots.push({ t: c.t, made });
  }
  return shots;
}
// A drill you filmed with the phone's own camera: tap the rim on a frame, Jamoja counts every shot, then you check them.
function countFromVideo(d, file, opt = {}) {
  const el = document.createElement('div'); el.className = 'rv dr'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  const url = URL.createObjectURL(file); let zoom = 1;
  el.innerHTML = `<div class="rv-top"><b>${ic('cam')} ${esc(d.name)}</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
    <div class="rv-vw"><video class="rv-v" src="${url}" playsinline muted controls preload="auto"></video></div>
    <div class="rv-p"><p class="cam-msg">Scrub to a frame where you can see the hoop, then tap <b>Tap the rim</b>.</p><div class="bar" hidden><b class="rsb"></b></div></div>
    <div class="rv-nav"><button class="btn" data-pick>Tap the rim</button></div>`;
  const v = el.querySelector('video'), msg = el.querySelector('.cam-msg');
  const close = () => { el.remove(); document.documentElement.style.overflow = ''; opt.onClose && opt.onClose(); };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x !== undefined) return close();
    if (b.dataset.zoom !== undefined) { zoom = zoom === 1 ? 1.5 : zoom === 1.5 ? 2 : zoom === 2 ? 3 : 1; b.textContent = `Zoom ${zoom}x`; return; }
    if (b.dataset.pick !== undefined) {
      if (!v.videoWidth) return toast('Wait for the video to load.');
      v.pause(); const ov = document.createElement('canvas'); ov.width = v.videoWidth; ov.height = v.videoHeight; ov.getContext('2d').drawImage(v, 0, 0, ov.width, ov.height);
      ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:4;background:#000'; el.querySelector('.rv-vw').append(ov); msg.innerHTML = '<b>Tap the rim</b> on the picture.';
      ov.onclick = async ev => {
        const r = ov.getBoundingClientRect(), sc = Math.min(r.width / ov.width, r.height / ov.height), ox = (r.width - ov.width * sc) / 2, oy = (r.height - ov.height * sc) / 2;
        const rim = { x: (ev.clientX - r.left - ox) / (ov.width * sc), y: (ev.clientY - r.top - oy) / (ov.height * sc) }; if (rim.x < 0 || rim.x > 1 || rim.y < 0 || rim.y > 1) return;
        ov.remove(); el.querySelector('.rv-nav').innerHTML = ''; el.querySelector('.bar').hidden = false;
        let found = [];
        try { found = await scanShots(url, rim, zoom, (p2, sh) => { el.querySelector('.rsb').style.width = (p2 * 100) + '%'; msg.textContent = `Counting your shots… ${Math.round(p2 * 100)}% · ${sh.filter(x => x.made).length}/${sh.length} so far. Keep this screen open.`; }, el.querySelector('.rv-vw')); }
        catch (err) { toast('Could not read this video: ' + (err.message || err)); }
        track('video_drill_scanned', { d: d.id, found: found.length });
        el.remove(); document.documentElement.style.overflow = '';
        reviewShots(d, url, found, {
          onCancel: () => opt.onClose && opt.onClose(), onDone: () => opt.onClose && opt.onClose(),
          onSave: async list => {
            const mk = list.filter(x => x.made).length;
            try { const r2 = await drills.add({ drill_id: d.id, makes: mk, attempts: list.length, secs: Math.round(v.duration || 0), verified: false, video_path: null, marks: list.map(x => x.made ? x.t : -Math.max(0.1, x.t)), place: myCourt() || null }); return opt.onSaved ? await opt.onSaved(r2) : ''; }
            catch (err) { return 'Could not save: ' + esc(err.message); }
          },
          reel: (list, msgEl) => makeReel(d, file, list.filter(x => x.made).length, list.length, Math.round(v.duration || 30), false, msgEl, list),
          card: list => shareCard(d, list.filter(x => x.made).length, list.length, false),
          chal: list => shareChallenge(d, list.filter(x => x.made).length, list.length),
        });
      };
    }
  });
}
// Check every shot: tap a shot to watch it, tap again to flip make or miss, add one the camera missed. This doubles as film study.
function reviewShots(d, url, shots, opt) {
  const el = document.createElement('div'); el.className = 'rv dr rvs';
  const guard = e => { e.preventDefault(); e.returnValue = ''; }; addEventListener('beforeunload', guard); // a refresh here throws away the video and the count
  const unguard = () => removeEventListener('beforeunload', guard); document.body.append(el); document.documentElement.style.overflow = 'hidden';
  let list = shots.slice().sort((a, b) => a.t - b.t), cur = -1;
  const mm = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  el.innerHTML = `<div class="rv-top"><b>${ic('cam')} ${esc(d.name)}: check your shots</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
    <div class="rv-vw"><video class="rv-v" src="${url}" playsinline controls></video><div class="rs-live" aria-live="off"></div></div>
    <div class="rv-p"><div class="rs-tot"></div><p class="mu" style="margin:4px 0 8px;font-size:13px">Tap a shot to watch it, then mark it Make or Miss.</p><div class="rv-c rs-list"></div><div class="rs-sel"></div>
    <button class="btn s g" data-addm type="button" style="margin-top:10px">+ Add a make here</button> <button class="btn s g" data-addx type="button" style="margin-top:10px">+ Add a miss here</button></div>
    <div class="rv-nav"><button class="btn" data-save>Save</button></div>`;
  const v = el.querySelector('video'), live = el.querySelector('.rs-live');
  // Score as the video plays: makes/shots up to this moment, so you can watch the count climb shot by shot.
  const tick = () => { const upto = list.filter(x => x.t <= v.currentTime + 0.05), lst = upto[upto.length - 1]; live.innerHTML = `<b>${upto.filter(x => x.made).length}/${upto.length}</b>${lst ? `<i class="${lst.made ? 'mk' : ''}">${lst.made ? 'MAKE' : 'MISS'}</i>` : ''}`; };
  v.addEventListener('timeupdate', tick); v.addEventListener('seeked', tick);
  const draw = () => { tick();
    const mk = list.filter(x => x.made).length;
    el.querySelector('.rs-tot').innerHTML = `<b style="font:400 40px/1 'Bebas Neue',Impact,sans-serif">${mk}/${list.length}</b> <span class="mu">${list.length ? Math.round(mk / list.length * 100) + '%' : ''} ${d.kind === 'shots' && list.length !== d.n ? `· drill is ${d.n} shots` : ''}</span>${d.kind === 'shots' && list.length > d.n ? `<p class="rs-warn">Found ${list.length - d.n} more than ${d.n}. Long-press any extra to remove it.</p>` : ''}`;
    el.querySelector('.rs-list').innerHTML = list.map((x, i) => `<button class="chip ${x.made ? 'on' : ''} ${i === cur ? 'me' : ''}" data-i="${i}">#${i + 1} ${mm(x.t)} ${x.made ? 'MAKE' : 'miss'}</button>`).join('') || '<span class="mu">No shots found. Play the video and add them.</span>';
    const sx = list[cur]; el.querySelector('.rs-sel').innerHTML = sx ? `<div class="rs-selb"><span>Shot #${cur + 1} at ${mm(sx.t)}</span><button class="btn s ${sx.made ? '' : 'g'}" data-set="1" type="button">Make</button><button class="btn s ${sx.made ? 'g' : ''}" data-set="0" type="button">Miss</button><button class="lnkb" data-rm type="button">Remove</button></div>` : '';
  };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x !== undefined) { if (!confirmIn(b)) return; unguard(); el.remove(); document.documentElement.style.overflow = ''; return opt.onCancel && opt.onCancel(); }
    // Tapping a shot only selects and replays it. Make/Miss SET the result (never toggle), so a double tap can't flip it back.
    if (b.dataset.i !== undefined) { const i = +b.dataset.i; cur = i; v.currentTime = Math.max(0, list[i].t - 2.5); v.play().catch(() => {}); draw(); return; }
    if (b.dataset.set !== undefined) { if (list[cur]) list[cur].made = b.dataset.set === '1'; draw(); return; }
    if (b.dataset.rm !== undefined) { if (list[cur]) { list.splice(cur, 1); cur = -1; } draw(); return; }
    if (b.dataset.addm !== undefined || b.dataset.addx !== undefined) { const nx = { t: +v.currentTime.toFixed(1), made: b.dataset.addm !== undefined }; list.push(nx); list.sort((a, c) => a.t - c.t); cur = list.indexOf(nx); draw(); return; }
    if (b.dataset.save !== undefined) { b.disabled = true; b.textContent = 'Saving…'; const note = await opt.onSave(list); el.querySelector('.rv-p').innerHTML = `<div class="dr-res"><span class="dr-new">${ic('cam')} COUNTED FROM YOUR VIDEO</span><div class="dr-big">${list.filter(x => x.made).length}/${list.length}</div>${note ? `<p class="dr-note">${note}</p>` : ''}</div>`; el.querySelector('.rv-nav').innerHTML = `${opt.saveA ? '' : ''}<button class="btn" data-done>Done</button>`; if (opt.saveA) el.querySelector('.rv-nav').prepend(opt.saveA);
      if (opt.reel) el.querySelector('.dr-res').insertAdjacentHTML('beforeend', `${nextField()}<div class="rs-sh"><button class="btn" data-reel>🎬 Make a Reel</button><button class="btn g" data-card>Score card</button><button class="btn g" data-chal>Challenge link</button></div><p class="mu rs-rm"></p>`);
      return; }
    if (b.dataset.reel !== undefined) { b.disabled = true; v.pause(); await opt.reel(list, el.querySelector('.rs-rm')); b.disabled = false; return; }
    if (b.dataset.card !== undefined) return opt.card(list);
    if (b.dataset.chal !== undefined) return opt.chal(list);
    if (b.dataset.done !== undefined) { unguard(); el.remove(); document.documentElement.style.overflow = ''; return opt.onDone && opt.onDone(); }
  });
  draw();
}
// The run's highlight tape: every play back to back, credited to whoever made it.
function playTape(g, list, ps, start = 0) {
  if (!list.length) return; track('tape_watch', { n: list.length });
  let i = Math.max(0, Math.min(list.length - 1, start));
  const el = document.createElement('div'); el.className = 'rv tape'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  el.innerHTML = `<div class="rv-top"><b>${esc(g.title)}</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
    <div class="rv-vw"><video class="rv-v" playsinline autoplay></video><button class="rv-fs" data-fs aria-label="Full screen">⤢</button></div>
    <div class="tp-cap"></div><div class="tp-bar"></div>
    <div class="rv-nav"><button class="btn g" data-prev>‹</button><button class="btn" data-next>Next ›</button></div>`;
  const v = el.querySelector('video'), cap = el.querySelector('.tp-cap'), bar = el.querySelector('.tp-bar'); let vt = null;
  const show = () => {
    const h = list[i], p = h.player_id && ps.find(x => x.id === h.player_id);
    v.src = storage.url(h.path); v.play().catch(() => {}); clearTimeout(vt); vt = setTimeout(() => { if (!v.paused) countOne(h.id); }, 2000);
    cap.innerHTML = `<span class="cap">${esc(h.play_type || 'Play')}</span> <b>${p ? esc(p.label) : 'Unknown player'}</b>${p && p.user_id ? '' : ' <span class="mu">· is this you? Tap Review plays</span>'}`;
    bar.innerHTML = list.map((_, k) => `<i class="${k < i ? 'd' : k === i ? 'on' : ''}"></i>`).join('');
  };
  const close = () => { clearTimeout(vt); v.pause(); el.remove(); document.documentElement.style.overflow = ''; };
  v.onended = () => { if (i < list.length - 1) { i++; show(); } else { cap.innerHTML += ' <span class="mu">· end of the run</span>'; } };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x !== undefined) return close();
    if (b.dataset.next !== undefined) { if (i < list.length - 1) { i++; show(); } else close(); return; }
    if (b.dataset.prev !== undefined) { i = Math.max(0, i - 1); show(); return; }
    if (b.dataset.fs !== undefined) { try { if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); else if (v.requestFullscreen) await v.requestFullscreen(); } catch (err) { /* not allowed */ } }
  });
  show();
}
// ---------- Stories: 24-hour photo/video posts with stickers, like IG but built for hoopers.
const STICKERS = [
  { v: '🏀', a: 'spin' }, { v: '🔥', a: 'pulse' }, { v: '💯', a: 'bounce' }, { v: '😤', a: 'shake' }, { v: '🙏🏾' }, { v: '👑', a: 'bounce' }, { v: '💪🏾', a: 'pulse' }, { v: '🎯' }, { v: '🪣', a: 'bounce' }, { v: '🧊' }, { v: '🥶', a: 'shake' }, { v: '👀' },
  { v: 'BUCKETS', k: 'tag', a: 'pulse' }, { v: 'LOCKED IN', k: 'tag' }, { v: 'GAME TIME', k: 'tag', a: 'bounce' }, { v: 'RUN IT BACK', k: 'tag' }, { v: 'COOKING', k: 'tag', a: 'shake' }, { v: 'W', k: 'tag big', a: 'pulse' }, { v: 'WHO GOT NEXT?', k: 'tag' }, { v: 'GET UP EARLY', k: 'tag' },
];
// Jamoja Beats: original tracks made for Jamoja, so stories can have music with no license issues.
const BEATS = [{ id: 'courtside', n: 'Courtside', m: 'Boom bap · 90' }, { id: 'clutch', n: 'Clutch', m: 'Trap · 140' }, { id: 'morning-run', n: 'Morning Run', m: 'Lo-fi · 82' }, { id: 'warmup', n: 'Warmup', m: 'House · 122' }, { id: 'next-up', n: 'Next Up', m: 'Drill · 142' }, { id: 'bounce', n: 'Bounce', m: 'West coast · 96' }];
const beatUrl = id => `beats/${id}.m4a?v=1`;
const GIFS = ['swish', 'onfire', 'buckets', 'andone', 'crown', 'plus2', 'plus3', 'cooking', 'icecold'];
const gifUrl = n => `gifs/${n}.webp?v=1`;
const seenStory = id => { try { return (localStorage.getItem('jm.ss') || '').includes(id); } catch (e) { return false; } };
const markStory = id => { try { const v = (localStorage.getItem('jm.ss') || '').split(',').slice(-300); if (!v.includes(id)) v.push(id); localStorage.setItem('jm.ss', v.join(',')); } catch (e) { /* private */ } };
async function storyRail(host) {
  if (!host) return;
  if (ME && !window.LAST_COURT) games.mine(ME.id).then(l => { const g = l.find(x => x.place); if (g) window.LAST_COURT = g.place; }).catch(() => {});
  const all = await stories.live().catch(() => []);
  const fol = ME ? await follows.ids(ME.id).catch(() => []) : [];
  const by = new Map(); for (const st of all) { if (!st.user) continue; if (!by.has(st.user_id)) by.set(st.user_id, { u: st.user, list: [] }); by.get(st.user_id).list.push(st); }
  const groups = [...by.values()].sort((a, b) => (ME && b.u.id === ME.id) - (ME && a.u.id === ME.id) || fol.includes(b.u.id) - fol.includes(a.u.id) || (a.list.every(x => seenStory(x.id)) - b.list.every(x => seenStory(x.id))));
  await storage.prep(groups.map(g => g.u.avatar).filter(Boolean));
  const mineG = ME && groups.find(g => g.u.id === ME.id);
  if (!host.isConnected || (!groups.length && !ME)) return;
  host.innerHTML = `<div class="strail">${ME && !mineG ? `<button class="stb add" data-new>${avatar(MYP, 62)}<i>+</i><span>Journey</span></button>` : ''}
    ${groups.map((g, k) => `<button class="stb ${g.list.every(x => seenStory(x.id)) ? 'seen' : ''}" data-g="${k}">${avatar(g.u, 62)}${ME && g.u.id === ME.id ? '<i data-new aria-label="Add to your Journey">+</i>' : ''}<span>${ME && g.u.id === ME.id ? 'Journey' : esc((g.u.name || '').split(' ')[0])}</span></button>`).join('')}</div>`;
  host.onclick = e => { if (e.target.closest('[data-new]')) return newStory(); const b = e.target.closest('button'); if (!b) return; openStories(groups, +b.dataset.g, () => storyRail(host)); };
}
// iPhone needs the file input to live in the page; a detached one can get lost mid-pick and leave the picker stuck.
function newStory() {
  let inp = document.getElementById('storypick');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.id = 'storypick'; inp.accept = 'image/*,video/*'; inp.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'; document.body.append(inp); }
  inp.value = '';
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (f) storyEditor(f); };
  inp.click();
}
function storyEditor(file) {
  const isVid = file.type.startsWith('video');
  const url = URL.createObjectURL(file); const items = [];
  const el = document.createElement('div'); el.className = 'sted'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  el.innerHTML = `<div class="st-top"><button class="st-x" data-x aria-label="Close">✕</button><div class="st-tools"><button class="st-aa" data-text>Aa</button><button class="st-aa" data-stk>🙂 Stickers</button><button class="st-aa" data-mus>♫ Music</button></div></div>
    <div class="st-stage">${isVid ? `<video src="${url}" autoplay loop muted playsinline></video>` : `<img src="${url}" alt="">`}<div class="st-ov"></div><div class="st-trash" hidden>🗑</div></div>
    <div class="st-tray" hidden><p class="st-h">GIFs</p><div class="st-gifs">${GIFS.map(n => `<button data-gif="${n}"><img src="${gifUrl(n)}" alt="${n}" loading="lazy"></button>`).join('')}</div><p class="st-h">Stickers</p><div class="st-grid">${STICKERS.map((x, k) => `<button data-s="${k}" class="${x.k ? 'st-tagb' : ''}">${esc(x.v)}${x.a ? '<sup>✨</sup>' : ''}</button>`).join('')}
      ${(window.LAST_COURT ? `<button data-court class="st-tagb">📍 ${esc(window.LAST_COURT)}</button>` : '')}</div><p class="mu" style="font-size:12px;margin:6px 0 0">✨ = animated. Drag to move, pinch or use the slider to resize, drag onto 🗑 to remove.</p></div>
    <div class="st-mus" hidden>${BEATS.map(x => `<button data-beat="${x.id}"><b>♫ ${esc(x.n)}</b><span>${esc(x.m)}</span></button>`).join('')}<button data-beat=""><b>No music</b><span>${isVid ? 'Keep the video sound' : 'Silent'}</span></button><p class="mu" style="font-size:12px;margin:6px 2px 0">Jamoja Beats are made for Jamoja. Free to use anywhere you share.</p></div>
    <div class="st-size" hidden><span>Size</span><input type="range" min="0.4" max="3" step="0.05" value="1"><button data-desel>Done</button></div>
    <div class="st-mchip" hidden></div>
    <div class="st-ted" hidden><div class="st-ted-top"><button class="st-aa" data-tbg>A̲ Style</button><button class="btn" data-tdone>Done</button></div><div class="st-ted-mid"><div class="st-ted-in sk-x" contenteditable="true" enterkeyhint="done" spellcheck="false"></div></div><div class="st-cols">${TCOLS.map(c => `<button data-tc="${c}" style="background:${c}" aria-label="Color"></button>`).join('')}</div></div>
    <div class="st-bot"><span class="mu" id="stmsg"></span><button class="btn" data-post>Share to Journey</button></div>`;
  const ov = el.querySelector('.st-ov'), trash = el.querySelector('.st-trash'); let music = '', au = null;
  if (!window.LAST_COURT && ME) games.mine(ME.id).then(l => { const g = l.find(x => x.place); if (g && el.isConnected) { window.LAST_COURT = g.place; el.querySelector('.st-grid').insertAdjacentHTML('beforeend', `<button data-court class="st-tagb">📍 ${esc(g.place)}</button>`); } }).catch(() => {});
  let selK = null; const size = el.querySelector('.st-size'), range = size.querySelector('input');
  const paint = () => { ov.innerHTML = items.map((it, k) => stickerHTML(it, k, k === selK)).join(''); size.hidden = selK === null; if (selK !== null) range.value = items[selK].s || 1; };
  const select = k => { selK = k; paint(); };
  range.addEventListener('input', () => { if (selK === null) return; items[selK].s = +range.value; const n = ov.querySelector(`[data-k="${selK}"]`); if (n) n.style.setProperty('--s', range.value); });
  const add = it => { items.push({ x: 0.5, y: 0.4, s: 1, ...it }); selK = items.length - 1; paint(); el.querySelector('.st-tray').hidden = true; };
  const close = () => { if (au) au.pause(); el.remove(); URL.revokeObjectURL(url); document.documentElement.style.overflow = ''; };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x !== undefined) return close();
    if (b.dataset.desel !== undefined) return select(null);
    if (b.dataset.stk !== undefined) { const t = el.querySelector('.st-tray'); t.hidden = !t.hidden; el.querySelector('.st-mus').hidden = true; return; }
    if (b.dataset.mus !== undefined) { const t = el.querySelector('.st-mus'); t.hidden = !t.hidden; el.querySelector('.st-tray').hidden = true; return; }
    if (b.dataset.beat !== undefined) {
      music = b.dataset.beat; if (au) au.pause();
      const v = el.querySelector('.st-stage video'); if (v) v.muted = true;
      if (music) { au = new Audio(beatUrl(music)); au.loop = true; au.play().catch(() => {}); }
      else if (v) { v.muted = false; }
      el.querySelectorAll('[data-beat]').forEach(x => x.classList.toggle('on', x.dataset.beat === music));
      const ch = el.querySelector('.st-mchip'); const bt = BEATS.find(x => x.id === music); ch.hidden = !bt; ch.innerHTML = bt ? `♫ ${esc(bt.n)} <button data-beat="" aria-label="Remove music">✕</button>` : '';
      el.querySelector('.st-mus').hidden = true; return;
    }
    if (b.dataset.text !== undefined) return openText(null);
    if (b.dataset.tc) { ted.c = b.dataset.tc; styleTed(); tin.focus(); return; }
    if (b.dataset.tbg !== undefined) { ted.bg = ((ted.bg || 0) + 1) % 3; styleTed(); tin.focus(); return; }
    if (b.dataset.tdone !== undefined) return doneText();
    if (b.dataset.gif) return add({ t: 'gif', v: b.dataset.gif, s: 1 });
    if (b.dataset.s !== undefined) { const x = STICKERS[+b.dataset.s]; return add({ t: x.k ? 'tag' : 'emoji', v: x.v, a: x.a || '', big: /big/.test(x.k || '') }); }
    if (b.dataset.court !== undefined) return add({ t: 'tag', v: '📍 ' + window.LAST_COURT });
    if (b.dataset.post !== undefined) {
      // Close right away and finish in the background, so nobody sits and waits on the upload.
      const overlay = { items: items.map(x => ({ ...x })), music };
      if (au) au.pause(); el.remove(); document.documentElement.style.overflow = ''; if (location.hash !== '' && location.hash !== '#/') go('#/');
      const pill = document.createElement('div'); pill.className = 'st-pill'; pill.textContent = 'Posting your Journey… keep Jamoja open'; document.body.append(pill);
      try {
        let path, kind;
        const fast = isVid && file.size <= 50 * 1048576 && /^video\/(mp4|quicktime)$/.test(file.type);
        if (fast) { const ext = file.type === 'video/quicktime' ? 'mov' : 'mp4'; path = `${ME.id}/stories/${Date.now()}.${ext}`; await storage.upload(path, file, file.type); kind = 'video'; }
        else if (isVid) {
          const src = await E.analyze(file); const end = Math.min(15, src.dur || 15);
          const c = await E.cut(src, 0, end, pr => { pill.textContent = `Posting your Journey… ${Math.round(pr * 100)}%`; });
          E.close(src); path = `${ME.id}/stories/${Date.now()}.mp4`; pill.textContent = 'Posting your Journey… keep Jamoja open'; await storage.upload(path, c.video, 'video/mp4'); kind = 'video';
        } else { const j = await toJpeg(file); path = `${ME.id}/stories/${Date.now()}.jpg`; await storage.upload(path, j, 'image/jpeg'); kind = 'photo'; }
        const row = await stories.add({ kind, path, overlay }); track('story_post', { kind, stickers: overlay.items.length, music });
        if (fast && row && row.id) storyCopy(row.id, path, file);
        pill.remove(); toast('Your Journey is up. It stays for 24 hours.'); if (location.hash === '' || location.hash === '#/') home();
      } catch (err) { pill.remove(); toast('Journey did not post: ' + (err.message || err)); }
      URL.revokeObjectURL(url); return;
    }
  });
  // Text like Instagram: big text typed right on top of the photo, pick a color and a style, tap Done. Tap text later to edit it.
  const tedEl = el.querySelector('.st-ted'), tin = el.querySelector('.st-ted-in'); let ted = null;
  const styleTed = () => { tin.className = 'st-ted-in ' + textCls(ted); tin.style.cssText = textCss(ted); };
  const openText = k => { ted = k === null ? { t: 'text', v: '', c: '#ffffff', bg: 0, x: 0.5, y: 0.4, s: 1, r: 0 } : { ...items[k], k }; tin.textContent = ted.v; styleTed(); tedEl.hidden = false; select(null); ov.style.visibility = 'hidden'; el.classList.add('editing'); setTimeout(() => { tin.focus(); const r = document.createRange(); r.selectNodeContents(tin); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }, 30); };
  const doneText = () => { if (!ted) return; const v = tin.innerText.replace(/\s+$/, '').slice(0, 120); const k = ted.k; delete ted.k; ted.v = v;
    if (k != null) { if (v) items[k] = ted; else items.splice(k, 1); } else if (v) items.push(ted);
    ted = null; tin.blur(); tedEl.hidden = true; ov.style.visibility = ''; el.classList.remove('editing'); selK = null; paint(); };
  tin.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doneText(); } });
  // One finger drags. Two fingers pinch to resize and twist to rotate (the second finger can land anywhere). Tap text to edit it.
  let drag = null, moved = false, downAt = 0; const pts = new Map(); let pinch = null;
  const ang = (a, b2) => Math.atan2(b2.y - a.y, b2.x - a.x) * 180 / Math.PI;
  const setT = k => { const n = ov.querySelector(`[data-k="${k}"]`); if (n) { n.style.setProperty('--s', items[k].s || 1); n.style.setProperty('--r', (items[k].r || 0) + 'deg'); } };
  ov.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { ov.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault();
    if (pts.size === 2) { const k = drag !== null ? drag : selK !== null ? selK : items.length - 1; if (k < 0) return; if (selK !== k) select(k); const [a, b2] = [...pts.values()]; pinch = { k, d: Math.hypot(a.x - b2.x, a.y - b2.y) || 1, a: ang(a, b2), s: items[k].s || 1, r: items[k].r || 0 }; drag = null; trash.hidden = true; return; }
    const s2 = e.target.closest('[data-k]'); if (!s2) { select(null); return; }
    drag = +s2.dataset.k; moved = false; downAt = Date.now(); if (selK !== drag) select(drag);
  });
  ov.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; const p0 = pts.get(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size >= 2) { const [a, b2] = [...pts.values()]; const it = items[pinch.k]; it.s = Math.min(4, Math.max(0.3, pinch.s * Math.hypot(a.x - b2.x, a.y - b2.y) / pinch.d)); let r = pinch.r + ang(a, b2) - pinch.a; const snap = Math.round(r / 90) * 90; if (Math.abs(r - snap) < 4) r = snap; it.r = Math.round(r); setT(pinch.k); range.value = it.s; return; }
    if (drag === null) return; if (!moved && Math.hypot(e.clientX - p0.x, e.clientY - p0.y) < 2) return; moved = true; trash.hidden = false;
    const r = ov.getBoundingClientRect(); items[drag].x = Math.min(0.98, Math.max(0.02, (e.clientX - r.left) / r.width)); items[drag].y = Math.min(0.98, Math.max(0.02, (e.clientY - r.top) / r.height));
    const n = ov.querySelector(`[data-k="${drag}"]`); n.style.left = items[drag].x * 100 + '%'; n.style.top = items[drag].y * 100 + '%';
    const t = trash.getBoundingClientRect(); trash.classList.toggle('on', e.clientY > t.top - 20 && Math.abs(e.clientX - (t.left + t.width / 2)) < 60);
  });
  const up = e => {
    pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    if (drag === null) return; const k = drag; drag = null;
    if (moved && trash.classList.contains('on')) { items.splice(k, 1); selK = null; }
    else if (!moved && Date.now() - downAt < 350 && items[k] && items[k].t === 'text') { trash.hidden = true; return openText(k); }
    trash.hidden = true; trash.classList.remove('on'); paint();
  };
  ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
}
// iPhone videos are saved in Apple's own format, which most Android phones cannot play.
// After the story is already up, this phone quietly makes a standard MP4 copy and swaps it in. If the app closes first, the original stays.
let STORY_COPYING = false;
async function storyCopy(id, oldPath, file) {
  if (STORY_COPYING) return; STORY_COPYING = true; const t0 = Date.now();
  try {
    const src = await E.analyze(file); const end = Math.min(15, src.dur || 15);
    const c = await E.cut(src, 0, end); E.close(src);
    const p2 = oldPath.replace(/\.(mov|mp4)$/i, '') + '-s.mp4';
    await storage.upload(p2, c.video, 'video/mp4'); await stories.setPath(id, p2);
    storage.remove([oldPath]).catch(() => {});
    track('story_copy', { ok: 1, codec: src.codec, secs: Math.round((Date.now() - t0) / 1000), mb: Math.round(file.size / 1048576) });
  } catch (err) { track('story_copy', { ok: 0, err: String(err && err.message || err).slice(0, 120), secs: Math.round((Date.now() - t0) / 1000) }); }
  finally { STORY_COPYING = false; }
}
const TCOLS = ['#ffffff', '#0a0a0b', '#ff5a1f', '#ffd23f', '#3ddc84', '#38bdf8', '#a78bfa', '#ff4d6d'];
function textCls(it) { return 'sk-x tb' + (it.bg || 0); }
function textCss(it) { const c = it.c || '#ffffff', dark = /^#(0a|00|11)/.test(c); return it.bg === 1 ? `--tc:${dark ? '#fff' : '#0a0a0b'};--tbg:${c}` : it.bg === 2 ? `--tc:${c};--tbg:rgba(0,0,0,.6)` : `--tc:${c};--tbg:transparent`; }
function stickerHTML(it, k, sel) {
  const cls = it.t === 'emoji' ? 'sk-e' : it.t === 'tag' ? 'sk-t' + (it.big ? ' big' : '') : it.t === 'gif' ? 'sk-g' : textCls(it);
  const inner = it.t === 'gif' ? `<img src="${gifUrl(it.v)}" alt="" draggable="false">` : `<span>${esc(it.v)}</span>`;
  return `<div class="sk ${cls} ${it.a ? 'an-' + it.a : ''} ${sel ? 'sel' : ''}" ${k != null ? `data-k="${k}"` : ''} style="left:${(it.x * 100).toFixed(1)}%;top:${(it.y * 100).toFixed(1)}%;--s:${it.s || 1};--r:${it.r || 0}deg;${it.t === 'text' ? textCss(it) : ''}">${inner}</div>`;
}
function openStories(groups, gi, onClose) {
  let g = gi, i = Math.max(0, groups[gi].list.findIndex(x => !seenStory(x.id))), timer = null; const au = new Audio(); au.loop = true;
  const el = document.createElement('div'); el.className = 'stv'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  const close = () => { clearTimeout(timer); au.pause(); el.remove(); document.documentElement.style.overflow = ''; onClose && onClose(); };
  const next = () => { if (i < groups[g].list.length - 1) i++; else if (g < groups.length - 1) { g++; i = 0; } else return close(); show(); };
  const prev = () => { if (i > 0) i--; else if (g > 0) { g--; i = groups[g].list.length - 1; } show(); };
  const show = async () => {
    clearTimeout(timer); const G = groups[g], st = G.list[i], mine = ME && G.u.id === ME.id;
    markStory(st.id); if (!mine && ME) stories.view(st.id);
    await storage.prep([st.path]);
    const wid = st.overlay && st.overlay.music, bt = BEATS.find(x => x.id === wid) || songById(wid);
    if (bt) { if (!au.src.includes(bt.id)) { au.src = songById(bt.id) ? songUrl(bt.id) : beatUrl(bt.id); } au.play().catch(() => {}); } else au.pause();
    const mins = Math.round((Date.now() - new Date(st.created_at)) / 60e3); const ago = mins < 1 ? 'now' : mins < 60 ? mins + 'm' : Math.round(mins / 60) + 'h';
    el.innerHTML = `<div class="stv-bars">${G.list.map((x, k) => `<i class="${k < i ? 'd' : ''}"><b class="${k === i ? 'run' : ''}"></b></i>`).join('')}</div>
      <div class="stv-h"><a href="#/u/${esc(G.u.handle)}" data-x>${avatar(G.u, 34)}<span class="stv-who"><b>${esc(G.u.name)}</b> <span class="mu">${ago}</span>${bt ? `<br><span class="stv-mus">♫ ${esc(bt.n)} · Jamoja Beats</span>` : ''}</span></a><button data-x>✕</button></div>
      <div class="stv-m">${st.kind === 'video' ? `<video src="${esc(storage.url(st.path))}" autoplay playsinline preload="auto"></video><div class="stv-spin"><i></i></div>` : `<img src="${esc(storage.url(st.path))}" alt="">`}<div class="st-ov">${((st.overlay && st.overlay.items) || []).map(it => stickerHTML(it)).join('')}</div>
        <button class="stv-l" aria-label="Previous"></button><button class="stv-r" aria-label="Next"></button></div>
      ${mine ? `<div class="stv-f"><button class="btn g" data-seen>👁 Seen by</button><button class="btn g" data-del>Delete</button><button class="btn" data-new>+ Add</button></div>` : ''}`;
    const v = el.querySelector('video'), bar = el.querySelector('.run');
    const dur = v ? null : 5000;
    if (v && bt) v.muted = true;
    if (v) { bar.style.animationPlayState = 'paused'; const sp = el.querySelector('.stv-spin'); v.onplaying = () => { bar.style.animationPlayState = 'running'; if (sp) sp.remove(); }; v.onwaiting = () => { bar.style.animationPlayState = 'paused'; }; v.onloadedmetadata = () => { bar.style.animationDuration = Math.min(15, v.duration || 6) + 's'; }; v.onended = next; v.ontimeupdate = () => { if (v.currentTime >= 15) { v.ontimeupdate = null; next(); } }; v.onerror = () => { timer = setTimeout(next, 1500); }; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }
    else { bar.style.animationDuration = dur / 1000 + 's'; timer = setTimeout(next, dur); }
  };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button,a'); if (!b) return;
    if (b.dataset.x !== undefined) return close();
    if (b.classList.contains('stv-r')) return next();
    if (b.classList.contains('stv-l')) return prev();
    const st = groups[g].list[i];
    if (b.dataset.new !== undefined) { close(); return newStory(); }
    if (b.dataset.del !== undefined) { if (!confirmIn(b)) return; await stories.remove(st.id).catch(err => toast(err.message)); groups[g].list.splice(i, 1); if (!groups[g].list.length) return close(); i = Math.min(i, groups[g].list.length - 1); return show(); }
    if (b.dataset.seen !== undefined) { clearTimeout(timer); const vs = await stories.viewers(st.id).catch(() => []); b.textContent = vs.length ? `👁 ${vs.length}: ${vs.slice(0, 4).map(x => x.name.split(' ')[0]).join(', ')}${vs.length > 4 ? '…' : ''}` : '👁 No views yet'; }
  });
  show();
}
// ---------- Stats (admin only): the numbers that tell us if Jamoja is working.
async function statsPage() {
  if (!ME || !(await events.isAdmin(ME.id).catch(() => false))) { V.innerHTML = `<h1>Not found</h1><a class="btn" href="#/">Go home</a>`; return; }
  const days = +(qs().get('d') || 7);
  V.innerHTML = `<div class="sx"><div class="sx-head"><h1>Stats</h1></div><div class="sx-hero sx-skel"></div><div class="sx-rings">${'<div class="sx-skel" style="height:110px"></div>'.repeat(4)}</div></div>`;
  let s; try { s = await events.stats(days); } catch (e) { V.innerHTML = `<h1>Stats</h1><p class="err">${esc(e.message)}</p>`; return; }
  if (!s) { V.innerHTML = `<h1>Stats</h1><p class="mu">Stats need the live database.</p>`; return; }
  renderStats(s, days);
}
function renderStats(s, days) {
  const n = s.now || {}, pv = s.prev || {}, t = s.totals || {}, daily = s.daily || [];
  const fmt = x => x >= 10000 ? (x / 1000).toFixed(0) + 'k' : x >= 1000 ? (x / 1000).toFixed(1) + 'k' : String(x);
  const delta = (a, b) => { const d = a - b; if (!d) return `<em class="sx-d">no change</em>`; const pct = b ? Math.round(d / b * 100) : null; return `<em class="sx-d ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '↑' : '↓'} ${pct == null ? 'new' : Math.abs(pct) + '%'}</em>`; };
  const tile = (ic, label, k) => { const a = n[k] || 0, b = pv[k] || 0, m = Math.max(a, b, 1), z = !a && !b; return `<div class="sx-t${z ? ' z' : ''}"><div class="sx-tt"><span class="sx-ic">${ic}</span>${z ? '' : delta(a, b)}</div><b data-n="${a}">0</b><span class="sx-l">${label}</span>${z ? '' : `<div class="sx-cmp" title="this period vs last"><i style="width:${a / m * 100}%"></i><i class="p" style="width:${b / m * 100}%"></i></div>`}</div>`; };
  const ring = (pct, label, sub, col) => { const v = pct == null ? 0 : Math.max(0, Math.min(100, pct)); return `<div class="sx-ring"><div class="sx-rc" style="--v:${v};--c:${col}"><b>${pct == null ? '·' : Math.round(pct) + '%'}</b></div><span>${label}</span><small>${sub}</small></div>`; };
  const acts = daily.reduce((x, d) => x + (d.a || 0), 0), peak = daily.reduce((x, d) => Math.max(x, d.a || 0), 0);
  const u = t.users || 0, pc = x => u ? x / u * 100 : null;
  // smooth area chart: actions (filled) and active people (line)
  const W = 340, H = 130, P = 6, N = Math.max(daily.length, 2), mx = Math.max(1, ...daily.map(d => d.a || 0)), mxn = Math.max(1, ...daily.map(d => d.n || 0));
  const X = i => P + i * (W - 2 * P) / (N - 1), Y = (v, m) => H - P - (v / m) * (H - 2 * P - 14);
  const path = (k, m) => daily.map((d, i) => [X(i), Y(d[k] || 0, m)]).reduce((acc, [x, y], i, arr) => { if (!i) return `M${x},${y}`; const [px, py] = arr[i - 1], cx = (px + x) / 2; return acc + ` C${cx},${py} ${cx},${y} ${x},${y}`; }, '');
  const area = daily.length ? path('a', mx) + ` L${X(daily.length - 1)},${H} L${X(0)},${H} Z` : '';
  const ticks = daily.map((d, i) => ({ i, d })).filter(({ i }) => daily.length <= 8 || i % Math.ceil(daily.length / 6) === 0 || i === daily.length - 1);
  V.innerHTML = `<div class="sx">
    <div class="sx-head"><div><h1>Stats</h1><p class="sx-live"><span></span>Live · last ${days} days vs the ${days} before</p></div>
      <div class="sx-seg">${[7, 30].map(d => `<a class="${d === days ? 'on' : ''}" href="#/stats?d=${d}">${d}D</a>`).join('')}</div></div>
    <div class="sx-hero">
      <div class="sx-hn"><div><b data-n="${acts}">0</b><span>things done</span></div><div><b data-n="${n.active || 0}">0</b><span>people active</span>${delta(n.active || 0, pv.active || 0)}</div><div><b data-n="${n.signups || 0}">0</b><span>signups</span>${delta(n.signups || 0, pv.signups || 0)}</div></div>
      ${daily.length ? `<div class="sx-chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="sxg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a1f" stop-opacity=".55"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></linearGradient></defs>
        ${[0.25, 0.5, 0.75].map(f => `<line x1="0" x2="${W}" y1="${P + f * (H - 2 * P)}" y2="${P + f * (H - 2 * P)}" class="sx-grid"/>`).join('')}
        <path d="${area}" fill="url(#sxg)" class="sx-area"/><path d="${path('a', mx)}" class="sx-la"/><path d="${path('n', mxn)}" class="sx-ln"/>
        ${(() => { const L = daily.length - 1; return `<circle cx="${X(L)}" cy="${Y(daily[L].a || 0, mx)}" r="9" class="sx-glow"/><circle cx="${X(L)}" cy="${Y(daily[L].a || 0, mx)}" r="3.5" class="sx-dot"/>`; })()}<line class="sx-cur" x1="0" x2="0" y1="0" y2="${H}" style="display:none"/></svg>
        <div class="sx-tip" hidden></div>
        <div class="sx-x">${ticks.map(({ i, d }) => `<span style="left:${X(i) / W * 100}%">${esc(d.d.split(' ')[1].replace(/^0/, ''))}</span>`).join('')}</div></div>
        <div class="sx-key"><span><i class="a"></i>Things done (posts, clips, comments, fires, Journeys)</span><span><i class="n"></i>People active</span>${peak ? `<span>Best day: ${peak}</span>` : ''}</div>` : ''}
    </div>
    <div class="sx-rings">${ring(s.retention, 'Came back', 'members from last period', '#3ddc84')}${ring(t.claimed_share, 'Plays claimed', 'the growth loop', '#ff5a1f')}${ring(pc(t.push_on || 0), 'Alerts on', `${t.push_on || 0} of ${u}`, '#38bdf8')}${ring(pc(t.installed || 0), 'Home Screen', `${t.installed || 0} of ${u}`, '#a78bfa')}</div>
    <h2 class="sx-h">🏀 Core loop</h2><div class="sx-g">${tile('📍', 'runs posted', 'runs_posted')}${tile('🎥', 'games filmed', 'games_filmed')}${tile('⚡', 'highlights', 'highlights')}${tile('🙋', 'plays claimed', 'claims')}${tile('🔴', 'live streams', 'lives')}${tile('🎯', 'rim scans', 'rim_scans')}${tile('🤖', 'Auto Bucket', 'auto_bucket')}${tile('✅', 'reviews', 'reviews')}</div>
    <h2 class="sx-h">🔥 Engagement</h2><div class="sx-g">${tile('📝', 'posts', 'posts')}${tile('🔥', 'fires', 'fires')}${tile('💬', 'comments', 'comments')}${tile('❤️', 'comment likes', 'clikes')}${tile('⭐', 'plays rated', 'ratings')}${tile('⭕', 'Journeys', 'stories')}${tile('👀', 'Journey views', 'story_views')}</div>
    <h2 class="sx-h">📣 Spreading</h2><div class="sx-g">${tile('↗️', 'shares', 'shares')}${tile('🎬', 'reels saved', 'reels')}${tile('➕', 'follows', 'follows')}${tile('✉️', 'DMs', 'dms')}</div>
    ${(s.top_courts || []).length ? `<h2 class="sx-h">📍 Top courts</h2><div class="sx-courts">${(() => { const cm = Math.max(...s.top_courts.map(c => c.runs)); return s.top_courts.map((c, i) => `<a href="${courtUrl(c.place)}"><span class="sx-rank">${i + 1}</span><span class="sx-cn">${esc(c.place)}<i style="width:${c.runs / cm * 100}%"></i></span><b>${c.runs}</b></a>`).join(''); })()}</div>` : ''}
    <div class="sx-all"><div><b data-n="${u}">0</b><span>members</span></div><div><b data-n="${t.highlights || 0}">0</b><span>highlights</span></div><div><b data-n="${t.push_on || 0}">0</b><span>alerts on</span></div></div>
    <p class="mu" style="font-size:12px;margin-top:14px">Shares, opens, reels, scans and reviews count from Nov 26. Everything else counts from the start.</p></div>`;
  // count up
  const els = [...V.querySelectorAll('.sx [data-n]')], t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - k, 3); els.forEach(el => { el.textContent = fmt(Math.round(+el.dataset.n * e)); }); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  // tap or drag on the chart to read a day
  const ch = V.querySelector('.sx-chart'); if (!ch) return;
  const tip = ch.querySelector('.sx-tip'), cur = ch.querySelector('.sx-cur');
  const show = e => { const r = ch.getBoundingClientRect(); const fx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); const i = Math.round((fx * W - P) / ((W - 2 * P) / (N - 1))); const d = daily[Math.max(0, Math.min(daily.length - 1, i))]; if (!d) return; const x = X(daily.indexOf(d)); cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.style.display = ''; tip.hidden = false; tip.innerHTML = `<b>${esc(d.d)}</b><span><i class="a"></i>${d.a} done</span><span><i class="n"></i>${d.n} active</span>`; tip.style.left = Math.min(r.width - 120, Math.max(0, x / W * r.width - 60)) + 'px'; };
  ch.addEventListener('pointerdown', show); ch.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) show(e); });
  ch.addEventListener('pointerleave', () => { tip.hidden = true; cur.style.display = 'none'; });
}
// ---------- Hype edit: the auto edit with energy. Stamps are drawn here (Jamoja fonts) and handed to the engine as PNGs.
const STAMP = { Three: 'THREE', Dunk: 'SLAM', 'And-one': 'AND-ONE', Block: 'REJECTED', Steal: 'PICKED', Dime: 'DIME', 'Ankle breaker': 'COOKED', 'Game winner': 'GAME!', Putback: 'PUTBACK', Layup: 'BUCKET', Jumper: 'BUCKET', Bucket: 'BUCKET', Drive: 'BUCKET' };
async function hypePngs(stamp, name) {
  try { await document.fonts.load('64px "Bebas Neue"'); } catch (e) { /* fallback font */ }
  const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return new Promise(r => c.toBlob(b => b.arrayBuffer().then(a => r(new Uint8Array(a))), 'image/png')); };
  const pill = (x, t, font, bg, fg, padX, padY, H) => { x.font = font; const tw = x.measureText(t).width; const w = tw + padX * 2; x.fillStyle = bg; x.beginPath(); (x.roundRect ? x.roundRect(0, 0, w, H, 12) : x.rect(0, 0, w, H)); x.fill(); x.fillStyle = fg; x.textBaseline = 'middle'; x.fillText(t, padX, H / 2 + 2); };
  const meas = (t, font) => { const x = document.createElement('canvas').getContext('2d'); x.font = font; return Math.ceil(x.measureText(t).width); };
  const SF = '96px "Bebas Neue", Impact, sans-serif', sw = meas(stamp, SF) + 48;
  const st = await mk(sw + 40, 96 + Math.ceil(sw * 0.1) + 40, (x) => { x.translate(20, 20 + Math.ceil(sw * 0.1)); x.rotate(-0.1); pill(x, stamp, SF, '#ff5a1f', '#0a0a0b', 24, 0, 96); });
  const rp = await mk(meas('REPLAY', '36px "Bebas Neue", Impact, sans-serif') + 30, 46, (x) => pill(x, 'REPLAY', '36px "Bebas Neue", Impact, sans-serif', 'rgba(10,10,11,.85)', '#fff', 14, 0, 46));
  const NF = '34px "Bebas Neue", Impact, sans-serif';
  const nm = await mk(Math.min(640, meas(name.toUpperCase(), NF) + 30), 46, (x, w) => { x.font = '34px "Bebas Neue", Impact, sans-serif'; let t = name.toUpperCase(); while (x.measureText(t).width > w - 28 && t.length > 4) t = t.slice(0, -2) + '…'; pill(x, t, x.font, 'rgba(10,10,11,.85)', '#fff', 14, 0, 46); });
  return { stamp: st, replay: rp, name: nm };
}
function vidInfo(blob) {
  return new Promise((ok, no) => { const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; const u = URL.createObjectURL(blob);
    v.onloadedmetadata = () => { ok({ w: v.videoWidth, h: v.videoHeight, dur: v.duration }); URL.revokeObjectURL(u); }; v.onerror = () => { URL.revokeObjectURL(u); no(new Error('Could not read this video.')); }; v.src = u; });
}
let BEAT = null;
async function hypeBeat() { if (BEAT) return BEAT; try { const r = await fetch('beats/clutch.m4a'); if (r.ok) BEAT = new Uint8Array(await r.arrayBuffer()); } catch (e) { /* no music */ } return BEAT; }
// Run a Hype edit on a finished clip. hit = seconds into the clip when the ball drops.
async function makeHype(blob, { hit, stamp, name, onP }) {
  const info = await vidInfo(blob);
  if (!info.w || !info.h || !info.dur) throw new Error('Could not read this video.');
  const p = await hypePngs(stamp || 'BUCKET', name || 'Jamoja');
  const c = await E.hype(blob, { ...p, w: info.w, h: info.h, dur: info.dur, hit: hit ?? Math.max(0.8, info.dur - 1.5), fx: 0.5, fy: 0.35, beat: await hypeBeat(), look: 'gameday' }, onP);
  c.poster = await frameAt(new Blob([c.video], { type: 'video/mp4' }), c.hit + 0.15);
  return c;
}
// One frame of a video as JPEG bytes (thumbnail).
function frameAt(blob, t) {
  return new Promise((ok, no) => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; const u = URL.createObjectURL(blob);
    const fail = () => { URL.revokeObjectURL(u); no(new Error('Could not make the thumbnail.')); };
    v.onerror = fail; v.onloadedmetadata = () => { v.currentTime = Math.min(t, Math.max(0, v.duration - 0.1)); };
    v.onseeked = () => { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
      c.toBlob(b => { URL.revokeObjectURL(u); if (!b) return fail(); b.arrayBuffer().then(x => ok(new Uint8Array(x))); }, 'image/jpeg', 0.82); };
    v.src = u; });
}
// ---------- Review plays: one clip at a time, big buttons. A right guess costs one tap (Next).
const QUICK = { Basketball: ['Bucket', 'Three', 'Layup', 'Rebound', 'Block', 'Steal', 'Dime', 'Miss'] };
function reviewPlays(g, list, ps, own, gameId) {
  if (!list.length) return; track('review_open', { n: list.length, own: !!own });
  const types = QUICK[g.sport] || playsFor(g.sport).slice(0, 8);
  const more = [...new Set([...playsFor(g.sport), 'Miss'])].filter(t => !types.includes(t));
  const myPid = () => { const p = ps.find(x => ME && x.user_id === ME.id); return p && p.id; };
  let i = 0, changed = false;
  const el = document.createElement('div'); el.className = 'rv'; document.body.append(el); document.documentElement.style.overflow = 'hidden';
  const close = () => { el.remove(); document.documentElement.style.overflow = ''; if (/review=/.test(location.hash)) history.replaceState(null, '', '#/g/' + gameId); if (changed) gamePage(gameId); };
  const draw = () => {
    const h = list[i]; const mine = h.player_id && h.player_id === myPid();
    const who = h.player_id ? (ps.find(p => p.id === h.player_id) || {}) : null;
    const cur = h.play_type || '';
    el.innerHTML = `<div class="rv-top"><b>Play ${i + 1} of ${list.length}</b><button class="rv-x" data-x aria-label="Close">✕</button></div>
      <div class="rv-vw"><video class="rv-v" src="${esc(storage.url(h.path))}" poster="${esc(storage.url(h.poster))}" playsinline autoplay loop muted></video><button class="rv-fs" data-fs aria-label="Full screen">⤢</button><span class="rv-hint">Tap to zoom</span></div>
      <div class="rv-p">
        ${own ? `<div class="rv-l">What was it?${cur ? '' : ' <span class="mu">(pick one)</span>'}</div>
        <div class="rv-c">${types.map(t => `<button class="chip ${cur === t ? 'on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}<select data-more aria-label="More play types"><option value="">More…</option>${more.map(t => `<option ${cur === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="Warmup">Warmup (hide it)</option></select></div>` : `<div class="rv-l">${cur ? esc(cur) : 'Play'}</div>`}
        ${own && SHOTS.has(cur) ? `<div class="rv-l" style="margin-top:12px">Where from? <span class="mu">(tap the spot, optional)</span></div><div class="rv-ct" data-spot>${courtSvg(shotDots([h]), 'ct ct-s')}</div>` : ''}
        <div class="rv-l" style="margin-top:12px">Who?</div>
        <div class="rv-c">${mine ? `<span class="chip on">✓ You</span><button class="chip" data-notme>Not me</button>`
          : who && who.user_id ? `<span class="chip on">${esc(who.label || 'Tagged')}</span>`
          : `${h.suggest ? '<span class="chip sug">👀 Might be you</span>' : ''}<button class="chip me" data-me>🙋 That's me</button><span class="mu rv-nm">Not you? Just tap Next. It stays in the run's tape.</span>${own ? `<select data-who aria-label="Someone else"><option value="">Someone else…</option>${ps.filter(p => !p.user_id || p.id !== myPid()).map(p => `<option value="${p.id}" ${h.player_id === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select>` : ''}`}</div>
      </div>
      ${own ? `<div class="rv-hy">${h.raw_path ? '<span class="mu">🔥 Hype edit on</span><button class="chip" data-unhype>Undo Hype</button>' : '<button class="chip hy" data-hype>🔥 Hype edit</button><span class="mu">Zoom, flash, replay and a beat</span>'}</div>` : ''}
      <div class="rv-nav"><button class="btn g" data-prev ${i ? '' : 'disabled'}>‹ Back</button>${own ? `<button class="btn g" data-del title="Delete for everyone">Bad clip</button>` : ''}<button class="btn" data-next>${i === list.length - 1 ? 'Done ✓' : 'Next ›'}</button></div>`;
  };
  const go2 = d => { i = Math.max(0, Math.min(list.length - 1, i + d)); draw(); };
  const save1 = async (patch) => { try { await highlights.update(list[i].id, patch); Object.assign(list[i], patch); changed = true; } catch (e) { toast(e.message); } };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const h = list[i];
    if (b.dataset.x !== undefined) return close();
    if (b.dataset.fs !== undefined) { const v = el.querySelector('.rv-v'); v.muted = false; try { if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); else if (v.requestFullscreen) await v.requestFullscreen(); } catch (err) { /* not allowed */ } v.play().catch(() => {}); return; }
    if (b.dataset.next !== undefined) { if (i === list.length - 1) { toast('All set.'); return close(); } return go2(1); }
    if (b.dataset.prev !== undefined) return go2(-1);
    if (b.dataset.t) { track('play_type', { t: b.dataset.t, changed: (list[i].play_type || '') !== b.dataset.t }); await save1({ play_type: b.dataset.t }); draw(); if (!SHOTS.has(b.dataset.t)) setTimeout(() => { if (i < list.length - 1) go2(1); }, 250); return; }
    if (b.dataset.me !== undefined) { try { const pid = await highlights.claimMine(h.id); track('play_claim'); h.player_id = pid; if (!ps.find(p => p.id === pid)) ps.push({ id: pid, user_id: ME.id, label: (MYP && MYP.name) || 'Me' }); changed = true; draw(); } catch (err) { toast(err.message); } return; }
    if (b.dataset.notme !== undefined) { try { await highlights.unclaimMine(h.id); h.player_id = null; changed = true; draw(); } catch (err) { toast(err.message); } return; }
    if (b.dataset.hype !== undefined) {
      if (busy) return; busy = true; R.keepAwake(true); b.disabled = true; const t0 = Date.now();
      try {
        b.textContent = 'Loading the clip…'; const raw = await storage.blob(h.path); if (!raw) throw new Error('Could not load this clip.');
        const who = h.player_id ? (ps.find(p => p.id === h.player_id) || {}) : null;
        const name = [who && who.user ? who.user.name : who && who.label, g.place].filter(Boolean).join(' · ') || g.title;
        const c = await makeHype(raw, { stamp: STAMP[h.play_type] || 'BUCKET', name, onP: pr => { b.textContent = `Making it… ${Math.round(pr * 100)}%`; } });
        b.textContent = 'Saving…'; const key = `${ME.id}/${gameId}/${Date.now()}-hype`;
        await storage.upload(key + '.mp4', new Blob([c.video], { type: 'video/mp4' }), 'video/mp4'); await storage.upload(key + '.jpg', new Blob([c.poster], { type: 'image/jpeg' }), 'image/jpeg');
        await save1({ raw_path: h.path, raw_poster: h.poster, path: key + '.mp4', poster: key + '.jpg', dur_s: +c.dur.toFixed(2) });
        track('hype_edit', { secs: Math.round((Date.now() - t0) / 1000) }); toast('Hype edit saved.');
      } catch (err) { toast(err.message); }
      busy = false; R.keepAwake(false); draw(); return;
    }
    if (b.dataset.unhype !== undefined) { await save1({ path: h.raw_path, poster: h.raw_poster || h.poster, raw_path: null, raw_poster: null }); toast('Back to the original clip.'); draw(); return; }
    if (b.dataset.del !== undefined) { if (!confirmIn(b)) return; try { await highlights.remove(h.id); list.splice(i, 1); changed = true; if (!list.length) return close(); i = Math.min(i, list.length - 1); draw(); } catch (err) { toast(err.message); } }
  });
  el.addEventListener('click', async e => {
    const ct = e.target.closest('[data-spot] svg'); if (!ct) return;
    const r = ct.getBoundingClientRect(); const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    const patch = { shot_x: +x.toFixed(3), shot_y: +y.toFixed(3), shot_src: 'tap' }; const t = list[i].play_type || 'Bucket';
    if (isThreeSpot(x, y) && (t === 'Bucket' || t === 'Jumper')) patch.play_type = 'Three';
    if (!isThreeSpot(x, y) && t === 'Three') patch.play_type = 'Jumper';
    track('shot_spot', { three: isThreeSpot(x, y) }); await save1(patch); draw();
    if (patch.play_type) toast(patch.play_type === 'Three' ? 'Behind the arc, so it counts as a three.' : 'Inside the arc, so it counts as a 2.');
    setTimeout(() => { if (i < list.length - 1) go2(1); }, 450);
  });
  el.addEventListener('click', e => {
    const v = e.target.closest('.rv-v'); if (!v) return;
    const r = v.getBoundingClientRect(); const z = v.classList.toggle('zoom');
    v.style.transformOrigin = `${((e.clientX - r.left) / r.width * 100).toFixed(0)}% ${((e.clientY - r.top) / r.height * 100).toFixed(0)}%`;
    const hint = el.querySelector('.rv-hint'); if (hint) hint.textContent = z ? 'Tap to zoom out' : 'Tap to zoom';
  });
  el.addEventListener('change', async e => {
    if (e.target.dataset.more !== undefined && e.target.value) { await save1({ play_type: e.target.value }); draw(); }
    if (e.target.dataset.who !== undefined) { await save1({ player_id: e.target.value || null }); draw(); }
  });
  let sx = 0; el.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 60 && !e.target.closest('select')) go2(dx < 0 ? 1 : -1); });
  draw();
}
// One tap to go live: reuse your run from today, or start a new one, then open its Game day card.
async function quickLive() {
  const q = document.getElementById('qlive'); if (q) q.disabled = true;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const mine = await games.mine(ME.id).catch(() => []);
    let g = mine.find(x => x.played_on === today);
    if (!g) {
      const at = new Date();
      g = await games.create({ owner_id: ME.id, title: 'Run ' + at.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), sport: (MYP && MYP.sport) || 'Basketball', place: '', played_on: today, starts_at: at.toISOString(), notes: null });
    }
    if (!g.place || g.lat == null) { if (q) q.innerHTML = '📍 Finding your court…'; await stampSpot(g); }
    location.hash = '#/g/' + g.id + '?live=1';
  } catch (e) { toast(e.message || 'Could not start live. Try again.'); if (q) q.disabled = false; }
}
async function composer() {
  if (!ME) return needLogin('#/post');
  setTimeout(() => { const q = document.getElementById('qlive'); if (q) q.onclick = quickLive; }, 0);
  let att = null; // {kind, file?, yt?}
  V.innerHTML = `<h1>Create</h1>
    <div class="mk4"><a class="mk4-t hot" href="#/new"><span class="mk4-i">${ic('target')}</span><b>Get highlights</b><span>Upload a game</span></a>
      <button class="mk4-t" id="qlive" type="button"><span class="mk4-i live"><span class="lvdot"></span></span><b>Go live</b><span>Stream your run</span></button>
      <a class="mk4-t" href="#/new?run=1"><span class="mk4-i">${ic('pin')}</span><b>Post a run</b><span>Tell your crew where</span></a>
      <a class="mk4-t" href="#/drills"><span class="mk4-i">${ic('h2h')}</span><b>Train</b><span>Shoot a drill</span></a></div>
    <h2>Post</h2>
    <div class="card"><div class="row" style="flex-wrap:nowrap;align-items:flex-start;gap:10px">${avatar(MYP, 40)}<textarea id="pt" class="t ta" maxlength="1000" rows="4" placeholder="What's up? A workout, a big win, a run you're putting together…"></textarea></div>
      <div id="att"></div>
      <div class="row" style="margin-top:10px"><label class="btn s g" for="ph">${ic('camera')} Photo</label><input id="ph" type="file" accept="image/*" hidden>
        <label class="btn s g" for="vd">${ic('cam')} Video</label><input id="vd" type="file" accept="video/*" hidden>
        <button class="btn s g" id="ytb" type="button">▶ YouTube link</button></div>
      <label class="f" for="ps">Sport</label><select class="t" id="ps">${SPORTS.map(x => `<option ${MYP.sport === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <div id="pe"></div><button class="btn w" id="go" style="margin-top:14px;min-height:52px">Post</button><div id="prog" hidden><div class="bar"><b id="pb"></b></div><p class="mu" id="pm"></p></div></div>
`;
  const attEl = V.querySelector('#att'), err = m => { V.querySelector('#pe').innerHTML = m ? `<div class="err">${esc(m)}</div>` : ''; };
  const showAtt = () => {
    if (!att) { attEl.innerHTML = ''; return; }
    const x = `<button class="lnkb" id="rm" type="button">Remove</button>`;
    if (att.kind === 'photo') attEl.innerHTML = `<img class="pm" src="${att.url}" alt="">${x}`;
    else if (att.kind === 'video') { attEl.innerHTML = `<div class="ved"><video class="pm" id="ve" src="${att.url}#t=0.1" playsinline muted preload="auto"></video><div class="ovl top" id="ovTop" hidden></div><div class="ovl bot" id="ovBot" hidden></div><div class="ovl tag" id="ovTag" hidden><b>JAMOJA</b> @${esc(MYP.handle)}</div><div class="slowb" id="slowB" hidden>SLOW-MO</div></div>
      <div class="trim" id="tr2" hidden><div class="tl"><b>Trim</b><span class="mu" id="tl"></span></div>
        <label class="f" for="tst">Start <span id="ts"></span></label><input type="range" id="tst" min="0" step="0.1">
        <label class="f" for="ten">End <span id="te"></span></label><input type="range" id="ten" min="0" step="0.1">
        <button class="btn s g" id="tpv" type="button" style="margin-top:8px">▶ Preview clip</button>
        <div class="tl" style="margin-top:16px"><b>Cover</b><span class="mu">Slide to pick the thumbnail</span></div>
        <div class="cov"><canvas id="cvp" width="160" height="200"></canvas><input type="range" id="tcv" min="0" step="0.1" aria-label="Cover frame"></div>
        <div class="tl" style="margin-top:18px"><b>Quick Edit</b><span class="mu">Optional</span></div>
        <label class="ck hyk"><input type="checkbox" id="ehy"> <span><b>🔥 Hype edit</b><br><span class="mu">Zoom in, flash on the make, slow-mo replay and a Jamoja beat. Set the cover to the moment the ball goes in.</span></span></label>
        <label class="f">Look</label><div class="row chips" id="lk">${[['none', 'None'], ['gameday', 'Game Day'], ['punchy', 'Punchy'], ['bw', 'B&amp;W'], ['vintage', 'Vintage'], ['night', 'Night Run']].map(([k, n]) => `<button type="button" class="chip ${k === 'none' ? 'on' : ''}" data-lk="${k}">${n}</button>`).join('')}</div>
        <label class="f" for="ebr">Brightness</label><input type="range" id="ebr" min="-0.2" max="0.2" step="0.01" value="0">
        <label class="f" for="eco">Contrast</label><input type="range" id="eco" min="0.8" max="1.4" step="0.01" value="1">
        <label class="f">Slow-mo</label><div class="row chips" id="sm">${[0, 1, 2, 3].map(n => `<button type="button" class="chip ${n ? '' : 'on'}" data-sm="${n}">${n ? n + 's' : 'Off'}</button>`).join('')}</div>
        <div id="smw" hidden><label class="f" for="sma">Slow-mo starts at <span id="smt"></span></label><input type="range" id="sma" min="0" step="0.1"></div>
        <label class="f" for="ecap">Caption on video</label><input class="t" id="ecap" maxlength="40" placeholder="Like: Tuesday run. Called game.">
        <div class="row chips" id="cps" style="margin-top:6px"><button type="button" class="chip on" data-cp="bottom">Bottom</button><button type="button" class="chip" data-cp="top">Top</button></div>
        <label class="f" for="epl">Play label</label><select class="t" id="epl"><option value="">None</option>${playsFor(MYP.sport).map(t => `<option>${esc(t)}</option>`).join('')}</select>
        <label class="chk" style="margin-top:12px"><input type="checkbox" id="etag"> Add the Jamoja tag with your @handle</label>
        <button class="btn s g" id="tpv2" type="button" style="margin-top:10px">▶ Preview with edits</button></div>
      <p class="mu" id="tw">Loading your video…</p>${x}`; editVideo(); }
    else attEl.innerHTML = `<img class="pm" src="https://i.ytimg.com/vi/${att.yt}/hqdefault.jpg" alt="">${x}`;
    V.querySelector('#rm').onclick = () => { att = null; showAtt(); };
  };
  function editVideo() {
    const v = V.querySelector('#ve'), st = V.querySelector('#tst'), en = V.querySelector('#ten'), cv = V.querySelector('#tcv'), cvs = V.querySelector('#cvp');
    let stopAt = 0, drawCover = false;
    const label = () => {
      V.querySelector('#ts').textContent = mmss(att.start); V.querySelector('#te').textContent = mmss(att.end);
      V.querySelector('#tl').textContent = `${mmss(att.start)} to ${mmss(att.end)} · ${Math.round(att.end - att.start)}s (max 60s)`;
      cv.min = att.start; cv.max = att.end; if (att.cover < att.start || att.cover > att.end) att.cover = Math.min(att.end, att.start + 1); cv.value = att.cover;
    };
    const paintCover = () => { try { const k = Math.max(cvs.width / v.videoWidth, cvs.height / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k; const c = cvs.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cvs.width, cvs.height); c.drawImage(v, (cvs.width - w) / 2, (cvs.height - h) / 2, w, h); } catch (e) { /* frame not ready */ } };
    const seek = t => { v.pause(); stopAt = 0; v.currentTime = t; };
    v.addEventListener('seeked', () => { if (drawCover) { drawCover = false; paintCover(); } });
    v.addEventListener('timeupdate', () => { if (stopAt && v.currentTime >= stopAt) { v.pause(); stopAt = 0; } });
    const ready = () => {
      const d = v.duration; if (!isFinite(d) || !d) return;
      att.dur = d; att.start = att.start ?? 0; att.end = att.end ?? Math.min(d, 60); att.cover = att.cover ?? Math.min(att.end, 1);
      for (const r of [st, en]) r.max = d.toFixed(1);
      st.value = att.start; en.value = att.end; label();
      V.querySelector('#tr2').hidden = false; const tw = V.querySelector('#tw');
      if (d > 90 && att.file) { tw.innerHTML = `<span class="card" style="display:block;border-color:var(--o);margin:0"><b>This looks like a full game (${mmss(d)}).</b><br><span class="mu">Posts are 60 seconds max. Let Jamoja find every bucket and cut them for you. Only the clips upload, the full video stays on your phone.</span><button class="btn w" id="fullg" type="button" style="margin-top:10px">🎯 Find my highlights</button><span class="mu" style="display:block;margin-top:6px;font-size:13px">Or pick your best 60 seconds below and post it.</span></span>`; tw.querySelector('#fullg').onclick = () => { window.PENDING_FILE = att.file; go('#/new'); }; }
      else tw.textContent = d > 60 ? 'Long video: pick the best 60 seconds.' : '';
      drawCover = true; seek(att.cover);
    };
    v.addEventListener('loadedmetadata', ready); if (v.readyState >= 1) ready();
    setTimeout(() => { if (!att || att.kind !== 'video' || att.dur) return; V.querySelector('#tw').textContent = 'Preview is not available for this video on this phone. The first 60 seconds will be posted.'; }, 6000);
    st.oninput = () => { att.start = Math.min(+st.value, att.dur - 1); if (att.end - att.start > 60) att.end = att.start + 60; if (att.end < att.start + 1) att.end = Math.min(att.dur, att.start + 1); st.value = att.start; en.value = att.end; label(); seek(att.start); };
    en.oninput = () => { att.end = Math.max(+en.value, 1); if (att.end - att.start > 60) att.start = att.end - 60; if (att.end < att.start + 1) att.start = Math.max(0, att.end - 1); st.value = att.start; en.value = att.end; label(); seek(att.end); };
    cv.oninput = () => { att.cover = +cv.value; drawCover = true; seek(att.cover); };
    V.querySelector('#tpv').onclick = () => { v.currentTime = att.start; stopAt = att.end; v.muted = false; v.play().catch(() => {}); };
    // ---- Quick Edit
    att.ed = att.ed || { look: 'none', bright: 0, contrast: 1, slowLen: 0, slowAt: 0, cap: '', capPos: 'bottom', label: '', tag: false };
    const ed = att.ed, CSSLOOK = { none: '', gameday: 'contrast(1.15) saturate(1.35) brightness(1.03)', punchy: 'contrast(1.3) saturate(1.2)', bw: 'grayscale(1) contrast(1.2)', vintage: 'sepia(.45) contrast(1.05) saturate(.85)', night: 'brightness(1.18) saturate(1.1)' };
    const paint = () => {
      v.style.filter = `${CSSLOOK[ed.look]} brightness(${1 + ed.bright * 2}) contrast(${ed.contrast})`;
      const top = V.querySelector('#ovTop'), bot = V.querySelector('#ovBot');
      const capHtml = ed.cap ? `<span class="cap2">${esc(ed.cap)}</span>` : '', lblHtml = ed.label ? `<span class="lbl">${esc(ed.label.toUpperCase())}</span>` : '';
      top.innerHTML = lblHtml + (ed.capPos === 'top' ? capHtml : ''); top.hidden = !top.innerHTML;
      bot.innerHTML = ed.capPos === 'bottom' ? capHtml : ''; bot.hidden = !bot.innerHTML;
      V.querySelector('#ovTag').hidden = !ed.tag;
      const w = V.querySelector('#smw'); w.hidden = !ed.slowLen;
      if (ed.slowLen) { const sa = V.querySelector('#sma'); sa.min = att.start; sa.max = Math.max(att.start, att.end - ed.slowLen); if (ed.slowAt < att.start || ed.slowAt > +sa.max) ed.slowAt = att.start + Math.max(0, (att.end - att.start - ed.slowLen) / 2); sa.value = ed.slowAt; V.querySelector('#smt').textContent = mmss(ed.slowAt); }
    };
    const chips = (sel, key, attr, num) => V.querySelector(sel).onclick = e => { const b = e.target.closest(`[${attr}]`); if (!b) return; V.querySelectorAll(`${sel} .chip`).forEach(x => x.classList.toggle('on', x === b)); ed[key] = num ? +b.getAttribute(attr) : b.getAttribute(attr); if (key === 'slowLen') ed.slowAt = -1; if (key === 'slowLen' && ed.slowLen > att.end - att.start - 0.6) { ed.slowLen = 0; toast('Clip is too short for that much slow-mo.'); V.querySelectorAll(`${sel} .chip`).forEach((x, i) => x.classList.toggle('on', i === 0)); } paint(); };
    chips('#lk', 'look', 'data-lk'); chips('#sm', 'slowLen', 'data-sm', true); chips('#cps', 'capPos', 'data-cp');
    V.querySelector('#ebr').oninput = e => { ed.bright = +e.target.value; paint(); };
    V.querySelector('#eco').oninput = e => { ed.contrast = +e.target.value; paint(); };
    V.querySelector('#sma').oninput = e => { ed.slowAt = +e.target.value; paint(); seek(ed.slowAt); };
    V.querySelector('#ecap').oninput = e => { ed.cap = e.target.value.trim(); paint(); };
    V.querySelector('#epl').onchange = e => { ed.label = e.target.value; paint(); };
    V.querySelector('#etag').onchange = e => { ed.tag = e.target.checked; paint(); };
    V.querySelector('#ehy').checked = !!ed.hype; V.querySelector('#ehy').onchange = e => { ed.hype = e.target.checked; };
    V.querySelector('#tpv2').onclick = () => {
      v.currentTime = att.start; stopAt = att.end; v.muted = false; v.playbackRate = 1; v.play().catch(() => {});
      const sb = V.querySelector('#slowB');
      v.ontimeupdate = () => { const inSlow = ed.slowLen && v.currentTime >= ed.slowAt && v.currentTime < ed.slowAt + ed.slowLen; v.playbackRate = inSlow ? 0.5 : 1; sb.hidden = !inSlow; if (v.paused) { v.playbackRate = 1; sb.hidden = true; } };
    };
    paint();
  }
  const edited = ed => ed && (ed.look !== 'none' || ed.bright || ed.contrast !== 1 || ed.slowLen || ed.cap || ed.label || ed.tag);
  // Text overlays drawn as images (Jamoja fonts), stamped onto the video.
  async function overlayPngs(ed) {
    try { await Promise.all([document.fonts.load('64px "Bebas Neue"'), document.fonts.load('700 30px Inter')]); } catch (e) { /* fallback fonts */ }
    const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return new Promise(r => c.toBlob(b => b.arrayBuffer().then(a => r(new Uint8Array(a))), 'image/png')); };
    const fit = (x, t, max) => { while (x.measureText(t).width > max && t.length > 3) t = t.slice(0, -2) + '…'; return t; };
    const out = [];
    if (ed.label) out.push({ pos: 'top', png: await mk(480, 72, (x, w, h) => { x.font = '56px "Bebas Neue", Impact, sans-serif'; const t = fit(x, ed.label.toUpperCase(), w - 40); const tw = x.measureText(t).width + 36; x.fillStyle = '#ff5a1f'; x.beginPath(); (x.roundRect ? x.roundRect((w - tw) / 2, 4, tw, h - 8, 12) : x.rect((w - tw) / 2, 4, tw, h - 8)); x.fill(); x.fillStyle = '#0a0a0b'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + 3); }) });
    if (ed.cap) out.push({ pos: ed.label && ed.capPos === 'top' ? 'bottom' : ed.capPos, png: await mk(500, 64, (x, w, h) => { x.font = '700 30px Inter, Arial, sans-serif'; const t = fit(x, ed.cap, w - 40); const tw = x.measureText(t).width + 32; x.fillStyle = 'rgba(0,0,0,0.6)'; x.beginPath(); (x.roundRect ? x.roundRect((w - tw) / 2, 6, tw, h - 12, 12) : x.rect((w - tw) / 2, 6, tw, h - 12)); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + 1); }) });
    if (ed.tag) out.push({ pos: 'tag', png: await watermark('@' + MYP.handle, ed.label) });
    return out;
  }
  V.querySelector('#ph').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { att = { kind: 'photo', file: f, url: URL.createObjectURL(f) }; showAtt(); } };
  V.querySelector('#vd').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { att = { kind: 'video', file: f, url: URL.createObjectURL(f) }; showAtt(); } };
  V.querySelector('#ytb').onclick = () => {
    attEl.innerHTML = `<div class="lnk"><input id="yu" class="t" inputmode="url" placeholder="Paste a YouTube link" autocapitalize="off"><button class="btn s" id="yo" type="button">Add</button></div>`;
    V.querySelector('#yo').onclick = () => { const id2 = ytId(V.querySelector('#yu').value); if (!id2) return err('That does not look like a YouTube link.'); err(''); att = { kind: 'youtube', yt: id2 }; showAtt(); };
  };
  V.querySelector('#go').onclick = async () => {
    const body = V.querySelector('#pt').value.trim(), sport = V.querySelector('#ps').value;
    if (!body && !att) return err('Write something or add a photo, video or YouTube link.');
    err(''); const go2 = V.querySelector('#go'); go2.disabled = true; go2.hidden = true;
    const prog = V.querySelector('#prog'), pb = V.querySelector('#pb'), pm = V.querySelector('#pm'); prog.hidden = false;
    try {
      const row = { kind: att ? att.kind : 'text', body: body || null, sport };
      const key = `${ME.id}/posts/${Date.now()}`;
      if (att && att.kind === 'photo') { pm.textContent = 'Preparing your photo…'; const j = await toJpeg(att.file); pm.textContent = 'Uploading…'; await storage.upload(key + '.jpg', j, 'image/jpeg'); row.media = key + '.jpg'; }
      if (att && att.kind === 'video') {
        busy = true; R.keepAwake(true);
        pm.textContent = 'Getting your video ready. Keep this screen open.';
        const src = await E.analyze(att.file);
        const s0 = att.dur ? att.start : 0, e0 = Math.min(att.dur ? att.end : Math.min(src.dur || 60, 60), s0 + 60);
        const onP = p => { pb.style.width = (p * 90) + '%'; };
        let c;
        if (edited(att.ed)) {
          pm.textContent = 'Applying your edits. This can take 15 to 60 seconds. Keep this screen open.';
          const ed = att.ed;
          c = await E.edit(src, { start: s0, end: e0, cover: att.dur ? att.cover : s0 + 1, look: ed.look, bright: ed.bright, contrast: ed.contrast,
            slow: ed.slowLen ? { a: Math.max(0.3, ed.slowAt - s0), b: Math.min(e0 - s0 - 0.3, ed.slowAt - s0 + ed.slowLen) } : null, overlays: await overlayPngs(ed) }, onP);
        } else c = await E.cut(src, s0, e0, onP, att.dur ? att.cover : null);
        await E.close(src);
        if (att.ed && att.ed.hype) {
          pm.textContent = 'Making your Hype edit. Keep this screen open.';
          let hit = att.dur ? att.cover - s0 : null; const ed = att.ed;
          if (hit != null && ed.slowLen) { const a = ed.slowAt - s0, b2 = a + ed.slowLen; if (hit > b2) hit += ed.slowLen; else if (hit > a) hit = a + 2 * (hit - a); }
          c = await makeHype(new Blob([c.video], { type: 'video/mp4' }), { hit, stamp: 'BUCKET', name: MYP.name, onP });
        }
        pm.textContent = 'Uploading…';
        let cover = c.poster;
        if (att.dur && !edited(att.ed) && !(att.ed && att.ed.hype)) { try { cover = await grabFrame(V.querySelector('#ve'), att.cover); } catch (e) { console.warn('cover grab failed, using generated one', e); } }
        await storage.upload(key + '.mp4', c.video, 'video/mp4'); await storage.upload(key + '-p.jpg', cover, 'image/jpeg');
        row.media = key + '.mp4'; row.poster = key + '-p.jpg';
      }
      if (att && att.kind === 'youtube') row.youtube_id = att.yt;
      await posts.create(row);
      busy = false; R.keepAwake(false);
      pb.style.width = '100%'; toast('Posted.'); FEED_TAB = 'all'; FEED_SPORT = ''; go('#/');
    } catch (e) { console.error(e); busy = false; R.keepAwake(false); prog.hidden = true; go2.hidden = false; go2.disabled = false; err(e.message || 'Could not post. Try again.'); }
  };
}
async function drawMine() {
  const [mine, tagged] = await Promise.all([games.mine(ME.id), players.mine(ME.id)]).catch(() => [[], []]);
  const el = document.getElementById('mine'); if (!el) return;
  el.innerHTML = `${mine.length ? `<h2>Your games</h2>${gameList(mine)}` : ''}${tagged.filter(t => t.game).length ? `<h2>Games you're in</h2><div class="list">${tagged.filter(t => t.game).map(t => `<a href="#/g/${t.game.id}"><span><b>${esc(t.game.title)}</b><br><span class="mu">You: ${esc(t.label)}</span></span><span class="mu">${t.game.played_on ? esc(new Date(t.game.played_on + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })) : ''}</span></a>`).join('')}</div>` : ''}`;
}

// ---------------- Sign in / create account (live mode)
async function login() {
  const q = qs(); const next = q.get('next') || '#/';
  if (q.get('mode') === 'forgot') return forgot();
  const gm = /^#\/g\/([0-9a-f-]{36})(?:\?claim=([0-9a-f-]{36}))?/.exec(next);
  let up = q.get('mode') === 'up' || (!!gm && q.get('mode') !== 'in');
  let invite = '';
  if (gm) {
    try {
      const [g, ps, hs] = await Promise.all([games.get(gm[1]), players.list(gm[1]), highlights.list(gm[1])]);
      if (g) {
        const who = gm[2] && ps.find(p => p.id === gm[2]);
        const mine = who ? hs.filter(h => h.player_id === who.id).length : 0;
        const pic = hs.find(h => h.poster);
        if (pic) await storage.prep([pic.poster]);
        invite = `<div class="card row" style="flex-wrap:nowrap;gap:12px;border-color:var(--o)">${pic ? `<img src="${esc(storage.url(pic.poster))}" alt="" style="width:64px;height:84px;object-fit:cover;border-radius:10px;flex:none">` : ''}<div><b>${who ? `Claim ${esc(who.label)}'s plays` : 'Join this game on Jamoja'}</b><br><span class="mu">${esc(g.title)}${g.owner ? ' · filmed by ' + esc(g.owner.name) : ''}${who ? ` · ${mine || hs.length} highlight${(mine || hs.length) === 1 ? '' : 's'}` : ` · ${hs.length} highlight${hs.length === 1 ? '' : 's'}`}</span></div></div>`;
      }
    } catch (e) { invite = ''; }
  }
  const draw = (msg = '') => {
    // Keep what they typed when we redraw to show an error.
    const keep = { em: (document.getElementById('em') || {}).value || '', pw: (document.getElementById('pw') || {}).value || '', age: !!(document.getElementById('age') || {}).checked };
    V.innerHTML = `${inAppCard()}${q.get('expired') ? `<div class="err">That link expired or was already used. Ask for a new one below.</div>` : ''}${invite}<h1>${up ? (gm ? 'Claim your plays' : 'Create your account') : 'Welcome back'}</h1>
      <p class="mu" style="margin-top:-4px">${up ? (gm ? 'Make a free account and these plays go on your profile. Takes 20 seconds.' : 'Free. Takes 20 seconds.') : 'Sign in to see your games and plays.'}</p>
      <form id="lf" novalidate><label class="f" for="em">Email</label><input class="t" id="em" type="email" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="you@email.com" required>
      <label class="f" for="pw">Password</label><div class="pwb"><input class="t" id="pw" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" autocapitalize="off" autocorrect="off" spellcheck="false" minlength="6" placeholder="${up ? 'At least 6 characters' : 'Your password'}" required><button type="button" id="eye" class="eye" aria-pressed="false" aria-label="Show password"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="sl" d="M4 4l16 16"/></svg></button></div>
      ${up ? `<label class="ck"><input type="checkbox" id="age"> <span>I am 18 or older. The Jamoja beta is adults only for now.</span></label>` : ''}
      ${msg ? `<div class="err">${esc(msg)}</div>` : ''}
      <button class="btn w" style="margin-top:14px">${up ? 'Create account' : 'Sign in'}</button>${up ? `<p class="mu" style="font-size:13px;margin:8px 0 0">By creating an account you agree to the <a href="../legal/" target="_blank" rel="noopener">Privacy and Terms</a>.</p>` : ''}</form>
      <p style="margin-top:16px" class="mu">${up ? 'Already have an account?' : 'New to Jamoja?'} <a href="#" id="sw">${up ? 'Sign in' : 'Create one'}</a>${up ? '' : ` · <a href="#/login?mode=forgot">Forgot password?</a>`}</p>`;
    document.getElementById('em').value = keep.em; document.getElementById('pw').value = keep.pw; const ag = document.getElementById('age'); if (ag) ag.checked = keep.age;
    document.getElementById('sw').onclick = e => { e.preventDefault(); up = !up; draw(); };
    const eye = document.getElementById('eye'), pwi = document.getElementById('pw');
    eye.onclick = () => { const show = pwi.type === 'password'; pwi.type = show ? 'text' : 'password'; eye.classList.toggle('on', show); eye.setAttribute('aria-pressed', show); eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); pwi.focus(); };
    document.getElementById('lf').onsubmit = async e => {
      e.preventDefault();
      const em = document.getElementById('em').value.trim(), pw = document.getElementById('pw').value;
      if (!/^\S+@\S+\.\S+$/.test(em)) return draw('Enter a valid email.');
      if (pw.length < 6) return draw('Use a password with at least 6 characters.');
      if (up && !document.getElementById('age').checked) return draw('The beta is 18 and older for now.');
      const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'One sec…';
      try {
        if (up) { const r = await auth.signUp(em, pw); if (r.needsConfirm) { V.innerHTML = `<h1>Check your email</h1><p>We sent a confirmation link to <b>${esc(em)}</b>. Tap it, then come back and sign in.</p><a class="btn g" href="#/login">Sign in</a>`; return; } }
        else await auth.signIn(em, pw);
        await refreshMe();
        go(MYP ? next : '#/setup?next=' + encodeURIComponent(next));
      } catch (err) { draw(err.message); }
    };
  };
  draw();
}

function forgot() {
  V.innerHTML = `<h1>Reset your password</h1><p class="mu">Enter your email and we will send you a link to set a new one.</p>
    <form id="ff" novalidate><label class="f" for="em">Email</label><input class="t" id="em" type="email" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="you@email.com"><div id="fe"></div>
    <button class="btn w" style="margin-top:14px">Send reset link</button></form><p class="mu" style="margin-top:16px"><a href="#/login">Back to sign in</a></p>`;
  document.getElementById('ff').onsubmit = async e => {
    e.preventDefault(); const em = document.getElementById('em').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(em)) { document.getElementById('fe').innerHTML = `<div class="err">Enter a valid email.</div>`; return; }
    const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Sending…';
    try { await auth.resetEmail(em, location.origin + location.pathname); V.innerHTML = `<h1>Check your email</h1><p>If <b>${esc(em)}</b> has a Jamoja account, a reset link is on the way. It can take a few minutes, and it may land in spam.</p><a class="btn g" href="#/login">Back to sign in</a>`; }
    catch (err) { b.disabled = false; b.textContent = 'Send reset link'; document.getElementById('fe').innerHTML = `<div class="err">${esc(/rate|seconds/i.test(err.message) ? 'Too many tries. Wait a minute and try again.' : err.message)}</div>`; }
  };
}
function resetPage() {
  if (!ME) { V.innerHTML = `<h1>Link expired</h1><p class="mu">Ask for a new reset link.</p><a class="btn" href="#/login?mode=forgot">Send a new link</a>`; return; }
  TR.innerHTML = '';
  V.innerHTML = `<h1>Set a new password</h1><form id="rf" novalidate><label class="f" for="pw">New password</label><div class="pwb"><input class="t" id="pw" type="text" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="At least 6 characters"></div><div id="re"></div><button class="btn w" style="margin-top:14px">Save password</button></form>`;
  document.getElementById('rf').onsubmit = async e => {
    e.preventDefault(); const pw = document.getElementById('pw').value;
    if (pw.length < 6) { document.getElementById('re').innerHTML = `<div class="err">Use at least 6 characters.</div>`; return; }
    try { await auth.setPassword(pw); toast('Password saved. You are signed in.'); go(MYP ? '#/' : '#/setup'); }
    catch (err) { document.getElementById('re').innerHTML = `<div class="err">${esc(err.message)}</div>`; }
  };
}

// Photo adjuster: drag to move, slider or pinch to zoom. Returns a 400x400 JPEG, or null if cancelled.
function cropPhoto(src) {
  return new Promise(async resolve => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    try { await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('Could not open that photo.')); img.src = typeof src === 'string' ? src : URL.createObjectURL(src); }); }
    catch (e) { toast(e.message); resolve(null); return; }
    const S = Math.min(300, window.innerWidth - 48);
    const ov = document.createElement('div'); ov.className = 'crop';
    ov.innerHTML = `<div class="cbox"><b style="font:28px var(--hd)">Adjust your photo</b><p class="mu" style="margin:0 0 10px">Drag to move. Zoom with the slider.</p>
      <div class="cvw" style="width:${S}px;height:${S}px"><canvas width="${S * 2}" height="${S * 2}" style="width:${S}px;height:${S}px"></canvas><div class="ring"></div></div>
      <input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom" class="zm">
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn g s" data-x>Cancel</button><button class="btn s" data-ok>Use photo</button></div></div>`;
    document.body.append(ov);
    const cv = ov.querySelector('canvas'), cx = cv.getContext('2d'), zm = ov.querySelector('.zm');
    const base = Math.max(S / img.width, S / img.height); let z = 1, ox = 0, oy = 0;
    const clamp = () => { const w = img.width * base * z, h = img.height * base * z; ox = Math.min((w - S) / 2, Math.max(-(w - S) / 2, ox)); oy = Math.min((h - S) / 2, Math.max(-(h - S) / 2, oy)); };
    const draw = (ctx, size) => { const k = size / S, w = img.width * base * z * k, h = img.height * base * z * k; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size); ctx.drawImage(img, (size - w) / 2 + ox * k, (size - h) / 2 + oy * k, w, h); };
    const paint = () => { clamp(); draw(cx, S * 2); };
    paint();
    zm.oninput = () => { z = +zm.value; paint(); };
    const pts = new Map(); let last = null, pinch = 0;
    cv.style.touchAction = 'none';
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } };
    cv.onpointermove = e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { z = Math.min(4, Math.max(1, z * d / pinch)); zm.value = z; } pinch = d; }
      else if (last) { ox += e.clientX - last[0]; oy += e.clientY - last[1]; last = [e.clientX, e.clientY]; }
      paint();
    };
    cv.onpointerup = cv.onpointercancel = e => { pts.delete(e.pointerId); pinch = 0; last = pts.size ? [...pts.values()][0] : null; };
    ov.querySelector('[data-x]').onclick = () => { ov.remove(); resolve(null); };
    ov.querySelector('[data-ok]').onclick = () => {
      const out = document.createElement('canvas'); out.width = out.height = 400; draw(out.getContext('2d'), 400);
      out.toBlob(b => { ov.remove(); if (!b) { toast('Could not use that photo. Try another one.'); resolve(null); return; } b.arrayBuffer().then(a => resolve(new Uint8Array(a))); }, 'image/jpeg', 0.88);
    };
  });
}

// ---------------- Profile setup
function setup() {
  if (!ME) return needLogin('#/setup');
  const next = qs().get('next') || '#/';
  const p = MYP || {};
  V.innerHTML = `<h1>${MYP ? 'Edit your profile' : 'Set up your profile'}</h1><p class="mu">${LOCAL ? 'Takes 20 seconds. Saved on this phone.' : 'This is what coaches, scouts and friends see.'}</p>
    <form id="pf"><div class="row" style="gap:14px;margin:8px 0 4px"><span id="avp">${avatar(p, 72)}</span><label class="btn s g" for="avf">${p.avatar ? 'Change photo' : 'Add a photo'}</label><button type="button" class="btn s g" id="avadj" ${p.avatar ? '' : 'hidden'}>Adjust</button><input id="avf" type="file" accept="image/*" hidden></div><p class="mu" id="avh" style="margin:0"></p><label class="f" for="nm">Name</label><input class="t" id="nm" value="${esc(p.name || '')}" autocomplete="name" required>
    <label class="f" for="hd">Handle</label><input class="t" id="hd" value="${esc(p.handle || '')}" placeholder="yourname" autocapitalize="off" autocorrect="off" spellcheck="false" required><p class="mu" id="hp" style="margin:4px 0 0"></p>
    <label class="f" for="sp">Main sport</label><select class="t" id="sp">${SPORTS.map(s => `<option ${p.sport === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <label class="f" for="ps">Position (optional)</label><input class="t" id="ps" value="${esc(p.position || '')}" placeholder="${esc(POS[p.sport || 'Basketball'] || '')}">
    <label class="f" for="lv">Level (optional)</label><select class="t" id="lv"><option value="">Pick one</option>${LEVELS.map(l => `<option ${p.level === l ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <label class="f" for="ct">City</label><input class="t" id="ct" value="${esc(p.city || '')}" placeholder="Anaheim, CA">
    <label class="f" for="bi">Bio (optional)</label><textarea class="t ta" id="bi" maxlength="300" rows="3" placeholder="Hoops since day one. PG. Looking for runs in OC.">${esc(p.bio || '')}</textarea>
    <div id="pe"></div><button class="btn w" style="margin-top:16px">Save profile</button></form>`;
  const nm = document.getElementById('nm'), hd = document.getElementById('hd');
  const hp = document.getElementById('hp'), sp = document.getElementById('sp'), ps = document.getElementById('ps');
  const clean = v => v.toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._]/g, '').slice(0, 24);
  const showH = () => { hp.innerHTML = hd.value ? `Your profile: <b>@${esc(hd.value)}</b>. Letters, numbers, dots and underscores.` : 'Letters, numbers, dots and underscores.'; };
  nm.oninput = () => { if (!MYP) { hd.value = clean(nm.value).replace(/^[._]+|[._]+$/g, ''); showH(); } };
  hd.oninput = () => { const c = clean(hd.value); if (c !== hd.value) hd.value = c; showH(); };
  sp.onchange = () => { ps.placeholder = POS[sp.value] || ''; };
  showH();
  if (MYP && !LOCAL) clipMarkCard();
  if (MYP) { V.insertAdjacentHTML('beforeend', `<button class="btn w g" id="jtr" style="margin-top:24px">How Jamoja works</button>`); document.getElementById('jtr').onclick = () => showTour(true); }
  if (MYP && !LOCAL) { V.insertAdjacentHTML('beforeend', `<button class="btn w g" id="so" style="margin-top:24px">Sign out</button>`); document.getElementById('so').onclick = async () => { await auth.signOut(); toast('Signed out.'); go('#/'); }; }
  let avBytes = null, avSrc = p.avatar ? storage.url(p.avatar) : null;
  const setAv = bytes => { avBytes = bytes; document.getElementById('avp').innerHTML = `<img class="avi" src="${URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }))}" alt="" style="width:72px;height:72px">`; document.querySelector('label[for=avf]').textContent = 'Change photo'; document.getElementById('avadj').hidden = false; document.getElementById('avh').textContent = MYP ? 'Saving your photo…' : 'Looks good. Tap Save profile at the bottom to keep it.'; if (MYP) savePhotoNow(); };
  // Existing profiles: save the photo right away so it never depends on the button at the bottom.
  async function savePhotoNow() {
    const h = document.getElementById('avh');
    try {
      const k = `${ME.id}/avatar-${Date.now()}.jpg`;
      await storage.upload(k, avBytes, 'image/jpeg');
      const old = MYP.avatar;
      MYP = await profiles.save({ id: ME.id, name: MYP.name, handle: MYP.handle, avatar: k });
      if (old) storage.remove([old]).catch(() => {});
      p.avatar = k; avBytes = null; avSrc = storage.url(k); topbar();
      h.textContent = 'Photo saved.'; toast('Profile photo saved.');
    } catch (err) { console.error(err); h.innerHTML = `<span class="err" style="display:block">Photo did not save: ${esc(err.message)}. Try again.</span>`; toast('Photo did not save. ' + err.message); }
  }
  document.getElementById('avf').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; avSrc = f; const b2 = await cropPhoto(f); if (b2) setAv(b2); };
  document.getElementById('avadj').onclick = async () => { if (!avSrc) return; const b2 = await cropPhoto(avSrc); if (b2) setAv(b2); };
  document.getElementById('pf').onsubmit = async e => {
    e.preventDefault();
    const handle = clean(hd.value).replace(/^[._]+|[._]+$/g, '');
    if (!nm.value.trim() || handle.length < 3) { document.getElementById('pe').innerHTML = `<div class="err">Add your name and a handle of at least 3 letters or numbers.</div>`; return; }
    try {
      const sv = e.target.querySelector('button.w'); sv.disabled = true; sv.textContent = 'Saving…';
      let av = p.avatar || null;
      if (avBytes) { const k = `${ME.id}/avatar-${Date.now()}.jpg`; await storage.upload(k, avBytes, 'image/jpeg'); if (p.avatar) storage.remove([p.avatar]).catch(() => {}); av = k; }
      MYP = await profiles.save({ id: ME.id, name: nm.value.trim(), handle, sport: document.getElementById('sp').value, position: document.getElementById('ps').value.trim(), city: document.getElementById('ct').value.trim(), level: document.getElementById('lv').value || null, bio: document.getElementById('bi').value.trim() || null, avatar: av });
      toast('Profile saved.'); go(next);
    } catch (err) { const sv = e.target.querySelector('button.w'); sv.disabled = false; sv.textContent = 'Save profile'; document.getElementById('pe').innerHTML = `<div class="err">${esc(/duplicate|unique/i.test(err.message) ? 'That handle is taken. Try another.' : err.message)}</div>`; toast(err.message); }
  };
}

// Profile: the mark burned into your clips. Free clips carry the Jamoja mark; Pro can remove it or use their own logo.
function clipMarkCard() {
  const pro = MYP.plan === 'pro', mode = pro ? MYP.clip_mark || 'jamoja' : 'jamoja';
  const so = document.getElementById('so'); (so ? so : V).insertAdjacentHTML(so ? 'beforebegin' : 'beforeend', `<div class="card" id="cmk" style="margin-top:20px"><b>Your clips</b>
    ${pro ? `<p class="mu" style="margin:4px 0 10px">Choose what sits in the corner of every highlight you make.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap">${[['jamoja', 'Jamoja mark'], ['logo', 'My logo'], ['none', 'Nothing']].map(([v, t]) => `<button type="button" class="btn s ${mode === v ? '' : 'g'}" data-cm="${v}">${t}</button>`).join('')}</div>
      <div id="cml" ${mode === 'logo' ? '' : 'hidden'} style="margin-top:12px"><div class="row" style="gap:12px">${MYP.brand_logo ? `<img src="${storage.url(MYP.brand_logo)}" alt="Your logo" style="height:40px;max-width:160px;object-fit:contain;background:#222;border-radius:8px;padding:4px">` : ''}<label class="btn s g" for="cmf">${MYP.brand_logo ? 'Change logo' : 'Upload your logo'}</label><input id="cmf" type="file" accept="image/png,image/jpeg,image/webp" hidden></div><p class="mu" style="margin:6px 0 0;font-size:13px">A PNG with a see-through background looks best.</p></div>`
    : `<p class="mu" style="margin:4px 0 10px">Every highlight you make carries the Jamoja mark in the corner. With Jamoja Pro you can take it off or put your own logo there (your team, league or brand).</p>
      <button type="button" class="btn s" id="cmpro">Remove the watermark</button>`}<p class="mu" id="cmm" style="margin:8px 0 0;font-size:13px"></p></div>`);
  const msg = t => { document.getElementById('cmm').textContent = t; };
  const save = async patch => { MYP = await profiles.save({ id: ME.id, name: MYP.name, handle: MYP.handle, ...patch }); };
  const up = document.getElementById('cmpro');
  if (up) up.onclick = () => { track('pro_interest', { from: 'profile' }); if (PRO_LINK) location.href = PRO_LINK + (PRO_LINK.includes('?') ? '&' : '?') + 'client_reference_id=' + encodeURIComponent(ME.id); else msg('Pro is opening soon. Your interest is noted.'); };
  document.querySelectorAll('#cmk [data-cm]').forEach(b => b.onclick = async () => {
    const v = b.dataset.cm; document.querySelectorAll('#cmk [data-cm]').forEach(x => x.classList.toggle('g', x !== b)); document.getElementById('cml').hidden = v !== 'logo';
    if (v === 'logo' && !MYP.brand_logo) { msg('Upload your logo to use it.'); return; }
    try { await save({ clip_mark: v }); msg('Saved. New highlights use this.'); } catch (e) { msg(e.message); }
  });
  const f = document.getElementById('cmf');
  if (f) f.onchange = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    if (file.size > 2 * 1048576) return msg('That image is over 2 MB. Try a smaller one.');
    try { msg('Uploading…'); const ext = /png/.test(file.type) ? 'png' : /webp/.test(file.type) ? 'webp' : 'jpg'; const k = `${ME.id}/logo-${Date.now()}.${ext}`;
      await storage.upload(k, new Uint8Array(await file.arrayBuffer()), file.type || 'image/png'); const old = MYP.brand_logo;
      await save({ brand_logo: k, clip_mark: 'logo' }); if (old) storage.remove([old]).catch(() => {}); MARK = null; document.getElementById('cmk').remove(); clipMarkCard(); msg('Logo saved. New highlights carry it.'); }
    catch (err) { msg('Logo did not save: ' + err.message); }
  };
}

// ---------------- New game: film or upload, find moments, cut
async function newGame() {
  if (!ME) return needLogin('#/new');
  const addTo = qs().get('game');
  const existing = addTo ? await games.get(addTo) : null;
  if (existing && existing.owner_id !== ME.id) return go('#/g/' + addTo);
  const srcs = [];
  const recParts = new Set();
  const saved = await R.savedParts();
  const runMode = !existing && !!qs().get('run'); // "+ Post a run": schedule a meetup. Otherwise this page is for getting highlights.
  const details = `<label class="f" for="gt" style="margin-top:0">Game name</label><input class="t" id="gt" value="${runMode ? 'Saturday Run' : 'Run ' + new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}">
      <label class="f" for="gs">Sport</label><select class="t" id="gs">${SPORTS.map(s => `<option ${MYP.sport === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <label class="f" for="gp">Where</label><div class="row" style="flex-wrap:nowrap;gap:8px"><input class="t" id="gp" value="${esc(qs().get('place') || '')}" placeholder="Court or field, city" style="flex:1"><button class="btn s g" id="gloc" type="button" aria-label="Use my location">${ic('pin')} Here</button></div>`;
  const addCard = `<div class="card" id="upcard"><b>${existing ? 'Add your game' : 'Upload your game'}</b><p class="mu" style="margin:4px 0 12px">Tap the rim once and Jamoja finds every bucket. Only the clips upload.</p>
      <label class="btn w" for="fi" style="min-height:56px;font-size:18px">Upload a game</label><input id="fi" type="file" accept="video/*" multiple hidden>
      ${R.supported() ? `<button class="btn w g" id="film" style="margin-top:8px">● Film in Jamoja</button><p class="mu" style="margin:6px 0 0;font-size:13px">Tap BUCKET after big plays and the clips cut themselves.</p>` : ''}</div>`;
  V.innerHTML = `${inAppCard()}<h1>${existing ? 'Film or add clips' : runMode ? 'Post a run' : 'Get your highlights'}</h1>
    ${existing ? `<p class="mu">Adding to <b>${esc(existing.title)}</b></p>` : runMode ? `<div class="card">${details}
      <label class="f" for="gw">When</label><input class="t" id="gw" type="datetime-local" value="${nextHour()}">
      <label class="f" for="gn">Notes (optional)</label><input class="t" id="gn" maxlength="300" placeholder="Full court. Bring a dark and a light shirt.">
      <button class="btn w" id="sv" style="margin-top:14px;min-height:52px">Post this run</button><p class="mu" style="margin:6px 0 0;font-size:13px">It shows on everyone's Home under Runs so your crew can meet you. When you get there, open it to go live or film.</p></div>` : ''}
    ${saved.length ? `<div class="card" style="border-color:var(--o)" id="recov"><b>Your recording is saved</b><p class="mu" style="margin:4px 0 10px">${saved.length} part${saved.length > 1 ? 's' : ''} (${mmss(saved.reduce((a, p) => a + p.dur, 0))}) saved on this phone, with ${(n => n + (n === 1 ? ' play' : ' plays'))(saved.reduce((a, p) => a + p.marks.length, 0))} marked.</p><div class="row"><button class="btn s" id="rcv">Use it</button><button class="btn s g" id="rdel">Delete it</button></div></div>` : ''}
    ${runMode ? '' : addCard}
    <div id="eng" class="mu"></div><div id="tip"></div><div id="srcs"></div>${runMode ? '' : `<label class="btn s g" for="fi" id="addmore" hidden style="margin:0 0 12px">+ Add another video</label>`}
    ${existing || runMode ? '' : `<div class="card" id="gdet" hidden><b>Game details</b><p class="mu" style="margin:4px 0 8px;font-size:13px">Optional. You can change these later.</p>${details}</div>`}
    <div id="go" class="gostick" hidden><button class="btn w" id="mk" style="min-height:56px;font-size:18px">Make highlights</button><div id="prog" hidden><div class="bar"><b id="pb"></b></div><p class="mu" id="pt"></p></div></div>`;
  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
  // A filmed or uploaded game is not a meetup: it has a played date and no start time, so it never shows as an upcoming run.
  const playedOn = () => { const f = srcs.find(x => x.file && x.file.lastModified); const d = f ? new Date(f.file.lastModified) : new Date(); const x = isNaN(d) || d > new Date() ? new Date() : d; return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }; // local date, not UTC (evening games were showing tomorrow)
  const eng = document.getElementById('eng');
  const ready = s => !(s.dur > 60 && !s.rimDone && !s.skipRim && !s.moments.some(m => m.src === 'tap'));
  const showGo = () => { const g = document.getElementById('go'); const d = document.getElementById('gdet'); if (d) d.hidden = !srcs.length;
    const up = document.getElementById('upcard'); if (up) up.hidden = !!srcs.length; const more = document.getElementById('addmore'); if (more) more.hidden = !srcs.length;
    const mkb = document.getElementById('mk'); const nOn = srcs.reduce((a, s) => a + s.moments.filter(m => m.on).length, 0); if (mkb && !mkb.disabled) mkb.textContent = nOn ? `Make ${nOn} highlight${nOn > 1 ? 's' : ''}` : 'Make highlights'; if (g) g.hidden = !(srcs.length && srcs.every(ready) && srcs.some(s => s.moments.some(m => m.on))); };

  function vidDur(file) { return new Promise(res => { const v = document.createElement('video'); const u = URL.createObjectURL(file); let done = 0; const fin = d => { if (done++) return; URL.revokeObjectURL(u); v.removeAttribute('src'); res(isFinite(d) ? d : 0); }; v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => fin(v.duration); v.onerror = () => fin(0); setTimeout(() => fin(0), 8000); v.src = u; }); }
  async function addSource(file, extra) {
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = `<b>${esc(file.name)}</b><p class="mu">Reading the video…</p>`;
    document.getElementById('srcs').append(card);
    try {
      eng.textContent = srcs.length ? '' : 'Loading the highlight engine. The first time takes a moment (about 30 MB).';
      const quick = await vidDur(file); const big = file.size > 150e6 || quick > 90;
      if (big) card.querySelector('.mu').textContent = 'Reading the video… long games take a few seconds.';
      const s = await E.analyze(file, { probeOnly: big }); if (!card.isConnected) return; eng.textContent = '';
      if (!s.dur && quick) s.dur = quick;
      s.url = URL.createObjectURL(file);
      if (!s.dur && extra && extra.dur) s.dur = extra.dur;
      const auto = s.moments.map(m => ({ ...m, on: !(s.dur > 60), src: 'crowd' })); // long games: rough crowd picks start unchecked; the rim scan is the real path
      if (extra && extra.marks && extra.marks.length) {
        // BUCKET taps win: each tap keeps the 8 seconds before it and 2 after.
        s.moments = extra.marks.map(t => ({ start: Math.max(0, t - 8), end: Math.min(s.dur || t + 2, t + 2), on: true, src: 'tap' }));
        for (const a of auto) if (s.moments.every(m => Math.abs(m.start - a.start) > 6)) s.moments.push({ ...a, on: false });
        s.moments.sort((a, b) => a.start - b.start);
      } else s.moments = auto;
      s.quiet = s.hasAudio && auto.length > 0 && Math.max(...s.moments.filter(m => m.src === 'crowd').map(m => m.lift || 0)) < 5;
      if (extra && extra.id) s.partId = extra.id;
      if (extra && extra.off != null) s.off = extra.off;
      srcs.push(s); drawSrc(card, s); tips(s); showGo(); setTimeout(() => { const c = card.querySelector('.rimcta') || card; c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
      if (!existing && !runMode && srcs.length === 1) { const gt = document.getElementById('gt'); if (gt && /^Run [A-Z][a-z]{2} \d+$/.test(gt.value)) gt.value = 'Run ' + new Date(playedOn() + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
    } catch (err) { console.error(err); if (!card.isConnected) return; eng.textContent = ''; card.innerHTML = `<b>${esc(file.name)}</b><div class="err">Could not read this video. Try a different clip.</div>`; }
    showGo();
  }
  function tips(s) {
    const t = document.getElementById('tip'); if (!t) return;
    if (s.codec === 'hevc' && !localStorage.getItem('jm.tip.hevc')) {
      localStorage.setItem('jm.tip.hevc', '1');
      t.innerHTML = `<div class="card"><b>Tip: make highlights about 10 times faster</b><p class="mu" style="margin:4px 0 0">This video is in iPhone's High Efficiency format, so each highlight takes 30 to 60 seconds to convert. Next time, film inside Jamoja, or set iPhone Settings, Camera, Formats to Most Compatible.</p></div>`;
    }
  }
  function drawSrc(card, s) {
    const n = s.moments.length, taps = s.moments.filter(m => m.src === 'tap').length, rims = s.moments.filter(m => m.src === 'rim').length;
    const gate = s.dur > 60 && !s.rimDone && !s.skipRim && !taps; // long upload, not scanned yet: the rim tap is the main path
    const msg = rims ? `Found ${rims} bucket${rims > 1 ? 's' : ''} at the rim. Uncheck warmups or anything you don't want.`
      : taps ? `${taps} play${taps > 1 ? 's' : ''} from your BUCKET taps.${n > taps ? ' Crowd-noise moments are listed too, unchecked.' : ''}`
      : n ? (s.quiet ? `Not much crowd noise in this clip, so these picks are rough. Check them with Preview, or scrub to a play and add it.` : `Found ${n} big moment${n > 1 ? 's' : ''}. Uncheck any you don't want.`)
      : s.hasAudio ? 'No big moments found. Scrub to a play and add it below.' : 'This clip has no sound. Scrub to a play and add it below.';
    const momList = `<div class="moms">${s.moments.map((m, i) => `<div class="mom"><input type="checkbox" data-i="${i}" ${m.on ? 'checked' : ''} aria-label="Use moment ${i + 1}"><span><span class="tm">${mmss(m.start)} to ${mmss(m.end)}</span>${m.src === 'rim' ? ' <span class="chip ok" style="padding:2px 8px;font-size:12px">bucket</span>' : ''}${m.src === 'tap' ? ' <span class="chip" style="padding:2px 8px;font-size:12px">tap</span>' : ''}<br><button class="btn s g" data-pv="${i}" type="button">Preview</button></span><span class="row"><button class="btn s g" data-sh="${i}" data-d="-2" type="button" aria-label="Earlier">−2s</button><button class="btn s g" data-sh="${i}" data-d="2" type="button" aria-label="Later">+2s</button></span></div>`).join('')}</div>
      <button class="btn s g" data-add type="button" style="margin-top:10px">+ Add a play at the current spot</button>`;
    card.innerHTML = `<div class="row" style="justify-content:space-between"><b>${esc(s.file.name)}</b><span class="mu">${mmss(s.dur)} <button class="lnkb" data-rmsrc type="button">Remove</button></span></div>
      <video class="pv" src="${s.url}" playsinline controls preload="metadata"></video>
      <div class="rimscan" hidden><div class="rimhost"></div><div class="bar"><b class="rsb"></b></div><p class="mu rst">Watching the net…</p></div>
      ${gate ? `<div class="rimcta"><b>${ic('target')} Next: tap the rim</b><p class="mu" style="margin:4px 0 8px">Scrub to a frame where you can see the hoop, tap the button, then tap the rim. Jamoja watches the net and marks every make.</p><button class="btn w" data-rim type="button">Tap the rim</button>
        <button class="lnkb" data-skiprim type="button" style="display:block;margin:10px auto 0;min-height:44px">Skip, pick plays myself</button></div>`
      : `<p class="mu" style="margin:0 0 4px">${msg}</p>${momList}
      ${s.dur > 60 && !s.rimDone ? `<button class="btn s g" data-rim type="button" style="margin-top:10px">${ic('target')} Find every bucket: tap the rim</button>` : ''}`}`;
    const vid = card.querySelector('video');
    let stopAt = 0; vid.ontimeupdate = () => { if (stopAt && vid.currentTime >= stopAt) { vid.pause(); stopAt = 0; } };
    card.onclick = ev => {
      if (ev.target.closest('[data-rmsrc]')) {
        const i = srcs.indexOf(s); if (i >= 0) srcs.splice(i, 1);
        E.close(s).catch(() => {}); URL.revokeObjectURL(s.url);
        if (s.partId) { R.clearParts([s.partId]); recParts.delete(s.partId); }
        card.remove(); showGo(); toast('Video removed.'); return;
      }
      if (ev.target.closest('[data-rim]')) { pickRim(card, s, vid); return; }
      if (ev.target.closest('[data-skiprim]')) { s.skipRim = true; for (const m of s.moments) if (m.src === 'crowd') m.on = !s.quiet; drawSrc(card, s); showGo(); return; }
      const b = ev.target.closest('[data-pv],[data-sh],[data-add]'); if (!b) return;
      if (b.dataset.pv) { const m = s.moments[+b.dataset.pv]; vid.currentTime = m.start; stopAt = m.end; vid.play().catch(() => {}); }
      else if (b.dataset.sh) { const m = s.moments[+b.dataset.sh], d = +b.dataset.d; const len = m.end - m.start; m.start = Math.max(0, Math.min(Math.max(0, (s.dur || m.end) - len), m.start + d)); m.end = m.start + len; drawSrc(card, s); }
      else { const t = vid.currentTime; s.moments.push({ start: Math.max(0, t - 6), end: Math.min(s.dur || t + 2, t + 2), on: true, src: 'tap' }); s.moments.sort((a, b2) => a.start - b2.start); drawSrc(card, s); showGo(); }
    };
    card.onchange = ev => { const i = ev.target.dataset.i; if (i !== undefined) { s.moments[+i].on = ev.target.checked; showGo(); } };
  }
  // Show the paused frame, let them tap the rim, then scan the whole video for makes.
  function pickRim(card, s, vid) {
    vid.pause();
    const w = vid.clientWidth, h = vid.clientHeight; if (!vid.videoWidth) return toast('Wait for the video to load, then try again.');
    const ov = document.createElement('canvas'); ov.className = 'rimpick'; ov.width = vid.videoWidth; ov.height = vid.videoHeight;
    ov.getContext('2d').drawImage(vid, 0, 0, ov.width, ov.height);
    const wrap = document.createElement('div'); wrap.className = 'rimwrap'; wrap.innerHTML = `<p class="rimtip">Tap the rim</p>`; wrap.prepend(ov);
    vid.after(wrap); vid.hidden = true; wrap.scrollIntoView({ block: 'center' });
    ov.onclick = async e => {
      const r = ov.getBoundingClientRect(); const rim = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      wrap.remove(); vid.hidden = true; // during the scan the scan view replaces the video, so two near-identical frames don't stack
      const cta = card.querySelector('.rimcta'); if (cta) cta.hidden = true;
      const box = card.querySelector('.rimscan'); box.hidden = false; box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      try {
        const hits = await scanRim(s.url, rim, s.dur, (p, n) => { box.querySelector('.rsb').style.width = (p * 100) + '%'; box.querySelector('.rst').textContent = `Watching the net… ${Math.round(p * 100)}% · ${n} bucket${n === 1 ? '' : 's'} so far. Keep this screen open.`; }, box.querySelector('.rimhost'));
        s.rimDone = true; track('rim_scan', { found: hits.length, dur: Math.round(s.dur || 0) });
        vid.hidden = false;
        if (!hits.length) { box.querySelector('.rst').textContent = 'No makes found at that rim. Try tapping the rim again on a clearer frame, or skip and pick plays yourself.'; s.rimDone = false; const c2 = card.querySelector('.rimcta'); if (c2) c2.hidden = false; return; }
        for (const m of s.moments) m.on = false;
        s.moments = [...hits.map(t => ({ start: Math.max(0, t - 6), end: Math.min(s.dur || t + 1.5, t + 1.5), on: true, src: 'rim' })), ...s.moments.filter(m => hits.every(t => Math.abs(m.start - (t - 6)) > 5))].sort((a, b2) => a.start - b2.start);
        drawSrc(card, s); showGo();
        toast(`Found ${hits.length} bucket${hits.length > 1 ? 's' : ''}.`); const g2 = document.getElementById('go'); if (g2) setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      } catch (err) { vid.hidden = false; box.querySelector('.rst').textContent = 'Could not scan this video: ' + (err.message || err); }
    };
  }
  async function useParts(parts) {
    for (const p of parts) { recParts.add(p.id); await addSource(new File([p.blob], p.name, { type: p.type }), p); }
  }
  SPOT_LL = null;
  const gloc = document.getElementById('gloc');
  if (gloc) {
    const fill = async (quiet) => { gloc.disabled = true; gloc.textContent = '…'; const sp = await spotHere(); gloc.disabled = false; gloc.innerHTML = ic('pin') + ' Here'; if (!sp) { if (!quiet) toast('Could not get your location. Type the court instead.'); return; } SPOT_LL = { lat: sp.lat, lng: sp.lng }; const gp = document.getElementById('gp'); if (gp && (!quiet || !gp.value.trim()) && sp.place) gp.value = sp.place; };
    gloc.onclick = () => fill(false);
    if (!qs().get('place') && navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(r => { if (r.state === 'granted') fill(true); }).catch(() => {});
  }
  const film = document.getElementById('film');
  let madeGame = null, pendingScore = null; // a retry after a failed cut reuses this run instead of making a new one
  const sv = document.getElementById('sv');
  if (sv) sv.onclick = async () => {
    sv.disabled = true; sv.textContent = 'Saving…';
    try {
      const w = document.getElementById('gw').value; const at = w ? new Date(w) : new Date();
      const g = await games.create({ owner_id: ME.id, title: document.getElementById('gt').value.trim() || 'Saturday Run', sport: document.getElementById('gs').value, place: document.getElementById('gp').value.trim(), ...(SPOT_LL || {}), played_on: at.toISOString().slice(0, 10), starts_at: at.toISOString(), notes: document.getElementById('gn').value.trim() || null });
      toast('Run posted. Share it so people meet you there.'); go('#/g/' + g.id);
    } catch (err) { sv.disabled = false; sv.textContent = 'Post this run'; toast(err.message); }
  };
  if (film) film.onclick = async () => {
    const r = await R.record({ title: existing ? existing.title : (document.getElementById('gt') || {}).value });
    if (!r) return;
    if (!r.parts.length) return toast('Nothing was recorded.');
    if (r.score) pendingScore = r.score;
    toast('Recording saved. Making your highlights…');
    await useParts(r.parts); autoMake();
  };
  const rcv = document.getElementById('rcv');
  if (rcv) rcv.onclick = async () => { document.getElementById('recov').remove(); await useParts(saved); autoMake(); };
  // Highlights from your own recording happen on their own: BUCKET taps (or the loudest moments) are cut right away.
  function autoMake() {
    if (!srcs.some(s => s.moments.some(m => m.on))) { toast('No plays found in that recording. Scrub to a play and add it.'); return; }
    if (!document.getElementById('go')) return;
    const gt0 = document.getElementById('gt'); if (!existing && gt0 && !gt0.value.trim()) gt0.value = 'Run ' + new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const n = srcs.reduce((a, s) => a + s.moments.filter(m => m.on).length, 0);
    const go2 = document.getElementById('go'); if (!go2) return; go2.insertAdjacentHTML('afterbegin', `<div class="card" style="border-color:var(--o)"><b>Making ${n} highlight${n > 1 ? 's' : ''} for you</b><p class="mu" style="margin:4px 0 0">You can keep using Jamoja while they finish. Just don't close the app. Delete any clip you don't like on the game page.</p></div>`);
    go2.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => { const m = document.getElementById('mk'); if (m) m.click(); }, 0);
  }
  if (qs().get('auto') && saved.length && !existing) { document.getElementById('recov') && document.getElementById('recov').remove(); await useParts(saved); autoMake(); }
  const rdel = document.getElementById('rdel');
  if (rdel) rdel.onclick = async () => { if (!confirmIn(rdel)) return; await R.clearParts(saved.map(p => p.id)); document.getElementById('recov').remove(); toast('Recording deleted.'); };
  const fiEl = document.getElementById('fi'); if (fiEl) fiEl.onchange = async e => { const files = [...e.target.files]; e.target.value = ''; for (const f of files) await addSource(f); };
  if (window.PENDING_FILE) { const pf = window.PENDING_FILE; window.PENDING_FILE = null; await addSource(pf); const c = document.querySelector('[data-rim]'); if (c) c.scrollIntoView({ block: 'center' }); }
  if (window.PENDING_SRC && existing) { const pend = window.PENDING_SRC; window.PENDING_SRC = null; for (const p of pend) await addSource(new File([p.blob], p.name, { type: p.type }), p); autoMake(); }

  document.getElementById('mk').onclick = async () => {
    const jobs = srcs.flatMap(s => s.moments.filter(m => m.on).map(m => ({ s, m })));
    if (!jobs.length) return;
    const mk = document.getElementById('mk'); mk.disabled = true; mk.hidden = true;
    document.getElementById('prog').hidden = false;
    const pb = document.getElementById('pb'), pt = document.getElementById('pt');
    busy = true; R.keepAwake(true);
    try {
      let game = existing || madeGame;
      if (!game) {
        const title = val('gt') || 'Run ' + new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        game = await games.create({ owner_id: ME.id, title, sport: val('gs') || (MYP && MYP.sport) || 'Basketball', place: val('gp'), ...(SPOT_LL || {}), played_on: playedOn(), starts_at: null, notes: null }); madeGame = game;
      }
      if (pendingScore) { try { await games.setScore(game.id, pendingScore); game.score = pendingScore; } catch (e) { console.warn('score not saved', e); } }
      const already = existing ? (await highlights.list(game.id)).length : 0;
      for (let k = 0; k < jobs.length; k++) {
        const { s, m } = jobs[k];
        if (m.done) continue; // made on an earlier try: don't make it twice
        pt.textContent = `Making highlight ${k + 1} of ${jobs.length}. You can keep using Jamoja.`; hlPill(`Making highlights ${k + 1} of ${jobs.length}`);
        // Phone recordings (H.264) are copied straight out in about a second. Redrawing every frame to stamp the score took 20 to 40 seconds a clip.
        const c = await E.cut(s, m.start, m.end, p => { pb.style.width = ((k + p * 0.9) / jobs.length * 100) + '%'; }, null, s.codec === 'h264' ? null : await clipLayers(s, m, pendingScore || game.score));
        pt.textContent = `Saving highlight ${k + 1} of ${jobs.length}…`;
        const key = `${ME.id}/${game.id}/${Date.now()}-${k}`;
        await storage.upload(key + '.mp4', c.video, 'video/mp4');
        await storage.upload(key + '.jpg', c.poster, 'image/jpeg');
        await highlights.add({ game_id: game.id, created_by: ME.id, label: 'Play ' + (already + k + 1), path: key + '.mp4', poster: key + '.jpg', dur_s: +c.dur.toFixed(2), start_s: +m.start.toFixed(2), ...(m.src === 'rim' ? { play_type: 'Bucket' } : {}) });
        m.done = true;
        pb.style.width = ((k + 1) / jobs.length * 100) + '%';
      }
      for (const s of srcs) { await E.close(s); URL.revokeObjectURL(s.url); }
      await R.clearParts([...recParts]);
      busy = false; R.keepAwake(false);
      try { localStorage.setItem('jm.made', '1'); } catch (e) { /* private */ }
      const msg = `${jobs.length} highlight${jobs.length > 1 ? 's' : ''} ready`;
      if (location.hash.startsWith('#/new')) { hlPill(''); toast(msg + '.'); go('#/g/' + game.id + '?review=1'); }
      else hlPill(msg + '. Tap to watch', '#/g/' + game.id + '?review=1');
    } catch (err) {
      console.error(err); busy = false; R.keepAwake(false);
      const done = jobs.filter(j => j.m.done).length;
      if (!location.hash.startsWith('#/new')) hlPill(done ? `${done} of ${jobs.length} highlights saved. Tap to see them` : 'Highlights stopped. Tap Make highlights again', done && madeGame ? '#/g/' + madeGame.id : '#/new');
      if (!existing && madeGame && !done) { try { await games.remove(madeGame.id); } catch (e2) { /* leave it */ } madeGame = null; } // nothing saved: don't leave an empty run behind
      if (/memory|RuntimeError/i.test(String(err && err.message))) { pt.innerHTML = `<span class="err" style="display:block">Your phone ran low on memory on highlight ${done + 1} of ${jobs.length}.${done ? ` ${done} ${done > 1 ? 'are' : 'is'} already saved.` : ''} Close other apps, then tap Make highlights again. It picks up where it stopped.</span>`; mk.hidden = false; mk.disabled = false; return; }
      pt.innerHTML = `<span class="err" style="display:block">${esc(err && err.message ? err.message : 'Something went wrong making that highlight (' + String(err && (err.name || err.code || err.errno) || err) + ')')}. Your clips are still here. Try again.</span>`; mk.hidden = false; mk.disabled = false;
    }
  };
}

// ---------------- Game page: watch, tag, share, claim
async function gamePage(id) {
  const g = await games.get(id);
  if (!g) { V.innerHTML = `<h1>Game not found</h1><p class="mu">${LOCAL ? 'It may have been deleted from this phone.' : 'The link may be wrong, or the game was deleted.'}</p><a class="btn g" href="#/">Go home</a>`; return; }
  const want = qs().get('claim');
  if (want && ME && MYP) {
    let okc = false; try { okc = await players.claim(want); } catch (e) { okc = false; }
    toast(okc ? 'Your plays are claimed. They are on your profile now.' : 'That name was already claimed, or you already claimed one in this game.');
    history.replaceState(null, '', location.pathname + location.search + '#/g/' + id);
  }
  const [ps, hsAll] = await Promise.all([players.list(id), highlights.list(id)]);
  const hs = hsAll.filter(h => !h.hidden && h.play_type !== 'Warmup'); const warm = hsAll.length - hs.length;
  const myP = new Set(ps.filter(p => ME && p.user_id === ME.id).map(p => p.id)); const mineList = hs.filter(h => myP.has(h.player_id)); const mineN = mineList.length;
  await storage.prep(hs.flatMap(h => [h.path, h.poster]));
  const own = ME && g.owner_id === ME.id;
  const link = shareBase() + '#/g/' + id;
  const pname = pid => { const p = ps.find(x => x.id === pid); return p ? (p.user ? p.user.name : p.label) : ''; };
  const myClaim = ME && ps.find(p => p.user_id === ME.id);
  const canFiles = !!(navigator.canShare && navigator.share);
  const shareCard = LOCAL
    ? `<div class="card"><b>Send the highlights</b><p class="mu" style="margin:4px 0 10px">Send the clips straight to the group chat, Instagram or anywhere. Share links that friends can open come when the Jamoja database is connected.</p>
        ${hs.length ? `<button class="btn w" id="sa">${canFiles ? 'Send all ' + hs.length + ' clips' : 'Save all clips'}</button>` : ''}</div>`
    : `<div class="card"><b>Share this game</b><div class="lnk"><input readonly value="${esc(link)}" aria-label="Game link" id="lk"><button class="btn s" id="cp">Copy</button></div>
      ${navigator.share ? `<button class="btn g w" id="sh" style="margin-top:8px">Send to the group chat</button>` : ''}</div>`;
  const tapeList = [...hs].sort((x, y) => (x.start_s || 0) - (y.start_s || 0));
  const [rbox, lbox] = await Promise.all([runBox(g, own), liveBox(g)]); const nbox = ''; // "Next up" line removed (not needed at pickup)
  V.innerHTML = `<h1>${esc(g.title)}</h1><p class="mu">${esc(g.sport)}${g.place && !g.starts_at ? ' · ' + esc(g.place) : ''}${g.played_on && !g.starts_at ? ' · ' + esc(new Date(g.played_on + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })) : ''}${g.owner ? ` · by <a href="#/u/${esc(g.owner.handle)}">${esc(g.owner.name)}</a>` : ''}</p>${scoreCard(g, own)}${rbox}${hs.length ? '' : nbox + lbox}
    ${hs.length ? `<div class="gact"><button class="btn w gact-main" id="tape">${ic('play')} Watch all ${hs.length}</button>
      <div class="gact-row">${mineN ? `<button class="btn g" id="tapeme">Just mine (${mineN})</button>` : ''}${ME ? `<button class="btn g" id="rvgo">Review plays</button>` : ''}${LOCAL ? '' : `<button class="btn g" id="sh2" aria-label="Share this game">Share</button>`}</div></div>` : ''}
    ${hs.length && LOCAL ? shareCard : ''}
    <h2>Highlights</h2>${warm && own ? `<p class="mu" style="margin-top:-6px;font-size:13px">${warm} warmup clip${warm > 1 ? 's' : ''} left out.</p>` : ''}
    ${hs.length ? `<div class="hlg">${tapeList.map((h, i) => `<button class="hlt" type="button" data-tp="${i}" aria-label="Play ${esc(h.play_type || h.label)}"><img src="${esc(storage.url(h.poster))}" alt="" loading="lazy"><span class="hlt-p">${ic('play')}</span><span class="hlt-t"><b>${esc(h.play_type || h.label)}</b><span>${h.player_id ? esc(pname(h.player_id)) : own ? 'Tag who' : ''}${h.views ? (h.player_id || own ? ' · ' : '') + views(h.views) : ''}</span></span></button>${LOCAL ? `<button class="btn s g" data-s1="${h.id}">${canFiles ? 'Send' : 'Save'}</button>` : ''}`).join('')}</div>` : `<p class="mu">No highlights yet.</p>`}
    ${own && qs().get('fresh') ? `<div class="card" style="border-color:var(--o)"><b>Next: tag your crew</b><p class="mu" style="margin:4px 0 0">Add players below, then open Review plays to say who made each one.</p></div>` : ''}
    ${hs.length ? '' : shareCard}
    <h2>Players</h2>
    <div class="row" id="pl">${ps.map(p => `<span class="chip ${p.user_id ? 'ok' : ''}">${esc(p.label)}${p.user && !LOCAL ? ` · <a href="#/u/${esc(p.user.handle)}">@${esc(p.user.handle)}</a>` : p.user_id ? ' · you' : ''}${own && !p.user_id ? `<button data-rm="${p.id}" aria-label="Remove ${esc(p.label)}">×</button>` : ''}</span>`).join('') || '<span class="mu">No players tagged yet.</span>'}</div>
    ${own ? `<form id="af" class="row" style="margin:10px 0 14px"><input class="t" id="an" placeholder="Name or shirt, like Jay or white shirt" style="flex:1"><button class="btn s">Add</button></form>` : ''}
    ${!myClaim && ps.some(p => !p.user_id) ? `<div class="card" style="margin-top:12px"><b>${LOCAL ? 'Which one is you?' : 'Are you in this game?'}</b><p class="mu" style="margin:4px 0 10px">Tap your name to put these plays on your profile.</p><div class="row">${ps.filter(p => !p.user_id).map(p => `<button class="btn s" data-claim="${p.id}">I'm ${esc(p.label)}</button>`).join('')}</div></div>` : ''}
    ${myClaim ? `<p class="mu" style="margin-top:10px">You are <b>${esc(myClaim.label)}</b> in this game. <button class="btn s g" data-release="${myClaim.id}">Not me</button></p>` : ''}
    ${hs.length ? '' : runReport(g, ps, hs)}${boxScore(ps, hs)}${shotChart(hs, ps)}${autoSpotCard(hs, own)}${hs.length ? nbox + lbox : ''}
    ${own ? `<div class="row" style="margin-top:16px"><a class="btn g" href="#/new?game=${id}">+ Upload or record clips</a><button class="btn g" id="dg">Delete game</button></div>` : ''}
    ${LOCAL || ME ? '' : `<p class="foot">Want highlights from your games? <a href="#/login?mode=up">Create a free Jamoja account</a></p>`}`;
  const fileFor = async h => { const b = await storage.blob(h.path); return new File([b], `${g.title.replace(/[^\w]+/g, '-')}-${h.label.replace(/\s+/g, '-')}.mp4`, { type: 'video/mp4' }); };
  async function sendFiles(list) {
    const files = await Promise.all(list.map(fileFor));
    if (navigator.canShare && navigator.canShare({ files })) {
      try { await navigator.share({ files, title: g.title, text: `Highlights from ${g.title}. Filmed with Jamoja.` }); } catch (e) { /* cancelled */ }
      return;
    }
    for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); }
    toast('Saved. Check your downloads.');
  }
  const sa = document.getElementById('sa'); if (sa) sa.onclick = () => sendFiles(hs);
  const cp = document.getElementById('cp'), lk = document.getElementById('lk');
  if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied. Drop it in the group chat.'); } catch (e) { lk.select(); toast('Press and hold the link to copy it.'); } };
  const sh = document.getElementById('sh'); if (sh) sh.onclick = () => navigator.share({ title: g.title + ' on Jamoja', text: 'Highlights from ' + g.title + '. Tap to watch and claim your plays.', url: link }).catch(() => {});
  const af = document.getElementById('af');
  if (af) af.onsubmit = async e => { e.preventDefault(); const v = document.getElementById('an').value.trim(); if (!v) return; await players.add(id, v.slice(0, 40)); gamePage(id); };
  V.onclick = async ev => {
    const b = ev.target.closest('[data-rm],[data-claim],[data-release],[data-hd],[data-s1],#dg'); if (!b) return;
    try {
      if (b.dataset.rm) { await players.remove(b.dataset.rm); gamePage(id); }
      else if (b.dataset.s1) { await sendFiles([hs.find(x => x.id === b.dataset.s1)]); }
      else if (b.dataset.claim) {
        if (!ME) return needLogin('#/g/' + id + '?claim=' + b.dataset.claim);
        const okc = await players.claim(b.dataset.claim);
        toast(okc ? 'These plays are now on your profile.' : 'Someone already claimed that one.'); gamePage(id);
      }
      else if (b.dataset.release) { await players.release(b.dataset.release); toast('Removed from your profile.'); gamePage(id); }
      else if (b.dataset.hd) { if (!confirmIn(b)) return; const h = hs.find(x => x.id === b.dataset.hd); await highlights.remove(h.id); await storage.remove([h.path, h.poster]); gamePage(id); }
      else if (b.id === 'dg') { if (!confirmIn(b)) return; const lsess = await live.sessions(id).catch(() => []); const lfiles = []; for (const x of lsess) { (await live.segments(id, x.session).catch(() => [])).forEach(z => lfiles.push(z.path)); } const files = [...hs.flatMap(h => [h.path, h.poster]), ...lfiles]; if (files.length) await storage.remove(files).catch(() => {}); await games.remove(id); toast('Game deleted.'); go('#/'); }
    } catch (err) { toast(err.message); }
  };
  const rb = document.getElementById('rsvp');
  if (rb) rb.onclick = async () => { const on = !rb.classList.contains('g'); rb.disabled = true; try { await rsvps.set(g.id, ME.id, on); toast(on ? "You're in. See you there." : 'Removed.'); gamePage(id); } catch (err) { rb.disabled = false; toast(err.message); } };
  const gn = document.getElementById('gotnext'); if (gn) gn.onclick = async () => { gn.disabled = true; try { await nextUp.join(g.id); toast("You got next."); gamePage(id); } catch (err) { gn.disabled = false; toast(err.message); } };
  V.querySelectorAll('[data-nx]').forEach(b => b.onclick = async ev => { ev.stopPropagation(); b.disabled = true; try { await nextUp.leave(g.id, b.dataset.nx); gamePage(id); } catch (err) { b.disabled = false; toast(err.message); } });
  const ss = document.getElementById('setspot'); if (ss) ss.onclick = async () => { ss.disabled = true; ss.textContent = '📍 Finding your court…'; await stampSpot(g); if (g.place) { toast('Court added: ' + g.place); gamePage(id); } else { ss.disabled = false; ss.textContent = '📍 Add this court (use my location)'; toast('Could not get your location. Check location permission for your browser.'); } };
  bindScore(g);
  const tp = document.getElementById('tape'); if (tp) tp.onclick = () => playTape(g, tapeList, ps);
  V.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => playTape(g, tapeList, ps, +b.dataset.tp));
  const sh2 = document.getElementById('sh2'); if (sh2) sh2.onclick = async () => { if (navigator.share) return navigator.share({ title: g.title + ' on Jamoja', text: 'Highlights from ' + g.title + '. Tap to watch and claim your plays.', url: link }).catch(() => {}); try { await navigator.clipboard.writeText(link); toast('Link copied. Drop it in the group chat.'); } catch (e) { toast(link); } };
  const tme = document.getElementById('tapeme'); if (tme) tme.onclick = () => playTape(g, [...mineList].sort((a, b) => (a.start_s || 0) - (b.start_s || 0)), ps);
  const rv = document.getElementById('rvgo'); if (rv) rv.onclick = () => reviewPlays(g, hs, ps, own, id);
  if (rv && qs().get('review')) setTimeout(() => reviewPlays(g, hs, ps, own, id), 300);
  const gl = document.getElementById('golive'); if (gl) gl.onclick = () => goLive(g);
  if (gl && qs().get('live')) { gl.scrollIntoView({ block: 'center' }); gl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 700, iterations: 3 }); toast('Tap Go live when you\'re ready. Camera opens first, nothing streams until you tap.'); }
  V.querySelectorAll('[data-mkhl]').forEach(b => b.onclick = () => { lsMarkDone(b.dataset.mkhl); mkFromSession(g, b.dataset.mkhl, b); });
  V.querySelectorAll('[data-watch]').forEach(b => b.onclick = () => { watchSession(V.querySelector('#player'), g.id, b.dataset.watch, !!b.dataset.live); V.querySelector('#player').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  const autoLive = V.querySelector('[data-watch][data-live="1"]'); if (autoLive && !own) autoLive.click();
  clearInterval(window.LB_T);
  if (!autoLive) window.LB_T = setInterval(async () => { if (!location.hash.startsWith('#/g/' + id)) { clearInterval(window.LB_T); return; } const ss = await live.sessions(g.id).catch(() => []); if (ss.some(x => x.isLive)) { clearInterval(window.LB_T); gamePage(id); } }, 10000);
  wireShotChart(V, hs); countViews(V);
  const asb = document.getElementById('asgo'); if (asb) asb.onclick = () => runAutoSpots(hs, asb, () => gamePage(id), g);
  const cal = document.getElementById('ascal'); if (cal) cal.onclick = () => calibrateCourt(g, hs, () => gamePage(id));
  V.onchange = async ev => {
    const s = ev.target.closest('[data-hp]'), t = ev.target.closest('[data-pt]');
    try {
      if (s) { await highlights.update(s.dataset.hp, { player_id: s.value || null }); toast('Tagged.'); gamePage(id); }
      else if (t) { await highlights.update(t.dataset.pt, { play_type: t.value || null }); toast('Saved.'); gamePage(id); }
    } catch (err) { toast(err.message); }
  };
}
// Two-tap confirm without browser dialogs.
function confirmIn(b) { if (b.dataset.sure) return true; b.dataset.sure = '1'; const t = b.textContent; b.textContent = 'Tap again to confirm'; setTimeout(() => { delete b.dataset.sure; b.textContent = t; }, 3000); return false; }

// ---------------- Profile
// Like Instagram: the ring around a player's picture means they have a live story. Tap the picture to watch it. No story, no ring.
async function profileStoryRing(p) {
  const av = V.querySelector('.pc-main .avi'); if (!av) return;
  const all = await stories.live().catch(() => []); const list = all.filter(x => x.user_id === p.id);
  if (!av.isConnected || !list.length) return;
  const seen = list.every(x => seenStory(x.id));
  const ring = document.createElement('button'); ring.className = 'pc-story' + (seen ? ' seen' : ''); ring.setAttribute('aria-label', `Watch ${p.name}'s Journey`);
  av.replaceWith(ring); ring.append(av);
  ring.onclick = () => openStories([{ u: p, list }], 0, () => { ring.classList.toggle('seen', list.every(x => seenStory(x.id))); });
}
async function profilePage(handle) {
  const p = await profiles.byHandle(handle);
  if (!p) { V.innerHTML = `<h1>Player not found</h1><a class="btn g" href="#/">Go home</a>`; return; }
  const me = ME && ME.id === p.id;
  const [tags, made, cnt, fol, mine] = await Promise.all([players.mine(p.id), games.mine(p.id), follows.counts(p.id).catch(() => ({ followers: 0, following: 0 })), ME ? follows.ids(ME.id).catch(() => []) : [], posts.byUser(p.id).catch(() => [])]);
  const tagged = await highlights.forPlayers(tags.map(t => t.id));
  const hs = tagged; // only plays tagged to this athlete. Plays they filmed live on the game page (the run's tape).
  const drs = await drills.mine(p.id).catch(() => []);
  const card = pickupCard(p, tags, hs) + shotChart(hs, null, 'SHOT CHART · ALL GAMES') + drillsCard(drs, me);
  await storage.prep([...hs.flatMap(h => [h.path, h.poster]), p.avatar].filter(Boolean));
  const link = shareBase() + '#/u/' + encodeURIComponent(p.handle);
  const following = fol.includes(p.id);
  if (!me && !LOCAL) { const k = 'jm.pv.' + p.id; try { if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); profileViews.record(p.id).catch(() => {}); } } catch (e) { profileViews.record(p.id).catch(() => {}); } }
  const pv = me && !LOCAL ? await profileViews.list(p.id).catch(() => []) : [];
  // Courts: where this athlete plays. Home court = the one they play at most.
  const cc = {}; for (const g of [...made, ...tags.map(t => t.game).filter(Boolean)]) if (g.place && !/^(philippines|philadelphia)$/i.test(g.place)) { const k = g.place; cc[k] = (cc[k] || 0) + 1; }
  const courts = Object.entries(cc).sort((a, b) => b[1] - a[1]);
  const home = courts.length ? courts[0][0] : null;
  let crown = null;
  if (home) { const hsc = await highlights.atCourt(home).catch(() => []); const k = {}; for (const h of hsc) { const u = h.player && h.player.user; if (u) k[u.handle] = (k[u.handle] || 0) + 1; } const top = Object.entries(k).sort((a, b) => b[1] - a[1])[0]; if (top && top[0] === p.handle) crown = home; }
  const emptyIds = me ? await games.empty(made).catch(() => []) : [];
  const nextRun = made.filter(g => g.starts_at && new Date(g.starts_at).getTime() > Date.now() - 3 * 3600e3).sort((a, b) => a.starts_at < b.starts_at ? -1 : 1)[0];
  const ICON = {
    grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/></svg>',
    play: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M10 8.5v7l6-3.5z"/></svg>',
    ball: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3 3 3 9.8 0 12.8M18.4 5.6c-3 3-3 9.8 0 12.8"/></svg>',
  };
  const plays = hs.length, totalViews = hs.reduce((a, h) => a + (h.views || 0), 0);
  const fireTotal = mine.reduce((a, x) => a + (x.fire || 0), 0);
  const SPORT_ICON = { Basketball: '🏀', Football: '🏈', Soccer: '⚽', Baseball: '⚾', Softball: '🥎', Volleyball: '🏐', 'Flag football': '🏈', Track: '🏃', Running: '🏃', Tennis: '🎾', Boxing: '🥊', Weightlifting: '🏋️', CrossFit: '🏋️', Training: '💪', Other: '⭐' };
  V.innerHTML = `<div class="pcard">
      <div class="pc-top"><span class="pc-chip">${SPORT_ICON[p.sport] || '⭐'} ${esc(p.sport || 'Athlete')}</span>${p.level ? `<span class="pc-chip lvl">${esc(LV[p.level] || p.level)}</span>` : ''}<span class="pc-brand">JAM<i></i>JA</span></div>
      <div class="pc-main">${avatar(p, 104)}<div class="pc-id"><div class="pc-name">${esc(p.name)}</div><div class="pc-sub">@${esc(p.handle)}</div><div class="pc-pos">${[p.position, p.city].filter(Boolean).map(esc).join(' · ')}</div>${home ? `<a class="pc-home" href="${courtUrl(home)}">📍 Home court: <b>${esc(home)}</b></a>` : ''}${crown ? `<div class="pc-crown">👑 King of the Court</div>` : ''}</div></div>
      ${p.bio ? `<div class="pc-bio">${nl(p.bio)}</div>` : me ? `<a class="pc-bio mu" href="#/setup?next=${encodeURIComponent('#/u/' + p.handle)}">+ Add a bio so scouts and teammates know your game</a>` : ''}
      <div class="pc-stats"><div><b>${plays}</b><span>${plays === 1 ? 'Play' : 'Plays'}</span></div>${totalViews ? `<div><b>${totalViews}</b><span>Views</span></div>` : ''}${fireTotal ? `<div><b>${fireTotal}</b><span>${ic('flame')}</span></div>` : ''}<a href="#/u/${esc(p.handle)}/followers"><b>${cnt.followers}</b><span>Followers</span></a><a href="#/u/${esc(p.handle)}/following"><b>${cnt.following}</b><span>Following</span></a></div>
    </div>
    <div class="ph-btns">${me ? `<a class="btn s" href="#/setup?next=${encodeURIComponent('#/u/' + p.handle)}">Edit card</a>` : LOCAL ? '' : `<button class="btn s ${following ? 'g' : ''}" data-follow="${p.id}">${following ? 'Following' : 'Follow'}</button><a class="btn s g" href="#/dm/${encodeURIComponent(p.handle)}">Message</a><a class="btn s g" href="#/drills?vs=${encodeURIComponent(p.handle)}">Challenge</a>`}${LOCAL ? '' : `<button class="btn s g" id="cp">Share</button>`}${me && !LOCAL ? `<a class="btn s g sq" href="#/people" aria-label="Find people"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5M19 8v6M16 11h6"/></svg></a>` : ''}</div>
    ${me && !LOCAL && pv.length ? `<a class="scout" href="#/viewers"><span class="sc-n">${pv.length}</span><span><b>Who's watching</b><br><span class="mu">profile view${pv.length === 1 ? '' : 's'} in the last 30 days · see who →</span></span></a>` : ''}
    ${nextRun ? `<a class="card pnext" href="#/g/${nextRun.id}"><span class="mu" style="font-size:12px;letter-spacing:.1em">${new Date(nextRun.starts_at) <= Date.now() ? 'PLAYING NOW' : 'NEXT RUN'}</span><b>${esc(nextRun.title)}</b><span class="mu">${esc(whenLabel(nextRun.starts_at))}${nextRun.place ? ' · ' + esc(nextRun.place) : ''}</span><span class="pn-go">${me ? 'Open · go live' : "I'm in →"}</span></a>` : ''}
    ${courts.length ? `<div class="pcourts">${courts.slice(0, 6).map(([c, n]) => `<a href="${courtUrl(c)}">${ic('pin')} ${esc(c)} <span>${n}</span></a>`).join('')}</div>` : me ? `<a class="pcourts-empty mu" href="#/post">📍 Tap + then Go live at your court to add it to your card</a>` : ''}
    ${card}
    <div class="ptabs" role="tablist"><button data-pt2="posts" class="on">Posts <span>${mine.length}</span></button><button data-pt2="plays">Highlights <span>${plays}</span></button><button data-pt2="games">Games <span>${made.length}</span></button></div>
    <div id="pgrid"></div>
    ${LOCAL && me ? `<p class="foot">Everything is saved on this phone. Clearing your browser data deletes it.</p>` : ''}`;
  await storage.prep(mine.flatMap(x => [x.media, x.poster]).filter(Boolean));
  const tile = (href, bg, inner, cls = '') => `<a class="tile ${cls}" href="${href}">${bg ? `<img src="${esc(bg)}" alt="" loading="lazy">` : ''}${inner}</a>`;
  const btile = (id, bg, inner) => `<button class="tile" data-pv2="${id}"><img src="${esc(bg)}" alt="" loading="lazy">${inner}</button>`;
  const postTile = x => x.kind === 'photo' ? btile(x.id, storage.url(x.media), x.fire ? `<span class="tb">🔥 ${x.fire}</span>` : '')
    : x.kind === 'video' ? btile(x.id, storage.url(x.poster), `<span class="tp">▶</span>${x.fire ? `<span class="tb">🔥 ${x.fire}</span>` : ''}`)
    : x.kind === 'youtube' ? tile('#/p/' + x.id, `https://i.ytimg.com/vi/${x.youtube_id}/hqdefault.jpg`, `<span class="tp yt">▶</span>`)
    : tile('#/p/' + x.id, '', `<span class="tt">${esc((x.body || '').slice(0, 90))}</span>`, 'txt');
  const playTile = h => `<button class="tile" data-play="${h.id}"><img src="${esc(storage.url(h.poster))}" alt="" loading="lazy"><span class="tp">▶</span>${h.play_type ? `<span class="tl2">${esc(h.play_type)}</span>` : ''}${h.views ? `<span class="tb">${views(h.views)}</span>` : ''}</button>`;
  const grid = V.querySelector('#pgrid');
  const show = t => {
    V.querySelectorAll('[data-pt2]').forEach(b2 => b2.classList.toggle('on', b2.dataset.pt2 === t));
    if (t === 'posts') grid.innerHTML = mine.length ? `<div class="tiles">${mine.map(postTile).join('')}</div>` : `<p class="mu">${me ? 'Nothing posted yet. <a href="#/post">Make your first post</a>.' : 'No posts yet.'}</p>`;
    else if (t === 'plays') grid.innerHTML = hs.length ? `<div class="row" style="gap:8px;margin:10px 0;flex-wrap:nowrap"><button class="btn g" id="myreel" style="flex:1">▶ ${me ? 'My reel' : 'Watch reel'} (${hs.length})</button>${me ? `<button class="btn" id="savereel" style="flex:1">⬇ Save my reel</button>` : ''}</div><p class="mu" id="reelmsg" style="margin:0 0 8px;font-size:13px"></p><div class="tiles">${hs.map(playTile).join('')}</div>` : `<p class="mu">${me ? 'Your game highlights live here: clips from games filmed in Jamoja where you are tagged. When a friend sends you their game link, tap "I\'m [your name]" and your plays land here.' : 'No game highlights yet.'}</p>${me ? `<a class="btn s g" href="#/new">Film a game</a>` : ''}`;
    else grid.innerHTML = made.length ? (emptyIds.length ? `<button class="btn w g" id="cleanup" style="margin:10px 0">🧹 Delete ${emptyIds.length} empty run${emptyIds.length > 1 ? 's' : ''} (no clips, nobody joined)</button>` : '') + gameList(made) : `<p class="mu">${me ? 'Games you film show up here.' : 'No games filmed yet.'}</p>${me ? `<a class="btn s g" href="#/new">Film a game</a>` : ''}`;
  };
  V.querySelector('.ptabs').onclick = e => { const b2 = e.target.closest('[data-pt2]'); if (b2) show(b2.dataset.pt2); };
  if (me) events.isAdmin(ME.id).then(ok => { const tb = V.querySelector('.ptabs'); if (ok && tb && tb.isConnected && !V.querySelector('#statsl')) tb.insertAdjacentHTML('beforebegin', `<a id="statsl" class="btn w g" href="#/stats" style="margin:10px 0">📊 Stats (only you see this)</a>`); }).catch(() => {});
  grid.addEventListener('click', async e => {
    const mr = e.target.closest('#myreel');
    if (mr) { playTape({ title: (me ? 'My reel' : p.name + "'s reel") }, [...hs].sort((a, b) => a.created_at < b.created_at ? -1 : 1), tags); return; }
    const sr = e.target.closest('#savereel');
    if (sr) {
      const msg = document.getElementById('reelmsg'); sr.disabled = true;
      try {
        const list = [...hs].sort((a, b) => a.created_at < b.created_at ? -1 : 1).slice(0, 12);
        msg.textContent = 'Getting your clips…';
        const blobs = []; for (const h of list) blobs.push(await (await fetch(storage.url(h.path))).blob());
        msg.textContent = 'Putting your reel together… keep this screen open.';
        const out = await E.reel(blobs, pr => { msg.textContent = `Putting your reel together… ${Math.round(pr * 100)}%`; });
        await E.reset().catch(() => {});
        const file = new File([out], `${p.handle}-jamoja-reel.mp4`, { type: 'video/mp4' }); track('reel_saved', { n: list.length });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { msg.textContent = 'Ready. Pick "Save Video" or send it.'; await navigator.share({ files: [file], title: 'My Jamoja reel' }).catch(() => {}); }
        else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); msg.textContent = 'Saved to your downloads.'; }
      } catch (err) { msg.textContent = 'Could not make the reel: ' + (err.message || err); }
      sr.disabled = false; return;
    }
    const c = e.target.closest('#cleanup'); if (!c) return;
    if (!confirmIn(c)) return;
    c.disabled = true; c.textContent = 'Deleting…';
    let n = 0; for (const id of emptyIds) { try { await games.remove(id); n++; } catch (err) { console.warn(err); } }
    toast(`Deleted ${n} empty run${n === 1 ? '' : 's'}.`); profilePage(handle).then(() => { const t = V.querySelector('[data-pt2="games"]'); if (t) t.click(); });
  });
  grid.onclick = e => {
    const pv = e.target.closest('[data-pv2]');
    if (pv) { const x = mine.find(y => y.id === pv.dataset.pv2); if (!x) return; const cap = `${x.body ? nl(x.body) + '<br>' : ''}<a href="#/p/${x.id}">🔥 ${x.fire || 0} · Comments and more →</a>`; if (x.kind === 'video') openViewer({ video: storage.url(x.media), poster: storage.url(x.poster), cap, ck: 'post', cid: x.id, post: { ...x, user: x.user || MYP } }); else openViewer({ img: storage.url(x.media), cap, ck: 'post', cid: x.id, post: { ...x, user: x.user || MYP } }); return; }
    const b2 = e.target.closest('[data-play]'); if (!b2) return;
    const h = hs.find(x => x.id === b2.dataset.play); if (!h) return;
    openViewer({ video: storage.url(h.path), poster: storage.url(h.poster), hid: h.id, cap: `<b>${esc(h.play_type || h.label)}</b> <a href="#/g/${h.game_id}">${esc(h.game ? h.game.title : 'Open the game')} →</a>` });
  };
  show(!mine.length && hs.length ? 'plays' : 'posts');
  countViews(V); bindFollow(V, fol);
  profileStoryRing(p);
  const cp = document.getElementById('cp'); if (cp) cp.onclick = async () => { if (navigator.share) { navigator.share({ title: p.name + ' on Jamoja', text: `Check out ${p.name} on Jamoja`, url: link }).catch(() => {}); return; } try { await navigator.clipboard.writeText(link); toast('Profile link copied.'); } catch (e) { toast(link); } };
  const so = document.getElementById('so'); if (so) so.onclick = async () => { await auth.signOut(); toast('Signed out.'); go('#/'); };
}

route();

// Service worker: makes Jamoja installable and receives push notifications. It caches nothing.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
// An open tab never reloads by itself, so check for a newer release when the screen changes or the app comes back. Never mid-recording.
let VCHK = 0;
async function checkUpdate() {
  if (Date.now() - VCHK < 60e3 || busy || document.querySelector('.rec,.rec-ov')) return; VCHK = Date.now();
  try { const t = await (await fetch('./index.html?vc=' + Date.now(), { cache: 'no-store' })).text(); const m = /JM_V='(\w+)'/.exec(t); if (m && m[1] !== APP_V) location.replace(location.pathname + '?v=' + m[1] + location.hash); } catch (e) { /* offline */ }
}
window.addEventListener('hashchange', checkUpdate);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
