/* TerraSuite : recherche globale, « Ma semaine » sur tous les projets, prise en main avec projet exemple, partage de l'état d'un projet.
   Lit les bases de l'appareil (base TerraSuite « terrachantier », base TerraEstim, stockage de TerraSourcing) ; n'écrit que pour le projet exemple. */
const TSX = (() => {
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const iso = d => { const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const today = () => iso(Date.now());
  const addD = (d, n) => iso(new Date(d + 'T12:00').getTime() + n * 864e5);
  const dFr = d => d ? new Date(String(d).length === 10 ? d + 'T12:00' : d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  const NF = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  const num = v => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const LSget = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };

  /* ---------- lecture des données ---------- */
  function idbKV(dbName, key) { return new Promise(ok => { try { const r = indexedDB.open(dbName); r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} ok(null); }; r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains('kv')) { d.close(); return ok(null); } const q = d.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => { ok(q.result || null); d.close(); }; q.onerror = () => { ok(null); d.close(); }; }; r.onerror = () => ok(null); } catch (e) { ok(null); } }); }
  const scripts = {};
  const loadScript = src => scripts[src] || (scripts[src] = new Promise(ok => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(true); s.onerror = () => ok(false); document.head.appendChild(s); }));
  async function all(store, ch) { try { return await DB.all(store, ch); } catch (e) { return []; } }
  async function chantierData() {
    const chs = await all('chantiers'), vis = [], res = [];
    for (const c of chs) { (await all('visites', c.id)).forEach(v => vis.push({ ...v, _ch: c })); (await all('reserves', c.id)).forEach(r => res.push({ ...r, _ch: c })); }
    return { chs, vis, res };
  }
  const suiteDocs = async () => (await all('docs')).filter(d => d.app === 'suite' && d.data);

  /* ---------- recherche globale ---------- */
  async function search(ctx, q) {
    const main = ctx.main(); q = String(q || '').trim();
    main.innerHTML = `<div class="phead"><div class="t"><a class="btn icon back" href="#/" aria-label="Accueil">${ctx.ico('back')}</a><div style="flex:1"><div class="k">Toute l'agence</div><h1>Chercher</h1></div></div>
      <div class="gsearch"><input id="gq" class="inp" type="search" placeholder="Projet, contact, produit, article de CCTP, compte-rendu, réserve…" value="${E(q)}" aria-label="Chercher dans toute l'agence"></div><div style="height:12px"></div></div>
      <div class="body"><div class="wrap" id="gres">${q.length < 2 ? '<p class="empty">Tapez au moins deux lettres.</p>' : '<p class="hint">Recherche…</p>'}</div></div>`;
    const gi = document.getElementById('gq'); gi.focus(); gi.setSelectionRange(q.length, q.length);
    let tm; gi.oninput = () => { clearTimeout(tm); tm = setTimeout(() => history.replaceState(null, '', '#/cherche/' + encodeURIComponent(gi.value.trim())) || run(gi.value.trim()), 250); };
    const run = async qq => {
      const out = document.getElementById('gres'); if (!out) return;
      if (qq.length < 2) { out.innerHTML = '<p class="empty">Tapez au moins deux lettres.</p>'; return; }
      const T = norm(qq).split(/\s+/).filter(Boolean), hit = s => { const n = norm(s); return T.every(t => n.includes(t)); };
      const P = ctx.projets(), pl = id => P.find(p => p.id === id), pLab = p => p ? [p.code, p.nom].filter(Boolean).join(' · ') : '';
      const G = [];
      G.push(['Projets', P.filter(p => hit([p.code, p.nom, p.ville, p.adresse, p.moa, p.notes].join(' '))).map(p => ({ t: pLab(p), s: [p.ville, p.phase, p.moa].filter(Boolean).join(' · '), h: `#/p/${p.id}` }))]);
      const K = typeof Carnet !== 'undefined' && Carnet.all ? Carnet.all() : [];
      G.push(['Contacts', (K || []).filter(k => hit([k.nom, k.ville, k.email, k.tel, k.role, (k.personnes || []).map(x => [x.prenom, x.nom, x.fonction, x.email].join(' ')).join(' ')].join(' '))).map(k => ({ t: k.nom || 'Contact', s: [k.role, k.ville, (k.personnes || []).map(x => [x.prenom, x.nom].filter(Boolean).join(' ')).filter(Boolean).slice(0, 2).join(', ')].filter(Boolean).join(' · '), h: '#/b/contacts' }))]);
      const EI = []; P.forEach(p => { (p.lots || []).filter(l => l.ent && l.ent.nom).forEach(l => EI.push({ n: l.ent.nom, x: [l.ent.contact, l.ent.tel, l.ent.email].join(' '), s: `${[l.num, l.nom].filter(Boolean).join(' ')} · ${pLab(p)}`, h: `#/p/${p.id}/projet/fiche` })); (p.intervenants || []).forEach(i => EI.push({ n: i.nom || '', x: [i.contact, i.role, i.tel, i.email].join(' '), s: `${i.role || 'Intervenant'} · ${pLab(p)}`, h: `#/p/${p.id}/projet/fiche` })); });
      G.push(['Entreprises et intervenants des projets', EI.filter(e => hit(e.n + ' ' + e.x)).map(e => ({ t: e.n, s: e.s, h: e.h }))]);
      const { vis, res } = await chantierData();
      G.push(['Comptes-rendus', vis.filter(v => hit([v.prochaine, v.redacteur, (v.observations || []).map(o => [o.titre, o.texte, o.localisation].join(' ')).join(' ')].join(' '))).map(v => { const p = pl(v._ch.projetId); return { t: `CR n° ${v.numero || ''} du ${dFr(v.date)}`, s: pLab(p) || v._ch.nom, h: p ? `#/p/${p.id}/chantier/chantier` : '#/' }; })]);
      G.push(['Réserves', res.filter(r => hit([r.description, r.localisation, r.commentaire].join(' '))).map(r => { const p = pl(r._ch.projetId); return { t: `Réserve n° ${r.numero || ''} · ${r.description || ''}`, s: [pLab(p) || r._ch.nom, r.localisation, r.statut === 'levee' ? 'levée' : 'ouverte'].filter(Boolean).join(' · '), h: p ? `#/p/${p.id}/opr/opr` : '#/' }; })]);
      out.innerHTML = draw(G) + '<p class="hint" id="gmore">Produits et articles de CCTP…</p>';
      /* produits et articles : fichiers de données publiés, chargés à la première recherche */
      await Promise.all([loadScript('TerraDocs/TerraDocs-donnees.js'), loadScript('TerraEstim/TerraEstim-donnees.js')]);
      const prods = new Map(); ((window.TD_DONNEES && TD_DONNEES.produits) || []).forEach(x => prods.set(x.id, x)); ((LSget('terradocs.v1', {}) || {}).produits || []).forEach(x => prods.set(x.id, x));
      (await all('docs')).filter(d => d.app === 'docs' && d.coll === 'produits' && d.data && !d.deleted).forEach(d => prods.set(String(d.rid), d.data));
      G.push(['Produits', [...prods.values()].filter(x => hit([x.nom, x.fabricant, x.reference, x.motsCles, x.notes].join(' '))).map(x => ({ t: x.nom || 'Produit', s: [x.fabricant, x.reference].filter(Boolean).join(' · '), h: '#/b/catalogue/' + encodeURIComponent('p=' + x.id) }))]);
      const arts = { ...((window.TE_DONNEES && TE_DONNEES.articles) || {}), ...((await idbKV('terraestim', 'te-articles')) || {}) };
      G.push(['Articles de CCTP', Object.entries(arts).filter(([, a]) => a && !a.deleted && a.type !== 'chap' && hit([a.code, a.titre, a.texte].join(' '))).map(([, a]) => ({ t: [a.code, a.titre].filter(Boolean).join(' '), s: String(a.texte || '').slice(0, 120), h: '#/b/cctp' }))]);
      if (document.getElementById('gres') === out) out.innerHTML = draw(G);
    };
    const draw = G => { const n = G.reduce((a, [, L]) => a + L.length, 0);
      return (n ? '' : '<p class="empty">Aucun résultat.</p>') + G.filter(([, L]) => L.length).map(([g, L]) => `<section class="gres"><h2>${E(g)} <span class="hint">${L.length}</span></h2><div class="list">${L.slice(0, 8).map(x => `<a class="li gli" href="${E(x.h)}"><div><div>${E(x.t)}</div>${x.s ? `<div class="m">${E(x.s)}</div>` : ''}</div></a>`).join('')}${L.length > 8 ? `<div class="hint" style="padding:6px 0">… et ${L.length - 8} autre(s) : précisez la recherche.</div>` : ''}</div></section>`).join(''); };
    run(q);
  }

  /* ---------- Ma semaine : ce qui est en retard, à faire dans les 7 jours, en attente ---------- */
  async function weekItems(projets) {
    const t0 = today(), t7 = addD(t0, 7), P = projets.filter(p => p.statut !== 'archive' && p.statut !== 'termine'), pl = id => P.find(p => p.id === id);
    const pLab = p => [p.code, p.nom].filter(Boolean).join(' · '), I = [];
    const add = (o) => I.push(o);
    const { vis, res } = await chantierData();
    /* comptes-rendus : à diffuser, prochaine réunion */
    const lastBy = new Map(); vis.forEach(v => { const k = v._ch.id; if (!lastBy.has(k) || String(v.date) > String(lastBy.get(k).date)) lastBy.set(k, v); });
    for (const v of lastBy.values()) { const p = pl(v._ch.projetId); if (!p) continue;
      if (!v.diffuseLe && v.date && v.date >= addD(t0, -21)) add({ k: 'cr', d: v.date, late: true, t: `Diffuser le CR n° ${v.numero || ''} du ${dFr(v.date)}`, p, h: `#/p/${p.id}/chantier/chantier` });
      if (v.prochaine) add({ k: 'reu', d: '', t: `Prochaine réunion : ${v.prochaine}`, p, h: `#/p/${p.id}/chantier/chantier` }); }
    /* réserves à lever */
    const byP = new Map(); res.filter(r => r.statut !== 'levee' && r.echeance && r.echeance <= t7).forEach(r => { const p = pl(r._ch.projetId); if (!p) return; const a = byP.get(p.id) || { p, n: 0, late: 0, d: r.echeance }; a.n++; if (r.echeance < t0) a.late++; if (r.echeance < a.d) a.d = r.echeance; byP.set(p.id, a); });
    for (const a of byP.values()) add({ k: 'res', d: a.d, late: a.late > 0, t: `${a.n} réserve${a.n > 1 ? 's' : ''} à lever${a.late ? ` (${a.late} en retard)` : ' cette semaine'}`, p: a.p, h: `#/p/${a.p.id}/opr/opr` });
    /* écrans de la suite : OS à signer, situations à viser, désordres de GPA, fin de GPA */
    const D = await suiteDocs();
    for (const p of P) {
      const mine = D.filter(d => d.projetId === p.id && !d.deleted).map(d => ({ c: d.coll, ...d.data }));
      const os = mine.filter(x => x.c === 'os' && !x.signe); if (os.length) add({ k: 'os', d: '', t: `${os.length} ordre${os.length > 1 ? 's' : ''} de service à faire signer`, p, h: `#/p/${p.id}/chantier/os` });
      const si = mine.filter(x => x.c === 'situations' && !x.visa && (x.marche || x.cumul)); if (si.length) add({ k: 'sit', d: '', t: `${si.length} situation${si.length > 1 ? 's' : ''} à viser`, p, h: `#/p/${p.id}/chantier/situations` });
      const g = mine.filter(x => x.c === 'gpa' && x.etat !== 'Réglé'); if (g.length) add({ k: 'gpa', d: '', t: `${g.length} désordre${g.length > 1 ? 's' : ''} de GPA en cours`, p, h: `#/p/${p.id}/gpa/gpa` });
      const rec = mine.filter(x => x.c === 'pv' && /^Réception/.test(x.type || '') && x.date).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
      if (rec) { const fin = addD(rec.date, 365); if (fin >= t0 && fin <= addD(t0, 30)) add({ k: 'gpa', d: fin, t: `Fin de la garantie de parfait achèvement le ${dFr(fin)}`, p, h: `#/p/${p.id}/gpa/fingpa` }); }
      (p.autorisations || []).filter(a => ['Déposé', 'En instruction', 'Pièces demandées'].includes(a.etat)).forEach(a => add({ k: 'urb', d: '', late: a.etat === 'Pièces demandées', t: `${a.type || 'Autorisation'}${a.num ? ' ' + a.num : ''} : ${a.etat.toLowerCase()}${a.depot ? ' depuis le ' + dFr(a.depot) : ''}`, p, h: `#/p/${p.id}/avp/auto` }));
    }
    /* appels d'offres suivis (TerraSourcing) : dates limites dans les 10 jours */
    const S = LSget('ts-suivi', {}) || {}, ACT = new Set(['etude', 'go', 'analyse', 'equipe', 'redaction']);
    Object.values(S).filter(o => o && ACT.has(o.statut) && o.dl && o.dl.slice(0, 10) >= t0 && o.dl.slice(0, 10) <= addD(t0, 10)).forEach(o => add({ k: 'ao', d: o.dl.slice(0, 10), t: `Remise des ${o.dlKind || 'offres'} : ${o.objet || 'appel d\'offres'}`, s: o.acheteur || '', h: '#/b/ao' }));
    const rank = x => (x.late ? 0 : 1) * 1e9 + (x.d ? Number(x.d.replace(/-/g, '')) : 99999999);
    return I.sort((a, b) => rank(a) - rank(b)).map(x => ({ ...x, pl: x.p ? pLab(x.p) : (x.s || '') }));
  }
  const KIND = { cr: ['CR', '#7a4fb0'], reu: ['Réunion', '#7a4fb0'], res: ['Réserves', '#c2410c'], os: ['OS', '#7a4fb0'], sit: ['Situations', '#7a4fb0'], gpa: ['GPA', '#6b7280'], urb: ['Urbanisme', '#a16207'], ao: ['AO', '#b45309'] };
  const itemsHTML = (I, max) => I.slice(0, max || 999).map(x => `<a class="li wk" href="${E(x.h)}"><span class="wtag" style="--c:${KIND[x.k][1]}">${KIND[x.k][0]}</span><div style="min-width:0"><div class="${x.late ? 'late' : ''}">${E(x.t)}</div><div class="m">${E([x.pl, x.d && x.k !== 'cr' ? dFr(x.d) : ''].filter(Boolean).join(' · '))}</div></div></a>`).join('');
  async function week(ctx) {
    const main = ctx.main();
    main.innerHTML = `<div class="phead"><div class="t"><a class="btn icon back" href="#/" aria-label="Accueil">${ctx.ico('back')}</a><div style="flex:1"><div class="k">Tous les projets en cours</div><h1>Ma semaine</h1><div class="w">En retard d'abord, puis les 7 prochains jours et ce qui attend une action.</div></div></div><div style="height:14px"></div></div>
      <div class="body"><div class="wrap" style="max-width:860px"><div class="card"><div class="list" id="wkL"><p class="hint">Lecture des projets…</p></div></div></div></div>`;
    const I = await weekItems(ctx.projets()); const el = document.getElementById('wkL'); if (!el) return;
    el.innerHTML = I.length ? itemsHTML(I) : '<p class="empty">Rien d\'urgent : pas de CR à diffuser, de réserve à échéance, d\'OS à signer ni d\'appel d\'offres à rendre cette semaine.</p>';
  }

  /* ---------- accueil : ma semaine en bref, prise en main ---------- */
  async function steps(projets) {
    const docs = await all('docs'), any = (app, coll) => docs.some(d => d.app === app && d.coll === coll && !d.deleted);
    const est = any('estim', 'estimations') || Object.keys((await idbKV('terraestim', 'te-estimations')) || {}).length > 0;
    const geo = any('geo', 'fiches') || (LSget('tg-fiches', []) || []).some(f => f.projet);
    const vis = (await all('visites')).length > 0;
    const ag = typeof Carnet !== 'undefined' && Carnet.agence && Carnet.agence();
    const p0 = projets.find(p => p.code !== 'EXEMPLE') || projets[0], ph = p0 ? `#/p/${p0.id}` : '';
    return [
      [!!ag, "Renseigner le profil de l'agence", 'Logo, adresse, architectes : en tête des CR et des PV.', '#/agence'],
      [projets.length > 0, 'Créer un projet', 'Code, nom, phase ; le reste se complète au fil des phases.', '#/nouveau'],
      [geo, 'Situer la parcelle', 'ESQ › Site : cadastre, PLU, servitudes, vue 3D.', ph ? ph + '/esq/site' : ''],
      [est, 'Faire une première estimation', 'ESQ ou AVP › Estimation : lignes par lot, avec vos prix ou ceux de vos devis (DPGF) importés.', ph ? ph + '/avp/estimA' : ''],
      [vis, 'Faire une visite de chantier', 'Chantier › Visites et CR : photos sur plans, compte-rendu.', ph ? ph + '/chantier/chantier' : '']
    ];
  }
  async function homeBlocks(ctx, el) {
    if (!el) return;
    const P = ctx.projets(), S = await steps(P), done = S.filter(s => s[0]).length, hide = LSget('ts-pem-masque', false);
    const I = P.length ? await weekItems(P) : [];
    let h = '';
    if (P.length) h += `<div class="card wkcard"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Cette semaine</h2><a class="btn sm" href="#/semaine">Tout voir${I.length > 5 ? ' (' + I.length + ')' : ''}</a></div><div class="list">${I.length ? itemsHTML(I, 5) : '<p class="empty" style="margin:6px 0 0">Rien d\'urgent cette semaine.</p>'}</div></div>`;
    if (done < S.length && !hide) h += `<div class="card pem"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Prise en main <span class="hint">${done} / ${S.length}</span></h2><button class="btn sm" id="pemHide">Masquer</button></div>
      <ol class="pemL">${S.map(([ok, t, d, href]) => `<li class="${ok ? 'ok' : ''}"><span class="ck" aria-hidden="true">${ok ? '✓' : ''}</span><div>${href && !ok ? `<a href="${href}">${E(t)}</a>` : `<b>${E(t)}</b>`}<div class="m">${E(d)}</div></div></li>`).join('')}</ol>
      </div>`;
    el.innerHTML = h;
    const hb = document.getElementById('pemHide'); if (hb) hb.onclick = () => { try { localStorage.setItem('ts-pem-masque', 'true'); } catch (e) {} homeBlocks(ctx, el); };
  }

  /* ---------- projet exemple ----------
     Maison de ville en chantier (phase DET), cohérente d'une rubrique à l'autre : lots du marché et entreprises, intervenants,
     autorisations, règles du PLU, maquette 3D (maison, extension et gabarit théorique du PLU sur la parcelle), estimation PRO, offres reçues ligne à ligne pour chaque lot, marchés, planning des travaux, OS, situation,
     deux comptes-rendus de chantier (questions reprises et réglées), réserves. Les phases ESQ à ACT sont passées : seules
     leurs pièces utiles au chantier sont saisies. */
  async function sample() {
    /* 0.12.28 : un seul projet exemple ; s'il existe déjà (créé plus tôt ou reçu d'un autre appareil), on l'ouvre au lieu d'en créer un second */
    try { const ex = (await TSP.all()).find(x => x.code === 'EXEMPLE' && x.nom === 'Maison de ville (exemple)'); if (ex) return ex; } catch (e) {}
    const u = () => DB.uid(), d0 = today(), mois = n => addD(d0, n).slice(0, 7), ent = (nom, contact, tel) => ({ cid: '', nom, contact, tel, email: '' });
    const ADR = 'Rue de Paris', CP = '93100', VILLE = 'Montreuil';
    /* lots du marché : entreprise retenue, lots de la nomenclature qui les composent */
    const LOTS = [['01', 'Démolition, gros œuvre', ent('Bâtir Est', 'M. Lefèvre', '01 48 00 00 01'), ['01', '02']], ['02', 'Charpente, couverture', ent('Toits de France', 'Mme Roux', '01 48 00 00 02'), ['03', '04']],
      ['03', 'Menuiseries extérieures', ent('Fenêtres Martin', 'M. Martin', '01 48 00 00 03'), ['07']], ['04', 'Plâtrerie, peinture', ent('Plâtres Durand', 'M. Durand', '01 48 00 00 04'), ['09', '13']],
      ['05', 'Plomberie, chauffage', ent('Thermo Services', 'M. Diallo', '01 48 00 00 05'), ['14', '15']]];
    const lots = LOTS.map(([num, nom, e, comp]) => ({ id: u(), num, nom, ent: e, comp: comp.map(c => 'L:' + c) }));
    /* ouvrages de l'estimation PRO, par lot de la nomenclature : désignation, unité, quantité, prix unitaire estimé */
    const OUV = { '01': [['Curage intérieur complet', 'ens', 1, 9500], ['Dépose de cloisons', 'm²', 140, 14, 'unpmh2c2vtqa']],
      '02': [['Reprise en sous-œuvre du mur mitoyen', 'ml', 12, 1450], ['Ouverture dans mur porteur, linteau acier', 'u', 2, 4800], ['Dallage béton du rez-de-chaussée', 'm²', 70, 115]],
      '03': [['Renfort de charpente bois', 'ens', 1, 6800]], '04': [['Couverture en tuiles mécaniques', 'm²', 95, 165], ['Descentes d’eaux pluviales en acier', 'ml', 40, 37, 'unwrqver9y09']],
      '07': [['Fenêtres bois double vitrage', 'u', 9, 1650], ['Portes-fenêtres bois', 'u', 3, 2900]],
      '09': [['Doublage isolant collé ou sur ossature, plaque de plâtre', 'm²', 210, 58, 'web4'], ['Cloisons à parement en plaque de plâtre : Type 72/48 mm', 'm²', 120, 52, 'unzwaj65jh3w'], ['Faux-plafond BA13', 'm²', 140, 52, 'c9t2xrgifl12']], '13': [['Peinture sur murs et plafonds', 'm²', 520, 18, 'unzwb5cjeeln']],
      '14': [['WC suspendu complet (bâti-support, cuvette, plaque)', 'u', 2, 980, 'web5'], ['Lavabo avec robinetterie', 'u', 3, 690, 'web6'], ['Réseaux eau froide, eau chaude', 'ens', 1, 4200]], '15': [['Pompe à chaleur air / eau', 'u', 1, 13500], ['Radiateurs', 'u', 10, 620]] };
    /* les lignes portant un identifiant sont rattachées aux prestations de la base de prix (fichier de données TerraEstim) */
    const p = await TSP.create({ code: 'EXEMPLE', nom: 'Maison de ville (exemple)', phase: 'DET', ville: VILLE, cp: CP, adresse: ADR, parcelles: 'BH 83', geo: { lon: 2.42561, lat: 48.85600, insee: '93048', label: 'Rue de Paris 93100 Montreuil', name: 'Rue de Paris', postcode: '93100', city: 'Montreuil' }, moa: 'M. et Mme Martin', surface: '180', budget: '260000', typeOuvrage: 'Logement individuel', nature: 'Réhabilitation lourde',
      notes: "Projet d'exemple créé pour la prise en main : modifiez-le ou supprimez-le (Fiche et intervenants › Supprimer le projet).", lots,
      intervenants: [{ role: 'MOA', cid: '', nom: 'M. et Mme Martin', contact: 'M. Martin', tel: '06 00 00 00 01', email: '' }, { role: 'BET', cid: '', nom: 'Structures Est', contact: 'Mme Benali, ingénieure structure', tel: '01 48 00 00 10', email: '' }, { role: 'CSPS', cid: '', nom: 'Prévention 93', contact: 'M. Girard', tel: '01 48 00 00 11', email: '' }],
      etudes: addD(d0, -330), dce: addD(d0, -110), travaux: addD(d0, -35), reception: addD(d0, 150),
      autorisations: [{ type: 'Permis de construire', num: 'PC 093 048 26 X0001', depot: addD(d0, -240), decision: addD(d0, -150), etat: 'Accordé', notes: '' }, { type: 'Permis de construire modificatif', num: 'PC 093 048 26 X0001 M01', depot: addD(d0, -20), decision: '', etat: 'En instruction', notes: 'Modification de la façade sur jardin' }] });
    const doc = (app, coll, rid, data) => DB.put('docs', { id: TSLink.docId(app, coll, rid), app, coll, rid, projetId: p.id, chantierId: null, data, h: '', deleted: false });
    const key = 'ex-' + p.id.slice(0, 8);
    /* estimation PRO (TerraEstim) */
    const lig = Object.entries(OUV).flatMap(([lot, L]) => L.map(([des, unit, qte, pu, pid], i) => ({ id: `${key}-e${lot}${i}`, lot, pid: pid || '', des, unit, qte, pu })));
    await doc('estim', 'estimations', key + '-pro', { title: 'Estimation PRO', operation: p.nom, moa: p.moa, phase: 'PRO', mois: mois(-130), surface: 180, surfLabel: 'SDP', aleas: 5, tva: 10, lots: [], lignes: lig, created: Date.now() - 130 * 864e5, projet: p.id });
    /* offres reçues (DPGF remplies) : deux ou trois par lot du marché, ligne à ligne ; la retenue fait le marché */
    const OFF = { '01': [['Bâtir Est', 1.04], ['Maçonnerie Duval', 1.11], ['BTP Rénov', 1.19]], '02': [['Toits de France', 0.97], ['Couvertures Lemaire', 1.09]], '03': [['Fenêtres Martin', 1.02], ['Menuiserie du Parc', 1.14]],
      '04': [['Plâtres Durand', 0.99], ['Second Œuvre 93', 1.07]], '05': [['Thermo Services', 1.05], ['Clim Confort', 1.12]] };
    const mt = {}, recue = addD(d0, -88);
    for (const l of lots) {
      const codes = l.comp.map(c => c.slice(2));
      for (const [k, [entreprise, f]] of OFF[l.num].entries()) {
        let n = 0; const lignes = [];
        for (const c of codes) { lignes.push({ kind: 'chap', num: String(++n), des: (DEFAULT_LOTS.find(x => x[0] === c) || [, c])[1], lot: c });
          OUV[c].forEach(([des, unit, qte, pu, pid], i) => lignes.push({ kind: 'item', num: `${n}.${i + 1}`, des, chap: '', unit, qte, pu: Math.round(pu * f * (1 + ((i * 7 + k * 3) % 5 - 2) / 100) * 100) / 100, pid: pid || '', lot: c })); }
        const montant = Math.round(lignes.reduce((a, x) => a + (x.kind === 'item' ? x.qte * x.pu : 0), 0));
        if (k === 0) mt[l.num] = montant;
        await doc('estim', 'sources', `${key}-${l.num}-${k + 1}`, { projet: p.id, lot: codes[0], lots: codes.length > 1 ? codes : undefined, entreprise, montant, retenue: k === 0, rang: k + 1, demo: true, operation: p.nom, moa: p.moa, mois: recue.slice(0, 7), dateRecue: recue, lignes });
      }
    }
    const S = TSMod.SD;
    for (const l of lots) await S.put('marches', p.id, { lotId: l.id, montant: String(mt[l.num]), signe: addD(d0, -50), notifie: addD(d0, -45), delai: '8', notes: '' });
    await S.put('os', p.id, { num: '1', date: addD(d0, -35), type: 'Démarrage des travaux', lot: 'Tous lots', objet: 'Démarrage du chantier', montant: '', delai: '', signe: true, ordre: '001' });
    await S.put('os', p.id, { num: '2', date: addD(d0, -3), type: 'Travaux modificatifs', lot: '01 Démolition, gros œuvre · Bâtir Est', objet: 'Reprise en sous-œuvre complémentaire du mur mitoyen', montant: '6400', delai: '10', signe: false, ordre: '002' });
    await S.put('situations', p.id, { num: '1', mois: mois(-5), lot: '01 Démolition, gros œuvre · Bâtir Est', marche: String(mt['01']), cumul: String(Math.round(mt['01'] * 0.3)), visa: '', notes: '', ordre: '001' });
    /* planning des travaux (TerraPlanning) */
    const D = (v, uu) => ({ v, u: uu, e: false }), FS = (...ids) => ids.map(x => ({ uid: x, type: 'FS', lag: D(0, 'd') }));
    const T = [[1, 'Préparation', null, []], [2, 'Notification des marchés', D(0, 'd'), []], [2, 'Période de préparation', D(4, 'w'), FS(2)], [1, 'Travaux', null, []],
      [2, '01 Démolition, gros œuvre', D(8, 'w'), FS(3)], [2, '02 Charpente, couverture', D(4, 'w'), FS(5)], [2, '03 Menuiseries extérieures', D(3, 'w'), FS(6)],
      [2, '05 Plomberie, chauffage', D(5, 'w'), FS(6)], [2, '04 Plâtrerie, peinture', D(6, 'w'), FS(7)], [2, 'Réception', D(0, 'd'), FS(8, 9)]];
    const tasks = T.map(([level, name, dur, preds], i) => ({ uid: i + 1, name, level, dur: dur || D(0, 'd'), ms: !!dur && dur.v === 0, preds, pct: i === 1 || i === 2 ? 100 : i === 4 ? 40 : 0 }));
    const P = { title: p.nom, start: addD(d0, -63) + 'T09:00', statusDate: null, hoursPerDay: 7, tasks, meta: { operation: p.nom, document: 'Planning prévisionnel des travaux' }, projet: p.id };
    await doc('planning', 'plannings', key + '-travaux', { name: p.nom, updatedAt: Date.now(), rev: 1, project: P });
    /* règles du PLU (ESQ › Règles du PLU) : analyse de la zone UC91Jb2 du PLUi d'Est Ensemble pour la parcelle BH 83, valeurs reprises par l'enveloppe de la maquette */
    await S.put('plu', p.id, { format: 'terrasuite-plu', auto: false, date: d0, commune: 'Montreuil', document: 'PLUi Est Ensemble (200057875_PLUI_20260223)', parcelles: 'BH 83', zone: 'UC91Jb2', zoneNom: 'Centralité',
      constructible: { 'Implantation sur voie (indice 9)': 'Pas de règle chiffrée : alignement ou recul en harmonie avec les voisins (0 m retenu)', 'Limites séparatives (indice 1)': 'Sur les limites (0 m) ou en retrait de H/2, 3 m au moins',
        'Hauteur maximale (indice b2, bande principale)': '19,5 m, R+5', 'Bande principale (profondeur comptée depuis la voie)': '18 m', 'Hauteur en bande secondaire (indice b2)': '13,5 m, R+3', 'Emprise au sol (indice J)': '80 % dans la bande principale de 18 m, 20 % au-delà', 'Pleine terre (indice J)': '15 % de la bande principale, plus 20 % en coefficient de biotope ; 50 % de la bande secondaire' },
      synthese: "Parcelle d'angle sur deux voies : une seule bande principale, comptée depuis la rue au nord. Gabarit de la maquette : 19,5 m dans la bande principale de 18 m, 13,5 m au-delà, implantation à l'alignement et sur les limites ; le retrait de H/2 (construction écartée d'une limite), l'emprise par bande et les règles d'aspect sont à vérifier sur le règlement.",
      regles: [{ theme: 'Implantation', regle: 'Par rapport aux voies et emprises publiques (indice 9)', valeur: 'pas de règle chiffrée', extrait: 'Il n’est pas fixé de règle. L’implantation des constructions doit prendre en compte l’implantation des constructions voisines.', article: 'Fiche d’indices a', page: 200 },
        { theme: 'Implantation', regle: 'Par rapport aux limites séparatives (indice 1)', valeur: 'sur limite, ou retrait ≥ H/2 et ≥ 3 m', extrait: 'L’implantation des constructions est possible sur les limites séparatives ou en retrait.', article: 'Fiche d’indices b', page: 214 },
        { theme: 'Emprise et pleine terre', regle: 'Emprise au sol (indice J)', valeur: '80 % (bande principale), 20 % (bande secondaire)', extrait: 'Dans la bande principale d’une profondeur de 18 mètres, l’emprise au sol des constructions est limitée à 80 % maximum.', article: 'Fiche d’indices c', page: 237 },
        { theme: 'Emprise et pleine terre', regle: 'Pleine terre (indice J)', valeur: '15 % + 20 % de biotope (bande principale), 50 % (bande secondaire)', extrait: '', article: 'Fiche d’indices c', page: 237 },
        { theme: 'Hauteur', regle: 'Hauteur maximale (indice b2)', valeur: '19,5 m, R+5 ; 13,5 m, R+3 en bande secondaire', extrait: 'Dans la bande principale d’une profondeur de 18 mètres : la hauteur des constructions est limitée à 19,5 mètres maximum.', article: 'Fiche d’indices d', page: 263 },
        { theme: 'Hauteur', regle: 'Rez-de-chaussée sur rue (Montreuil, zone UC)', valeur: '3,60 m sous dalle', extrait: '', article: 'Fiche d’indices d', page: 254, attention: 'sans objet sous 200 m² de surface de plancher' }] });
    /* maquette 3D de l'ESQ (TerraModel), sur la parcelle BH 83 (cadastre ; repère en mètres, axes Lambert-93, origine à l'angle nord-ouest, notée dans model.geo :
       TerraGeo y place la maquette tout seul et masque le bâtiment existant de la parcelle ; rues au nord (bande principale) et à l'est) :
       maison existante de 6,50 × 10 m sur la rue nord, contre la limite ouest, R+1 et combles (égout 6,20 m, faîtage 9 m), extension sur jardin de 4,50 × 3,50 m ;
       gabarit théorique du PLU (calque PLU : parcelle, bande principale de 18 m à 19,5 m, bande secondaire à 13,5 m, paramètres dans M.env) ; niveaux RDC, R+1, Combles,
       surfaces calculées comme dans TerraModel. Gardée aussi dans ce navigateur pour la vue d'ensemble. */
    const MAQ = {"v":{},"f":{},"l":{},"n":7,"G":{"g1":{"nom":"Maison existante (R+1 et combles)","t":[0.193,-9.592,0],"m":{"v":{"1":[6.269,11.362,0],"2":[0,9.645,0],"3":[0,9.645,6.2],"4":[3.134,10.503,9],"5":[6.269,11.362,6.2],"7":[8.91,1.717,0],"8":[2.641,0,0],"9":[2.641,0,6.2],"10":[5.776,0.858,9],"11":[8.91,1.717,6.2]},"f":{"6":{"o":[1,2,3,4,5],"h":[],"m":"enduit"},"12":{"o":[11,10,9,8,7],"h":[],"m":"enduit"},"13":{"o":[7,8,2,1],"h":[]},"14":{"o":[8,9,3,2],"h":[],"m":"enduit"},"15":{"o":[9,10,4,3],"h":[],"m":"tuile"},"16":{"o":[10,11,5,4],"h":[],"m":"tuile"},"17":{"o":[11,7,1,5],"h":[],"m":"enduit"}},"l":{},"n":18}},"g2":{"nom":"Extension sur jardin","t":[2.834,-12.968,0],"m":{"v":{"1":[4.34,4.565,0],"2":[0,3.376,0],"3":[0.925,0,0],"4":[5.265,1.189,0],"6":[4.34,4.565,2.9],"7":[0,3.376,2.9],"8":[0.925,0,2.9],"9":[5.265,1.189,2.9]},"f":{"5":{"o":[4,3,2,1],"h":[]},"10":{"o":[6,7,8,9],"h":[],"m":"zinc"},"11":{"o":[1,2,7,6],"h":[],"m":"bois"},"12":{"o":[2,3,8,7],"h":[],"m":"bois"},"13":{"o":[3,4,9,8],"h":[],"m":"bois"},"14":{"o":[4,1,6,9],"h":[],"m":"bois"}},"l":{},"n":15}},"g3":{"nom":"Enveloppe du PLU · bande principale","t":[0,-19.587,0],"m":{"v":{"1":[14.6,21.177,0],"2":[12.05,22.887,0],"3":[6.7,21.437,0],"4":[0,19.587,0],"5":[2.58,10.217,0],"6":[3.51,6.826,0],"7":[4.779,2.233,0],"8":[8.853,3.358,0],"9":[13.862,0,0],"10":[15.84,0.387,0],"11":[15.11,12.757,0],"13":[14.6,21.177,19.5],"14":[12.05,22.887,19.5],"15":[6.7,21.437,19.5],"16":[0,19.587,19.5],"17":[2.58,10.217,19.5],"18":[3.51,6.826,19.5],"19":[4.779,2.233,19.5],"20":[8.853,3.358,19.5],"21":[13.862,0,19.5],"22":[15.84,0.387,19.5],"23":[15.11,12.757,19.5]},"f":{"12":{"o":[11,10,9,8,7,6,5,4,3,2,1],"h":[]},"24":{"o":[13,14,15,16,17,18,19,20,21,22,23],"h":[]},"25":{"o":[1,2,14,13],"h":[]},"26":{"o":[2,3,15,14],"h":[]},"27":{"o":[3,4,16,15],"h":[]},"28":{"o":[4,5,17,16],"h":[]},"29":{"o":[5,6,18,17],"h":[]},"30":{"o":[6,7,19,18],"h":[]},"31":{"o":[7,8,20,19],"h":[]},"32":{"o":[8,9,21,20],"h":[]},"33":{"o":[9,10,22,21],"h":[]},"34":{"o":[10,11,23,22],"h":[]},"35":{"o":[11,1,13,23],"h":[]}},"l":{},"n":36},"tag":"PLU","plu":1,"lock":true,"mat":"enveloppe"},"g4":{"nom":"Enveloppe du PLU · bande secondaire","t":[4.779,-21.16,0],"m":{"v":{"1":[0,3.806,0],"2":[1.051,0,0],"3":[9.083,1.573,0],"4":[4.075,4.931,0],"6":[0,3.806,13.5],"7":[1.051,0,13.5],"8":[9.083,1.573,13.5],"9":[4.075,4.931,13.5]},"f":{"5":{"o":[4,3,2,1],"h":[]},"10":{"o":[6,7,8,9],"h":[]},"11":{"o":[1,2,7,6],"h":[]},"12":{"o":[2,3,8,7],"h":[]},"13":{"o":[3,4,9,8],"h":[]},"14":{"o":[4,1,6,9],"h":[]}},"l":{},"n":15},"tag":"PLU","plu":1,"lock":true,"mat":"enveloppe"},"g5":{"nom":"Parcelle","t":[0,-21.16,0.01],"m":{"v":{"1":[15.84,1.96,0],"2":[15.11,14.33,0],"3":[14.6,22.75,0],"4":[12.05,24.46,0],"5":[6.7,23.01,0],"6":[0,21.16,0],"7":[2.58,11.79,0],"8":[3.51,8.399,0],"9":[5.83,0,0]},"f":{},"l":{"10":[1,2],"11":[2,3],"12":[3,4],"13":[4,5],"14":[5,6],"15":[6,7],"16":[7,8],"17":[8,9],"18":[9,1]},"n":19},"tag":"PLU","plu":1,"lock":true}},"mat":{"enveloppe":{"nom":"Enveloppe du PLU","c":"#8E6BD8","a":0.3},"enduit":{"nom":"Enduit blanc","c":"#EEEAE2","a":1},"tuile":{"nom":"Tuile","c":"#B05A3A","a":1},"bois":{"nom":"Bois clair","c":"#C9A36B","a":1},"zinc":{"nom":"Zinc","c":"#8E9599","a":1}},"tags":{"PLU":{"vis":true}},"niv":[{"nom":"RDC","z":0},{"nom":"R+1","z":3},{"nom":"Combles","z":6.2}],"env":{"voie":0,"lim":0,"H":19.5,"emp":80,"pt":15,"het":3,"kinds":["voie2","voie2","voie","voie","voie","limite","limite","limite","limite"],"dx":null,"bp":18,"Hs":13.5},"geo":{"x":657845.71,"y":6861935.46,"rot":0,"masquer":"parcelle","note":"Origine : angle nord-ouest de la parcelle BH 83, en Lambert-93"}}, MAQN = [{"nom":"RDC","z":0,"surface":80.75,"brute":80.75},{"nom":"R+1","z":3,"surface":65,"brute":65},{"nom":"Combles","z":6.2,"surface":23.21,"brute":63.84}];
    const maq = { id: p.id, projetId: p.id, nom: TSP.label ? TSP.label(p) : p.nom, version: '0.51.5', maj: new Date().toISOString(), model: MAQ, segs: { circle: 24, poly: 6, arc: 12 }, units: 'm', scenes: [], style: 'mat', surf: { niveaux: MAQN, emprise: 80.75 } };
    await doc('terramodel', 'maquettes', p.id, maq);
    try { const L = JSON.parse(localStorage.getItem('terramodel-maquettes') || '{}') || {}; if (!L[p.id]) { L[p.id] = maq; localStorage.setItem('terramodel-maquettes', JSON.stringify(L)); } } catch (e) {}
    /* chantier : intervenants, deux comptes-rendus, réserves */
    const ag = typeof Carnet !== 'undefined' && Carnet.agence ? Carnet.agence() : null, arch = ag && Carnet.architecte ? Carnet.architecte() : null;
    const ents = [{ id: u(), role: 'MOA', nom: 'M. et Mme Martin', contact: 'M. Martin', fonction: '', tel: '', email: '', convoque: true }, { id: u(), role: 'MOE', nom: ag ? ag.nom : 'Agence', contact: arch ? [arch.prenom, arch.nom].filter(Boolean).join(' ') : '', fonction: 'Architecte', tel: '', email: '', convoque: true },
      { id: u(), role: 'BET', nom: 'Structures Est', contact: 'Mme Benali', fonction: 'Ingénieure structure', tel: '', email: '', convoque: false }];
    const cl = lots.map(l => { const e = { id: u(), role: 'ENT', nom: l.ent.nom, contact: l.ent.contact, fonction: '', tel: l.ent.tel, email: '', convoque: true }; ents.push(e); return { id: u(), code: l.num, nom: l.nom, entrepriseId: e.id }; });
    const ch = { id: u(), nom: p.nom, code: p.code, adresse: `${ADR}, ${CP} ${VILLE}`, moa: p.moa, moe: ag ? ag.nom : '', projetId: p.id, lots: cl, entreprises: ents, emetteurId: ents[1].id };
    ch.chantierId = ch.id; await DB.put('chantiers', ch);
    const E0 = ents.filter(e => e.role === 'ENT'), entOf = i => E0[i].id, moe = ents[1].id;
    const q = (cr, seq, li, titre, texte, extra = {}) => ({ id: u(), qid: u(), cr, crt: 'C', seq, lotId: li < 0 ? '' : cl[li].id, localisation: '', titre, texte, emetteurId: moe, destinataires: li < 0 ? ['TOUS'] : [entOf(li)], destAuto: true, statut: 'afaire', echeance: '', photoIds: [], origine: null, ...extra });
    const jour = d => { const s = new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: '2-digit' }); return s.charAt(0).toUpperCase() + s.slice(1); };
    const dC1 = addD(d0, -13), dC2 = addD(d0, -6), pres = v => Object.fromEntries(ents.map((e, i) => [e.id, v[i]]).filter(x => x[1]));
    const Q1 = [q(1, 1, 0, 'Plans d\'exécution', 'Transmettre les plans d\'exécution de la reprise en sous-œuvre, visés par le BET structure.', { echeance: addD(dC1, 5) }),
      q(1, 2, 1, 'Tuiles', 'Fournir la fiche technique des tuiles et le calepinage de la couverture pour validation.', { echeance: addD(dC1, 10) }),
      q(1, 3, 2, 'Cotes des baies', 'Relever les cotes des baies sur site avant fabrication ; aucune fabrication sans bon pour exécution de la maîtrise d\'œuvre.'),
      q(1, 4, -1, 'Installation de chantier', 'Compléter le panneau de chantier (numéro du permis, intervenants) et la signalétique d\'accès.', { statut: 'fait', regleeAu: 'C01' })];
    await DB.put('visites', { id: u(), chantierId: ch.id, type: 'C', numero: 1, date: dC1, heure: '09:30', meteo: 'Beau temps, 12 °C', redacteur: ents[1].contact, presents: pres(['O', 'O', 'E', 'O', 'O', 'R', 'N', 'O']), convoques: {}, approb: 'none', autres: '', observations: Q1, prochaine: jour(dC2) + ' à 9 h 30 sur site', diffusion: '', qMax: 4 });
    const carry = o => ({ ...o, id: u(), origine: 'C01' });
    const Q2 = [{ ...carry(Q1[0]), statut: 'fait', regleeAu: 'C02', texte: Q1[0].texte + '\nPlans reçus et visés le ' + new Date(addD(dC1, 4) + 'T12:00').toLocaleDateString('fr-FR') + '.' }, carry(Q1[1]), carry(Q1[2]),
      q(2, 1, 0, 'Fissure du mur mitoyen', 'Fissure en pied du mur mitoyen, côté séjour : reprise à prévoir avant le doublage.', { echeance: addD(dC2, 4) }),
      q(2, 2, 4, 'Réservations', 'Prévoir les réservations pour l\'évacuation de la salle d\'eau du R+1 avant le coulage de la dalle.', { echeance: addD(dC2, 3) })];
    await DB.put('visites', { id: u(), chantierId: ch.id, type: 'C', numero: 2, date: dC2, heure: '09:30', meteo: 'Couvert, 9 °C', redacteur: ents[1].contact, presents: pres(['O', 'O', '', 'O', 'O', 'O', 'E', 'O']), convoques: {}, approb: 'ok', autres: '', observations: Q2, prochaine: jour(addD(dC2, 7)) + ' à 9 h 30 sur site', diffusion: '', qMax: 2 });
    const R = [['Fissure en pied du mur mitoyen, à reprendre (question C02.01)', 'Séjour, RDC', cl[0].id, addD(d0, -2)], ['Solin de cheminée non étanche', 'Toiture', cl[1].id, addD(d0, 4)], ['Jeu en partie haute de la porte-fenêtre', 'Chambre 1, R+1', cl[2].id, addD(d0, 6)]];
    let n = 0; for (const [description, localisation, lotId, echeance] of R) await DB.put('reserves', { id: u(), chantierId: ch.id, numero: ++n, lotId, description, localisation, planId: null, x: null, y: null, photoIds: [], statut: 'ouverte', phase: 'chantier', dateConstat: dC2, dateLevee: '', echeance, commentaire: '' });
    if (typeof Sync !== 'undefined') Sync.soon();
    return p;
  }

  /* ---------- partage : page autonome de l'état du projet, à envoyer au maître d'ouvrage ou aux entreprises ---------- */
  async function share(p) {
    const ag = typeof Carnet !== 'undefined' && Carnet.agence ? Carnet.agence() : null;
    const { vis, res, chs } = await chantierData();
    const mineCh = chs.filter(c => c.projetId === p.id), lotsCh = mineCh.flatMap(c => c.lots || []);
    const V = vis.filter(v => v._ch.projetId === p.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const Ro = res.filter(r => r._ch.projetId === p.id && r.statut !== 'levee').sort((a, b) => (a.numero || 0) - (b.numero || 0));
    const D = (await suiteDocs()).filter(d => d.projetId === p.id && !d.deleted).map(d => ({ c: d.coll, ...d.data }));
    const M = new Map(D.filter(x => x.c === 'marches').map(x => [x.lotId, x]));
    const lotN = id => { const l = lotsCh.find(x => x.id === id); return l ? [l.code, l.nom].filter(Boolean).join(' ') : ''; };
    const tr = (cells, th) => `<tr>${cells.map(c => `<${th ? 'th' : 'td'}>${c}</${th ? 'th' : 'td'}>`).join('')}</tr>`;
    const sec = (t, body) => body ? `<h2>${E(t)}</h2>${body}` : '';
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${E(p.code || '')} · ${E(p.nom || '')} : état du projet</title>
<style>body{font:15px/1.5 system-ui,sans-serif;color:#1c1f22;max-width:880px;margin:0 auto;padding:24px 18px}h1{font-size:24px;margin:4px 0}h2{font-size:17px;margin:26px 0 8px;border-bottom:2px solid #b5532f;padding-bottom:4px}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e2ddd5;vertical-align:top}th{color:#5f6368;font-weight:600}.k{color:#5f6368;font-size:13px}.ag{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:#5f6368;font-size:13px}.n{text-align:right;white-space:nowrap}footer{margin-top:30px;color:#888;font-size:12px}</style></head><body>
<div class="ag"><div><b>${E(ag ? ag.nom : '')}</b>${ag ? '<br>' + E([ag.adresse, [ag.cp, ag.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ')) : ''}</div><div>État au ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</div></div>
<div class="k" style="margin-top:18px">Projet${p.phase ? ' · phase ' + E(p.phase) : ''}</div><h1>${E(p.code || '')} · ${E(p.nom || '')}</h1><div>${E([p.adresse, [p.cp, p.ville].filter(Boolean).join(' ')].filter(Boolean).join(', '))}${p.moa ? "<br>Maître d'ouvrage : " + E(p.moa) : ''}</div>
${sec('Lots et entreprises', (p.lots || []).length ? `<table>${tr(['Lot', 'Entreprise', 'Marché HT'], true)}${p.lots.map(l => tr([E([l.num, l.nom].filter(Boolean).join(' ')), E(l.ent && l.ent.nom || 'à désigner'), `<span class="n">${M.get(l.id) && num(M.get(l.id).montant) ? NF.format(num(M.get(l.id).montant)) + ' €' : ''}</span>`])).join('')}</table>` : '')}
${sec("Autorisations d'urbanisme", (p.autorisations || []).length ? `<table>${tr(['Dossier', 'N°', 'Dépôt', 'Décision', 'État'], true)}${p.autorisations.map(a => tr([E(a.type), E(a.num || ''), E(a.depot ? new Date(a.depot).toLocaleDateString('fr-FR') : ''), E(a.decision ? new Date(a.decision).toLocaleDateString('fr-FR') : ''), E(a.etat || '')])).join('')}</table>` : '')}
${sec('Réunions de chantier', V.length ? `<table>${tr(['Compte-rendu', 'Date', 'Prochaine réunion'], true)}${V.slice(0, 6).map(v => tr([E('CR n° ' + (v.numero || '')), E(v.date ? new Date(v.date).toLocaleDateString('fr-FR') : ''), E(v.prochaine || '')])).join('')}</table>` : '')}
${sec(`Réserves ouvertes (${Ro.length})`, Ro.length ? `<table>${tr(['N°', 'Lot', 'Localisation', 'Réserve', 'À lever avant'], true)}${Ro.map(r => tr([E(r.numero || ''), E(lotN(r.lotId)), E(r.localisation || ''), E(r.description || ''), E(r.echeance ? new Date(r.echeance).toLocaleDateString('fr-FR') : '')])).join('')}</table>` : '')}
<footer>Document établi avec TerraSuite. Il reflète l'état du projet à la date indiquée ; les comptes-rendus et PV signés font foi.</footer></body></html>`;
    const name = `${(p.code || 'Projet').replace(/[^\w-]+/g, '_')} - état du projet.html`, blob = new Blob([html], { type: 'text/html' });
    try { const f = new File([blob], name, { type: 'text/html' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: `${p.code || ''} · ${p.nom || ''}` }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  return { search, week, homeBlocks, share, sample, weekItems };
})();
