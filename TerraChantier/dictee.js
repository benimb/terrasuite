/* TerraChantier : dictée des textes (questions du CR, photos, réserves). Le bouton « Dicter » se place sous les champs concernés ;
   la transcription est celle du navigateur (Web Speech API) : sur l'appareil quand il sait le faire en français, sinon par le service de son éditeur. Le son n'est jamais enregistré par TerraSuite. */
'use strict';
const Dictee = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  /* tout champ où l'on écrit, et les choix marqués data-dic ; pas les codes, numéros, clés et adresses électroniques, que la voix rend mal */
  const CHAMPS = 'textarea, input[type=text], input[type=search], [data-dic]', SAUF = '[inputmode=numeric], [inputmode=decimal], #syK, #cCode, [data-cf=siret], [data-cf=ordre], [data-cf=lots], [data-lk=num], [data-f=code]';
  const MIC = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const NB = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };
  let S = null; // dictée en cours : { cle, rec, stop, avant, apres, dit, veille }

  /* ponctuation dite et niveaux. « point » et « deux points » ne valent ponctuation qu'en fin de phrase : « point lumineux », « deux points d'eau » restent des mots */
  function propre(t) {
    t = ' ' + String(t || '').replace(/\s+/g, ' ').trim() + ' ';
    t = t.replace(/ (?:r|air|aire|erre|ère) ?(plus|moins|\+|-) ?(\d{1,2}|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)(?= )/gi, (m, s, n) => ' R' + (/plus|\+/i.test(s) ? '+' : '-') + (NB[n.toLowerCase()] || n));
    t = t.replace(/ point (?:et )?(?:à la ligne|nouvelle ligne)(?= )/gi, '.\n').replace(/ (?:à la ligne|nouvelle ligne)(?= )/gi, '\n')
      .replace(/ point[- ]virgule(?= )/gi, ' ;').replace(/ virgule(?= )/gi, ',').replace(/ point d['’ ]interrogation(?= )/gi, ' ?').replace(/ point d['’ ]exclamation(?= )/gi, ' !')
      .replace(/ ouvre[rz]? (?:la |les )?parenthèses? /gi, ' (').replace(/ ferme[rz]? (?:la |les )?parenthèses?(?= )/gi, ')')
      .replace(/ deux[- ]points $/i, ' : ').replace(/ (\S+) point $/i, (m, a) => /^(?:au|le|un|du|ce|mise|mises|mettre|chaque|quel|de|en|premier|second|dernier|même)$/i.test(a) ? m : ' ' + a + '. ');
    return t.replace(/[ ]*\n[ ]*/g, '\n').replace(/^ +| +$/g, '');
  }
  /* ajoute un morceau à la suite : espace et majuscule selon ce qui précède */
  function joint(avant, m) {
    if (!m) return avant; const fin = avant.replace(/[ ]+$/, '');
    if (!fin || /[.!?\n]$/.test(fin)) m = m.replace(/^(\s*)(\p{Ll})/u, (x, a, b) => a + b.toUpperCase());
    m = m.replace(/([.!?]\s+|\n)(\p{Ll})/gu, (x, a, b) => a + b.toUpperCase());
    return !fin || /\n$/.test(fin) || /^[\n,.)]/.test(m) || /\($/.test(fin) ? fin + m : fin + ' ' + m;
  }
  /* de quoi retrouver le même champ si la page est redessinée pendant la dictée */
  const cleDe = t => { const a = t.id ? '#' + t.id : [...t.attributes].filter(x => x.name.startsWith('data-')).map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join(''); if (!a) return ''; const o = t.closest('[data-o]'); return (o ? `[data-o="${o.dataset.o}"] ` : '') + a; };
  const champ = () => { if (!S) return null; if (!S.el || !S.el.isConnected) { const L = S.cle ? [...document.querySelectorAll(S.cle)] : []; S.el = L.length === 1 ? L[0] : null; } return S.el; }; // page redessinée : même champ, nouvel élément
  const barre = t => t._dic && t._dic.isConnected ? t._dic : null;
  /* champs à choisir (lot, destinataire, émetteur) : on cherche dans la liste ce qui a été dit. Mots rapprochés malgré une lettre près ou une autre terminaison (plâtrier, plâtrerie) ;
     un mot propre à un seul nom suffit, un mot commun à plusieurs ne tranche pas */
  const VIDES = new Set('le la les l de du des d et a au aux pour en lot lots entreprise societe sarl sas monsieur madame m mme destinataire destinataires emetteur part c est'.split(' '));
  const NBL = { zero: 0, un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20 };
  const motsDe = s => norm(s).replace(/œ/g, 'oe').split(/[^a-z0-9]+/).filter(w => w && !VIDES.has(w));
  function ecart(a, b) { let L = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const N = [i]; for (let j = 1; j <= b.length; j++) N[j] = Math.min(L[j] + 1, N[j - 1] + 1, L[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); L = N; } return L[b.length]; }
  function proche(a, b) { if (a === b) return true; const m = Math.min(a.length, b.length), g = Math.max(a.length, b.length); if (m < 4) return false; let k = 0; while (k < m && a[k] === b[k]) k++; return (k >= 5 && (k === m || k / g >= .55)) || (m >= 5 && g - m < 3 && ecart(a, b) <= (m >= 8 ? 2 : 1)); }
  function trouve(dit, liste) {
    const W = motsDe(dit), C = liste.map(c => ({ ...c, w: [...new Set(motsDe(c.noms.join(' ')))] })); if (!W.length) return { oui: [], doute: [] };
    const colle = W.join(''), vus = W.map(w => C.filter(c => c.w.some(x => proche(w, x))));
    const oui = C.filter(c => vus.some(v => v.length === 1 && v[0] === c) || (colle.length > 5 && motsDe(c.noms[0]).join('') === colle));
    /* mots partagés : départagés par le nombre de mots reconnus */
    if (!oui.length) { const n = C.map(c => vus.filter(v => v.includes(c)).length), mx = Math.max(0, ...n); const T = C.filter((c, i) => mx && n[i] === mx); return T.length === 1 ? { oui: T, doute: [] } : { oui: [], doute: T }; }
    return { oui, doute: [] };
  }
  function listeDe(k) { const L = lotsOf(); if (k === 'lot') return L.map(l => ({ id: l.id, noms: [l.nom || ''], code: l.code, aff: lotLabel(l.id) }));
    return intervenants().map(e => ({ id: e.id, noms: [e.nom || '', e.contact || '', e.role === 'ENT' ? '' : e.role + ' ' + roleName(e.role), ...L.filter(l => l.entrepriseId === e.id).map(l => l.nom)], aff: e.nom || '?' })); }
  function choisit(el, dits) {
    const k = el.dataset.dic, L = listeDe(k).filter(c => k === 'dest' ? el.querySelector(`[data-dst="${c.id}"]`) : [...el.options].some(o => o.value === c.id)); let doute = [];
    for (const dit of dits) {
      let R = null; if (k === 'lot') { const m = norm(dit).match(/\d+/), W = norm(dit).split(/[^a-z0-9]+/).filter(w => w && !VIDES.has(w)), n = m ? +m[0] : W.length && W.every(w => w in NBL) ? NBL[W[W.length - 1]] : null, c = n == null ? null : L.find(x => /^\d+$/.test(x.code || '') && +x.code === n); if (c) R = { oui: [c], doute: [] }; }
      R = R || trouve(dit.replace(/^\s*(enl[eè]ve[rz]?|retire[rz]?|supprime[rz]?)\s/i, ''), L);
      if (R.oui.length && (k === 'dest' || R.oui.length === 1)) {
        if (k !== 'dest') { el.value = R.oui[0].id; el.dispatchEvent(new Event('change', { bubbles: true })); return { ok: true, m: 'Choisi : ' + R.oui[0].aff }; }
        const ote = /^\s*(enl[eè]ve|retire|supprime)/i.test(dit); for (const c of R.oui) { const b = el.querySelector(`[data-dst="${c.id}"]`); if (b.classList.contains('on') === ote) b.click(); }
        return { ok: true, m: (ote ? 'Retiré : ' : 'Destinataire : ') + R.oui.map(c => c.aff).join(', ') }; }
      if (!doute.length) doute = R.oui.length > 1 ? R.oui : R.doute;
    }
    return { ok: false, m: doute.length > 1 ? `« ${dits[0].trim()} » : précisez, ${doute.slice(0, 4).map(c => c.aff).join(' ou ')} ?` : `« ${dits[0].trim()} » : rien de tel dans la liste. Redites, ou touchez votre choix.` };
  }
  /* bouton réduit au micro, à droite de chaque champ ; message sous le champ */
  const zone = b => b._zone;
  function etat(txt, cls = '') { const t = champ(), b = t && barre(t); if (!b) return; const s = zone(b); if (!s) return; s.textContent = txt; s.className = 'dic-et small ' + (cls || 'muted'); }
  function peint() { document.querySelectorAll('.dictee').forEach(b => { const c = S && !S.stop && champ(), on = !!(c && c._dic === b), x = b.querySelector('button'); if (x.classList.contains('on') === on) return; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); x.setAttribute('aria-label', on ? 'Arrêter la dictée' : b._nom); }); }
  function ecrit(m) {
    const t = champ(); if (!t) return; if (t.value !== S.dit) { S.avant = t.value; S.apres = ''; } // corrigé au clavier pendant la dictée : on reprend à la fin
    if (t.tagName === 'INPUT') m = m.replace(/\s*\n\s*/g, ' ').replace(/\s*\.\s*$/, ''); // un titre tient sur une ligne, sans point final
    S.ecrit = true; S.avant = joint(S.avant, m); const v = S.avant + (S.apres && !/^\s/.test(S.apres) && !/\s$/.test(S.avant) ? ' ' : '') + S.apres;
    t.value = v; S.dit = t.value; t.dispatchEvent(new Event('input', { bubbles: true })); if (S.stop) fini(t);
    const h = t.scrollHeight; if (t.tagName !== 'INPUT' && h > t.clientHeight) t.style.height = Math.min(h + 4, 420) + 'px';
  }
  const MSG = { 'not-allowed': 'Micro refusé : autorisez-le pour ce site dans les réglages du navigateur, puis recommencez.', 'service-not-allowed': 'La dictée est désactivée dans ce navigateur. Utilisez le micro du clavier, ou Chrome ou Edge.', 'audio-capture': 'Aucun micro trouvé sur cet appareil.', network: 'Service de dictée injoignable : vérifiez le réseau. Hors réseau, écrivez le texte ou utilisez le micro du clavier.', 'language-not-supported': 'Ce navigateur ne sait pas dicter en français.' };
  const fini = t => { if (t && !t.dataset.dic) t.dispatchEvent(new Event('change', { bubbles: true })); }; // certains champs ne s'enregistrent qu'à la sortie
  function arrete(msg = '') { if (!S || S.stop) return; S.stop = true; clearTimeout(S.veille); const s = S; try { s.rec.stop(); } catch (e) { } peint(); etat(msg); if (s.ecrit) fini(champ()); setTimeout(() => { if (S === s) S = null; }, 2500); /* le dernier morceau arrive après l'arrêt */ }
  function veille(ms = 60000) { clearTimeout(S.veille); S.veille = setTimeout(() => { arrete(); toast('Dictée arrêtée : rien entendu depuis une minute.'); }, ms); }
  async function lance(t) {
    if (S) { const s = S; arrete(); S = null; try { s.rec.abort(); } catch (e) { } }
    const el = t, choix = !!t.dataset.dic; if (choix) t = { dataset: t.dataset, value: '', selectionStart: 0 };
    const pos = document.activeElement === t || t.selectionStart > 0 ? t.selectionStart : t.value.length;
    let local = false; const ff = /Firefox\//.test(navigator.userAgent); /* Firefox : toujours sur l'appareil, il demande lui-même à télécharger son modèle la première fois */ try { if (!ff && SR.available) local = (await SR.available({ langs: ['fr-FR'], processLocally: true })) === 'available'; } catch (e) { }
    if (!local && !ff) { let vu = ''; try { vu = localStorage.getItem('tc-dictee-ok'); } catch (e) { }
      if (!vu) { if (!confirm('La voix est transcrite par le service de votre navigateur (Google pour Chrome, Microsoft pour Edge, Apple pour Safari) : le son lui est envoyé pendant la dictée. TerraSuite ne garde que le texte.\n\nCommencer la dictée ?')) return; try { localStorage.setItem('tc-dictee-ok', '1'); } catch (e) { } } }
    const ligne = !choix && el.tagName === 'INPUT', /* champ d'une ligne : la dictée remplace ; texte : elle s'ajoute */ s = S = { cle: cleDe(el), el, choix, stop: false, avant: ligne ? '' : t.value.slice(0, pos), apres: ligne ? '' : t.value.slice(pos), dit: t.value, erreurs: 0 };
    const depart = () => {
      const r = s.rec = new SR(); r.lang = 'fr-FR'; r.interimResults = true; r.maxAlternatives = choix ? 5 : 1; r.continuous = !/Android/i.test(navigator.userAgent); // Android répète les phrases en écoute continue : on relance à chaque pause
      if (local) try { r.processLocally = true; } catch (e) { }
      const faits = new Set(); let fatal = '';
      r.onstart = () => { if (S === s && !s.stop) etat('Je vous écoute…', 'dic-on'); };
      r.onresult = e => { if (S !== s || s.clos) return; let prov = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) { if (!faits.has(i)) { faits.add(i); s.erreurs = 0; if (choix) { const el = champ(), R = el && !s.stop0 && choisit(el, Array.from({ length: x.length || 1 }, (_, j) => x[j].transcript).filter(Boolean)); if (R && R.ok) { s.stop0 = true; s.prov = ''; arrete(R.m); return; } if (R) { veille(); etat(R.m, 'dic-ko'); s.prov = ''; return; } } else ecrit(propre(x[0].transcript)); } } else prov += x[0].transcript; } s.prov = prov; if (!s.stop) { veille(); etat(prov.trim() ? '… ' + prov.trim() : 'Je vous écoute…', 'dic-on'); } };
      r.onerror = e => { if (MSG[e.error]) fatal = MSG[e.error]; else if (e.error !== 'no-speech') s.erreurs++; };
      r.onend = () => { if (S !== s) return; if (s.stop) { S = null; peint(); return; }
        if (!champ()) { clearTimeout(s.veille); S = null; peint(); return; }
        if (fatal || s.erreurs > 3) { const m = fatal || 'La dictée s\'est interrompue. Recommencez.'; s.stop = true; clearTimeout(s.veille); peint(); etat(m, 'dic-ko'); S = null; return; }
        setTimeout(() => { if (S === s && !s.stop) try { depart(); } catch (e) { arrete(); } }, 150); };
      r.start();
    };
    try { depart(); veille(ff ? 600000 : 60000); peint(); etat(ff ? 'Autorisez le micro ; la première fois, Firefox demande à télécharger un modèle.' : 'Autorisez le micro si le navigateur le demande.'); } catch (e) { S = null; peint(); toast('Dictée impossible : ' + (e.message || e)); }
  }
  function pose() {
    document.querySelectorAll(CHAMPS).forEach(t => { if (t.readOnly || t.disabled || barre(t) || t.matches(SAUF)) return;
      const lab = t.closest('label'), nom = (t.getAttribute('aria-label') || (lab && lab.firstChild && lab.firstChild.nodeType === 3 && lab.firstChild.textContent) || t.placeholder || (t.dataset.dic === 'dest' ? 'Destinataire' : 'texte')).replace(/[ :]+$/, '').slice(0, 60);
      const b = document.createElement('div'); b.className = 'dictee'; b._nom = 'Dicter : ' + nom;
      b.innerHTML = `<button type="button" class="btn sm" aria-pressed="false" aria-label="${esc(b._nom)}" title="${t.tagName === 'TEXTAREA' ? 'Dicter : dites « virgule », « point », « à la ligne »' : 'Dicter'}">${MIC}</button>`;
      b.querySelector('button').onclick = () => { if (!t.isConnected) return;
        if (!SR) { const e = zone(b); e.className = 'dic-et small dic-ko'; e.textContent = 'Ce navigateur ne sait pas dicter. Sur téléphone, utilisez Chrome, Safari ou le micro du clavier ; sur PC ou tablette, un Firefox à jour, Chrome ou Edge.'; return; }
        if (S && !S.stop && S.el === t) arrete(); else lance(t); };
      const m = b._zone = document.createElement('div'), w = document.createElement('div'), g = document.createElement('div'), foc = document.activeElement === t, a = foc && t.selectionStart, z = foc && t.selectionEnd; m.className = 'dic-et small muted'; m.setAttribute('aria-live', 'polite');
      w.className = 'dicl'; g.className = 'dicg' + (t.classList.contains('grow') || t.style.flex ? ' grow' : ''); if (t.style.maxWidth) g.style.maxWidth = t.style.maxWidth; if (t.style.minWidth) g.style.minWidth = t.style.minWidth;
      t._dic = b; t.before(g); w.append(t, b); g.append(w, m); if (foc) { t.focus({ preventScroll: true }); try { t.setSelectionRange(a, z); } catch (e) { } } });
    if (S) { if (!S.stop && !champ()) arrete(); peint(); }
  }
  /* un autre bouton est touché pendant la dictée (Enregistrer, Photo…) : le morceau en cours est écrit avant que l'action ne parte */
  document.addEventListener('click', e => { if (!S || !e.isTrusted || !e.target.closest || !e.target.closest('button,a') || e.target.closest('.dictee')) return; const p = (S.prov || '').trim(); if (p && !S.clos && !S.choix) { S.clos = true; ecrit(propre(p)); } arrete(); }, true);
  let prevu = 0; new MutationObserver(() => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; pose(); }); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) arrete(); }); // écran éteint ou autre application : le micro se coupe
  pose();
  return { propre, joint, arrete };
})();
