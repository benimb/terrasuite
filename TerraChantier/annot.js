/* TerraChantier : annotation d'une photo (flèche, cercle, texte, cote).
   La photo d'origine n'est jamais modifiée. Fiche de la photo :
     annot       liste des annotations, en pixels de la photo d'origine : { t: 'fleche'|'cercle'|'texte'|'cote', x1, y1, x2, y2, c: couleur, k: taille, s: texte }
     srcBlobId, srcThumbId   photo et vignette d'origine (présentes seulement si la photo est annotée)
     blobId, thumbId         image affichée, transmise et imprimée : la version annotée, ou l'origine sans annotation
   Les comptes-rendus, les réserves, les PDF et la transmission lisent blobId : ils prennent la version annotée sans autre réglage.
   La cote est une valeur saisie : rien n'est mesuré sur la photo. */
const Annot = (() => {
  const COUL = [['#e5261f', 'Rouge'], ['#ffd21f', 'Jaune'], ['#1e84f2', 'Bleu'], ['#ffffff', 'Blanc']];
  const TAILLES = [[.7, 'Petit'], [1, 'Moyen'], [1.6, 'Grand']];
  const svg = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const OUTILS = [['sel', 'Choisir', svg('<path d="M5 3l14 8-6 2-2 6z"/>')], ['fleche', 'Flèche', svg('<path d="M5 19L19 5M10 5h9v9"/>')], ['cercle', 'Cercle', svg('<circle cx="12" cy="12" r="8"/>')], ['texte', 'Texte', svg('<path d="M5 6V4h14v2M12 4v16M9 20h6"/>')], ['cote', 'Cote', svg('<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4M3 5v14M21 5v14"/>')]];
  const AIDE = { sel: 'Touchez une annotation pour la choisir, la déplacer ou la modifier. Deux doigts ou molette : zoom.', fleche: 'Glissez vers le point à montrer.', cercle: 'Glissez pour entourer la zone.', texte: "Touchez l'endroit où écrire.", cote: "Glissez d'un bout à l'autre, puis saisissez la valeur." };
  const aTexte = a => a.t === 'texte' || a.t === 'cote';
  /* unité de trait : proportionnelle à la photo, pour rester lisible une fois imprimée dans le CR */
  const unite = (W, H, k) => Math.max(W, H) / 1000 * (k || 1);
  const halo = c => c === '#ffffff' || c === '#ffd21f' ? 'rgba(0,0,0,.75)' : '#ffffff';
  const police = f => `700 ${f}px Inter, system-ui, sans-serif`;
  let mcx; const mesure = (s, f) => { mcx = mcx || document.createElement('canvas').getContext('2d'); mcx.font = police(f); return mcx.measureText(s).width; };
  /* texte coupé en lignes qui tiennent dans la largeur de la photo */
  function lignes(a, W, H) {
    const f = 38 * unite(W, H, a.k), max = W * .94, out = [];
    let l = ''; for (const m of String(a.s || '').split(/\s+/)) { const n = l ? l + ' ' + m : m; if (l && mesure(n, f) > max) { out.push(l); l = m; } else l = n; } out.push(l); return out;
  }
  /* texte ramené dans la photo : rien n'est coupé à l'impression */
  function cale(a, W, H) { if (a.t !== 'texte') return; const b = boite(a, W, H), m = W * .015; a.x1 = Math.max(m, Math.min(a.x1, W - m - (b[2] - b[0]))); a.y1 = Math.max(0, Math.min(a.y1, H - (b[3] - b[1]))); a.x2 = a.x1; a.y2 = a.y1; }
  function boite(a, W, H) {
    const u = unite(W, H, a.k);
    if (a.t !== 'texte') return [Math.min(a.x1, a.x2), Math.min(a.y1, a.y2), Math.max(a.x1, a.x2), Math.max(a.y1, a.y2)];
    const f = 38 * u, L = lignes(a, W, H), w = Math.max(f, ...L.map(l => mesure(l, f))); return [a.x1, a.y1, a.x1 + w, a.y1 + L.length * f * 1.2];
  }
  /* dessin d'une liste d'annotations sur un contexte gradué en pixels de la photo */
  function dessine(cx, L, W, H) {
    for (const a of L) {
      const u = unite(W, H, a.k), h = halo(a.c), e = 6 * u;
      cx.save(); cx.lineCap = cx.lineJoin = 'round';
      const trait = f => { cx.beginPath(); f(); cx.strokeStyle = h; cx.lineWidth = e + 4 * u; cx.stroke(); cx.strokeStyle = a.c; cx.lineWidth = e; cx.stroke(); };
      const ecrit = (s, x, y, f) => { cx.font = police(f); cx.textBaseline = 'middle'; cx.strokeStyle = h; cx.lineWidth = f * .2; cx.strokeText(s, x, y); cx.fillStyle = a.c; cx.fillText(s, x, y); };
      const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1), lg = Math.hypot(a.x2 - a.x1, a.y2 - a.y1), p = Math.min(34 * u, lg * .45);
      const pointe = (x, y, t) => { for (const d of [-.5, .5]) { cx.moveTo(x, y); cx.lineTo(x - p * Math.cos(t + d), y - p * Math.sin(t + d)); } };
      if (a.t === 'fleche') trait(() => { cx.moveTo(a.x1, a.y1); cx.lineTo(a.x2, a.y2); pointe(a.x2, a.y2, ang); });
      else if (a.t === 'cercle') trait(() => cx.ellipse((a.x1 + a.x2) / 2, (a.y1 + a.y2) / 2, Math.abs(a.x2 - a.x1) / 2, Math.abs(a.y2 - a.y1) / 2, 0, 0, 7));
      else if (a.t === 'cote') {
        const n = 16 * u, bout = (x, y) => { cx.moveTo(x - n * Math.sin(ang), y + n * Math.cos(ang)); cx.lineTo(x + n * Math.sin(ang), y - n * Math.cos(ang)); };
        trait(() => { cx.moveTo(a.x1, a.y1); cx.lineTo(a.x2, a.y2); pointe(a.x2, a.y2, ang); pointe(a.x1, a.y1, ang + Math.PI); bout(a.x1, a.y1); bout(a.x2, a.y2); });
        if (a.s) { let r = ang; if (r > Math.PI / 2 + .01) r -= Math.PI; else if (r <= -Math.PI / 2 + .01) r += Math.PI; const f = 38 * u; cx.translate((a.x1 + a.x2) / 2, (a.y1 + a.y2) / 2); cx.rotate(r); cx.textAlign = 'center'; ecrit(a.s, 0, -f * .95, f); }
      } else if (a.t === 'texte') { const f = 38 * u; lignes(a, W, H).forEach((l, i) => ecrit(l, a.x1, a.y1 + f * (.6 + 1.2 * i), f)); }
      cx.restore();
    }
  }
  const enBlob = (cv, q) => new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('image non créée')), 'image/jpeg', q));
  async function image(id) { if (!id) return null; const b = (await DB.getBlob(id)) || await Sync.fetchBlob(id).catch(() => null); return b ? createImageBitmap(b) : null; }
  /* enregistre les annotations : version annotée aux dimensions de la photo, vignette de 360 px ; liste vide : retour à l'origine */
  async function enregistre(p, L, bm) {
    if (!L.length) {
      if (p.srcBlobId) { p.blobId = p.srcBlobId; p.thumbId = p.srcThumbId; }
      delete p.srcBlobId; delete p.srcThumbId; delete p.annot; return save('photos', p);
    }
    const W = bm.width, H = bm.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'); cx.drawImage(bm, 0, 0); dessine(cx, L, W, H);
    const k = Math.min(1, 360 / Math.max(W, H)), mi = document.createElement('canvas'); mi.width = Math.round(W * k); mi.height = Math.round(H * k); mi.getContext('2d').drawImage(cv, 0, 0, mi.width, mi.height);
    const blobId = await DB.putBlob(await enBlob(cv, .86)), thumbId = await DB.putBlob(await enBlob(mi, .78));
    if (!p.srcBlobId) { p.srcBlobId = p.blobId; p.srcThumbId = p.thumbId; }
    Object.assign(p, { blobId, thumbId, annot: L }); return save('photos', p);
  }
  /* éditeur plein écran ; rend true si la photo a été enregistrée */
  async function ouvre(p) {
    const bm = await image(p.srcBlobId || p.blobId);
    if (!bm) { toast("Photo d'origine absente de cet appareil : reconnectez-vous au réseau pour l'annoter.", 4000); return false; }
    return new Promise(res => {
      const W = bm.width, H = bm.height, copie = x => JSON.parse(JSON.stringify(x)), depart = JSON.stringify(p.annot || []);
      let L = copie(p.annot || []), outil = 'fleche', coul = COUL[0][0], taille = 1, sel = null, hist = [], v = { s: 1, x: 0, y: 0 }, ajuste = true, fini = false;
      const bg = document.createElement('div'); bg.className = 'sheet-bg an-bg'; // « sheet-bg » : la synchronisation ne redessine pas l'écran et Échap ne ferme pas la fenêtre du dessous
      bg.innerHTML = `<div class="an" role="dialog" aria-modal="true" aria-label="Annoter la photo">
        <div class="an-top"><button type="button" class="btn" id="anX">Annuler</button><span class="grow"></span><button type="button" class="btn" id="anU" title="Annuler la dernière action (Ctrl+Z)" aria-label="Annuler la dernière action">↶</button><button type="button" class="btn" id="anV" title="Retirer toutes les annotations">Tout effacer</button><button type="button" class="btn pri" id="anOk">Enregistrer</button></div>
        <div class="an-st"><canvas></canvas></div>
        <div class="an-tx" hidden><input type="text" id="anS" maxlength="120" autocomplete="off" enterkeyhint="done"><button type="button" class="btn" id="anSo">OK</button></div>
        <div class="an-aide" aria-live="polite"></div>
        <div class="an-opt"><span class="an-g">${COUL.map(([c, n]) => `<button type="button" class="an-c" data-c="${c}" style="--c:${c}" title="${n}" aria-label="${n}"></button>`).join('')}</span><span class="an-g">${TAILLES.map(([k, n]) => `<button type="button" class="chip" data-k="${k}">${n}</button>`).join('')}</span><button type="button" class="btn danger" id="anD" hidden>Supprimer</button></div>
        <div class="an-out">${OUTILS.map(([k, n, i]) => `<button type="button" data-o="${k}">${i}<span>${n}</span></button>`).join('')}</div></div>`;
      document.body.appendChild(bg); const debord = document.body.style.overflow; document.body.style.overflow = 'hidden';
      const q = s => bg.querySelector(s), st = q('.an-st'), cv = q('canvas'), cx = cv.getContext('2d'), inp = q('#anS');
      const dpr = () => Math.min(3, window.devicePixelRatio || 1);
      function cadre() { const w = st.clientWidth, h = st.clientHeight; if (!w || !h) return; cv.width = Math.round(w * dpr()); cv.height = Math.round(h * dpr()); if (ajuste) { const s = Math.min(w / W, h / H); v = { s, x: (w - W * s) / 2, y: (h - H * s) / 2 }; } dess(); }
      const poignees = a => a.t === 'texte' ? [] : [['1', a.x1, a.y1], ['2', a.x2, a.y2]];
      function dess() {
        const d = dpr(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.setTransform(d * v.s, 0, 0, d * v.s, d * v.x, d * v.y);
        cx.drawImage(bm, 0, 0); dessine(cx, L, W, H);
        if (sel) { const b = boite(sel, W, H), m = 8 / v.s; cx.strokeStyle = '#1e84f2'; cx.lineWidth = 1.5 / v.s; cx.setLineDash([6 / v.s, 4 / v.s]); cx.strokeRect(b[0] - m, b[1] - m, b[2] - b[0] + 2 * m, b[3] - b[1] + 2 * m); cx.setLineDash([]);
          for (const [, x, y] of poignees(sel)) { cx.beginPath(); cx.arc(x, y, 8 / v.s, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 2.5 / v.s; cx.stroke(); } }
      }
      function peint() {
        bg.querySelectorAll('[data-o]').forEach(b => { const on = b.dataset.o === outil; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        bg.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === (sel ? sel.c : coul)));
        bg.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', +b.dataset.k === (sel ? sel.k : taille)));
        q('#anU').disabled = !hist.length; q('#anV').disabled = !L.length; q('#anD').hidden = !sel;
        const t = !!sel && aTexte(sel); q('.an-tx').hidden = !t; if (t && inp.value !== (sel.s || '')) inp.value = sel.s || ''; if (t) inp.placeholder = sel.t === 'cote' ? 'Valeur, par exemple 2,10 m' : 'Votre texte';
        q('.an-aide').textContent = AIDE[outil]; dess();
      }
      const note = () => { hist.push(JSON.stringify(L)); if (hist.length > 50) hist.shift(); };
      /* un texte laissé vide n'est pas gardé ; une cote sans valeur l'est (simple repère de longueur) */
      const choisit = a => { if (sel && sel !== a && sel.t === 'texte' && !String(sel.s || '').trim()) L = L.filter(x => x !== sel); sel = a; };
      const annule = () => { if (!hist.length) return; L = JSON.parse(hist.pop()); sel = null; peint(); };
      const supprime = () => { if (!sel) return; note(); L = L.filter(x => x !== sel); sel = null; peint(); };
      /* pointeur : position dans la photo, limitée à ses bords */
      const pos = (e, libre) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - v.x) / v.s, y = (e.clientY - r.top - v.y) / v.s; return libre ? { x, y } : { x: Math.max(0, Math.min(W, x)), y: Math.max(0, Math.min(H, y)) }; };
      const dSeg = (m, a) => { const dx = a.x2 - a.x1, dy = a.y2 - a.y1, t = Math.max(0, Math.min(1, ((m.x - a.x1) * dx + (m.y - a.y1) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(m.x - a.x1 - t * dx, m.y - a.y1 - t * dy); };
      function touche(m) {
        const tol = 18 / v.s;
        for (const a of [...L].reverse()) {
          if (a.t === 'fleche' || a.t === 'cote') { if (dSeg(m, a) < tol + 6 * unite(W, H, a.k)) return a; continue; }
          const b = boite(a, W, H); if (m.x > b[0] - tol && m.x < b[2] + tol && m.y > b[1] - tol && m.y < b[3] + tol) return a;
        } return null;
      }
      const doigts = new Map(); let geste = null, pince = null;
      const ecart = () => { const [a, b] = [...doigts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
      const zoom = (s, x, y) => { const min = Math.min(st.clientWidth / W, st.clientHeight / H); s = Math.max(min, Math.min(min * 12, s)); v.x = x - (x - v.x) * s / v.s; v.y = y - (y - v.y) * s / v.s; v.s = s; ajuste = s <= min * 1.001; if (ajuste) cadre(); };
      const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      cv.onpointerdown = e => {
        if (e.button) return; e.preventDefault(); if (document.activeElement === inp) inp.blur(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} doigts.set(e.pointerId, local(e));
        if (doigts.size === 2) { if (geste && geste.avant != null) { L = JSON.parse(geste.avant); sel = null; } geste = null; pince = ecart(); return peint(); }
        if (doigts.size > 2) return;
        const m = pos(e), avant = JSON.stringify(L);
        if (sel) { const h = poignees(sel).map(([n, x, y]) => [Math.hypot(m.x - x, m.y - y), n]).sort((a, b) => a[0] - b[0])[0]; if (h && h[0] < 20 / v.s) { geste = { type: 'bout', n: h[1], avant }; return; } }
        if (outil === 'sel') { const a = touche(m); choisit(a); geste = a ? { type: 'depl', m, o: { ...a }, avant: JSON.stringify(L) } : { type: 'vue', p: local(e), x: v.x, y: v.y }; return peint(); }
        choisit(null); const net = JSON.stringify(L); geste = { type: 'neuf', m, avant: net };
        const a = { t: outil, x1: m.x, y1: m.y, x2: m.x, y2: m.y, c: coul, k: taille }; if (aTexte(a)) a.s = ''; L.push(a); sel = a; dess();
      };
      cv.onpointermove = e => {
        if (!doigts.has(e.pointerId)) return; doigts.set(e.pointerId, local(e));
        if (pince && doigts.size === 2) { const n = ecart(); v.x += n.x - pince.x; v.y += n.y - pince.y; zoom(v.s * n.d / pince.d, n.x, n.y); pince = n; return dess(); }
        if (!geste) return; const m = pos(e);
        if (geste.type === 'vue') { if (!ajuste) { const l = local(e); v.x = geste.x + l.x - geste.p.x; v.y = geste.y + l.y - geste.p.y; } }
        else if (geste.type === 'bout') { sel['x' + geste.n] = m.x; sel['y' + geste.n] = m.y; }
        else if (geste.type === 'depl') { const l = pos(e, true), b = boite(geste.o, W, H), dx = Math.max(-b[0], Math.min(W - b[2], l.x - geste.m.x)), dy = Math.max(-b[1], Math.min(H - b[3], l.y - geste.m.y)); for (const n of [1, 2]) { sel['x' + n] = geste.o['x' + n] + dx; sel['y' + n] = geste.o['y' + n] + dy; } }
        else if (geste.type === 'neuf') { sel.x2 = m.x; sel.y2 = m.y; if (sel.t === 'texte') { sel.x1 = m.x; sel.y1 = m.y; } }
        dess();
      };
      cv.onpointerup = cv.onpointercancel = e => {
        if (!doigts.delete(e.pointerId)) return; if (doigts.size < 2) pince = null; const g = geste; geste = null; if (!g || g.avant == null) return;
        if (g.type === 'neuf') {
          if (sel.t !== 'texte' && Math.hypot(sel.x2 - sel.x1, sel.y2 - sel.y1) * v.s < 12) { L = JSON.parse(g.avant); sel = null; return peint(); } // simple toucher : rien à tracer
          outil = 'sel'; // retour à la sélection après chaque tracé
        }
        if (JSON.stringify(L) !== g.avant) hist.push(g.avant); peint(); if (g.type === 'neuf' && aTexte(sel)) inp.focus();
      };
      cv.onwheel = e => { e.preventDefault(); const l = local(e); zoom(v.s * Math.exp(-e.deltaY * .0015), l.x, l.y); dess(); };
      bg.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { outil = b.dataset.o; choisit(null); peint(); });
      bg.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { coul = b.dataset.c; if (sel && sel.c !== coul) { note(); sel.c = coul; } peint(); });
      bg.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { taille = +b.dataset.k; if (sel && sel.k !== taille) { note(); sel.k = taille; cale(sel, W, H); } peint(); });
      let saisie = null; inp.onfocus = () => { saisie = JSON.stringify(L); }; inp.oninput = () => { if (sel) { sel.s = inp.value; cale(sel, W, H); if (saisie != null) { hist.push(saisie); saisie = null; q('#anU').disabled = false; } dess(); } };
      const valide = () => { inp.blur(); choisit(null); peint(); }; inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); valide(); } }; q('#anSo').onclick = valide;
      q('#anU').onclick = annule; q('#anD').onclick = supprime; q('#anV').onclick = () => { note(); L = []; sel = null; peint(); };
      const ferme = ok => { if (fini) return; fini = true; ro.disconnect(); window.removeEventListener('keydown', clavier, true); bg.remove(); document.body.style.overflow = debord; if (bm.close) bm.close(); res(ok); };
      const quitte = () => { choisit(null); if (JSON.stringify(L) !== depart && !confirm('Quitter sans enregistrer les annotations ?')) return peint(); ferme(false); };
      q('#anX').onclick = quitte;
      q('#anOk').onclick = async () => { choisit(null); if (JSON.stringify(L) === depart) return ferme(false); const b = q('#anOk'); b.disabled = true; try { await enregistre(p, L, bm); ferme(true); } catch (e) { console.warn('annotation', e); b.disabled = false; toast('Enregistrement impossible : ' + (e.message || e), 4000); } };
      /* clavier : traité ici avant l'annulation générale (ts-undo.js), qui ne doit pas agir derrière l'éditeur */
      const clavier = e => {
        const champ = document.activeElement === inp;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (sel) { inp.blur(); choisit(null); peint(); } else quitte(); }
        else if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) { e.stopPropagation(); if (!champ) { e.preventDefault(); if (e.key.toLowerCase() === 'z' && !e.shiftKey) annule(); } }
        else if ((e.key === 'Delete' || e.key === 'Backspace') && !champ && sel) { e.preventDefault(); supprime(); }
      };
      window.addEventListener('keydown', clavier, true);
      const ro = new ResizeObserver(cadre); ro.observe(st); cadre(); peint(); q('#anOk').focus({ preventScroll: true });
    });
  }
  return { ouvre, dessine };
})();
