// Takma adlar, sohbet balonları, konum kartı, tekrarsız öneri ve geri alma
const L$ = k => localStorage.getItem(k) || '';
const realMe = () => currentUser()?.name || '';
const nickMe = () => L$('dl_nick_me') || realMe() || 'Ben';
const nickP = () => L$('dl_nick_p') || L$('dl_nick_theirs') || (state.users || []).find(u => u.email === currentUser()?.partnerEmail)?.name || 'Sevgilim';
const mine = s => [realMe(), L$('dl_nick_me'), 'Ben'].filter(Boolean).some(n => s === n || s.startsWith(n + ':') || s.startsWith(n + ' '));
function chat() {
  let theirReal = '';
  document.querySelectorAll('.k-touch div.rounded-xl').forEach(b => {
    const t = b.querySelector('.text-xs'); if (!t || b.querySelector('input,button')) return;
    const own = mine(t.textContent.trim()); b.classList.add('k-msg', own ? 'k-me' : 'k-them');
    const who = t.textContent.trim().split(/:| fotoğraf | çizim /)[0]; if (!own) theirReal = who;
    const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT), n = walk.nextNode(), a = own ? nickMe() : nickP();
    if (n && n.nodeValue.startsWith(who)) n.nodeValue = a + n.nodeValue.slice(who.length);
  });
  const set = (id, v) => { const e = document.getElementById(id); if (e && e.textContent !== v) e.textContent = v; };
  const p = state.partnerLive, m = state.myLiveCoords, st = JSON.parse(L$('dl_pstat') || '{}');
  set('k-km', m && p ? (L.latLng(m.lat, m.lng).distanceTo([p.lat, p.lng]) / 1000).toFixed(1) + ' km' : '–');
  set('k-bat', st.bat != null ? '%' + st.bat : '–');
  set('k-loc', p ? new Date(p.at).toLocaleTimeString('tr-TR', { hour:'2-digit', minute:'2-digit' }) : 'yok');
  set('k-who', nickP());
  const name = document.querySelector('.k-partner [id*="name"]') || document.getElementById('partner-mood-text')?.previousElementSibling;
  if (name && currentUser()?.partnerEmail) name.textContent = nickP();
  try {
    const map = {}; if (realMe()) map[realMe()] = nickMe(); if (theirReal) map[theirReal] = nickP();
    window.DarlingLocation?.setNames(nickMe(), JSON.stringify(map));
  } catch (e) {}
}
const _home9 = renderHome; renderHome = () => { _home9(); chat(); };

let meMarker = null;
const _mk = renderLiveLocMarker;
renderLiveLocMarker = () => {
  _mk(); if (!mapInstance) return;
  if (meMarker) mapInstance.removeLayer(meMarker); meMarker = null;
  const add = (c, color, label) => L.circleMarker([c.lat, c.lng], { radius:10, color:'#fff', weight:3, fillColor:color, fillOpacity:1 }).bindTooltip(label, { permanent:true, direction:'top' });
  const g = L.layerGroup(); const m = state.myLiveCoords, p = state.partnerLive;
  if (m) add(m, '#CCFF00', scrub(nickMe())).addTo(g); if (p) add(p, '#9B5CFF', scrub(nickP())).addTo(g);
  meMarker = g.addTo(mapInstance);
};

// Aynı öneri tekrar gelmesin + sola kaydırılanı geri al
const hist = () => JSON.parse(L$('dl_hist') || '[]');
const unseen = i => !seenMediaIds.has(String(i.id));
const _resh = reshuffleInfiniteDeck; const _resh_base = reshuffleInfiniteDeck;
reshuffleInfiniteDeck = () => {
  _resh();
  const fresh = currentDeck.filter(unseen);
  // Her şey görüldüyse en eski görülenlerden devam et
  const order = [...seenMediaIds], old = currentDeck.filter(i => !unseen(i)).sort((a, b) => order.indexOf(String(a.id)) - order.indexOf(String(b.id)));
  currentDeck = fresh.length >= 2 ? fresh : [...fresh, ...old]; renderSwipeDeck();
};
const _swipe = triggerSwipe;
triggerSwipe = dir => {
  const item = currentDeck[0];
  if (dir === 'left' && item) localStorage.setItem('dl_hist', JSON.stringify([...hist(), item].slice(-100)));
  _swipe(dir);
};
function undoSwipe() {
  const h = hist(), item = h.pop(); if (!item) return showToast('Geri alınacak bir şey yok.', 'error');
  localStorage.setItem('dl_hist', JSON.stringify(h));
  seenMediaIds.delete(String(item.id)); localStorage.setItem(SEEN_MEDIA_KEY, JSON.stringify([...seenMediaIds]));
  currentDeck.unshift(item); renderSwipeDeck();
}

