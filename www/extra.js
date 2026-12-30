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
const _resh = reshuffleInfiniteDeck;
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
