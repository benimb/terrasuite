/* TerraChantier : dictée des textes (questions du CR, photos, réserves). Le bouton « Dicter » se place sous les champs concernés ;
   la transcription est celle du navigateur (Web Speech API) : sur l'appareil quand il sait le faire en français, sinon par le service de son éditeur. Le son n'est jamais enregistré par TerraSuite. */
'use strict';
const Dictee = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const CHAMPS = 'input[data-ok=titre], textarea#fTx, textarea[data-ok=texte], textarea[data-k=approbTxt], textarea[data-k=description], textarea[data-k=commentaire]';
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
  const cleDe = t => t.id ? '#' + t.id : (t.closest('[data-o]') ? `[data-o="${t.closest('[data-o]').dataset.o}"] ` : '') + (t.dataset.ok ? `[data-ok="${t.dataset.ok}"]` : `textarea[data-k="${t.dataset.k}"]`);
  const champ = () => S && document.querySelector(S.cle);
  const barre = t => { const a = t.closest('label') || t; return a.nextElementSibling && a.nextElementSibling.matches('.dictee') ? a.nextElementSibling : null; };
  /* titre : bouton réduit au micro, au bout de la ligne ; message sous la ligne */
  const zone = b => b.querySelector('.dic-et') || (b.parentElement.nextElementSibling && b.parentElement.nextElementSibling.matches('.dic-et') ? b.parentElement.nextElementSibling : null);
  function etat(txt, cls = '') { const t = champ(), b = t && barre(t); if (!b) return; const s = zone(b); if (!s) return; s.textContent = txt; s.className = 'dic-et small ' + (cls || 'muted'); }
  function peint() { document.querySelectorAll('.dictee').forEach(b => { const on = !!(S && !S.stop && b.dataset.cle === S.cle), x = b.querySelector('button'); if (x.classList.contains('on') === on) return; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); const n = b.classList.contains('dic-mini') ? (on ? 'Arrêter la dictée' : 'Dicter le titre') : ''; if (n) x.setAttribute('aria-label', n); else x.querySelector('span').textContent = on ? 'Arrêter' : 'Dicter'; }); }
  function ecrit(m) {
    const t = champ(); if (!t) return; if (t.value !== S.dit) { S.avant = t.value; S.apres = ''; } // corrigé au clavier pendant la dictée : on reprend à la fin
    if (t.tagName === 'INPUT') m = m.replace(/\s*\n\s*/g, ' ').replace(/\s*\.\s*$/, ''); // un titre tient sur une ligne, sans point final
    S.avant = joint(S.avant, m); const v = S.avant + (S.apres && !/^\s/.test(S.apres) && !/\s$/.test(S.avant) ? ' ' : '') + S.apres;
    t.value = v; S.dit = t.value; t.dispatchEvent(new Event('input', { bubbles: true }));
    const h = t.scrollHeight; if (t.tagName !== 'INPUT' && h > t.clientHeight) t.style.height = Math.min(h + 4, 420) + 'px';
  }
  const MSG = { 'not-allowed': 'Micro refusé : autorisez-le pour ce site dans les réglages du navigateur, puis recommencez.', 'service-not-allowed': 'La dictée est désactivée dans ce navigateur. Utilisez le micro du clavier, ou Chrome ou Edge.', 'audio-capture': 'Aucun micro trouvé sur cet appareil.', network: 'Service de dictée injoignable : vérifiez le réseau. Hors réseau, écrivez le texte ou utilisez le micro du clavier.', 'language-not-supported': 'Ce navigateur ne sait pas dicter en français.' };
  function arrete() { if (!S || S.stop) return; S.stop = true; clearTimeout(S.veille); const s = S; try { s.rec.stop(); } catch (e) { } peint(); etat(''); setTimeout(() => { if (S === s) S = null; }, 2500); /* le dernier morceau arrive après l'arrêt */ }
  function veille(ms = 60000) { clearTimeout(S.veille); S.veille = setTimeout(() => { arrete(); toast('Dictée arrêtée : rien entendu depuis une minute.'); }, ms); }
  async function lance(t) {
    if (S) { const s = S; arrete(); S = null; try { s.rec.abort(); } catch (e) { } }
    const pos = document.activeElement === t || t.selectionStart > 0 ? t.selectionStart : t.value.length;
    let local = false; const ff = /Firefox\//.test(navigator.userAgent); /* Firefox : toujours sur l'appareil, il demande lui-même à télécharger son modèle la première fois */ try { if (!ff && SR.available) local = (await SR.available({ langs: ['fr-FR'], processLocally: true })) === 'available'; } catch (e) { }
    if (!local && !ff) { let vu = ''; try { vu = localStorage.getItem('tc-dictee-ok'); } catch (e) { }
      if (!vu) { if (!confirm('La voix est transcrite par le service de votre navigateur (Google pour Chrome, Microsoft pour Edge, Apple pour Safari) : le son lui est envoyé pendant la dictée. TerraSuite ne garde que le texte.\n\nCommencer la dictée ?')) return; try { localStorage.setItem('tc-dictee-ok', '1'); } catch (e) { } } }
    const s = S = { cle: cleDe(t), stop: false, avant: t.value.slice(0, pos), apres: t.value.slice(pos), dit: t.value, erreurs: 0 };
    const depart = () => {
      const r = s.rec = new SR(); r.lang = 'fr-FR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = !/Android/i.test(navigator.userAgent); // Android répète les phrases en écoute continue : on relance à chaque pause
      if (local) try { r.processLocally = true; } catch (e) { }
      const faits = new Set(); let fatal = '';
      r.onstart = () => { if (S === s && !s.stop) etat('Je vous écoute…', 'dic-on'); };
      r.onresult = e => { if (S !== s || s.clos) return; let prov = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) { if (!faits.has(i)) { faits.add(i); s.erreurs = 0; ecrit(propre(x[0].transcript)); } } else prov += x[0].transcript; } s.prov = prov; if (!s.stop) { veille(); etat(prov.trim() ? '… ' + prov.trim() : 'Je vous écoute…', 'dic-on'); } };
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
    document.querySelectorAll(CHAMPS).forEach(t => { if (t.readOnly || t.disabled || barre(t)) return;
      const b = document.createElement('div'); b.className = 'dictee'; b.dataset.cle = cleDe(t); const titre = t.tagName === 'INPUT'; if (titre) b.classList.add('dic-mini');
      b.innerHTML = titre ? `<button type="button" class="btn sm" aria-pressed="false" aria-label="Dicter le titre" title="Dicter le titre">${MIC}</button>` : `<button type="button" class="btn sm" aria-pressed="false" title="Dicter le texte : dites « virgule », « point », « à la ligne »">${MIC}<span>Dicter</span></button><span class="dic-et small muted" aria-live="polite"></span>`;
      b.querySelector('button').onclick = () => { const c = document.querySelector(b.dataset.cle); if (!c) return;
        if (!SR) { const e = zone(b); if (!e) return; e.className = 'dic-et small dic-ko'; e.textContent = 'Ce navigateur ne sait pas dicter. Sur téléphone, utilisez Chrome, Safari ou le micro du clavier ; sur PC ou tablette, un Firefox à jour, Chrome ou Edge.'; return; }
        if (S && !S.stop && S.cle === b.dataset.cle) arrete(); else lance(c); };
      (t.closest('label') || t).after(b); if (titre) { const m = document.createElement('div'); m.className = 'dic-et small muted'; m.setAttribute('aria-live', 'polite'); b.parentElement.after(m); } });
    if (S) { if (!S.stop && !champ()) arrete(); peint(); }
  }
  /* un autre bouton est touché pendant la dictée (Enregistrer, Photo…) : le morceau en cours est écrit avant que l'action ne parte */
  document.addEventListener('click', e => { if (!S || !e.target.closest || !e.target.closest('button,a') || e.target.closest('.dictee')) return; const p = (S.prov || '').trim(); if (p && !S.clos) { S.clos = true; ecrit(propre(p)); } arrete(); }, true);
  let prevu = 0; new MutationObserver(() => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; pose(); }); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) arrete(); }); // écran éteint ou autre application : le micro se coupe
  pose();
  return { propre, joint, arrete };
})();
