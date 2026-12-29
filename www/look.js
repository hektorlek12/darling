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
