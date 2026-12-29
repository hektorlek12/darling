// Onaylanan taslak ekranları = uygulamanın arayüzü
document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id), txt = id => $(id)?.textContent.trim();
  const root = document.createElement('div'); root.id = 'nx'; root.hidden = true;
  const back = document.createElement('button'); back.id = 'nx-back'; back.textContent = '‹ Geri'; back.hidden = true;
  document.body.append(root, back);
  const rest = document.querySelector('#view-home > div[hidden]'); if (rest) rest.hidden = false;
  let cur = 'biz', away = false;
  const old = (view, then) => { away = true; root.hidden = true; back.hidden = false; navigate(view); then?.(); };
  back.onclick = () => { away = false; back.hidden = true; show(cur); };
  const nudge = t => { const i = $('custom-nudge-input'); i.value = t; i.form.requestSubmit(); };
  const song = () => txt('now-playing-title') || 'Parça seç';
  const partner = () => (currentUser()?.partnerEmail || '').split('@')[0] || 'Sevgilim';
  const km = () => { const a = state.myLiveCoords, b = state.partnerLive; return a && b ? (L.latLng(a.lat,a.lng).distanceTo([b.lat,b.lng]) / 1000).toFixed(1) + ' km' : '– km'; };
  const days = () => (txt('days-together-badge')?.match(/\d+/)?.[0] || '0') + ' gün';
  const card = () => typeof currentDeck !== 'undefined' ? currentDeck[0] : null;
  const last = () => (state.nudges || [])[0];
  const DATA = {
    '247 gündür birlikte':() => days().replace(' gün','') + ' gündür birlikte',
    'Çevrimiçi · pil %64 · 2,4 km':() => 'Pil ' + (pStat.bat != null ? '%' + pStat.bat : '–') + ' · ' + km(),
    'Senkron · fark 0,3 sn':() => state.musicSynced ? 'Senkron açık' : 'Senkron kapalı',
    'Sevgilim · az önce · İletildi, görüldü':() => last()?.sender || 'Henüz mesaj yok', 'Akşam kahve içelim mi?':() => last()?.text || 'İlk dokunuşu sen gönder',
    'İkiniz de bağlı':() => state.musicSynced ? 'Senkron açık' : 'Senkron kapalı · dokun',
    '2,4 km':km, '%64':() => pStat.bat != null ? '%' + pStat.bat : '–', '247 gün':days, 'Mutlu':() => pStat.mood || '–',
    'Şarkı adı · birlikte':() => song() + ' · birlikte', 'Şarkı adı':song, 'Sanatçı':() => txt('now-playing-artist') || '',
    'Sevgilim':partner, 'Sevgilim · Serdivan':partner, '±8 m · 20 sn önce':() => state.partnerLive ? km() + ' · ' + Math.round((Date.now() - state.partnerLive.at) / 1000) + ' sn önce' : 'Konum bekleniyor',
    'Film adı':() => card()?.title || 'Kartlar bitti', 'Aşk kuponu: Kahvaltı benden':() => state.coupons?.[0]?.title ? 'Aşk kuponu: ' + state.coupons[0].title : 'Henüz kupon yok',
    '14 Şubat’ta açılacak':() => (state.capsules?.length || 0) + ' kapsül', 'Konum paylaşımı: Açık':() => 'Konum paylaşımı: ' + (state.locationSharing ? 'Açık' : 'Kapalı'),
    'Spotify: Bağlı':() => 'Spotify: ' + (localStorage.getItem('darling_spotify_token') ? 'Bağlı' : 'Bağla')
  };
  const ACT = {
    'Kalp atışı':() => nudge('❤️ Kalp atışı'), 'Özledim':() => nudge('Seni özledim'), 'Sarıl':() => nudge('🤗 Sarıldım'), 'Mesaj yaz':() => { const t = prompt('Mesajın'); if (t) nudge(t); },
    'Fotoğraf':() => $('widget-photo-input').click(), 'Çizim':() => old('home', () => document.querySelector('#view-home canvas')?.scrollIntoView({ block:'center' })),
    'Kalp gönder':() => nudge('❤️ Kalp atışı'), 'Yaz':() => { const t = prompt('Mesajın'); if (t) nudge(t); },
    'Biz':() => show('biz'), 'Harita':() => show('harita'), 'Müzik':() => show('muzik'), 'Anılar':() => show(cur === 'harita' ? 'anilar' : 'anilar'), 'Keşfet':() => show('kesfet'),
    'İkimiz':() => { const p = [state.myLiveCoords, state.partnerLive].filter(Boolean).map(c => [c.lat,c.lng]); if (p.length) mapInstance.fitBounds(p, { padding:[60,60], maxZoom:15 }); },
    'Mekânlar':() => old('map', () => $('btn-discover-places')?.click()),
    'Yol tarifi':() => { const p = state.partnerLive; p ? window.open(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`, '_blank') : showToast('Partner konumu henüz gelmedi.', 'error'); },
    'Önceki':() => sp('previous','POST'), 'Sonraki':() => sp('next','POST'), 'Duraklat':() => sp(state.activeSong?.isPlaying ? 'pause' : 'play','PUT'),
    'Sıraya ekle':() => openEditSongModal(), 'Bunu ona ithaf et':() => nudge('🎵 Bu şarkı senin için: ' + song()),
    'Galeri':() => openAddMemoryModal(), 'Kapsüller':() => old('map', () => switchMapSubtab('capsule')), 'Notlar':() => old('coupons'), 'Kullan':() => old('coupons'),
    'Film':() => old('wheel'), 'Dizi':() => old('wheel'), 'Çark':() => old('wheel', () => switchWheelSubtab('wheel')),
    'Geç':() => triggerSwipe('left'), 'Beğen':() => triggerSwipe('right'), 'Eşleş':() => old('settings'), 'Tüm ayarlar':() => old('settings')
  };
  let binds = [];
  function show(name) {
    cur = name; const map = $('memories-map'), home = $('nx-home-of-map');
    if (home && map) home.after(map);
    const neon = +(localStorage.getItem('nx_neon') ?? 1); root.dataset.neon = neon;
    root.innerHTML = SCREENS[name];
    if (name === 'profil') { const b = document.createElement('button'); b.className = 'nx-neon'; b.textContent = 'Neon: ' + ['Kapalı','Az','Parlak'][neon]; b.onclick = () => { localStorage.setItem('nx_neon', (neon + 1) % 3); show(name); }; root.firstElementChild.lastElementChild.before(b); } root.hidden = false; binds = [];
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { const n = walk.currentNode, f = DATA[n.textContent.trim()]; if (f) binds.push([n, f]); }
    root.querySelectorAll('button').forEach(b => { const a = ACT[b.textContent.trim()]; if (a) b.onclick = a; });
    if (name === 'muzik') { const r = [...root.querySelectorAll('div')].find(e => e.textContent === 'Duraklatma ve ileri sarma da eşitlenir'); if (r) r.parentElement.parentElement.parentElement.onclick = () => { state.musicSynced = !state.musicSynced; localStorage.setItem('dl_sync', state.musicSynced ? 'on' : 'off'); saveState(); refresh(); };
      if (!localStorage.getItem('darling_spotify_token')) { const b = document.createElement('button'); b.className = 'nx-neon'; b.textContent = 'Spotify’ı bağla'; b.onclick = () => $('spotify-connect-btn').click(); root.firstElementChild.lastElementChild.before(b); } }
    if (name === 'biz' || name === 'profil') root.firstElementChild.insertAdjacentHTML('afterbegin', `<button id="nx-gear">${name === 'biz' ? '⚙' : '‹'}</button>`);
    if ($('nx-gear')) $('nx-gear').onclick = () => show(name === 'biz' ? 'profil' : 'biz');
    if (name === 'harita') mountMap();
    refresh();
  }
  function mountMap() {
    navigate('map'); const map = $('memories-map'); if (!map) return;
    if (!$('nx-home-of-map')) map.insertAdjacentHTML('beforebegin', '<i id="nx-home-of-map" hidden></i>');
    $('nx-map').append(map);
    $('nx-map').insertAdjacentHTML('afterend', '<label class="nx-r">Yükseklik<input id="nx-h" type="range" min="220" max="520"></label><label class="nx-r">Parlaklık<input id="nx-g" type="range" min="40" max="160"></label>');
    const apply = () => {
      const h = $('nx-h').value, g = $('nx-g').value; localStorage.setItem('nx_h', h); localStorage.setItem('nx_g', g);
      map.style.setProperty('height', h + 'px', 'important'); map.style.setProperty('min-height', '0', 'important'); map.style.setProperty('--glow', g / 100); mapInstance?.invalidateSize();
    };
    $('nx-h').value = localStorage.getItem('nx_h') || 340; $('nx-g').value = localStorage.getItem('nx_g') || 90;
    $('nx-h').oninput = $('nx-g').oninput = apply; setTimeout(() => { apply(); const c = state.myLiveCoords || state.partnerLive; mapInstance?.setView(c ? [c.lat, c.lng] : mapInstance.getCenter(), c ? 16 : 15); }, 250);
  }
  function refresh() {
    binds.forEach(([n, f]) => { const v = String(f()); if (n.textContent !== v) n.textContent = v; });
    const slot = root.querySelector('[data-picture-slot]'); if (!slot) return;
    const imgs = [...(state.nudges || []).map(n => n.imageUrl), ...(state.memories || []).map(m => m.image)].filter(u => /^(https:|data:image)[^"]*$/.test(u || ''));
    const img = cur === 'kesfet' ? card()?.image : imgs[0];
    root.querySelectorAll('[data-picture-slot]').forEach((e, i) => { const u = cur === 'anilar' ? imgs[i] : img; if (u) { e.style.background = `center/cover url("${u}")`; e.textContent = ''; } });
  }
  setInterval(() => {
    if (!currentUser()) { root.hidden = true; back.hidden = true; away = false; return; }
    if (root.hidden && !away) show(cur); else if (!away) refresh();
  }, 800);
});
