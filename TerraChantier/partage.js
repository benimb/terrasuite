/* TerraChantier : accès des entreprises sans compte, version LT (étape 2 : écran de l'architecte).
   L'architecte choisit une entreprise, vérifie l'aperçu, publie une copie filtrée de ses questions et réserves, puis envoie le lien.
   Serveur : acces-entreprises.sql et relais/entreprise.ts. Une réponse ne modifie jamais les fiches du chantier.
   - Jamais proposés : les comptes-rendus internes (M) et MOE-MOA (A), les commentaires des réserves, les présences, les autres entreprises.
   - La clé du lien ne quitte pas l'appareil qui l'a créée : le serveur n'en reçoit que l'empreinte.
   - Photos : copies réduites, redessinées (sans position GPS ni données de l'appareil), dans un espace séparé.
   Écran masqué tant que la page des entreprises n'est pas en service ; essai : index.html?partage=1 (et ?partage=0 pour le masquer). */
'use strict';
const Partage = (() => {
  const PRET = false; // passera à true à la fin de l'étape 4
  const X = new URLSearchParams(location.search).get('partage'); try { if (X === '1') localStorage.setItem('ts-partage', '1'); else if (X === '0') localStorage.removeItem('ts-partage'); } catch (e) { }
  const visible = () => { try { return PRET || localStorage.getItem('ts-partage') === '1'; } catch (e) { return PRET; } };
  const CR_INTERNES = ['M', 'A'], PH_MAX = 10, PT_MAX = 200;
  const ents = () => intervenants().filter(e => e.role === 'ENT');
  const exemple = () => /^exemple$/i.test((S.ch.code || '').trim());
  const page = cle => (location.protocol.startsWith('http') ? new URL('../entreprise.html', location.href.split(/[?#]/)[0]).href : 'https://suite.terraform.archi/entreprise.html') + '#' + cle;

  /* ---- points d'une entreprise ---- */
  /* questions en cours du dernier CR de chaque type (une question absente du dernier CR n'est plus suivie) ; photos de la question depuis sa première apparition */
  function points(e) {
    const P = [], der = {}; for (const v of S.visites) { const t = vType(v); if (!CR_INTERNES.includes(t) && (!der[t] || v.numero > der[t].numero)) der[t] = v; }
    for (const v of Object.values(der).sort((a, b) => (a.date || '').localeCompare(b.date || ''))) for (const o of v.observations || []) {
      const d = qDest(o); if (o.statut !== 'afaire' || !(o.texte || o.titre || '').trim() || !(d.includes(e.id) || d.includes('TOUS'))) continue;
      const ph = [...new Set(S.visites.filter(x => vType(x) === vType(v)).sort((a, b) => a.numero - b.numero).flatMap(x => (x.observations || []).filter(y => (o.qid && y.qid === o.qid) || y === o).flatMap(y => y.photoIds || [])))].map(photoById).filter(Boolean);
      P.push({ type: 'question', ref: o.qid || o.id, numero: qNum(o), texte: [o.titre, o.texte].filter(x => (x || '').trim()).join('\n'), local: (o.localisation || '').trim() || [...new Set(ph.map(phLoc).filter(Boolean))].join(' ; '), echeance: o.echeance, etat: OBS_ST.afaire, ph, tous: !d.includes(e.id), src: crName(v) });
    }
    for (const r of S.reserves) { if (r.statut === 'levee' || !(r.description || '').trim() || lotEnt(r.lotId) !== e.id) continue;
      P.push({ type: 'reserve', ref: r.id, numero: String(r.numero), texte: r.description, local: [(planById(r.planId) || {}).nom, r.localisation].filter(Boolean).join(' · '), echeance: r.echeance, etat: RES_ST[r.statut] || '', ph: (r.photoIds || []).map(photoById).filter(Boolean), tous: false, src: '' }); }
    for (const p of P) if (!/^\d{4}-\d{2}-\d{2}$/.test(p.echeance || '')) p.echeance = '';
    return P;
  }
  const compte = (P, tous) => { const g = tous ? P.filter(p => p.tous).length : 0, q = P.filter(p => p.type === 'question').length - g, r = P.length - q - g; return [q && `${q} question${q > 1 ? 's' : ''}`, r && `${r} réserve${r > 1 ? 's' : ''}`, g && `${g} question${g > 1 ? 's' : ''} adressée${g > 1 ? 's' : ''} à tous`].filter(Boolean).join(' · ') || 'Rien à partager'; };

  /* ---- choix gardés d'une publication à l'autre (points et photos retirés), partagés entre les appareils de l'agence ---- */
  const docId = e => TSLink.docId('chantier', 'partages', S.ch.id + '|' + e.id);
  async function choix(e) { const d = await DB.get('docs', docId(e)); const x = (d && !d.deleted && d.data) || {}; return { sansPoints: x.sansPoints || [], sansPhotos: x.sansPhotos || [], avecTous: x.avecTous || [], fichiers: x.fichiers || {}, neuf: !d }; }
  const gardeChoix = (e, data) => DB.silent(() => DB.put('docs', { id: docId(e), app: 'chantier', coll: 'partages', rid: S.ch.id + '|' + e.id, projetId: S.ch.projetId || null, chantierId: S.ch.id, data, h: '', deleted: false })).then(() => Sync.soon());

  /* ---- clé : 256 bits, gardée sur cet appareil seulement ---- */
  const nouvelleCle = () => { for (;;) { const k = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); if (/^[A-Za-z0-9].*[A-Za-z0-9]$/.test(k)) return k; } }; // ni tiret ni souligné aux bouts : les messageries couperaient le lien
  const empreinte = async cle => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cle)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const cleDe = id => DB.meta('acces:' + id), gardeCle = (id, cle) => DB.meta('acces:' + id, cle);
  /* coupure pendant une publication avec une nouvelle clé : la date de publication du serveur dit si elle a été prise en compte */
  async function reprend(a) { const k = 'acces:' + a.id + ':attente', x = await DB.meta(k); if (!x) return; if (a.publie_at !== x.avant) await gardeCle(a.id, x.cle); await DB.meta(k, null); }

  /* ---- serveur ---- */
  async function serveur() {
    if (exemple()) throw new Error("Le projet exemple ne se partage pas : aucun lien réel n'est créé.");
    if (!navigator.onLine) throw new Error('Hors réseau : le partage demande une connexion.');
    const c = typeof TSA !== 'undefined' && await TSA.client(), p = c && await TSA.profil();
    if (!p || !p.agence) throw new Error('Connectez-vous à votre compte TerraSuite et rejoignez votre agence pour partager.');
    return { c, ag: p.agence.id };
  }
  const oui = r => { if (r.error) throw new Error(r.error.message || 'serveur injoignable'); return r.data; };
  const COLS = 'id, projet_id, entreprise_id, entreprise_nom, publie_at, expire_at, revoque_at, ouvert_at';
  const acces = async c => oui(await c.from('ts_acces').select(COLS).eq('projet_id', S.ch.id));
  const etat = a => !a ? 'aucun' : a.revoque_at ? 'revoque' : new Date(a.expire_at) <= new Date() ? 'expire' : 'actif';

  /* copie d'une photo pour l'entreprise : 1280 px, redessinée, moins de 1 Mo */
  async function copie(p) {
    let b = await DB.getBlob(p.blobId); if (!b) b = await Sync.fetchBlob(p.blobId); if (!b) return null;
    for (const [m, q] of [[1280, .74], [1024, .6], [800, .5]]) { const r = await shrinkImage(b, m, q); if (r.blob && r.blob.type === 'image/jpeg' && r.blob.size < 1e6) return r.blob; } return null;
  }

  /* publication : dépose les photos nouvelles, puis remplace la copie partagée ; rend { id, cle, points, photosManquantes } */
  async function publie(e, a, P, ch, neuve, note = () => { }) {
    const { c, ag } = await serveur(), id = a ? a.id : crypto.randomUUID(); let cle = a ? await cleDe(id) : null;
    const refaire = !a || neuve || a.revoque_at; if (refaire) cle = nouvelleCle();
    const enPlace = new Set(a ? oui(await c.from('ts_acces_points').select('photos').eq('acces_id', id)).flatMap(x => x.photos || []) : []), F = {}; let manque = 0, k = 0;
    const N = P.reduce((s, p) => s + p.ph.length, 0), liste = [];
    for (const p of P) { const photos = [];
      for (const f of p.ph) { note(`Photos : ${++k} sur ${N}…`); let chemin = F[f.blobId] || (enPlace.has(ch.fichiers[f.blobId]) ? ch.fichiers[f.blobId] : '');
        if (!chemin) { const b = await copie(f); if (!b) { manque++; continue; } chemin = `${ag}/${id}/${crypto.randomUUID()}.jpg`; const r = await c.storage.from('tc-partage').upload(chemin, b, { contentType: 'image/jpeg' }); if (r.error) throw new Error('Envoi des photos interrompu : ' + r.error.message); }
        F[f.blobId] = chemin; photos.push(chemin); }
      liste.push({ type: p.type, ref: p.ref, numero: p.numero, texte: p.texte, local: p.local, echeance: p.echeance, etat: p.etat, photos }); }
    note('Publication…'); if (refaire) await gardeCle(id + ':attente', { cle, avant: a ? a.publie_at : null }); // gardée avant l'envoi : une coupure ne la perd pas
    oui(await c.rpc('ts_acces_publier', { p_acces: id, p_projet: S.ch.id, p_projet_nom: S.ch.nom || 'Chantier', p_entreprise: e.id, p_entreprise_nom: e.nom || 'Entreprise', p_points: liste, p_empreinte: refaire ? await empreinte(cle) : null }));
    if (refaire) { await gardeCle(id, cle); await gardeCle(id + ':attente', null); }
    ch.fichiers = F; delete ch.neuf; await gardeChoix(e, ch); return { id, cle, points: P.length, manque };
  }
  const revoque = async id => { const { c } = await serveur(); oui(await c.rpc('ts_acces_revoquer', { p_acces: id })); await gardeCle(id, null); };
  /* entreprise retirée du chantier : son lien est révoqué d'office (au retrait, sinon à l'ouverture de cet écran) */
  async function menage(L) { const V = new Set(((S.ch && S.ch.entreprises) || []).map(e => e.id)); let n = 0; for (const a of L) if (etat(a) === 'actif' && !V.has(a.entreprise_id)) { await revoque(a.id); a.revoque_at = new Date().toISOString(); n++; toast(`${a.entreprise_nom} ne fait plus partie du chantier : lien révoqué`, 4000); } return n; }
  async function retrait() { if (!visible() || !navigator.onLine || exemple()) return; try { const { c } = await serveur(); await menage(await acces(c)); } catch (e) { console.warn('partage', e); } }
  /* chantier supprimé : liens, copies et réponses supprimés du serveur */
  async function supprime(chantierId) { try { const { c } = await serveur(); oui(await c.rpc('ts_acces_supprimer_projet', { p_projet: chantierId })); } catch (e) { console.warn('partage', e); } }

  /* ---- liste des entreprises ---- */
  async function ouvre() {
    const sh = sheet('Partager avec les entreprises', '<div class="hint">Chaque entreprise reçoit un lien vers ses seules questions et réserves. Elle répond par un texte et des photos, sans compte. Elle ne voit ni les comptes-rendus, ni les plans, ni les autres entreprises. Vous gardez seul la décision de régler une question ou de lever une réserve.</div><div class="hint pa-err" id="paErr" role="alert" hidden></div><div class="list" id="paL"><div class="hint">Lecture des liens…</div></div>', '<button class="btn" data-close>Fermer</button>', { wide: true });
    const peint = async () => {
      let L = [], err = ''; try { const { c } = await serveur(); L = await acces(c); for (const a of L) await reprend(a); await menage(L); } catch (x) { err = x.message || String(x); } if (!sh.bg.isConnected) return;
      const er = $('#paErr', sh.el); er.hidden = !err; er.textContent = err; const par = new Map(L.map(a => [a.entreprise_id, a])), H = [];
      for (const e of ents()) { const P = points(e), a = par.get(e.id), t = etat(a), cle = a && t === 'actif' ? await cleDe(a.id) : null, lots = lotsOf().filter(l => l.entrepriseId === e.id).map(l => l.code).join(', ');
        const st = { aucun: ['Pas encore partagé', ''], actif: [`Lien valable jusqu'au ${fmtD(a && a.expire_at)}`, 'ok'], expire: [`Lien expiré le ${fmtD(a && a.expire_at)}`, 'ko'], revoque: [`Lien révoqué le ${fmtD(a && a.revoque_at)}`, 'ko'] }[t];
        H.push(`<div class="card pa-e" data-e="${esc(e.id)}"><div class="grow"><b>${esc(e.nom || '(sans nom)')}</b>${lots ? ` <span class="small muted">lot ${esc(lots)}</span>` : ''}<div class="small muted">${compte(P, true)}</div>
          <div class="small"><span class="pa-st ${st[1]}">${esc(st[0])}</span>${a ? ` <span class="muted">· publié le ${fmtD(a.publie_at)} · ${a.ouvert_at ? 'ouvert le ' + fmtD(a.ouvert_at) + ' à ' + fmtT(a.ouvert_at) : 'jamais ouvert'}</span>` : ''}</div>
          ${t === 'actif' && !cle ? '<div class="hint">Lien créé sur un autre appareil : il reste valable, mais ne peut être renvoyé que de là. « Nouveau lien » le remplace.</div>' : ''}</div>
          <div class="pa-b">${t === 'actif' && cle ? '<button class="btn pri" data-a="envoi">Envoyer le lien</button>' : ''}<button class="btn${t === 'actif' && cle ? '' : ' pri'}" data-a="prep"${P.length || t === 'actif' ? '' : ' disabled'}>${t === 'actif' ? 'Mettre à jour' : 'Préparer'}</button>${t === 'actif' && !cle ? '<button class="btn" data-a="neuf">Nouveau lien</button>' : ''}${t === 'actif' ? '<button class="btn danger" data-a="rev">Révoquer</button>' : ''}</div></div>`); }
      $('#paL', sh.el).innerHTML = H.join('') || '<div class="empty"><b>Aucune entreprise</b>Ajoutez les entreprises et leurs lots dans « Intervenants et lots ».</div>';
      $$('.pa-e [data-a]', sh.el).forEach(b => b.onclick = async () => { const e = entById(b.closest('.pa-e').dataset.e), a = par.get(e.id);
        if (b.dataset.a === 'envoi') return envoi(e, await cleDe(a.id), a.expire_at);
        if (b.dataset.a === 'rev') { if (!confirm(`Révoquer le lien de ${e.nom} ? Il cessera aussitôt de fonctionner. Les réponses déjà reçues sont gardées.`)) return; b.disabled = true; try { await revoque(a.id); toast('Lien révoqué'); } catch (x) { toast('Révocation impossible : ' + x.message, 5000); } return peint(); }
        apercu(e, a, b.dataset.a === 'neuf', !!err, peint); });
    };
    await peint();
  }

  /* ---- aperçu : exactement ce que verra l'entreprise ---- */
  async function apercu(e, a, neuve, bloque, apres) {
    const ch = await choix(e), P = points(e), sansP = new Set(ch.sansPoints), sansF = new Set(ch.sansPhotos), avec = new Set(ch.avecTous);
    const pris = p => p.tous ? avec.has(p.ref) : !sansP.has(p.ref), phs = p => p.ph.filter(f => !sansF.has(p.ref + '|' + f.id)).slice(0, PH_MAX), sel = () => P.filter(pris);
    const sh = sheet(`Aperçu pour ${e.nom || "l'entreprise"}`, `<div class="hint">Voici exactement ce que l'entreprise verra, et rien d'autre. Décochez un point ou retirez une photo pour ne pas les partager : vérifiez qu'aucun texte ni aucune photo ne concerne une autre entreprise ou une personne reconnaissable.</div>${a && ch.neuf ? '<div class="hint pa-err" role="alert">Une publication a été faite depuis un autre appareil, dont les choix (points et photos retirés) ne sont pas arrivés ici : vérifiez chaque point avant de publier.</div>' : ''}<div class="list" id="paP"></div>`, '<span class="grow small muted" id="paN"></span><button class="btn" data-close>Annuler</button><button class="btn pri" id="paOk"></button>', { wide: true });
    const pied = () => { const L = sel(), f = L.reduce((s, p) => s + phs(p).length, 0), ok = $('#paOk', sh.el); $('#paN', sh.el).textContent = `${compte(L).replace('Rien à partager', 'Aucun point')}${f ? ` · ${f} photo${f > 1 ? 's' : ''}` : ''}`;
      ok.textContent = L.length || !a ? 'Publier' : 'Publier (tout retirer)'; ok.disabled = bloque || L.length > PT_MAX || (!L.length && etat(a) !== 'actif'); };
    const U = new Map(); await Promise.all(P.flatMap(p => p.ph).map(async f => { if (!U.has(f.id)) { U.set(f.id, ''); U.set(f.id, await ImgURL(f.thumbId, f.blobId)); } })); if (!sh.bg.isConnected) return;
    const dessine = () => {
      $('#paP', sh.el).innerHTML = P.map((p, i) => { const on = pris(p), F = phs(p), ret = p.ph.length - F.length;
        return `<div class="card pa-p${on ? '' : ' off'}"><label class="pa-c"><input type="checkbox" data-i="${i}"${on ? ' checked' : ''}><span><b>${p.type === 'question' ? 'Question' : 'Réserve n°'} ${esc(p.numero)}</b>${p.src ? ` <span class="small muted">au ${esc(p.src)} (non transmis)</span>` : ''}${p.tous ? ' <span class="small muted">· adressée à tous, à cocher si elle concerne cette entreprise</span>' : ''}</span></label>
          <div class="pa-t">${esc(p.texte)}</div><div class="small muted">${esc([p.local, p.etat, p.echeance ? 'pour le ' + fmtD(p.echeance) : ''].filter(Boolean).join(' · '))}</div>
          ${F.length ? `<div class="pa-f">${F.map(f => `<span><img src="${U.get(f.id)}" alt=""><button type="button" data-x="${i}|${esc(f.id)}" aria-label="Ne pas partager cette photo" title="Ne pas partager cette photo">×</button></span>`).join('')}</div>` : ''}${ret ? `<button type="button" class="btn sm" data-r="${i}">Remettre ${ret} photo${ret > 1 ? 's' : ''} retirée${ret > 1 ? 's' : ''}</button>` : ''}</div>`; }).join('') || '<div class="empty"><b>Aucun point en cours</b>Publier retirera les points encore visibles par l\'entreprise.</div>';
      $$('[data-i]', sh.el).forEach(c => c.onchange = () => { const p = P[c.dataset.i]; if (p.tous) c.checked ? avec.add(p.ref) : avec.delete(p.ref); else c.checked ? sansP.delete(p.ref) : sansP.add(p.ref); c.closest('.pa-p').classList.toggle('off', !c.checked); pied(); });
      $$('[data-x]', sh.el).forEach(b => b.onclick = () => { const k = b.dataset.x.indexOf('|'); sansF.add(P[b.dataset.x.slice(0, k)].ref + '|' + b.dataset.x.slice(k + 1)); dessine(); });
      $$('[data-r]', sh.el).forEach(b => b.onclick = () => { const p = P[b.dataset.r]; const n = p.ph.filter(f => sansF.delete(p.ref + '|' + f.id)).length; if (!n) toast(`${PH_MAX} photos au plus par point : les premières sont partagées`); dessine(); });
      pied();
    };
    dessine();
    $('#paOk', sh.el).onclick = async () => { const ok = $('#paOk', sh.el), L = sel().map(p => ({ ...p, ph: phs(p) })); ok.disabled = true; sh.el.classList.add('pa-occupe');
      ch.sansPoints = [...sansP]; ch.sansPhotos = [...sansF]; ch.avecTous = [...avec];
      try { const r = await publie(e, a, L, ch, neuve, t => { $('#paN', sh.el).textContent = t; }); sh.close(); if (r.manque) toast(`${r.manque} photo(s) introuvable(s) sur cet appareil : non partagée(s)`, 5000); await apres(); if (r.cle) envoi(e, r.cle, new Date(Date.now() + 30 * 864e5).toISOString()); else toast('Publication à jour : le lien déjà envoyé montre les nouveaux points', 4500); }
      catch (x) { sh.el.classList.remove('pa-occupe'); pied(); toast('Publication impossible : ' + (x.message || x), 6000); } };
  }

  /* ---- envoi du lien : TerraSuite n'envoie rien elle-même ---- */
  function envoi(e, cle, fin) {
    const lien = page(cle), agence = ((typeof TSA !== 'undefined' && TSA.etat().profil) || {}).agence, sujet = `${S.ch.nom || 'Chantier'} : vos questions et réserves`;
    const txt = `Bonjour,\n\nVoici vos questions et réserves en cours sur le chantier « ${S.ch.nom || ''} »${agence && agence.nom ? ' (' + agence.nom + ')' : ''}. Vous pouvez y répondre par un texte et des photos, sans créer de compte :\n${lien}\n\nCe lien est réservé à ${e.nom || 'votre entreprise'}, merci de ne pas le transférer. Il est valable jusqu'au ${fmtD(fin)}.`;
    const tel = (e.tel || '').replace(/[^\d+]/g, '').replace(/^00/, '+').replace(/^0(?=\d{9}$)/, '+33'), num = /^\+\d{8,15}$/.test(tel) ? tel : '';
    const sh = sheet(`Lien pour ${e.nom || "l'entreprise"}`, `<div class="hint">Toute personne qui a ce lien peut voir ces points et répondre. TerraSuite n'envoie rien : choisissez comment le transmettre.</div><label class="f">Message<textarea id="paM" rows="9" readonly>${esc(txt)}</textarea></label>
      <div class="row" style="flex-wrap:wrap;gap:8px">${navigator.share ? '<button class="btn pri" id="paS">Partager…</button>' : ''}<button class="btn${navigator.share ? '' : ' pri'}" id="paC">Copier le message</button><button class="btn" id="paK">Copier le lien seul</button>
      <a class="btn" href="mailto:${encodeURIComponent(e.email || '')}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(txt)}">E-mail</a><a class="btn" target="_blank" rel="noopener noreferrer" href="https://wa.me/${num.slice(1)}?text=${encodeURIComponent(txt)}">WhatsApp</a><a class="btn" href="sms:${num}?&body=${encodeURIComponent(txt)}">SMS</a></div>`, '<button class="btn" data-close>Fermer</button>');
    const cop = async (t, m) => { try { await navigator.clipboard.writeText(t); toast(m); } catch (x) { const z = $('#paM', sh.el); z.focus(); z.select(); toast('Copie refusée par le navigateur : le message est sélectionné, copiez-le', 4500); } };
    $('#paC', sh.el).onclick = () => cop(txt, 'Message copié'); $('#paK', sh.el).onclick = () => cop(lien, 'Lien copié');
    if ($('#paS', sh.el)) $('#paS', sh.el).onclick = async () => { try { await navigator.share({ title: sujet, text: txt }); sh.close(); } catch (x) { if (x.name !== 'AbortError') toast('Partage impossible sur cet appareil : copiez le message'); } };
  }

  /* bouton des onglets Comptes-rendus et Réserves */
  const bouton = () => visible() ? '<button class="btn" id="bPar" title="Envoyer à chaque entreprise un lien vers ses questions et réserves, pour qu\'elle y réponde sans compte">Partager avec les entreprises</button>' : '';
  const lie = m => { const b = $('#bPar', m); if (b) b.onclick = ouvre; };
  return { visible, bouton, lie, ouvre, points, retrait, supprime };
})();
