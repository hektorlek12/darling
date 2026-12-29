// Kendi çizdiğimiz neon harita (gerçek sokak verisi: OpenFreeMap / OpenStreetMap)
const tileUrl = fetch('https://tiles.openfreemap.org/planet').then(r => r.json()).then(j => j.tiles[0]);
tileUrl.catch(() => {});
const NeonLayer = L.GridLayer.extend({
  createTile(c, done) {
    const el = document.createElement('canvas'), size = 512; el.width = el.height = size;
    const z = Math.min(c.z, 14), f = 2 ** (c.z - z), x = Math.floor(c.x / f), y = Math.floor(c.y / f);
    tileUrl.then(u => fetch(u.replace('{z}', z).replace('{x}', x).replace('{y}', y))).then(r => r.arrayBuffer()).then(buf => {
      const t = new MVT.VectorTile(new MVT.Pbf(buf)), g = el.getContext('2d');
      const draw = (name, color, width, fill) => {
        const l = t.layers[name]; if (!l) return;
        const k = size * f / l.extent, ox = (c.x - x * f) * size, oy = (c.y - y * f) * size;
        for (let i = 0; i < l.length; i++) {
          const ft = l.feature(i); g.beginPath();
          ft.loadGeometry().forEach(r => r.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](p.x * k - ox, p.y * k - oy)));
          if (fill) { g.fillStyle = fill; g.fill(); continue; }
          g.strokeStyle = color; g.lineCap = 'round';
          g.lineWidth = name === 'transportation' && /motorway|trunk|primary|secondary/.test(ft.properties.class) ? width * 2 : width; g.stroke();
        }
      };
      draw('water', null, 0, '#082A3A'); draw('park', null, 0, '#0C2420');
      // Uzaktan yalnızca ana yollar; yakınlaştıkça ara sokaklar
      const roads = t.layers.transportation, kk = roads ? size * f / roads.extent : 0;
      for (const [re, color, width, minZ] of [[/^minor$/, '#2A2745', 2, 15], [/^(secondary|tertiary)$/, '#5A2E8C', 3, 13], [/^primary$/, '#B14DFF', 3, 10], [/^(motorway|trunk)$/, '#FF2E93', 3, 0]]) {
        if (!roads || c.z < minZ) continue;
        g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath();
        for (let i = 0; i < roads.length; i++) {
          const ft = roads.feature(i); if (!re.test(ft.properties.class)) continue;
          ft.loadGeometry().forEach(r => r.forEach((q, n) => g[n ? 'lineTo' : 'moveTo'](q.x * kk - (c.x - x * f) * size, q.y * kk - (c.y - y * f) * size)));
        }
        g.stroke();
      }
      const places = t.layers.place;
      for (let i = 0; places && i < places.length; i++) {
        const ft = places.feature(i), pr = ft.properties; if (!(c.z < 10 ? /^city$/ : /^(city|town)$/).test(pr.class)) continue;
        const q = ft.loadGeometry()[0][0], k = size * f / places.extent;
        g.font = '600 24px sans-serif'; g.fillStyle = '#E8EAF2'; g.textAlign = 'center';
        g.fillText(pr.name, q.x * k - (c.x - x * f) * size, q.y * k - (c.y - y * f) * size);
      }
      done(null, el);
    }).catch(e => done(e, el));
    return el;
  }
});
const rawTiles = L.tileLayer;
L.tileLayer = (url, o) => {
  if (!url.includes('voyager')) return rawTiles(url, o);
  const layer = new NeonLayer({ maxZoom:20, attribution:'© OpenStreetMap · OpenFreeMap' });
  tileUrl.catch(() => { const map = layer._map; if (map) rawTiles('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png').addTo(map); });
  return layer;
};

// Müzik ekranı ve sürekli senkron
const sp = (path, method) => fetch('https://api.spotify.com/v1/me/player/' + path, { method, headers:{ Authorization:'Bearer ' + localStorage.getItem('darling_spotify_token') } })
  .then(r => { if (!r.ok) showToast('Spotify komutu olmadı. Spotify açık mı?', 'error'); setTimeout(fetchCurrentlyPlayingSpotify, 700); });
document.addEventListener('DOMContentLoaded', () => {
  state.musicSynced = localStorage.getItem('dl_sync') !== 'off';
  const home = document.getElementById('view-home'), neoBox = document.getElementById('neo'); if (!home || !neoBox) return;
  const rest = document.createElement('div'); rest.hidden = true; rest.className = 'space-y-4';
  while (neoBox.nextSibling) rest.append(neoBox.nextSibling);
  neoBox.insertAdjacentHTML('beforeend', '<button id="neo-more" class="nbtn alt">Tüm özellikler</button>');
  home.append(rest); document.getElementById('neo-more').onclick = () => { rest.hidden = !rest.hidden; };
  home.insertAdjacentHTML('afterend', `<div id="mview" hidden><h1>Aynı anda</h1><div class="vinyl"></div><h2 id="m-title"></h2><p id="m-artist"></p><div class="m3"><button class="nbtn alt" id="m-prev">⏮</button><button class="nbtn" id="m-play">⏯</button><button class="nbtn alt" id="m-next">⏭</button></div><button class="nbtn alt" id="m-connect">Spotify’ı bağla</button><button class="nbox l" id="m-sync"></button></div>`);
  const view = document.getElementById('mview'), $ = id => document.getElementById(id);
  const paint = () => {
    $('m-title').textContent = $('now-playing-title')?.textContent || ''; $('m-artist').textContent = $('now-playing-artist')?.textContent || '';
    $('m-connect').hidden = !!localStorage.getItem('darling_spotify_token');
    $('m-sync').textContent = state.musicSynced ? 'Senkron açık · ikiniz aynı şarkıdasınız' : 'Senkron kapalı · açmak için dokun';
  };
  setInterval(paint, 1000);
  $('m-connect').onclick = () => $('spotify-connect-btn').click();
  $('m-prev').onclick = () => sp('previous', 'POST'); $('m-next').onclick = () => sp('next', 'POST');
  $('m-play').onclick = () => sp(state.activeSong?.isPlaying ? 'pause' : 'play', 'PUT');
  $('m-sync').onclick = () => { state.musicSynced = !state.musicSynced; localStorage.setItem('dl_sync', state.musicSynced ? 'on' : 'off'); saveState(); paint(); };
  document.querySelectorAll('[onclick*="Jam"],[id*="jam"]').forEach(e => e.style.display = 'none');
  const first = document.querySelector('nav [data-tab="map"]');
  if (first) {
    const b = first.cloneNode(false); b.removeAttribute('onclick'); b.dataset.tab = 'music'; b.textContent = '♫ Müzik'; first.after(b);
    b.onclick = () => { navigate('home'); home.style.display = 'none'; view.hidden = false; document.querySelectorAll('[data-tab]').forEach(x => x.toggleAttribute('data-on', x === b)); paint(); };
  }
  const nav0 = navigate; navigate = (...a) => { view.hidden = true; home.style.display = ''; const r = nav0(...a); if (a[0] === 'map') setTimeout(() => mapInstance?.invalidateSize(), 250); return r; };
  $('memories-map')?.insertAdjacentHTML('afterend', '<button id="neo-route" class="nbtn" style="width:100%;margin-top:14px">Sevgiline yol tarifi</button>');
  $('neo-route') && ($('neo-route').onclick = () => { const p = state.partnerLive; if (!p) return showToast('Partner konumu henüz gelmedi.', 'error'); window.open(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`, '_blank'); });
});
