// 1. tasarımın kutu, buton ve menü şekilleri: aynı elemanlar, yeni yerleşim
document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id), card = id => $(id)?.closest('.glass-card');
  const head = $('home-greeting')?.parentElement.parentElement; if (!head) return;
  head.classList.add('k-head'); head.insertAdjacentHTML('afterbegin', '<h1 class="k-title">Biz ikimiz</h1>');
  const partner = card('partner-mood-text'), music = card('now-playing-title'), touch = card('custom-nudge-input');
  partner?.classList.add('k-partner'); music?.classList.add('k-music'); touch?.classList.add('k-touch');
  if (music && touch) { music.after(touch); const h = touch.querySelector('h3'); if (h) { h.textContent = 'Bir dokunuş gönder'; h.nextElementSibling?.remove(); } }
  if (music) music.id = 'k-music';
  const nav = document.querySelector('.nav-btn-mob[data-tab="map"]')?.parentElement;
  if (nav) {
    nav.classList.add('k-nav'); nav.style.gridTemplateColumns = 'repeat(5,1fr)';
    const home = nav.querySelector('[data-tab="home"]'); home.lastChild.textContent = ' Biz';
    const b = document.createElement('button'); b.className = home.className.replace('active', ''); b.innerHTML = '<span style="font-size:16px;line-height:16px">♫</span>Müzik';
    b.onclick = () => { navigate('home'); $('k-music')?.scrollIntoView({ behavior:'smooth', block:'start' }); };
    nav.querySelector('[data-tab="map"]').after(b);
  }
  const mark = () => nav?.querySelectorAll('[data-tab]').forEach(x => x.toggleAttribute('data-on', !$('view-' + x.dataset.tab)?.classList.contains('hidden')));
  setInterval(mark, 300); mark();
});

