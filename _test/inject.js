/* matériau physique d'après le matériau TerraModel (0.34.1 : verre mince transparent, métaux réfléchissants, motifs procéduraux) */
window.RENPROC = new Map();
function renHex(c) { const n = parseInt(String(c || '#888888').replace('#', '').padEnd(6, '8').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function renRnd(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
/* motif d'un matériau reconnu par son nom : [type, largeur et hauteur du motif en m] */
function renKind(nom) {
  if (/brique|parement|terca/.test(nom)) return ['brique', 0.46, 0.15];
  if (/tuile/.test(nom)) return ['tuile', 0.4, 0.5];
  if (/ardoise/.test(nom)) return ['ardoise', 0.5, 0.3];
  if (/zinc|bac acier|joint debout/.test(nom)) return ['zinc', 1.0, 1.0];
  if (/bois|bardage|clin|lame/.test(nom)) return ['bois', 0.6, 2.4];
  if (/pierre|moellon/.test(nom)) return ['pierre', 1.6, 0.9];
  if (/b[ée]ton/.test(nom)) return ['beton', 2.4, 1.2];
  if (/gazon|v[ée]g[ée]tal|herbe|pelouse/.test(nom)) return ['vegetal', 1.0, 1.0];
  if (/enduit|cr[ée]pi/.test(nom)) return ['enduit', 1.0, 1.0];
  return null;
}
/* textures couleur, relief (normal map) et rugosité dessinées sur canvas, à la teinte du matériau */
function renProc(T, kind, col) {
  const key = kind[0] + '|' + col; if (RENPROC.has(key)) return RENPROC.get(key);
  const [type, w, h] = kind, ppm = type === 'beton' || type === 'pierre' ? 320 : 600, W = Math.round(w * ppm), H = Math.round(h * ppm);
  const C = document.createElement('canvas'); C.width = W; C.height = H; const g = C.getContext('2d');
  const hgt = new Float32Array(W * H).fill(1), rough = new Float32Array(W * H).fill(0.85), base = renHex(col), rnd = renRnd(type.length * 7919 + base[0] * 31 + base[1]);
  const tint = (k, j) => `rgb(${base.map(v => Math.max(0, Math.min(255, Math.round(v * k + (j || 0) * (rnd() - 0.5))))).join(',')})`;
  const rect = (x, y, rw, rh, fill, hv, rv) => { g.fillStyle = fill; g.fillRect(x, y, rw, rh); for (let j = Math.max(0, Math.floor(y)); j < Math.min(H, y + rh); j++) for (let i = Math.max(0, Math.floor(x)); i < Math.min(W, x + rw); i++) { const ii = ((i % W) + W) % W; if (hv != null) hgt[j * W + ii] = hv; if (rv != null) rough[j * W + ii] = rv; } };
  const wrapRect = (x, y, rw, rh, fill, hv, rv) => { rect(x, y, rw, rh, fill, hv, rv); if (x + rw > W) rect(x - W, y, rw, rh, fill, hv, rv); if (x < 0) rect(x + W, y, rw, rh, fill, hv, rv); };
  const noise = (amp, n) => { const id = g.getImageData(0, 0, W, H), d = id.data; for (let p = 0; p < W * H; p++) { const v = (rnd() - 0.5) * amp; d[p * 4] += v; d[p * 4 + 1] += v; d[p * 4 + 2] += v; if (n) hgt[p] += v / 255 * n; } g.putImageData(id, 0, 0); };
  if (type === 'brique') {
    const mj = 0.01 * ppm, bw = 0.22 * ppm, bh = 0.065 * ppm; rect(0, 0, W, H, '#B9B2A6', 0, 0.95);
    for (let r = 0; r < 2; r++) for (let c = -1; c < 3; c++) { const x = c * (bw + mj) + (r ? (bw + mj) / 2 : 0), y = r * (bh + mj) + mj / 2; wrapRect(x, y, bw, bh, tint(0.82 + rnd() * 0.3, 18), 1, 0.8); }
    noise(22, 0.4);
  } else if (type === 'tuile') {
    const rh = H / 2, tw = W / 2; for (let r = 0; r < 2; r++) for (let c = -1; c < 3; c++) { const x = c * tw + (r ? tw / 2 : 0), y = r * rh; wrapRect(x + 2, y, tw - 4, rh, tint(0.8 + rnd() * 0.3, 16), 1, 0.7); const gr = g.createLinearGradient(0, y, 0, y + rh); gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(0.25, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + 2, y, tw - 4, rh); for (let j = Math.floor(y); j < y + rh * 0.2 && j < H; j++) for (let i = 0; i < W; i++) hgt[j * W + i] = 0.4 + 0.6 * (j - y) / (rh * 0.2); }
    noise(14, 0.2);
  } else if (type === 'ardoise') {
    const rh = H / 2, sw = W / 2; rect(0, 0, W, H, tint(0.55), 0, 0.6);
    for (let r = 0; r < 2; r++) for (let c = -1; c < 3; c++) { const x = c * sw + (r ? sw / 2 : 0), y = r * rh; wrapRect(x + 2, y + 2, sw - 4, rh - 2, tint(0.85 + rnd() * 0.3, 10), 1, 0.45 + rnd() * 0.2); }
    noise(10, 0.15);
  } else if (type === 'zinc') {
    rect(0, 0, W, H, tint(1), 1, 0.4); for (let k = 0; k < 2; k++) { const x = k * W / 2; rect(x, 0, 0.012 * ppm, H, tint(1.15), 1.8, 0.3); rect(x + 0.012 * ppm, 0, 0.006 * ppm, H, tint(0.7), 0.6, 0.4); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.03})`; g.fillRect(rnd() * W, 0, 1 + rnd() * 3, H); }
  } else if (type === 'bois') {
    const n = 5, lw = W / n; for (let k = 0; k < n; k++) { const x = k * lw; rect(x, 0, lw - 0.006 * ppm, H, tint(0.85 + rnd() * 0.3, 14), 1, 0.75); rect(x + lw - 0.006 * ppm, 0, 0.006 * ppm, H, tint(0.45), 0.2, 0.9);
      for (let s = 0; s < 14; s++) { g.strokeStyle = `rgba(60,35,15,${0.06 + rnd() * 0.12})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); const x0 = x + rnd() * (lw - 8); g.moveTo(x0, 0); for (let y = 0; y <= H; y += 40) g.lineTo(x0 + Math.sin(y / 90 + s) * 3, y); g.stroke(); } }
    noise(10, 0.1);
  } else if (type === 'pierre') {
    rect(0, 0, W, H, '#BDB6A8', 0, 0.95); const rows = 3, rh = H / rows; for (let r = 0; r < rows; r++) { let x = -rnd() * 0.3 * ppm; while (x < W) { const bw = (0.35 + rnd() * 0.4) * ppm; wrapRect(x + 3, r * rh + 3, Math.min(bw, W - x) - 6, rh - 6, tint(0.88 + rnd() * 0.2, 12), 1, 0.85); x += bw; } }
    noise(26, 0.5);
  } else if (type === 'beton') {
    rect(0, 0, W, H, tint(1), 1, 0.8); noise(18, 0.15); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
    for (const [px, py] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(px * W, py * H, 0.012 * ppm, 0, 7); g.fill(); }
  } else if (type === 'vegetal') { rect(0, 0, W, H, tint(1), 1, 0.95); for (let i = 0; i < 4000; i++) { g.fillStyle = tint(0.6 + rnd() * 0.7); g.fillRect(rnd() * W, rnd() * H, 2, 5); } noise(20, 0.6); }
  else { rect(0, 0, W, H, tint(1), 1, 0.9); noise(14, 0.35); }
  /* relief : normales tirées de la carte de hauteur */
  const N = document.createElement('canvas'); N.width = W; N.height = H; const ng = N.getContext('2d'), nd = ng.createImageData(W, H), k = type === 'zinc' ? 3 : 6;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const hx = hgt[j * W + (i + 1) % W] - hgt[j * W + (i - 1 + W) % W], hy = hgt[((j + 1) % H) * W + i] - hgt[((j - 1 + H) % H) * W + i]; let nx = -hx * k, ny = hy * k, nz = 1; const l = Math.hypot(nx, ny, nz); const p = (j * W + i) * 4; nd.data[p] = (nx / l * 0.5 + 0.5) * 255; nd.data[p + 1] = (ny / l * 0.5 + 0.5) * 255; nd.data[p + 2] = (nz / l * 0.5 + 0.5) * 255; nd.data[p + 3] = 255; }
  ng.putImageData(nd, 0, 0);
  const R = document.createElement('canvas'); R.width = W; R.height = H; const rg = R.getContext('2d'), rd = rg.createImageData(W, H); for (let p = 0; p < W * H; p++) { const v = Math.round(rough[p] * 255); rd.data[p * 4] = rd.data[p * 4 + 1] = rd.data[p * 4 + 2] = v; rd.data[p * 4 + 3] = 255; } rg.putImageData(rd, 0, 0);
  const mk = (cv, srgb) => { const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const r = { map: mk(C, true), normalMap: mk(N), roughnessMap: mk(R), rep: [1 / w, 1 / h] }; RENPROC.set(key, r); return r;
}
/* tangentes par triangle (géométrie non indexée), nécessaires au relief des motifs */
function renTan(P, U, Nn) { const t = new Float32Array(P.length / 3 * 4);
  for (let i = 0; i < P.length / 9; i++) { const a = i * 9, u = i * 6, e1 = [P[a + 3] - P[a], P[a + 4] - P[a + 1], P[a + 5] - P[a + 2]], e2 = [P[a + 6] - P[a], P[a + 7] - P[a + 1], P[a + 8] - P[a + 2]], du1 = U[u + 2] - U[u], dv1 = U[u + 3] - U[u + 1], du2 = U[u + 4] - U[u], dv2 = U[u + 5] - U[u + 1], r = 1 / ((du1 * dv2 - du2 * dv1) || 1e-9);
    let T3 = [0, 1, 2].map(k => (e1[k] * dv2 - e2[k] * dv1) * r), B3 = [0, 1, 2].map(k => (e2[k] * du1 - e1[k] * du2) * r); const n = [Nn[a], Nn[a + 1], Nn[a + 2]], d = T3[0] * n[0] + T3[1] * n[1] + T3[2] * n[2]; T3 = T3.map((v, k) => v - n[k] * d); const l = Math.hypot(...T3) || 1; T3 = T3.map(v => v / l);
    const c = [n[1] * T3[2] - n[2] * T3[1], n[2] * T3[0] - n[0] * T3[2], n[0] * T3[1] - n[1] * T3[0]], w = c[0] * B3[0] + c[1] * B3[1] + c[2] * B3[2] < 0 ? -1 : 1;
    for (let v = 0; v < 3; v++) t.set([...T3, w], (i * 3 + v) * 4); }
  return t; }