document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  document.querySelector('.k-partner')?.insertAdjacentHTML('afterend', '<div class="glass-card k-info"><small id="k-who"></small><div><span>Mesafe<b id="k-km">–</b></span><span>Pili<b id="k-bat">–</b></span><span>Son konum<b id="k-loc">yok</b></span></div></div>');
  $('swipe-deck-container')?.insertAdjacentHTML('afterend', '<button id="k-undo" class="btn-secondary w-full py-3 text-sm">↶ Geri al</button>');
  if ($('k-undo')) $('k-undo').onclick = undoSwipe;
  const colors = [['--me','Benim balonum','#ccff00'], ['--me-t','Benim yazım','#05060a'], ['--them','Onun balonu','#35207f'], ['--them-t','Onun yazısı','#ffffff']];
  $('view-settings')?.insertAdjacentHTML('afterbegin', '<div class="glass-card p-5 space-y-2"><div class="text-sm font-semibold">Takma adlar</div><input id="k-n1" class="input-dark w-full px-3 py-2 text-sm" maxlength="20" placeholder="Senin takma adın"><input id="k-n2" class="input-dark w-full px-3 py-2 text-sm" maxlength="20" placeholder="Partnerinin takma adı"></div><div class="glass-card p-5 space-y-2"><div class="text-sm font-semibold">Sohbet renkleri</div>' + colors.map(c => `<label class="k-col">${c[1]}<input type="color" data-v="${c[0]}" value="${L$('dl' + c[0]) || c[2]}"></label>`).join('') + '</div>');
  colors.forEach(c => document.documentElement.style.setProperty(c[0], L$('dl' + c[0]) || c[2]));
  document.querySelectorAll('[data-v]').forEach(i => i.oninput = () => { localStorage.setItem('dl' + i.dataset.v, i.value); document.documentElement.style.setProperty(i.dataset.v, i.value); });
  [['k-n1','dl_nick_me'], ['k-n2','dl_nick_p']].forEach(([id, key]) => {
    const i = $(id); if (!i) return; i.value = L$(key);
    i.onchange = () => { localStorage.setItem(key, scrub(i.value.trim())); if (key === 'dl_nick_me') send({ t:'nick', name:L$(key) }); renderHome(); };
  });
  setInterval(chat, 3000);
});

// Bir kez gösterilen öneri bir daha gelmez (liste konumu da saklanır)
(() => {
  JSON.parse(L$(SEEN_MEDIA_KEY) || '[]').forEach(k => seenMediaIds.add(k));
  Object.assign(infiniteCursor, JSON.parse(L$('dl_cursor') || '{}'), { loading:false });
  const keys = i => [String(i.id), 't:' + String(i.title || '').toLowerCase()];
  const isNew = i => i.category === 'yemek' || keys(i).every(k => !seenMediaIds.has(k));
  const see = i => { if (i.category === 'yemek') return; keys(i).forEach(k => seenMediaIds.add(k)); localStorage.setItem(SEEN_MEDIA_KEY, JSON.stringify([...seenMediaIds].slice(-20000))); };
  markMediaSeen = () => {};
  const draw = renderSwipeDeck; let tries = 0;
  renderSwipeDeck = () => {
    if (currentDeck.length >= 2) { tries = 0; draw(); see(currentDeck[0]); return; }
    const box = document.getElementById('swipe-deck-container');
    if (box) box.innerHTML = '<div class="glass-card p-6 text-sm text-center">' + (tries < 8 ? 'Yeni öneriler aranıyor…' : 'Şimdilik yeni öneri yok. İnternetini kontrol edip daha sonra tekrar dene.') + '</div>';
    if (tries++ < 8) setTimeout(async () => { await ensureInfiniteDeck(true); currentDeck = currentDeck.filter(isNew); localStorage.setItem('dl_cursor', JSON.stringify(infiniteCursor)); renderSwipeDeck(); }, 900);
  };
  reshuffleInfiniteDeck = () => {
    _resh_base(); tries = 0; currentDeck = currentDeck.filter(isNew); renderSwipeDeck();
  };
  setInterval(() => localStorage.setItem('dl_cursor', JSON.stringify(infiniteCursor)), 4000);
  undoSwipe = () => {
    const h = hist(), item = h.pop(); if (!item) return showToast('Geri alınacak bir şey yok.', 'error');
    localStorage.setItem('dl_hist', JSON.stringify(h));
    if (currentDeck[0]?.id !== item.id) currentDeck.unshift(item);
    if (currentDeck.length >= 2) draw(); else { currentDeck.push(item); draw(); currentDeck.pop(); }
  };
})();

