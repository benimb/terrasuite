/* TerraSuite : application unique, le projet au centre.
   Un projet s'ouvre sur ses onglets de phases (ESQ, AVP, PRO / DCE, analyse des offres, chantier, OPR, réception, GPA),
   plus le planning et la fiche, transversaux. Les modules existants (TerraGeo, TerraEstim, TerraPlanning, TerraChantier,
   TerraDocs, TerraContacts, TerraModel) s'ouvrent dans l'onglet, sur le projet ; leurs données sont synchronisées par ts-link.js et sync.js.
   Les bibliothèques communes à tous les projets (catalogue des produits, base de prix, articles de CCTP, contacts, veille AO) sont à part. */
const TS_VERSION = '0.12.68';
const TSApp = (() => {
  const SVG = {
    back: '<path d="M15 18l-6-6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>', lib: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    map: '<path d="M9 4L3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13M15 6.5v13"/>',
    reload: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'
  };
  /* maison pleine : un projet existant ; la même en pointillé : un projet à créer */
  const HOUSE = dash => `<svg class="house" viewBox="0 0 64 64" aria-hidden="true">${dash
    ? '<path d="M10 30 L32 11 L54 30 V54 H10 Z" fill="none" stroke="#176bcb" stroke-width="3" stroke-dasharray="6 5" stroke-linejoin="round"/><path d="M32 33 V47 M25 40 H39" stroke="#176bcb" stroke-width="3" stroke-linecap="round"/>'
    : '<path d="M10 30 L32 11 L54 30 V54 H10 Z" fill="#176bcb" stroke="#176bcb" stroke-width="3" stroke-linejoin="round"/><rect x="27" y="38" width="10" height="16" rx="1.5" fill="#fff"/>'}</svg>`;
  const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${SVG[n] || ''}</svg>`;
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  /* ---------- onglets du projet : phases de la mission ---------- */
  const T_GEO = p => `TerraGeo/TerraGeo.html#projet=${p.id}`, T_EST = ph => p => `TerraEstim/TerraEstim.html#projet=${p.id}&phase=${ph}`, T_CH = t => p => `TerraChantier/index.html#/projet/${p.id}/${t}`, T_MOD = p => `TerraModel/TerraModel.html#projet=${p.id}`;
  const TABS = [
    { id: 'apercu', nom: "Vue d'ensemble", c: '#176bcb', subs: [['apercu', "Vue d'ensemble", 'native']] },
    { id: 'esq', nom: 'ESQ', c: '#a16207', subs: [['prog', 'Programme', 'native'], ['releve', "Relevé de l'existant", 'native'], ['site', 'Site', 'frame', T_GEO], ['plu', 'Règles du PLU', 'native'], ['secu', 'Incendie, accessibilité', 'native'], ['m3d', 'Maquette 3D', 'frame', T_MOD], ['esq', 'Estimation', 'frame', T_EST('ESQ'), '[data-tab=est]']] },
    { id: 'avp', nom: 'AVP', c: '#5f7a0a', subs: [['plans', 'Plans et notice', 'native'], ['estimA', 'Estimation', 'frame', T_EST('AVP'), '[data-tab=est]'], ['auto', 'PC, DP, modificatifs', 'native']] },
    { id: 'pro', nom: 'PRO / DCE', c: '#15803d', subs: [['estim', 'Estimation', 'frame', T_EST('PRO'), '[data-tab=est]'], ['desc', 'Descriptif (CCTP)', 'frame', T_EST('PRO'), '[data-tab=cctp]'], ['produits', 'Produits', 'frame', p => `TerraDocs/TerraDocs.html#projet=${p.id}`], ['dce', 'Dossier DCE', 'native']] },
    { id: 'act', nom: 'Analyse des offres', c: '#0e7490', subs: [['offres', "Devis d'entreprises", 'frame', p => `TerraEstim/TerraEstim.html#dpgf=${p.id}`], ['rapport', "Rapport d'analyse", 'native'], ['marches', 'Marchés', 'native']] },
    { id: 'chantier', nom: 'Chantier', c: '#7a4fb0', subs: [['chantier', 'Visites et CR', 'frame', T_CH('visites')], ['os', 'Ordres de service', 'native'], ['situations', 'Situations', 'native']] },
    { id: 'opr', nom: 'OPR', c: '#c2410c', subs: [['opr', 'Réserves', 'frame', T_CH('reserves')], ['pvopr', "PV d'OPR", 'native']] },
    { id: 'recep', nom: 'Réception', c: '#be185d', subs: [['pv', 'PV de réception, levée des réserves', 'native'], ['doe', 'DOE, DIUO', 'native']] },
    { id: 'gpa', nom: 'GPA', c: '#6b7280', subs: [['gpa', 'Désordres signalés', 'native'], ['fingpa', 'Fin de GPA', 'native']] },
    { id: 'planning', nom: 'Planning', c: '#2f6fb5', tr: true, subs: [['planning', 'Planning', 'frame', p => `TerraPlanning/TerraPlanning.html#projet=${p.id}`]] },
    { id: 'projet', nom: 'Fiche et intervenants', c: '#3b5b8c', tr: true, subs: [['fiche', 'Fiche, intervenants, lots du marché', 'frame', p => `TerraChantier/contacts.html#/projets/${p.id}`]] }
  ];
  const SOON = {
    m3d: ['Maquette 3D', "Modeleur de volumes posé sur la parcelle du site : niveaux, toitures, ouvertures. Ses surfaces alimenteront l'estimation sommaire et ses niveaux les plans du chantier."],
    esq: ['Estimation sommaire', "Surfaces de la maquette 3D × ratios au m² × indice du lieu du site, comparées aux projets semblables de la base commune. En attendant, l'estimation détaillée est dans AVP et PRO / DCE."],
    plans: ['Plans et notice', "Dépôt des plans et de la notice de l'avant-projet (PDF), avec indice et date ; repris dans le dossier de PC."],
    dce: ['Dossier DCE', 'Assemblage du dossier de consultation : CCTP par pièce, DPGF vierges par lot, plans, planning, règlement de consultation.'],
    rapport: ["Rapport d'analyse des offres", "Comparaison ligne à ligne des DPGF avec l'estimation, notation, proposition d'attribution par lot. Les offres reçues sont dans le sous-onglet voisin."],
    marches: ['Marchés', "Entreprise retenue et montant par lot ; repris dans les intervenants, le planning et le chantier. L'attribution des lots se fait aujourd'hui dans Fiche et intervenants."],
    os: ['Ordres de service', 'OS de démarrage et OS modificatifs : numérotation, objet, montants, délais, signature.'],
    situations: ['Situations de travaux', "Avancement et montants par lot et par mois, visa de l'architecte, récapitulatif des paiements."],
    pvopr: ["PV d'opérations préalables à la réception", "Liste des réserves par lot reprise du sous-onglet Réserves, signée sur place et envoyée aux entreprises."],
    pv: ['PV de réception, PV de levée des réserves', 'Réception avec ou sans réserves, par lot ou tous lots ; levée des réserves une à une avec photo après intervention ; PV de non-réception.'],
    doe: ['DOE, DIUO', 'Dossiers des ouvrages exécutés reçus par lot ; produits posés repris des prescriptions.'],
    gpa: ['Désordres signalés', "Réclamations du maître d'ouvrage pendant l'année de parfait achèvement, suivi des interventions des entreprises."],
    fingpa: ['Fin de GPA', 'Courrier de fin de garantie de parfait achèvement, libération des retenues de garantie.']
  };
  /* aide courte de chaque rubrique : affichée à la première visite, puis par le bouton ⓘ de l'en-tête */
  const ICO_GEAR = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  const ICO_INFO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';
  const HELPS = {
    releve: "Visite d'un logement existant : pièces, photos, cotes et liaisons, puis plan approximatif (ébauche automatique ou plan de Claude d'après les photos), export PDF à l'échelle et DXF.",
    prog: "Locaux et surfaces utiles par bâtiment et niveau, saisis ou importés d'une analyse ; comparés en direct à la maquette 3D.",
    site: "Étude de la parcelle (TerraGeo) : cadastre, PLU, servitudes, risques, vue 3D. La parcelle choisie sert à l'enveloppe du PLU, au bandeau du projet et à l'indice de prix du lieu.",
    plu: "« Récupérer le règlement » lit le règlement de la zone du projet ; les règles retenues (hauteur, emprise, reculs, pleine terre) alimentent l'enveloppe constructible de la maquette 3D.",
    secu: "Classement du bâtiment (habitation, ERP, IGH, lieu de travail) et exigences incendie et accessibilité, contrôlées sur la maquette 3D.",
    m3d: "Maquette 3D (TerraModel) : volumes, enveloppe du PLU, variantes, ensoleillement ; ses surfaces par niveau sont reprises par l'estimation. Le bouton plein écran l'ouvre en grand.",
    esq: "Estimation sommaire de l'esquisse (TerraEstim) : surfaces de la maquette, ratios au m², indice du lieu.",
    estimA: "Estimation de l'avant-projet (TerraEstim) : lignes par lot, quantités tirées des métrés de la maquette, prix saisis ou repris de vos devis (DPGF) importés.",
    auto: "Permis de construire, déclarations préalables et modificatifs : numéros, dates de dépôt et de délivrance, délais d'instruction et de recours.",
    estim: "Estimation PRO / DCE (TerraEstim) : estimatif détaillé par lot du marché, DPGF vierges pour les entreprises.",
    desc: "Descriptif : articles de CCTP reliés aux lignes de l'estimation et aux produits prescrits ; CCTP Word par lot du marché.",
    produits: "Produits prescrits pour ce projet (TerraDocs) : fiches techniques, DoP, FDES, avis techniques, classés par lot.",
    offres: "Devis d'entreprises : DPGF reçues, importées et comparées à l'estimation ; entreprise retenue par lot.",
    chantier: "Visites et comptes-rendus (TerraChantier) : photos localisées sur les plans, CR numérotés par type de réunion, questions suivies d'un CR à l'autre, points de contrôle avant les OPR.",
    opr: "Réserves (TerraChantier) : relevées par lot sur les plans, avec photos ; reprises dans le PV d'OPR et dans la levée des réserves.",
    planning: "Planning du projet (TerraPlanning) : études et chantier, entreprises par lot reprises des lots du marché ; export MS Project.",
    fiche: "Fiche du projet : code, adresse, maître d'ouvrage, intervenants, lots du marché et entreprises retenues, repris par toutes les rubriques."
  };
  /* section du guide utilisateur (aide/index.html) de chaque rubrique */
  const GUIDE = { site: '42-terrageo-etude-de-parcelle', m3d: '41-terramodel-maquette-3d', esq: '43-terraestim-estimation-dpgf-cctp', estimA: '43-terraestim-estimation-dpgf-cctp', estim: '43-terraestim-estimation-dpgf-cctp', desc: '43-terraestim-estimation-dpgf-cctp', offres: '43-terraestim-estimation-dpgf-cctp', planning: '44-terraplanning-planning', chantier: '45-terrachantier-visites-comptes-rendus-reserves', opr: '45-terrachantier-visites-comptes-rendus-reserves', produits: '46-terradocs-produits-et-fiches-techniques', fiche: '47-terracontacts-contacts-et-intervenants' };
  const helpOf = sub => HELPS[sub[0]] || (SOON[sub[0]] && SOON[sub[0]][1]) || '';
  function introBar(sub, tab) {
    const bar = document.getElementById('pIntro'), btns = ['pInfo', 'pInfo2'].map(i => document.getElementById(i)).filter(Boolean), txt = helpOf(sub); if (!bar) return;
    if (!txt) { btns.forEach(b => b.hidden = true); return; }
    bar.style.setProperty('--c', tab.c);
    bar.innerHTML = `<span class="ic">${ICO_INFO}</span><span class="tx"><b>${E(sub[1])}</b> · ${E(txt)}</span><span class="pacts"><a class="btn sm" href="aide/index.html#${GUIDE[sub[0]] || '3-le-projet'}" target="_blank" rel="noopener" title="Section du guide utilisateur">Guide</a><button class="btn sm" id="pIntroX" aria-label="Masquer l'aide">Compris</button><button class="btn sm" id="pIntroAll" title="Les bandeaux d'aide ne s'ouvriront plus d'eux-mêmes ; le bouton (i) les rouvre à la demande">Masquer toute l'aide</button></span>`;
    const set = on => { bar.hidden = !on; btns.forEach(b => { b.setAttribute('aria-expanded', String(on)); b.classList.toggle('on', on); }); };
    const k = 'ts-aide-vue-' + sub[0]; set(!LS.get(k, false) && !LS.get('ts-aide-off', false)); LS.set(k, true);
    document.getElementById('pIntroX').onclick = () => set(false);
    document.getElementById('pIntroAll').onclick = () => { LS.set('ts-aide-off', true); set(false); toast("Aide masquée : le bouton (i) l'affiche à la demande"); };
    btns.forEach(b => b.onclick = () => set(bar.hidden));
  }
  const PH2TAB = { 'Faisabilité': 'esq', ESQ: 'esq', APS: 'avp', APD: 'avp', PC: 'avp', PRO: 'pro', DCE: 'pro', ACT: 'act', VISA: 'chantier', DET: 'chantier', AOR: 'opr', GPA: 'gpa' };
  const GRP = { esq: 'Études', avp: 'Études', pro: 'Études', act: 'Études', chantier: 'Chantier', opr: 'Chantier', recep: 'Chantier', gpa: 'Chantier', planning: 'Projet', projet: 'Projet' };
  const FULL = { esq: 'Esquisse', avp: 'Avant-projet, permis de construire', pro: 'Projet, dossier de consultation des entreprises', act: 'Assistance aux contrats de travaux', opr: 'Opérations préalables à la réception', gpa: 'Garantie de parfait achèvement' };
  const PHASE_ORDER = TABS.filter(t => !t.tr && t.id !== 'apercu').map(t => t.id);
  const tabOf = id => TABS.find(t => t.id === id);

  /* ---------- bibliothèques communes ---------- */
  const LIBS = [
    { id: 'catalogue', ic: 'docs', nom: 'Catalogue des produits', c: '#108372', url: 'TerraDocs/TerraDocs.html', click: '[data-tab=produits]' },
    { id: 'prix', ic: 'estim', nom: 'Base de prix', c: '#108362', url: 'TerraEstim/TerraEstim.html', click: '[data-tab=lib]' },
    { id: 'cctp', ic: 'estim', nom: 'Articles de CCTP types', c: '#108362', url: 'TerraEstim/TerraEstim.html', click: '[data-tab=cctp]' },
    { id: 'contacts', ic: 'contacts', nom: 'Contacts', c: '#0A7F90', url: 'TerraChantier/contacts.html' },
    { id: 'ao', ic: 'sourcing', nom: "Veille appels d'offres", c: '#0D8283', url: 'TerraSourcing/TerraSourcing.html' }
  ];

  /* applications utilisables seules, sans projet (maquette, planning, étude de parcelle, estimation, visites) */
  const APPS = [
    { id: 'maquette', ic: 'model', nom: 'Maquette 3D', d: 'Volumes, faisabilité, enveloppe du PLU, images (TerraModel)', c: '#087BBD', url: 'TerraModel/TerraModel.html' },
    { id: 'site', ic: 'geo', nom: 'Étude de parcelle', d: 'Cadastre, PLU, risques, vue 3D du site (TerraGeo)', c: '#06854B', url: 'TerraGeo/TerraGeo.html' },
    { id: 'planning', ic: 'planning', nom: 'Planning', d: "Gantt d'études, de chantier ou d'agence (TerraPlanning)", c: '#067DA0', url: 'TerraPlanning/TerraPlanning.html' },
    { id: 'estimation', ic: 'estim', nom: 'Estimation', d: 'Estimatif, DPGF, CCTP (TerraEstim)', c: '#108362', url: 'TerraEstim/TerraEstim.html' },
    { id: 'visites', ic: 'chantier', nom: 'Visites et comptes-rendus', d: 'Photos, CR, réserves (TerraChantier)', c: '#0D72DF', url: 'TerraChantier/index.html' }
  ];
  /* icône de l'application (suite/icons/apps), à la place de la pastille de couleur */
  const appIco = (b, px = 18) => `<img class="appico" src="suite/icons/apps/${b.ic}.svg" width="${px}" height="${px}" alt="" style="flex:none;width:${px}px;height:${px}px;border-radius:${Math.round(px * .23)}px">`;
  const PIN_ICO = '<svg class="house" viewBox="0 0 64 64" aria-hidden="true"><path d="M8 50 L24 42 L40 50 L56 42 L56 14 L40 22 L24 14 L8 22 Z" fill="none" stroke="#176bcb" stroke-width="3" stroke-linejoin="round"/><path d="M32 12c-6 0-10 4.5-10 10 0 7.5 10 18 10 18s10-10.5 10-18c0-5.5-4-10-10-10z" fill="#176bcb"/><circle cx="32" cy="22" r="3.6" fill="#fff"/></svg>';
  const APPS_ICO = '<svg class="house" viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="10" width="19" height="19" rx="4" fill="#176bcb"/><rect x="35" y="10" width="19" height="19" rx="4" fill="none" stroke="#176bcb" stroke-width="3"/><rect x="10" y="35" width="19" height="19" rx="4" fill="none" stroke="#176bcb" stroke-width="3"/><rect x="35" y="35" width="19" height="19" rx="4" fill="#176bcb"/></svg>';

  /* ---------- état ---------- */
  const st = { projets: [], q: '', route: [], frames: new Map(), installEvt: null, counts: {} };
  const $m = () => document.getElementById('main');
  const go = h => { if (location.hash !== h) location.hash = h; else draw(); };
  const CTX = { main: () => $m(), ico: n => ico(n), projets: () => st.projets, go: h => go(h), reload: () => loadProjets(), phase: p => tabOf(PH2TAB[p.phase]) };

  /* ---------- données d'un projet, lues dans les bases de l'appareil ---------- */
  function idbGet(dbName, store, key) {
    return new Promise(ok => { try { const r = indexedDB.open(dbName); r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} ok(null); };
      r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains(store)) { d.close(); return ok(null); } const q = d.transaction(store).objectStore(store).get(key); q.onsuccess = () => { ok(q.result || null); d.close(); }; q.onerror = () => { ok(null); d.close(); }; };
      r.onerror = () => ok(null); } catch (e) { ok(null); } });
  }
  let cacheEst = null, cacheAt = 0;
  async function estData() {
    if (cacheEst && Date.now() - cacheAt < 30000) return cacheEst;
    const [est, src] = await Promise.all([idbGet('terraestim', 'kv', 'te-estimations'), idbGet('terraestim', 'kv', 'te-sources')]);
    cacheEst = { est: est || LS.get('te-estimations', {}), src: src || {} }; cacheAt = Date.now(); return cacheEst;
  }
  async function docsAll() { try { return (await DB.all('docs')).filter(d => !d.deleted); } catch (e) { return []; } }
  const tok = s => String(s || '').split(/[,;\n]+/).map(x => norm(x)).filter(Boolean);
  async function projectData(p) {
    const docs = await docsAll(), mine = docs.filter(d => d.projetId === p.id);
    const byKey = (app, coll) => new Map(mine.filter(d => d.app === app && d.coll === coll).map(d => [String(d.rid), d.data]));
    const geo = byKey('geo', 'fiches'); (LS.get('tg-fiches', []) || []).filter(f => f.projet === p.id).forEach(f => geo.set(String(f.id), f));
    const plan = byKey('planning', 'plannings'); Object.entries(LS.get('tf-plannings', {}) || {}).filter(([, v]) => v && v.project && v.project.projet === p.id).forEach(([k, v]) => plan.set(k, v));
    const ED = await estData();
    const est = byKey('estim', 'estimations'); Object.entries(ED.est || {}).filter(([, v]) => v && v.projet === p.id).forEach(([k, v]) => est.set(k, v));
    const src = byKey('estim', 'sources'); Object.entries(ED.src || {}).filter(([, v]) => v && v.projet === p.id).forEach(([k, v]) => src.set(k, v));
    const keys = [p.code, p.nom].filter(Boolean).map(norm);
    const td = LS.get('terradocs.v1', null), prods = new Map();
    const inP = x => tok(x.projets).some(t => keys.includes(t) || t === norm(p.id));
    (td && Array.isArray(td.produits) ? td.produits : []).filter(inP).forEach(x => prods.set(x.id, x));
    docs.filter(d => d.app === 'docs' && d.coll === 'produits' && d.data && inP(d.data)).forEach(d => prods.set(String(d.rid), d.data));
    let chs = [], vis = [], res = [];
    try { chs = (await DB.all('chantiers')).filter(c => c.projetId === p.id); for (const c of chs) { vis.push(...await DB.all('visites', c.id)); res.push(...await DB.all('reserves', c.id)); } } catch (e) {}
    vis.sort((a, b) => String(b.date || b.updatedAt || '').localeCompare(String(a.date || a.updatedAt || '')));
    const recent = mine.filter(d => d.app !== 'suite').sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 8);
    const pvs = mine.filter(d => d.app === 'suite' && d.coll === 'pv').map(d => d.data), recep = pvs.filter(r => /^Réception/.test(r.type || '') && r.date).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0] || null;
    const gpaO = mine.filter(d => d.app === 'suite' && d.coll === 'gpa' && d.data && d.data.etat !== 'Réglé').length;
    /* maquette 3D (TerraModel) : une par projet, gardée dans le navigateur et synchronisée */
    const mods = byKey('terramodel', 'maquettes'); { const lm = (LS.get('terramodel-maquettes', {}) || {})[p.id]; if (lm) mods.set(p.id, lm); }
    const mod = mods.get(p.id) || [...mods.values()][0] || null;
    return { mod, geo, plan, est, src, prods, chs, vis, res, recent, pvs, recep, gpaO };
  }

  /* ---------- colonne de gauche ---------- */
  /* position dans le projet : onglet et sous-onglet (adresse, sinon dernier onglet ouvert) */
  function where(p, tabId, subId) {
    const tab = tabOf(tabId || LS.get('ts-tab-' + p.id, null) || 'apercu') || TABS[0];
    return { tab, sub: tab.subs.find(s => s[0] === subId) || tab.subs[0] };
  }
  const phaseBadge = (p, t) => { const curIdx = PHASE_ORDER.indexOf(PH2TAB[p.phase] || ''), i = PHASE_ORDER.indexOf(t.id); return i < 0 || curIdx < 0 ? '' : i < curIdx ? '<span class="badge done" title="Phase faite">✓</span>' : i === curIdx ? '<span class="badge cur">en cours</span>' : ''; };
  function drawProjSide(p) {
    const { tab, sub } = where(p, st.route[2], st.route[3]);
    /* la mission comme un fil : esquisse → garantie ; phases faites pleines, phase en cours cerclée */
    const curIdx = PHASE_ORDER.indexOf(PH2TAB[p.phase] || '');
    const subsOf = t => t.id === tab.id && t.subs.length > 1 ? `<div class="tsubs">${t.subs.map(s => `<a class="tsub${s[0] === sub[0] ? ' on' : ''}" href="#/p/${p.id}/${t.id}/${s[0]}" style="--c:${t.c}">${E(s[1])}${s[2] === 'soon' ? '<span class="soon">à venir</span>' : ''}</a>`).join('')}</div>` : '';
    const item = (t, cls = '') => { const i = PHASE_ORDER.indexOf(t.id), stt = i < 0 || curIdx < 0 ? '' : i < curIdx ? 'done' : i === curIdx ? 'cur' : 'todo';
      return `<div class="tnode ${cls} ${stt}" style="--c:${t.c}"><a class="titem${t.id === tab.id ? ' on' : ''}" href="#/p/${p.id}/${t.id}" ${FULL[t.id] ? `title="${E(FULL[t.id])}"` : ''}><span class="knot" aria-hidden="true"></span><span class="tn">${E(t.nom)}${stt === 'cur' ? '<small>phase en cours</small>' : ''}</span></a>${subsOf(t)}</div>`; };
    const ph = TABS.filter(t => PHASE_ORDER.includes(t.id)), tr = TABS.filter(t => t.tr);
    const h = item(TABS[0], 'solo') + `<span class="cap tcap">Mission</span><div class="thread">${ph.map(t => item(t)).join('')}</div><span class="cap tcap">Projet</span>${tr.map(t => item(t, 'solo')).join('')}`;
    document.getElementById('side').innerHTML = `
      <a class="brand" href="#/"><img class="logo" src="suite/logo.svg" alt=""><b>Terra<span>Suite</span></b><span class="ver">${TS_VERSION} bêta</span></a>
      <a class="pback" href="#/projets">${ico('back')}Tous les projets</a>
      <div class="pcur"><b>${E(p.code || '—')}</b><span>${E(p.nom || 'Projet sans nom')}</span></div>
      <nav class="ptree" aria-label="Rubriques du projet">${h}</nav>
      <a class="litem libs-link" href="#/b">${ico('lib')}Bibliothèques communes</a>
      <div class="side-f"><a class="sync" id="syncSt" href="#/compte"><span id="syncTx">Synchronisation</span></a><span class="sf-r"><button type="button" class="lnk" data-report title="Ce qui ne marche pas, ce qui est faux ou ce qui manque : arrive sur la liste des choses à faire">Signaler</button><a href="aide/index.html" target="_blank" rel="noopener" title="Guide utilisateur : toutes les fonctions de la suite">Aide</a><a href="#/compte">Compte</a></span></div>`;
    paintSync();
  }
  function drawSide() {
    const r = st.route, curP = r[0] === 'p' ? r[1] : '', curL = r[0] === 'b' ? r[1] : '';
    const pp = curP && st.projets.find(x => x.id === curP); if (pp) return drawProjSide(pp);
    const q = norm(st.q), L = st.projets.filter(p => !q || norm([p.code, p.nom, p.ville, p.moa].join(' ')).includes(q));
    const act = L.filter(p => p.statut !== 'archive' && p.statut !== 'termine'), old = L.filter(p => p.statut === 'archive' || p.statut === 'termine');
    const item = p => `<a class="pitem${p.id === curP ? ' on' : ''}${p.statut === 'archive' ? ' arch' : ''}" href="#/p/${p.id}"><span class="l1"><b>${E(p.code || '—')}</b><span class="ph">${E(p.phase || '')}</span></span><span class="nm">${E(p.nom || 'Projet sans nom')}</span></a>`;
    document.getElementById('side').innerHTML = `
      <a class="brand" href="#/"><img class="logo" src="suite/logo.svg" alt=""><b>Terra<span>Suite</span></b><span class="ver">${TS_VERSION} bêta</span></a>
      <div class="search"><label class="hint" for="pq">Chercher</label><input id="pq" type="search" placeholder="Projet, contact, produit, CR…" value="${E(st.q)}" title="Filtre les projets ; Entrée : chercher dans toute l'agence"></div>
      <div class="side-h"><span class="cap">Projets</span><button class="btn sm pri" id="newP">${ico('plus')}Projet</button></div>
      <nav class="plist" aria-label="Projets">${st.q.trim().length >= 2 ? `<a class="pitem gall" href="#/cherche/${encodeURIComponent(st.q.trim())}">${ico('list')}Chercher « ${E(st.q.trim())} » partout</a>` : ''}${act.map(item).join('') || (st.q ? '' : '<div class="empty" style="padding:8px 12px">Aucun projet</div>')}${old.length ? `<details style="margin-top:6px"><summary class="hint" style="padding:6px 12px;cursor:pointer">Terminés, archivés (${old.length})</summary>${old.map(item).join('')}</details>` : ''}</nav>
      <div class="libs"><span class="cap">Applications seules</span>${APPS.map(b => `<a class="litem${r[0] === 'a' && r[1] === b.id ? ' on' : ''}" href="#/a/${b.id}">${appIco(b)}${E(b.nom)}</a>`).join('')}</div>
      <div class="libs"><span class="cap">Commun à tous les projets</span>${LIBS.map(b => `<a class="litem${curL === b.id ? ' on' : ''}" href="#/b/${b.id}">${appIco(b)}${E(b.nom)}<span class="n">${E(st.counts[b.id] ?? '')}</span></a>`).join('')}</div>
      <div class="side-f"><a class="sync" id="syncSt" href="#/compte"><span id="syncTx">Synchronisation</span></a><span class="sf-r"><button type="button" class="lnk" data-report title="Ce qui ne marche pas, ce qui est faux ou ce qui manque : arrive sur la liste des choses à faire">Signaler</button><a href="aide/index.html" target="_blank" rel="noopener" title="Guide utilisateur : toutes les fonctions de la suite">Aide</a><a href="#/compte">Compte</a></span></div>`;
    const qi = document.getElementById('pq'); qi.oninput = () => { st.q = qi.value; const pos = qi.selectionStart; drawSide(); const n = document.getElementById('pq'); n.focus(); n.setSelectionRange(pos, pos); if (st.route[0] === 'projets') drawHome(); };
    qi.onkeydown = e => { if (e.key === 'Enter' && qi.value.trim().length >= 2) go('#/cherche/' + encodeURIComponent(qi.value.trim())); };
    document.getElementById('newP').onclick = newProject;
    paintSync();
  }
  function drawBottom() {
    const r = st.route[0] || '';
    const a = (h, n, i, on, cls = '') => `<a href="${h}" class="${on ? 'on ' : ''}${cls}">${ico(i)}${n}</a>`;
    document.getElementById('bottom').innerHTML = a('#/', 'Accueil', 'home', r === '' || r === 'agence' || r === 'compte') + a('#/projets', 'Projets', 'list', r === 'projets' || r === 'p' || r === 'carte') + a('#/photo', 'Photo', 'cam', false, 'photo') + a('#/b', 'Bibliothèques', 'lib', r === 'b');
  }
  function paintSync() {
    const el = document.getElementById('syncSt'); if (!el || typeof Sync === 'undefined') return; Sync.paint();
    const s = Sync.state ? Sync.state() : { msg: '' }, tx = document.getElementById('syncTx');
    const off = !(s.state === 'ok' || s.state === 'run' || s.state === 'wait' || (s.state === 'err' && !/connect|agence/i.test(s.msg || '')));
    if (tx) tx.textContent = s.state === 'ok' ? 'Synchronisé' : s.state === 'run' ? 'Synchronisation…' : s.state === 'wait' ? 'Hors réseau, enregistré ici' : !off ? 'Synchronisation à vérifier' : 'Enregistré sur cet appareil';
    el.title = off ? 'Non connecté : les données sont enregistrées dans ce navigateur. Connectez-vous pour les retrouver sur vos autres appareils.' : (s.msg || '');
  }

  /* ---------- accueil : travailler sur un projet ou créer un projet ---------- */
  async function drawAccueil() {
    const ag = typeof Carnet !== 'undefined' ? Carnet.agence() : null, arch = ag && typeof Carnet !== 'undefined' ? Carnet.architecte() : null, et = TSA.etat();
    const act = st.projets.filter(p => p.statut !== 'archive' && p.statut !== 'termine');
    /* le prénom vient du compte connecté (sinon on ne sait pas qui utilise l'appareil) */
    const who = et.connecte && et.profil ? (et.profil.nom || '').trim().split(/\s+/)[0] || ((arch && et.profil.email && arch.email && arch.email.toLowerCase() === et.profil.email.toLowerCase()) ? arch.prenom : '') : '';
    const hello = who ? 'Bonjour ' + who : 'Bonjour';
    $m().innerHTML = `<div class="body home"><div class="wrap" style="max-width:980px">
      <div class="suite-id"><img src="suite/logo.svg" alt="" width="64" height="64"><div><div class="wm">Terra<span>Suite</span></div><div class="tag">Le projet d'architecture, de l'esquisse à la garantie de parfait achèvement</div></div></div>
      <div class="hhead"><span id="agLogoH" class="hlogo"></span><div>${ag && ag.nom ? `<div class="k">${E(ag.nom)}</div>` : ''}<h1>${E(hello)}</h1></div>${!et.pret ? `<div class="hconn"><a class="btn pri" href="#/compte">${et.connecte ? 'Terminer mon inscription' : 'Se connecter'}</a>${et.connecte ? '' : '<span>ou créer un compte, pour retrouver ses projets sur tous ses appareils</span>'}</div>` : ''}</div>
      <div class="choices">
        ${act.length ? `<a class="choice" href="#/projets"><span class="ci">${HOUSE(false)}</span><span class="ct">Travailler sur un projet</span><span class="cd">${act.length} projet${act.length > 1 ? 's' : ''} en cours</span></a>
        <button class="choice" id="newP3"><span class="ci">${HOUSE(true)}</span><span class="ct">Créer un projet</span><span class="cd">Code, nom, phase : le reste se complète au fil des phases</span></button>
        <a class="choice" href="#/a"><span class="ci">${APPS_ICO}</span><span class="ct">Utiliser une application</span><span class="cd">Sans projet : maquette 3D, étude de parcelle, planning, estimation, visites</span></a>`
        : `<button class="choice pri" id="exP"><span class="ci">${HOUSE(false)}</span><span class="ct">Explorer le projet exemple</span><span class="cd">Une maison de ville en chantier, remplie de l'esquisse aux réserves : tout s'essaie, rien n'engage.</span></button>
        <a class="choice" href="#/a/site"><span class="ci">${PIN_ICO}</span><span class="ct">Étudier une parcelle</span><span class="cd">Une adresse suffit : cadastre, PLU, servitudes, risques, vue 3D.</span></a>
        <button class="choice" id="newP3"><span class="ci">${HOUSE(true)}</span><span class="ct">Créer un projet</span><span class="cd">Code, nom, phase : le reste se complète au fil des phases</span></button>`}
      </div>
      ${act.length ? '' : '<div id="homeX" class="homex" style="margin-top:22px"></div>'}
      <div class="hlinks">${act.length ? '<a href="#/semaine">Cette semaine</a><a href="#/carte">Carte des projets</a>' : '<a href="#/a">Toutes les applications seules</a>'}<a href="#/agence">${ag ? "Profil de l'agence" : "Renseigner le profil de l'agence"}</a><a href="#/b">Bibliothèques</a><a href="#/compte">Compte et appareils</a><a href="aide/index.html" target="_blank" rel="noopener">Aide</a><a href="aide/legal.html" target="_blank" rel="noopener">Mentions légales et confidentialité</a></div>
    </div></div>`;
    document.getElementById('newP3').onclick = newProject;
    const exP = document.getElementById('exP');
    if (exP) exP.onclick = async () => { exP.disabled = true; exP.querySelector('.cd').textContent = 'Préparation du projet exemple…'; const p = await TSX.sample(); await loadProjets(); go('#/p/' + p.id); };
    TSX.homeBlocks(CTX, document.getElementById('homeX'));
    const later = document.getElementById('agLater'); if (later) later.onclick = () => { LS.set('ts-agence-plus-tard', true); drawAccueil(); };
    if (ag && ag.logoId && typeof BlobURL === 'function') BlobURL(ag.logoId).then(u => { const el = document.getElementById('agLogoH'); if (u && el) el.innerHTML = `<img src="${u}" alt="Logo de l'agence">`; });
  }

  /* ---------- profil de l'agence (fiche commune avec TerraContacts : en tête des CR, des PV et des documents) ---------- */
  async function drawAgence() {
    if (typeof Carnet === 'undefined') { $m().innerHTML = '<div class="body"><p class="empty">Profil indisponible.</p></div>'; return; }
    await Carnet.load();
    const pr = TSA.etat().profil;
    const ag = Carnet.agence() ? JSON.parse(JSON.stringify(Carnet.agence())) : { id: DB.uid(), agence: true, role: 'MOE', nom: (pr && pr.agence && pr.agence.nom) || '', adresse: '', cp: '', ville: '', tel: '', email: '', site: '', siret: '', ordre: '', notes: '', lots: [], logoId: '', personnes: [{ id: DB.uid(), civ: '', prenom: '', nom: '', fonction: 'Architecte', mobile: '', tel: '', email: (pr && pr.email) || '', principal: true }] };
    const isNew = !Carnet.agence();
    $m().innerHTML = `<div class="phead"><div class="t"><a class="btn icon back" href="#/" aria-label="Accueil">${ico('back')}</a><div style="flex:1"><div class="k">${isNew ? 'Première connexion' : 'Agence'}</div><h1>Profil de l'agence</h1><div class="w">En tête des comptes-rendus, des listes de réserves, des PV et des documents. L'architecte par défaut signe les CR et les photos. Commun à toute l'agence et à tous ses appareils.</div></div></div><div style="height:14px"></div></div>
      <div class="body"><div class="wrap" style="max-width:980px"><div class="card" id="agF" style="display:flex;flex-direction:column;gap:12px">${Carnet.formHTML(ag, { isAg: true })}</div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><a class="btn" href="#/">Annuler</a><button class="btn pri" id="agOk">Enregistrer</button></div></div></div>`;
    const form = document.getElementById('agF'); let collect = Carnet.bindForm(form, ag, { isAg: true });
    form.addEventListener('redraw', () => { form.innerHTML = Carnet.formHTML(ag, { isAg: true }); collect = Carnet.bindForm(form, ag, { isAg: true }); });
    document.getElementById('agOk').onclick = async () => { collect(); if (!ag.nom) return toast("Indiquez le nom de l'agence"); ag.personnes = ag.personnes.filter(p => p.nom || p.prenom || p.email); ag.agence = true; await Carnet.put(ag); toast('Profil de l’agence enregistré'); go('#/'); };
  }

  /* ---------- liste des projets ---------- */
  async function drawHome() {
    const q = norm(st.q), L = st.projets.filter(p => p.statut !== 'archive' && (!q || norm([p.code, p.nom, p.ville].join(' ')).includes(q)));
    const tabNom = p => { const t = tabOf(PH2TAB[p.phase]); return t ? t.nom : (p.phase || ''); };
    $m().innerHTML = `<div class="phead"><div class="t"><a class="btn icon back" href="#/" aria-label="Accueil">${ico('back')}</a><div style="flex:1"><div class="k">Travailler sur un projet</div><h1>Projets</h1><div class="w">${st.projets.length} projet(s) de l'agence</div></div><div class="acts"><a class="btn" href="#/carte">${ico('map')}Carte</a><button class="btn pri" id="newP2">${ico('plus')}Nouveau projet</button></div></div><div style="height:14px"></div></div>
      <div class="body"><div class="wrap">
        <div class="pl-mobile"><input class="inp" id="pq2" type="search" placeholder="Chercher un projet" value="${E(st.q)}" aria-label="Chercher un projet" style="margin-bottom:12px">
          ${L.map(p => `<a class="mitem" href="#/p/${p.id}"><span><b>${E(p.code || '—')}</b><span class="nm">${E(p.nom || '')}${p.ville ? ' · ' + E(p.ville) : ''}</span></span><span class="ph">${E(tabNom(p) || '—')}</span></a>`).join('') || '<p class="empty">Aucun projet. Créez-en un avec « Nouveau projet ».</p>'}</div>
        <div class="pl-desk grid">${L.map(p => `<a class="card pcard" href="#/p/${p.id}"><span class="h"><span class="dot" style="background:${(tabOf(PH2TAB[p.phase]) || TABS[0]).c}"></span>${E(p.code || '—')}</span><span class="v">${E(p.nom || 'Projet sans nom')}</span><span class="d">${E([p.ville, tabNom(p), (TSP.STATUTS.find(s => s[0] === p.statut) || [, ''])[1]].filter(Boolean).join(' · '))}</span></a>`).join('') || '<p class="empty">Aucun projet. Créez-en un avec « Nouveau projet ».</p>'}</div>
      </div></div>`;
    document.getElementById('newP2').onclick = newProject;
    const q2 = document.getElementById('pq2'); if (q2) q2.oninput = () => { st.q = q2.value; const pos = q2.selectionStart; drawHome().then(() => { const n = document.getElementById('pq2'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  }

  /* ---------- projet ---------- */
  /* téléphone et tablette : panneau des rubriques, une ligne par phase à sa couleur, dans l'ordre de la mission, au lieu de la longue liste du système */
  const PH_COURT = { act: 'Offres' }, SUB_COURT = { auto: 'PC, DP', secu: 'Incendie, accès', releve: 'Relevé', pv: 'PV, levée des réserves', offres: 'Devis', rapport: 'Analyse', gpa: 'Désordres' };
  function phasePanel(p, tab, sub, cur) {
    const lien = (t, s, txt) => `<a href="#/p/${p.id}/${t.id}/${s[0]}"${t.id === tab.id && s[0] === sub[0] ? ' class="on" aria-current="page"' : ''}>${E(txt)}</a>`;
    const d = document.createElement('div'); d.className = 'phpan'; d.innerHTML = `<div class="phbox" role="dialog" aria-modal="true" aria-label="Rubriques du projet"><div class="phtr">${TABS.filter(t => t.tr || t.id === 'apercu').map(t => lien(t, t.subs[0], t.id === 'projet' ? 'Fiche' : t.nom)).join('')}<button type="button" class="phx" aria-label="Fermer">✕</button></div>
      ${TABS.filter(t => !t.tr && t.id !== 'apercu').map(t => `<div class="phl${t.id === tab.id ? ' ici' : ''}" style="--c:${t.c}"><div class="phc">${E(PH_COURT[t.id] || t.nom)}${t.id === cur ? '<small>en cours</small>' : ''}</div><div class="phs">${t.subs.map(s => lien(t, s, SUB_COURT[s[0]] || s[1])).join('')}</div></div>`).join('')}</div>`;
    const btn = document.getElementById('phSel'), box = d.firstElementChild;
    const fin = () => { d.remove(); removeEventListener('hashchange', fin); document.removeEventListener('keydown', k, true); if (btn && btn.isConnected) btn.focus({ preventScroll: true }); };
    const k = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fin(); } else if (e.key === 'Tab') { const F = [...box.querySelectorAll('a,button')], a = document.activeElement; if (e.shiftKey && a === F[0]) { e.preventDefault(); F[F.length - 1].focus(); } else if (!e.shiftKey && a === F[F.length - 1]) { e.preventDefault(); F[0].focus(); } } };
    d.onclick = e => { if (e.target === d || e.target.closest('a,.phx')) fin(); };
    box.style.top = btn.getBoundingClientRect().bottom + 6 + 'px'; box.style.maxHeight = `calc(100dvh - ${Math.round(btn.getBoundingClientRect().bottom + 14)}px)`;
    document.body.appendChild(d); addEventListener('hashchange', fin); document.addEventListener('keydown', k, true); (box.querySelector('a.on') || box.querySelector('a')).focus({ preventScroll: true });
  }
  async function drawProject(id, tabId, subId) {
    const p = st.projets.find(x => x.id === id) || await TSP.get(id);
    if (!p) { $m().innerHTML = `<div class="body"><p class="empty">Projet introuvable sur cet appareil. Il apparaîtra après la synchronisation s'il a été créé ailleurs.</p><a class="btn" href="#/">Projets</a></div>`; return; }
    LS.set('ts-last-projet', p.id); LS.set('ts-recents', [p.id, ...(LS.get('ts-recents', []) || []).filter(x => x !== p.id)].slice(0, 8));
    const curTab = PH2TAB[p.phase] || '';
    const { tab, sub } = where(p, tabId, subId);
    LS.set('ts-tab-' + p.id, tab.id);
    if (!st.projets.some(x => x.id === p.id)) drawProjSide(p);
    const statut = (TSP.STATUTS.find(s => s[0] === p.statut) || [, ''])[1];
    const url = sub[2] === 'frame' ? sub[3](p) : '';
    const ov = tab.id === 'apercu';
    const crumb = ov ? '' : `<span class="crumb"><span class="sep">›</span>${E(tab.nom)}${tab.subs.length > 1 ? `<span class="sep">›</span>${E(sub[1])}` : ''}</span>`;
    $m().innerHTML = `<div class="phead${ov ? '' : ' slim'}" style="--c:${tab.c}"><div class="t"><a class="btn icon back" href="#/projets" aria-label="Projets">${ico('back')}</a><div class="ttl">${ov ? `<div class="k">Projet${statut ? ' · ' + E(statut) : ''}${p.phase ? ' · phase ' + E(p.phase) : ''}</div>` : ''}<h1><span class="pn"><span class="cd">${E(p.code || '—')}</span><span class="nm"> · ${E(p.nom || 'Projet sans nom')}</span></span>${crumb}</h1>${ov ? `<div class="w">${E([p.adresse, [p.cp, p.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'Adresse à renseigner dans la fiche')}</div>` : ''}</div>
        <div class="acts">${url ? '<span class="fundo" id="fTools"></span>' : ''}${ov ? '' : `<button class="btn icon" id="pInfo" title="À quoi sert cette rubrique ?" aria-label="À quoi sert cette rubrique ?" aria-expanded="false">${ICO_INFO}</button>`}${url ? `<a class="btn icon wide" href="${E(url)}" target="_blank" rel="noopener" data-full title="Plein écran" aria-label="Plein écran">${ico('full')}</a><button class="btn icon wide" id="reF" title="Recharger" aria-label="Recharger">${ico('reload')}</button>` : ''}${PHASE_ORDER.indexOf(curTab) >= PHASE_ORDER.indexOf('chantier') ? `<a class="btn visit" href="#/p/${p.id}/chantier/chantier" title="Visite de chantier">${ico('cam')}<span class="wide">Visite de chantier</span></a>` : ''}</div></div>
      <div class="mnav"><button type="button" class="phsel" id="phSel" style="--c:${tab.c}" aria-haspopup="dialog" aria-label="Rubrique du projet : ${E(tab.nom)}${tab.subs.length > 1 ? ', ' + E(sub[1]) : ''}">${tab.tr || ov ? '' : `<span class="pht">${E(PH_COURT[tab.id] || tab.nom)}</span>`}<span class="phn">${E(tab.subs.length > 1 ? SUB_COURT[sub[0]] || sub[1] : tab.nom)}</span><span class="phv" aria-hidden="true"></span></button>${url ? '<span class="fundo"></span>' : ''}${ov ? '' : `<button class="btn icon minfo" id="pInfo2" aria-label="À quoi sert cette rubrique ?" aria-expanded="false">${ICO_INFO}</button>`}</div></div><div class="pintro" id="pIntro" hidden></div><div class="body" id="pbody"></div>`;
    document.getElementById('phSel').onclick = () => phasePanel(p, tab, sub, curTab);
    const body = document.getElementById('pbody');
    introBar(sub, tab);
    st.imm = IMMERSIVE.has(sub[0]); setImm(false);
    if (sub[2] === 'frame') { body.className = 'body frame'; frameTools(mountFrame(body, url, sub[4])); const rf = document.getElementById('reF'); if (rf) rf.onclick = () => { st.frames.delete(url); frameTools(mountFrame(body, url, sub[4], true)); }; return; }
    if (sub[2] === 'soon') { const s = SOON[sub[0]] || [sub[1], '']; body.innerHTML = `<div class="card soonbox"><div class="hint">Prévu dans une prochaine version</div><h2 style="margin-top:4px">${E(s[0])}</h2><p class="muted">${E(s[1])}</p></div>`; return; }
    if (typeof TSMod !== 'undefined' && TSMod.MODS[sub[0]]) return TSMod.MODS[sub[0]](p, body);
    if (sub[0] === 'apercu') return drawOverview(p, body, curTab);
    if (sub[0] === 'fiche') return drawFiche(p, body);
    if (sub[0] === 'auto') return drawAuto(p, body);
  }

  /* mode plein écran sur téléphone et tablette (petit écran ou écran tactile, en portrait comme en paysage) : pendant l'édition dans un module (maquette 3D), l'en-tête du projet,
     les onglets et la barre du bas se masquent ; le bouton ☰ du module les fait revenir */
  const IMMERSIVE = new Set(['m3d']), SMALL = matchMedia('(max-width: 899px), (max-height: 560px), (pointer: coarse), (hover: none)');
  function setImm(on) {
    on = !!on; const ts = document.getElementById('ts'); if (!ts || ts.classList.contains('immersive') === on) return;
    ts.classList.toggle('immersive', on);
    for (const f of st.frames.values()) try { f.contentWindow.postMessage({ ts: 'immersive', on }, '*'); } catch (e) {}
  }
  addEventListener('message', e => {
    const d = e.data; if (!d || typeof d !== 'object') return;
    if (d.ts === 'edit' && st.imm && SMALL.matches) setImm(true);
    else if (d.ts === 'menus') setImm(false);
    else if (d.ts === 'projetSupprime') { loadProjets().then(() => go('#/projets')); }
  });
  addEventListener('hashchange', () => setImm(false));
  /* plein écran : la suite entière s'agrandit, colonne de gauche masquée ; le module ouvert reste tel quel (étude, vue 3D, saisie en cours).
     Ctrl + clic garde l'ouverture dans un nouvel onglet. Refusé par le navigateur : la colonne se masque seule. */
  const isFull = () => document.documentElement.classList.contains('ts-full');
  function syncFull() { const on = isFull(); document.querySelectorAll('[data-full]').forEach(a => { const t = on ? 'Quitter le plein écran' : 'Plein écran', x = a.querySelector('span'); a.title = t; a.setAttribute('aria-label', t); a.setAttribute('aria-pressed', on); a.classList.toggle('on', on); if (x) x.textContent = t; }); }
  function setFull(on) {
    const el = document.documentElement; el.classList.toggle('ts-full', on); syncFull();
    if (!on) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); return; }
    /* maquette 3D : Échap y sert à abandonner une commande ; il reste au module quand le navigateur le permet (sortie par un appui long) */
    if (el.requestFullscreen) el.requestFullscreen().then(() => { if (/TerraModel/.test((document.querySelector('.body.frame iframe') || {}).src || '') && navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['Escape']).catch(() => {}); }).catch(() => {});
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { document.documentElement.classList.remove('ts-full'); syncFull(); if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } });
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-full]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); setFull(!isFull()); });
  /* adresse du module marquée de la version de la suite : après une mise à jour, le module est rechargé et non repris d'un cache */
  const withV = u => u.replace(/^([^#?]*)(\?[^#]*)?/, (m, a, q) => a + (q ? q + '&' : '?') + 'v=' + TS_VERSION);
  /* modules ouverts dans un cadre ; les derniers ouverts restent chargés (retour instantané) */
  /* deux sous-rubriques peuvent ouvrir le même module (estimation et CCTP, base de prix et articles) : l'onglet voulu est cliqué à chaque ouverture */
  function clickIn(f, sel) { let n = 0; const t = setInterval(() => { try { const b = f.contentDocument && f.contentDocument.querySelector(sel); if (b) { if (b.getAttribute('aria-selected') !== 'true') b.click(); clearInterval(t); } } catch (e) { clearInterval(t); } if (++n > 40) clearInterval(t); }, 250); }
  function mountFrame(body, url, click, fresh) {
    let f = st.frames.get(url);
    if (!f || fresh) {
      f = document.createElement('iframe'); f.src = withV(url); f.title = 'Module TerraSuite'; f.setAttribute('allow', 'camera; microphone; geolocation; clipboard-write; fullscreen');
      if (click) f.addEventListener('load', () => clickIn(f, click), { once: true });
      st.frames.set(url, f);
      while (st.frames.size > 4) { const k = st.frames.keys().next().value; st.frames.get(k).remove(); st.frames.delete(k); }
    } else { st.frames.delete(url); st.frames.set(url, f); if (click) clickIn(f, click); }
    body.appendChild(f); syncFull();
    return f;
  }
  /* une seule barre par écran : annuler, rétablir et réglages du module affichés dans l'en-tête de la suite
     (le module, de même origine, garde son historique ; ses propres boutons ne s'affichent pas dans la suite) */
  window.TS_SUITE = true;
  function frameTools(f) {
    if (!f || !document.querySelector('.fundo')) return;
    const hook = () => {
      const boxes = [...document.querySelectorAll('.fundo')]; if (!boxes.length) return; let w = null; try { w = f.contentWindow; } catch (e) {}
      if (!f.isConnected) return;
      const U = w && w.TSUndo, set = w && typeof w.tsSettings === 'function';
      const btns = [];
      for (const box of boxes) {
        box.innerHTML = (U ? `<button class="btn icon" data-fu="u" aria-label="Annuler">↶</button><button class="btn icon" data-fu="r" aria-label="Rétablir">↷</button>` : '') + (set ? `<button class="btn icon" data-fu="s" title="Réglages du module" aria-label="Réglages">${ICO_GEAR}</button>` : '');
        const bs = box.querySelector('[data-fu=s]'); if (bs) bs.onclick = () => w.tsSettings();
        if (U) { const bu = box.querySelector('[data-fu=u]'), br = box.querySelector('[data-fu=r]'); bu.onclick = () => U.undo(); br.onclick = () => U.redo(); btns.push([bu, br]); }
      }
      if (!U) { st.fPaint = null; st.fUndo = null; return; }
      const paint = () => btns.forEach(([bu, br]) => { const n = U.size; bu.disabled = !n; bu.title = n ? `Annuler (Ctrl+Z) · ${n} opération(s) en mémoire` : 'Rien à annuler'; br.disabled = !U.rsize; br.title = U.rsize ? 'Rétablir (Ctrl+Y)' : 'Rien à rétablir'; });
      if (!f._tsSub) { f._tsSub = true; U.onChange(() => { if (st.fPaint) st.fPaint(); }); }
      st.fPaint = paint; st.fUndo = U; paint();
    };
    let ready = false; try { ready = f.contentDocument && f.contentDocument.readyState === 'complete' && f.contentWindow.location.href !== 'about:blank'; } catch (e) {}
    if (ready) hook(); f.addEventListener('load', hook);
  }
  /* Ctrl+Z, Ctrl+Y hors du cadre (en-tête, colonne) : annulent dans le module ouvert */
  document.addEventListener('keydown', ev => {
    const U = st.fUndo; if (!U || !(ev.ctrlKey || ev.metaKey) || ev.altKey) return; const t = ev.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (!document.querySelector('.fundo button')) return;
    const k = ev.key.toLowerCase();
    if (k === 'z' && !ev.shiftKey) { ev.preventDefault(); U.undo(); } else if (k === 'y' || (k === 'z' && ev.shiftKey)) { ev.preventDefault(); U.redo(); }
  });


  /* résumé de la maquette 3D : surfaces horizontales (planchers, toitures), verticales (façades), volume */
  const NFm = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  const numA = v => { const x = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(x) ? x : 0; }, eurA = v => NFm.format(v) + ' € HT';
  function modTxt(m) {
    const s = m && m.surf; if (!s || !s.total) return '';
    const N = Array.isArray(s.niveaux) ? s.niveaux.filter(x => x && +x.surface > 0) : [], sdp = N.reduce((a, x) => a + +x.surface, 0);
    return 'Maquette 3D : ' + [sdp ? NFm.format(sdp) + ' m² de plancher (' + N.length + ' niveau' + (N.length > 1 ? 'x' : '') + ')' : '', s.horizontales ? NFm.format(s.horizontales) + ' m² horizontaux' : '', s.verticales ? NFm.format(s.verticales) + ' m² de façades' : '', s.volume ? NFm.format(s.volume) + ' m³' : ''].filter(Boolean).join(', ');
  }
  /* ---------- bandeau du site : photo aérienne IGN centrée sur l'étude de site (TerraGeo) ou sur l'adresse, contour des parcelles, photo du site choisie par l'utilisateur ---------- */
  const MR = 6378137, merc = ([lo, la]) => [MR * lo * Math.PI / 180, MR * Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360))];
  async function siteLoc(p, D) {
    const fs = [...D.geo.values()].filter(f => f && Array.isArray(f.center) && f.center.length === 2).sort((a, b) => (+b.updated || 0) - (+a.updated || 0));
    if (fs[0]) return { c: fs[0].center, parc: (fs[0].parcelles || []).filter(x => x && x.geometry), fiche: fs[0], monde: !!(fs[0].pays && fs[0].pays !== 'FR') };
    const q = [p.adresse, p.cp, p.ville].filter(Boolean).join(' ').trim(); if (q.length < 4) return null;
    const cache = LS.get('ts-geocode2', {}) || {}; if (cache[q]) return cache[q];
    try { const r = await fetch('https://data.geopf.fr/geocodage/search?limit=1&q=' + encodeURIComponent(q)); const j = await r.json(); const c = j.features && j.features[0] && j.features[0].geometry.coordinates;
      if (c) { let parc = []; try { parc = (await TSPLU.parcelNear(c[0], c[1])).slice(0, 1).map(x => ({ section: x.section, numero: x.numero, contenance: x.contenance, geometry: x.geometry })); } catch (e) {}
        const o = { c, parc }; cache[q] = o; LS.set('ts-geocode2', cache); return o; } } catch (e) {}
    return null;
  }
  function siteSvg(loc, W, H) {
    /* emprise : parcelles + marge, au moins 90 m de haut */
    const rings = []; for (const x of loc.parc) { const g = x.geometry; const P = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; for (const poly of P) rings.push(poly[0].map(merc)); }
    const [cx0, cy0] = merc(loc.c); let x0 = cx0, x1 = cx0, y0 = cy0, y1 = cy0;
    for (const r of rings) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = 1 / Math.cos(loc.c[1] * Math.PI / 180);
    let h = Math.max((y1 - y0) * 2.4, 90 * k), w = h * W / H; if ((x1 - x0) * 1.8 > w) { w = (x1 - x0) * 1.8; h = w * H / W; }
    const bb = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
    /* France : orthophoto IGN ; ailleurs : photo mondiale Esri */
    const url = loc.monde ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=${bb.map(v => v.toFixed(1)).join(',')}&bboxSR=3857&imageSR=3857&size=${W},${H}&format=jpg&f=image` : `https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ORTHOIMAGERY.ORTHOPHOTOS&STYLES=&CRS=EPSG:3857&BBOX=${bb.map(v => v.toFixed(1)).join(',')}&WIDTH=${W}&HEIGHT=${H}&FORMAT=image/jpeg`;
    const px = ([x, y]) => ((x - bb[0]) / w * W).toFixed(1) + ',' + ((bb[3] - y) / h * H).toFixed(1);
    const path = rings.map(r => 'M' + r.map(px).join('L') + 'Z').join('');
    const pin = rings.length ? '' : (() => { const [X, Y] = px([cx0, cy0]).split(',').map(Number); return `<circle cx="${X}" cy="${Y}" r="9" fill="none" stroke="#fff" stroke-width="3"/><circle cx="${X}" cy="${Y}" r="4" fill="#fff"/>`; })();
    return { url, svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${path ? `<path d="${path}" fill="rgba(255,255,255,.12)" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>` : ''}${pin}</svg>` };
  }
  async function drawSite(p, D, el) {
    const loc = await siteLoc(p, D); const photo = p.photoSite || '';
    const surf = loc && loc.parc.reduce((a, x) => a + (+x.contenance || 0), 0);
    const lab = loc && loc.parc.length ? loc.parc.map(x => (x.section || '') + ' ' + (+x.numero || x.numero || '')).join(', ') + (surf ? ' · ' + NFm.format(surf) + ' m²' : '') : '';
    if (!loc && !photo) { el.innerHTML = `<a class="site none" href="#/p/${p.id}/esq/site"><span>Situer le projet : renseignez l'adresse dans la fiche ou choisissez la parcelle dans l'étude de site</span></a>`; return; }
    const W = 900, H = photo ? 600 : 260, A = loc ? siteSvg(loc, W, H) : null;
    el.innerHTML = `<div class="site${photo ? ' two' : ''}">
      ${A ? `<a class="air" href="#/p/${p.id}/esq/site" title="Ouvrir l'étude de site"><img src="${A.url}" alt="Photo aérienne du site" loading="lazy" onerror="this.closest('.air').classList.add('err')">${A.svg}<span class="cap">${E(lab || (loc.monde ? 'Photo aérienne Esri' : 'Photo aérienne IGN'))}</span></a>` : ''}
      ${photo ? `<div class="ph"><img src="${photo}" alt="Photo du site"></div>` : ''}
      <div class="tools">${loc ? `<a class="btn sm" href="#/carte/${p.id}">Carte et itinéraire</a>` : ''}<label class="btn sm">${photo ? 'Changer la photo' : 'Photo du site…'}<input type="file" accept="image/*" hidden id="sitePh"></label>${photo ? '<button class="btn sm" id="sitePhDel">Retirer</button>' : ''}</div></div>`;
    const put = async v => { const cur = await TSP.get(p.id) || p; cur.photoSite = v; await TSP.put(cur); Object.assign(p, cur); drawSite(p, D, el); };
    el.querySelector('#sitePh').onchange = e => { const f = e.target.files[0]; if (!f) return; const im = new Image(), u = URL.createObjectURL(f);
      im.onload = () => { const s = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); put(c.toDataURL('image/jpeg', 0.8)); };
      im.onerror = () => alert('Image illisible'); im.src = u; };
    const d = el.querySelector('#sitePhDel'); if (d) d.onclick = () => { if (confirm('Retirer la photo du site ?')) put(''); };
  }
  /* ---------- vue d'ensemble ---------- */
  async function drawOverview(p, body, curTab) {
    body.innerHTML = '<div class="hint">Lecture des données du projet…</div>';
    const D = await projectData(p);
    const auto = Array.isArray(p.autorisations) ? p.autorisations : [];
    const lastAuto = auto.slice().sort((a, b) => String(b.depot || '').localeCompare(String(a.depot || '')))[0];
    const resO = D.res.filter(r => !r.deleted && r.statut !== 'levee' && !r.levee).length, resL = D.res.length - resO;
    const n = (x, s, pl) => x ? `${x} ${x > 1 ? pl : s}` : '';
    const nInt = (p.intervenants || []).length + (p.lots || []).filter(l => l.ent && l.ent.nom).length;
    /* [ce qui est saisi, ce que contient la rubrique, sous-rubrique ouverte, données présentes dans TerraSuite] */
    const C = {
      esq: [D.geo.size ? n(D.geo.size, 'étude de site', 'études de site') : 'Site à étudier', modTxt(D.mod) || 'site, maquette 3D, estimation sommaire', 'site', !!(D.geo.size || D.mod)],
      avp: [lastAuto ? `${lastAuto.type || 'Dossier'} : ${lastAuto.etat || '—'}` : (D.est.size ? n(D.est.size, 'estimation', 'estimations') : 'Plans, estimation, PC'), 'plans, estimation, PC, DP et modificatifs', lastAuto ? 'auto' : 'estimA', !!(lastAuto || D.est.size)],
      pro: [D.est.size ? n(D.est.size, 'estimation', 'estimations') : 'Estimation à faire', [n(D.prods.size, 'produit prescrit', 'produits prescrits'), 'CCTP, DCE'].filter(Boolean).join(' · '), 'estim', !!(D.est.size || D.prods.size)],
      act: [D.src.size ? n(D.src.size, 'offre reçue', 'offres reçues') : 'Aucune offre', 'DPGF des entreprises, marchés', 'offres', !!D.src.size],
      chantier: [D.vis.length ? n(D.vis.length, 'visite', 'visites') : (D.chs.length ? 'Chantier ouvert' : 'Pas de chantier'), D.vis[0] ? 'dernière : ' + (fmtD(D.vis[0].date || D.vis[0].updatedAt) || '') : 'visites, CR, photos sur plans', 'chantier', !!(D.vis.length || D.chs.length)],
      opr: [D.res.length ? `${resO} ouverte(s), ${resL} levée(s)` : 'Aucune réserve', 'réserves localisées sur les plans', 'opr', !!D.res.length],
      recep: [D.recep ? 'Réception le ' + fmtD(D.recep.date) : (D.pvs.length ? D.pvs.length + ' PV' : 'Pas encore'), 'PV de réception, levée des réserves, DOE', 'pv', !!(D.recep || D.pvs.length)],
      gpa: [D.gpaO ? D.gpaO + ' désordre(s) en cours' : (D.recep ? 'Aucun désordre en cours' : 'Après la réception'), 'désordres, fin de garantie', D.gpaO ? 'gpa' : 'fingpa', !!D.gpaO],
      planning: [D.plan.size ? n(D.plan.size, 'planning', 'plannings') : 'Pas de planning', 'études et travaux', 'planning', !!D.plan.size],
      projet: [n(nInt, 'intervenant', 'intervenants') || 'Intervenants à saisir', [p.moa, n((p.lots || []).length, 'lot du marché', 'lots du marché')].filter(Boolean).join(' · ') || 'MOA, lots, entreprises', 'fiche', nInt > 0]
    };
    const LBL = { 'geo|fiches': 'Étude de site', 'planning|plannings': 'Planning', 'estim|estimations': 'Estimation', 'estim|sources': 'Offre (DPGF)', 'estim|articles': 'Article de CCTP', 'docs|produits': 'Produit', 'terramodel|maquettes': 'Maquette 3D' };
    const what = d => { const x = d.data || {}; if (d.coll === 'sources') return [x.entreprise, x.lot ? 'lot ' + x.lot : '', numA(x.montant) ? eurA(numA(x.montant)) : ''].filter(Boolean).join(', ');
      return x.title || x.nom || x.name || (x.project && (x.project.title || (x.project.meta && x.project.meta.operation))) || x.titre || x.operation || ''; };
    const act = [...D.recent.map(d => ({ t: (d.data && (d.data.dateRecue || d.data.date)) || d.updatedAt, s: [LBL[d.app + '|' + d.coll] || 'Donnée', what(d)].filter(Boolean).join(' : '), c: (tabOf(d.app === 'geo' || d.app === 'terramodel' ? 'esq' : d.app === 'planning' ? 'planning' : d.coll === 'sources' ? 'act' : 'pro') || TABS[0]).c })),
      ...D.vis.slice(0, 5).map(v => ({ t: v.date || v.updatedAt, s: `Visite de chantier${v.num ? ' n° ' + v.num : ''}`, c: '#7a4fb0' }))].sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 8);
    body.innerHTML = `<div class="wrap"><div id="siteBand"></div>
      <div class="grid">${TABS.filter(t => t.id !== 'apercu').map(t => { const c = C[t.id]; const i = PHASE_ORDER.indexOf(t.id), ci = PHASE_ORDER.indexOf(curTab);
        /* deux informations distinctes : l'avancement de la mission (badge) et ce qui est saisi dans TerraSuite (valeur) */
        const etat = i < 0 ? '' : ci < 0 ? '' : i < ci ? 'passée' : i === ci ? 'en cours' : '';
        const vide = etat === 'passée' && !c[3];
        return `<a class="card pcard${etat === 'en cours' ? ' cur' : etat === 'passée' ? ' done' : ''}" style="--c:${t.c}" href="#/p/${p.id}/${t.id}/${c[2]}"><span class="h"><span class="dot" style="background:${t.c}"></span>${E(t.nom)}${etat ? `<span class="badge${etat === 'en cours' ? ' cur' : ''}" style="margin-left:auto" title="Avancement de la mission">${etat}</span>` : ''}</span><span class="v${vide ? ' none' : ''}">${vide ? 'Rien de saisi ici' : E(c[0])}</span><span class="d">${E(c[1])}</span></a>`; }).join('')}</div>
      <p class="hint" style="margin:8px 2px 0">Le badge indique l'avancement de la mission ; la ligne en gras, ce qui est saisi dans TerraSuite.</p>
      <div class="grid3" style="margin-top:14px">
        <div class="card"><h2>Activité récente</h2>${act.length ? `<div class="list">${act.map(a => `<div class="li"><span class="dot" style="background:${a.c};margin-top:7px"></span><div><div>${E(a.s)}</div><div class="m">${E(fmtD(a.t) || '')}</div></div></div>`).join('')}</div>` : '<p class="empty">Rien encore sur cet appareil.</p>'}</div>
        <div class="card"><h2>Projet</h2><div class="list">
          <div class="li"><div><div class="m">Maître d'ouvrage</div>${E(p.moa || '—')}</div></div>
          <div class="li"><div><div class="m">Type, nature des travaux</div>${E([p.typeOuvrage, p.nature].filter(Boolean).join(' · ') || '—')}</div></div>
          <div class="li"><div><div class="m">Surface</div>${E(p.surface ? p.surface + ' m²' : '—')}</div></div>
          <div class="li"><div><div class="m">Indice de prix du lieu</div>${(() => { const l = TSP.loc(p); return E(String(l.coef).replace('.', ',') + (l.nom ? ' (' + l.nom + ')' : '')); })()}</div></div>
        </div><div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><a class="btn sm" href="#/p/${p.id}/projet/fiche">Compléter la fiche</a><button class="btn sm" id="shareP" title="Page autonome (lots, marchés, autorisations, réunions, réserves ouvertes) à envoyer au maître d'ouvrage ou aux entreprises">Partager l'état du projet</button></div></div>
      </div></div>`;
    const sh = document.getElementById('shareP'); if (sh) sh.onclick = () => TSX.share(p);
    drawSite(p, D, document.getElementById('siteBand'));
  }

  /* ---------- fiche du projet ---------- */
  function drawFiche(p, body) {
    const o = (L, v) => L.map(x => { const [k, n] = Array.isArray(x) ? x : [x, x]; return `<option value="${E(k)}"${k === v ? ' selected' : ''}>${E(n)}</option>`; }).join('');
    const fld = (k, lab, type = 'text', extra = '') => `<label class="f">${lab}<input id="f_${k}" type="${type}" value="${E(p[k] ?? '')}" ${extra}></label>`;
    body.innerHTML = `<div class="wrap" style="max-width:980px"><div class="card"><div class="grid2">
        ${fld('code', 'Code')}${fld('nom', 'Nom du projet')}
        <label class="f">Statut<select id="f_statut">${o(TSP.STATUTS, p.statut)}</select></label>
        <label class="f">Phase en cours<select id="f_phase"><option value=""></option>${o(TSP.PHASES, p.phase)}</select></label>
        <label class="f">Type d'ouvrage<select id="f_typeOuvrage"><option value=""></option>${o(TSP.TYPES, p.typeOuvrage)}</select></label>
        <label class="f">Nature des travaux<select id="f_nature"><option value=""></option>${o(TSP.NATURES, p.nature)}</select></label>
        ${fld('adresse', 'Adresse')}${fld('cp', 'Code postal', 'text', 'inputmode="numeric"')}${fld('ville', 'Commune')}${fld('parcelles', 'Parcelles')}
        ${fld('moa', "Maître d'ouvrage")}${fld('surface', 'Surface (m²)', 'text', 'inputmode="decimal"')}
        <label class="f">Indice de prix du lieu<input id="f_coefLoc" type="text" inputmode="decimal" value="${E(p.coefLoc ?? '')}" placeholder="${E(String(TSP.loc({ ...p, coefLoc: '' }).coef).replace('.', ','))} (département)"></label>
      </div><label class="f" style="margin-top:12px">Notes<textarea id="f_notes">${E(p.notes || '')}</textarea></label>
      <div class="row" style="margin-top:14px;justify-content:space-between"><span class="hint" id="fSt">Enregistrement automatique</span><a class="btn sm" href="#/p/${p.id}/projet/inter">Intervenants, lots du marché</a></div></div></div>`;
    let t = null; const todo = new Set();
    const flush = async () => { if (!todo.size) return; const keys = [...todo]; todo.clear();
      const cur = await TSP.get(p.id) || p;
      for (const k of keys) { const el = document.getElementById('f_' + k); if (!el) continue; let v = el.value; if (k === 'coefLoc') v = v.trim() === '' ? '' : String(v).replace(',', '.'); cur[k] = v; }
      await TSP.put(cur); Object.assign(p, cur);
      const s = document.getElementById('fSt'); if (s) s.textContent = 'Enregistré'; if (keys.some(k => ['code', 'nom', 'phase', 'statut', 'ville'].includes(k))) { await loadProjets(); drawSide(); } };
    body.querySelectorAll('input,select,textarea').forEach(el => { el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { todo.add(el.id.slice(2)); clearTimeout(t); t = setTimeout(flush, 500); }); el.addEventListener('blur', () => { clearTimeout(t); flush(); }); });
  }

  /* ---------- autorisations d'urbanisme (PC initial, modificatifs, DP, DAACT…), rangées avec le projet ---------- */
  const A_TYPES = ['Permis de construire', 'Permis de construire modificatif', 'Déclaration préalable', "Permis d'aménager", 'Permis de démolir', 'Transfert de permis', "Déclaration d'ouverture de chantier", "Déclaration d'achèvement (DAACT)", 'Autre'];
  const A_ETATS = [['À préparer', '#f1eee9', '#3c4043'], ['Déposé', '#e7eef8', '#1f4f8a'], ['En instruction', '#fdf0d5', '#7a4d00'], ['Pièces demandées', '#fde2d0', '#8f3f22'], ['Accordé', '#e3f1e8', '#1e6b41'], ['Accordé tacitement', '#e3f1e8', '#1e6b41'], ['Refusé', '#fbe0e0', '#8a1c1c'], ['Retiré', '#eceff1', '#3c4043'], ['Purgé de recours', '#e3f1e8', '#1e6b41']];
  function drawAuto(p, body) {
    const A = Array.isArray(p.autorisations) ? p.autorisations : [];
    const opt = (L, v) => L.map(x => `<option${x === v ? ' selected' : ''}>${E(x)}</option>`).join('');
    const etat = e => { const x = A_ETATS.find(a => a[0] === e); return x ? `background:${x[1]};color:${x[2]}` : ''; };
    body.innerHTML = `<div class="wrap"><div class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 style="margin:0">Autorisations d'urbanisme</h2><button class="btn pri" id="aAdd">${ico('plus')}Dossier</button></div>
      <div class="tscroll"><table class="t"><thead><tr><th style="min-width:220px">Dossier</th><th style="min-width:150px">N°</th><th>Dépôt</th><th>Décision</th><th style="min-width:170px">État</th><th style="min-width:200px">Notes</th><th></th></tr></thead><tbody>
      ${A.map((a, i) => `<tr data-i="${i}"><td><select data-k="type" aria-label="Type de dossier">${opt(A_TYPES, a.type)}</select></td><td><input data-k="num" value="${E(a.num || '')}" placeholder="PC 075 120 26 V0001" aria-label="Numéro"></td><td><input data-k="depot" type="date" value="${E(a.depot || '')}" aria-label="Date de dépôt"></td><td><input data-k="decision" type="date" value="${E(a.decision || '')}" aria-label="Date de décision"></td><td><select data-k="etat" aria-label="État" style="${etat(a.etat)};font-weight:700">${opt(A_ETATS.map(x => x[0]), a.etat)}</select></td><td><input data-k="notes" value="${E(a.notes || '')}" aria-label="Notes"></td><td><button class="btn sm danger" data-del="${i}" aria-label="Supprimer">✕</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty" style="padding:14px 10px"><span class="emptyin">Aucun dossier. « Dossier » ajoute un PC, un modificatif, une DP…</span></td></tr>'}
      </tbody></table></div>
      <p class="hint" style="margin:10px 0 0">Délais d'instruction de droit commun : DP 1 mois, PC maison individuelle 2 mois, autres PC et PA 3 mois (majorations possibles : ABF, ERP, consultations). Recours des tiers : 2 mois à compter de l'affichage sur le terrain.</p>
    </div></div>`;
    const save = async () => { const cur = await TSP.get(p.id) || p; cur.autorisations = A; await TSP.put(cur); Object.assign(p, cur); };
    document.getElementById('aAdd').onclick = async () => { A.push({ id: TSP.uid(), type: A.some(a => a.type === 'Permis de construire') ? 'Permis de construire modificatif' : 'Permis de construire', num: '', depot: '', decision: '', etat: 'À préparer', notes: '' }); await save(); drawAuto(p, body); };
    body.querySelectorAll('[data-k]').forEach(el => el.addEventListener('change', async () => { const i = +el.closest('tr').dataset.i; A[i][el.dataset.k] = el.value; await save(); if (el.dataset.k === 'etat') drawAuto(p, body); }));
    body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Supprimer ce dossier ?')) return; A.splice(+b.dataset.del, 1); await save(); drawAuto(p, body); });
  }

  /* ---------- bibliothèques ---------- */
  function drawLib(id, extra) {
    const small = matchMedia('(max-width:899px)').matches;
    if (!id && small) {
      $m().innerHTML = `<div class="phead"><div class="t"><div><div class="k">Commun à tous les projets</div><h1>Bibliothèques</h1></div></div><div style="height:14px"></div></div><div class="body"><div class="wrap">${LIBS.map(b => `<a class="mitem" href="#/b/${b.id}"><span style="display:flex;gap:12px;align-items:center">${appIco(b, 36)}<b style="font-size:16px">${E(b.nom)}</b></span><span class="nm">${E(st.counts[b.id] ?? '')}</span></a>`).join('')}</div></div>`;
      return;
    }
    const b = LIBS.find(x => x.id === id) || LIBS[0];
    $m().innerHTML = `<div class="phead"><div class="t"><a class="btn icon back" href="#/b" aria-label="Bibliothèques">${ico('back')}</a><div style="flex:1"><div class="k">Bibliothèque de l'agence · commune à tous les projets</div><h1>${E(b.nom)}</h1></div><div class="acts"><a class="btn sm wide" href="${E(b.url)}" target="_blank" rel="noopener" data-full title="Plein écran">${ico('full')}<span>Plein écran</span></a></div></div><div style="height:12px"></div></div><div class="body frame" id="lbody"></div>`;
    mountFrame(document.getElementById('lbody'), b.url + (extra ? '#' + extra : ''), extra ? null : b.click);
  }

  /* ---------- applications seules : la liste, puis l'application dans la suite, sans projet ---------- */
  function drawApp(id) {
    const b = APPS.find(x => x.id === id);
    if (!b) { $m().innerHTML = `<div class="phead"><div class="t"><a class="btn icon back" href="#/" aria-label="Accueil">${ico('back')}</a><div><div class="k">Sans projet</div><h1>Utiliser une application</h1><div class="w">Pour un essai, une étude rapide ou un travail hors projet. Ce qui est fait ici reste dans l'application ; on peut le rattacher plus tard à un projet depuis l'application.</div></div></div><div style="height:14px"></div></div>
      <div class="body"><div class="wrap" style="max-width:980px"><div class="grid">${APPS.map(a => `<a class="card pcard" href="#/a/${a.id}" style="min-height:0"><span class="h" style="display:flex;align-items:center;gap:10px">${appIco(a, 36)}${E(a.nom)}</span><span class="d" style="color:var(--muted);font-size:14px">${E(a.d)}</span></a>`).join('')}</div>
      <p class="hint" style="margin-top:16px">Les bibliothèques communes (catalogue des produits, base de prix, articles de CCTP, contacts, veille AO) sont dans <a href="#/b">Bibliothèques</a>.</p></div></div>`; return; }
    $m().innerHTML = `<div class="phead"><div class="t"><a class="btn icon back" href="#/a" aria-label="Applications">${ico('back')}</a><div style="flex:1"><div class="k">Application seule · sans projet</div><h1>${E(b.nom)}</h1></div><div class="acts"><a class="btn sm wide" href="${E(b.url)}" target="_blank" rel="noopener" data-full title="Plein écran">${ico('full')}<span>Plein écran</span></a></div></div><div style="height:12px"></div></div><div class="body frame" id="abody"></div>`;
    mountFrame(document.getElementById('abody'), b.url, null);
  }

  /* ---------- compte, synchronisation, installation ---------- */
  function drawCompte() {
    $m().innerHTML = `<div class="phead"><div class="t"><div><div class="k">TerraSuite ${TS_VERSION} bêta</div><h1>Compte et appareils</h1></div></div><div style="height:14px"></div></div>
      <div class="body"><div class="wrap" style="max-width:860px;display:flex;flex-direction:column;gap:14px">
        <div class="card note"><div><b>Profil de l'agence</b><div class="muted">Nom, adresse, logo, architectes : en tête des CR, des PV et des documents.</div></div><a class="btn" href="#/agence">Compléter ou corriger</a></div>
        <div id="tsaBox"></div>
        <div class="card"><h2>Problèmes relevés</h2><p class="muted" style="margin:0 0 10px">Les erreurs du logiciel, les fichiers ou services qui ne répondent pas et les liens morts sont relevés d'eux-mêmes et envoyés, sans donnée personnelle, sur la liste publique des problèmes de TerraSuite (<a href="aide/legal.html#confidentialite" target="_blank" rel="noopener">confidentialité</a>). Pour ce qu'un programme ne voit pas, signalez-le.</p><div id="incList"></div><div class="row" style="margin-top:10px"><button class="btn pri" data-report>Signaler un problème</button></div></div>
        <div class="card note"><div><b>Bandeaux d'aide</b><div class="muted" id="aideSt">${LS.get('ts-aide-off', false) ? "Masqués : le bouton (i) de chaque rubrique les ouvre à la demande." : "Ils s'ouvrent à la première visite de chaque rubrique."}</div></div><button class="btn" id="aideRe">Réafficher toute l'aide</button></div>
        <div class="card"><h2>Synchronisation</h2><p class="muted" style="margin:0 0 10px" id="syMsg"></p><div class="row"><button class="btn pri" id="syNow">Synchroniser maintenant</button></div>
          <p class="hint" style="margin:10px 0 0">Projets, estimations, DPGF, CCTP, plannings, études de site, produits, contacts, chantiers et photos sont enregistrés sur cet appareil et sur le serveur de l'agence. Hors réseau, tout reste utilisable ; l'envoi reprend au retour du réseau.</p></div>
        <div class="card"><h2>Installer TerraSuite sur cet appareil</h2><p class="muted" style="margin:0 0 10px">Une seule application pour le PC, la tablette et le téléphone, à la même adresse : ${E(location.origin + location.pathname)}</p>
          <div class="row">${st.installEvt ? '<button class="btn pri" id="inst">Installer</button>' : ''}<span class="hint">${st.installEvt ? '' : "Sur téléphone : menu du navigateur › « Ajouter à l'écran d'accueil ». Sur PC (Chrome, Edge) : icône d'installation dans la barre d'adresse."}</span></div></div>
      </div></div>`;
    try { TSA.panel(document.getElementById('tsaBox')); } catch (e) { document.getElementById('tsaBox').innerHTML = '<div class="card">Compte indisponible : ' + E(e.message) + '</div>'; }
    const m = () => { const s = Sync.state(); const el = document.getElementById('syMsg'); if (el) el.textContent = s.msg; }; m();
    document.getElementById('aideRe').onclick = () => { try { Object.keys(localStorage).filter(k => k.startsWith('ts-aide-vue-')).forEach(k => localStorage.removeItem(k)); } catch (e) {} LS.set('ts-aide-off', false); document.getElementById('aideSt').textContent = "Ils s'ouvrent à nouveau à la première visite de chaque rubrique."; toast('Aide réaffichée'); };
    document.getElementById('syNow').onclick = async () => { await Sync.run(); m(); paintSync(); };
    { const il = document.getElementById('incList'), L = typeof TSIncidents !== 'undefined' ? TSIncidents.list() : [], NAT = { erreur: 'Erreur du logiciel', fichier: 'Fichier manquant', service: 'Service injoignable', lien: 'Lien mort', signalement: 'Signalé' };
      if (il) il.innerHTML = L.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Nature</th><th>Application</th><th>Problème</th><th style="text-align:right">Fois</th></tr></thead><tbody>${L.slice(0, 20).map(x => `<tr><td>${E(NAT[x.kind] || x.kind)}</td><td>${E(x.app)}</td><td>${E(x.message)}</td><td style="text-align:right">${x.n}</td></tr>`).join('')}</tbody></table></div>` : '<p class="hint" style="margin:0">Aucun problème relevé sur cet appareil.</p>'; }
    const ib = document.getElementById('inst'); if (ib) ib.onclick = async () => { st.installEvt.prompt(); await st.installEvt.userChoice; st.installEvt = null; drawCompte(); };
  }

  /* ---------- nouveau projet ---------- */
  function newProject() {
    const sh = sheet('Nouveau projet', `<div class="grid2"><label class="f">Code<input id="npC" placeholder="ex. CTN" autocomplete="off"></label><label class="f">Nom du projet<input id="npN" autocomplete="off"></label>
      <label class="f">Phase en cours<select id="npP">${TSP.phaseOptions('ESQ')}</select></label><label class="f">Commune<input id="npV" autocomplete="off"></label></div><p class="ferr" id="npErr" role="alert" hidden></p>`,
      `<button class="btn" data-close>Annuler</button><button class="btn pri" id="npOk">Créer</button>`);
    setTimeout(() => sh.el.querySelector('#npC').focus(), 50);
    sh.el.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sh.el.querySelector('#npOk').click(); } }));
    sh.el.querySelector('#npOk').onclick = async () => {
      const code = sh.el.querySelector('#npC').value.trim(), nom = sh.el.querySelector('#npN').value.trim();
      if (!code && !nom) { /* erreur signalée sur place, au champ concerné */
        const er = sh.el.querySelector('#npErr'), ins = ['#npC', '#npN'].map(q => sh.el.querySelector(q));
        er.textContent = 'Donnez au moins un code ou un nom de projet.'; er.hidden = false;
        ins.forEach(i => { i.setAttribute('aria-invalid', 'true'); i.oninput = () => { ins.forEach(x => x.removeAttribute('aria-invalid')); er.hidden = true; }; });
        ins[0].focus(); return;
      }
      const p = await TSP.create({ code, nom, phase: sh.el.querySelector('#npP').value, ville: sh.el.querySelector('#npV').value.trim() });
      sh.close(); await loadProjets(); go('#/p/' + p.id + '/projet/fiche');
    };
  }

  document.addEventListener('click', e => { if (e.target.closest('[data-report]') && typeof TSIncidents !== 'undefined') { e.preventDefault(); TSIncidents.report(); } });
  /* ---------- aiguillage ---------- */
  async function loadProjets() { try { st.projets = await TSP.all(); } catch (e) { st.projets = []; } }
  async function counts() {
    try {
      const td = LS.get('terradocs.v1', null); st.counts.catalogue = td && td.produits ? td.produits.length : '';
      const pr = await idbGet('terraestim', 'kv', 'te-prestations'); st.counts.prix = pr ? Object.keys(pr).length : '';
      const ar = await idbGet('terraestim', 'kv', 'te-articles'); st.counts.cctp = ar ? Object.values(ar).filter(a => a && !a.recueil).length || '' : '';
      st.counts.contacts = (await DB.all('contacts')).length || '';
    } catch (e) {}
  }
  function draw() {
    const r = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); st.route = r;
    document.title = 'TerraSuite';
    if (r[0] === 'photo') { const last = LS.get('ts-last-projet', null); if (last && st.projets.some(p => p.id === last)) return go(`#/p/${last}/chantier/chantier`); toast('Ouvrez un projet, puis « Visite de chantier »'); return go('#/'); }
    drawSide(); drawBottom(); document.getElementById('ts').classList.toggle('inapp', r[0] === 'p' || (r[0] === 'a' && !!r[1]) || (r[0] === 'b' && !!r[1]));
    if (r[0] === 'p' && r[1]) return drawProject(r[1], r[2], r[3]);
    if (r[0] === 'b') return drawLib(r[1], r[2]);
    if (r[0] === 'a') return drawApp(r[1]);
    if (r[0] === 'cherche') return TSX.search(CTX, r[1] || '');
    if (r[0] === 'semaine') return TSX.week(CTX);
    if (r[0] === 'plu' && r[1] && r[2]) return TSPLU.reader($m(), r[1], r[2], r[3]);
    if (r[0] === 'compte') return drawCompte();
    if (r[0] === 'agence') return drawAgence();
    if (r[0] === 'projets') return drawHome();
    if (r[0] === 'carte') return TSCarte.draw(CTX, r[1]);
    if (r[0] === 'nouveau') { history.replaceState(null, '', '#/projets'); st.route = ['projets']; drawSide(); drawHome(); return newProject(); }
    return drawAccueil();
  }

  async function start() {
    registerSW(); // TerraChantier/common.js : mise à jour sans rechargement pendant l'usage
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); st.installEvt = e; if (st.route[0] === 'compte') drawCompte(); });
    await loadProjets(); await counts(); try { if (typeof Carnet !== 'undefined') await Carnet.load(); } catch (e) {}
    addEventListener('hashchange', draw);
    draw();
    const reHome = () => { if (!st.route[0]) drawAccueil(); else if (st.route[0] === 'projets') drawHome(); };
    TSP.onChange(async () => { await loadProjets(); drawSide(); reHome(); });
    try { TSA.onChange(() => { paintSync(); reHome(); }); } catch (e) {}
    if (typeof Sync !== 'undefined') {
      Sync.onReceive(async got => { paintSync(); if (!got) return; cacheEst = null; if (typeof Carnet !== 'undefined') await Carnet.load(true); await loadProjets(); await counts(); drawSide(); const r = st.route; if (!r[0]) drawAccueil(); else if (r[0] === 'projets') drawHome(); else if (r[0] === 'p' && (!r[2] || r[2] === 'apercu')) drawProject(r[1], r[2], r[3]); });
      Sync.start(); setInterval(paintSync, 3000);
    }
  }
  return { start, draw, TABS, LIBS };
})();
TSApp.start();