// Sade ana ekran, ayrı müzik, profil resmi, ayarlarda görünüm, tek "bölge" seçeneği
document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id), home = $('view-home'), main = home?.parentElement; if (!main) return;
  // Müzik kendi ekranında
  const music = $('k-music'), view = document.createElement('div'); view.id = 'view-music'; view.className = 'app-view hidden';
  view.innerHTML = '<h1 class="k-title">Müzik</h1>'; if (music) view.append(music); main.append(view);
  const tab = [...document.querySelectorAll('.k-nav button')].find(b => b.textContent.includes('Müzik'));
  if (tab) { tab.dataset.tab = 'music'; tab.onclick = () => navigate('music'); }
  // Ana ekran: partner + dokunuş; gerisi "Daha fazla" altında
  const partner = home.querySelector('.k-partner'), touch = home.querySelector('.k-touch');
  home.querySelectorAll('.glass-card').forEach(c => { if (c !== partner && c !== touch && !c.contains(touch) && !c.closest('.k-touch')) c.classList.add('k-extra'); });
  if (touch) {
    $('my-mood-select')?.classList.add('k-extra'); $('silent-toggle-btn')?.parentElement.classList.add('k-extra');
    const grid = touch.querySelector('.grid'); for (let e = grid?.nextElementSibling; e; e = e.nextElementSibling) e.classList.add('k-extra');
  }
  // Müzik & Konum aynı ekranda; hiçbir kart gizlenmez
  home.classList.add('k-open');
  view.querySelector('h1').textContent = 'Müzik & Konum';
  const loc = [...home.querySelectorAll('.glass-card')].find(c => c.textContent.includes('Canlı Konum Paylaşımı'));
  if (loc) view.append(loc);
  if (tab) tab.innerHTML = '<span style="font-size:16px;line-height:16px">♫</span>Müzik&amp;Konum';
  // Ayarlar: görünüm ve profil resmi
  const settings = $('view-settings');
  settings?.insertAdjacentHTML('afterbegin', '<div class="glass-card p-5"><div class="text-sm font-semibold">Profil resmi</div><div class="k-row"><span class="k-av" data-av="dl_avatar"></span><label class="btn-primary k-pick">Resim seç<input id="k-file" type="file" accept="image/*" hidden></label></div></div><div id="k-view" class="glass-card p-5"><div class="text-sm font-semibold">Harita boyu ve neon</div></div>');
  ['nx-h','nx-g'].forEach(id => { const l = $(id)?.closest('label'); if (l) $('k-view')?.append(l); });
  // Üst alan yok: ayarlar alt menüde, çıkış ayarlarda
  const nav = document.querySelector('.k-nav');
  if (nav) {
    const b = document.createElement('button'); b.className = nav.querySelector('[data-tab="wheel"]').className; b.dataset.tab = 'settings';
    b.innerHTML = '<span style="font-size:16px;line-height:16px">⚙</span>Ayarlar'; b.onclick = () => navigate('settings'); nav.append(b);
  }
  settings?.insertAdjacentHTML('beforeend', '<button id="k-out" class="btn-secondary w-full py-3 text-sm">Çıkış yap</button>');
  if ($('k-out')) $('k-out').onclick = () => logout();
  // Giriş / kayıt ekranı
  let auth = document.querySelector('[onclick*="switchAuthTab"]')?.closest('.glass-card')?.parentElement;
  if (auth) {
    [...auth.children].forEach(c => { if (!c.classList.contains('glass-card') && !c.querySelector('input,button')) c.style.display = 'none'; });
    auth.querySelector('.glass-card').insertAdjacentHTML('beforebegin', '<div class="k-auth-head"><h1>Biz ikimiz</h1><p>İkinize özel alan</p></div>');
    (auth.closest('body > div') || auth).classList.add('k-auth');
  }
  // Eski başlık (gizli)
  const brand = document.querySelector('#app-shell header > *:first-child');
  if (brand) brand.innerHTML = '<span class="k-av" data-av="dl_avatar"></span><span class="k-brand">Darling</span>';
  partner?.querySelector('svg,[data-lucide]')?.parentElement.setAttribute('data-av', 'dl_pavatar');
  $('k-file') && ($('k-file').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const img = new Image(); img.onload = () => {
      const c = document.createElement('canvas'), m = Math.min(img.width, img.height); c.width = c.height = 160;
      c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 160, 160);
      localStorage.setItem('dl_avatar', c.toDataURL('image/jpeg', .7)); paint(); sendAvatar(); showToast('Profil resmi kaydedildi.', 'success'); URL.revokeObjectURL(img.src);
    }; img.src = URL.createObjectURL(f);
  });
  // Tek "bölge" seçeneği: konuma göre hangi bölge olduğu bulunur
  const sel = $('settings-scope'), keys = sel ? Object.keys(TR_GEO_REGIONS) : [];
  const regionOpt = document.createElement('option');
  const region = () => {
    const c = state.myLiveCoords; let city = state.city;
    if (c) city = Object.entries(TR_REGIONS).sort((a, b) => Math.hypot(a[1].coords[0]-c.lat, a[1].coords[1]-c.lng) - Math.hypot(b[1].coords[0]-c.lat, b[1].coords[1]-c.lng))[0][0];
    return keys.find(k => TR_GEO_REGIONS[k].includes(city)) || 'marmara';
  };
  if (sel) {
    [...sel.options].forEach(o => { if (keys.includes(o.value)) o.remove(); });
    sel.insertBefore(regionOpt, sel.querySelector('[value="turkey"]'));
  }
  function paint() {
    document.querySelectorAll('[data-av]').forEach(e => { const u = localStorage.getItem(e.dataset.av); if (u && e.dataset.u !== u) { e.dataset.u = u; e.style.background = `center/cover url(${u})`; e.textContent = ''; } });
    if (sel && document.activeElement !== sel) {
      const r = region(); regionOpt.value = r; regionOpt.textContent = 'Bölge Sınırları İçinde (' + SCOPE_LABELS[r].replace(' Bölgesi', '') + ')';
      if (keys.includes(state.scope)) sel.value = r;
    }
  }
  setInterval(paint, 2000); paint();
});
function sendAvatar() { const img = localStorage.getItem('dl_avatar'); if (img) send({ t:'av', img }); }
