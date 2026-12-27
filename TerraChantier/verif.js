/* TerraChantier : points de contrôle (listes de points à contrôler, réutilisables d'un chantier à l'autre).
   Une vérification est une fiche « docs » (app chantier, coll verifs) rattachée au chantier ; un modèle de l'agence, une fiche coll verifmod.
   Elles suivent la synchronisation commune, sans rien changer au serveur. */
'use strict';
const VMOD_CH = '00000000-0000-4000-8000-0000000000c5'; // rattachement commun des modèles : lus sans parcourir toute la base
const VE = { o: ['Conforme', 'ok'], n: ['Non conforme', 'ko'], s: ['Sans objet', 'so'] };
/* modèles fournis : points de méthode, sans valeur chiffrée ; ligne terminée par « : » = titre */
const VMODELES = [
  ['Tour de chantier : tenue et sécurité', `Accès :
Clôture et affichage réglementaire en place
Circulations dégagées et éclairées
Protections :
Garde-corps et protections des trémies en place
Échafaudages réceptionnés, affichage à jour
Port des équipements de protection
Installations :
Base vie propre et utilisable
Coffrets électriques fermés et contrôlés
Extincteurs présents et accessibles
Tenue :
Matériaux stockés à l'abri et stables
Déchets triés et évacués
Ouvrages finis protégés`, 'Pendant tout le chantier'],
  ['Avant coulage d\'un ouvrage en béton', `Documents :
Plans de coffrage et de ferraillage au dernier indice sur place
Avis du bureau de contrôle et du bureau d'études reçus
Coffrage :
Implantation et niveaux vérifiés
Étaiement en place et stable
Coffrage propre, étanche et huilé
Ferraillage :
Aciers conformes au plan (diamètres, espacements, recouvrements)
Enrobage assuré par des cales
Aciers en attente en place et protégés
Réservations et incorporations :
Réservations positionnées suivant les plans
Fourreaux, boîtiers et inserts fixés
Coulage :
Béton commandé conforme au marché
Conditions météo compatibles, cure prévue`, 'Gros œuvre et clos couvert'],
  ['Étanchéité de toiture-terrasse', `Support :
Support propre, sec et sans aspérité
Pentes et points bas vérifiés
Relevés :
Hauteur des relevés conforme au marché
Angles, seuils et costières traités
Protection en tête de relevé en place
Évacuations :
Évacuations raccordées, crapaudines posées
Trop-pleins présents et dégagés
Partie courante :
Pare-vapeur et isolant conformes aux avis techniques retenus
Recouvrements et soudures contrôlés
Traversées et émergences étanchées
Réception :
Essai d'étanchéité réalisé, procès-verbal remis
Protection de l'étanchéité avant intervention des autres lots`, 'Gros œuvre et clos couvert'],
  ['Pose des menuiseries extérieures', `Avant pose :
Modèle, teinte et vitrage conformes à la commande
Dimensions et équerrage des baies vérifiés
Appuis et seuils prêts à recevoir la menuiserie
Pose :
Aplomb, niveau et alignement en façade
Fixations conformes au mode de pose retenu
Calfeutrement continu sur tout le pourtour
Raccord avec l'étanchéité à l'air et l'isolant
Finitions :
Manœuvre et fermeture des ouvrants
Évacuation des eaux des profils dégagée
Vitrages et profils sans rayure ni choc, protections en place`, 'Gros œuvre et clos couvert'],
  ['Cloisons et doublages avant fermeture', `Ossature :
Implantation conforme aux plans
Ossature fixée, entraxes respectés
Renforts posés pour les équipements lourds
Réseaux :
Passages électriques terminés et repérés
Alimentations et évacuations essayées avant fermeture
Traversées de parois rebouchées avec le degré coupe-feu demandé
Isolation :
Isolant continu, sans vide ni tassement
Membrane et adhésifs d'étanchéité à l'air continus
Accord des autres lots pour fermer`, 'Second œuvre'],
  ['Supports de sols et carrelage', `Support :
Planéité et niveau vérifiés
Support sec, propre et sans fissure active
Joints du gros œuvre repérés
Pièces humides :
Étanchéité sous carrelage en place
Pentes vers les évacuations
Pose :
Calepinage validé
Joints périphériques et de fractionnement respectés
Absence de carreau sonnant creux ou de désaffleur
Seuils et raccords avec les autres sols`, 'Second œuvre'],
  ['Plomberie et ventilation avant les OPR', `Alimentation :
Essai de pression réalisé, procès-verbal remis
Vannes d'arrêt accessibles et repérées
Absence de fuite aux raccords
Évacuations :
Écoulement vérifié à chaque appareil
Pentes et ventilations de chute en place
Appareils :
Appareils fixés, d'aplomb et sans éclat
Joints d'étanchéité réalisés
Eau chaude réglée à chaque point de puisage
Ventilation :
Bouches posées et débits mesurés
Entrées d'air présentes, portes détalonnées`, 'Avant les OPR'],
  ['Électricité avant les OPR', `Tableau :
Tableau accessible, circuits repérés
Schéma présent dans le tableau
Protections différentielles essayées
Appareillage :
Prises, commandes et points lumineux conformes aux plans
Hauteurs conformes aux règles d'accessibilité applicables
Appareillage fixé et d'aplomb
Sécurité :
Liaisons équipotentielles réalisées
Éclairage de sécurité et alarme essayés
Attestation de conformité remise`, 'Avant les OPR'],
  ['Visite préalable aux OPR d\'un logement', `Entrée et portes :
Portes, serrures et butées fonctionnent
Seuils et plinthes terminés
Pièces sèches :
Peintures sans reprise visible
Sols propres, sans défaut
Fenêtres et volets manœuvrés
Prises et commandes en place
Pièces humides :
Faïence et joints terminés
Appareils sanitaires essayés
Ventilation en fonctionnement
Extérieurs :
Balcon ou terrasse propre, évacuations dégagées
Garde-corps fixes
Nettoyage terminé`, 'Avant les OPR']
];
const vLit = txt => String(txt || '').split(/\n/).map(l => l.trim()).filter(Boolean).map(l => /:$/.test(l) ? { id: DB.uid(), s: l.replace(/\s*:$/, '') } : { id: DB.uid(), t: l });
const vEcrit = pts => pts.map(p => p.s ? p.s + ' :' : p.t).join('\n');
const vPts = v => v.points.filter(p => !p.s), vNb = (v, e) => vPts(v).filter(p => (p.e || '') === e).length;
const vDoc = (coll, d) => DB.put('docs', { id: d.id, app: 'chantier', coll, rid: d.id, projetId: coll === 'verifs' ? S.ch.projetId || null : null, chantierId: coll === 'verifs' ? S.ch.id : VMOD_CH, data: d, h: '', deleted: !!d.supprime }).then(() => Sync.soon());
const vTous = async (coll, ch) => (await DB.all('docs', ch)).filter(d => d.app === 'chantier' && d.coll === coll && d.data).map(d => d.data);
const vListe = async () => (await vTous('verifs', S.ch.id)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.cree || '').localeCompare(a.cree || ''));
const vMods = async () => (await vTous('verifmod', VMOD_CH)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

async function tabVerifs(m) {
  const L = S.verifs = await vListe(); if (!m.isConnected) return;
  m.innerHTML = `<div class="bar"><h2 class="grow" style="font-size:18px">Points de contrôle</h2><button class="btn" id="vMo">Modèles</button><button class="btn pri" id="vNv">+ Contrôle</button></div>
    <div class="list">${L.map(v => { const T = vPts(v).length, f = T - vNb(v, ''), n = vNb(v, 'n'); return `<a class="card ch" href="#/c/${S.ch.id}/k/${v.id}" style="text-decoration:none;color:inherit"><span class="grow"><b>${esc(v.nom)}</b><span class="small muted" style="display:block">${esc([fmtD(v.date), v.localisation, v.lotId && lotLabel(v.lotId)].filter(Boolean).join(' · '))}</span></span>
      <span class="small" style="text-align:right">${f} sur ${T}${n ? `<br><b style="color:var(--warn)">${n} non conforme${n > 1 ? 's' : ''}</b>` : f === T && T ? '<br><b style="color:var(--ok)">Terminée</b>' : ''}</span></a>`; }).join('') || '<div class="empty"><b>Aucun contrôle</b>À faire pendant les travaux, avant les OPR. Choisissez une liste de points (avant coulage, étanchéité, cloisons…), cochez sur place, et transformez chaque défaut en question du compte-rendu ou en réserve.</div>'}</div>`;
  $('#vNv', m).onclick = vChoix; $('#vMo', m).onclick = vModeles;
}
const vRang = (nom, n, attr) => `<button type="button" class="card ch" style="text-align:left;cursor:pointer;width:100%" ${attr}><span class="grow"><b>${esc(nom)}</b><span class="small muted" style="display:block">${n} point${n > 1 ? 's' : ''}</span></span></button>`;
async function vChoix() {
  const M = await vMods(), nb = t => vLit(t).filter(p => p.t).length;
  const sh = sheet('Nouveau contrôle', `${M.length ? `<h3 class="fsec">Modèles de l'agence</h3><div class="list">${M.map((x, i) => vRang(x.nom, nb(x.texte), `data-m="${i}"`)).join('')}</div>` : ''}<p class="hint" style="margin:10px 0 0">Modèles fournis, dans l'ordre du chantier : points de méthode à adapter à votre marché. « Modèles » permet d'en faire votre propre version.</p>${VMODELES.map(([n, t, f], i) => `${i && VMODELES[i - 1][2] === f ? '' : `${i ? '</div>' : ''}<h3 class="fsec">${f}</h3><div class="list">`}${vRang(n, nb(t), `data-v="${i}"`)}`).join('')}</div>`, '<button class="btn" data-close>Annuler</button><button class="btn" id="vVide">Liste vide</button>');
  const cree = async (nom, texte) => { const v = { id: DB.uid(), nom, date: today(), cree: new Date().toISOString(), lotId: '', localisation: '', redacteur: S.auteur || (emetteurOf() || {}).contact || '', points: vLit(texte), note: '' }; await vDoc('verifs', v); sh.close(); location.hash = `#/c/${S.ch.id}/k/${v.id}`; };
  $$('[data-m]', sh.el).forEach(b => b.onclick = () => cree(M[b.dataset.m].nom, M[b.dataset.m].texte)); $$('[data-v]', sh.el).forEach(b => b.onclick = () => cree(...VMODELES[b.dataset.v])); $('#vVide', sh.el).onclick = () => cree('Contrôle', '');
}
async function vModeles() {
  const M = await vMods();
  const sh = sheet('Modèles de points de contrôle', `<div class="list">${M.map((x, i) => vRang(x.nom, vLit(x.texte).filter(p => p.t).length, `data-m="${i}"`)).join('') || '<div class="hint">Aucun modèle de l\'agence pour l\'instant. Partez d\'une liste vide ou d\'un modèle fourni.</div>'}</div><label class="f" style="margin-top:12px">Partir d'un modèle fourni<select id="vBase"><option value="">Choisir…</option>${VMODELES.map(([n], i) => `<option value="${i}">${esc(n)}</option>`).join('')}</select></label>`, '<button class="btn" data-close>Fermer</button><button class="btn pri" id="vMn">+ Modèle vide</button>');
  $$('[data-m]', sh.el).forEach(b => b.onclick = () => { sh.close(); vEdite(M[b.dataset.m]); }); $('#vMn', sh.el).onclick = () => { sh.close(); vEdite({ nom: '', texte: '' }); };
  $('#vBase', sh.el).onchange = e => { const [nom, texte] = VMODELES[e.target.value]; sh.close(); vEdite({ nom, texte }); };
}
function vEdite(x) {
  const sh = sheet(x.id ? 'Modifier le modèle' : 'Nouveau modèle', `<label class="f">Nom du modèle<input type="text" id="veN" value="${esc(x.nom)}" placeholder="Réception de façade"></label><label class="f" style="margin-top:8px">Points à vérifier<textarea id="veT" rows="14" placeholder="Support :&#10;Support propre et sec&#10;Finitions :&#10;Teinte conforme à l'échantillon">${esc(x.texte)}</textarea></label><p class="hint">Un point par ligne. Une ligne terminée par « : » devient un titre. En dictée, dites « à la ligne » entre deux points.</p>`,
    `${x.id ? '<button class="btn danger" id="veD">Supprimer</button>' : ''}<span class="grow"></span><button class="btn" data-close>Annuler</button><button class="btn pri" id="veO">Enregistrer</button>`);
  $('#veO', sh.el).onclick = async () => { const nom = $('#veN', sh.el).value.trim(), texte = $('#veT', sh.el).value.trim(); if (!nom) return toast('Donnez un nom au modèle'); if (!vLit(texte).some(p => p.t)) return toast('Ajoutez au moins un point'); await vDoc('verifmod', { id: x.id || DB.uid(), nom, texte }); sh.close(); toast('Modèle enregistré pour tous les chantiers'); };
  if ($('#veD', sh.el)) $('#veD', sh.el).onclick = async () => { if (!confirm(`Supprimer le modèle « ${x.nom} » ? Les contrôles déjà faits sont gardés.`)) return; await vDoc('verifmod', { ...x, supprime: true }); sh.close(); toast('Modèle supprimé'); };
}

async function viewVerif(app, id) {
  S.verifs = await vListe(); const v = S.verifs.find(x => x.id === id); if (!v) { location.hash = `#/c/${S.ch.id}/verifs`; return; }
  const enr = () => vDoc('verifs', v); let tm = 0; const persist = () => { clearTimeout(tm); tm = setTimeout(() => { tm = 0; enr(); }, 400); }; S._flush = () => { if (tm) { clearTimeout(tm); tm = 0; return enr(); } };
  const somme = () => { const T = vPts(v).length, n = vNb(v, 'n'); return `${T - vNb(v, '')} sur ${T} vérifié${T > 1 ? 's' : ''}${n ? `, ${n} non conforme${n > 1 ? 's' : ''}` : ''}`; };
  const pointH = p => p.s ? `<h3 class="vtit">${esc(p.s)}</h3>` : `<div class="card vpt" data-o="${p.id}" data-e="${p.e || ''}"><div class="vl"><b>${esc(p.t)}</b><div class="vch" role="group" aria-label="Résultat">${Object.entries(VE).map(([k, [t, c]]) => `<button type="button" class="v-${c}${p.e === k ? ' on' : ''}" data-r="${k}" aria-pressed="${p.e === k}">${t}</button>`).join('')}${p.e === 'n' || p.note || (p.photoIds || []).length ? '' : `<button type="button" class="vplus" data-act="det" title="Remarque, photo" aria-label="Remarque, photo">${ICON.pen}</button>`}</div></div>
    <div class="vdet"${p.e === 'n' || p.note || (p.photoIds || []).length ? '' : ' hidden'}><label class="f">Remarque<textarea data-ok="note" rows="2" placeholder="Ce qui ne va pas, ce qui est demandé">${esc(p.note || '')}</textarea></label><div class="thumbs vph"></div>
      <div class="row" style="flex-wrap:wrap;margin-top:8px"><button type="button" class="btn sm" data-act="cam">Photo</button><button type="button" class="btn sm" data-act="ph">Joindre des photos</button>${p.suite ? `<span class="small muted">${esc(p.suite)}</span>` : '<button type="button" class="btn sm" data-act="q">Poser une question au CR</button><button type="button" class="btn sm" data-act="res">Créer une réserve</button>'}<span class="grow"></span><button type="button" class="btn sm danger" data-act="del">Retirer ce point</button></div></div></div>`;
  app.innerHTML = topBar(esc(v.nom), S.ch.nom, { back: `#/c/${S.ch.id}/verifs`, extra: '<button class="btn pri sm" id="vPdf">PDF</button>' }) + `<main>
    <div class="card"><div class="grid2"><label class="f">Intitulé<input type="text" data-k="nom" value="${esc(v.nom)}"></label><label class="f">Date<input type="date" data-k="date" value="${v.date}"></label>
      <label class="f">Localisation (pièce, repère)<input type="text" data-k="localisation" list="dlLoc" autocomplete="off" value="${esc(v.localisation)}" placeholder="Bâtiment A, R+2"></label><label class="f">Lot<select data-k="lotId" data-dic="lot">${lotOptions(v.lotId)}</select></label>
      <label class="f">Vérifié par<input type="text" data-k="redacteur" value="${esc(v.redacteur)}"></label></div><datalist id="dlLoc">${locList().map(l => `<option value="${esc(l)}">`).join('')}</datalist></div>
    <div class="vsom" role="status" id="vSom">${esc(somme())}</div><div id="vPl">${v.points.map(pointH).join('')}</div>
    <label class="f" style="margin-top:14px">Ajouter un point<input type="text" id="vAj" placeholder="Point à vérifier" enterkeyhint="done"></label><div class="bar" style="margin-top:6px"><button class="btn" id="vAjo">Ajouter ce point</button></div>
    <label class="f" style="margin-top:14px">Conclusion<textarea data-k="note" rows="3" placeholder="Avis général, suites à donner">${esc(v.note || '')}</textarea></label>
    <div class="bar" style="margin-top:18px"><button class="btn" id="vMod">Enregistrer comme modèle</button><span class="grow"></span><button class="btn danger" id="vSup">Supprimer</button></div></main>`;
  bindTop(app); $('#vSom', app).style.top = $('.top', app).offsetHeight + 'px';
  $$('[data-k]', app).forEach(i => i.oninput = i.onchange = () => { v[i.dataset.k] = i.value; persist(); });
  const pose = async el => { const p = v.points.find(x => x.id === el.dataset.o); if (!p) return;
    const redess = async () => { const w = document.createElement('div'); w.innerHTML = pointH(p); const n = w.firstElementChild; el.replaceWith(n); $('#vSom', app).textContent = somme(); await pose(n); return n; };
    $$('[data-r]', el).forEach(b => b.onclick = async () => { p.e = p.e === b.dataset.r ? '' : b.dataset.r; persist(); const y = el.getBoundingClientRect().top, n = await redess(); scrollBy(0, n.getBoundingClientRect().top - y); });
    const nt = $('[data-ok=note]', el); nt.oninput = nt.onchange = () => { p.note = nt.value; persist(); };
    const A = a => el.querySelector(`[data-act=${a}]`), sur = (a, f) => { if (A(a)) A(a).onclick = f; };
    sur('det', () => { $('.vdet', el).hidden = false; A('det').remove(); nt.focus(); });
    sur('cam', () => shoot(async files => { await processFiles(files, { forObs: true, silent: true, lotId: v.lotId, localisation: v.localisation, texte: [p.t, p.note].filter(Boolean).join(' : '), des: async ph => { p.photoIds = [...(p.photoIds || []), ph.id]; await enr(); } }); await redess(); }));
    sur('ph', async () => { const ids = await pickPhotos(p.photoIds || [], v.date); if (ids) { p.photoIds = ids; await enr(); await redess(); } });
    sur('q', async () => { const c = await visiteDuJour(), o = newObs(c, v.lotId, p.note || p.t, [...(p.photoIds || [])], v.localisation); o.titre = p.t; c.observations.push(o); await save('visites', c); p.suite = `Question ${qNum(o)}`; p.e = 'n'; await enr(); await redess(); toast(`Question ${qNum(o)} ajoutée au ${crName(c)}`); });
    sur('res', async () => { const f = (p.photoIds || []).map(photoById).find(x => x && x.planId), r = await newReserve({ phase: 'chantier', lotId: v.lotId, description: [p.t, p.note].filter(Boolean).join(' : '), localisation: v.localisation, photoIds: [...(p.photoIds || [])], ...(f ? { planId: f.planId, x: f.x, y: f.y } : {}) }); p.suite = `Réserve n° ${r.numero}`; p.e = 'n'; await enr(); await redess(); toast(`Réserve n° ${r.numero} créée`); });
    sur('del', async () => { if (!confirm(`Retirer « ${p.t} » de ce contrôle ?`)) return; v.points = v.points.filter(x => x !== p); await enr(); el.remove(); $('#vSom', app).textContent = somme(); });
    const ph = (p.photoIds || []).map(photoById).filter(Boolean); if (ph.length) { $('.vph', el).innerHTML = await thumbsHTML(ph); $$('.vph [data-ph]', el).forEach(b => b.onclick = () => photoSheet(photoById(b.dataset.ph))); } };
  await Promise.all($$('.vpt', app).map(pose));
  const ajoute = async () => { const i = $('#vAj', app), t = i.value.trim(); if (!t) return i.focus(); const p = { id: DB.uid(), t }; v.points.push(p); i.value = ''; await enr(); $('#vPl', app).insertAdjacentHTML('beforeend', pointH(p)); await pose($('#vPl', app).lastElementChild); $('#vSom', app).textContent = somme(); };
  $('#vAjo', app).onclick = ajoute; $('#vAj', app).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ajoute(); } };
  $('#vPdf', app).onclick = async () => { if (S._flush) await S._flush(); exportVerif(v); };
  $('#vMod', app).onclick = () => vEdite({ nom: v.nom, texte: vEcrit(v.points) });
  $('#vSup', app).onclick = async () => { if (!confirm(`Supprimer le contrôle « ${v.nom} » ? Les photos, questions et réserves créées sont gardées.`)) return; clearTimeout(tm); tm = 0; v.supprime = true; await enr(); location.hash = `#/c/${S.ch.id}/verifs`; };
}

