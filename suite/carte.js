/* TerraSuite : carte des projets (#/carte, #/carte/<projet>).
   Position d'un projet, dans l'ordre : étude de site (TerraGeo), adresse choisie dans la fiche (p.geo), sinon adresse de la fiche
   cherchée dans la Géoplateforme (IGN), gardée sur l'appareil (« ts-carte-geo ») et jamais écrite dans la fiche.
   Un résultat trop vague ou dans un autre code postal est écarté : le projet reste dans la liste « sans position ».
   Itinéraire : ouvert dans Waze, Google Maps ou Plans (iPhone, iPad, Mac). Photos : placées d'après le GPS lu dans le fichier (p.gps).
   Leaflet 1.9.4 (licence BSD) : suite/lib/leaflet, chargé à la première ouverture de la carte. */
const TSCarte = (() => {
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const num = (la, lo) => { la = +la; lo = +lo; return isFinite(la) && isFinite(lo) && (la || lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null; };
  let map = null, seq = 0, moi = null, tous = LS.get('ts-carte-tous', false);

  function charge() {
    if (window.L) return Promise.resolve();
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'suite/lib/leaflet/leaflet.css'; document.head.appendChild(l);
    return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'suite/lib/leaflet/leaflet.js'; s.onload = () => ok(); s.onerror = () => { s.remove(); l.remove(); ko(new Error('carte non chargée')); }; document.head.appendChild(s); });
  }

  /* ---------- positions ---------- */
  const adresse = p => [p.adresse, [p.cp, p.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  async function etudes() {
    const m = new Map(), voir = (pid, f) => { if (!pid || !f || !Array.isArray(f.center)) return; const c = num(f.center[1], f.center[0]), o = m.get(pid); if (c && (!o || (+f.updated || 0) > o.t)) m.set(pid, { c, t: +f.updated || 0 }); };
    try { for (const d of await DB.all('docs')) if (d.app === 'geo' && d.coll === 'fiches') voir(d.projetId, d.data); } catch (e) {}
    for (const f of LS.get('tg-fiches', []) || []) voir(f && f.projet, f);
    return m;
  }
  function connue(p, et) {
    const s = et.get(p.id); if (s) return { c: s.c, src: 'étude de site' };
    const g = p.geo && num(p.geo.lat, p.geo.lon); if (g) return { c: g, src: 'adresse', approx: p.geo.type === 'municipality' };
    return null;
  }
  /* cherche l'adresse ; null : pas trouvée ; undefined : service injoignable (on réessaiera) */
  async function cherche(p) {
    const q = [p.adresse, p.cp, p.ville].map(x => String(x || '').trim()).filter(Boolean).join(' '); if (!(p.ville || p.cp) || q.length < 4) return null;
    const cache = LS.get('ts-carte-geo', {}) || {}; if (q in cache) return cache[q];
    let f; try { const r = await fetch('https://data.geopf.fr/geocodage/search?limit=1&q=' + encodeURIComponent(q)); if (!r.ok) return undefined; f = ((await r.json()).features || [])[0]; } catch (e) { return undefined; }
    let o = null; if (f) { const g = f.properties || {}, c = num(f.geometry.coordinates[1], f.geometry.coordinates[0]), cp = String(p.cp || '').trim(), n = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
      /* même code postal, ou à défaut même commune ; Paris, Lyon et Marseille : l'arrondissement suit le nom de la ville */
      const lieu = cp ? g.postcode === cp : n(g.city) === n(p.ville) || (!!n(g.city) && n(p.ville).startsWith(n(g.city) + ' '));
      if (c && lieu && (+g.score || 0) >= .4) o = { c, src: 'adresse', approx: g.type === 'municipality' || g.type === 'locality' }; }
    const k = LS.get('ts-carte-geo', {}) || {}; k[q] = o; LS.set('ts-carte-geo', k); return o;
  }

  /* ---------- fonds : IGN en France, Esri ailleurs, choisis dalle par dalle ---------- */
  const FR = [[41.2, -5.4, 51.2, 9.7], [15.7, -62, 18.2, -60.9], [14.3, -61.3, 15, -60.7], [2, -54.7, 5.9, -51.5], [-21.5, 55.1, -20.8, 55.9], [-13.1, 44.9, -12.6, 45.4]];
  const enFR = (la, lo) => FR.some(b => la >= b[0] && la <= b[2] && lo >= b[1] && lo <= b[3]);
  function fond(ign, fmt, esri) {
    const uE = c => `https://server.arcgisonline.com/ArcGIS/rest/services/${esri}/MapServer/tile/${c.z}/${c.y}/${c.x}`;
    const T = L.TileLayer.extend({
      getTileUrl(c) { const n = 2 ** c.z, z = c.z, lo = (c.x + .5) / n * 360 - 180, la = Math.atan(Math.sinh(Math.PI * (1 - 2 * (c.y + .5) / n))) * 180 / Math.PI;
        return z >= 6 && enFR(la, lo) ? `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${ign}&STYLE=normal&TILEMATRIXSET=PM&FORMAT=${fmt}&TILEMATRIX=${z}&TILEROW=${c.y}&TILECOL=${c.x}` : uE(c); } });
    const t = new T('', { maxZoom: 20, maxNativeZoom: 19, attribution: '© IGN Géoplateforme, © Esri' });
    /* dalle absente à l'IGN (voisinage des frontières) : celle d'Esri, une seule fois */
    t.on('tileerror', e => { if (!e.tile._secours) { e.tile._secours = true; e.tile.src = uE(e.coords); } });
    return t;
  }

  /* ---------- itinéraire ---------- */
  const apple = () => /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  const trajet = ([la, lo]) => { const q = la.toFixed(6) + ',' + lo.toFixed(6), a = (h, n) => `<a class="btn sm" href="${h}" target="_blank" rel="noopener">${n}</a>`;
    return `<div class="cx-it"><span>Itinéraire</span>${a('https://waze.com/ul?ll=' + q + '&navigate=yes', 'Waze')}${a('https://www.google.com/maps/dir/?api=1&destination=' + q, 'Google Maps')}${apple() ? a('https://maps.apple.com/?daddr=' + q, 'Plans') : ''}</div>`; };
  const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const kmTxt = d => d < 1 ? Math.round(d * 1000) + ' m' : (d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)) + ' km';

  async function draw(ctx, pid) {
    const n = ++seq, el = ctx.main(), fini = p => p.statut === 'archive' || p.statut === 'termine';
    if (map) { map.remove(); map = null; }
    const sel = pid ? ctx.projets().find(p => p.id === pid) : null;
    if (pid && !sel) { el.innerHTML = '<div class="body"><p class="empty">Projet introuvable sur cet appareil.</p><a class="btn" href="#/carte">Carte des projets</a></div>'; return; }
    el.innerHTML = `<div class="phead"><div class="t"><a class="btn icon back cx-back" href="${sel ? '#/p/' + sel.id + '/apercu' : '#/projets'}" aria-label="${sel ? 'Projet' : 'Projets'}">${ctx.ico('back')}</a><div style="flex:1;min-width:0"><div class="k">${sel ? E(TSP.label(sel)) : 'Projets'}</div><h1>${sel ? 'Carte et itinéraire' : 'Carte des projets'}</h1><div class="w cx-w" id="cxW" aria-live="polite"></div></div></div><div class="cx-bar" id="cxBar"></div></div>
      <div class="body frame cx"><div id="cxMap" role="region" aria-label="Carte"></div></div>`;
    const w = document.getElementById('cxW'), bar = document.getElementById('cxBar'); w.textContent = 'Chargement de la carte…';
    try { await charge(); } catch (e) { if (n === seq) w.textContent = "La carte n'a pas pu être chargée : vérifiez la connexion, puis rouvrez-la."; return; }
    const et = await etudes(); let photos = [];
    try { const chs = new Map((await DB.all('chantiers')).map(c => [c.id, c.projetId])); photos = (await DB.all('photos')).map(f => ({ f, pid: chs.get(f.chantierId), c: f.gps && num(f.gps.lat, f.gps.lon) })).filter(x => x.c && x.pid); } catch (e) {}
    if (n !== seq || !document.getElementById('cxMap')) return;

    const M = map = L.map('cxMap', { zoomControl: false, maxZoom: 20 }).setView([46.6, 2.4], 6); L.control.zoom({ position: 'bottomright', zoomInTitle: 'Agrandir', zoomOutTitle: 'Réduire' }).addTo(M); M.attributionControl.setPrefix('Leaflet');
    const fonds = { plan: fond('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'image/png', 'World_Street_Map'), photo: fond('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg', 'World_Imagery') };
    let nf = LS.get('ts-carte-fond', 'plan') === 'photo' ? 'photo' : 'plan'; fonds[nf].addTo(M);
    const cP = L.layerGroup().addTo(M), cF = L.layerGroup().addTo(M), cM = L.layerGroup().addTo(M);
    const pos = new Map(), coul = p => { const t = ctx.phase(p); return t ? { nom: t.nom, c: t.c } : { nom: 'Sans phase', c: '#5f6368' }; };
    const liste = () => sel ? [sel] : ctx.projets().filter(p => tous || !fini(p));
    let masque = new Set(), nbInj = 0;

    const fiche = p => { const o = pos.get(p.id), c = coul(p), ph = photos.filter(x => x.pid === p.id).length, s = (TSP.STATUTS.find(x => x[0] === p.statut) || [, ''])[1];
      return `<div class="cx-pop" style="--c:${c.c}"><b>${E(p.code || p.nom || 'Projet sans nom')}</b>${p.code && p.nom ? `<div>${E(p.nom)}</div>` : ''}<div class="m">${E(adresse(p))}</div><div class="m"><span class="dot"></span>${E([c.nom, s].filter(Boolean).join(' · '))}${moi ? ' · à ' + kmTxt(km(moi, o.c)) + " à vol d'oiseau" : ''}</div>
        ${o.approx ? '<div class="m av">Position approximative : centre de la commune ou du lieu-dit. Précisez l\'adresse dans la fiche.</div>' : ''}${trajet(o.c)}<div class="cx-it">${`<a class="btn sm pri" href="#/p/${p.id}/apercu">Ouvrir le projet</a>`}${ph && !sel ? `<a class="btn sm" href="#/carte/${p.id}">${ph} photo${ph > 1 ? 's' : ''}</a>` : ''}</div></div>`; };
    /* projets trop proches à l'écran : un seul rond avec leur nombre ; un appui agrandit, ou donne la liste s'ils sont au même endroit */
    function place() {
      cP.clearLayers(); const G = [];
      for (const p of liste()) { const o = pos.get(p.id); if (!o || masque.has(coul(p).nom)) continue; const px = M.project(o.c), g = G.find(g => Math.abs(g.px.x - px.x) < 54 && Math.abs(g.px.y - px.y) < 30); if (g) g.L.push(p); else G.push({ px, L: [p] }); }
      for (const g of G) {
        const p = g.L[0], o = pos.get(p.id);
        if (g.L.length === 1) { const t = p.code || p.nom || 'Projet';
          const m = L.marker(o.c, { icon: L.divIcon({ className: 'cx-pin' + (o.approx ? ' ap' : '') + (fini(p) ? ' fini' : ''), html: `<span style="--c:${coul(p).c}">${E(t.length > 14 ? t.slice(0, 13) + '…' : t)}</span>`, iconSize: [0, 0], popupAnchor: [0, -36] }), title: TSP.label(p), alt: TSP.label(p), riseOnHover: true }).addTo(cP).bindPopup(() => fiche(p), { maxWidth: 290, minWidth: 230, autoPanPadding: [16, 16] }); p === sel && (place.sel = m); continue; }
        const B = L.latLngBounds(g.L.map(x => pos.get(x.id).c)), m = L.marker(B.getCenter(), { icon: L.divIcon({ className: 'cx-nb', html: `<span>${g.L.length}</span>`, iconSize: [0, 0] }), title: g.L.map(x => TSP.label(x)).join('\n'), alt: g.L.length + ' projets' }).addTo(cP);
        m.on('click', () => { const z = Math.min(M.getBoundsZoom(B, false, L.point(60, 60)), 18); if (z > M.getZoom()) return M.setView(B.getCenter(), z);
          L.popup({ maxWidth: 290 }).setLatLng(B.getCenter()).setContent(`<div class="cx-pop"><b>${g.L.length} projets au même endroit</b>${g.L.map(x => `<a class="cx-li" href="#/carte/${x.id}"><span class="dot" style="background:${coul(x).c}"></span>${E(TSP.label(x))}</a>`).join('')}</div>`).openOn(M); });
      }
    }
    async function placePhotos() {
      if (!sel) return; for (const x of photos.filter(x => x.pid === sel.id)) {
        L.marker(x.c, { icon: L.divIcon({ className: 'cx-ph', html: `<span>${ctx.ico('cam')}</span>`, iconSize: [0, 0], popupAnchor: [0, -14] }), title: x.f.texte || 'Photo', alt: 'Photo', zIndexOffset: -500 }).addTo(cF).bindPopup(() => { const d = document.createElement('div'); d.className = 'cx-pop'; d.innerHTML = `<img alt="" width="230" height="150"><div>${E(x.f.texte || x.f.legende || 'Sans texte')}</div><div class="m">${E([x.f.date ? new Date(x.f.date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : '', x.f.localisation].filter(Boolean).join(' · '))}</div>`; ImgURL(x.f.thumbId, x.f.blobId).then(u => { d.querySelector('img').src = u; }); return d; }, { maxWidth: 260, minWidth: 230 }); } }
    const cadre = () => { const P = liste().map(p => pos.get(p.id)).filter(Boolean).map(o => o.c); if (sel) P.push(...photos.filter(x => x.pid === sel.id && P[0] && km(x.c, P[0]) < 5).map(x => x.c)); if (P.length) M.fitBounds(L.latLngBounds(P), { padding: [50, 50], maxZoom: sel ? 17 : 15, animate: false }); };
    function entete() {
      const L0 = liste(), sans = L0.filter(p => !pos.get(p.id)), k = L0.length - sans.length, nph = sel ? photos.filter(x => x.pid === sel.id).length : 0;
      w.innerHTML = sel ? E(k ? adresse(sel) || 'Position tirée de l\'étude de site' : nbInj ? "Recherche d'adresse injoignable : réessayez avec du réseau." : 'Position introuvable : complétez l\'adresse dans la fiche.') + (nph ? ` · ${nph} photo${nph > 1 ? 's' : ''}` : '') + (k ? '' : ` <a href="#/p/${sel.id}/projet/fiche">Ouvrir la fiche</a>`)
        : `${k} projet${k > 1 ? 's' : ''} sur la carte${sans.length ? ` · <button type="button" class="lnk" id="cxSans">${sans.length} sans position</button>` : ''}`;
      const phs = new Map(); if (!sel) for (const p of L0) if (pos.get(p.id)) { const c = coul(p); phs.set(c.nom, { c: c.c, n: ((phs.get(c.nom) || {}).n || 0) + 1 }); }
      bar.innerHTML = `<span class="cx-seg" role="group" aria-label="Fond de carte"><button type="button" data-f="plan" aria-pressed="${nf === 'plan'}">Plan</button><button type="button" data-f="photo" aria-pressed="${nf === 'photo'}">Photo</button></span><button type="button" class="chip" id="cxMoi" aria-pressed="${!!moi}">Ma position</button>${sel ? '<a class="chip" href="#/carte">Tous les projets</a>' : [...phs].map(([nom, x]) => `<button type="button" class="chip" data-ph="${E(nom)}" aria-pressed="${!masque.has(nom)}" title="Afficher ou masquer"><span class="dot" style="background:${x.c}"></span>${E(nom)} (${x.n})</button>`).join('') + (ctx.projets().some(fini) ? `<button type="button" class="chip" id="cxTous" aria-pressed="${tous}">Terminés, archivés</button>` : '')}`;
      bar.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { if (b.dataset.f === nf) return; M.removeLayer(fonds[nf]); nf = b.dataset.f; fonds[nf].addTo(M); LS.set('ts-carte-fond', nf); entete(); });
      bar.querySelectorAll('[data-ph]').forEach(b => b.onclick = () => { const x = b.dataset.ph; if (masque.has(x)) masque.delete(x); else masque.add(x); entete(); place(); });
      const t = document.getElementById('cxTous'); if (t) t.onclick = async () => { tous = !tous; LS.set('ts-carte-tous', tous); await resout(); if (n === seq) cadre(); };
      document.getElementById('cxMoi').onclick = situe;
      const s = document.getElementById('cxSans'); if (s) s.onclick = () => { const P = L.popup({ maxWidth: 290, className: 'cx-l' }).setLatLng(M.getCenter()).setContent(`<div class="cx-pop"><b>Sans position</b><div class="m">${nbInj ? "La recherche d'adresse n'a pas répondu pour " + nbInj + ' projet(s) : rouvrez la carte avec du réseau. Sinon, complétez' : 'Complétez'} l'adresse dans la fiche, ou étudiez la parcelle.</div>${sans.map(p => `<a class="cx-li" href="#/p/${p.id}/projet/fiche">${E(TSP.label(p))}</a>`).join('')}</div>`); P.openOn(M); };
    }
    function pointMoi() { cM.clearLayers(); if (moi) L.circleMarker(moi, { radius: 8, color: '#fff', weight: 3, fillColor: '#1e84f2', fillOpacity: 1 }).addTo(cM).bindTooltip('Ma position'); }
    function situe() {
      if (moi) { moi = null; pointMoi(); M.closePopup(); return entete(); }
      if (!navigator.geolocation) return toast('Position indisponible sur cet appareil');
      navigator.geolocation.getCurrentPosition(g => { moi = [g.coords.latitude, g.coords.longitude]; if (n !== seq) return; pointMoi(); entete(); M.closePopup();
        const P = liste().map(p => pos.get(p.id)).filter(Boolean).map(o => o.c).sort((a, b) => km(moi, a) - km(moi, b)); M.fitBounds(L.latLngBounds([moi, ...P.slice(0, 1)]), { padding: [60, 60], maxZoom: 16 }); },
      e => toast(e.code === 1 ? 'Position refusée : autorisez-la dans les réglages du navigateur' : 'Position introuvable'), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    }
    /* positions connues d'abord, puis adresses cherchées une à une */
    async function resout() {
      const L0 = liste(), reste = []; nbInj = 0; for (const p of L0) if (!pos.get(p.id)) { const o = connue(p, et); if (o) pos.set(p.id, o); else reste.push(p); }
      entete(); place(); if (reste.length) { cadre(); for (const p of reste) { const o = await cherche(p); if (n !== seq) return; if (o) pos.set(p.id, o); else if (o === undefined) nbInj++; } entete(); place(); }
    }
    M.on('zoomend', place); pointMoi(); placePhotos(); await resout(); if (n !== seq) return; cadre(); place();
    if (sel && place.sel) place.sel.openPopup();
    new ResizeObserver(() => { if (n === seq && map === M) M.invalidateSize(); }).observe(document.getElementById('cxMap'));
  }
  /* carte quittée : libérée */
  addEventListener('hashchange', () => { if (map && !/^#\/carte/.test(location.hash)) { seq++; map.remove(); map = null; } });
  return { draw };
})();
