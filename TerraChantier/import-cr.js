/* TerraChantier : reprise d'un compte-rendu existant, Word (.docx) ou PDF.
   Lecture dans le navigateur, sans envoi : paragraphes et tableaux dans l'ordre, puis repérage du numéro, de la date, des lots, des questions,
   des échéances et des présences. Rien n'est enregistré avant la relecture : tout se corrige dans la fenêtre d'aperçu. */
const ImportCR = (() => {
  const net = s => String(s || '').replace(/[\u00a0\u2007\u202f\t]/g, ' ').replace(/ {2,}/g, ' ').trim();

  /* ---- Word : archive zip lue par son répertoire central, texte de word/document.xml ---- */
  async function unzip(buf, want) {
    const v = new DataView(buf), td = new TextDecoder(); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('fichier Word illisible');
    let o = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const n = v.getUint16(o + 28, true), nom = td.decode(new Uint8Array(buf, o + 46, n));
      if (nom === want) { const m = v.getUint16(o + 10, true), sz = v.getUint32(o + 20, true), h = v.getUint32(o + 42, true), d = h + 30 + v.getUint16(h + 26, true) + v.getUint16(h + 28, true), b = new Blob([new Uint8Array(buf, d, sz)]);
        return m === 0 ? b.text() : new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); }
      o += 46 + n + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
    }
    throw new Error('ce fichier n\'est pas un document Word (.docx)');
  }
  async function lireDocx(buf) {
    const X = new DOMParser().parseFromString(await unzip(buf, 'word/document.xml'), 'application/xml'), B = [];
    const nm = n => n.localName, kids = (n, k) => [...n.childNodes].filter(c => nm(c) === k);
    /* texte d'un paragraphe : suppressions suivies écartées, zones de texte lues à part, saut de ligne gardé */
    const texte = p => { let s = ''; const w = n => { for (const c of n.childNodes) { const k = nm(c); if (k === 'del' || k === 'instrText' || k === 'Fallback' || k === 'txbxContent' || k === 'pPr' || k === 'rPr') continue; if (k === 't') s += c.textContent; else if (k === 'tab') s += ' '; else if (k === 'br' || k === 'cr') s += '\n'; else w(c); } }; w(p); return s.split('\n').map(net).filter(Boolean).join('\n'); };
    const para = p => { const pr = kids(p, 'pPr')[0], st = pr && kids(pr, 'pStyle')[0], sty = st ? [...st.attributes].map(a => a.value).join('') : '', runs = [...p.getElementsByTagName('*')].filter(n => nm(n) === 'r' && kids(n, 't').some(t => t.textContent.trim()));
      const gras = runs.length > 0 && runs.every(r => { const q = kids(r, 'rPr')[0], b = q && kids(q, 'b')[0]; return b && ![...b.attributes].some(a => /^(0|false)$/.test(a.value)); });
      return { k: 'p', t: texte(p), titre: /^(titre|heading|title)/i.test(sty), gras, puce: !!(pr && kids(pr, 'numPr')[0]) }; };
    const walk = n => { for (const c of n.childNodes) { const k = nm(c);
      if (k === 'p') { const q = para(c); if (q.t) B.push(q); for (const x of [...c.getElementsByTagName('*')].filter(y => nm(y) === 'txbxContent')) if (!x.closest || !dansRepli(x)) walk(x); }
      else if (k === 'tbl') table(c); else if (k === 'sdt' || k === 'sdtContent' || k === 'ins' || k === 'body' || k === 'customXml') walk(c); } };
    const dansRepli = x => { for (let y = x.parentNode; y; y = y.parentNode) if (nm(y) === 'Fallback') return true; return false; };
    const rows = t => { const R = []; const w = n => { for (const c of n.childNodes) { if (nm(c) === 'tr') R.push(c); else if (['sdt', 'sdtContent', 'ins'].includes(nm(c))) w(c); } }; w(t); return R; };
    const table = t => { for (const r of rows(t)) { const C = []; const w = n => { for (const c of n.childNodes) { if (nm(c) === 'tc') C.push(c); else if (['sdt', 'sdtContent'].includes(nm(c))) w(c); } }; w(r);
      const imb = C.some(c => kids(c, 'tbl').length); if (imb || C.length === 1) { C.forEach(walk); continue; } // tableau de mise en page
      const cel = C.map(c => kids(c, 'p').map(texte).filter(Boolean).join('\n')); if (cel.some(Boolean)) B.push({ k: 'r', c: cel, t: cel.filter(Boolean).join(' | ') }); } };
    walk(X.documentElement); return B;
  }

  /* ---- PDF : lignes reconstituées par position, cellules séparées par les blancs larges, en-têtes et pieds de page répétés écartés ---- */
  async function lirePdf(buf) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const doc = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise, P = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i), H = pg.getViewport({ scale: 1 }).height, tc = await pg.getTextContent(), rows = [];
      for (const it of tc.items) { if (!it.str || !it.str.trim()) continue; const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 10; let r = rows.find(q => Math.abs(q.y - y) < Math.max(2, h * .35)); if (!r) rows.push(r = { y, h, it: [] }); r.h = Math.max(r.h, h); r.it.push({ x, w: it.width || 0, s: it.str, f: it.fontName }); }
      rows.sort((a, b) => b.y - a.y);
      P.push(rows.map(r => { r.it.sort((a, b) => a.x - b.x); const C = []; let cur = null; for (const t of r.it) { const gap = cur ? t.x - cur.fin : 0; if (!cur || gap > r.h * 1.6) C.push(cur = { x: t.x, s: t.s, fin: t.x + t.w }); else { cur.s += (gap > r.h * .18 && !/\s$/.test(cur.s) ? ' ' : '') + t.s; cur.fin = t.x + t.w; } }
        return { y: r.y, h: r.h, bord: r.y > H * .9 || r.y < H * .1, c: C.map(c => ({ x: c.x, s: net(c.s) })).filter(c => c.s) }; }).filter(r => r.c.length));
    }
    const cle = r => r.c.map(c => c.s).join(' ').replace(/\d+/g, '#'), nb = new Map(); P.forEach(L => new Set(L.filter(r => r.bord).map(cle)).forEach(k => nb.set(k, (nb.get(k) || 0) + 1)));
    const B = []; let n = 0;
    P.forEach((L, p) => { let av = null; for (const r of L) { const t = r.c.map(c => c.s).join(' '); n += t.length;
      if (r.bord && ((P.length > 1 && nb.get(cle(r)) > P.length / 2 && p > 0) || /^(page\s*)?\d+\s*(\/|sur)?\s*\d*$/i.test(t))) continue;
      const lib = av ? av.y - r.y : 99; B.push({ k: r.c.length > 1 ? 'r' : 'p', c: r.c.map(c => c.s), x: r.c.map(c => c.x), t, h: r.h, pdf: true, suite: av && lib < Math.max(r.h, av.h) * 1.45 && lib > 0 }); av = r; } });
    if (n < 40) throw new Error('ce PDF est une image (document scanné) : aucun texte à lire. Partez du fichier Word, ou d\'un PDF enregistré depuis Word');
    return B;
  }

  /* ---- repérage ---- */
  const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  const iso = (a, m, j) => { a = +a; if (a < 100) a += 2000; m = +m; j = +j; return a > 1990 && a < 2100 && m >= 1 && m <= 12 && j >= 1 && j <= 31 ? `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}` : ''; };
  function dates(t) { const n = norm(t), O = []; for (const m of n.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/g)) { const d = iso(m[3], m[2], m[1]); if (d) O.push({ i: m.index, d }); }
    for (const m of n.matchAll(/\b(\d{1,2})(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(\d{4})\b/g)) { const d = iso(m[3], MOIS.indexOf(m[2]) + 1, m[1]); if (d) O.push({ i: m.index, d }); } return O.sort((a, b) => a.i - b.i).map(x => x.d); }
  const ENTETE = /^(n[°o]?|ref|reference|observations?|remarques?|questions?|points?|actions?|a faire par|pour|par|qui|echeances?|delais?|dates?|statut|etat|avancement|lots?|entreprises?|societes?|intervenants?|noms?|presents?|presence|absents?|excuses?|convoques?|diffusion|tel(ephone)?|e-?mails?|designation|sujet|objet|le|p|a|e|c|d|r|x)$/;
  const FAIT = /\b(fait|faite|regle|reglee|solde|soldee|leve|levee|clos|close|termine|terminee|realise|realisee|ok)\b/;
  const STOP = /^(diffusion|copie a|destinataires|signature|le maitre d'oeuvre\s*$|fin du (compte|cr)|(sauf|toute) (avis contraire|observation|remarque).*(compte|cr|jours))/;
  function lotDe(t, lots) { const n = norm(t); let m = n.match(/^lots?\s*(?:n[°o]?\s*)?([0-9]{1,2}(?:[.-]?[0-9]{1,2})?[a-z]?)\b\s*[-–—:./|]*\s*(.*)$/); if (!m) { const q = n.match(/^([0-9]{1,2}[a-z]?)\s*[-–—:.|]+\s*(.+)$/); if (q && lots.some(l => norm(l.code).replace(/^0+/, '') === q[1].replace(/^0+/, '') && proche(l.nom, q[2]))) m = q; }
    if (m) { const code = m[1].replace(/^0+(?=\d)/, ''), l = lots.find(x => norm(x.code).replace(/^0+(?=\d)/, '') === code), p = m[2] ? lots.find(x => proche(x.nom, m[2])) : null; return { id: p ? p.id : m[2] && l && !proche(l.nom, m[2]) ? '' : l ? l.id : '', nom: net(t) }; }
    const p = n.length < 70 && lots.find(x => norm(x.nom) === n.replace(/\s*:$/, '') || (proche(x.nom, n) && n.split(/\s+/).length <= 6 && !/[.;]$/.test(n))); return p ? { id: p.id, nom: net(t), doux: norm(p.nom) !== n.replace(/\s*:$/, '') } : null; }
  const mots = s => norm(s).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !/^(lots?|travaux|pour|avec|divers)$/.test(w)).map(w => w.replace(/s$/, ''));
  function proche(a, b) { const A = mots(a), B = mots(b); return A.length > 0 && B.length > 0 && (B[0] === A[0] || B.filter(w => A.includes(w)).length >= Math.min(2, A.length)); }

  /* ctx : { lots: [{id, code, nom}], ents: [{id, nom, contact}] } */
  function analyser(B, ctx) {
    const R = { numero: 0, date: '', heure: '', prochaine: '', presents: {}, questions: [], ignores: 0 }, tete = B.slice(0, 40).map(b => b.t).join('\n'), nt = norm(tete);
    const mn = nt.match(/(?:compte[- ]?rendu|c\.?r\.?|reunion|visite)[\s\S]{0,80}?\bn\s*[°o.]?\s*:?\s*(\d{1,3})\b/) || nt.match(/\b(?:cr|crc|crr)\s*[-_ ]?(\d{1,3})\b/); if (mn) R.numero = +mn[1];
    const lig = tete.split('\n'), dl = lig.find(l => /(reunion|visite|compte[- ]?rendu|chantier|\bcr\b)/.test(norm(l)) && !/prochaine/.test(norm(l)) && dates(l).length) || lig.find(l => !/prochaine|diffus|edit/.test(norm(l)) && dates(l).length); if (dl) R.date = dates(dl)[0];
    const hh = dl && norm(dl).match(/\b(\d{1,2})\s*h\s*(\d{2})?\b/); if (hh && +hh[1] < 24) R.heure = hh[1].padStart(2, '0') + ':' + (hh[2] || '00');
    for (let i = 0; i < B.length && !R.prochaine; i++) if (/prochaine? (reunion|visite|rendez|rdv)/.test(norm(B[i].t))) R.prochaine = net([B[i].t, dates(B[i].t).length ? '' : (B[i + 1] || { t: '' }).t].join(' ').replace(/\s*\|\s*/g, ' ')).replace(/^.*?prochaine?\s+\S+(\s+de\s+chantier)?\s*:?\s*/i, '').slice(0, 160);
    /* présences : ligne de tableau qui nomme un intervenant du chantier avec une case P, A, E, R ou X placée sous un titre de colonne */
    let cols = null; const vals = { p: 'O', present: 'O', presente: 'O', a: 'N', absent: 'N', absente: 'N', e: 'E', excuse: 'E', excusee: 'E', r: 'R', retard: 'R' }, pres = new Set();
    B.forEach((b, i) => { if (b.k !== 'r') return; const C = b.c.map(norm), T = C.map(c => vals[c.replace(/s$|\.$/, '')] || vals[c]); if (C.length > 2 && T.filter(Boolean).length >= 2) { cols = b.x ? T.map((v, k) => v && { v, x: b.x[k] }).filter(Boolean) : T; pres.add(i); return; }
      const e = ctx.ents.find(x => x.nom && norm(x.nom).length > 2 && C.some(c => c === norm(x.nom) || (c.length < 90 && (' ' + c.replace(/[^a-z0-9]+/g, ' ') + ' ').includes(' ' + norm(x.nom).replace(/[^a-z0-9]+/g, ' ').trim() + ' ')))); if (!e) return;
      let v = ''; C.forEach((c, k) => { if (v) return; if (/^(x|✓|✔|☒|☑|1|oui)$/.test(c) && cols && b.x) { const q = cols.filter(z => z && z.v).sort((m, n) => Math.abs(m.x - b.x[k]) - Math.abs(n.x - b.x[k]))[0]; if (q && Math.abs(q.x - b.x[k]) < 30) v = q.v; } else if (/^(x|✓|✔|☒|☑|1|oui)$/.test(c) && cols && typeof cols[k] === 'string') v = cols[k]; else if (C.length > 1 && vals[c]) v = vals[c]; }); if (v) { R.presents[e.id] = v; pres.add(i); } });
    /* questions : ce qui suit le premier titre de lot, de généralités ou d'observations */
    const deb = B.findIndex((b, i) => !pres.has(i) && (((x => x && !x.doux)(lotDe(b.t, ctx.lots)) && b.k === 'p') || /^([\divx]+\s*[-.):]\s*)?(generalites|observations?( generales)?|remarques?|points? (abordes|examines|generaux)|ordre du jour|avancement|questions? (diverses|generales))\b/.test(norm(b.t)) && b.t.length < 90));
    let lot = '', lotNom = '', cur = null, colT = -1, colE = -1;
    const pousse = (t, src, o = {}) => { t = String(t).split('\n').map(net).filter(Boolean).join('\n').replace(/^(?:[-–—•·▪►➢✓*o\uf000-\uf0ff]\s+|\(?\d{1,3}(?:[.-]\d{1,3})*\s*[.)–-]\s+|\d{1,3}(?:\.\d{1,3})+\s+)/, ''); if (t.replace(/\W/g, '').length < 4) return; const n = norm(t), D = dates(o.ech || ''), dt = D[0] || (/(avant|pour|echeance|delai|au plus tard|d'ici)/.test(n) ? dates(t).pop() : '');
      cur = { lotId: o.lotId != null ? o.lotId : lot, lotNom: o.lotNom || lotNom, texte: t, echeance: dt || '', fait: !!(o.stat && FAIT.test(norm(o.stat))) || /^(fait|regle|solde|leve|clos|termine)e?\s*[:.-]/.test(n), src }; R.questions.push(cur); };
    for (let i = Math.max(0, deb); i < B.length; i++) { const b = B[i], n = norm(b.t); if (!b.t || pres.has(i)) continue;
      if (deb < 0) break; if (/prochaine? (reunion|visite|rendez|rdv)/.test(n) && n.length < 200) { cur = null; continue; } if (STOP.test(n)) break;
      const L = lotDe(b.t.split('\n')[0], ctx.lots), cellL = b.k === 'r' && !L ? null : L;
      if (cellL && b.t.length < 110 && (b.k === 'p' ? !b.puce && (!L.doux || b.titre || b.gras || (b.pdf && /^[A-ZÉÈÀÎŒ]/.test(b.t) && b.t.length < 45)) : b.c.filter(c => c.length > 60).length === 0 && !dates(b.t).length)) { lot = L.id; lotNom = L.nom; cur = null; continue; }
      if (b.k === 'p' && b.t.length < 90 && (b.titre || /^([\divx]+\s*[-.):]\s*)?(generalites|observations?( generales)?|remarques?( generales)?|points? (abordes|examines|generaux)|questions? (diverses|generales)|divers|avancement|planning|securite|administratif|sps|maitrise d'(ouvrage|oeuvre)|bureau de controle|opc)\s*:?$/.test(n))) { lot = ''; lotNom = net(b.t); cur = null; continue; }
      if (b.k === 'r' && !b.pdf) { const C = b.c, N = C.map(norm), te = N.filter(Boolean).filter(c => ENTETE.test(c.replace(/[.:]$/, ''))).length;
        if (te && te >= N.filter(Boolean).length - 1 && C.every(c => c.length < 30)) { colE = N.findIndex(c => /echeance|delai|pour le|^date/.test(c)); colT = N.findIndex(c => /observation|remarque|question|point|action|designation|sujet|objet/.test(c)); cur = null; continue; }
        let kt = colT >= 0 && C[colT] ? colT : C.reduce((m, c, k) => c.length > (C[m] || '').length ? k : m, 0); const autres = C.filter((c, k) => k !== kt && c), l2 = autres.map(c => lotDe(c, ctx.lots)).find(x => x && x.id), ech = colE >= 0 && C[colE] ? C[colE] : autres.find(c => c.length < 30 && dates(c).length) || '';
        if (C[kt].length >= 8) pousse(C[kt], i, { ech, stat: autres.filter(c => c.length < 20).join(' '), ...(l2 ? { lotId: l2.id, lotNom: l2.nom } : {}) }); else R.ignores++; continue; }
      if (b.k === 'r') { const N = b.c.map(c => norm(c).replace(/[.:]$/, '')); if (N.filter(c => ENTETE.test(c)).length >= N.length - 1 && N.length > 1) { cur = null; continue; } }
      if (b.pdf) { /* une ligne de PDF prolonge la question ouverte, sauf puce, numéro ou interligne marqué */
        const C = b.c.slice(), F = []; while (C.length > 1 && C[C.length - 1].length < 26 && (dates(C[C.length - 1]).length || FAIT.test(norm(C[C.length - 1])) || /^(urgent|immediat|en cours|a faire)/.test(norm(C[C.length - 1])))) F.unshift(C.pop()); const fin = F.join(' '), t = C.join(' '), neuf = /^([-–—•·▪►➢✓*\uf000-\uf0ff]|\(?\d{1,3}(\.\d{1,3})*\s*[.)–-]\s|\d{1,3}\.\d{1,3}\s)/.test(t);
        if (cur && b.suite && !neuf) { cur.texte = /-$/.test(cur.texte) ? cur.texte + t : cur.texte + ' ' + t; if (fin && dates(fin)[0] && !cur.echeance) cur.echeance = dates(fin)[0]; if (fin && FAIT.test(norm(fin))) cur.fait = true; } else pousse(t, i, { ech: fin, stat: fin }); continue; }
      pousse(b.t, i);
    }
    for (const q of R.questions) if (!q.echeance && /\b(avant|pour|echeance|delai|au plus tard|d'ici)\b/.test(norm(q.texte))) q.echeance = dates(q.texte).pop() || ''; // échéance à la ligne suivante d'un PDF
    return R;
  }
  /* sans plan reconnu : tous les paragraphes sont proposés, décochés */
  const brut = B => B.filter(b => b.t && b.t.replace(/\W/g, '').length > 12).slice(0, 300).map(b => ({ lotId: '', lotNom: '', texte: b.k === 'r' ? b.c.filter(Boolean).join(' · ') : b.t, echeance: '', fait: false, off: true }));

  async function lire(file) {
    const buf = await file.arrayBuffer(), u = new Uint8Array(buf, 0, Math.min(8, buf.byteLength));
    if (u[0] === 0x25 && u[1] === 0x50) return lirePdf(buf);
    if (u[0] === 0x50 && u[1] === 0x4b) return lireDocx(buf);
    if (u[0] === 0xd0 && u[1] === 0xcf) throw new Error('ancien format Word (.doc) : ouvrez-le dans Word, puis Enregistrer sous > .docx');
    throw new Error('format non reconnu : Word (.docx), PDF ou .json');
  }
  return { lire, lireDocx, lirePdf, analyser, brut, dates };
})();

/* fenêtre de relecture, puis création du compte-rendu ; renvoie le CR créé ou null */
async function importCRDoc(file) {
  toast('Lecture de « ' + file.name + ' »…');
  const B = await ImportCR.lire(file), lots = lotsOf(), R = ImportCR.analyser(B, { lots, ents: S.ch.entreprises || [] }); let sans = false;
  if (!R.questions.length) { R.questions = ImportCR.brut(B); sans = true; } if (!R.questions.length) throw new Error('aucun texte à reprendre dans ce document');
  const Q = R.questions, optL = id => `<option value="">Généralités</option>` + lots.map(l => `<option value="${esc(l.id)}"${l.id === id ? ' selected' : ''}>${esc(l.code + ' ' + l.nom)}</option>`).join(''), np = Object.keys(R.presents).length;
  const nonRel = [...new Set(Q.filter(q => !q.lotId && /^lot/i.test(q.lotNom || '')).map(q => q.lotNom))];
  return new Promise(res => {
    const sh = sheet('Reprendre un compte-rendu', `<p class="hint" style="margin:0 0 10px">${sans ? '<b>Plan du document non reconnu</b> : cochez les paragraphes à reprendre comme questions.' : `${Q.length} question(s) relevée(s) dans « ${esc(file.name)} »${np ? `, ${np} présence(s)` : ''}. Relisez, corrigez, décochez ce qui ne doit pas être repris.`}</p>
      ${nonRel.length ? `<p class="hint" style="margin:0 0 10px">Lots absents de ce chantier, à rattacher : ${nonRel.map(esc).join(' ; ')}.</p>` : ''}
      <div class="grid2"><label class="f">Type<select id="icT">${Object.entries(CR_TYPES).map(([k, [t]]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label><label class="f">Numéro<input type="text" inputmode="numeric" maxlength="3" id="icN" value="${R.numero || nextNumero('C')}"></label>
      <label class="f">Date<input type="date" id="icD" value="${R.date || today()}"></label><label class="f">Prochaine réunion<input type="text" id="icP" value="${esc(R.prochaine)}"></label></div>
      <p class="hint" id="icW" role="alert" style="color:var(--warn,#c2410c)">${R.date ? '' : 'Date non trouvée dans le document : à vérifier.'}</p>
      <div class="bar" style="margin:6px 0"><button class="btn" type="button" id="icAll">Tout cocher</button><button class="btn" type="button" id="icNone">Tout décocher</button></div>
      <div class="list">${Q.map((q, i) => `<div class="card" data-iq="${i}" style="display:flex;gap:10px;align-items:flex-start;padding:10px"><input type="checkbox" data-ion aria-label="Reprendre cette question"${q.off ? '' : ' checked'} style="margin-top:6px;flex:none"><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px"><textarea data-itx rows="${Math.min(6, Math.max(2, Math.ceil(q.texte.length / 80)))}" aria-label="Texte">${esc(q.texte)}</textarea><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><select data-ilo aria-label="Lot" style="flex:1 1 180px;min-width:0">${optL(q.lotId)}</select><label class="small">Échéance <input type="date" data-iec value="${q.echeance}"></label><label class="small"><input type="checkbox" data-ifa${q.fait ? ' checked' : ''}> réglée</label></div></div></div>`).join('')}</div>`,
      '<button class="btn" data-close>Annuler</button><button class="btn pri" id="icOk">Créer le compte-rendu</button>', { wide: true });
    const el = sh.el; let v = null;
    $('#icAll', el).onclick = () => $$('[data-ion]', el).forEach(x => { x.checked = true; }); $('#icNone', el).onclick = () => $$('[data-ion]', el).forEach(x => { x.checked = false; });
    $('#icT', el).onchange = e => { if (!R.numero) $('#icN', el).value = nextNumero(e.target.value); };
    $('#icOk', el).onclick = async () => {
      const w = m => { $('#icW', el).textContent = m; $('#icW', el).scrollIntoView({ block: 'center' }); }, type = $('#icT', el).value, num = parseInt($('#icN', el).value, 10), date = $('#icD', el).value;
      if (!(num > 0)) return w('Indiquez le numéro du compte-rendu.'); if (!date) return w('Indiquez la date de la réunion.');
      if (S.visites.some(x => vType(x) === type && x.numero === num)) return w(`Le ${type}${pad2(num)} existe déjà : changez le numéro ou le type.`);
      const L = $$('[data-iq]', el).filter(c => $('[data-ion]', c).checked && $('[data-itx]', c).value.trim()); if (!L.length) return w('Cochez au moins une question.');
      $('#icOk', el).disabled = true;
      try {
        const n = { id: DB.uid(), chantierId: S.ch.id, type, numero: num, date, heure: R.heure || '', meteo: '', redacteur: S.auteur || (emetteurOf() || {}).contact || '', presents: { ...R.presents }, convoques: {}, autres: '', observations: [], prochaine: $('#icP', el).value.trim(), diffusion: '', importe: file.name };
        for (const c of L) { const o = newObs(n, $('[data-ilo]', c).value, $('[data-itx]', c).value.trim()); o.echeance = $('[data-iec]', c).value || ''; if ($('[data-ifa]', c).checked) { o.statut = 'fait'; o.regleeAu = crName(n); } n.observations.push(o); }
        v = await save('visites', n) || n; sh.close(); toast(`${crName(n)} créé : ${n.observations.length} question(s) reprise(s)`);
      } catch (e) { $('#icOk', el).disabled = false; w('Création impossible : ' + (e.message || e)); }
    };
    sh.bg.addEventListener('closed', () => res(v));
  });
}
