// Darling+ : mevcut özelliklerin üstüne eklenir
const coupleKey = () => localStorage.getItem('darling_couple_key') || 'default';
const hasKey = () => coupleKey().length >= 32;
const bridgeKey = () => { try { window.DarlingLocation?.setCoupleKey(coupleKey()); } catch (e) {} };
function scrub(o) {
  if (typeof o === 'string') return o.replace(/</g,'‹').replace(/>/g,'›').replace(/"/g,'”').replace(/'/g,'’').replace(/`/g,'’');
  if (o && typeof o === 'object') for (const k in o) if (k !== 'password') o[k] = scrub(o[k]);
  return o;
}
['renderHome','renderMemoryMarkers','renderCapsules','renderCoupons','renderSettings','renderAdmin','renderMatches','renderDailyNote'].forEach(n => {
  const f = window[n]; window[n] = (...a) => { scrub(state); return f(...a); };
});

let live = null;
const send = m => { if (live && hasKey()) live.send({ type:'broadcast', event:'m', payload:m }); };
function join() {
  if (live || !sb || !hasKey()) return;
  live = sb.channel('couple-' + coupleKey()).on('broadcast', { event:'m' }, ({ payload:p }) => {
    if (p.t === 'like') theirLike(p.item);
    if (p.t === 'hello') { sendStat(); sendAvatar(); if (state.locationSharing && state.myLiveCoords) send({ t:'loc', ...state.myLiveCoords }); if (L$('dl_nick_me')) send({ t:'nick', name:L$('dl_nick_me') }); }
    if (p.t === 'hello') Object.values(likes('dl_mine')).forEach(item => send({ t:'like', item }));
    if (p.t === 'st') { pStat = scrub({ bat:p.bat, mood:p.mood }); localStorage.setItem('dl_pstat', JSON.stringify(pStat)); neo(); }
    if (p.t === 'av' && /^data:image\/jpeg;base64,[\w+/=]+$/.test(p.img)) localStorage.setItem('dl_pavatar', p.img);
    if (p.t === 'nick') { localStorage.setItem('dl_nick_theirs', scrub(String(p.name || '').slice(0, 20))); renderHome(); }
    onExtra(p);
    if (p.t === 'loc') { state.partnerLive = p.off ? null : { lat:+p.lat, lng:+p.lng, at:Date.now() }; saveState(); renderHome(); renderLiveLocMarker(); }
    if (p.t === 'music') applyMusic(p);
    if (p.t === 'nudge') appendCloudNudgeRow(p.row, true);
    if (p.t === 'item' && ['memories','capsules','coupons'].includes(p.list) && !state[p.list].some(x => x.id === p.item.id)) {
      state[p.list].unshift(scrub(p.item)); saveState(); renderCapsules(); renderCoupons(); if (mapInstance) renderMemoryMarkers();
    }
  }).subscribe(st => { if (st === 'SUBSCRIBED') { send({ t:'hello' }); sendStat(); sendAvatar(); Object.values(likes('dl_mine')).forEach(item => send({ t:'like', item })); } });
}
const _start = startNudgesSync; startNudgesSync = () => { bridgeKey(); join(); _start(); };

const _push = pushNudgeToCloud;
pushNudgeToCloud = p => {
  send({ t:'nudge', row:{ id:'b'+Date.now(), sender_name:p.sender, type:p.type, text:p.imageUrl ? '[FOTO] '+p.imageUrl : p.text, created_at:new Date().toISOString() } });
  return _push(p);
};

// Anı, kapsül ve kupon partnere de gider (ikiniz de açıkken)
[['saveNewMemory','memories'],['saveNewCapsule','capsules'],['saveNewCoupon','coupons']].forEach(([fn,list]) => {
  const f = window[fn]; window[fn] = e => { f(e); send({ t:'item', list, item:state[list][0] }); };
});

// Konum
let lastGps = 0;
applyLiveCoords = (lat, lng, source, enable = false) => {
  if (source === 'GPS') lastGps = Date.now(); else if (Date.now() - lastGps < 60000) return;
  state.myLiveCoords = { lat:+(+lat).toFixed(6), lng:+(+lng).toFixed(6), source };
  if (enable) state.locationSharing = true;
  saveState(); renderHome(); if (mapInstance) renderLiveLocMarker();
  if (state.locationSharing && source === 'GPS') send({ t:'loc', ...state.myLiveCoords });
};
const _toggleLoc = toggleLocationSharing;
toggleLocationSharing = () => { if (state.locationSharing) send({ t:'loc', off:true }); _toggleLoc(); };
setInterval(() => { if (state.locationSharing && state.myLiveCoords?.source === 'GPS') send({ t:'loc', ...state.myLiveCoords }); }, 20000);
let pMarker = null;
const _marker = renderLiveLocMarker;
renderLiveLocMarker = () => {
  _marker(); if (!mapInstance) return;
  if (pMarker) { mapInstance.removeLayer(pMarker); pMarker = null; }
  const p = state.partnerLive; if (p) pMarker = L.circleMarker([p.lat,p.lng], { radius:11, color:'#fff', weight:3, fillColor:'#B9A7FF', fillOpacity:1 }).addTo(mapInstance).bindPopup('Sevgilinin konumu • ' + new Date(p.at).toLocaleTimeString('tr-TR'));
};
const _home = renderHome;
renderHome = () => {
  _home(); const a = state.myLiveCoords, b = state.partnerLive;
  if (a && b) document.getElementById('partner-mood-text').textContent += ' • ' + (L.latLng(a.lat,a.lng).distanceTo([b.lat,b.lng]) / 1000).toFixed(1) + ' km';
};

// Spotify: şarkı, duraklatma ve ileri sarma eşitlenir
let last = null, quiet = 0;
const moved = s => !last || last.uri !== s.uri || last.playing !== s.playing || Math.abs(s.pos - (last.pos + (last.playing ? Date.now() - last.at : 0))) > 2000;
const _bc = broadcastSpotifySync;
broadcastSpotifySync = song => { if (!hasKey()) return _bc(song); };
const _fetch = fetchCurrentlyPlayingSpotify;
fetchCurrentlyPlayingSpotify = async () => {
  await _fetch(); const a = state.activeSong; if (!a?.trackUri) return;
  const s = { uri:a.trackUri, playing:!!a.isPlaying, pos:a.progressMs||0, at:Date.now() };
  if (Date.now() > quiet && moved(s)) send({ t:'music', ...s, title:a.title, artist:a.artist });
  last = s;
};
async function applyMusic(p) {
  if (!/^spotify:track:\w+$/.test(p.uri)) return;
  const pos = p.pos + (p.playing ? Math.min(10000, Math.max(0, Date.now() - p.at)) : 0);
  state.partnerSong = scrub({ title:p.title, artist:p.artist, source:'Spotify', trackUri:p.uri, progressMs:pos }); renderHome();
  if (!state.musicSynced) return;
  quiet = Date.now() + 4000;
  if (p.playing) { if (moved({ uri:p.uri, playing:true, pos })) await playSpotifyTrackAt(p.uri, pos); }
  else await fetch('https://api.spotify.com/v1/me/player/pause', { method:'PUT', headers:{ Authorization:'Bearer ' + localStorage.getItem('darling_spotify_token') } }).catch(() => {});
  last = { uri:p.uri, playing:p.playing, pos, at:Date.now() };
}
const _poll = startSpotifyPolling;
startSpotifyPolling = () => { _poll(); clearInterval(spotifyPollTimer); spotifyPollTimer = setInterval(() => fetchCurrentlyPlayingSpotify(), 2500); };

// Şifreler buluta gitmesin
const _sync = syncStateToCloud;
syncStateToCloud = s => _sync({ ...s, partnerLive:null, users:(s.users||[]).map(u => ({ ...u, password:'' })) });

// Eşleşme isteği: biri gönderir, diğeri onaylar; anahtar otomatik kurulur
const esc = v => scrub(String(v));
const myMail = async () => (await sb?.auth.getSession())?.data.session?.user.email.toLowerCase();
function setKey(k) {
  if (k) localStorage.setItem('darling_couple_key', k); else localStorage.removeItem('darling_couple_key');
  bridgeKey(); if (live) { sb.removeChannel(live); live = null; } if (k) join(); else state.partnerLive = null;
}
function adopt(mail, key) {
  const me = currentUser(); if (!me || (coupleKey() === key && me.partnerEmail === mail)) return;
  if (!state.users.some(u => u.email.toLowerCase() === mail)) state.users.push({ id:'p_' + Date.now(), name:esc(mail.split('@')[0]), email:mail, password:'', role:'user', status:'active', partnerEmail:me.email, startDate:me.startDate, myMood:'Çevrimiçi' });
  me.partnerEmail = mail; setKey(key); saveState(); renderSettings(); renderHome(); showToast('Eşleştiniz!', 'success');
}
async function checkPair() {
  const box = document.getElementById('pair-box'), bar = document.getElementById('pair-bar'); if (!box) return;
  const mail = await myMail().catch(() => null);
  if (!mail) { box.textContent = 'Eşleşmek için e-posta veya Google ile giriş yap.'; bar.hidden = true; return; }
  const { data, error } = await sb.from('couple_requests').select('*').order('created_at', { ascending:false });
  if (error) { box.textContent = 'Eşleşme sunucusu hazır değil (kurulum.sql çalıştırılmalı).'; return; }
  const ok = data.find(r => r.status === 'accepted');
  const inc = !ok && data.find(r => r.status === 'pending' && r.to_email === mail);
  const out = !ok && data.find(r => r.status === 'pending' && r.from_email === mail);
  bar.hidden = !inc;
  if (inc) {
    bar.innerHTML = `<div class="text-sm mb-2">${esc(inc.from_email)} seninle eşleşmek istiyor</div><div class="flex gap-2"><button id="p-no" class="btn-secondary flex-1 py-2 text-xs">Reddet</button><button id="p-yes" class="btn-primary flex-1 py-2 text-xs">Onayla</button></div>`;
    const answer = async status => { const r = await sb.from('couple_requests').update({ status }).eq('id', inc.id); if (r.error) showToast('İşlem başarısız.', 'error'); checkPair(); };
    bar.querySelector('#p-yes').onclick = () => answer('accepted'); bar.querySelector('#p-no').onclick = () => answer('rejected');
  }
  if (ok) adopt(ok.from_email === mail ? ok.to_email : ok.from_email, ok.couple_key);
  else if (hasKey()) { const me = currentUser(); if (me) me.partnerEmail = ''; setKey(null); saveState(); renderHome(); }
  const view = ok ? 'ok' + ok.id : out ? 'out' + out.id : 'new';
  if (box.dataset.view === view) return;
  box.dataset.view = view;
  if (ok || out) {
    box.innerHTML = `<p class="text-xs">${ok ? 'Eşleşildi: ' + esc(ok.from_email === mail ? ok.to_email : ok.from_email) : 'Onay bekleniyor: ' + esc(out.to_email)}</p><button class="btn-secondary w-full py-2 text-xs">${ok ? 'Eşleşmeyi bitir' : 'İsteği geri çek'}</button>`;
    box.querySelector('button').onclick = async () => { if (ok && !confirm('Eşleşme bitsin mi?')) return; await sb.from('couple_requests').delete().eq('id', (ok || out).id); checkPair(); };
  } else {
    box.innerHTML = `<input type="email" placeholder="Partnerinin e-postası" class="input-dark w-full px-3 py-2 text-sm"><button class="btn-primary w-full py-2 text-xs">Eşleşme isteği gönder</button>`;
    box.querySelector('button').onclick = async () => {
      const to = box.querySelector('input').value.trim().toLowerCase();
      if (!to.includes('@') || to === mail) return showToast('Partnerinin e-postasını yaz.', 'error');
      const r = await sb.from('couple_requests').insert({ from_email:mail, to_email:to, couple_key:crypto.randomUUID().replace(/-/g,'') });
      showToast(r.error ? 'İstek gönderilemedi.' : 'İstek gönderildi.', r.error ? 'error' : 'success'); checkPair();
    };
  }
}
document.addEventListener('DOMContentLoaded', () => {
  const card = document.getElementById('my-pair-code')?.closest('.glass-card'); if (!card) return;
  card.style.display = 'none';
  card.insertAdjacentHTML('afterend', '<div class="glass-card p-5 space-y-2"><div class="text-sm font-semibold">Partner eşleşmesi</div><div id="pair-box" class="space-y-2 text-xs"></div></div>');
  document.body.insertAdjacentHTML('beforeend', '<div id="pair-bar" hidden class="glass-card p-4" style="position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:9999"></div>');
  checkPair(); setInterval(() => { if (!document.hidden) checkPair(); }, 6000);
});

// Gerçek eşleşme: ikiniz de beğenirse
const likes = k => JSON.parse(localStorage.getItem(k) || '{}');
const keep = (k, i) => { const o = likes(k); o[i.id] = i; localStorage.setItem(k, JSON.stringify(o)); };
function likeItem(i) {
  keep('dl_mine', { id:i.id, title:i.title, tag:i.tag, category:i.category, year:i.year, image:i.image || '' });
  send({ t:'like', item:likes('dl_mine')[i.id] });
  return !!likes('dl_theirs')[i.id];
}
function theirLike(i) {
  i = scrub(i); keep('dl_theirs', i);
  if (likes('dl_mine')[i.id] && !state.matches.some(m => m.id === i.id)) { state.matches.unshift(i); saveState(); renderMatches(); showToast('Eşleştiniz: ' + i.title, 'success'); }
}
if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js');

// Onaylanan neon ana ekran düzeni (eski kartlar altında aynen durur)
let pStat = {};
function neo() {
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  const a = state.myLiveCoords, b = state.partnerLive;
  set('neo-km', a && b ? (L.latLng(a.lat,a.lng).distanceTo([b.lat,b.lng]) / 1000).toFixed(1) + ' km' : '–');
  set('neo-bat', pStat.bat != null ? '%' + pStat.bat : '–');
  set('neo-mood', pStat.mood || '–');
  const d = document.getElementById('days-together-badge')?.textContent.match(/\d+/); set('neo-day', d ? d[0] + ' gün' : '–');
  set('neo-song', (document.getElementById('now-playing-title')?.textContent || 'Parça seç') + ' · birlikte');
  const img = (state.nudges || []).find(n => /^(https:|data:image)/.test(n.imageUrl || ''))?.imageUrl;
  const box = document.getElementById('neo-photo'); if (box && img) { box.style.backgroundImage = `url("${img}")`; box.textContent = ''; }
}
const _home2 = renderHome; renderHome = () => { _home2(); neo(); };
const _nav = navigate; navigate = (...a) => { const r = _nav(...a); document.querySelectorAll('[data-tab]').forEach(b => b.toggleAttribute('data-on', b.dataset.tab === a[0])); return r; };
async function sendStat() {
  const bat = await navigator.getBattery?.().then(x => Math.round(x.level * 100)).catch(() => null);
  send({ t:'st', bat, mood:state.myMood || document.getElementById('my-mood-select')?.value });
}
setInterval(sendStat, 30000);

// Spotify: partnerden şarkı gelmediyse kendi çalanı göster; hata varsa nedenini söyle
const _home3 = renderHome;
renderHome = () => {
  _home3(); const a = state.activeSong, t = document.getElementById('now-playing-title');
  if (t && a?.title && !state.partnerSong?.title) { t.textContent = a.title; const r = document.getElementById('now-playing-artist'); if (r) r.textContent = a.artist; }
};
let warned = false;
const _fetch2 = fetchCurrentlyPlayingSpotify;
fetchCurrentlyPlayingSpotify = async () => {
  await _fetch2(); const token = localStorage.getItem('darling_spotify_token'); if (warned || !token || state.activeSong?.trackUri) return;
  const r = await fetch('https://api.spotify.com/v1/me/player/currently-playing', { headers:{ Authorization:'Bearer ' + token } }).catch(() => null);
  if (r && !r.ok && r.status !== 401) { warned = true; showToast(r.status === 403 ? 'Spotify izin vermiyor (403): hesabı Spotify panelinde User Management’a ekle, Premium gerekir.' : 'Spotify hatası: ' + r.status, 'error'); }
};

setInterval(bridgeKey, 5000); // widget anahtarı hep güncel kalsın
