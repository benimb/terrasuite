/* TerraSuite : relais de l'accès des entreprises (fonction Edge Supabase « entreprise »), version LT.
   Seul point d'entrée des personnes sans compte. La clé du lien arrive dans le corps de la requête ; seule son empreinte (SHA-256)
   va à la base. Toutes les règles (lien éteint, plafonds, point de cette entreprise) sont vérifiées par les fonctions SQL ts_relais_*
   de acces-entreprises.sql ; ce fichier contrôle les photos et parle au stockage.
   Installation : voir ACCES-ENTREPRISES.md. Fichier unique, sans dépendance, à coller tel quel dans l'éditeur de Supabase.

   POST JSON { a: 'ouvrir', cle }                → points de l'entreprise, adresses de photos valables 5 minutes
   POST formulaire : a=repondre, cle, point, id, nom, texte, fait=1, photo (0 à 5 images JPEG) → { etat: 'ok' }
   POST JSON { a: 'sante' }                      → contrôle de l'installation
   POST JSON { a: 'menage' }                     → efface les fichiers devenus inutiles (tâche quotidienne) */

const env = (k: string) => Deno.env.get(k) || '';
const BASE = env('SUPABASE_URL').replace(/\/$/, '');
const ORIGINES = (env('TS_ORIGINES') || 'https://suite.terraform.archi').split(',').map((s) => s.trim());
/* clés secrètes fournies par Supabase : nouvelle forme (SUPABASE_SECRET_KEYS), sinon ancienne (service_role) */
const CLES = (() => {
  const L: string[] = [];
  try { const o = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'); const k = o.default || Object.values(o)[0]; if (typeof k === 'string' && k) L.push(k); } catch { /* absente */ }
  if (env('SUPABASE_SERVICE_ROLE_KEY')) L.push(env('SUPABASE_SERVICE_ROLE_KEY'));
  return L;
})();

const PHOTOS_MAX = 5, PHOTO_MAX = 3 * 1024 * 1024, CORPS_MAX = PHOTOS_MAX * PHOTO_MAX + 64 * 1024, COTE_MAX = 4096, VALIDE_S = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, CLE = /^[A-Za-z0-9_-]{43}$/; // 256 bits en base64url

class Refus extends Error { constructor(public statut: number, public code: string) { super(code); } }
const STATUT: Record<string, number> = { inconnu: 404, eteint: 410, trop: 429, plafond: 429, place: 507, point: 409, photo: 422, vide: 422 };

async function appel(chemin: string, init: { method: string; headers?: Record<string, string>; body?: BodyInit }): Promise<Response> {
  let r: Response | null = null;
  for (const cle of CLES) {
    const h: Record<string, string> = { ...(init.headers || {}), apikey: cle };
    if (cle.startsWith('eyJ')) h.Authorization = 'Bearer ' + cle; // l'ancienne clé est un jeton, la nouvelle non
    if (r) await r.body?.cancel();
    r = await fetch(BASE + chemin, { ...init, headers: h });
    if (r.status !== 401 && r.status !== 403) return r;
  }
  if (!r) throw new Error('clé secrète absente');
  return r;
}
async function json(chemin: string, corps: unknown, method = 'POST') {
  const r = await appel(chemin, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  if (!r.ok) throw new Error(`${chemin.split('?')[0]} : ${r.status} ${(await r.text()).slice(0, 200)}`);
  return await r.json();
}
const rpc = (f: string, args: unknown) => json('/rest/v1/rpc/' + f, args);

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
/* adresse du visiteur : jamais gardée en clair, et non reconnaissable d'un jour à l'autre */
const adresse = (q: Request) => sha256([(q.headers.get('x-forwarded-for') || '').split(',')[0].trim(), new Date().toISOString().slice(0, 10), CLES[0] || ''].join('|'));
const propre = (s: unknown, n: number) => String(typeof s === 'string' ? s : '').normalize('NFC')
  // deno-lint-ignore no-control-regex
  .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim().slice(0, n);

/* contrôle et réécriture d'une photo JPEG : ne garde que ce qui sert à l'image. Position GPS, appareil, vignette, commentaires
   et tout ce qui suit la fin de l'image sont retirés. Rend null si le fichier n'est pas une photo JPEG saine. */
export function photoPropre(b: Uint8Array): Uint8Array | null {
  const n = b.length; if (n < 100 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const garde: Uint8Array[] = [b.subarray(0, 2)]; let i = 2, taille = false, donnees = false;
  while (i < n) {
    if (b[i] !== 0xff) return null;
    while (i < n && b[i + 1] === 0xff) i++; // remplissage permis
    const m = b[i + 1];
    if (m === 0xd9) { // fin de l'image
      if (!taille || !donnees) return null;
      garde.push(b.subarray(i, i + 2)); const out = new Uint8Array(garde.reduce((s, x) => s + x.length, 0)); let o = 0;
      for (const x of garde) { out.set(x, o); o += x.length; } return out;
    }
    if (i + 4 > n) return null;
    const L = (b[i + 2] << 8) | b[i + 3], fin = i + 2 + L; if (L < 2 || fin > n) return null;
    if (m === 0xc0 || m === 0xc1 || m === 0xc2) { // dimensions
      if (taille || L < 8) return null; const h = (b[i + 5] << 8) | b[i + 6], w = (b[i + 7] << 8) | b[i + 8];
      if (!w || !h || w > COTE_MAX || h > COTE_MAX) return null; taille = true; garde.push(b.subarray(i, fin));
    } else if (m === 0xdb || m === 0xc4 || m === 0xdd) garde.push(b.subarray(i, fin));
    else if (m === 0xee && L === 14) garde.push(b.subarray(i, fin)); // Adobe : codage des couleurs
    else if (m === 0xda) { // données de l'image, jusqu'au marqueur suivant
      if (!taille) return null; let j = fin; while (j + 1 < n && !(b[j] === 0xff && b[j + 1] !== 0 && !(b[j + 1] >= 0xd0 && b[j + 1] <= 0xd7))) j++;
      if (j + 1 >= n) return null; garde.push(b.subarray(i, j)); donnees = true; i = j; continue;
    } else if (!((m >= 0xe0 && m <= 0xef) || m === 0xfe)) return null; // autre codage : refusé ; APPn et commentaires : retirés
    i = fin;
  }
  return null;
}

/* lecture du corps, arrêtée dès que la taille permise est dépassée */
async function corps(q: Request): Promise<Uint8Array<ArrayBuffer>> {
  if (+(q.headers.get('content-length') || 0) > CORPS_MAX) throw new Refus(413, 'taille');
  const bouts: Uint8Array[] = []; let t = 0;
  if (q.body) for await (const x of q.body) { t += x.length; if (t > CORPS_MAX) throw new Refus(413, 'taille'); bouts.push(x); }
  const out = new Uint8Array(t); let o = 0; for (const x of bouts) { out.set(x, o); o += x.length; } return out;
}

async function effacer(n: number) {
  const L: { seau: string; chemin: string }[] = await rpc('ts_relais_fichiers', { p_n: n });
  // un effacement manqué est repris le lendemain par ts_acces_menage (fichier sans fiche)
  for (const s of new Set(L.map((x) => x.seau))) await json('/storage/v1/object/' + s, { prefixes: L.filter((x) => x.seau === s).map((x) => x.chemin) }, 'DELETE');
  return L.length;
}

async function ouvrir(empreinte: string, ip: string) {
  const r = await rpc('ts_relais_ouvrir', { p_empreinte: empreinte, p_ip: ip });
  if (r.etat !== 'ok') throw new Refus(STATUT[r.etat] || 400, r.etat);
  const chemins: string[] = [...new Set((r.points as { photos: string[] }[]).flatMap((p) => p.photos))], url = new Map<string, string>();
  if (chemins.length) for (const x of await json('/storage/v1/object/sign/tc-partage', { expiresIn: VALIDE_S, paths: chemins })) if (x.signedURL) url.set(x.path, BASE + '/storage/v1' + x.signedURL);
  // les chemins internes (agence, accès) ne sortent pas du relais, sinon dans l'adresse signée elle-même
  for (const p of r.points) p.photos = p.photos.map((c: string) => url.get(c)).filter(Boolean);
  return { ...r, photos_valides_s: VALIDE_S };
}

async function repondre(f: FormData, empreinte: string, ip: string) {
  const point = String(f.get('point') || ''), id = String(f.get('id') || ''); if (!UUID.test(point) || !UUID.test(id)) throw new Refus(400, 'demande');
  const nom = propre(f.get('nom'), 80), texte = propre(f.get('texte'), 2000), fait = f.get('fait') === '1', L = f.getAll('photo');
  if (L.length > PHOTOS_MAX) throw new Refus(422, 'photo'); if (!nom || (!texte && !L.length && !fait)) throw new Refus(422, 'vide');
  const photos: Uint8Array<ArrayBuffer>[] = [];
  for (const x of L) {
    if (typeof x === 'string' || x.size > PHOTO_MAX) throw new Refus(422, 'photo');
    const p = photoPropre(new Uint8Array(await x.arrayBuffer())); if (!p) throw new Refus(422, 'photo'); photos.push(p as Uint8Array<ArrayBuffer>);
  }
  const octets = photos.reduce((s, p) => s + p.length, 0);
  const v = await rpc('ts_relais_verifier', { p_empreinte: empreinte, p_ip: ip, p_point: point, p_reponse: id, p_octets: octets });
  if (v.etat === 'deja') return { etat: 'ok' }; // renvoi après une coupure : déjà reçue
  if (v.etat !== 'ok') throw new Refus(STATUT[v.etat] || 400, v.etat);
  const poses: string[] = [];
  for (let i = 0; i < photos.length; i++) {
    const c = `${v.dossier}/${i}.jpg`, r = await appel('/storage/v1/object/tc-reponses/' + c, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: photos[i] });
    await r.body?.cancel(); if (!r.ok) throw new Error('stockage : ' + r.status); poses.push(c); // fichiers déjà posés : repris par le renvoi, sinon par le ménage
  }
  const r = await rpc('ts_relais_repondre', { p_empreinte: empreinte, p_point: point, p_reponse: id, p_texte: texte, p_nom: nom, p_fait: fait, p_photos: poses, p_octets: octets });
  if (r.etat !== 'ok' && r.etat !== 'deja') throw new Refus(STATUT[r.etat] || 400, r.etat); // photos posées pour rien : effacées par le ménage
  return { etat: 'ok' };
}

async function traiter(q: Request): Promise<unknown> {
  if (q.method !== 'POST') throw new Refus(405, 'methode');
  const type = q.headers.get('content-type') || '', brut = await corps(q); let d: Record<string, unknown> = {}, f: FormData | null = null;
  try {
    if (type.startsWith('multipart/form-data')) f = await new Response(brut, { headers: { 'content-type': type } }).formData();
    else d = JSON.parse(new TextDecoder().decode(brut));
  } catch { throw new Refus(400, 'demande'); }
  if (!f && (!d || typeof d !== 'object')) throw new Refus(400, 'demande');
  const a = f ? f.get('a') : d.a;
  if (a === 'sante') return { etat: 'ok', base: await rpc('ts_relais_sante', {}) };
  if (a === 'menage') return { etat: 'ok', effaces: await effacer(500) };
  const cle = String((f ? f.get('cle') : d.cle) || ''); if (!CLE.test(cle)) throw new Refus(404, 'inconnu');
  const empreinte = await sha256(cle), ip = await adresse(q);
  if (a === 'ouvrir') return await ouvrir(empreinte, ip);
  if (a === 'repondre' && f) return await repondre(f, empreinte, ip);
  throw new Refus(400, 'demande');
}

Deno.serve(async (q: Request) => {
  const o = q.headers.get('origin') || '', h: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', Vary: 'Origin', 'Access-Control-Allow-Origin': ORIGINES.includes(o) ? o : ORIGINES[0] };
  if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...h, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'content-type, apikey', 'Access-Control-Max-Age': '86400' } });
  try { return new Response(JSON.stringify(await traiter(q)), { headers: h }); }
  catch (e) {
    if (e instanceof Refus) return new Response(JSON.stringify({ etat: e.code }), { status: e.statut, headers: h });
    console.error(e instanceof Error ? e.message : e); // le détail reste dans le journal du serveur
    return new Response(JSON.stringify({ etat: 'panne' }), { status: 500, headers: h });
  }
});
