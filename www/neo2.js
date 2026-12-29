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
  document.querySelectorAll('[onclick*="Jam"],[id*="jam"]').forEach(e => e.style.display = 'none');
  const card = document.getElementById('now-playing-title')?.closest('.glass-card');
  if (card) {
    card.insertAdjacentHTML('beforeend', '<div class="m3"><button data-sp="previous">⏮ Önceki</button><button data-sp="toggle">⏯ Oynat / Dur</button><button data-sp="next">Sonraki ⏭</button></div>');
    card.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { const k = b.dataset.sp; k === 'toggle' ? sp(state.activeSong?.isPlaying ? 'pause' : 'play', 'PUT') : sp(k, 'POST'); });
  }
  const map = document.getElementById('memories-map'); if (!map) return;
  map.insertAdjacentHTML('afterend', '<p class="nx-hint">Anı eklemek için haritada bir noktaya dokun.</p><label class="nx-r">Harita boyu<input id="nx-h" type="range" min="240" max="560"></label><label class="nx-r">Neon<input id="nx-g" type="range" min="0" max="2"></label>');
  const h = document.getElementById('nx-h'), g = document.getElementById('nx-g');
  h.value = localStorage.getItem('nx_h') || 340; g.value = localStorage.getItem('nx_neon') ?? 1;
  const apply = () => { localStorage.setItem('nx_h', h.value); localStorage.setItem('nx_neon', g.value); map.style.setProperty('height', h.value + 'px', 'important'); document.body.dataset.neon = g.value; if (typeof mapInstance !== 'undefined') mapInstance?.invalidateSize(); };
  h.oninput = g.oninput = apply; apply();
  const nav0 = navigate; navigate = (...a) => { const r = nav0(...a); if (a[0] === 'map') setTimeout(() => { mapInstance?.invalidateSize(); const c = state.myLiveCoords; if (c) mapInstance?.setView([c.lat, c.lng], 16); }, 300); return r; };
});
