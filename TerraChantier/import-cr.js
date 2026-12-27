/* TerraChantier : reprise d'un compte-rendu existant, Word (.docx ou .doc), PDF (y compris scanné) ou photo.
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

  /* ---- Word 97-2003 (.doc) : fichier composé (CFB), texte reconstitué par la table des morceaux (CLX),
     paragraphes, cellules et fins de ligne de tableau repérés par les propriétés de paragraphe (PAPX) ---- */
  function cfb(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf), FIN = 0xfffffffa;
    if (v.getUint32(0, true) !== 0xe011cfd0 || v.getUint32(4, true) !== 0xe11ab1a1) throw new Error('fichier Word (.doc) illisible');
    const ss = 1 << v.getUint16(30, true), ms = 1 << v.getUint16(32, true), nFat = v.getUint32(44, true), cut = v.getUint32(56, true), q = ss / 4, off = s => (s + 1) * ss;
    const u32 = (o, i) => o + 4 * i + 4 <= buf.byteLength ? v.getUint32(o + 4 * i, true) : FIN;
    const fs = []; for (let i = 0; i < 109 && fs.length < nFat; i++) fs.push(v.getUint32(76 + 4 * i, true));
    for (let d = v.getUint32(68, true), g = 0; fs.length < nFat && d < FIN && g++ < 1e4; d = u32(off(d), q - 1)) for (let i = 0; i < q - 1 && fs.length < nFat; i++) fs.push(u32(off(d), i));
    const table = S => { const t = new Uint32Array(S.length * q); S.forEach((s, k) => { for (let i = 0; i < q; i++) t[k * q + i] = u32(off(s), i); }); return t; }, fat = table(fs);
    const chaine = (s, t) => { const o = []; for (let g = 0; s < FIN && s < t.length && g++ < t.length;) { o.push(s); s = t[s]; } return o; };
    const lire = (s, n, t, taille, base) => { const o = new Uint8Array(n); let p = 0; for (const x of chaine(s, t)) { const k = Math.min(taille, n - p); if (k <= 0) break; o.set(base.subarray(...(taille === ss ? [off(x), off(x) + k] : [x * ms, x * ms + k])), p); p += k; } return o; };
    const dir = lire(v.getUint32(48, true), chaine(v.getUint32(48, true), fat).length * ss, fat, ss, u8), dv = new DataView(dir.buffer), E = [];
    for (let p = 0; p + 128 <= dir.length; p += 128) { const nl = Math.min(64, dv.getUint16(p + 64, true)); let nom = ''; for (let k = 0; k + 2 < nl; k += 2) nom += String.fromCharCode(dv.getUint16(p + k, true)); E.push({ nom, type: dir[p + 66], s: dv.getUint32(p + 116, true), n: dv.getUint32(p + 120, true) }); }
    const mini = E[0] ? lire(E[0].s, E[0].n, fat, ss, u8) : new Uint8Array(0), mf = v.getUint32(60, true), minifat = mf < FIN ? table(chaine(mf, fat)) : new Uint32Array(0);
    return nom => { const e = E.find(x => x.type === 2 && x.nom === nom); return !e ? null : e.n >= cut ? lire(e.s, e.n, fat, ss, u8) : lire(e.s, e.n, minifat, ms, mini); };
  }
  async function lireDoc(buf) {
    const get = cfb(buf), W = get('WordDocument'), ko = 'fichier Word (.doc) illisible : ouvrez-le dans Word, puis Enregistrer sous > .docx';
    if (!W || W.length < 512) throw new Error(ko);
    const f = new DataView(W.buffer, W.byteOffset, W.byteLength); if (f.getUint16(0, true) !== 0xa5ec) throw new Error(ko);
    const fl = f.getUint16(10, true); if (fl & 0x0100) throw new Error('document Word protégé par un mot de passe : retirez la protection, puis réessayez');
    const T = get(fl & 0x0200 ? '1Table' : '0Table'); if (!T) throw new Error(ko);
    const t = new DataView(T.buffer, T.byteOffset, T.byteLength), lw = 34 + 2 * f.getUint16(32, true) + 2, rg = lw + 4 * f.getUint16(lw - 2, true) + 2;
    const ccp = f.getInt32(lw + 12, true), fcl = i => [f.getUint32(rg + 8 * i, true), f.getUint32(rg + 8 * i + 4, true)];
    /* propriétés de paragraphe : dans le tableau, fin de ligne de tableau, style (titres 1 à 9) */
    const runs = []; try { const [fb, lb] = fcl(13), nb = (lb - 4) / 8;
      for (let i = 0; i < nb; i++) { const pn = t.getUint32(fb + 4 * (nb + 1) + 4 * i, true) & 0x3fffff, o = pn * 512; if (o + 512 > W.length) continue; const cr = W[o + 511];
        for (let k = 0; k < cr; k++) { const fc0 = f.getUint32(o + 4 * k, true), fc1 = f.getUint32(o + 4 * k + 4, true), bo = W[o + 4 * (cr + 1) + 13 * k] * 2, P = { fc0, fc1, inT: false, ttp: false, istd: 0 };
          if (bo) { let cb = W[o + bo], p = o + bo + 1; if (!cb) { cb = W[p] * 2; p++; } else cb = cb * 2 - 1; const fin = Math.min(p + cb, o + 511); P.istd = f.getUint16(p, true); p += 2;
            while (p + 2 <= fin) { const op = f.getUint16(p, true), sp = op >> 13; p += 2; let n = [1, 1, 2, 4, 2, 2, 0, 3][sp];
              if (sp === 6) { if (op === 0xd608) { n = f.getUint16(p, true) + 1; } else { n = W[p] + 1; if (op === 0xc615 && W[p] === 255) break; } }
              if (op === 0x2416) P.inT = !!W[p]; else if (op === 0x2417) P.ttp = !!W[p]; p += n; } }
          runs.push(P); } } } catch (e) { runs.length = 0; }
    runs.sort((a, b) => a.fc0 - b.fc0);
    const prop = fc => { let a = 0, b = runs.length - 1; while (a <= b) { const m = (a + b) >> 1, r = runs[m]; if (fc < r.fc0) b = m - 1; else if (fc >= r.fc1) a = m + 1; else return r; } return null; };
    /* texte : morceaux 8 bits (cp1252) ou 16 bits ; code des champs écarté, résultat gardé */
    const [fx, lx] = fcl(33); let p = fx; while (p < fx + lx && T[p] === 1) p += 3 + t.getUint16(p + 1, true); if (T[p] !== 2) throw new Error(ko);
    const lcb = t.getUint32(p + 1, true), q = p + 5, n = (lcb - 4) / 12, d8 = new TextDecoder('windows-1252'), d16 = new TextDecoder('utf-16le'), PAR = []; let cur = '', champ = [];
    for (let i = 0; i < n; i++) { const cp0 = t.getUint32(q + 4 * i, true), cp1 = t.getUint32(q + 4 * i + 4, true); if (cp0 >= ccp) break; const m = Math.min(cp1, ccp) - cp0, fr = t.getUint32(q + 4 * (n + 1) + 8 * i + 2, true), c8 = !!(fr & 0x40000000), fc = c8 ? (fr & 0x3fffffff) / 2 : fr;
      const s = c8 ? d8.decode(W.subarray(fc, fc + m)) : d16.decode(W.subarray(fc, fc + 2 * m));
      for (let j = 0; j < s.length; j++) { const ch = s[j], c = ch.charCodeAt(0);
        if (c === 0x13) { champ.push(1); continue; } if (c === 0x14) { if (champ.length) champ[champ.length - 1] = 2; continue; } if (c === 0x15) { champ.pop(); continue; } if (champ.includes(1)) continue;
        if (c === 13 || c === 7 || c === 12) { const r = prop(fc + (c8 ? j : 2 * j)) || {}; PAR.push({ t: cur, cel: c === 7, inT: !!r.inT || c === 7, ttp: !!r.ttp, titre: r.istd >= 1 && r.istd <= 9 }); cur = ''; }
        else if (c === 11) cur += '\n'; else if (c === 0x1e) cur += '-'; else if (c >= 32 || c === 9) cur += ch; } }
    if (cur) PAR.push({ t: cur, inT: false });
    const B = [], txt = s => s.split('\n').map(net).filter(Boolean).join('\n'); let C = [], cel = [];
    const ligne = () => { if (cel.length) { C.push(cel.join('\n')); cel = []; } if (C.length === 1) C[0].split('\n').filter(Boolean).forEach(x => B.push({ k: 'p', t: x, doc: true })); else if (C.some(Boolean)) B.push({ k: 'r', c: C, t: C.filter(Boolean).join(' | '), doc: true }); C = []; };
    for (const x of PAR) { const s = txt(x.t);
      if (x.ttp) { ligne(); continue; }
      if (x.inT && runs.length) { if (s) cel.push(s); if (x.cel) { C.push(cel.join('\n')); cel = []; } continue; }
      if (C.length || cel.length) ligne(); if (s) B.push({ k: 'p', t: s, titre: !!x.titre, doc: true }); }
    ligne();
    if (!B.length) throw new Error(ko); return B;
  }

  /* ---- PDF : lignes reconstituées par position, cellules séparées par les blancs larges, en-têtes et pieds de page répétés écartés ;
     PDF scanné ou photo : texte reconnu (OCR, tesseract.js chargé à la demande depuis vendor/ocr, sans envoi) ---- */
  function lignes(items, H) { /* items : { x, y (depuis le bas), h, w, s, mot : mot entier reconnu, toujours séparé du précédent } */
    const rows = [];
    for (const it of items) { let r = rows.find(q => Math.abs(q.y - it.y) < Math.max(2, it.h * .35)); if (!r) rows.push(r = { y: it.y, h: it.h, it: [] }); r.h = Math.max(r.h, it.h); r.it.push(it); }
    rows.sort((a, b) => b.y - a.y);
    return rows.map(r => { r.it.sort((a, b) => a.x - b.x); const C = []; let cur = null; for (const t of r.it) { const gap = cur ? t.x - cur.fin : 0; if (!cur || gap > r.h * 1.6) C.push(cur = { x: t.x, s: t.s, fin: t.x + t.w }); else { cur.s += ((t.mot || gap > r.h * .18) && !/\s$/.test(cur.s) ? ' ' : '') + t.s; cur.fin = t.x + t.w; } }
      return { y: r.y, h: r.h, bord: r.y > H * .9 || r.y < H * .1, c: C.map(c => ({ x: c.x, f: c.fin, s: net(c.s) })).filter(c => c.s) }; }).filter(r => r.c.length);
  }
  function blocs(P) {
    const cle = r => r.c.map(c => c.s).join(' ').replace(/\d+/g, '#'), nb = new Map(); P.forEach(L => new Set(L.filter(r => r.bord).map(cle)).forEach(k => nb.set(k, (nb.get(k) || 0) + 1)));
    const B = []; B.n = 0;
    P.forEach((L, p) => { let av = null; const T = L.flatMap(r => r.c), marge = c => Math.max(...T.filter(o => Math.abs(o.x - c.x) < 5).map(o => o.f)); /* droite atteinte par les lignes de même départ : largeur de la colonne */ for (const r of L) { const t = r.c.map(c => c.s).join(' '); B.n += t.length;
      if (r.bord && ((P.length > 1 && nb.get(cle(r)) > P.length / 2 && p > 0) || /^(page\s*)?\d+\s*(\/|sur)?\s*\d*$/i.test(t))) continue;
      const lib = av ? av.y - r.y : 99; B.push({ k: r.c.length > 1 ? 'r' : 'p', c: r.c.map(c => c.s), x: r.c.map(c => c.x), f: r.c.map(c => c.f), m: r.c.map(marge), t, h: r.h, pdf: true, suite: av && lib < Math.max(r.h, av.h) * 1.45 && lib > 0 }); av = r; } });
    return B;
  }
  const charge = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('module de lecture des documents scannés indisponible (hors réseau ?)')); document.head.appendChild(s); });
  /* page scannée ou photographiée : éclairage égalisé (fond ramené au blanc), puis page redressée ; l'image est modifiée sur place */
  function redresse(cv) {
    const W = cv.width, Hh = cv.height, cx = cv.getContext('2d', { willReadFrequently: true }), im = cx.getImageData(0, 0, W, Hh), d = im.data, N = W * Hh, g = new Uint8Array(N), q = Math.max(16, Math.round(W / 60)), w2 = Math.ceil(W / q), h2 = Math.ceil(Hh / q), t = new Float32Array(w2 * h2), fd = new Float32Array(w2 * h2);
    for (let i = 0, j = 0; i < N; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    const hi = new Uint32Array(256);
    for (let v = 0; v < h2; v++) for (let u = 0; u < w2; u++) { hi.fill(0); let n = 0; for (let y = v * q; y < Math.min(Hh, v * q + q); y += 2) for (let x = u * q; x < Math.min(W, u * q + q); x += 2) { hi[g[y * W + x]]++; n++; } let c = 0, z = 255; while (z > 0 && (c += hi[z]) < n * .2) z--; t[v * w2 + u] = z; }
    for (let v = 0; v < h2; v++) for (let u = 0; u < w2; u++) { let m = 40; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const y = v + b, x = u + a; if (y >= 0 && x >= 0 && y < h2 && x < w2) m = Math.max(m, t[y * w2 + x]); } fd[v * w2 + u] = m; }
    for (let y = 0; y < Hh; y++) { const fy = Math.min(h2 - 1, Math.max(0, y / q - .5)), v = Math.min(h2 - 1, fy | 0), v1 = Math.min(h2 - 1, v + 1), b = fy - v; for (let x = 0; x < W; x++) { const fx = Math.min(w2 - 1, Math.max(0, x / q - .5)), u = fx | 0, u1 = Math.min(w2 - 1, u + 1), a = fx - u;
      const f = (fd[v * w2 + u] * (1 - a) + fd[v * w2 + u1] * a) * (1 - b) + (fd[v1 * w2 + u] * (1 - a) + fd[v1 * w2 + u1] * a) * b, i = y * W + x, r = Math.min(1, g[i] / (f * .94)); d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = g[i] = Math.round(255 * r); d[4 * i + 3] = 255; } }
    cx.putImageData(im, 0, 0);
    /* inclinaison : angle pour lequel les lignes de texte se détachent le mieux (variations de l'encre d'une rangée à la suivante) */
    const pas = Math.max(1, Math.round(W / 900)), X = [], Y = []; for (let y = 0; y < Hh; y += pas) for (let x = 0; x < W; x += pas) if (g[y * W + x] < 150) { X.push(x / pas); Y.push(y / pas); }
    if (X.length < 200) return; const nb = Math.ceil(Hh / pas) + 200, L = new Float32Array(nb);
    const note = a => { L.fill(0); const p = Math.tan(a * Math.PI / 180); for (let i = 0; i < X.length; i++) { const z = Math.round(Y[i] - p * X[i]) + 100; if (z >= 0 && z < nb) L[z]++; } let s = 0; for (let i = 1; i < nb; i++) { const e = L[i] - L[i - 1]; s += e * e; } return s; };
    let A = 0, m = note(0); for (let a = -5; a <= 5; a += .25) { const n = note(a); if (n > m) { m = n; A = a; } } for (let a = A - .2; a <= A + .2; a += .05) { const n = note(a); if (n > m) { m = n; A = a; } }
    if (Math.abs(A) < .08) return; const c2 = document.createElement('canvas'); c2.width = W; c2.height = Hh; c2.getContext('2d').drawImage(cv, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, Hh); cx.save(); cx.imageSmoothingQuality = 'high'; cx.translate(W / 2, Hh / 2); cx.rotate(-A * Math.PI / 180); cx.drawImage(c2, -W / 2, -Hh / 2); cx.restore();
  }
  /* filets de tableau effacés avant la lecture (longs traits fins, horizontaux ou verticaux) ; renvoie le test « ce point est-il encré ? » */
  function sansFilets(cv, k) {
    const W = cv.width, Hh = cv.height, cx = cv.getContext('2d', { willReadFrequently: true }), im = cx.getImageData(0, 0, W, Hh), d = im.data, N = W * Hh, g = new Uint8Array(N), n = new Uint8Array(N), q = 32, w2 = Math.ceil(W / q), h2 = Math.ceil(Hh / q), fd = new Uint8Array(w2 * h2);
    for (let i = 0, j = 0; i < N; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    /* fond local : ton clair de chaque carreau (ombre ou éclairage inégal d'une photo) */
    for (let v = 0; v < h2; v++) for (let u = 0; u < w2; u++) { let m = 0; for (let y = v * q; y < Math.min(Hh, v * q + q); y += 2) for (let x = u * q; x < Math.min(W, u * q + q); x += 2) if (g[y * W + x] > m) m = g[y * W + x]; fd[v * w2 + u] = m; }
    const fond = (x, y) => fd[(y >> 5) * w2 + (x >> 5)];
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (g[y * W + x] < fond(x, y) * .72) n[y * W + x] = 1;
    const ep = Math.max(3, Math.round(2.6 * k)), eff = new Uint8Array(N);
    const passe = (A, B, pa, pb, L, bit) => { for (let a = 0; a < A; a++) for (let b = 0; b < B;) { if (!n[a * pa + b * pb]) { b++; continue; } let e = b; while (e < B && n[a * pa + e * pb]) e++;
      if (e - b >= L) for (let c = b; c < e; c++) { const i = a * pa + c * pb; let t = 1; for (let z = 1; z <= ep && a - z >= 0 && n[i - z * pa]; z++) t++; for (let z = 1; z <= ep && a + z < A && n[i + z * pa]; z++) t++; if (t <= ep) eff[i] |= bit; } b = e; } };
    passe(Hh, W, W, 1, Math.round(26 * k), 1); passe(W, Hh, 1, W, Math.round(17 * k), 2);
    const r = Math.max(2, Math.round(.8 * k)); /* bords flous du trait compris */
    let nb = 0; for (let y = r; y < Hh - r; y++) for (let x = r; x < W - r; x++) { const i = y * W + x; if (!eff[i]) continue; nb++; const f = fond(x, y); for (const pas of [eff[i] & 1 && W, eff[i] & 2 && 1]) if (pas) for (let o = -r; o <= r; o++) { const z = i + o * pas; n[z] = 0; d[4 * z] = d[4 * z + 1] = d[4 * z + 2] = f; } }
    if (nb) cx.putImageData(im, 0, 0);
    return { W, H: Hh, n };
  }
  /* cases cochées que la lecture a manquées ou mal lues : sous les titres Présent, Absent, Excusé, Retard, la seule case encrée de la ligne reçoit un X */
  function croix(it, E, pente, k, H, M) {
    const T = it.filter(t => /^(present|absent|excuse|retard)e?s?$/.test(norm(t.s))), tetes = []; for (const t of T) { let r = tetes.find(q => Math.abs(q.y - t.y) < M); if (!r) tetes.push(r = { y: t.y, c: [] }); r.c.push(t); }
    const bons = tetes.filter(r => r.c.length > 1).sort((a, b) => b.y - a.y);
    bons.forEach((r, z) => { const x0 = Math.min(...r.c.map(c => c.x)), bas = bons[z + 1] ? bons[z + 1].y : -1, Y = [];
      for (const t of it) if (t.x + t.w < x0 && t.y < r.y - M * .8 && t.y > bas && !Y.some(y => Math.abs(y - t.y) < M * .6)) Y.push(t.y); Y.sort((a, b) => b - a);
      let av = r.y; for (const y of Y) { if (av - y > M * 7) break; av = y; /* fin du tableau : grand blanc */
        const pleines = r.c.filter(c => { let a = 1e9, b = -1, h = 1e9, l = -1, n = 0; for (let px = Math.max(0, Math.round((c.x - M * .6) * k)); px < Math.min(E.W, (c.x + c.w + M * .6) * k); px++) { const yb = (H - y) * k + pente * px; for (let py = Math.max(0, Math.round(yb - M * 1.15 * k)); py < Math.min(E.H, yb + M * .2 * k); py++) if (E.n[py * E.W + px]) { n++; if (px < a) a = px; if (px > b) b = px; if (py < h) h = py; if (py > l) l = py; } }
          return n > .06 * M * M * k * k && b - a > M * .4 * k && b - a < M * 2.2 * k && l - h > M * .4 * k; });
        if (pleines.length !== 1) continue; const c = pleines[0], dans = it.filter(t => Math.abs(t.y - y) < M * .6 && t.x < c.x + c.w + M * .6 && t.x + t.w > c.x - M * .6);
        if (dans.some(t => t.s.length > 2 || /^[paer]$/i.test(t.s))) continue; dans.forEach(t => it.splice(it.indexOf(t), 1)); it.push({ x: c.x, w: M * .7, y, h: M * 1.2, s: 'X', mot: true }); } });
  }
  async function ocr(pages, info) { /* pages : fonctions qui rendent un canvas ; renvoie les lignes de chaque page */
    if (!window.Tesseract) await charge('vendor/ocr/tesseract.min.js');
    const abs = u => new URL('vendor/ocr/' + u, location.href).href;
    const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
    const w = await Tesseract.createWorker('fra', 1, { workerPath: abs('worker.min.js'), corePath: abs(simd ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'), langPath: abs('').replace(/\/$/, ''), workerBlobURL: false });
    const P = [];
    try { await w.setParameters({ preserve_interword_spaces: '1', tessedit_pageseg_mode: '4' });
      for (let i = 0; i < pages.length; i++) { info(i + 1, pages.length); const { cv, k, H } = await pages[i](); redresse(cv); const encre = sansFilets(cv, k); const { data } = await w.recognize(cv, {}, { blocks: true }), it = [];
        const lignesDe = D => { const L = []; for (const bl of D.blocks || []) for (const pa of bl.paragraphs) for (const li of pa.lines) if (li.words.length) L.push(li); return L; }, LI = lignesDe(data);
        /* inclinaison de la page : pente médiane des lignes de base, pondérée par leur longueur ; tout est ramené à l'horizontale */
        const pt = LI.filter(l => l.baseline && l.baseline.x1 - l.baseline.x0 > cv.width * .12).map(l => ({ p: (l.baseline.y1 - l.baseline.y0) / (l.baseline.x1 - l.baseline.x0), n: l.baseline.x1 - l.baseline.x0 })).filter(q => Math.abs(q.p) < .12).sort((m, n) => m.p - n.p);
        let pente = 0, cumul = 0; const moitie = pt.reduce((t, q) => t + q.n, 0) / 2; for (const q of pt) { cumul += q.n; if (cumul >= moitie) { pente = q.p; break; } }
        /* hauteur : boîte du tracé, plus petite que le corps du texte ; ramenée au corps par la hauteur médiane de la page */
        const haut = li => Math.max(...li.words.map(wd => wd.bbox.y1 - wd.bbox.y0)) / k, hs = LI.map(haut).sort((m, n) => m - n), M = hs[hs.length >> 1] || 10;
        const mots = (L, it) => { for (const li of L) { const lh = haut(li), bl = li.baseline, y0 = bl && bl.x1 > bl.x0 ? (bl.y0 + bl.y1) / 2 - pente * (bl.x0 + bl.x1) / 2 : li.bbox.y1 - pente * (li.bbox.x0 + li.bbox.x1) / 2;
          for (const wd of li.words) { const s = (wd.text || '').trim().replace(/^[|¦_[\]{}“”«»‘]+(?=.)|[|¦_[\]{}]+$/g, ''); if (!s || /^[^\p{L}\p{N}✓✔☒☑•●▪►➢*–—-]+$/u.test(s) || wd.confidence < 25 && !/^([xX✓]|\p{L}{4,})$/u.test(s)) continue; it.push({ x: wd.bbox.x0 / k, w: (wd.bbox.x1 - wd.bbox.x0) / k, y: H - y0 / k, h: Math.max(Math.min(lh, M * 2.5) * 1.15, M * 1.2), s, mot: true, cf: wd.confidence }); } } return it; };
        mots(LI, it);
        /* seconde lecture, limitée à la colonne des présences : le découpage de la page peut oublier une colonne de lettres isolées */
        if (it.some(t => /^(entreprises?|intervenants?|societes?|presen\w*|absent\w*)$/.test(norm(t.s)))) {
          await w.setParameters({ tessedit_pageseg_mode: '6' }); const it2 = mots(lignesDe((await w.recognize(cv, {}, { blocks: true })).data), []); await w.setParameters({ tessedit_pageseg_mode: '4' });
          const PR = /^(presences?|present|absent|excuse|retard)e?s?$/, libre = t => !it.some(o => Math.abs(o.y - t.y) < M * .7 && o.x < t.x + t.w && o.x + o.w > t.x);
          it2.filter(t => t.cf > 50 && PR.test(norm(t.s)) && libre(t)).forEach(t => it.push(t)); const E = it.filter(t => PR.test(norm(t.s)));
          it2.filter(t => t.cf > 60 && /^[paerx]$/.test(norm(t.s)) && libre(t) && E.some(e => t.y < e.y - M * .7 && t.x > e.x - M * 1.5 && t.x + t.w < e.x + e.w + M * 1.5)).forEach(t => it.push(t)); }
        croix(it, encre, pente, k, H, M);
        P.push(lignes(it, H)); }
    } finally { await w.terminate(); }
    return P;
  }
  const avance = (i, n) => toast(`Document scanné : lecture du texte, page ${i} sur ${n}…`, 6000);
  async function lirePdf(buf) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const doc = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise, P = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i), H = pg.getViewport({ scale: 1 }).height, tc = await pg.getTextContent();
      P.push(lignes(tc.items.filter(it => it.str && it.str.trim()).map(it => ({ x: it.transform[4], y: it.transform[5], h: Math.abs(it.transform[3]) || it.height || 10, w: it.width || 0, s: it.str })), H));
    }
    let B = blocs(P); if (B.n >= 40) return B;
    /* aucun texte : document scanné, pages rendues en image puis lues */
    const N = Math.min(doc.numPages, 30), pages = [];
    for (let i = 1; i <= N; i++) pages.push(async () => { const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 }), k = Math.min(3.5, 2400 / Math.max(v1.width, v1.height) * 1.4), vp = pg.getViewport({ scale: k }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: cx, viewport: vp }).promise; return { cv, k, H: v1.height }; });
    B = blocs(await ocr(pages, avance)); B.ocr = true;
    if (B.n < 40) throw new Error('aucun texte lisible dans ce document scanné (image trop floue ou trop petite ?) : partez du fichier Word si vous l\'avez');
    return B;
  }
  async function lireImage(file) {
    const im = await createImageBitmap(file), k = Math.min(1, 3200 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
    const B = blocs(await ocr([async () => ({ cv, k: cv.width / 595, H: cv.height * 595 / cv.width })], avance) /* repère ramené à une page A4 en points, comme un PDF */); B.ocr = true;
    if (B.n < 40) throw new Error('aucun texte lisible sur cette image');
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

  /* PDF : la ligne a finit-elle un paragraphe avant la ligne b ? Phrase close, majuscule ensuite, et place restante pour le premier mot de b */
  const cellTxt = b => b.c.reduce((m, c, k) => c.length > b.c[m].length ? k : m, 0);
  function finPar(a, b) { if (!a || !a.f || !b.f) return false; const i = cellTxt(a), k = cellTxt(b), t = b.c[k]; if (Math.abs(a.x[i] - b.x[k]) > 5 || !/[.;!?]$/.test(a.c[i]) || !/^[A-ZÀ-ÖØ-ÞŒ]/.test(t)) return false;
    const car = (b.f[k] - b.x[k]) / Math.max(1, t.length); return a.f[i] + car * (t.split(' ')[0].length + 2) < a.m[i]; }

  /* ctx : { lots: [{id, code, nom}], ents: [{id, nom, contact}] } */
  const PROCH = /^.{0,25}prochaine? (reunion|visite|rendez|rdv)/; // en tête de ligne : une question peut citer « la prochaine visite »
  function analyser(B, ctx) {
    const R = { numero: 0, date: '', heure: '', prochaine: '', presents: {}, questions: [], ignores: 0 }, tete = B.slice(0, 40).map(b => b.t).join('\n'), nt = norm(tete);
    const mn = nt.match(/(?:compte[- ]?rendu|c\.?r\.?|reunion|visite)[\s\S]{0,80}?\bn\s*[°o.]?\s*:?\s*(\d{1,3})\b/) || nt.match(/\b(?:cr|crc|crr)\s*[-_ ]?(\d{1,3})\b/); if (mn) R.numero = +mn[1];
    const lig = tete.split('\n'), dl = lig.find(l => /(reunion|visite|compte[- ]?rendu|chantier|\bcr\b)/.test(norm(l)) && !/prochaine/.test(norm(l)) && dates(l).length) || lig.find(l => !/prochaine|diffus|edit/.test(norm(l)) && dates(l).length); if (dl) R.date = dates(dl)[0];
    const hh = dl && norm(dl).match(/\b(\d{1,2})\s*h\s*(\d{2})?\b/); if (hh && +hh[1] < 24) R.heure = hh[1].padStart(2, '0') + ':' + (hh[2] || '00');
    for (let i = 0; i < B.length && !R.prochaine; i++) if (PROCH.test(norm(B[i].t))) R.prochaine = net([B[i].t, dates(B[i].t).length ? '' : (B[i + 1] || { t: '' }).t].join(' ').replace(/\s*\|\s*/g, ' ')).replace(/^.*?prochaine?\s+\S+(\s+de\s+chantier)?\s*:?\s*/i, '').slice(0, 160);
    /* présences : ligne de tableau qui nomme un intervenant du chantier avec une case P, A, E, R ou X placée sous un titre de colonne */
    let cols = null; const vals = { p: 'O', present: 'O', presente: 'O', a: 'N', absent: 'N', absente: 'N', e: 'E', excuse: 'E', excusee: 'E', r: 'R', retard: 'R' }, pres = new Set();
    B.forEach((b, i) => { if (b.k !== 'r') return; const C = b.c.map(norm), T = C.map(c => vals[c.replace(/s$|\.$/, '')] || vals[c]); if (C.length > 2 && T.filter(Boolean).length >= 2) { cols = b.x ? T.map((v, k) => v && { v, x: b.x[k] }).filter(Boolean) : T; pres.add(i); return; }
      /* texte reconnu : lettres que la lecture confond (rn et m, l, i et 1, o et 0) ramenées à la même forme des deux côtés ; téléphone collé au nom écarté */
      const cf = B.ocr ? t => t.replace(/(?:\d[ .]?){10}/g, ' ').replace(/rn/g, 'm').replace(/[l1|]/g, 'i').replace(/0/g, 'o') : t => t;
      const entDe = C => ctx.ents.find(x => x.nom && norm(x.nom).length > 2 && C.some(c0 => { const c = cf(c0), nm = cf(norm(x.nom)); return c === nm || (c.length < 90 && (' ' + c.replace(/[^a-z0-9]+/g, ' ').trim() + ' ').includes(' ' + nm.replace(/[^a-z0-9]+/g, ' ').trim() + ' ')); }));
      let e = entDe(C), voisins = [];
      /* PDF : nom sur plusieurs lignes, la case cochée sur l'une d'elles ; les lignes voisines de la même colonne, sans autre case, complètent le nom */
      const seule = j => { const o = B[j]; return o && o.pdf && o.x && !pres.has(j) && o.c.length === 1 && Math.abs(o.x[0] - b.x[0]) <= 30; };
      if (!e && b.pdf && b.x) { const H = [], D = []; for (let j = i - 1; j >= i - 5 && B[j + 1].suite && seule(j); j--) H.unshift(j); for (let j = i + 1; j <= i + 5 && B[j] && B[j].suite && seule(j); j++) D.push(j);
        for (let a = 0; a <= H.length && !e; a++) for (let z = 0; z <= D.length && !e; z++) { if (!a && !z) continue; const U = H.slice(H.length - a), V = D.slice(0, z), C2 = C.slice();
          C2[0] = [...U.map(j => norm(B[j].c[0])), C[0], ...V.map(j => norm(B[j].c[0]))].join(' '); if ((e = entDe(C2))) voisins = [...U, ...V]; } }
      if (!e) return;
      let v = ''; C.forEach((c, k) => { if (v) return; if (/^(x|✓|✔|☒|☑|1|oui)$/.test(c) && cols && b.x) { const q = cols.filter(z => z && z.v).sort((m, n) => Math.abs(m.x - b.x[k]) - Math.abs(n.x - b.x[k]))[0]; if (q && Math.abs(q.x - b.x[k]) < 30) v = q.v; } else if (/^(x|✓|✔|☒|☑|1|oui)$/.test(c) && cols && typeof cols[k] === 'string') v = cols[k]; else if (C.length > 1 && vals[c]) v = vals[c]; }); if (v) { R.presents[e.id] = v; pres.add(i); voisins.forEach(j => pres.add(j)); } });
    /* questions : ce qui suit le premier titre de lot, de généralités ou d'observations */
    const deb = B.findIndex((b, i) => !pres.has(i) && (((x => x && !x.doux)(lotDe(b.t, ctx.lots)) && b.k === 'p') || /^([\divx]+\s*[-.):]\s*)?(generalites|observations?( generales)?|remarques?|points? (abordes|examines|generaux)|ordre du jour|avancement|questions? (diverses|generales))\b/.test(norm(b.t)) && b.t.length < 90));
    let lot = '', lotNom = '', cur = null, colT = -1, colE = -1;
    const pousse = (t, src, o = {}) => { t = String(t).split('\n').map(net).filter(Boolean).join('\n').replace(/^(?:[-–—•·▪►➢✓*o\uf000-\uf0ff]\s+|\(?\d{1,3}(?:[.-]\d{1,3})*\s*[.)–-]\s+|\d{1,3}(?:\.\d{1,3})+\s+)/, ''); if (t.replace(/\W/g, '').length < 4) return; const n = norm(t), D = dates(o.ech || ''), dt = D[0] || (/(avant|pour|echeance|delai|au plus tard|d'ici)/.test(n) ? dates(t).pop() : '');
      cur = { lotId: o.lotId != null ? o.lotId : lot, lotNom: o.lotNom || lotNom, texte: t, echeance: dt || '', fait: !!(o.stat && FAIT.test(norm(o.stat))) || /^(fait|regle|solde|leve|clos|termine)e?\s*[:.-]/.test(n), src }; R.questions.push(cur); };
    for (let i = Math.max(0, deb); i < B.length; i++) { const b = B[i], n = norm(b.t); if (!b.t || pres.has(i)) continue;
      if (deb < 0) break; if (PROCH.test(n) && n.length < 200) { cur = null; continue; } if (STOP.test(n)) break;
      const L = lotDe(b.t.split('\n')[0], ctx.lots), cellL = b.k === 'r' && !L ? null : L;
      if (cellL && b.t.length < 110 && (b.k === 'p' ? !b.puce && (!L.doux || b.titre || b.gras || ((b.pdf || b.doc) && /^[A-ZÉÈÀÎŒ]/.test(b.t) && b.t.length < 45)) : b.c.filter(c => c.length > 60).length === 0 && !dates(b.t).length)) { lot = L.id; lotNom = L.nom; cur = null; continue; }
      if (b.k === 'p' && b.t.length < 90 && (b.titre || /^([\divx]+\s*[-.):]\s*)?(generalites|observations?( generales)?|remarques?( generales)?|points? (abordes|examines|generaux)|questions? (diverses|generales)|divers|avancement|planning|securite|administratif|sps|maitrise d'(ouvrage|oeuvre)|bureau de controle|opc)\s*:?$/.test(n))) { lot = ''; lotNom = net(b.t); cur = null; continue; }
      if (b.k === 'r' && !b.pdf) { const C = b.c, N = C.map(norm), te = N.filter(Boolean).filter(c => ENTETE.test(c.replace(/[.:]$/, ''))).length;
        if (te && te >= N.filter(Boolean).length - 1 && C.every(c => c.length < 30)) { colE = N.findIndex(c => /echeance|delai|pour le|^date/.test(c)); colT = N.findIndex(c => /observation|remarque|question|point|action|designation|sujet|objet/.test(c)); cur = null; continue; }
        let kt = colT >= 0 && C[colT] ? colT : C.reduce((m, c, k) => c.length > (C[m] || '').length ? k : m, 0); const autres = C.filter((c, k) => k !== kt && c), l2 = autres.map(c => lotDe(c, ctx.lots)).find(x => x && x.id), ech = colE >= 0 && C[colE] ? C[colE] : autres.find(c => c.length < 30 && dates(c).length) || '';
        if (C[kt].length >= 8) pousse(C[kt], i, { ech, stat: autres.filter(c => c.length < 20).join(' '), ...(l2 ? { lotId: l2.id, lotNom: l2.nom } : {}) }); else R.ignores++; continue; }
      if (b.k === 'r') { const N = b.c.map(c => norm(c).replace(/[.:]$/, '')); if (N.filter(c => ENTETE.test(c)).length >= N.length - 1 && N.length > 1) { cur = null; continue; } }
      if (b.pdf) { /* une ligne de PDF prolonge la question ouverte, sauf puce, numéro ou interligne marqué */
        const C = b.c.slice(), F = []; while (C.length > 1 && C[C.length - 1].length < 26 && (dates(C[C.length - 1]).length || FAIT.test(norm(C[C.length - 1])) || /^(urgent|immediat|en cours|a faire)/.test(norm(C[C.length - 1])))) F.unshift(C.pop()); const fin = F.join(' '), t0 = C.join(' '), neuf = /^([-–—•·▪►➢✓*\uf000-\uf0ff]|\(?\d{1,3}(\.\d{1,3})*\s*[.)–-]\s|\d{1,3}\.\d{1,3}\s)/.test(t0) || (B.ocr && b.k === 'r' && /^\d{1,3}$/.test(C[0])); if (B.ocr && neuf && C.length > 1 && /^\d{1,3}([.,]\d{1,3})*$/.test(C[0])) C.shift(); /* « 5.2 » lu « 52 » */ const t = C.join(' ');
        if (cur && b.suite && !neuf && !finPar(B[i - 1], b)) { cur.texte = /-$/.test(cur.texte) ? cur.texte + t : cur.texte + ' ' + t; if (fin && dates(fin)[0] && !cur.echeance) cur.echeance = dates(fin)[0]; if (fin && FAIT.test(norm(fin))) cur.fait = true; } else pousse(t, i, { ech: fin, stat: fin }); continue; }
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
    if (u[0] === 0xd0 && u[1] === 0xcf) return lireDoc(buf);
    if ((u[0] === 0xff && u[1] === 0xd8) || (u[0] === 0x89 && u[1] === 0x50) || (u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46) || /^image\//.test(file.type || '')) return lireImage(file); /* JPEG, PNG, WebP, ou photo du téléphone */
    throw new Error('format non reconnu : Word (.docx ou .doc), PDF, photo ou .json');
  }
  return { lire, lireDocx, lireDoc, lirePdf, lireImage, analyser, brut, dates };
})();

/* fenêtre de relecture, puis création du compte-rendu ; renvoie le CR créé ou null */
async function importCRDoc(file) {
  toast('Lecture de « ' + file.name + ' »…');
  const B = await ImportCR.lire(file), lots = lotsOf(), R = ImportCR.analyser(B, { lots, ents: S.ch.entreprises || [] }); let sans = false;
  if (!R.questions.length) { R.questions = ImportCR.brut(B); sans = true; } if (!R.questions.length) throw new Error('aucun texte à reprendre dans ce document');
  const Q = R.questions, optL = id => `<option value="">Généralités</option>` + lots.map(l => `<option value="${esc(l.id)}"${l.id === id ? ' selected' : ''}>${esc(l.code + ' ' + l.nom)}</option>`).join(''), np = Object.keys(R.presents).length;
  const nonRel = [...new Set(Q.filter(q => !q.lotId && /^lot/i.test(q.lotNom || '')).map(q => q.lotNom))];
  const sansP = (S.ch.entreprises || []).filter(e => e.nom && !R.presents[e.id]).map(e => e.nom);
  return new Promise(res => {
    const sh = sheet('Reprendre un compte-rendu', `<p class="hint" style="margin:0 0 10px">${sans ? '<b>Plan du document non reconnu</b> : cochez les paragraphes à reprendre comme questions.' : `${Q.length} question(s) relevée(s) dans « ${esc(file.name)} »${np ? `, ${np} présence(s)` : ''}. Relisez, corrigez, décochez ce qui ne doit pas être repris.`}</p>
      ${B.ocr ? '<p class="hint" style="margin:0 0 10px;color:var(--warn,#c2410c)"><b>Document scanné</b> : texte reconnu automatiquement, des lettres ou des chiffres peuvent être faux. Relisez chaque question, les dates et les présences.</p>' : ''}
      ${B.ocr && sansP.length ? `<p class="hint" style="margin:0 0 10px">Présence non relevée, à compléter dans le compte-rendu : ${sansP.slice(0, 12).map(esc).join(', ')}${sansP.length > 12 ? '…' : ''}.</p>` : ''}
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