/* ciel des reflets : dégradé, nuages doux, horizon et sol sombre (sans horizon, un métal ou une vitre ne renvoient qu'une teinte unie) */
window.RENENV = null;
function renEnv(T) { if (RENENV) return RENENV; const W = 512, H = 256, d = new Float32Array(W * H * 4), rnd = renRnd(4242), oct = [];
  for (let o = 0; o < 4; o++) { const n = 8 << o, g = new Float32Array((n + 1) * (n / 2 + 1)); for (let i = 0; i < g.length; i++) g[i] = rnd(); oct.push([n, g]); }
  const vn = (u, v) => { let s = 0, a = 0.5; for (const [n, g] of oct) { const m = n / 2, x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, G = (a2, b2) => g[Math.min(m, b2) * (n + 1) + (a2 % n)]; s += a * ((G(i, j) * (1 - fx) + G(i + 1, j) * fx) * (1 - fy) + (G(i, j + 1) * (1 - fx) + G(i + 1, j + 1) * fx) * fy); a /= 2; } return s; };
  const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), Z = [0.25, 0.45, 0.78], HZ = [0.86, 0.9, 0.93], G0 = [0.42, 0.40, 0.36], G1 = [0.2, 0.19, 0.17];
  for (let j = 0; j < H; j++) { const el = (j / (H - 1) - 0.5) * Math.PI; for (let i = 0; i < W; i++) { let c;
      if (el >= 0) { c = mix(HZ, Z, Math.pow(Math.sin(el), 0.55)); const cl = Math.max(0, vn(i / W, j / H) - 0.52) * 2.2 * Math.min(1, el * 6); c = mix(c, [0.97, 0.97, 0.98], Math.min(0.85, cl)); }
      else c = mix(G0, G1, Math.min(1, -el * 2.5));
      const p = (j * W + i) * 4; d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 1; } }
  const t = new T.DataTexture(d, W, H, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.wrapS = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; RENENV = t; return t; }
