/* Essais d'intrusion du relais « entreprise », sur données fictives : vrai PostgreSQL, vrai Deno ; interface REST et stockage de Supabase simulés.
   SERVEUR=1 : ne lance pas les essais, laisse le serveur fictif ouvert pour les écrans.
   Usage : PGBIN=/usr/lib/postgresql/16/bin node essais.mjs   (modules npm nécessaires : pg, deno ; à lancer sans être root) */
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash, randomBytes, randomUUID as uid } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const req = createRequire(join(process.cwd(), 'x.js')), pg = req('pg');
const ICI = dirname(fileURLToPath(import.meta.url)), TC = join(ICI, '..', '..'), BIN = process.env.PGBIN || '/usr/lib/postgresql/16/bin', D = mkdtempSync(join(tmpdir(), 'ts-'));
const PP = 55432, GP = 55480, RP = 55490, SECRET = 'sb_secret_essai', PUBLIQUE = 'sb_publishable_essai';

/* ---- base ---- */
execFileSync(BIN + '/initdb', ['-D', D + '/pg', '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8']);
execFileSync(BIN + '/pg_ctl', ['-D', D + '/pg', '-o', `-p ${PP} -k ${D} -c max_connections=200`, '-w', '-l', D + '/log', 'start'], { stdio: 'ignore' });
const pool = new pg.Pool({ host: D, port: PP, user: 'postgres', database: 'postgres', max: 80 }), sql = async (q, p) => (await pool.query(q, p)).rows;
const lire = f => readFileSync(join(TC, f), 'utf8');
await pool.query(readFileSync(join(ICI, 'supabase-factice.sql'), 'utf8')); await pool.query(lire('serveur-central.sql'));
for (let i = 0; i < 2; i++) await pool.query(lire('acces-entreprises.sql')); // deux fois : le script doit pouvoir être relancé

/* exécution sous un rôle Supabase, comme le fait PostgREST */
async function sous(role, sub, fn) { const c = await pool.connect(); try { await c.query('begin'); await c.query(`set local role ${role}`); await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [sub || '']); const r = await fn(c); await c.query('commit'); return r; } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); } }