async function exportVerif(v) {
  toast('Préparation du PDF…'); const ctx = pdfDoc(`${v.nom} du ${fmtD(v.date)}`), { doc, M, W } = ctx, n = vNb(v, 'n'), reste = vNb(v, ''), T = vPts(v).length;
  await pdfHeader(ctx, v.nom, [`Contrôle du ${fmtDL(v.date)}${v.redacteur ? ' par ' + v.redacteur : ''}`, [v.localisation, v.lotId && 'Lot ' + lotLabel(v.lotId)].filter(Boolean).join(' · '), `${T - reste} point(s) vérifié(s) sur ${T} · ${n} non conforme(s)${reste ? ` · ${reste} non vérifié(s)` : ''}`]);
  const C = { o: [47, 143, 91], n: [194, 65, 12], s: [110, 110, 110], '': [150, 150, 150] }; let nph = 1;
  for (const p of v.points) {
    if (p.s) { ctx.need(20); ctx.y += 1; doc.setFillColor(240, 235, 247); doc.rect(M, ctx.y, W - 2 * M, 6.5, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(90, 55, 140); doc.text(pdfTxt(p.s), M + 2, ctx.y + 4.5); ctx.y += 8.5; continue; }
    ctx.need(8); const e = p.e || ''; doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...C[e]); doc.text(e ? VE[e][0] : 'Non vérifié', W - M, ctx.y + 3.6, { align: 'right' });
    ctx.text(p.t, { size: 10, width: W - 2 * M - 30, gap: .6 }); if (p.note) ctx.text(p.note, { size: 9, color: [80, 80, 80], indent: 4, gap: .6 }); if (p.suite) ctx.text(p.suite, { size: 8.5, color: C.n, indent: 4, gap: .6 });
    if ((p.photoIds || []).length) { ctx.y += 1; await pdfPhotos(ctx, p.photoIds, nph, '', 4); nph += p.photoIds.length; }
    doc.setDrawColor(232); doc.line(M, ctx.y, W - M, ctx.y); ctx.y += 1.8;
  }
  if (v.note) { ctx.y += 3; ctx.need(16); ctx.text('Conclusion', { size: 11.5, bold: true }); ctx.text(v.note, { size: 10 }); }
  ctx.finish(`${S.ch.code || S.ch.nom} - ${v.nom} du ${v.date}`.replace(/[\\/:*?"<>|]/g, '-'));
}