// Konum sunucuda saklanır: partnerin uygulaması kapalıyken de mesafe görünür
const locApi = (query, opt = {}) => fetch(SUPABASE_URL + '/rest/v1/couple_locations' + query, { ...opt, headers:{ apikey:SUPABASE_PUBLISHABLE_KEY, 'x-couple-key':coupleKey(), 'Content-Type':'application/json', Prefer:'resolution=merge-duplicates' } }).catch(() => null);
async function syncLocation() {
  const me = currentUser()?.email; if (!me || !hasKey() || document.hidden) return;
  const m = state.myLiveCoords;
  if (state.locationSharing && m) await locApi('?on_conflict=couple_key,sender', { method:'POST', body:JSON.stringify({ couple_key:coupleKey(), sender:me, lat:m.lat, lng:m.lng, at:new Date().toISOString() }) });
  else await locApi('?sender=eq.' + encodeURIComponent(me), { method:'DELETE' });
  const r = await locApi('?select=lat,lng,at&sender=neq.' + encodeURIComponent(me) + '&order=at.desc&limit=1'); if (!r?.ok) return;
  const p = (await r.json())[0];
  state.partnerLive = p ? { lat:p.lat, lng:p.lng, at:Date.parse(p.at) } : null; saveState(); renderHome(); if (mapInstance) renderLiveLocMarker();
}
function distanceText() {
  const e = document.getElementById('k-dist'); if (!e) return;
  const a = state.myLiveCoords, b = state.partnerLive;
  e.textContent = !state.locationSharing ? 'Mesafe için dokun: konumunu aç' : !a ? 'Konumun alınıyor…' : !b ? 'Partnerinin konumu bekleniyor' : nickP() + ' ile aranızda ' + (L.latLng(a.lat, a.lng).distanceTo([b.lat, b.lng]) / 1000).toFixed(1) + ' km';
}
document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('.k-info')?.insertAdjacentHTML('afterbegin', '<button id="k-dist" style="width:100%;text-align:left;font-size:20px;font-weight:700;margin-bottom:8px"></button>');
  const b = document.getElementById('k-dist'); if (b) b.onclick = () => { if (!state.locationSharing) toggleLocationSharing(); };
  setInterval(distanceText, 1000); setInterval(syncLocation, 15000); setTimeout(syncLocation, 3000);
});