/* ---- passerelle REST et stockage ---- */
const signes = new Map(); let panneStockage = false;
createServer(async (q, r) => {
  const B = []; for await (const x of q) B.push(x); const b = Buffer.concat(B), u = new URL(q.url, 'http://x'), k = q.headers.apikey, au = (q.headers.authorization || '').replace('Bearer ', '');
  const fin = (s, o, t = 'application/json') => { r.writeHead(s, { 'content-type': t, 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization', 'access-control-allow-methods': '*' }); r.end(Buffer.isBuffer(o) ? o : JSON.stringify(o)); };
  const role = k === SECRET ? 'service_role' : k === PUBLIQUE ? (au.startsWith('u:') ? 'authenticated' : 'anon') : null, sub = au.startsWith('u:') ? au.slice(2) : '';
  if (q.method === 'OPTIONS') return fin(200, {});
  try {
    if (u.pathname.startsWith('/storage/v1/object/sign/') && q.method === 'GET') { const s = signes.get(u.searchParams.get('token')); if (!s || s.fin < Date.now()) return fin(400, { e: 'jeton' }); return fin(200, (await sql('select contenu from storage.objects where bucket_id=$1 and name=$2', [s.b, s.n]))[0].contenu, 'image/jpeg'); }
    if (!role) return fin(401, { message: 'clé' });
    let m;
    if ((m = u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/))) { const a = JSON.parse(b.toString() || '{}'), K = Object.keys(a);
      const R = await sous(role, sub, async c => { const t = (await c.query('select proretset s from pg_proc where proname=$1', [m[1]])).rows[0]; const x = await c.query(`select * from public.${m[1]}(${K.map((n, i) => `"${n}" => $${i + 1}`).join(',')})`, K.map(n => a[n] !== null && typeof a[n] === 'object' && n === 'p_points' ? JSON.stringify(a[n]) : a[n])); return t && t.s ? x.rows : x.rows[0][m[1]]; }); return fin(200, R ?? null); }
    if ((m = u.pathname.match(/^\/rest\/v1\/(\w+)$/))) { const sel = u.searchParams.get('select') || '*';
      if (q.method === 'GET') return fin(200, await sous(role, sub, async c => { const f = [...u.searchParams].filter(([, v]) => v.startsWith('eq.')); return (await c.query(`select ${sel} from public.${m[1]}` + (f.length ? ' where ' + f.map(([n], i) => `"${n}"::text=$${i + 1}`).join(' and ') : ''), f.map(x => x[1].slice(3)))).rows; }));
      return fin(200, await sous(role, sub, async c => (await c.query(q.method === 'DELETE' ? `delete from public.${m[1]}` : u.searchParams.get('q'))).rowCount)); }
    if ((m = u.pathname.match(/^\/storage\/v1\/object\/sign\/([\w-]+)$/))) { const { paths, expiresIn } = JSON.parse(b), o = [];
      for (const n of paths) { const x = await sous(role, sub, async c => (await c.query('select 1 from storage.objects where bucket_id=$1 and name=$2', [m[1], n])).rowCount); if (!x) { o.push({ path: n, error: 'absent', signedURL: null }); continue; } const t = uid(); signes.set(t, { b: m[1], n, fin: Date.now() + expiresIn * 1000 }); o.push({ path: n, signedURL: `/object/sign/${m[1]}/${n}?token=${t}` }); } return fin(200, o); }
    if ((m = u.pathname.match(/^\/storage\/v1\/object\/([\w-]+)\/(.+)$/)) && q.method === 'POST') { if (panneStockage) return fin(500, {}); const [s] = await sql('select * from storage.buckets where id=$1', [m[1]]);
      /* le navigateur envoie un formulaire (supabase-js), le relais envoie la photo seule */
      let img = b, ty = q.headers['content-type']; if (ty.startsWith('multipart/')) { const f = [...(await new Response(b, { headers: { 'content-type': ty } }).formData()).values()].find(x => typeof x !== 'string'); img = Buffer.from(await f.arrayBuffer()); ty = f.type; }
      if (s.file_size_limit && img.length > +s.file_size_limit) return fin(413, {}); if (s.allowed_mime_types && !s.allowed_mime_types.includes(ty)) return fin(415, {});
      await sous(role, sub, c => c.query('insert into storage.objects (bucket_id,name,contenu) values ($1,$2,$3)' + (q.headers['x-upsert'] === 'true' ? ' on conflict (bucket_id,name) do update set contenu=excluded.contenu' : ''), [m[1], m[2], img])); return fin(200, { Id: uid(), Key: m[1] + '/' + m[2] }); }
    if ((m = u.pathname.match(/^\/storage\/v1\/object\/([\w-]+)$/)) && q.method === 'DELETE') { const { prefixes } = JSON.parse(b); return fin(200, await sous(role, sub, async c => { await c.query(`select set_config('storage.allow_delete_query','true',true)`); return (await c.query('delete from storage.objects where bucket_id=$1 and name=any($2) returning name', [m[1], prefixes])).rows; })); }
    if ((m = u.pathname.match(/^\/storage\/v1\/object\/authenticated\/([\w-]+)\/(.+)$/))) { const x = await sous(role, sub, async c => (await c.query('select contenu from storage.objects where bucket_id=$1 and name=$2', [m[1], m[2]])).rows[0]); return x ? fin(200, x.contenu, 'image/jpeg') : fin(404, {}); }
    fin(404, {});
  } catch (e) { fin(e.code === '42501' ? 403 : 400, { message: e.message }); }
}).listen(GP);

/* ---- relais, dans Deno, avec les seuls droits utiles ---- */
const deno = spawn(process.env.DENO || join(process.cwd(), 'node_modules/.bin/deno'), ['run', '--no-prompt', '--allow-env', `--allow-net=127.0.0.1:${GP},0.0.0.0:${RP}`, join(ICI, '..', 'entreprise.ts')],
  { env: { PATH: process.env.PATH, HOME: D, SUPABASE_URL: `http://127.0.0.1:${GP}`, SUPABASE_SECRET_KEYS: JSON.stringify({ default: SECRET }), SUPABASE_SERVICE_ROLE_KEY: '', DENO_SERVE_ADDRESS: `tcp:0.0.0.0:${RP}` } });
let journal = ''; deno.stderr.on('data', x => journal += x); deno.stdout.on('data', x => journal += x);
const RELAIS = `http://127.0.0.1:${RP}/`; for (let i = 0; i < 100; i++) { try { await fetch(RELAIS, { method: 'OPTIONS' }); break; } catch { await new Promise(r => setTimeout(r, 200)); } }

/* ---- outils ---- */
let ok = 0, ko = 0; const test = (n, c, d = '') => { c ? ok++ : ko++; console.log(`${c ? '  ok ' : 'ÉCHEC'}  ${n}${c ? '' : '  → ' + (typeof d === 'string' ? d : JSON.stringify(d))}`); }, titre = t => console.log('\n' + t);
const sha = s => createHash('sha256').update(s).digest('hex'), cle = () => randomBytes(32).toString('base64url');
const rest = async (chemin, o = {}) => { const r = await fetch(`http://127.0.0.1:${GP}${chemin}`, { method: o.m || 'POST', headers: { apikey: o.k || PUBLIQUE, ...(o.u ? { authorization: 'Bearer u:' + o.u } : {}), ...(o.t ? { 'content-type': o.t } : {}) }, body: o.brut || (o.b ? JSON.stringify(o.b) : undefined) }); const t = r.headers.get('content-type'); return { s: r.status, d: t === 'application/json' ? await r.json() : Buffer.from(await r.arrayBuffer()) }; };
const rpc = (u, f, b) => rest('/rest/v1/rpc/' + f, { u, b });
let ipN = 1; const appelle = async (b, ip) => { const f = b instanceof FormData, r = await fetch(RELAIS, { method: 'POST', headers: { 'x-forwarded-for': ip || '10.0.0.' + (ipN++ % 250), ...(f ? {} : { 'content-type': 'application/json' }) }, body: f ? b : JSON.stringify(b) }); return { s: r.status, d: await r.json(), h: r.headers }; };
const ouvre = (c, ip) => appelle({ a: 'ouvrir', cle: c }, ip);
const repond = (c, point, o = {}) => { const f = new FormData(); f.set('a', 'repondre'); f.set('cle', c); f.set('point', point); f.set('id', o.id || uid()); f.set('nom', o.nom ?? 'M. Essai'); f.set('texte', o.texte ?? 'Repris ce matin.'); if (o.fait) f.set('fait', '1'); for (const p of o.photos || []) f.append('photo', new Blob([p], { type: o.type || 'image/jpeg' }), 'p.jpg'); return appelle(f); };
/* petite photo JPEG valable, avec position GPS factice, commentaire et données ajoutées après la fin */
const seg = (m, d) => Buffer.concat([Buffer.from([0xff, m, (d.length + 2) >> 8, (d.length + 2) & 255]), d]);
const jpeg = (o = {}) => Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe1, Buffer.from('Exif\0\0GPS-48.7650-2.2780')), seg(0xfe, Buffer.from('COMMENTAIRE-CACHE')), seg(0xdb, Buffer.alloc(65, 1)),
  seg(0xc0, Buffer.from([8, (o.h || 480) >> 8, (o.h || 480) & 255, (o.w || 640) >> 8, (o.w || 640) & 255, 1, 1, 0x11, 0])), seg(0xc4, Buffer.alloc(20, 1)), seg(0xda, Buffer.from([1, 1, 0, 0, 63, 0])), Buffer.alloc(o.poids || 200, 0x55), Buffer.from([0xff, 0x00, 0x12]), Buffer.from([0xff, 0xd9]), Buffer.from('APRES-LA-FIN<script>')]);

