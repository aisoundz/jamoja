// Jamoja link previews. iMessage, WhatsApp and X read this page (they do not run the app), see a picture of the play and a real headline,
// and people who tap the link are sent straight into the app.
const SB = 'https://rjagqszdufqjqwtxrlbx.supabase.co';
const KEY = 'sb_publishable_zPZ0qs3E0WAGiMk_ZmE8pA_84xfdSly'; // public key, safe in the browser
const APP = 'https://jamoja.io/app/';
const DEFAULT_IMG = 'https://jamoja.io/og.png';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pub = p => !p ? '' : /^https?:\/\//.test(p) ? p : `${SB}/storage/v1/object/public/clips/${p}`;
const trim = (s, n) => { s = (s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

async function rest(path) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { headers: { apikey: KEY } });
  if (!r.ok) return null; const j = await r.json(); return Array.isArray(j) ? j[0] || null : j;
}

export async function card(kind, id) {
  if (kind === 'p') {
    const x = await rest(`posts?id=eq.${encodeURIComponent(id)}&select=id,body,kind,media,poster,youtube_id,user:profiles!posts_user_id_fkey(name,handle)`);
    if (!x) return null; const who = x.user ? x.user.name : 'An athlete';
    const img = x.kind === 'photo' ? pub(x.media) : x.kind === 'video' ? pub(x.poster) : x.kind === 'youtube' ? `https://i.ytimg.com/vi/${x.youtube_id}/hqdefault.jpg` : '';
    return { title: `${who} on Jamoja`, desc: trim(x.body, 140) || (x.kind === 'video' ? 'Tap to watch the play.' : 'Tap to see it on Jamoja.'), img, video: x.kind === 'video' ? pub(x.media) : '', to: `${APP}#/p/${x.id}` };
  }
  if (kind === 'h') {
    const h = await rest(`highlights?id=eq.${encodeURIComponent(id)}&select=id,play_type,label,path,poster,game_id,game:games(title,place),player:players(label,user:profiles!players_user_id_fkey(name))`);
    if (!h) return null; const who = h.player ? (h.player.user ? h.player.user.name : h.player.label) : '';
    const play = (h.play_type || 'play').toLowerCase(); const where = h.game ? [h.game.title, h.game.place].filter(Boolean).join(' · ') : '';
    return { title: who ? `${who}'s ${play} on Jamoja` : `A ${play} on Jamoja`, desc: where ? `${where}. Tap to watch the play.` : 'Tap to watch the play.', img: pub(h.poster), video: pub(h.path), to: `${APP}#/g/${h.game_id}` };
  }
  if (kind === 'u') {
    const u = await rest(`profiles?handle=eq.${encodeURIComponent(id)}&select=name,handle,avatar,sport,position,city,level,bio`);
    if (!u) return null;
    return { title: `${u.name} on Jamoja`, desc: trim([[u.position, u.sport].filter(Boolean).join(' '), u.city].filter(Boolean).join(' · ') + (u.bio ? '. ' + u.bio : ''), 150), img: pub(u.avatar), to: `${APP}#/u/${u.handle}` };
  }
  return null;
}

export function page(c, self) {
  const img = c.img || DEFAULT_IMG;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(c.title)}</title>
<meta property="og:site_name" content="Jamoja"><meta property="og:type" content="${c.video ? 'video.other' : 'website'}">
<meta property="og:title" content="${esc(c.title)}"><meta property="og:description" content="${esc(c.desc)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:url" content="${esc(self)}">
${c.video ? `<meta property="og:video" content="${esc(c.video)}"><meta property="og:video:type" content="video/mp4">` : ''}
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(c.title)}"><meta name="twitter:description" content="${esc(c.desc)}"><meta name="twitter:image" content="${esc(img)}">
<meta http-equiv="refresh" content="0;url=${esc(c.to)}"><link rel="canonical" href="${esc(c.to)}">
<style>body{background:#0a0a0b;color:#fff;font:16px system-ui;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#ff5a1f}</style>
</head><body><p>Opening Jamoja… <a href="${esc(c.to)}">Tap here</a> if nothing happens.</p><script>location.replace(${JSON.stringify(c.to)})</script></body></html>`;
}

export default async function handler(req, res) {
  const { k, id } = req.query; let c = null;
  try { c = await card(String(k || ''), String(id || '')); } catch (e) { c = null; }
  if (!c) { res.statusCode = 302; res.setHeader('Location', APP); return res.end(); }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
  res.end(page(c, `https://${req.headers.host}${req.url}`));
}