// Anlık fotoğraf, mesaj silme, gerçek çevrimiçi durumu, Spotify'ı uyandırma
let seenAt = +L$('dl_seen') || 0, online = false, woke = '';
function onExtra(p) {
  if (p.t === 'on' || p.t === 'off') { online = p.t === 'on'; seenAt = Date.now(); localStorage.setItem('dl_seen', seenAt); }
  if (p.t === 'del') { state.nudges = state.nudges.filter(n => !(n.text === p.text && (n.imageUrl || '') === p.img)); saveState(); renderHome(); }
}
const ping = () => send({ t: document.hidden ? 'off' : 'on' });
async function removeMsg(n) {
  if (!confirm('Bu mesaj iki taraftan da silinsin mi?')) return;
  const at = n.createdAt || Number(String(n.id).slice(1)) || Date.now(), iso = d => new Date(d).toISOString();
  const q = String(n.id).startsWith('sb_') ? 'id=eq.' + String(n.id).slice(3)
    : 'text=eq.' + encodeURIComponent(n.imageUrl ? '[FOTO] ' + n.imageUrl : n.text) + '&created_at=gte.' + iso(at - 90000) + '&created_at=lte.' + iso(at + 90000);
  const r = await fetch(SUPABASE_URL + '/rest/v1/nudges?' + q, { method:'DELETE', headers:{ apikey:SUPABASE_PUBLISHABLE_KEY, 'x-couple-key':coupleKey() } }).catch(() => null);
  if (!r?.ok) return showToast('Silinemedi, internetini kontrol et.', 'error');
  send({ t:'del', text:n.text, img:n.imageUrl || '' });
  state.nudges = state.nudges.filter(x => x !== n); saveState(); renderHome();
}
function delButtons() {
  const used = new Set();
  document.querySelectorAll('.k-msg').forEach(b => {
    const src = b.querySelector('img')?.getAttribute('src');
    const n = (state.nudges || []).find(x => !used.has(x) && (src ? x.imageUrl === src : x.text && b.textContent.includes(x.text)));
    if (!n) return; used.add(n); if (b.querySelector('.k-del')) return;
    const x = document.createElement('span'); x.className = 'k-del'; x.textContent = '✕'; x.style.cssText = 'padding:4px 6px;opacity:.6;cursor:pointer';
    x.onclick = e => { e.stopPropagation(); removeMsg(n); }; b.append(x);
  });
}
const _home10 = renderHome; renderHome = () => { _home10(); delButtons(); };
const _music = applyMusic;
applyMusic = async p => {
  await _music(p); if (!state.musicSynced || !p.playing || !/^spotify:track:\w+$/.test(p.uri)) return;
  const auth = { Authorization:'Bearer ' + localStorage.getItem('darling_spotify_token') };
  const d = await fetch('https://api.spotify.com/v1/me/player/devices', { headers:auth }).then(r => r.json()).catch(() => null);
  if (!d?.devices || d.devices.some(x => x.is_active)) return;
  if (d.devices[0]) { await fetch('https://api.spotify.com/v1/me/player', { method:'PUT', headers:auth, body:JSON.stringify({ device_ids:[d.devices[0].id] }) }); setTimeout(() => playSpotifyTrackAt(p.uri, p.pos + Date.now() - p.at), 800); }
  else if (woke !== p.uri) { woke = p.uri; location.href = p.uri; }
};
document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('.k-info')?.insertAdjacentHTML('afterend', '<label class="btn-primary" style="display:block;text-align:center;padding:18px;border-radius:40px;font-weight:800;font-size:16px">📷 Anlık fotoğraf çek<input id="k-cam" type="file" accept="image/*" capture="environment" hidden></label>');
  const c = document.getElementById('k-cam'); if (c) c.onchange = e => { handleWidgetPhotoUpload(e); };
  document.addEventListener('visibilitychange', ping); setInterval(ping, 15000); setTimeout(ping, 2000);
  setInterval(() => {
    delButtons();
    const e = document.getElementById('partner-mood-text'); if (!e || !currentUser()?.partnerEmail) return;
    const mood = JSON.parse(L$('dl_pstat') || '{}').mood;
    const s = (online && Date.now() - seenAt < 40000 ? '🟢 Çevrimiçi' : seenAt ? 'Son görülme ' + new Date(seenAt).toLocaleTimeString('tr-TR', { hour:'2-digit', minute:'2-digit' }) : 'Çevrimdışı') + (mood ? ' • ' + mood : '');
    if (e.textContent !== s) e.textContent = s;
  }, 1000);
});

// Gönderen adı bilinmeyen eski widget mesajlarında "Darling" yazma
const _home11 = renderHome;
renderHome = () => {
  _home11();
  document.querySelectorAll('.k-msg .text-xs').forEach(t => {
    const n = document.createTreeWalker(t, NodeFilter.SHOW_TEXT).nextNode();
    if (n) n.nodeValue = n.nodeValue.replace(/^(Darling|Sevgilim)( \(Sessiz\))?(?=:)/, m => n.nodeValue.startsWith('Darling') ? 'Widget' : m);
  });
};

// Mesajlarda tam tarih ve saat
function fullDates() {
  const used = new Set();
  document.querySelectorAll('.k-msg').forEach(b => {
    const src = b.querySelector('img')?.getAttribute('src');
    const n = (state.nudges || []).find(x => !used.has(x) && (src ? x.imageUrl === src : x.text && b.textContent.includes(x.text)));
    if (!n) return; used.add(n);
    const at = n.createdAt || Number(String(n.id).slice(1)); if (!at || b.querySelector('.k-date')) return;
    const d = new Date(at); if (isNaN(d)) return;
    [...b.querySelectorAll('*')].filter(e => !e.children.length && /^\d{2}:\d{2}$/.test(e.textContent.trim())).forEach(e => e.remove());
    const s = document.createElement('small'); s.className = 'k-date'; s.style.cssText = 'display:block;width:100%;font-size:10px;opacity:.65';
    s.textContent = d.toLocaleString('tr-TR', { day:'numeric', month:'long', year:'numeric', weekday:'short', hour:'2-digit', minute:'2-digit' });
    b.style.flexWrap = 'wrap'; b.append(s);
  });
}
setInterval(fullDates, 1000);