/* SERVEUR=1 : laisse tourner la base, la passerelle et le relais, pour essayer les écrans dans un navigateur */
if (process.env.SERVEUR) { const u = uid(); await sql('insert into auth.users (id) values ($1)', [u]); const ag = (await rpc(u, 'ts_creer_agence', { p_nom: 'Agence Essai', p_user: 'Essai' })).d; console.log(JSON.stringify({ passerelle: `http://127.0.0.1:${GP}`, relais: RELAIS, cle: PUBLIQUE, utilisateur: u, agence: ag })); await new Promise(() => {}); }

try {
  /* deux agences ; dans la première, un projet et deux entreprises */
  const [A, B, A2] = [uid(), uid(), uid()]; for (const x of [A, B, A2]) await sql('insert into auth.users (id) values ($1)', [x]);
  const agA = (await rpc(A, 'ts_creer_agence', { p_nom: 'Agence Alpha', p_user: 'Alice' })).d, agB = (await rpc(B, 'ts_creer_agence', { p_nom: 'Agence Bêta', p_user: 'Bob' })).d;
  const [a1, a2, b1] = [uid(), uid(), uid()], [c1, c2, cB] = [cle(), cle(), cle()];
  const photo = async (u, ag, ac) => { const n = `${ag}/${ac}/${uid()}.jpg`; const r = await rest('/storage/v1/object/tc-partage/' + n, { u, brut: jpeg(), t: 'image/jpeg' }); return { n, s: r.s }; };
  const ph1 = await photo(A, agA, a1), phB = await photo(B, agB, b1);
  const pts = (t, ph = []) => [{ type: 'question', ref: 'q1', numero: '12', texte: `Question ${t}`, local: 'Chambre 3 R+2', echeance: '2027-01-15', etat: 'ouverte', photos: ph }, { type: 'reserve', ref: 'r1', numero: '4', texte: `Réserve ${t}`, local: 'Hall', etat: 'à lever' }];
  const publie = (u, id, proj, ent, c, p) => rpc(u, 'ts_acces_publier', { p_acces: id, p_projet: proj, p_projet_nom: 'Projet ' + proj, p_entreprise: ent, p_entreprise_nom: 'Entreprise ' + ent, p_points: p, p_empreinte: c ? sha(c) : null });

  titre('Fonctionnement');
  let r = await publie(A, a1, 'P1', 'plombier', c1, pts('PLOMBIER', [ph1.n])); test('publication par l\'architecte', r.s === 200 && r.d.points === 2, r);
  await publie(A, a2, 'P1', 'peintre', c2, pts('PEINTRE')); await publie(B, b1, 'P1', 'plombier', cB, pts('BETA', [phB.n]));
  r = await ouvre(c1); test('l\'entreprise voit ses deux points', r.s === 200 && r.d.points.length === 2 && r.d.agence === 'Agence Alpha', r);
  const o1 = r.d, q1 = o1.points.find(x => x.type === 'question'), res1 = o1.points.find(x => x.type === 'reserve'); test('photo lisible par son adresse temporaire', (await fetch(q1.photos[0])).status === 200);
  const o2 = (await ouvre(c2)).d, oB = (await ouvre(cB)).d, id1 = uid();
  r = await repond(c1, q1.id, { id: id1, photos: [jpeg(), jpeg()] }); test('réponse avec deux photos', r.s === 200, r);
  r = await repond(c1, q1.id, { id: id1, photos: [jpeg()] }); test('renvoi après coupure : pas de doublon', r.s === 200 && (await sql('select count(*)::int n from ts_reponses'))[0].n === 1, r);
  r = await repond(c1, res1.id, { texte: '', fait: true }); test('« fait, à contrôler » sans texte', r.s === 200, r);
  r = await rest('/rest/v1/ts_reponses?select=id,texte,nom,fait,photos', { m: 'GET', u: A }); test('l\'architecte lit les réponses', r.d.length === 2, r); const recu = r.d.find(x => x.id === id1);
  r = await rest('/storage/v1/object/authenticated/tc-reponses/' + recu.photos[0], { m: 'GET', u: A }); test('l\'architecte ouvre la photo reçue', r.s === 200, r);
  test('position GPS, commentaire et données ajoutées retirés de la photo', !/GPS|CACHE|script/.test(r.d.toString('latin1')) && r.d.length > 300);
  r = await rpc(A, 'ts_reponse_suite', { p_reponse: id1, p_suite: 'a_completer', p_texte: 'Photo du siphon ?' }); r = (await ouvre(c1)).d.points.find(x => x.id === q1.id).reponses[0]; test('l\'entreprise voit la suite donnée', r.suite === 'a_completer' && r.suite_texte === 'Photo du siphon ?', r);

  titre('Cloisonnement entre entreprises, projets et agences');
  test('aucune donnée du peintre chez le plombier', !/PEINTRE|BETA|Bêta/.test(JSON.stringify(o1))); test('aucune donnée du plombier chez le peintre', !/PLOMBIER|BETA|plombier/.test(JSON.stringify(o2)));
  test('aucun identifiant interne (agence, empreinte) hors des adresses de photos', !JSON.stringify({ ...o1, points: o1.points.map(p => ({ ...p, photos: [] })) }).match(new RegExp(agA + '|' + a1 + '|' + sha(c1))));
  r = await repond(c1, o2.points[0].id); test('répondre sur le point d\'une autre entreprise : refusé', r.s === 409, r);
  r = await repond(c1, oB.points[0].id); test('répondre sur le point d\'une autre agence : refusé', r.s === 409, r);
  r = await repond(c2, o2.points[0].id, { id: id1 }); test('réutiliser l\'identifiant d\'une réponse d\'autrui : refusé', r.s === 409, r);
  r = await publie(B, a1, 'P1', 'plombier', cle(), pts('PIRATE')); test('l\'agence Bêta ne publie pas sur un lien d\'Alpha', r.s === 400, r);
  r = await publie(B, uid(), 'P2', 'x', cle(), pts('VOL', [ph1.n])); test('l\'agence Bêta ne publie pas une photo d\'Alpha', r.s === 400 && /photo inconnue/.test(r.d.message), r);
  r = await publie(A, uid(), 'P2', 'x', cle(), pts('X', [ph1.n])); test('photo d\'un autre lien de la même agence : refusée', r.s === 400, r);
  r = await publie(B, uid(), 'P2', 'x', c1, pts('X')); test('reprendre l\'empreinte d\'un lien existant : refusé', r.s === 400, r);
  for (const [f, b] of [['ts_acces_revoquer', { p_acces: a1 }], ['ts_reponse_suite', { p_reponse: id1, p_suite: 'recue' }]]) test(`Bêta : ${f} sur Alpha refusé`, (await rpc(B, f, b)).s === 400);
  await rpc(B, 'ts_acces_supprimer_projet', { p_projet: 'P1' }); test('Bêta supprime son projet P1 : celui d\'Alpha, de même code, reste', (await sql('select count(*)::int n from ts_acces where agence_id=$1', [agA]))[0].n === 2);
  for (const t of ['ts_acces?select=id', 'ts_acces_points?select=id', 'ts_reponses?select=id']) test(`Bêta ne lit rien d'Alpha dans ${t.split('?')[0]}`, (await rest('/rest/v1/' + t, { m: 'GET', u: B })).d.length === 0);
  test('Bêta ne lit pas la photo reçue par Alpha', (await rest('/storage/v1/object/authenticated/tc-reponses/' + recu.photos[0], { m: 'GET', u: B })).s === 404);
  test('Bêta ne lit pas la photo partagée par Alpha', (await rest('/storage/v1/object/authenticated/tc-partage/' + ph1.n, { m: 'GET', u: B })).s === 404);
  test('Bêta ne dépose pas dans le dossier d\'Alpha', (await photo(B, agA, a1)).s === 403);
  test('un membre ne dépose pas lui-même dans tc-reponses', (await rest(`/storage/v1/object/tc-reponses/${agA}/${a1}/x/0.jpg`, { u: A, brut: jpeg(), t: 'image/jpeg' })).s === 403);

  titre('Clé publique et compte connecté : contournement du relais');
  for (const t of ['ts_acces', 'ts_acces_points', 'ts_reponses', 'ts_acces_essais', 'ts_fichiers_a_effacer']) test(`anonyme : lecture de ${t} refusée`, (await rest(`/rest/v1/${t}?select=*`, { m: 'GET' })).s === 403);
  const F = { ts_relais_ouvrir: { p_empreinte: sha(c1), p_ip: 'x' }, ts_relais_verifier: { p_empreinte: sha(c1), p_ip: 'x', p_point: q1.id, p_reponse: uid(), p_octets: 0 }, ts_relais_repondre: { p_empreinte: sha(c1), p_point: q1.id, p_reponse: uid(), p_texte: 'x', p_nom: 'x', p_fait: false, p_photos: [], p_octets: 0 }, ts_relais_fichiers: { p_n: 9 }, ts_acces_menage: {}, ts_relais_sante: {}, ts_relais_etat: { p_empreinte: sha(c1), p_ip: 'x', p_envoi: false } };
  for (const [f, b] of Object.entries(F)) test(`${f} : refusée à l'anonyme et au compte connecté`, (await rpc(null, f, b)).s === 403 && (await rpc(A, f, b)).s === 403);
  for (const f of ['ts_acces_publier', 'ts_acces_revoquer', 'ts_acces_supprimer_projet', 'ts_reponse_suite']) { const n = (await sql(`select has_function_privilege('anon', oid, 'execute') x from pg_proc where proname=$1`, [f]))[0].x; test(`${f} : refusée à l'anonyme`, n === false); }
  test('empreinte de la clé illisible, même par l\'agence', (await rest('/rest/v1/ts_acces?select=empreinte', { m: 'GET', u: A })).s === 403);
  for (const q of ["update public.ts_reponses set texte='x'", "update public.ts_acces set expire_at='2099-01-01'", "insert into public.ts_fichiers_a_effacer (seau,chemin) values ('tc-blobs','x')", "update public.ts_acces_points set texte='x'"]) test(`compte connecté : ${q.slice(0, 40)}… refusé`, (await rest('/rest/v1/x?q=' + encodeURIComponent(q), { m: 'PATCH', u: A })).s === 403);

  titre('Clés, révocation, expiration');
  r = await ouvre(cle()); test('clé inconnue : 404', r.s === 404 && r.d.etat === 'inconnu', r);
  for (const x of ['', 'a', "' or 1=1 --", c1 + 'A', sha(c1), null, { a: 1 }]) { r = await ouvre(x); if (r.s !== 404) test('clé mal formée refusée', false, [x, r]); } test('clés mal formées, empreinte présentée comme clé : 404', true);
  for (let i = 0; i < 35; i++) r = await ouvre(cle(), '9.9.9.9'); test('au-delà de 30 essais par heure : 429', r.s === 429, r); r = await ouvre(c1, '9.9.9.9'); test('la bonne clé marche encore depuis cette adresse', r.s === 200, r);
  test('adresse du visiteur jamais en clair', !(await sql('select ip from ts_acces_essais')).some(x => /9\.9|10\.0/.test(x.ip)));
  await rpc(A, 'ts_acces_revoquer', { p_acces: a2 }); r = await ouvre(c2); test('lien révoqué : 410 et rien d\'autre', r.s === 410 && Object.keys(r.d).length === 1, r); r = await repond(c2, o2.points[0].id); test('réponse sur lien révoqué : refusée', r.s === 410, r);
  r = await publie(A, a2, 'P1', 'peintre', null, pts('PEINTRE')); test('publier sur un lien révoqué sans nouvelle clé : refusé', r.s === 400, r); r = await publie(A, a2, 'P1', 'peintre', c2, pts('PEINTRE')); test('rétablir la clé révoquée : refusé', r.s === 400, r);
  const c3 = cle(); await publie(A, a2, 'P1', 'peintre', c3, pts('PEINTRE')); test('nouvelle clé : le nouveau lien marche, l\'ancien non', (await ouvre(c3)).s === 200 && (await ouvre(c2)).s === 404);
  await sql(`update ts_acces set expire_at = now() - interval '1 second' where id=$1`, [a1]); r = await ouvre(c1); test('lien expiré : 410 et rien d\'autre', r.s === 410 && Object.keys(r.d).length === 1, r); r = await repond(c1, q1.id); test('réponse sur lien expiré : refusée', r.s === 410, r);
  await publie(A, a1, 'P1', 'plombier', null, pts('PLOMBIER', [ph1.n]).slice(0, 1)); r = await ouvre(c1); const j = (new Date(r.d.expire_at) - Date.now()) / 864e5; test('nouvelle publication : même lien, 30 jours de plus', r.s === 200 && j > 29.9 && j <= 30, r.d);
  test('point retiré : plus visible', r.d.points.length === 1); r = await repond(c1, res1.id); test('réponse sur point retiré : refusée', r.s === 409, r);

  titre('Photos et contenus piégés');
  const avant = (await sql(`select count(*)::int n from storage.objects where bucket_id='tc-reponses'`))[0].n;
  for (const [n, p] of [['page HTML nommée .jpg', Buffer.from('<html><script>alert(1)</script></html>'.repeat(9))], ['PNG', Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(300)])], ['SVG', Buffer.from('<svg onload="alert(1)">' + ' '.repeat(200))], ['JPEG tronqué', jpeg().subarray(0, 250)], ['dimensions démesurées', jpeg({ w: 60000, h: 60000 })], ['fichier vide', Buffer.alloc(0)], ['photo de plus de 3 Mo', jpeg({ poids: 3.2e6 })]]) { r = await repond(c1, q1.id, { photos: [p] }); test(n + ' : refusé', r.s === 422, r); }
  r = await repond(c1, q1.id, { photos: Array(6).fill(jpeg()) }); test('six photos : refusé', r.s === 422, r);
  r = await repond(c1, q1.id, { photos: Array(6).fill(jpeg({ poids: 2.9e6 })) }); test('envoi de 17 Mo : refusé avant lecture', r.s === 413, r);
  test('aucun fichier posé par ces essais', (await sql(`select count(*)::int n from storage.objects where bucket_id='tc-reponses'`))[0].n === avant);
  r = await repond(c1, q1.id, { nom: '', texte: 'x' }); test('sans nom : refusé', r.s === 422, r); r = await repond(c1, q1.id, { texte: '  ' }); test('réponse vide : refusée', r.s === 422, r);
  const tid = uid(); await repond(c1, q1.id, { id: tid, texte: `a\u202Eb\u0000'); drop table ts_acces; -- ` + 'é'.repeat(5000) }); r = (await sql('select texte from ts_reponses where id=$1', [tid]))[0]; test('texte : caractères trompeurs retirés, longueur bornée, SQL inerte', r && r.texte.startsWith("ab'); drop") && r.texte.length === 2000, r);
  for (const [n, b] of [['corps illisible', 'pas du json'], ['null', 'null'], ['tableau', '[]']]) { const x = await fetch(RELAIS, { method: 'POST', body: b, headers: { 'content-type': 'application/json' } }); if (x.status >= 500) test('requête ' + n, false, x.status); await x.body.cancel(); } test('requêtes mal formées : jamais d\'erreur du serveur', true);
  r = await fetch(RELAIS, { method: 'GET' }); test('GET : 405', r.status === 405); r = await fetch(RELAIS, { method: 'OPTIONS', headers: { origin: 'https://pirate.example' } }); test('origine étrangère non autorisée (CORS)', r.headers.get('access-control-allow-origin') === 'https://suite.terraform.archi');

  titre('Plafonds, y compris envois simultanés');
  await sql('update ts_acces set envois=0, lectures=0'); await sql('delete from ts_reponses where acces_id=$1', [a1]);
  await sql(`insert into ts_reponses (id,point_id,acces_id,agence_id,nom) select gen_random_uuid(), $1, $2, $3, 'x' from generate_series(1,45)`, [q1.id, a1, agA]);
  let L = await Promise.all(Array.from({ length: 25 }, () => repond(c1, q1.id))); let n = (await sql('select count(*)::int n from ts_reponses where acces_id=$1', [a1]))[0].n; test('50 réponses par jour, même avec 25 envois simultanés', n === 50 && L.filter(x => x.s === 200).length === 5, [n, L.map(x => x.s)]);
  await sql('update ts_acces set envois=0'); await sql('delete from ts_reponses where acces_id=$1', [a1]); const di = uid(); L = await Promise.all(Array.from({ length: 10 }, () => repond(c1, q1.id, { id: di }))); test('même réponse envoyée dix fois en même temps : une seule', L.every(x => x.s === 200) && (await sql('select count(*)::int n from ts_reponses where acces_id=$1', [a1]))[0].n === 1, L.map(x => x.s));
  await sql('update ts_reponses set octets=157286400 where id=$1', [di]); r = await repond(c1, q1.id, { photos: [jpeg()] }); test('150 Mo par agence atteints : photos refusées', r.s === 507, r); await sql('update ts_reponses set octets=0');
  await sql('update ts_acces set lectures=0'); L = await Promise.all(Array.from({ length: 130 }, () => ouvre(c1))); test('120 ouvertures par heure et par lien', L.filter(x => x.s === 200).length === 120 && L.filter(x => x.s === 429).length === 10, L.map(x => x.s)); await sql('update ts_acces set lectures=0, envois=0');
  r = await publie(A, uid(), 'P9', 'z', cle(), Array.from({ length: 201 }, (_, i) => ({ type: 'question', ref: 'q' + i }))); test('201 points : refusé', r.s === 400, r);
  await sql(`insert into ts_acces (id,agence_id,projet_id,projet_nom,entreprise_id,entreprise_nom,empreinte,expire_at) select gen_random_uuid(),$1,'M'||i,'x','e','x',encode(sha256(i::text::bytea),'hex'),now()+interval '1 day' from generate_series(1,98) i`, [agA]); r = await publie(A, uid(), 'P9', 'z', cle(), []); test('101e lien actif : refusé', r.s === 400 && /100 liens/.test(r.d.message), r); await sql(`delete from ts_acces where projet_id like 'M%'`);

  titre('Fiches de l\'architecte, effacement, ménage');
  const item = uid(); await sql(`insert into tc_items (id,store,data,updated_at,agence_id) values ($1,'reserves','{"statut":"ouverte"}',now(),$2)`, [item, agA]); const av = (await sql('select md5(string_agg(t::text,\'\')) h from tc_items t'))[0].h;
  await repond(c1, q1.id, { fait: true, texte: 'levée' }); await rpc(A, 'ts_reponse_suite', { p_reponse: di, p_suite: 'prise_en_compte' }); test('une réponse et sa suite ne modifient aucune fiche', (await sql('select md5(string_agg(t::text,\'\')) h from tc_items t'))[0].h === av);
  panneStockage = true; const pid = uid(); r = await repond(c1, q1.id, { id: pid, photos: [jpeg()] }); test('panne du stockage : signalée, rien d\'enregistré', r.s === 500 && r.d.etat === 'panne' && !(await sql('select 1 from ts_reponses where id=$1', [pid])).length, r); panneStockage = false; r = await repond(c1, q1.id, { id: pid, photos: [jpeg()] }); test('le renvoi aboutit après la panne', r.s === 200, r);
  await publie(A, a1, 'P1', 'plombier', null, pts('PLOMBIER')); r = await appelle({ a: 'menage' }); test('photo retirée de la publication : effacée du stockage', !(await sql('select 1 from storage.objects where name=$1', [ph1.n])).length, r);
  const orph = `${agA}/${a1}/${uid()}/0.jpg`, blob = uid(); await sql(`insert into storage.buckets (id,name) values ('autre','autre') on conflict do nothing`); await sql(`insert into storage.objects (bucket_id,name,created_at) values ('tc-reponses',$1,now()-interval '2 days'),('tc-blobs',$2,now()-interval '900 days')`, [orph, blob]);
  await sql('select ts_acces_menage()'); await appelle({ a: 'menage' }); test('fichier sans fiche : effacé ; bibliothèque de l\'agence (tc-blobs) intacte', !(await sql('select 1 from storage.objects where name=$1', [orph])).length && (await sql('select 1 from storage.objects where name=$1', [blob])).length === 1); test('photo rattachée à une réponse : gardée', (await sql(`select 1 from storage.objects where name like '%'||$1||'%'`, [pid])).length === 1);
  await sql(`update ts_acces set revoque_at=now()-interval '89 days' where id=$1`, [a1]); await sql('select ts_acces_menage()'); n = (await sql('select count(*)::int n from ts_acces where id=$1', [a1]))[0].n; await sql(`update ts_acces set revoque_at=now()-interval '91 days' where id=$1`, [a1]); await sql('select ts_acces_menage()'); await appelle({ a: 'menage' });
  test('réponses gardées 89 jours après l\'extinction, effacées après 90, photos comprises', n === 1 && !(await sql('select 1 from ts_reponses where acces_id=$1', [a1])).length && !(await sql(`select 1 from storage.objects where bucket_id='tc-reponses' and name like '%'||$1||'%'`, [a1])).length);
  const o3 = (await ouvre(c3)).d; await repond(c3, o3.points[0].id, { photos: [jpeg()] }); r = await rpc(A, 'ts_supprimer_compte', { p_agence: true }); await appelle({ a: 'menage' }); test('suppression du compte et de l\'agence : liens, réponses et photos effacés', r.s === 200 && !(await sql('select 1 from ts_acces where agence_id=$1 union all select 1 from ts_reponses where agence_id=$1', [agA])).length && !(await sql(`select 1 from storage.objects where bucket_id in ('tc-reponses', 'tc-partage') and name like $1||'%'`, [agA])).length, r); test('le lien s\'éteint avec l\'agence', (await ouvre(c3)).s === 404);
  r = await appelle({ a: 'sante' }); test('contrôle d\'installation', r.d.base && r.d.base.seaux === 2, r);
  test('ni clé de lien ni clé secrète dans le journal du relais', !journal.includes(c1) && !journal.includes(SECRET));
} catch (e) { ko++; console.error('ARRÊT', e, journal); }
console.log(`\n${ok} essais réussis, ${ko} échec(s)`); deno.kill(); await pool.end().catch(() => {}); execFileSync(BIN + '/pg_ctl', ['-D', D + '/pg', '-m', 'immediate', 'stop'], { stdio: 'ignore' }); process.exit(ko ? 1 : 0);
