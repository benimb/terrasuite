/* TerraSuite : relevé de l'existant (ESQ).
   1. sur place : pièces dans l'ordre de la visite, photos, cotes, hauteur, liaisons (porte vers…), fenêtres ;
   2. plan : ébauche automatique à partir des cotes et des liaisons, ou plan rendu par Claude d'après les photos (format terrasuite-releve) ;
   3. corrections à la main (déplacer, redimensionner), cotes mesurées et estimées distinguées, export PDF à l'échelle et DXF.
   Le stockage est fourni par l'appelant (X.st) : base TerraSuite dans la suite, base de la page dans la version d'essai.
   Plan en mètres, y vers le bas. Pièce : { nom, pts: [[x,y]…] contour intérieur, h, src: { L, l } } (src : mesuree | estimee).
   Ouverture : { piece, mur (segment pts[mur] → pts[mur+1]), pos (m depuis pts[mur]), larg, type: porte | baie | fenetre | porte-fenetre, inv, vers }. */
const TSReleve = (() => {
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(/m(ètres?)?$/i, '').replace(',', '.')); return isFinite(n) && n > 0 ? n : null; };
  const fr = (n, d = 2) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/[\u202f\u00a0]/g, ' ');
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  const clone = o => JSON.parse(JSON.stringify(o));
  const NOMS = ['Entrée', 'Séjour', 'Cuisine', 'Chambre', 'Salle de bains', 'WC', 'Couloir', 'Rangement'];
  /* dimensions par défaut des pièces sans cote (ébauche seulement) */
  const DEF = [[/wc|toilette/i, 1.5, .9], [/bain|douche|sdb|sde/i, 2.2, 1.8], [/entr|d[ée]gag|palier/i, 2.2, 1.5], [/couloir/i, 3.5, 1.1], [/rang|placard|dressing|cellier/i, 1.5, 1.2], [/cuisine/i, 3.2, 2.4], [/s[ée]jour|salon|salle/i, 5, 4], [/chambre|bureau/i, 3.5, 3]];
  const EP = .3; // épaisseur dessinée des murs extérieurs

  /* ---------- géométrie ---------- */
  const bb = pts => { const x = pts.map(p => p[0]), y = pts.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
  const aire = pts => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const sens = pts => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) >= 0 ? 1 : -1;
  const dedans = (x, y, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const r3 = n => Math.round(n * 1000) / 1000;
  /* segment d'une ouverture, sa normale vers l'extérieur de la pièce et l'épaisseur du mur à cet endroit */
  function segOuv(plan, o) {
    const P = plan.pieces.find(p => p.id === o.piece); if (!P || !P.pts[o.mur]) return null;
    const a = P.pts[o.mur], b = P.pts[(o.mur + 1) % P.pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) return null;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], s = sens(P.pts), n = [u[1] * s, -u[0] * s], larg = Math.min(o.larg || .8, L), pos = Math.max(0, Math.min(L - larg, o.pos || 0));
    const A = [a[0] + u[0] * pos, a[1] + u[1] * pos], B = [A[0] + u[0] * larg, A[1] + u[1] * larg], M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    let ep = EP, vers = null; for (let d = .02; d <= .6; d += .02) { const q = plan.pieces.find(p => p !== P && dedans(M[0] + n[0] * d, M[1] + n[1] * d, p.pts)); if (q) { ep = Math.max(.04, d - .01); vers = q; break; } }
    return { A, B, u, n, larg, ep, vers, L };
  }

  /* ---------- ébauche automatique ---------- */
  function ebauche(r) {
    const dim = p => { const d = DEF.find(x => x[0].test(p.nom || '')) || [0, 3, 3]; return { L: num(p.L) || d[1], l: num(p.l) || d[2], src: { L: num(p.L) ? 'mesuree' : 'estimee', l: num(p.l) ? 'mesuree' : 'estimee' } }; };
    const M = .1, pos = new Map(), ouv = [], liens = [];
    for (const p of r.pieces) for (const k of p.liens || []) if (k.vers && r.pieces.some(q => q.id === k.vers) && k.vers !== p.id && !liens.some(x => (x.a === p.id && x.b === k.vers) || (x.b === p.id && x.a === k.vers))) liens.push({ a: p.id, b: k.vers, type: k.type || 'porte' });
    const libre = R => [...pos.values()].every(q => R[0] >= q[2] + M - .005 || R[2] <= q[0] - M + .005 || R[1] >= q[3] + M - .005 || R[3] <= q[1] - M + .005);
    /* meilleure position contre la pièce Q : la plus compacte, sans chevauchement, avec un mur commun d'au moins 0,90 m quand c'est possible */
    const place = (p, Q) => { const d = dim(p); let best = null;
      for (const [w, h] of d.L === d.l ? [[d.L, d.l]] : [[d.L, d.l], [d.l, d.L]]) for (const c of ['e', 'o', 'n', 's']) {
        const vert = c === 'e' || c === 'o', min = vert ? Q[1] - h + .9 : Q[0] - w + .9, max = vert ? Q[3] - .9 : Q[2] - .9, xs = [vert ? Q[1] : Q[0], vert ? Q[3] - h : Q[2] - w]; for (let t = min; t <= max; t += .25) xs.push(t);
        for (const t of xs) { const R = c === 'e' ? [Q[2] + M, t, Q[2] + M + w, t + h] : c === 'o' ? [Q[0] - M - w, t, Q[0] - M, t + h] : c === 's' ? [t, Q[3] + M, t + w, Q[3] + M + h] : [t, Q[1] - M - h, t + w, Q[1] - M]; if (!libre(R)) continue;
          const T = [...pos.values(), R], W = Math.max(...T.map(q => q[2])) - Math.min(...T.map(q => q[0])), H = Math.max(...T.map(q => q[3])) - Math.min(...T.map(q => q[1])), al = Math.min(Math.abs(t - xs[0]), Math.abs(t - xs[1])) < .01 ? 0 : .6, sc = W * H + Math.max(W, H) + al; if (!best || sc < best.sc) best = { sc, R }; } }
      return best && best.R; };
    const reste = r.pieces.slice(); let autres = 0;
    while (reste.length) {
      let i = reste.findIndex(p => liens.some(k => (k.a === p.id && pos.has(k.b)) || (k.b === p.id && pos.has(k.a)))), p, R = null;
      if (i < 0) { i = 0; p = reste[0]; const d = dim(p); if (!pos.size) R = [0, 0, d.L, d.l]; else { autres++; R = place(p, [...pos.values()].pop()); } }
      else { p = reste[i]; for (const k of liens) { const v = k.a === p.id ? k.b : k.b === p.id ? k.a : null; if (v && pos.has(v) && (R = place(p, pos.get(v)))) break; } }
      if (!R) { const d = dim(p), x = Math.max(...[...pos.values()].map(q => q[2])) + 1; R = [x, 0, x + d.L, d.l]; autres++; }
      pos.set(p.id, R); reste.splice(i, 1);
    }
    const plan = { format: 'terrasuite-releve', date: new Date().toISOString().slice(0, 10), origine: 'ebauche', notes: 'Ébauche automatique : positions déduites des liaisons, à corriger.' + (autres ? ` ${autres} pièce(s) sans liaison placée(s) arbitrairement.` : ''),
      pieces: r.pieces.map(p => { const R = pos.get(p.id).map(r3), d = dim(p); return { id: p.id, nom: p.nom || 'Pièce', h: num(p.h), pts: [[R[0], R[1]], [R[2], R[1]], [R[2], R[3]], [R[0], R[3]]], src: Math.abs(R[2] - R[0] - d.L) < .01 ? d.src : { L: d.src.l, l: d.src.L } }; }), ouvertures: ouv };
    /* portes au milieu du mur commun */
    for (const k of liens) { const A = pos.get(k.a), B = pos.get(k.b), ox = [Math.max(A[0], B[0]), Math.min(A[2], B[2])], oy = [Math.max(A[1], B[1]), Math.min(A[3], B[3])], larg0 = k.type === 'baie' ? 1.4 : .8; let mur = -1, c = 0, lg = 0;
      if (Math.abs(B[0] - A[2] - M) < .02 && oy[1] > oy[0]) { mur = 1; lg = oy[1] - oy[0]; c = (oy[0] + oy[1]) / 2 - A[1]; } else if (Math.abs(A[0] - B[2] - M) < .02 && oy[1] > oy[0]) { mur = 3; lg = oy[1] - oy[0]; c = A[3] - (oy[0] + oy[1]) / 2; }
      else if (Math.abs(B[1] - A[3] - M) < .02 && ox[1] > ox[0]) { mur = 2; lg = ox[1] - ox[0]; c = A[2] - (ox[0] + ox[1]) / 2; } else if (Math.abs(A[1] - B[3] - M) < .02 && ox[1] > ox[0]) { mur = 0; lg = ox[1] - ox[0]; c = (ox[0] + ox[1]) / 2 - A[0]; }
      if (mur < 0) { plan.notes += ` Liaison non dessinée : ${nomDe(r, k.a)} / ${nomDe(r, k.b)}.`; continue; } const larg = Math.min(larg0, lg); ouv.push({ id: uid(), piece: k.a, mur, pos: r3(c - larg / 2), larg: r3(larg), type: k.type, src: 'estimee' }); }
    /* fenêtres et porte d'entrée : sur les murs extérieurs les plus longs */
    for (const p of r.pieces) { const P = plan.pieces.find(q => q.id === p.id), ext = P.pts.map((a, i) => { const b = P.pts[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); const s = segOuv(plan, { piece: P.id, mur: i, pos: L / 2 - .1, larg: .2 }); return { i, L, ok: s && !s.vers, pris: 0 }; }).filter(m => m.ok).sort((a, b) => b.L - a.L);
      const pose = (type, larg) => { const m = ext.find(m => m.L - m.pris >= larg + .2); if (!m) { plan.notes += ` ${P.nom} : ${type} sans mur extérieur disponible.`; return; } ouv.push({ id: uid(), piece: P.id, mur: m.i, pos: r3(m.pris + .1 + (m.pris ? 0 : Math.max(0, (m.L - larg) / 2 - .1) * (+p.fen > 1 ? 0 : 1))), larg, type, src: 'estimee' }); m.pris += larg + .4; };
      if ((p.liens || []).some(k => k.vers === 'ext')) pose('porte', .9); for (let n = Math.min(8, +p.fen || 0); n > 0; n--) pose('fenetre', 1.2); }
    return plan;
  }
  const nomDe = (r, id) => id === 'ext' ? 'Extérieur, palier' : (r.pieces.find(p => p.id === id) || {}).nom || 'Pièce';

  /* plan reçu de Claude : contrôlé et complété */
  function lirePlan(J, r) {
    if (!J || J.format !== 'terrasuite-releve') throw new Error('format terrasuite-releve attendu'); if (!Array.isArray(J.pieces) || !J.pieces.length) throw new Error('aucune pièce dans le plan');
    const ok = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1000, s = v => v === 'mesuree' ? 'mesuree' : 'estimee';
    const pieces = J.pieces.map((p, i) => { if (!Array.isArray(p.pts) || p.pts.length < 3 || !p.pts.every(q => Array.isArray(q) && ok(q[0]) && ok(q[1]))) throw new Error('contour illisible : ' + (p.nom || 'pièce ' + (i + 1)));
      const q = r.pieces.find(x => x.id === p.id) || r.pieces.find(x => x.nom === p.nom); return { id: String(p.id || (q && q.id) || uid()), nom: String(p.nom || 'Pièce'), h: ok(p.h) ? p.h : null, pts: p.pts.map(t => [r3(t[0]), r3(t[1])]), src: { L: s(p.src && p.src.L), l: s(p.src && p.src.l) } }; });
    const ouvertures = (J.ouvertures || []).filter(o => pieces.some(p => p.id === o.piece && p.pts[o.mur])).map(o => ({ id: uid(), piece: o.piece, mur: +o.mur, pos: ok(o.pos) ? o.pos : 0, larg: ok(o.larg) && o.larg > 0 ? o.larg : .8, type: ['porte', 'baie', 'fenetre', 'porte-fenetre'].includes(o.type) ? o.type : 'porte', inv: !!o.inv, src: s(o.src) }));
    return { format: 'terrasuite-releve', date: String(J.date || ''), origine: 'claude', notes: String(J.notes || ''), pieces, ouvertures };
  }

  /* ---------- dessin : primitives communes à l'écran, au PDF et au DXF ---------- */
  function prims(plan) {
    const out = { murs: plan.pieces.map(p => p.pts), ouv: [], txt: [] };
    for (const o of plan.ouvertures) { const s = segOuv(plan, o); if (!s) continue; const { A, B, n, u, ep, larg } = s, q = (p, d) => [p[0] + n[0] * d, p[1] + n[1] * d], lg = [], arc = [];
      if (o.type === 'porte') { const [c, d, v] = o.inv ? [B, A, -1] : [A, B, 1], f = [c[0] - n[0] * larg, c[1] - n[1] * larg]; lg.push([c, f]); const a = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI / 2; a.push([c[0] - n[0] * larg * Math.cos(t) + u[0] * v * larg * Math.sin(t), c[1] - n[1] * larg * Math.cos(t) + u[1] * v * larg * Math.sin(t)]); } arc.push(a); }
      if (/fenetre/.test(o.type)) lg.push([q(A, 0), q(B, 0)], [q(A, ep), q(B, ep)], [q(A, ep / 2), q(B, ep / 2)]);
      out.ouv.push({ o, vide: [q(A, -.01), q(B, -.01), q(B, ep + .01), q(A, ep + .01)], lg: lg.concat([[q(A, 0), q(A, ep)], [q(B, 0), q(B, ep)]]), arc }); }
    for (const p of plan.pieces) { const b = bb(p.pts), L = b[2] - b[0], l = b[3] - b[1]; let c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; if (!dedans(c[0], c[1], p.pts)) c = [(p.pts[0][0] + p.pts[1][0] + p.pts[2][0]) / 3, (p.pts[0][1] + p.pts[1][1] + p.pts[2][1]) / 3];
      out.txt.push({ p, c, L, l, nom: p.nom, s: fr(aire(p.pts), 1) + ' m²', dims: [[p.src.L, fr(L)], [p.src.l, fr(l)]], t: Math.max(.11, Math.min(.24, L / Math.max(7, p.nom.length * .68), l / 4.6)) }); }
    return out;
  }
  const emprise = plan => { const b = bb(plan.pieces.flatMap(p => p.pts)); return [b[0] - EP, b[1] - EP, b[2] + EP, b[3] + EP]; };
  function svg(plan, sel) {
    const P = prims(plan), b = emprise(plan), m = .5, pt = a => a.map(p => p[0].toFixed(3) + ',' + p[1].toFixed(3)).join(' ');
    return `<svg class="rlsvg" viewBox="${[b[0] - m, b[1] - m, b[2] - b[0] + 2 * m, b[3] - b[1] + 2 * m].map(n => n.toFixed(3)).join(' ')}" role="img" aria-label="Plan du relevé">
      <g fill="#2b2f33" stroke="#2b2f33" stroke-width="${2 * EP}" stroke-linejoin="miter">${P.murs.map(a => `<polygon points="${pt(a)}"/>`).join('')}</g>
      ${plan.pieces.map(p => `<polygon data-p="${E(p.id)}" points="${pt(p.pts)}" fill="${p.id === sel ? '#dcebfb' : '#fff'}"/>`).join('')}
      <g pointer-events="none">${P.ouv.map(v => `<polygon points="${pt(v.vide)}" fill="#fff"/><g fill="none" stroke="#2b2f33" stroke-width=".025">${v.lg.concat(v.arc).map(a => `<polyline points="${pt(a)}"/>`).join('')}</g>`).join('')}
      ${P.txt.map(t => `<g text-anchor="middle" font-family="Inter,system-ui,sans-serif" fill="#1c1f22"><text x="${t.c[0]}" y="${t.c[1] - t.t * .6}" font-size="${t.t}" font-weight="700">${E(t.nom)}</text><text x="${t.c[0]}" y="${t.c[1] + t.t * .6}" font-size="${t.t * .9}">${t.s}</text><text x="${t.c[0]}" y="${t.c[1] + t.t * 1.75}" font-size="${t.t * .85}">${t.dims.map(d => `<tspan fill="${d[0] === 'mesuree' ? '#176bcb' : '#c2410c'}">${d[0] === 'mesuree' ? '' : '≈'}${d[1]}</tspan>`).join(' × ')}</text></g>`).join('')}</g></svg>`;
  }

  /* ---------- PDF à l'échelle (vectoriel, sans bibliothèque) ---------- */
  function pdf(plan, titre, sous) {
    const b = emprise(plan), W = b[2] - b[0], H = b[3] - b[1]; let fmt = null;
    for (const e of [50, 100, 200]) { for (const [n, w, h] of [['A4', 297, 210], ['A4', 210, 297], ['A3', 420, 297], ['A3', 297, 420]]) if (W * 1000 / e <= w - 24 && H * 1000 / e <= h - 50) { fmt = { e, n, w, h }; break; } if (fmt) break; }
    fmt = fmt || { e: 500, n: 'A3', w: 420, h: 297 };
    const K = 72 / 25.4, k = 1000 / fmt.e * K, pw = fmt.w * K, ph = fmt.h * K, ox = (pw - W * k) / 2 - b[0] * k, oy = 24 * K + ((ph - 50 * K) - H * k) / 2, f = n => n.toFixed(2);
    const q = p => f(ox + p[0] * k) + ' ' + f(ph - oy - (p[1] - b[1]) * k), path = (a, c) => a.map((p, i) => q(p) + (i ? ' l' : ' m')).join(' ') + (c ? ' h' : '');
    const WA = { '€': 128, '’': 146, '‘': 145, '–': 150, '—': 151, 'œ': 156, 'Œ': 140, '…': 133, '≈': 126 }, oct = s => [...String(s)].map(c => { const n = WA[c] || c.charCodeAt(0); return n > 255 ? '?' : n > 126 || c === '(' || c === ')' || c === '\\' ? '\\' + n.toString(8).padStart(3, '0') : c; }).join('');
    const large = (s, t) => [...s].reduce((a, c) => a + (/[ilj.,:;' |]/.test(c) ? .26 : /[mwMW]/.test(c) ? .85 : /[A-Z]/.test(c) ? .68 : .54), 0) * t;
    const T = (s, x, y, t, o = {}) => `BT /${o.g ? 'F2' : 'F1'} ${f(t)} Tf ${o.c || '0.11 0.12 0.13'} rg ${f(x - (o.m ? large(s, t) / 2 : 0))} ${f(y)} Td (${oct(s)}) Tj ET`;
    const P = prims(plan), c = [`0.17 0.18 0.2 rg 0.17 0.18 0.2 RG ${f(2 * EP * k)} w 0 j`]; P.murs.forEach(a => c.push(path(a, 1) + ' B')); c.push('1 1 1 rg'); P.murs.forEach(a => c.push(path(a, 1) + ' f'));
    P.ouv.forEach(v => { c.push('1 1 1 rg ' + path(v.vide, 1) + ' f 0.5 w'); v.lg.concat(v.arc).forEach(a => c.push(path(a) + ' S')); });
    P.txt.forEach(t => { const x = ox + t.c[0] * k, y = ph - oy - (t.c[1] - b[1]) * k, z = Math.max(4.5, t.t * k); c.push(T(t.nom, x, y + z * .6, z, { m: 1, g: 1 }), T(t.s, x, y - z * .6, z * .9, { m: 1 }));
      const [A, B] = t.dims, a = (A[0] === 'mesuree' ? '' : '~') + A[1], d = (B[0] === 'mesuree' ? '' : '~') + B[1], z2 = z * .85, tot = large(a + ' x ' + d, z2), x0 = x - tot / 2, col = s => s === 'mesuree' ? '0.09 0.42 0.8' : '0.76 0.25 0.05'; c.push(T(a, x0, y - z * 1.75, z2, { c: col(A[0]) }), T(' x ', x0 + large(a, z2), y - z * 1.75, z2), T(d, x0 + large(a + ' x ', z2), y - z * 1.75, z2, { c: col(B[0]) })); });
    const mg = 12 * K; c.push(T(titre, mg, ph - 14 * K, 14, { g: 1 }), T(sous, mg, ph - 20 * K, 9)); const ech = fmt.e <= 50 ? 2 : 5; c.push(`0.11 0.12 0.13 RG 1 w ${f(mg)} ${f(12 * K)} m ${f(mg + ech * k)} ${f(12 * K)} l S`, T(`${ech} m`, mg, 14 * K, 8), T(`Échelle 1/${fmt.e} (${fmt.n}), imprimer à 100 %. Bleu : cote mesurée. Orange et ~ : cote estimée. Plan indicatif, sans valeur de relevé de géomètre.`, mg, 7 * K, 7.5));
    const flux = c.join('\n'), obj = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(pw)} ${f(ph)}]/Contents 4 0 R/Resources<</Font<</F1 5 0 R/F2 6 0 R>>>>>>`, `<</Length ${flux.length}>>\nstream\n${flux}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'];
    let s = '%PDF-1.4\n'; const off = obj.map((o, i) => { const n = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return n; }), x = s.length; s += `xref\n0 7\n0000000000 65535 f \n${off.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 7/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
    return new Blob([Uint8Array.from(s, ch => ch.charCodeAt(0))], { type: 'application/pdf' });
  }
  /* DXF R12, en mètres : faces intérieures des murs, ouvertures, textes */
  function dxf(plan) {
    const o = [], g = (...a) => { for (let i = 0; i < a.length; i += 2) o.push(a[i], a[i + 1]); }, y = v => -v, t7 = s => [...String(s)].map(c => c.charCodeAt(0) > 126 ? '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') : c).join('');
    const LY = [['REL_MURS', 7], ['REL_OUVERTURES', 4], ['REL_TEXTES', 3], ['REL_COTES_ESTIMEES', 30]];
    g(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 6, 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, LY.length); LY.forEach(([n, c]) => g(0, 'LAYER', 2, n, 70, 0, 62, c, 6, 'CONTINUOUS')); g(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    const pl = (a, c, l) => { g(0, 'POLYLINE', 8, l, 66, 1, 10, 0, 20, 0, 30, 0, 70, c ? 1 : 0); a.forEach(p => g(0, 'VERTEX', 8, l, 10, r3(p[0]), 20, r3(y(p[1])), 30, 0)); g(0, 'SEQEND', 8, l); }, tx = (s, x, yy, h, l) => g(0, 'TEXT', 8, l, 10, r3(x), 20, r3(y(yy)), 30, 0, 40, r3(h), 1, t7(s), 72, 1, 11, r3(x), 21, r3(y(yy)), 31, 0);
    const P = prims(plan); P.murs.forEach(a => pl(a, 1, 'REL_MURS')); P.ouv.forEach(v => v.lg.concat(v.arc).forEach(a => pl(a, 0, 'REL_OUVERTURES')));
    P.txt.forEach(t => { tx(t.nom, t.c[0], t.c[1] - t.t * .6, t.t, 'REL_TEXTES'); tx(t.s, t.c[0], t.c[1] + t.t * .6, t.t * .9, 'REL_TEXTES'); tx(t.dims.map(d => (d[0] === 'mesuree' ? '' : '~') + d[1]).join(' x '), t.c[0], t.c[1] + t.t * 1.75, t.t * .85, t.dims.every(d => d[0] === 'mesuree') ? 'REL_TEXTES' : 'REL_COTES_ESTIMEES'); });
    g(0, 'ENDSEC', 0, 'EOF'); return new Blob([o.join('\r\n') + '\r\n'], { type: 'application/dxf' });
  }
  /* archive zip sans compression (photos déjà compressées) */
  async function zip(fs) {
    const tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = u => { let c = ~0; for (const x of u) c = tab[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }, te = new TextEncoder(), out = [], cd = []; let off = 0;
    for (const [n, d] of fs) { const nb = te.encode(n), u = typeof d === 'string' ? te.encode(d) : new Uint8Array(await d.arrayBuffer()), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), cr = crc(u);
      const com = (v, o) => { v.setUint16(o, 20, 1); v.setUint16(o + 2, 0x800, 1); v.setUint16(o + 8, 0x21, 1); v.setUint32(o + 10, cr, 1); v.setUint32(o + 14, u.length, 1); v.setUint32(o + 18, u.length, 1); v.setUint16(o + 22, nb.length, 1); };
      h.setUint32(0, 0x04034b50, 1); com(h, 4); c.setUint32(0, 0x02014b50, 1); c.setUint16(4, 20, 1); com(c, 6); c.setUint32(42, off, 1); out.push(h, nb, u); cd.push(c, nb); off += 30 + nb.length + u.length; }
    const t = cd.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, 1); e.setUint16(8, fs.length, 1); e.setUint16(10, fs.length, 1); e.setUint32(12, t, 1); e.setUint32(16, off, 1); return new Blob([...out, ...cd, e], { type: 'application/zip' });
  }
  const demande = r => `Établis le plan approximatif du logement « ${r.titre || 'relevé'} » d'après les photos et releve.json.
Les photos sont rangées par pièce, dans l'ordre de la visite. Les cotes saisies (L, l, h) sont mesurées et priment ; déduis les autres des photos (porte courante : 0,73 à 0,83 m de passage, 2,04 m de haut) et marque-les « estimee ».
Rends un fichier JSON : {"format":"terrasuite-releve","date":"AAAA-MM-JJ","notes":"incertitudes","pieces":[{"id":"identifiant de releve.json","nom":"…","pts":[[x,y],…],"h":2.5,"src":{"L":"mesuree|estimee","l":"mesuree|estimee"}}],"ouvertures":[{"piece":"id","mur":0,"pos":0.5,"larg":0.8,"type":"porte|baie|fenetre|porte-fenetre","inv":false,"src":"estimee"}]}
Mètres, x vers la droite, y vers le bas ; pts : contour intérieur de la pièce dans le sens horaire à l'écran ; cloisons de 0,07 à 0,10 m laissées vides entre les pièces ; src.L : cote horizontale, src.l : cote verticale ; mur : indice du segment pts[mur] → pts[mur+1], pos : distance depuis pts[mur] ; une seule ouverture par porte commune.`;
  const nomF = s => String(s || 'releve').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'releve';

  /* photo réduite (1600 px) avant enregistrement */
  async function reduit(f) { try { const im = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82)); return b || f; } catch (e) { return f; } }

  const CSS = `.rl{max-width:900px}.rl .tete{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.rl .etat{font-size:13px;color:var(--muted);margin-left:auto}.rl .etat.ko{color:var(--warn)}
  .rl .ong{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--line);border-radius:10px;overflow:hidden;margin:12px 0}.rl .ong button{height:44px;border:0;background:var(--surface);font-weight:600;cursor:pointer}.rl .ong button.on{background:var(--accent);color:var(--accent-ink)}
  .rl .ch{display:grid;grid-template-columns:118px minmax(0,1fr) auto;gap:8px;align-items:center;margin:8px 0}.rl .ch>span{font-size:14px;color:var(--muted)}.rl .ch input,.rl .ch select,.rl .ch textarea{width:100%;min-height:44px;border:1px solid var(--line);border-radius:8px;padding:8px 12px;background:var(--sunk);font-size:16px}.rl .ch textarea{resize:vertical}
  .rl .mic{width:44px;height:44px;border:1px solid var(--line);border-radius:8px;background:var(--surface);cursor:pointer}.rl .mic.on{background:var(--warn);color:#fff}
  .rl details{background:var(--surface);border:1px solid var(--line);border-radius:12px;margin:10px 0}.rl summary{padding:13px 14px;cursor:pointer;display:flex;gap:10px;align-items:baseline;list-style:none}.rl summary::-webkit-details-marker{display:none}.rl summary b{font-size:16px}.rl summary .n{margin-left:auto;font-size:13px;color:var(--muted);text-align:right}.rl summary .n.al{color:var(--warn)}.rl .dt{padding:0 14px 14px}
  .rl .ph{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;margin:10px 0}.rl .ph figure{margin:0;position:relative}.rl .ph img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;display:block;background:var(--sunk)}.rl .ph button{position:absolute;top:4px;right:4px;width:32px;height:32px;border:0;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;font-size:18px;line-height:1;cursor:pointer}
  .rl .btn{min-height:44px;height:auto;white-space:normal}.rl .lien{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr) 44px;gap:8px;margin:8px 0}.rl .lien select{min-height:44px;border:1px solid var(--line);border-radius:8px;background:var(--sunk);padding:0 8px;font-size:16px;min-width:0}
  .rl .puces{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.rl .pl{background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden}.rl .rlsvg{display:block;width:100%;max-height:66vh;touch-action:pan-y}.rl .rlsvg [data-p]{cursor:move;touch-action:none}.rl .lg{font-size:13px;color:var(--muted);margin:8px 0}.rl .lg b.m{color:#176bcb}.rl .lg b.e{color:#c2410c}.rl .avis{border:1px solid var(--accent);background:var(--accent-soft);border-radius:12px;padding:12px 14px;margin:10px 0}.rl .ligne{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}`;
  const MIC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

  /* ---------- écran ---------- */
  let VUE = 0;
  async function view(p, body, X) {
    const st = X.st, vue = ++VUE, SR = X.sansDictee ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
    const neuf = () => ({ id: uid(), format: 'terrasuite-releve-saisie', titre: p.nom || '', date: new Date().toISOString().slice(0, 10), notes: '', pieces: [], plan: null });
    let L = (await st.list()).sort((a, b) => String(b.maj || '').localeCompare(String(a.maj || ''))), r = L[0] || neuf(), ong = 'pieces', ouvert = null, sel = null, ouvSel = null, msg = '', hist = [], recu = null, arret = null;
    const actif = () => vue === VUE && body.isConnected;
    const garde = () => { hist.push(JSON.stringify(r)); if (hist.length > 12) hist.shift(); };
    const etat = (t, ko) => { const e = body.querySelector('.etat'); if (e) { e.textContent = t; e.classList.toggle('ko', !!ko); } };
    const save = async () => { r.maj = new Date().toISOString(); if (!L.some(x => x.id === r.id)) L.unshift(r); else L[L.findIndex(x => x.id === r.id)] = r; etat('Enregistrement…'); try { etat(await st.save(r) || 'Enregistré'); } catch (e) { etat('Non enregistré : ' + (e.message || e), 1); } };
    const modif = async f => { garde(); f(); draw(); await save(); };
    const ecoute = () => { if (arret) arret(); arret = null; recu = null; if (st.onPlan) { const id = r.id; arret = st.onPlan(id, J => { if (!actif()) return arret && arret(); if (r.id !== id || (r.plan && r.plan.recu === J.rev) || r.ignore === J.rev) return; recu = J; draw(); }); } };
    const ch = (id, lab, val, o = {}) => `<div class="ch"><span>${lab}</span>${o.area ? `<textarea id="${id}" rows="2" ${o.at}>${E(val)}</textarea>` : `<input id="${id}" value="${E(val)}" autocomplete="off" ${o.num ? 'inputmode="decimal" placeholder="m"' : ''} ${o.at}>`}${SR ? `<button class="mic" data-mic="${id}" aria-label="Dicter : ${E(lab)}">${MIC}</button>` : '<i></i>'}</div>`;
    const sansCote = q => !num(q.L) && !num(q.l);

    function vPieces() {
      return ch('rlT', 'Logement', r.titre, { at: 'data-r="titre"' }) + ch('rlN', 'Notes', r.notes, { area: 1, at: 'data-r="notes"' }) + (r.pieces.length ? '' : '<p class="muted">Ajoutez les pièces dans l\'ordre de la visite, en commençant par l\'entrée.</p>') +
        r.pieces.map((q, i) => `<details data-id="${E(q.id)}"${q.id === ouvert ? ' open' : ''}><summary><b>${i + 1}. ${E(q.nom || 'Pièce')}</b><span class="n${sansCote(q) ? ' al' : ''}">${sansCote(q) ? 'sans cote' : [q.L, q.l].map(v => num(v) ? fr(num(v)) : '?').join(' × ') + ' m'}<br>${q.photos.length} photo${q.photos.length > 1 ? 's' : ''}</span></summary><div class="dt">
          <div class="ph">${q.photos.map(f => `<figure><img data-ph="${E(f.id)}" alt="Photo, ${E(q.nom)}"><button data-phx="${E(f.id)}" aria-label="Supprimer la photo">×</button></figure>`).join('')}</div>
          <label class="btn pri" style="width:100%;justify-content:center;position:relative">Ajouter des photos<input type="file" accept="image/*" multiple data-add style="position:absolute;inset:0;opacity:0;width:100%"></label>
          ${ch('n' + i, 'Nom', q.nom, { at: 'data-k="nom"' })}${ch('a' + i, 'Longueur', q.L, { num: 1, at: 'data-k="L"' })}${ch('b' + i, 'Largeur', q.l, { num: 1, at: 'data-k="l"' })}${ch('h' + i, 'Hauteur', q.h, { num: 1, at: 'data-k="h"' })}
          <div class="ch"><span>Fenêtres</span><select data-k="fen" id="f${i}">${[0, 1, 2, 3, 4, 5, 6].map(n => `<option${+q.fen === n ? ' selected' : ''}>${n}</option>`).join('')}</select><i></i></div>
          ${(q.liens || []).map((k, j) => `<div class="lien"><select data-lt="${j}" aria-label="Type de liaison"><option value="porte"${k.type !== 'baie' ? ' selected' : ''}>Porte</option><option value="baie"${k.type === 'baie' ? ' selected' : ''}>Ouverture</option></select><select data-lv="${j}" aria-label="Vers"><option value="">vers…</option><option value="ext"${k.vers === 'ext' ? ' selected' : ''}>Extérieur, palier</option>${r.pieces.filter(z => z.id !== q.id).map(z => `<option value="${E(z.id)}"${z.id === k.vers ? ' selected' : ''}>${E(z.nom)}</option>`).join('')}</select><button class="mic" data-lx="${j}" aria-label="Supprimer la liaison">×</button></div>`).join('')}
          <button class="btn" data-la>+ Porte ou ouverture</button>
          ${ch('o' + i, 'Remarques', q.notes, { area: 1, at: 'data-k="notes"' })}
          <div class="ligne"><button class="btn" data-up${i ? '' : ' disabled'}>Monter</button><button class="btn danger" data-del>Supprimer la pièce</button></div></div></details>`).join('') +
        `<h3 style="margin-top:16px;font-size:15px">Ajouter une pièce</h3><div class="puces">${NOMS.map(n => `<button class="btn" data-np="${n}">${n}</button>`).join('')}<button class="btn" data-np="Pièce">Autre</button></div>`;
    }
    function vPlan() {
      const pl = r.plan, s = pl && pl.pieces.find(q => q.id === sel), b = s && bb(s.pts), nsc = r.pieces.filter(sansCote).length;
      return (recu ? `<div class="avis"><b>Plan de Claude reçu.</b> ${E(recu.notes || '')}<div class="ligne"><button class="btn pri" id="rlUse">Utiliser ce plan</button><button class="btn" id="rlIgn">Ignorer</button></div></div>` : '') +
        (pl ? `<div class="pl">${svg(pl, sel)}</div><p class="lg"><b class="m">Bleu</b> : mesuré. <b class="e">Orange ≈</b> : estimé. Total ${fr(pl.pieces.reduce((t, q) => t + aire(q.pts), 0), 1)} m². Glissez une pièce pour la déplacer, touchez-la pour la corriger.</p>${pl.notes ? `<p class="lg">${E(pl.notes)}</p>` : ''}
          ${s ? `<div class="card"><b>${E(s.nom)}</b><div class="ch"><span>↔ Horizontal</span><input id="rlW" inputmode="decimal" value="${fr(b[2] - b[0])}"><i></i></div><div class="ch"><span>↕ Vertical</span><input id="rlH" inputmode="decimal" value="${fr(b[3] - b[1])}"><i></i></div><div class="ligne"><button class="btn" id="rlRot">Pivoter de 90°</button><button class="btn" id="rlDel">Retirer du plan</button></div>
            ${pl.ouvertures.filter(o => o.piece === s.id).map(o => `<div class="lien" data-o="${E(o.id)}"><select data-ot aria-label="Type d'ouverture">${[['porte', 'Porte'], ['baie', 'Ouverture'], ['fenetre', 'Fenêtre'], ['porte-fenetre', 'Porte-fenêtre']].map(t => `<option value="${t[0]}"${t[0] === o.type ? ' selected' : ''}>${t[1]}</option>`).join('')}</select><span style="display:flex;gap:6px"><button class="mic" data-om="-1" aria-label="Décaler en arrière">◀</button><button class="mic" data-om="1" aria-label="Décaler en avant">▶</button><button class="mic" data-on aria-label="Changer de mur">↻</button></span><button class="mic" data-ox aria-label="Supprimer l'ouverture">×</button></div>`).join('')}
            <button class="btn" id="rlOa">+ Ouverture dans cette pièce</button></div>` : ''}` : '<p class="muted">Aucun plan pour le moment.</p>') +
        (nsc ? `<p class="lg" style="color:var(--warn)">${nsc} pièce${nsc > 1 ? 's' : ''} sans aucune cote : ${E(r.pieces.filter(sansCote).map(q => q.nom).join(', '))}.</p>` : '') +
        `<div class="ligne"><button class="btn${pl ? '' : ' pri'}" id="rlEb"${r.pieces.length ? '' : ' disabled'}>${pl ? 'Refaire l\'ébauche' : 'Ébauche automatique'}</button>${pl ? '<button class="btn" id="rlPdf">PDF à l\'échelle</button><button class="btn" id="rlDxf">DXF</button>' : ''}</div>
        <div class="card"><b>Plan d'après les photos</b><p class="muted" style="margin:4px 0 10px">${X.aideClaude || 'Exportez le dossier, déposez-le dans une conversation avec Claude, puis importez le plan rendu.'}</p><div class="ligne" style="margin:0"><button class="btn" id="rlZip"${r.pieces.length ? '' : ' disabled'}>Dossier complet (.zip)</button><button class="btn" id="rlImp">Importer un fichier</button></div></div>`;
    }
    function draw() {
      if (!actif()) return; const y = body.scrollTop;
      body.innerHTML = `<style>${CSS}</style><div class="wrap rl"><div class="tete"><h2 style="margin:0">Relevé de l'existant</h2><span class="etat" aria-live="polite">${st.etat ? E(st.etat()) : ''}</span></div>
        <div class="ligne" style="margin:0">${L.length > 1 ? `<select id="rlS" class="btn" aria-label="Relevé">${L.map(x => `<option value="${E(x.id)}"${x.id === r.id ? ' selected' : ''}>${E(x.titre || 'Sans nom')} · ${E(String(x.date || '').split('-').reverse().join('/'))}</option>`).join('')}</select>` : ''}<button class="btn" id="rlNew">Nouveau</button><button class="btn" id="rlUndo"${hist.length ? '' : ' disabled'}>Annuler</button></div>
        <div class="ong"><button data-g="pieces" class="${ong === 'pieces' ? 'on' : ''}">Pièces (${r.pieces.length})</button><button data-g="plan" class="${ong === 'plan' ? 'on' : ''}">Plan${recu ? ' ●' : ''}</button></div>
        ${msg ? `<p class="lg" role="status" style="color:var(--warn)">${E(msg)}</p>` : ''}${ong === 'pieces' ? vPieces() : vPlan()}</div>`; msg = ''; body.scrollTop = y; brancher();
    }
    const fichier = async (n, b) => { try { const m = await st.file(n, b); if (m) { msg = m; draw(); } } catch (e) { msg = e && e.code === 'declined' ? 'Enregistrement du fichier annulé.' : 'Fichier non enregistré : ' + ((e && e.message) || e); draw(); } };
    function brancher() {
      const $ = s => body.querySelector(s), $$ = s => body.querySelectorAll(s), on = (s, f) => { const e = $(s); if (e) e.onclick = f; };
      $$('[data-g]').forEach(b => b.onclick = () => { ong = b.dataset.g; draw(); });
      on('#rlNew', () => { hist = []; r = neuf(); if (L.length) r.titre = ''; ong = 'pieces'; sel = ouvert = null; ecoute(); draw(); });
      on('#rlUndo', async () => { const j = hist.pop(); if (!j) return; r = JSON.parse(j); draw(); await save(); });
      const S = $('#rlS'); if (S) S.onchange = () => { r = L.find(x => x.id === S.value); hist = []; sel = ouvert = null; ecoute(); draw(); };
      $$('[data-r]').forEach(e => e.onchange = async () => { garde(); r[e.dataset.r] = e.value.trim(); $('#rlUndo').disabled = false; await save(); });
      $$('[data-np]').forEach(b => b.onclick = () => modif(() => { let n = b.dataset.np; const k = r.pieces.filter(q => q.nom === n || q.nom.startsWith(n + ' ')).length; if (k) n += ' ' + (k + 1); const q = { id: uid(), nom: n, L: '', l: '', h: '', fen: 0, notes: '', photos: [], liens: r.pieces.length ? [] : [{ type: 'porte', vers: 'ext' }] }; r.pieces.push(q); ouvert = q.id; }));
      $$('details[data-id]').forEach(d => { const q = r.pieces.find(x => x.id === d.dataset.id), i = r.pieces.indexOf(q), D = s => d.querySelectorAll(s);
        d.ontoggle = () => { if (d.open) { ouvert = q.id; photos(d); } else if (ouvert === q.id) ouvert = null; }; if (d.open) photos(d);
        D('[data-k]').forEach(e => e.onchange = async () => { garde(); const k = e.dataset.k; q[k] = k === 'fen' ? +e.value : e.value.trim(); $('#rlUndo').disabled = false; const s = d.querySelector('summary'); s.querySelector('b').textContent = `${i + 1}. ${q.nom}`; const n = s.querySelector('.n'); n.classList.toggle('al', sansCote(q)); n.firstChild.textContent = sansCote(q) ? 'sans cote' : [q.L, q.l].map(v => num(v) ? fr(num(v)) : '?').join(' × ') + ' m'; await save(); });
        D('[data-add]').forEach(e => e.onchange = async () => { const fs = [...e.files]; if (!fs.length) return; garde(); let n = 0; for (const f of fs) { etat(`Photo ${++n} sur ${fs.length}…`); try { const b = await reduit(f), id = uid(); await st.putPhoto(id, b); q.photos.push({ id }); } catch (x) { msg = 'Photo non enregistrée : ' + (x.message || x); } } draw(); await save(); });
        D('[data-phx]').forEach(b => b.onclick = () => modif(() => { q.photos = q.photos.filter(f => f.id !== b.dataset.phx); }));
        D('[data-la]').forEach(b => b.onclick = () => modif(() => { (q.liens = q.liens || []).push({ type: 'porte', vers: i ? r.pieces[i - 1].id : '' }); }));
        D('[data-lt]').forEach(e => e.onchange = async () => { garde(); q.liens[+e.dataset.lt].type = e.value; await save(); }); D('[data-lv]').forEach(e => e.onchange = async () => { garde(); q.liens[+e.dataset.lv].vers = e.value; await save(); });
        D('[data-lx]').forEach(b => b.onclick = () => modif(() => q.liens.splice(+b.dataset.lx, 1)));
        D('[data-up]').forEach(b => b.onclick = () => modif(() => r.pieces.splice(i - 1, 0, r.pieces.splice(i, 1)[0])));
        D('[data-del]').forEach(b => b.onclick = () => { msg = `${q.nom} supprimée. « Annuler » la rétablit.`; modif(() => { r.pieces.splice(i, 1); r.pieces.forEach(z => { z.liens = (z.liens || []).filter(k => k.vers !== q.id); }); }); }); });
      $$('[data-mic]').forEach(b => b.onclick = () => dicter(b, $('#' + b.dataset.mic)));
      /* plan */
      on('#rlEb', () => modif(() => { r.plan = ebauche(r); sel = null; }));
      on('#rlUse', () => { try { const P = lirePlan(recu, r); P.recu = recu.rev; modif(() => { r.plan = P; recu = null; sel = null; }); } catch (e) { msg = 'Plan refusé : ' + e.message; draw(); } }); on('#rlIgn', () => { r.ignore = recu.rev; recu = null; draw(); save(); });
      const sous = () => [p.adresse, p.cp, p.ville].filter(Boolean).join(' ') + (p.ville || p.adresse ? ', ' : '') + 'relevé du ' + String(r.date).split('-').reverse().join('/');
      on('#rlPdf', () => fichier(nomF(r.titre) + '-plan.pdf', pdf(r.plan, r.titre || 'Relevé', sous()))); on('#rlDxf', () => fichier(nomF(r.titre) + '-plan.dxf', dxf(r.plan)));
      on('#rlZip', async () => { etat('Préparation du dossier…'); const fs = [['DEMANDE.txt', demande(r)]], J = clone(r); let manq = 0; for (const [i, q] of r.pieces.entries()) for (const [j, f] of q.photos.entries()) { const b = await st.blob(f.id); if (!b) { manq++; continue; } const n = `photos/${String(i + 1).padStart(2, '0')}-${nomF(q.nom)}-${j + 1}.jpg`; J.pieces[i].photos[j].fichier = n; fs.push([n, b]); } fs.push(['releve.json', JSON.stringify(J, null, 1)]); if (manq) msg = `${manq} photo(s) indisponible(s) hors réseau, absente(s) du dossier.`; await fichier(nomF(r.titre) + '-releve.zip', await zip(fs)); etat('Dossier prêt'); });
      on('#rlImp', () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const J = JSON.parse(await i.files[0].text()); if (J.format === 'terrasuite-releve-saisie' && Array.isArray(J.pieces)) { garde(); J.pieces.forEach(q => { q.photos = q.photos || []; q.liens = q.liens || []; }); r = J; ecoute(); draw(); await save(); } else { const P = lirePlan(J, r); await modif(() => { r.plan = P; sel = null; }); } } catch (x) { msg = 'Import impossible : ' + (x.message || x); draw(); } }; i.click(); });
      const s = r.plan && r.plan.pieces.find(q => q.id === sel);
      if (s && ong === 'plan') { const b = bb(s.pts), O = r.plan.ouvertures;
        const dim = (k, v) => { const n = num(v); if (!n || n > 100) { msg = 'Cote illisible.'; return draw(); } const d = b[k + 2] - b[k]; modif(() => { s.pts = s.pts.map(t => { const u = t.slice(); u[k] = r3(b[k] + (t[k] - b[k]) * n / d); return u; }); s.src[k ? 'l' : 'L'] = 'mesuree'; }); };
        if ($('#rlW')) { $('#rlW').onchange = e => dim(0, e.target.value); $('#rlH').onchange = e => dim(1, e.target.value); }
        on('#rlRot', () => modif(() => { s.pts = s.pts.map(t => [r3(b[0] + b[3] - t[1]), r3(b[1] + t[0] - b[0])]); s.src = { L: s.src.l, l: s.src.L }; })); on('#rlDel', () => modif(() => { r.plan.pieces = r.plan.pieces.filter(q => q !== s); r.plan.ouvertures = O.filter(o => o.piece !== s.id); if (!r.plan.pieces.length) r.plan = null; sel = null; }));
        on('#rlOa', () => modif(() => O.push({ id: uid(), piece: s.id, mur: 0, pos: .3, larg: .8, type: 'porte', src: 'estimee' })));
        $$('[data-o]').forEach(d => { const o = O.find(x => x.id === d.dataset.o), g = segOuv(r.plan, o); d.querySelector('[data-ot]').onchange = e => modif(() => { o.type = e.target.value; o.larg = { porte: .8, baie: 1.4, fenetre: 1.2, 'porte-fenetre': 1.4 }[o.type]; });
          d.querySelectorAll('[data-om]').forEach(z => z.onclick = () => modif(() => { o.pos = r3(Math.max(0, Math.min((g ? g.L : 9) - o.larg, (o.pos || 0) + .1 * z.dataset.om))); })); d.querySelector('[data-on]').onclick = () => modif(() => { o.mur = (o.mur + 1) % s.pts.length; o.pos = .3; }); d.querySelector('[data-ox]').onclick = () => modif(() => { r.plan.ouvertures = O.filter(x => x !== o); }); }); }
      const sv = $('.rlsvg'); if (sv) glisser(sv);
    }
    /* déplacement d'une pièce, calée contre ses voisines (cloison de 0,10 m) ou alignée sur elles */
    function glisser(sv) {
      sv.onpointerdown = e => { const g = e.target.closest('[data-p]'); if (!g) { if (sel) { sel = null; draw(); } return; } e.preventDefault(); const P = r.plan.pieces.find(q => q.id === g.dataset.p), m = sv.getScreenCTM().inverse(), pt = v => new DOMPoint(v.clientX, v.clientY).matrixTransform(m), a = pt(e), dep = clone(P.pts), avant = JSON.stringify(r), vb = sv.getAttribute('viewBox'); let bouge = false;
        try { sv.setPointerCapture(e.pointerId); } catch (x) {}
        sv.onpointermove = v => { const q = pt(v); let dx = q.x - a.x, dy = q.y - a.y; if (!bouge && Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) < 6) return; bouge = true; const b = bb(dep);
          for (const k of [0, 1]) { const d = k ? dy : dx; let best = .15, c = d; for (const z of r.plan.pieces) if (z !== P) { const h = bb(z.pts); for (const t of [h[k + 2] + .1 - b[k], h[k] - .1 - b[k + 2], h[k] - b[k], h[k + 2] - b[k + 2]]) if (Math.abs(t - d) < best) { best = Math.abs(t - d); c = t; } } if (k) dy = c; else dx = c; }
          P.pts = dep.map(t => [r3(t[0] + dx), r3(t[1] + dy)]); const n = document.createElement('div'); n.innerHTML = svg(r.plan, P.id); sv.innerHTML = n.firstElementChild.innerHTML; sv.setAttribute('viewBox', vb); };
        const fin = () => { sv.onpointermove = sv.onpointerup = sv.onpointercancel = null; sel = P.id; if (bouge) { hist.push(avant); if (hist.length > 12) hist.shift(); } draw(); if (bouge) save(); }; sv.onpointerup = fin; sv.onpointercancel = fin; };
    }
    async function photos(d) { for (const im of d.querySelectorAll('img[data-ph]:not([src])')) { const u = await st.url(im.dataset.ph); if (u) im.src = u; } }
    let rec = null; function dicter(b, el) { if (rec) { rec.stop(); return; } rec = new SR(); rec.lang = 'fr-FR'; rec.onresult = e => { const t = [...e.results].map(x => x[0].transcript).join(' ').trim(), n = el.inputMode === 'decimal'; el.value = n ? t.replace(/\s*(mètres?|m|virgule)\s*/gi, ',').replace(/[^\d,.]/g, '').replace(/,$/, '') : el.tagName === 'TEXTAREA' && el.value ? el.value + ' ' + t : t; el.dispatchEvent(new Event('change')); }; rec.onerror = e => etat(e.error === 'not-allowed' ? 'Micro refusé' : 'Dictée interrompue', 1); rec.onend = () => { rec = null; b.classList.remove('on'); }; b.classList.add('on'); rec.start(); }
    if (!r.maj && !L.length) ong = 'pieces'; ecoute(); draw();
    if (st.onEtat) st.onEtat(t => { if (actif()) etat(t); });
  }

  /* stockage dans la base TerraSuite : fiche synchronisée, photos dans « blobs » comme celles de TerraChantier */
  const stSuite = (SD, pid) => ({ list: () => SD.list('releve', pid), async save(r) { await SD.put('releve', pid, r); return 'Enregistré'; }, putPhoto: (id, b) => DB.putBlob(b, id), url: id => BlobURL(id), async blob(id) { return await DB.getBlob(id) || (typeof Sync !== 'undefined' ? Sync.fetchBlob(id) : null); },
    file(n, b) { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); } });
  return { view, stSuite, ebauche, lirePlan, svg, pdf, dxf, zip, demande, aire };
})();
