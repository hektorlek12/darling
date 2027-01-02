// KVKK onayı, hesap silme, arka plan anahtarı
document.addEventListener('DOMContentLoaded', () => {
  const link = '<a href="gizlilik.html" style="text-decoration:underline">Aydınlatma metni</a>';
  const card = document.querySelector('[onclick*="switchAuthTab"]')?.closest('.glass-card');
  if (card && !localStorage.getItem('dl_kvkk')) {
    card.insertAdjacentHTML('beforeend', '<label style="display:flex;gap:8px;font-size:12px;margin-top:12px"><input type="checkbox" id="kv"><span>' + link + '’ni okudum; konum dahil verilerimin işlenmesine ve yurt dışındaki sağlayıcılarda saklanmasına açık rıza veriyorum.</span></label>');
    const guard = e => {
      const box = document.getElementById('kv');
      if (e.type === 'click' && !e.target.closest('button[type="submit"], [onclick*="Google"], [onclick*="google"]')) return;
      if (box.checked) return localStorage.setItem('dl_kvkk', new Date().toISOString());
      e.preventDefault(); e.stopImmediatePropagation(); showToast('Devam etmek için onay kutusunu işaretle.', 'error');
    };
    window.addEventListener('submit', e => { if (card.contains(e.target)) guard(e); }, true);
    window.addEventListener('click', e => { if (card.contains(e.target)) guard(e); }, true);
  }
  const s = document.getElementById('view-settings'); if (!s) return;
  const bg = window.DarlingLocation?.setBackground;
  s.insertAdjacentHTML('beforeend', '<div class="glass-card p-5 space-y-2 text-sm">' + (bg ? '<label style="display:flex;justify-content:space-between;gap:10px"><span>Uygulama kapalıyken bildirim ve konum paylaşımı</span><input type="checkbox" id="bg"></label>' : '') + '<div>' + link + '</div><button id="acc-del" class="btn-secondary w-full py-3">Hesabımı sil</button></div>');
  const set = on => { try { window.DarlingLocation.setBackground(currentUser()?.email || '', on); } catch (e) {} };
  const c = document.getElementById('bg');
  if (c) {
    c.checked = localStorage.getItem('dl_bg') === '1';
    c.onchange = () => {
      if (c.checked && !state.locationSharing) { c.checked = false; return showToast('Önce konum paylaşımını aç.', 'error'); }
      localStorage.setItem('dl_bg', c.checked ? '1' : '0'); set(c.checked);
    };
    setTimeout(() => { if (c.checked && currentUser() && state.locationSharing) set(true); }, 4000);
  }
  document.getElementById('acc-del').onclick = async () => {
    if (!confirm('Hesabın, mesajların, konumun ve eşleşmen kalıcı olarak silinecek. Emin misin?')) return;
    if (bg) set(false);
    const { error } = await sb.rpc('delete_my_account');
    if (error) return showToast('Silinemedi: ' + error.message, 'error');
    await sb.auth.signOut().catch(() => {}); localStorage.clear(); location.reload();
  };
});