async function renMat(T, id) {
  const d = id ? matOf(rootM(), id) : null, nom = (String(id || '') + ' ' + (d && d.nom || '')).toLowerCase(), m = new T.MeshPhysicalMaterial({ color: d ? d.c : '#EEEAE2', roughness: 0.85, metalness: 0, side: T.DoubleSide });
  let rep = null;
  if (/verre|vitr|glass|miroir/.test(nom)) {
    /* verre mince : épaisseur 0 = surface simple traversée (une face suffit) ; avec une épaisseur, le moteur attend un volume fermé et la vitre sortait noire */
    if (/miroir/.test(nom)) Object.assign(m, { metalness: 1, roughness: 0.02, color: new T.Color('#f2f4f5') });
    else { Object.assign(m, { transmission: 1, roughness: 0, ior: 1.5, thickness: 0, metalness: 0, specularIntensity: 1 }); const c = new T.Color(d ? d.c : '#DCEBF0'); c.lerp(new T.Color('#ffffff'), 0.75); m.color.copy(c); }
  }
  else if (/eau|bassin/.test(nom)) Object.assign(m, { roughness: 0.03, transmission: 0.6, ior: 1.33, thickness: 0 });
  else if (/m[ée]tal|zinc|acier|alu|inox|cuivre|laiton|bac acier/.test(nom)) {
    /* métal : réflexion pleine ; la teinte d'un métal sombre est relevée, sinon il ne renvoie presque rien */
    const c = new T.Color(d ? d.c : '#9aa0a4'), hsl = {}; c.getHSL(hsl); if (hsl.l < 0.45) c.setHSL(hsl.h, hsl.s, 0.3 + hsl.l * 0.5);
    Object.assign(m, { metalness: 1, roughness: /zinc|bac/.test(nom) ? 0.35 : /noir|laqu/.test(nom) ? 0.28 : 0.18 }); m.color.copy(c);
    if (/zinc|bac acier|joint debout/.test(nom) && !(d && d.tex)) { const P = renProc(T, renKind(nom) || ['zinc', 1, 1], '#' + c.getHexString()); m.normalMap = P.normalMap; m.roughnessMap = P.roughnessMap; rep = P.rep; }
  }
  else if (d && d.a < 1 && !renKind(nom)) Object.assign(m, { transparent: true, opacity: d.a });
  if (d && d.tex) { try { const t = await new T.TextureLoader().loadAsync(d.tex); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; m.map = t; m.color.set('#ffffff'); } catch (e) {} return { m, rep: [1 / Math.max(0.01, +d.tw || 1), 1 / Math.max(0.01, +d.th || 1)] }; }
  const K = m.metalness || m.transmission ? null : renKind(nom);
  if (K && renCfg().motifs !== false) { const P = renProc(T, K, d ? d.c : '#cccccc'); m.map = P.map; m.normalMap = P.normalMap; m.roughnessMap = P.roughnessMap; m.roughness = 1; m.color.set('#ffffff'); rep = P.rep; }
  return { m, rep };
}
async function renScene(T, opt) {
  const c = renCfg(), sc = new T.Scene(), root = new T.Group(); root.name = 'TerraModel'; root.rotation.x = -Math.PI / 2; sc.add(root);
  const src = { ...M, G: Object.fromEntries(Object.entries(M.G || {}).filter(([, g]) => !g.plu && !g.prog)) }, m = flatModel(visModel(src)), by = new Map();
  for (const k in m.f) { const f = m.f[k]; if (f.hid) continue; const id = f.m || ''; if (!by.has(id)) by.set(id, []); by.get(id).push(k); }
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], hasTer = Object.values(src.G).some(g => isTerrain(g) && gVis(src, Object.keys(src.G).find(k => src.G[k] === g)));
  for (const [id, keys] of by) { const r = faceGeo(m, keys, null, null, true); if (!r || !r.g) continue; const A = r.g.attributes, geo = new T.BufferGeometry(), P = A.position.array.slice(), U = A.uv.array.slice(); r.g.dispose();
    for (let i = 0; i < P.length; i += 3) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], P[i + j]); hi[j] = Math.max(hi[j], P[i + j]); }
    const { m: mt, rep } = await renMat(T, id); if (rep) for (let i = 0; i < U.length; i += 2) { U[i] *= rep[0]; U[i + 1] *= rep[1]; }
    geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(A.normal.array.slice(), 3)); geo.setAttribute('uv', new T.BufferAttribute(U, 2)); if (mt.normalMap) geo.setAttribute('tangent', new T.BufferAttribute(renTan(P, U, A.normal.array), 4));
    const me = new T.Mesh(geo, mt); me.name = id ? ((matOf(rootM(), id) || {}).nom || id) : 'Faces'; root.add(me); }
  if (!isFinite(lo[0])) return null; const ctr = [0, 1, 2].map(i => (lo[i] + hi[i]) / 2), rad = Math.max(5, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2);
  if (c.sol && !hasTer && !(opt && opt.gltf)) { const g = new T.Mesh(new T.PlaneGeometry(rad * 40, rad * 40), new T.MeshPhysicalMaterial({ color: '#CFCBC2', roughness: 1 })); g.position.set(ctr[0], ctr[1], lo[2] - 0.003); g.name = 'Sol'; root.add(g); }
  const sun = c.soleil ? renSun() : null; if (sun) { const L = new T.DirectionalLight('#FFF3E0', 2.6 * Math.min(1, 0.4 + Math.sin(sun.alt) * 1.3)); L.name = 'Soleil'; L.position.set(...ctr.map((v, i) => v + sun.dir[i] * rad * 4)); L.target.position.set(...ctr); root.add(L, L.target); }
  const sky = new REN.lib.GradientEquirectTexture(); sky.topColor.set('#6FA3DA'); sky.bottomColor.set('#E9E6DF'); sky.exponent = 2; sky.update(); sc.environment = renEnv(T); sc.environmentIntensity = sun ? 0.6 : 1.15;
  sc.background = c.fond === 'blanc' ? new T.Color('#ffffff') : sky; sc.backgroundIntensity = 1;
  return { sc, root, ctr, rad };
}
